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
exports.FollowsService = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("typeorm");
let FollowsService = class FollowsService {
    dataSource;
    constructor(dataSource) {
        this.dataSource = dataSource;
    }
    parseUserId(raw) {
        if (raw == null || raw === '')
            return null;
        const n = Number(raw);
        return Number.isFinite(n) && n > 0 ? n : null;
    }
    async toggleFollow(followerIdRaw, targetUserIdRaw) {
        const followerId = this.parseUserId(followerIdRaw);
        const targetUserId = this.parseUserId(targetUserIdRaw);
        if (!followerId) {
            throw new common_1.ForbiddenException('Vui lòng đăng nhập để theo dõi người dùng.');
        }
        if (!targetUserId) {
            throw new common_1.BadRequestException('targetUserId không hợp lệ.');
        }
        if (followerId === targetUserId) {
            throw new common_1.BadRequestException('Bạn không thể tự theo dõi chính mình.');
        }
        const users = await this.dataSource.query('SELECT `id` FROM `users` WHERE `id` = ? LIMIT 1', [targetUserId]);
        if (!users.length) {
            throw new common_1.NotFoundException('Không tìm thấy người dùng cần theo dõi.');
        }
        const existing = await this.dataSource.query('SELECT `follower_id`, `following_id` FROM `follows` WHERE `follower_id` = ? AND `following_id` = ? LIMIT 1', [followerId, targetUserId]);
        let following = false;
        if (existing.length > 0) {
            await this.dataSource.query('DELETE FROM `follows` WHERE `follower_id` = ? AND `following_id` = ?', [followerId, targetUserId]);
            following = false;
        }
        else {
            await this.dataSource.query('INSERT INTO `follows` (`follower_id`, `following_id`, `created_at`) VALUES (?, ?, NOW())', [followerId, targetUserId]);
            following = true;
        }
        const stats = await this.getStats(targetUserId, followerId);
        return {
            success: true,
            following,
            message: following ? 'Đã theo dõi người dùng.' : 'Đã hủy theo dõi người dùng.',
            data: stats,
        };
    }
    async getBatchStats(idsRaw, currentUserIdRaw) {
        const ids = Array.from(new Set(String(idsRaw || '')
            .split(',')
            .map((s) => this.parseUserId(s.trim()))
            .filter((n) => n !== null))).slice(0, 100);
        if (ids.length === 0) {
            return { success: true, data: [] };
        }
        const currentUserId = this.parseUserId(currentUserIdRaw);
        const placeholders = ids.map(() => '?').join(',');
        const [followersRows, followingRows, mineRows] = await Promise.all([
            this.dataSource
                .query(`SELECT \`following_id\` AS \`user_id\`, COUNT(*) AS \`count\`
           FROM \`follows\`
           WHERE \`following_id\` IN (${placeholders})
           GROUP BY \`following_id\``, ids)
                .catch(() => []),
            this.dataSource
                .query(`SELECT \`follower_id\` AS \`user_id\`, COUNT(*) AS \`count\`
           FROM \`follows\`
           WHERE \`follower_id\` IN (${placeholders})
           GROUP BY \`follower_id\``, ids)
                .catch(() => []),
            currentUserId
                ? this.dataSource
                    .query(`SELECT \`following_id\`
               FROM \`follows\`
               WHERE \`follower_id\` = ? AND \`following_id\` IN (${placeholders})`, [currentUserId, ...ids])
                    .catch(() => [])
                : Promise.resolve([]),
        ]);
        const followersMap = new Map();
        for (const r of followersRows) {
            followersMap.set(Number(r.user_id), Number(r.count || 0));
        }
        const followingCountMap = new Map();
        for (const r of followingRows) {
            followingCountMap.set(Number(r.user_id), Number(r.count || 0));
        }
        const isFollowingSet = new Set();
        for (const r of mineRows) {
            isFollowingSet.add(Number(r.following_id));
        }
        return {
            success: true,
            data: ids.map((id) => ({
                user_id: String(id),
                followers_count: followersMap.get(id) ?? 0,
                following_count: followingCountMap.get(id) ?? 0,
                is_following: currentUserId ? isFollowingSet.has(id) : false,
            })),
        };
    }
    async getStats(targetUserIdRaw, currentUserIdRaw) {
        const targetUserId = this.parseUserId(targetUserIdRaw);
        if (!targetUserId) {
            throw new common_1.BadRequestException('userId không hợp lệ.');
        }
        const currentUserId = this.parseUserId(currentUserIdRaw);
        const [followersRow] = await this.dataSource.query('SELECT COUNT(*) AS `count` FROM `follows` WHERE `following_id` = ?', [targetUserId]);
        const [followingRow] = await this.dataSource.query('SELECT COUNT(*) AS `count` FROM `follows` WHERE `follower_id` = ?', [targetUserId]);
        let isFollowing = false;
        if (currentUserId && currentUserId !== targetUserId) {
            const mine = await this.dataSource.query('SELECT `follower_id` FROM `follows` WHERE `follower_id` = ? AND `following_id` = ? LIMIT 1', [currentUserId, targetUserId]);
            isFollowing = mine.length > 0;
        }
        return {
            user_id: String(targetUserId),
            followers_count: Number(followersRow?.count || 0),
            following_count: Number(followingRow?.count || 0),
            is_following: isFollowing,
        };
    }
    async getFollowers(targetUserIdRaw, currentUserIdRaw) {
        const targetUserId = this.parseUserId(targetUserIdRaw);
        if (!targetUserId)
            throw new common_1.BadRequestException('userId không hợp lệ.');
        const currentUserId = this.parseUserId(currentUserIdRaw);
        const rows = await this.dataSource.query(`SELECT u.id, u.display_name, u.handle, u.avatar_url, u.bio, f.created_at AS followed_at
       FROM follows f
       INNER JOIN users u ON u.id = f.follower_id
       WHERE f.following_id = ?
       ORDER BY f.created_at DESC, f.follower_id DESC`, [targetUserId]);
        const followingSet = await this.getFollowingSet(currentUserId);
        return {
            success: true,
            data: rows.map((r) => ({
                id: String(r.id),
                display_name: r.display_name,
                handle: r.handle,
                avatar_url: r.avatar_url || 'https://i.pravatar.cc/150?img=12',
                bio: r.bio || '',
                followed_at: r.followed_at,
                is_following: followingSet.has(Number(r.id)),
            })),
        };
    }
    async getFollowing(targetUserIdRaw, currentUserIdRaw) {
        const targetUserId = this.parseUserId(targetUserIdRaw);
        if (!targetUserId)
            throw new common_1.BadRequestException('userId không hợp lệ.');
        const currentUserId = this.parseUserId(currentUserIdRaw);
        const rows = await this.dataSource.query(`SELECT u.id, u.display_name, u.handle, u.avatar_url, u.bio, f.created_at AS followed_at
       FROM follows f
       INNER JOIN users u ON u.id = f.following_id
       WHERE f.follower_id = ?
       ORDER BY f.created_at DESC, f.following_id DESC`, [targetUserId]);
        const followingSet = await this.getFollowingSet(currentUserId);
        return {
            success: true,
            data: rows.map((r) => ({
                id: String(r.id),
                display_name: r.display_name,
                handle: r.handle,
                avatar_url: r.avatar_url || 'https://i.pravatar.cc/150?img=12',
                bio: r.bio || '',
                followed_at: r.followed_at,
                is_following: followingSet.has(Number(r.id)),
            })),
        };
    }
    async getFollowingSet(userId) {
        if (!userId)
            return new Set();
        const rows = await this.dataSource.query('SELECT `following_id` FROM `follows` WHERE `follower_id` = ?', [userId]);
        return new Set(rows.map((r) => Number(r.following_id)));
    }
};
exports.FollowsService = FollowsService;
exports.FollowsService = FollowsService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [typeorm_1.DataSource])
], FollowsService);
//# sourceMappingURL=follows.service.js.map