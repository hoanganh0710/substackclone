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
exports.BloggerRequestsController = void 0;
const common_1 = require("@nestjs/common");
const jwt_auth_guard_1 = require("../auth/jwt-auth.guard");
const blogger_requests_service_1 = require("./blogger-requests.service");
let BloggerRequestsController = class BloggerRequestsController {
    bloggerRequestsService;
    constructor(bloggerRequestsService) {
        this.bloggerRequestsService = bloggerRequestsService;
    }
    async getMyRequest(user) {
        const data = await this.bloggerRequestsService.getMyLatestRequest(user.id);
        return { success: true, data };
    }
    createRequest(user, body) {
        return this.bloggerRequestsService.createRequest(user.id, body?.reason);
    }
    async listRequests(user, status) {
        const data = await this.bloggerRequestsService.listRequests(user.id, status);
        return { success: true, data };
    }
    reviewRequest(user, id, body) {
        return this.bloggerRequestsService.reviewRequest(user.id, id, body?.action);
    }
};
exports.BloggerRequestsController = BloggerRequestsController;
__decorate([
    (0, common_1.Get)('me'),
    __param(0, (0, jwt_auth_guard_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], BloggerRequestsController.prototype, "getMyRequest", null);
__decorate([
    (0, common_1.Post)(),
    __param(0, (0, jwt_auth_guard_1.CurrentUser)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], BloggerRequestsController.prototype, "createRequest", null);
__decorate([
    (0, common_1.Get)(),
    __param(0, (0, jwt_auth_guard_1.CurrentUser)()),
    __param(1, (0, common_1.Query)('status')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", Promise)
], BloggerRequestsController.prototype, "listRequests", null);
__decorate([
    (0, common_1.Patch)(':id/review'),
    __param(0, (0, jwt_auth_guard_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, Object]),
    __metadata("design:returntype", void 0)
], BloggerRequestsController.prototype, "reviewRequest", null);
exports.BloggerRequestsController = BloggerRequestsController = __decorate([
    (0, common_1.Controller)('api/blogger-requests'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    __metadata("design:paramtypes", [blogger_requests_service_1.BloggerRequestsService])
], BloggerRequestsController);
//# sourceMappingURL=blogger-requests.controller.js.map