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
exports.PublicationsController = void 0;
const common_1 = require("@nestjs/common");
const publications_service_1 = require("./publications.service");
const jwt_auth_guard_1 = require("../auth/jwt-auth.guard");
let PublicationsController = class PublicationsController {
    publicationsService;
    constructor(publicationsService) {
        this.publicationsService = publicationsService;
    }
    async findAll(actor) {
        const data = await this.publicationsService.findAll(actor?.id ?? null);
        return { success: true, data };
    }
    async getPosts(id, actor) {
        const data = await this.publicationsService.getPublicationDetailWithPosts(Number(id), actor?.id ?? null);
        return { success: true, data };
    }
    async mySubscriptions(actor) {
        const data = await this.publicationsService.getSubscriptionsByUser(actor.id);
        return { success: true, data };
    }
    async create(body, actor) {
        const data = await this.publicationsService.create(actor.id, body);
        return { success: true, data };
    }
    async update(id, body, actor) {
        const data = await this.publicationsService.update(Number(id), actor.id, body);
        return { success: true, data };
    }
    async remove(id, actor) {
        await this.publicationsService.remove(Number(id), actor.id);
        return { success: true };
    }
    async subscribe(id, actor) {
        const data = await this.publicationsService.subscribe(Number(id), actor.id);
        return { success: true, subscribed: true, data };
    }
    async unsubscribe(id, actor) {
        const data = await this.publicationsService.unsubscribe(Number(id), actor.id);
        return { success: true, subscribed: false, data };
    }
};
exports.PublicationsController = PublicationsController;
__decorate([
    (0, common_1.Get)('publications'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.OptionalJwtAuthGuard),
    __param(0, (0, jwt_auth_guard_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], PublicationsController.prototype, "findAll", null);
__decorate([
    (0, common_1.Get)('publications/:id/posts'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.OptionalJwtAuthGuard),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, jwt_auth_guard_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", Promise)
], PublicationsController.prototype, "getPosts", null);
__decorate([
    (0, common_1.Get)('subscriptions/me'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    __param(0, (0, jwt_auth_guard_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], PublicationsController.prototype, "mySubscriptions", null);
__decorate([
    (0, common_1.Post)('publications'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, jwt_auth_guard_1.RolesGuard),
    (0, jwt_auth_guard_1.Roles)('blogger', 'admin'),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, jwt_auth_guard_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], PublicationsController.prototype, "create", null);
__decorate([
    (0, common_1.Put)('publications/:id'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, jwt_auth_guard_1.RolesGuard),
    (0, jwt_auth_guard_1.Roles)('blogger', 'admin'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, jwt_auth_guard_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object]),
    __metadata("design:returntype", Promise)
], PublicationsController.prototype, "update", null);
__decorate([
    (0, common_1.Delete)('publications/:id'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, jwt_auth_guard_1.RolesGuard),
    (0, jwt_auth_guard_1.Roles)('blogger', 'admin'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, jwt_auth_guard_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", Promise)
], PublicationsController.prototype, "remove", null);
__decorate([
    (0, common_1.Post)('publications/:id/subscribe'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, jwt_auth_guard_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", Promise)
], PublicationsController.prototype, "subscribe", null);
__decorate([
    (0, common_1.Delete)('publications/:id/subscribe'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, jwt_auth_guard_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", Promise)
], PublicationsController.prototype, "unsubscribe", null);
exports.PublicationsController = PublicationsController = __decorate([
    (0, common_1.Controller)('publications'),
    __metadata("design:paramtypes", [publications_service_1.PublicationsService])
], PublicationsController);
//# sourceMappingURL=publications.controller.js.map