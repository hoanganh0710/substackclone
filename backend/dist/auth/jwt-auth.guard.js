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
Object.defineProperty(exports, "__esModule", { value: true });
exports.RolesGuard = exports.OptionalJwtAuthGuard = exports.JwtAuthGuard = exports.JWT_AUDIENCE = exports.JWT_ISSUER = exports.CurrentUser = exports.Roles = exports.ROLES_KEY = void 0;
exports.isProductionEnv = isProductionEnv;
exports.getJwtSecret = getJwtSecret;
exports.extractBearerToken = extractBearerToken;
exports.extractLegacyActorFromRequest = extractLegacyActorFromRequest;
exports.verifyAccessPayload = verifyAccessPayload;
const common_1 = require("@nestjs/common");
const jwt_1 = require("@nestjs/jwt");
exports.ROLES_KEY = 'roles';
const Roles = (...roles) => (0, common_1.SetMetadata)(exports.ROLES_KEY, roles);
exports.Roles = Roles;
exports.CurrentUser = (0, common_1.createParamDecorator)((_data, ctx) => {
    const req = ctx.switchToHttp().getRequest();
    return req?.user ?? null;
});
exports.JWT_ISSUER = process.env.JWT_ISSUER || 'substack-api';
exports.JWT_AUDIENCE = process.env.JWT_AUDIENCE || 'substack-client';
function isProductionEnv() {
    return String(process.env.NODE_ENV || '').toLowerCase() === 'production';
}
function getJwtSecret() {
    const secret = (process.env.JWT_SECRET || '').trim();
    if (secret.length >= 32)
        return secret;
    if (isProductionEnv()) {
        throw new Error('JWT_SECRET bắt buộc phải có ít nhất 32 ký tự khi chạy NODE_ENV=production.');
    }
    return secret || 'dev-only-jwt-secret-change-before-production-32ch';
}
function extractBearerToken(req) {
    const authHeader = String(req?.headers?.authorization || '').trim();
    const match = authHeader.match(/^Bearer\s+(.+)$/i);
    return match ? match[1].trim() : null;
}
function extractLegacyActorFromRequest(req) {
    const allowLegacy = !isProductionEnv() &&
        String(process.env.ALLOW_LEGACY_USER_HEADER || 'false').toLowerCase() ===
            'true';
    const legacyId = Number(req?.headers?.['x-user-id'] || 0);
    if (allowLegacy && Number.isSafeInteger(legacyId) && legacyId > 0) {
        return {
            id: legacyId,
            role: String(req?.headers?.['x-user-role'] || 'user').toLowerCase(),
        };
    }
    return null;
}
function verifyAccessPayload(jwtService, token) {
    try {
        const payload = jwtService.verify(token, {
            secret: getJwtSecret(),
            issuer: exports.JWT_ISSUER,
            audience: exports.JWT_AUDIENCE,
        });
        const subNum = Number(payload?.sub);
        if (!Number.isSafeInteger(subNum) || subNum <= 0)
            return null;
        if (payload?.typ && payload.typ !== 'access')
            return null;
        return {
            id: subNum,
            role: String(payload.role || 'user').toLowerCase(),
            handle: payload.handle,
            email: payload.email,
            jti: payload.jti,
        };
    }
    catch {
        return null;
    }
}
let JwtAuthGuard = class JwtAuthGuard {
    jwtService;
    constructor(jwtService) {
        this.jwtService = jwtService;
    }
    canActivate(context) {
        const req = context.switchToHttp().getRequest();
        const token = extractBearerToken(req);
        if (token) {
            const actor = verifyAccessPayload(this.jwtService, token);
            if (!actor) {
                throw new common_1.UnauthorizedException('Token không hợp lệ hoặc đã hết hạn.');
            }
            req.user = actor;
            return true;
        }
        const legacyActor = extractLegacyActorFromRequest(req);
        if (legacyActor) {
            req.user = legacyActor;
            return true;
        }
        throw new common_1.UnauthorizedException('Thiếu Bearer token.');
    }
};
exports.JwtAuthGuard = JwtAuthGuard;
exports.JwtAuthGuard = JwtAuthGuard = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [jwt_1.JwtService])
], JwtAuthGuard);
let OptionalJwtAuthGuard = class OptionalJwtAuthGuard {
    jwtService;
    constructor(jwtService) {
        this.jwtService = jwtService;
    }
    canActivate(context) {
        const req = context.switchToHttp().getRequest();
        const token = extractBearerToken(req);
        if (!token) {
            req.user = extractLegacyActorFromRequest(req);
            return true;
        }
        const actor = verifyAccessPayload(this.jwtService, token);
        if (!actor) {
            throw new common_1.UnauthorizedException('Token không hợp lệ hoặc đã hết hạn.');
        }
        req.user = actor;
        return true;
    }
};
exports.OptionalJwtAuthGuard = OptionalJwtAuthGuard;
exports.OptionalJwtAuthGuard = OptionalJwtAuthGuard = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [jwt_1.JwtService])
], OptionalJwtAuthGuard);
let RolesGuard = class RolesGuard {
    canActivate(context) {
        const handler = context.getHandler();
        const cls = context.getClass();
        const requiredRoles = Reflect.getMetadata(exports.ROLES_KEY, handler) ||
            Reflect.getMetadata(exports.ROLES_KEY, cls) ||
            [];
        if (!requiredRoles.length)
            return true;
        const req = context.switchToHttp().getRequest();
        const role = String(req?.user?.role || '').toLowerCase();
        if (!role) {
            throw new common_1.UnauthorizedException('Chưa xác thực người dùng.');
        }
        const normalized = requiredRoles.map((r) => r.toLowerCase());
        if (!normalized.includes(role)) {
            throw new common_1.ForbiddenException('Bạn không có quyền thực hiện thao tác này.');
        }
        return true;
    }
};
exports.RolesGuard = RolesGuard;
exports.RolesGuard = RolesGuard = __decorate([
    (0, common_1.Injectable)()
], RolesGuard);
//# sourceMappingURL=jwt-auth.guard.js.map