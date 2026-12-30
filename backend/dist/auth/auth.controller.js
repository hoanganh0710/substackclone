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
exports.AuthController = void 0;
const common_1 = require("@nestjs/common");
const auth_service_1 = require("./auth.service");
const jwt_auth_guard_1 = require("./jwt-auth.guard");
function parseCookies(req) {
    const header = String(req?.headers?.cookie || '');
    const out = {};
    for (const part of header.split(';')) {
        const idx = part.indexOf('=');
        if (idx <= 0)
            continue;
        const k = part.slice(0, idx).trim();
        const v = part.slice(idx + 1).trim();
        out[k] = decodeURIComponent(v);
    }
    return out;
}
function isHttpsRequest(req) {
    if (String(process.env.NODE_ENV || '').toLowerCase() === 'production') {
        return true;
    }
    const proto = String(req?.headers?.['x-forwarded-proto'] || '').toLowerCase();
    const cfVisitor = String(req?.headers?.['cf-visitor'] || '').toLowerCase();
    return proto.includes('https') || cfVisitor.includes('"scheme":"https"');
}
function buildCookieParts(name, value, maxAgeSec, secure) {
    const domain = String(process.env.COOKIE_DOMAIN || '').trim();
    const parts = [
        `${name}=${value}`,
        'HttpOnly',
        'Path=/api/auth',
        `Max-Age=${maxAgeSec}`,
        secure ? 'SameSite=None' : 'SameSite=Lax',
    ];
    if (domain)
        parts.push(`Domain=${domain}`);
    if (secure)
        parts.push('Secure');
    return parts.join('; ');
}
function setSessionCookie(res, sessionToken, req) {
    const secure = isHttpsRequest(req);
    const maxAge = Number(process.env.SESSION_COOKIE_MAX_AGE ||
        process.env.REFRESH_COOKIE_MAX_AGE ||
        604800);
    res.setHeader('Set-Cookie', buildCookieParts('session_token', encodeURIComponent(sessionToken), maxAge, secure));
}
function clearSessionCookies(res, req) {
    const secure = isHttpsRequest(req);
    res.setHeader('Set-Cookie', [
        buildCookieParts('session_token', '', 0, secure),
        buildCookieParts('refresh_token', '', 0, secure),
    ]);
}
let AuthController = class AuthController {
    authService;
    constructor(authService) {
        this.authService = authService;
    }
    register(body) {
        return this.authService.register(body);
    }
    async verifyEmail(body, req, res) {
        const data = await this.authService.verifyEmail(body);
        if (data.sessionToken)
            setSessionCookie(res, data.sessionToken, req);
        return data;
    }
    resendOtp(body) {
        return this.authService.resendOtp(body);
    }
    async onboarding(user, body, req, res) {
        const data = await this.authService.completeOnboarding(user.id, body);
        if (data.sessionToken)
            setSessionCookie(res, data.sessionToken, req);
        return data;
    }
    async completeProfile(user, body, req, res) {
        const data = await this.authService.completeOnboarding(user.id, body);
        if (data.sessionToken)
            setSessionCookie(res, data.sessionToken, req);
        return data;
    }
    async login(body, req, res) {
        const data = await this.authService.login(body);
        if (data.sessionToken)
            setSessionCookie(res, data.sessionToken, req);
        return data;
    }
    async refresh(body, req, res) {
        const cookies = parseCookies(req);
        const token = body?.sessionToken ||
            body?.refreshToken ||
            cookies.session_token ||
            cookies.refresh_token;
        const data = await this.authService.refreshSession(token);
        if (data.sessionToken)
            setSessionCookie(res, data.sessionToken, req);
        return data;
    }
    async logout(body, req, res) {
        const cookies = parseCookies(req);
        await this.authService.revokeSessionToken(body?.sessionToken ||
            body?.refreshToken ||
            cookies.session_token ||
            cookies.refresh_token);
        clearSessionCookies(res, req);
        return { success: true, message: 'Đã đăng xuất.' };
    }
    async me(user) {
        const profile = await this.authService.getCurrentUserProfile(user.id);
        return { success: true, data: profile };
    }
};
exports.AuthController = AuthController;
__decorate([
    (0, common_1.Post)('register'),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], AuthController.prototype, "register", null);
__decorate([
    (0, common_1.Post)('verify-email'),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, common_1.Req)()),
    __param(2, (0, common_1.Res)({ passthrough: true })),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object, Object]),
    __metadata("design:returntype", Promise)
], AuthController.prototype, "verifyEmail", null);
__decorate([
    (0, common_1.Post)('resend-otp'),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], AuthController.prototype, "resendOtp", null);
__decorate([
    (0, common_1.Post)('onboarding'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    __param(0, (0, jwt_auth_guard_1.CurrentUser)()),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, common_1.Req)()),
    __param(3, (0, common_1.Res)({ passthrough: true })),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object, Object, Object]),
    __metadata("design:returntype", Promise)
], AuthController.prototype, "onboarding", null);
__decorate([
    (0, common_1.Post)('complete-profile'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    __param(0, (0, jwt_auth_guard_1.CurrentUser)()),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, common_1.Req)()),
    __param(3, (0, common_1.Res)({ passthrough: true })),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object, Object, Object]),
    __metadata("design:returntype", Promise)
], AuthController.prototype, "completeProfile", null);
__decorate([
    (0, common_1.Post)('login'),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, common_1.Req)()),
    __param(2, (0, common_1.Res)({ passthrough: true })),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object, Object]),
    __metadata("design:returntype", Promise)
], AuthController.prototype, "login", null);
__decorate([
    (0, common_1.Post)('refresh'),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, common_1.Req)()),
    __param(2, (0, common_1.Res)({ passthrough: true })),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object, Object]),
    __metadata("design:returntype", Promise)
], AuthController.prototype, "refresh", null);
__decorate([
    (0, common_1.Post)('logout'),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, common_1.Req)()),
    __param(2, (0, common_1.Res)({ passthrough: true })),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object, Object]),
    __metadata("design:returntype", Promise)
], AuthController.prototype, "logout", null);
__decorate([
    (0, common_1.Get)('me'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    __param(0, (0, jwt_auth_guard_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], AuthController.prototype, "me", null);
exports.AuthController = AuthController = __decorate([
    (0, common_1.Controller)('auth'),
    __metadata("design:paramtypes", [auth_service_1.AuthService])
], AuthController);
//# sourceMappingURL=auth.controller.js.map