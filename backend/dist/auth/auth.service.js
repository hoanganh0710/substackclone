"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AuthService = void 0;
const common_1 = require("@nestjs/common");
const jwt_1 = require("@nestjs/jwt");
const typeorm_1 = require("@nestjs/typeorm");
const typeorm_2 = require("typeorm");
const bcrypt = require("bcryptjs");
const crypto = require("crypto");
const user_entity_1 = require("../entities/user.entity");
const role_entity_1 = require("../entities/role.entity");
const refresh_token_entity_1 = require("../entities/refresh-token.entity");
const mail_service_1 = require("./mail.service");
const jwt_auth_guard_1 = require("./jwt-auth.guard");
let AuthService = class AuthService {
    userRepo;
    roleRepo;
    refreshRepo;
    mailService;
    jwtService;
    pendingStore = new Map();
    OTP_TTL_MS = 10 * 60 * 1000;
    MAX_OTP_ATTEMPTS = 5;
    ACCESS_TTL_SEC = 60 * 15;
    REFRESH_TTL_SEC = 60 * 60 * 24 * 7;
    constructor(userRepo, roleRepo, refreshRepo, mailService, jwtService) {
        this.userRepo = userRepo;
        this.roleRepo = roleRepo;
        this.refreshRepo = refreshRepo;
        this.mailService = mailService;
        this.jwtService = jwtService;
    }
    generateOtp() {
        return String(crypto.randomInt(100000, 1000000));
    }
    hashHex(val) {
        return crypto.createHash('sha256').update(val).digest('hex');
    }
    timingSafeHexEqual(aHex, bHex) {
        if (!aHex || !bHex || aHex.length !== bHex.length)
            return false;
        const aBuf = Buffer.from(aHex, 'hex');
        const bBuf = Buffer.from(bHex, 'hex');
        if (aBuf.length !== bBuf.length || aBuf.length === 0)
            return false;
        return crypto.timingSafeEqual(aBuf, bBuf);
    }
    cleanupExpiredPending() {
        const now = Date.now();
        for (const [key, item] of this.pendingStore.entries()) {
            if (now > item.expires_at)
                this.pendingStore.delete(key);
        }
    }
    sanitizeHandle(raw) {
        return raw
            .replace(/^@/, '')
            .trim()
            .toLowerCase()
            .replace(/[^a-z0-9_]/g, '_')
            .replace(/_+/g, '_')
            .replace(/^_|_$/g, '')
            .slice(0, 30);
    }
    async generateUniqueHandle(rawHandle, email, excludeUserId) {
        const explicit = rawHandle ? this.sanitizeHandle(rawHandle) : '';
        if (rawHandle && explicit.length < 2) {
            throw new common_1.BadRequestException('Handle phải có ít nhất 2 ký tự (chữ, số, dấu gạch dưới).');
        }
        const emailPrefix = this.sanitizeHandle(email.split('@')[0] || 'user') || 'user';
        const candidates = explicit
            ? [explicit]
            : [
                emailPrefix,
                ...Array.from({ length: 6 }, () => `${emailPrefix.slice(0, 20)}_${Date.now().toString().slice(-4)}${Math.floor(10 + Math.random() * 89)}`.slice(0, 30)),
            ];
        for (const candidate of candidates) {
            if (candidate.length < 2)
                continue;
            const qb = this.userRepo
                .createQueryBuilder('u')
                .where('LOWER(u.handle) = :handle', { handle: candidate });
            if (excludeUserId) {
                qb.andWhere('u.id != :excludeId', { excludeId: excludeUserId });
            }
            const existed = await qb.getOne();
            if (!existed)
                return candidate;
        }
        throw new common_1.BadRequestException('Handle đã có người sử dụng.');
    }
    async resolveDefaultUserRole() {
        const existing = (await this.roleRepo.findOne({ where: { code: 'user' } })) ||
            (await this.roleRepo.findOne({ where: { code: 'reader' } }));
        if (existing)
            return existing;
        const created = this.roleRepo.create({
            code: 'user',
            name: 'Độc giả',
            description: 'Tài khoản người dùng mặc định',
        });
        return this.roleRepo.save(created);
    }
    async resolveRoleName(user) {
        const roleId = Number(user.role_id);
        if (roleId === 1)
            return 'admin';
        if (roleId === 2)
            return 'blogger';
        if (user.role_id != null) {
            const role = await this.roleRepo
                .findOne({ where: { id: user.role_id } })
                .catch(() => null);
            const code = String(role?.code || '').toLowerCase();
            if (code === 'admin' || code === 'blogger')
                return code;
        }
        return 'user';
    }
    formatUser(user, roleName = 'user') {
        return {
            id: user.id,
            role_id: user.role_id,
            role: roleName,
            handle: user.handle,
            email: user.email,
            display_name: user.display_name,
            bio: user.bio,
            avatar_url: user.avatar_url ?? null,
            preferred_language: user.preferred_language ?? 'vi',
            email_verified: true,
        };
    }
    async issueTokenPair(user, roleName) {
        const secret = (0, jwt_auth_guard_1.getJwtSecret)();
        const userId = Number(user.id);
        const accessJti = crypto.randomUUID();
        const refreshJti = crypto.randomUUID();
        const token = this.jwtService.sign({
            sub: userId,
            role: roleName,
            handle: user.handle,
            email: user.email,
            jti: accessJti,
            typ: 'access',
        }, {
            secret,
            expiresIn: this.ACCESS_TTL_SEC,
            issuer: jwt_auth_guard_1.JWT_ISSUER,
            audience: jwt_auth_guard_1.JWT_AUDIENCE,
        });
        const refreshToken = this.jwtService.sign({
            sub: userId,
            role: roleName,
            jti: refreshJti,
            typ: 'refresh',
        }, {
            secret,
            expiresIn: this.REFRESH_TTL_SEC,
            issuer: jwt_auth_guard_1.JWT_ISSUER,
            audience: jwt_auth_guard_1.JWT_AUDIENCE,
        });
        const entity = this.refreshRepo.create({
            jti: refreshJti,
            user_id: String(userId),
            token_hash: this.hashHex(refreshToken),
            expires_at: new Date(Date.now() + this.REFRESH_TTL_SEC * 1000),
            revoked_at: null,
        });
        await this.refreshRepo.save(entity);
        return { token, refreshToken, expiresIn: this.ACCESS_TTL_SEC };
    }
    async buildAuthResponse(user, message, extra = {}) {
        const roleName = await this.resolveRoleName(user);
        const pair = await this.issueTokenPair(user, roleName);
        return {
            success: true,
            ...extra,
            message,
            token: pair.token,
            refreshToken: pair.refreshToken,
            expires_in: pair.expiresIn,
            user: this.formatUser(user, roleName),
        };
    }
    verifyRefreshPayload(raw) {
        try {
            const payload = this.jwtService.verify(raw, {
                secret: (0, jwt_auth_guard_1.getJwtSecret)(),
                issuer: jwt_auth_guard_1.JWT_ISSUER,
                audience: jwt_auth_guard_1.JWT_AUDIENCE,
            });
            if (!payload?.jti || payload?.typ !== 'refresh')
                return null;
            return payload;
        }
        catch {
            return null;
        }
    }
    async getCurrentUserProfile(userId) {
        const user = await this.userRepo.findOne({
            where: { id: String(userId) },
        });
        if (!user)
            throw new common_1.UnauthorizedException('Tài khoản không tồn tại.');
        if (user.banned_at) {
            throw new common_1.ForbiddenException(user.ban_reason
                ? `Tài khoản đã bị khóa: ${user.ban_reason}`
                : 'Tài khoản đã bị khóa.');
        }
        const roleName = await this.resolveRoleName(user);
        return this.formatUser(user, roleName);
    }
    async refreshSession(refreshTokenRaw) {
        const raw = String(refreshTokenRaw || '').trim();
        if (!raw) {
            throw new common_1.UnauthorizedException('Thiếu refresh token.');
        }
        const payload = this.verifyRefreshPayload(raw);
        if (!payload?.jti) {
            throw new common_1.UnauthorizedException('Refresh token không hợp lệ.');
        }
        const record = await this.refreshRepo.findOne({
            where: { jti: payload.jti },
        });
        if (!record) {
            throw new common_1.UnauthorizedException('Refresh token không tồn tại.');
        }
        const now = new Date();
        if (record.revoked_at !== null) {
            await this.refreshRepo.update({ user_id: record.user_id, revoked_at: (0, typeorm_2.IsNull)() }, { revoked_at: now });
            throw new common_1.UnauthorizedException('Refresh token đã bị thu hồi. Vui lòng đăng nhập lại.');
        }
        if (record.expires_at.getTime() <= now.getTime()) {
            await this.refreshRepo.update({ id: record.id }, { revoked_at: now });
            throw new common_1.UnauthorizedException('Refresh token đã hết hạn.');
        }
        if (!this.timingSafeHexEqual(record.token_hash, this.hashHex(raw))) {
            await this.refreshRepo.update({ user_id: record.user_id, revoked_at: (0, typeorm_2.IsNull)() }, { revoked_at: now });
            throw new common_1.UnauthorizedException('Refresh token không khớp.');
        }
        await this.refreshRepo.update({ id: record.id }, { revoked_at: now });
        const user = await this.userRepo.findOne({
            where: { id: String(payload.sub) },
        });
        if (!user || user.banned_at) {
            throw new common_1.UnauthorizedException('Tài khoản không khả dụng.');
        }
        return this.buildAuthResponse(user, 'Làm mới phiên thành công.');
    }
    async revokeRefreshToken(refreshTokenRaw) {
        const raw = String(refreshTokenRaw || '').trim();
        if (!raw)
            return;
        const payload = this.verifyRefreshPayload(raw);
        if (!payload?.jti)
            return;
        await this.refreshRepo.update({ jti: payload.jti, revoked_at: (0, typeorm_2.IsNull)() }, { revoked_at: new Date() });
    }
    async register(dto) {
        this.cleanupExpiredPending();
        const email = (dto.email || '').trim().toLowerCase();
        if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            throw new common_1.BadRequestException('Địa chỉ email không hợp lệ.');
        }
        const password = String(dto.password ?? '');
        if (password.length < 8) {
            throw new common_1.BadRequestException('Mật khẩu phải có ít nhất 8 ký tự.');
        }
        const existedUser = await this.userRepo
            .createQueryBuilder('u')
            .where('LOWER(u.email) = :email', { email })
            .getOne();
        if (existedUser) {
            if (existedUser.banned_at) {
                throw new common_1.ForbiddenException('Tài khoản này đã bị khóa.');
            }
            throw new common_1.BadRequestException('Email này đã được đăng ký. Vui lòng đăng nhập.');
        }
        const handle = dto.handle
            ? await this.generateUniqueHandle(dto.handle, email)
            : null;
        const password_hash = await bcrypt.hash(password, 12);
        const otp = this.generateOtp();
        this.pendingStore.set(email, {
            email,
            handle,
            password_hash,
            preferred_language: dto.preferred_language || 'vi',
            otp_hash: this.hashHex(otp),
            expires_at: Date.now() + this.OTP_TTL_MS,
            attempts: 0,
        });
        const mailResult = await this.mailService.sendOtpEmail(email, otp);
        return {
            success: true,
            pending_verification: true,
            next_step: 'verify-email',
            otp_sent: mailResult.sent,
            message: mailResult.sent
                ? 'Mã OTP đã được gửi tới email. Vui lòng xác thực để kích hoạt tài khoản.'
                : 'Đã tạo yêu cầu đăng ký tạm. Chưa gửi được SMTP.',
        };
    }
    async verifyEmail(dto) {
        this.cleanupExpiredPending();
        const email = (dto.email || '').trim().toLowerCase();
        const otp = String(dto.otp ?? dto.code ?? '').trim();
        if (!email)
            throw new common_1.BadRequestException('Thiếu địa chỉ email cần xác thực.');
        if (!/^\d{6}$/.test(otp))
            throw new common_1.BadRequestException('Mã OTP phải gồm 6 chữ số.');
        const existingUser = await this.userRepo
            .createQueryBuilder('u')
            .where('LOWER(u.email) = :email', { email })
            .getOne();
        if (existingUser) {
            if (existingUser.banned_at) {
                throw new common_1.ForbiddenException('Tài khoản này đã bị khóa.');
            }
            return this.buildAuthResponse(existingUser, 'Tài khoản đã được xác thực.', { next_step: 'profile' });
        }
        const pending = this.pendingStore.get(email);
        if (!pending) {
            throw new common_1.NotFoundException('Không tìm thấy yêu cầu đăng ký chờ xác thực. Vui lòng đăng ký lại.');
        }
        if (Date.now() > pending.expires_at) {
            this.pendingStore.delete(email);
            throw new common_1.BadRequestException('Mã OTP đã hết hạn. Vui lòng đăng ký lại.');
        }
        if (pending.attempts >= this.MAX_OTP_ATTEMPTS) {
            this.pendingStore.delete(email);
            throw new common_1.BadRequestException('Bạn đã nhập sai OTP quá số lần cho phép. Vui lòng đăng ký lại.');
        }
        if (!this.timingSafeHexEqual(pending.otp_hash, this.hashHex(otp))) {
            pending.attempts += 1;
            throw new common_1.BadRequestException('Mã OTP không chính xác.');
        }
        const handle = await this.generateUniqueHandle(pending.handle || undefined, email);
        const displayName = email.split('@')[0] || 'user';
        const role = await this.resolveDefaultUserRole();
        const saved = await this.userRepo.save(this.userRepo.create({
            role_id: role.id,
            handle,
            email,
            password_hash: pending.password_hash,
            display_name: displayName,
            bio: null,
            avatar_url: null,
            preferred_language: pending.preferred_language || 'vi',
            banned_at: null,
            ban_reason: null,
        }));
        this.pendingStore.delete(email);
        return this.buildAuthResponse(saved, 'Xác thực email thành công. Tài khoản đã được kích hoạt.', { next_step: 'profile' });
    }
    async resendOtp(dto) {
        this.cleanupExpiredPending();
        const email = (dto.email || '').trim().toLowerCase();
        if (!email)
            throw new common_1.BadRequestException('Thiếu địa chỉ email.');
        const pending = this.pendingStore.get(email);
        if (!pending) {
            throw new common_1.NotFoundException('Không tìm thấy yêu cầu đăng ký chờ xác thực cho email này.');
        }
        const otp = this.generateOtp();
        pending.otp_hash = this.hashHex(otp);
        pending.expires_at = Date.now() + this.OTP_TTL_MS;
        pending.attempts = 0;
        const mailResult = await this.mailService.sendOtpEmail(email, otp);
        return {
            success: true,
            otp_sent: mailResult.sent,
            message: mailResult.sent
                ? 'Mã xác nhận mới đã được gửi vào email của bạn!'
                : 'Đã tạo mã OTP mới (chưa gửi được SMTP).',
        };
    }
    async completeOnboarding(dto) {
        const email = (dto.email || '').trim().toLowerCase();
        if (!email)
            throw new common_1.BadRequestException('Thiếu địa chỉ email để hoàn thiện hồ sơ.');
        const user = await this.userRepo
            .createQueryBuilder('u')
            .where('LOWER(u.email) = :email', { email })
            .getOne();
        if (!user) {
            throw new common_1.BadRequestException('Tài khoản chưa được xác thực OTP nên chưa tồn tại.');
        }
        if (user.banned_at) {
            throw new common_1.ForbiddenException('Tài khoản này đã bị khóa.');
        }
        if (dto.handle !== undefined && dto.handle.trim() !== '') {
            user.handle = await this.generateUniqueHandle(dto.handle, email, user.id);
        }
        if (dto.display_name !== undefined) {
            const cleanName = dto.display_name.trim();
            if (!cleanName)
                throw new common_1.BadRequestException('Tên hiển thị không được để trống.');
            user.display_name = cleanName;
        }
        if (dto.bio !== undefined)
            user.bio = dto.bio?.trim() || null;
        if (dto.avatar_url !== undefined)
            user.avatar_url = dto.avatar_url || null;
        if (dto.preferred_language)
            user.preferred_language = dto.preferred_language;
        const updated = await this.userRepo.save(user);
        return this.buildAuthResponse(updated, 'Hoàn tất thiết lập hồ sơ thành công.');
    }
    async login(dto) {
        const email = (dto.email || '').trim().toLowerCase();
        const password = dto.password || '';
        if (!email || !password) {
            throw new common_1.BadRequestException('Vui lòng nhập đầy đủ email và mật khẩu.');
        }
        const user = await this.userRepo
            .createQueryBuilder('u')
            .where('LOWER(u.email) = :email', { email })
            .getOne();
        if (!user || !user.password_hash) {
            throw new common_1.UnauthorizedException('Email hoặc mật khẩu không chính xác.');
        }
        if (user.banned_at) {
            throw new common_1.ForbiddenException(user.ban_reason
                ? `Tài khoản đã bị khóa: ${user.ban_reason}`
                : 'Tài khoản đã bị khóa.');
        }
        const matched = await bcrypt.compare(password, user.password_hash);
        if (!matched) {
            throw new common_1.UnauthorizedException('Email hoặc mật khẩu không chính xác.');
        }
        return this.buildAuthResponse(user, 'Đăng nhập thành công.');
    }
};
exports.AuthService = AuthService;
exports.AuthService = AuthService = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, typeorm_1.InjectRepository)(user_entity_1.User)),
    __param(1, (0, typeorm_1.InjectRepository)(role_entity_1.Role)),
    __param(2, (0, typeorm_1.InjectRepository)(refresh_token_entity_1.RefreshToken)),
    __metadata("design:paramtypes", [typeorm_2.Repository,
        typeorm_2.Repository,
        typeorm_2.Repository,
        mail_service_1.MailService,
        jwt_1.JwtService])
], AuthService);
//# sourceMappingURL=auth.service.js.map