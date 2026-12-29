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
exports.FollowsController = void 0;
const common_1 = require("@nestjs/common");
const follows_service_1 = require("./follows.service");
const jwt_auth_guard_1 = require("../auth/jwt-auth.guard");
let FollowsController = class FollowsController {
    followsService;
    constructor(followsService) {
        this.followsService = followsService;
    }
    toggle(targetUserId, user) {
        return this.followsService.toggleFollow(String(user.id), targetUserId);
    }
    batchStats(ids, user) {
        return this.followsService.getBatchStats(ids, user?.id != null ? String(user.id) : undefined);
    }
    stats(userId, user) {
        return this.followsService.getStats(userId, user?.id != null ? String(user.id) : undefined);
    }
    followers(userId, user) {
        return this.followsService.getFollowers(userId, user?.id != null ? String(user.id) : undefined);
    }
    following(userId, user) {
        return this.followsService.getFollowing(userId, user?.id != null ? String(user.id) : undefined);
    }
};
exports.FollowsController = FollowsController;
__decorate([
    (0, common_1.Post)(':targetUserId/toggle'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    __param(0, (0, common_1.Param)('targetUserId')),
    __param(1, (0, jwt_auth_guard_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", void 0)
], FollowsController.prototype, "toggle", null);
__decorate([
    (0, common_1.Get)('stats'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.OptionalJwtAuthGuard),
    __param(0, (0, common_1.Query)('ids')),
    __param(1, (0, jwt_auth_guard_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", void 0)
], FollowsController.prototype, "batchStats", null);
__decorate([
    (0, common_1.Get)(':userId/stats'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.OptionalJwtAuthGuard),
    __param(0, (0, common_1.Param)('userId')),
    __param(1, (0, jwt_auth_guard_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", void 0)
], FollowsController.prototype, "stats", null);
__decorate([
    (0, common_1.Get)(':userId/followers'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.OptionalJwtAuthGuard),
    __param(0, (0, common_1.Param)('userId')),
    __param(1, (0, jwt_auth_guard_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", void 0)
], FollowsController.prototype, "followers", null);
__decorate([
    (0, common_1.Get)(':userId/following'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.OptionalJwtAuthGuard),
    __param(0, (0, common_1.Param)('userId')),
    __param(1, (0, jwt_auth_guard_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", void 0)
], FollowsController.prototype, "following", null);
exports.FollowsController = FollowsController = __decorate([
    (0, common_1.Controller)('api/follows'),
    __metadata("design:paramtypes", [follows_service_1.FollowsService])
], FollowsController);
//# sourceMappingURL=follows.controller.js.map