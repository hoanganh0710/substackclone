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
exports.InteractionsService = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("typeorm");
const ALLOWED_REACTION_TYPES = ['like', 'love', 'insightful'];
let InteractionsService = class InteractionsService {
    dataSource;
    constructor(dataSource) {
        this.dataSource = dataSource;
    }
    parsePositiveInt(raw) {
        const n = Number(raw);
        return Number.isSafeInteger(n) && n > 0 ? n : null;
    }
    async ensurePostExists(postId) {
        const rows = await this.dataSource.query(`SELECT id, author_id, slug, title FROM posts WHERE id = ? LIMIT 1`, [postId]);
        if (!rows?.length) {
            throw new common_1.NotFoundException('Bài viết không tồn tại.');
        }
        return rows[0];
    }
    async getPostReactions(postIdRaw, currentUserId) {
        const postId = this.parsePositiveInt(postIdRaw);
        if (!postId)
            throw new common_1.BadRequestException('ID bài viết không hợp lệ.');
        const rows = await this.dataSource.query(`SELECT type, COUNT(*) AS count
       FROM reactions
       WHERE target_type = 'post' AND target_id = ?
       GROUP BY type`, [postId]);
        const counts = { like: 0, love: 0, insightful: 0 };
        let total = 0;
        for (const r of rows || []) {
            const c = Number(r.count || 0);
            if (r.type)
                counts[String(r.type)] = c;
            total += c;
        }
        let myReaction = null;
        if (currentUserId) {
            const mine = await this.dataSource.query(`SELECT type FROM reactions
         WHERE target_type = 'post' AND target_id = ? AND user_id = ?
         LIMIT 1`, [postId, currentUserId]);
            if (mine?.length)
                myReaction = mine[0].type;
        }
        return {
            success: true,
            data: {
                post_id: postId,
                total,
                counts,
                my_reaction: myReaction,
            },
        };
    }
    async togglePostReaction(postIdRaw, userIdRaw, rawType) {
        const postId = this.parsePositiveInt(postIdRaw);
        if (!postId)
            throw new common_1.BadRequestException('ID bài viết không hợp lệ.');
        if (!userIdRaw) {
            throw new common_1.UnauthorizedException('Vui lòng đăng nhập để thả cảm xúc.');
        }
        const type = String(rawType || 'like').trim().toLowerCase();
        if (!ALLOWED_REACTION_TYPES.includes(type)) {
            throw new common_1.BadRequestException('Loại cảm xúc không hợp lệ.');
        }
        await this.ensurePostExists(postId);
        const existing = await this.dataSource.query(`SELECT id, type FROM reactions
       WHERE target_type = 'post' AND target_id = ? AND user_id = ?
       LIMIT 1`, [postId, userIdRaw]);
        let action = 'added';
        if (existing?.length) {
            if (existing[0].type === type) {
                await this.dataSource.query(`DELETE FROM reactions WHERE id = ?`, [
                    existing[0].id,
                ]);
                action = 'removed';
            }
            else {
                await this.dataSource.query(`UPDATE reactions SET type = ?, created_at = NOW() WHERE id = ?`, [type, existing[0].id]);
                action = 'updated';
            }
        }
        else {
            await this.dataSource.query(`INSERT INTO reactions (user_id, target_type, target_id, type, created_at)
         VALUES (?, 'post', ?, ?, NOW())`, [userIdRaw, postId, type]);
            action = 'added';
        }
        const summary = await this.getPostReactions(String(postId), userIdRaw);
        return {
            success: true,
            action,
            data: summary.data,
        };
    }
    async getPostComments(postIdRaw) {
        const postId = this.parsePositiveInt(postIdRaw);
        if (!postId)
            throw new common_1.BadRequestException('ID bài viết không hợp lệ.');
        const rows = await this.dataSource.query(`SELECT c.id, c.post_id, c.user_id, c.parent_id, c.content, c.created_at,
              u.display_name, u.handle, u.avatar_url
       FROM comments c
       INNER JOIN users u ON u.id = c.user_id
       WHERE c.post_id = ?
       ORDER BY c.created_at ASC, c.id ASC`, [postId]);
        return {
            success: true,
            data: (rows || []).map((r) => ({
                id: r.id,
                post_id: r.post_id,
                user_id: r.user_id,
                parent_id: r.parent_id ?? null,
                content: r.content,
                created_at: r.created_at,
                author: {
                    id: r.user_id,
                    display_name: r.display_name,
                    handle: r.handle,
                    avatar_url: r.avatar_url || 'https://i.pravatar.cc/150',
                },
            })),
        };
    }
    async createPostComment(postIdRaw, userIdRaw, contentRaw, parentIdRaw) {
        const postId = this.parsePositiveInt(postIdRaw);
        if (!postId)
            throw new common_1.BadRequestException('ID bài viết không hợp lệ.');
        if (!userIdRaw) {
            throw new common_1.UnauthorizedException('Vui lòng đăng nhập để bình luận.');
        }
        const content = String(contentRaw || '').trim();
        if (!content) {
            throw new common_1.BadRequestException('Nội dung bình luận không được để trống.');
        }
        if (content.length > 2000) {
            throw new common_1.BadRequestException('Bình luận tối đa 2000 ký tự.');
        }
        await this.ensurePostExists(postId);
        const parentId = parentIdRaw != null && parentIdRaw !== ''
            ? this.parsePositiveInt(parentIdRaw)
            : null;
        const result = await this.dataSource.query(`INSERT INTO comments (post_id, user_id, parent_id, content, created_at)
       VALUES (?, ?, ?, ?, NOW())`, [postId, userIdRaw, parentId, content]);
        const insertId = result?.insertId;
        const rows = await this.dataSource.query(`SELECT c.id, c.post_id, c.user_id, c.parent_id, c.content, c.created_at,
              u.display_name, u.handle, u.avatar_url
       FROM comments c
       INNER JOIN users u ON u.id = c.user_id
       WHERE c.id = ?
       LIMIT 1`, [insertId]);
        const r = rows?.[0];
        return {
            success: true,
            data: r
                ? {
                    id: r.id,
                    post_id: r.post_id,
                    user_id: r.user_id,
                    parent_id: r.parent_id ?? null,
                    content: r.content,
                    created_at: r.created_at,
                    author: {
                        id: r.user_id,
                        display_name: r.display_name,
                        handle: r.handle,
                        avatar_url: r.avatar_url || 'https://i.pravatar.cc/150',
                    },
                }
                : null,
        };
    }
};
exports.InteractionsService = InteractionsService;
exports.InteractionsService = InteractionsService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [typeorm_1.DataSource])
], InteractionsService);
//# sourceMappingURL=interactions.service.js.map