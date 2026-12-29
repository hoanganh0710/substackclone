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
exports.PostsController = void 0;
const common_1 = require("@nestjs/common");
const posts_service_1 = require("./posts.service");
const jwt_auth_guard_1 = require("../auth/jwt-auth.guard");
let PostsController = class PostsController {
    postsService;
    constructor(postsService) {
        this.postsService = postsService;
    }
    toServiceActor(actor) {
        return {
            userId: actor?.id ?? null,
            role: (actor?.role || 'user').toLowerCase(),
        };
    }
    parseCategoryIds(raw) {
        return (raw || '')
            .split(',')
            .map((s) => Number(s.trim()))
            .filter((n) => Number.isFinite(n) && n > 0);
    }
    parseLimit(raw, fallback = 20, max = 50) {
        const n = Number(raw);
        if (!Number.isFinite(n) || n <= 0)
            return fallback;
        return Math.min(Math.max(Math.floor(n), 1), max);
    }
    parsePage(raw) {
        const n = Number(raw);
        if (!Number.isFinite(n) || n <= 0)
            return 1;
        return Math.floor(n);
    }
    getRecommended(categoryIdsRaw, limitRaw, q, lang, strictLang, actor) {
        const categoryIds = this.parseCategoryIds(categoryIdsRaw);
        const limit = this.parseLimit(limitRaw, 12, 30);
        const isStrictLang = strictLang === '1' || String(strictLang || '').toLowerCase() === 'true';
        return this.postsService.getRecommendedPosts({
            categoryIds,
            limit,
            q,
            lang,
            strictLang: isStrictLang,
            actorUserId: actor?.id ?? null,
        });
    }
    getTrending(lang, categoryIdsRaw, limitRaw, actor) {
        const categoryIds = this.parseCategoryIds(categoryIdsRaw);
        const limit = this.parseLimit(limitRaw, 20, 50);
        return this.postsService.getTrendingPosts({
            lang,
            strictLang: true,
            categoryIds,
            limit,
            actorUserId: actor?.id ?? null,
        });
    }
    findPublished(q, feed, seen, lang, strictLang, categoryIdsRaw, limitRaw, pageRaw, actor) {
        const userId = actor?.id ?? null;
        const seenIds = (seen || '')
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean);
        const categoryIds = this.parseCategoryIds(categoryIdsRaw);
        const isStrictLang = strictLang === '1' || String(strictLang || '').toLowerCase() === 'true';
        const limit = this.parseLimit(limitRaw, 20, 50);
        const page = this.parsePage(pageRaw);
        if (feed || userId || categoryIds.length > 0) {
            return this.postsService.findFeed(userId, feed || 'for_you', q, seenIds, lang, isStrictLang, categoryIds, limit, page);
        }
        return this.postsService.findPublished(q, lang, isStrictLang, userId, limit, page);
    }
    findMine(actor, status) {
        return this.postsService.findMine(actor.id, status);
    }
    findForAdmin(status) {
        return this.postsService.findForAdmin(status);
    }
    createReport(actor, body) {
        return this.postsService.createReport(actor.id, body);
    }
    incrementView(id) {
        return this.postsService.incrementView(Number(id));
    }
    create(actor, body) {
        return this.postsService.create(this.toServiceActor(actor), body);
    }
    updateMine(id, actor, body) {
        return this.postsService.updateMine(Number(id), this.toServiceActor(actor), body);
    }
    deleteMine(id, actor) {
        return this.postsService.deleteMine(Number(id), this.toServiceActor(actor));
    }
    deleteCommentOnMyPost(postId, commentId, actor) {
        return this.postsService.deleteCommentOnMyPost(Number(postId), Number(commentId), this.toServiceActor(actor));
    }
    approvePost(id, actor) {
        return this.postsService.reviewPost(Number(id), 'published', actor.id);
    }
    rejectPost(id, actor, body) {
        const reason = body?.reject_reason ?? body?.rejection_reason;
        return this.postsService.reviewPost(Number(id), 'rejected', actor.id, reason);
    }
    getReactions(id, actor) {
        return this.postsService.getPostReactions(Number(id), actor?.id ?? null);
    }
    toggleReaction(id, actor, body) {
        return this.postsService.togglePostReaction(Number(id), actor.id, body?.type || 'like');
    }
    getComments(id) {
        return this.postsService.getPostComments(Number(id));
    }
    createComment(id, actor, body) {
        return this.postsService.createComment(Number(id), actor.id, body?.content, body?.parent_id);
    }
};
exports.PostsController = PostsController;
__decorate([
    (0, common_1.Get)('recommended'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.OptionalJwtAuthGuard),
    __param(0, (0, common_1.Query)('categoryIds')),
    __param(1, (0, common_1.Query)('limit')),
    __param(2, (0, common_1.Query)('q')),
    __param(3, (0, common_1.Query)('lang')),
    __param(4, (0, common_1.Query)('strict_lang')),
    __param(5, (0, jwt_auth_guard_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, String, String, String, Object]),
    __metadata("design:returntype", void 0)
], PostsController.prototype, "getRecommended", null);
__decorate([
    (0, common_1.Get)('trending'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.OptionalJwtAuthGuard),
    __param(0, (0, common_1.Query)('lang')),
    __param(1, (0, common_1.Query)('categoryIds')),
    __param(2, (0, common_1.Query)('limit')),
    __param(3, (0, jwt_auth_guard_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, String, Object]),
    __metadata("design:returntype", void 0)
], PostsController.prototype, "getTrending", null);
__decorate([
    (0, common_1.Get)(),
    (0, common_1.UseGuards)(jwt_auth_guard_1.OptionalJwtAuthGuard),
    __param(0, (0, common_1.Query)('q')),
    __param(1, (0, common_1.Query)('feed')),
    __param(2, (0, common_1.Query)('seen')),
    __param(3, (0, common_1.Query)('lang')),
    __param(4, (0, common_1.Query)('strict_lang')),
    __param(5, (0, common_1.Query)('categoryIds')),
    __param(6, (0, common_1.Query)('limit')),
    __param(7, (0, common_1.Query)('page')),
    __param(8, (0, jwt_auth_guard_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, String, String, String, String, String, String, Object]),
    __metadata("design:returntype", void 0)
], PostsController.prototype, "findPublished", null);
__decorate([
    (0, common_1.Get)('mine'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    __param(0, (0, jwt_auth_guard_1.CurrentUser)()),
    __param(1, (0, common_1.Query)('status')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], PostsController.prototype, "findMine", null);
__decorate([
    (0, common_1.Get)('admin/review'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, jwt_auth_guard_1.RolesGuard),
    (0, jwt_auth_guard_1.Roles)('admin'),
    __param(0, (0, common_1.Query)('status')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], PostsController.prototype, "findForAdmin", null);
__decorate([
    (0, common_1.Post)('reports'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    __param(0, (0, jwt_auth_guard_1.CurrentUser)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], PostsController.prototype, "createReport", null);
__decorate([
    (0, common_1.Post)(':id/view'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], PostsController.prototype, "incrementView", null);
__decorate([
    (0, common_1.Post)(),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, jwt_auth_guard_1.RolesGuard),
    (0, jwt_auth_guard_1.Roles)('blogger', 'admin'),
    __param(0, (0, jwt_auth_guard_1.CurrentUser)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], PostsController.prototype, "create", null);
__decorate([
    (0, common_1.Patch)(':id'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, jwt_auth_guard_1.RolesGuard),
    (0, jwt_auth_guard_1.Roles)('blogger', 'admin'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, jwt_auth_guard_1.CurrentUser)()),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object]),
    __metadata("design:returntype", void 0)
], PostsController.prototype, "updateMine", null);
__decorate([
    (0, common_1.Delete)(':id'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, jwt_auth_guard_1.RolesGuard),
    (0, jwt_auth_guard_1.Roles)('blogger', 'admin'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, jwt_auth_guard_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", void 0)
], PostsController.prototype, "deleteMine", null);
__decorate([
    (0, common_1.Delete)(':postId/comments/:commentId'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    __param(0, (0, common_1.Param)('postId')),
    __param(1, (0, common_1.Param)('commentId')),
    __param(2, (0, jwt_auth_guard_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, Object]),
    __metadata("design:returntype", void 0)
], PostsController.prototype, "deleteCommentOnMyPost", null);
__decorate([
    (0, common_1.Patch)(':id/approve'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, jwt_auth_guard_1.RolesGuard),
    (0, jwt_auth_guard_1.Roles)('admin'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, jwt_auth_guard_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", void 0)
], PostsController.prototype, "approvePost", null);
__decorate([
    (0, common_1.Patch)(':id/reject'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, jwt_auth_guard_1.RolesGuard),
    (0, jwt_auth_guard_1.Roles)('admin'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, jwt_auth_guard_1.CurrentUser)()),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object]),
    __metadata("design:returntype", void 0)
], PostsController.prototype, "rejectPost", null);
__decorate([
    (0, common_1.Get)(':id/reactions'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.OptionalJwtAuthGuard),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, jwt_auth_guard_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", void 0)
], PostsController.prototype, "getReactions", null);
__decorate([
    (0, common_1.Post)(':id/reactions'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, jwt_auth_guard_1.CurrentUser)()),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object]),
    __metadata("design:returntype", void 0)
], PostsController.prototype, "toggleReaction", null);
__decorate([
    (0, common_1.Get)(':id/comments'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], PostsController.prototype, "getComments", null);
__decorate([
    (0, common_1.Post)(':id/comments'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, jwt_auth_guard_1.CurrentUser)()),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object]),
    __metadata("design:returntype", void 0)
], PostsController.prototype, "createComment", null);
exports.PostsController = PostsController = __decorate([
    (0, common_1.Controller)('posts'),
    __metadata("design:paramtypes", [posts_service_1.PostsService])
], PostsController);
//# sourceMappingURL=posts.controller.js.map