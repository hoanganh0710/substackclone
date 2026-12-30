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
exports.NotificationsService = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("typeorm");
const READ_ALL_SENTINEL = '__ALL__';
const MAX_NOTIFICATION_ID_LEN = 191;
let NotificationsService = class NotificationsService {
    dataSource;
    tableReadyPromise = null;
    constructor(dataSource) {
        this.dataSource = dataSource;
    }
    parseUserId(raw) {
        if (raw == null || raw === '')
            return null;
        const n = Number(raw);
        return Number.isSafeInteger(n) && n > 0 ? n : null;
    }
    isEnglish(langRaw) {
        return String(langRaw || '').trim().toLowerCase().startsWith('en');
    }
    toIsoDate(val) {
        if (val == null || val === '')
            return new Date().toISOString();
        const d = val instanceof Date ? val : new Date(val);
        return Number.isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString();
    }
    toTimestampKey(val, fallback) {
        if (val == null || val === '')
            return String(fallback);
        const d = val instanceof Date ? val : new Date(val);
        if (!Number.isNaN(d.getTime()))
            return String(d.getTime());
        return (String(val)
            .replace(/[^a-zA-Z0-9_-]/g, '')
            .slice(0, 40) || String(fallback));
    }
    async ensureReadTable() {
        if (!this.tableReadyPromise) {
            this.tableReadyPromise = this.dataSource
                .query(`CREATE TABLE IF NOT EXISTS notification_reads (
            user_id BIGINT UNSIGNED NOT NULL,
            notification_id VARCHAR(${MAX_NOTIFICATION_ID_LEN}) NOT NULL,
            read_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
            PRIMARY KEY (user_id, notification_id)
          ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`)
                .then(() => true)
                .catch((err) => {
                console.error('[NotificationsService create notification_reads error]', err?.message || err);
                this.tableReadyPromise = null;
                return false;
            });
        }
        return this.tableReadyPromise;
    }
    async safeQuery(sql, params) {
        try {
            const rows = await this.dataSource.query(sql, params);
            return Array.isArray(rows) ? rows : [];
        }
        catch (err) {
            console.error('[NotificationsService SQL error]', err?.message || err, {
                params,
                sql,
            });
            return [];
        }
    }
    toAngularUrl(rawUrl, fallback = '/') {
        const val = String(rawUrl || '').trim();
        if (!val)
            return fallback;
        if (val.startsWith('/'))
            return val;
        if (val.startsWith('index.html'))
            return '/';
        if (val.startsWith('my-posts.html'))
            return '/my-posts';
        if (val.startsWith('profile.html')) {
            const q = val.split('?')[1];
            return q ? `/profile?${q}` : '/profile';
        }
        if (val.startsWith('post-detail.html')) {
            const q = val.split('?')[1];
            return q ? `/post-detail?${q}` : '/';
        }
        return `/${val.replace(/^\/+/, '')}`;
    }
    async createReportNotification(_input) {
        return { success: true, persisted: false };
    }
    async collectUserItems(userId, isEn) {
        const items = [];
        const follows = await this.safeQuery(`SELECT f.follower_id, f.created_at, u.display_name, u.handle, u.avatar_url
       FROM follows f
       INNER JOIN users u ON CAST(u.id AS UNSIGNED) = CAST(f.follower_id AS UNSIGNED)
       WHERE CAST(f.following_id AS UNSIGNED) = ?
       ORDER BY f.created_at DESC
       LIMIT 15`, [userId]);
        for (const r of follows) {
            const timeKey = this.toTimestampKey(r.created_at, r.follower_id);
            items.push({
                id: `follow-${r.follower_id}-${timeKey}`,
                type: 'follow',
                actor_name: r.display_name || (isEn ? 'User' : 'Người dùng'),
                actor_handle: r.handle || 'user',
                actor_avatar: r.avatar_url || 'https://i.pravatar.cc/150',
                message: isEn ? 'followed you' : 'đã theo dõi bạn',
                target_url: this.toAngularUrl(`profile.html?handle=${encodeURIComponent(r.handle || '')}`, '/profile'),
                created_at: this.toIsoDate(r.created_at),
                is_read: false,
            });
        }
        const reactions = await this.safeQuery(`SELECT r.id, r.user_id, r.type AS reaction_type, r.target_id, r.created_at,
              u.display_name, u.handle, u.avatar_url, p.title, p.slug
       FROM reactions r
       INNER JOIN posts p ON CAST(p.id AS UNSIGNED) = CAST(r.target_id AS UNSIGNED)
         AND LOWER(COALESCE(r.target_type, 'post')) = 'post'
       INNER JOIN users u ON CAST(u.id AS UNSIGNED) = CAST(r.user_id AS UNSIGNED)
       WHERE CAST(p.author_id AS UNSIGNED) = ?
         AND CAST(r.user_id AS UNSIGNED) <> ?
       ORDER BY r.created_at DESC
       LIMIT 15`, [userId, userId]);
        for (const r of reactions) {
            const postLabel = r.title || r.slug || '';
            const msg = isEn
                ? r.reaction_type === 'insightful'
                    ? `marked post "${postLabel}" as insightful`
                    : `liked post "${postLabel}"`
                : (() => {
                    const rxLabel = r.reaction_type === 'love'
                        ? 'yêu thích'
                        : r.reaction_type === 'insightful'
                            ? 'đánh giá sâu sắc'
                            : 'thích';
                    return `đã ${rxLabel} bài viết "${postLabel}"`;
                })();
            items.push({
                id: `rx-${r.id}`,
                type: 'reaction',
                actor_name: r.display_name || (isEn ? 'User' : 'Người dùng'),
                actor_handle: r.handle || 'user',
                actor_avatar: r.avatar_url || 'https://i.pravatar.cc/150',
                message: msg,
                target_url: this.toAngularUrl(`post-detail.html?slug=${encodeURIComponent(r.slug || '')}`, '/'),
                created_at: this.toIsoDate(r.created_at),
                is_read: false,
            });
        }
        const comments = await this.safeQuery(`SELECT c.id, c.user_id, c.post_id, c.created_at,
              u.display_name, u.handle, u.avatar_url, p.title, p.slug
       FROM comments c
       INNER JOIN posts p ON CAST(p.id AS UNSIGNED) = CAST(c.post_id AS UNSIGNED)
       INNER JOIN users u ON CAST(u.id AS UNSIGNED) = CAST(c.user_id AS UNSIGNED)
       WHERE CAST(p.author_id AS UNSIGNED) = ?
         AND CAST(c.user_id AS UNSIGNED) <> ?
         AND COALESCE(c.is_deleted, 0) = 0
         AND c.deleted_at IS NULL
       ORDER BY c.created_at DESC
       LIMIT 15`, [userId, userId]);
        for (const r of comments) {
            const postLabel = r.title || r.slug || '';
            items.push({
                id: `cmt-${r.id}`,
                type: 'comment',
                actor_name: r.display_name || (isEn ? 'User' : 'Người dùng'),
                actor_handle: r.handle || 'user',
                actor_avatar: r.avatar_url || 'https://i.pravatar.cc/150',
                message: isEn
                    ? `commented on post "${postLabel}"`
                    : `đã bình luận bài viết "${postLabel}"`,
                target_url: this.toAngularUrl(`post-detail.html?slug=${encodeURIComponent(r.slug || '')}`, '/'),
                created_at: this.toIsoDate(r.created_at),
                is_read: false,
            });
        }
        const handledReports = await this.safeQuery(`SELECT r.id, r.status, r.action, r.handle_note, r.handled_at, r.created_at, r.handled_by,
              r.target_type, r.target_id,
              u.display_name, u.handle, u.avatar_url,
              p.slug AS post_slug, p.title AS post_title
       FROM reports r
       LEFT JOIN users u ON CAST(u.id AS UNSIGNED) = CAST(r.handled_by AS UNSIGNED)
       LEFT JOIN posts p ON CAST(p.id AS UNSIGNED) = CAST(r.target_id AS UNSIGNED) AND r.target_type = 'post'
       WHERE CAST(r.reporter_id AS UNSIGNED) = ? AND r.status <> 'pending'
       ORDER BY COALESCE(r.handled_at, r.created_at) DESC, r.id DESC
       LIMIT 15`, [userId]);
        for (const r of handledReports) {
            const timeRaw = r.handled_at || r.created_at;
            const timeKey = this.toTimestampKey(timeRaw, r.id);
            const noteText = r.handle_note
                ? isEn
                    ? ` — Note: ${r.handle_note}`
                    : ` — Ghi chú: ${r.handle_note}`
                : '';
            const msg = isEn
                ? r.status === 'dismissed'
                    ? `dismissed your report #${r.id}${noteText}`
                    : `resolved report #${r.id} (${r.action || 'resolved'})${noteText}`
                : r.status === 'dismissed'
                    ? `đã bác bỏ báo cáo #${r.id} của bạn${noteText}`
                    : `đã xử lý báo cáo #${r.id} (${r.action || 'resolved'})${noteText}`;
            items.push({
                id: `report-reporter-${r.id}-${timeKey}`,
                type: 'report_handled',
                actor_name: r.display_name || (isEn ? 'Admin' : 'Quản trị viên'),
                actor_handle: r.handle || 'admin',
                actor_avatar: r.avatar_url || 'https://i.pravatar.cc/150?u=admin',
                message: msg,
                target_url: this.toAngularUrl(r.post_slug
                    ? `post-detail.html?slug=${encodeURIComponent(r.post_slug)}`
                    : 'index.html', '/'),
                created_at: this.toIsoDate(timeRaw),
                is_read: false,
            });
        }
        const penalizedPosts = await this.safeQuery(`SELECT r.id, r.action, r.handle_note, r.handled_at, r.created_at, r.handled_by,
              p.slug AS post_slug, p.title AS post_title,
              u.display_name, u.handle, u.avatar_url
       FROM reports r
       INNER JOIN posts p ON CAST(p.id AS UNSIGNED) = CAST(r.target_id AS UNSIGNED) AND r.target_type = 'post'
       LEFT JOIN users u ON CAST(u.id AS UNSIGNED) = CAST(r.handled_by AS UNSIGNED)
       WHERE CAST(p.author_id AS UNSIGNED) = ?
         AND r.status = 'resolved'
         AND r.action IN ('delete_target', 'warn', 'ban_user')
       ORDER BY COALESCE(r.handled_at, r.created_at) DESC, r.id DESC
       LIMIT 15`, [userId]);
        for (const r of penalizedPosts) {
            const timeRaw = r.handled_at || r.created_at;
            const timeKey = this.toTimestampKey(timeRaw, r.id);
            const postLabel = r.post_title || r.post_slug || `#${r.id}`;
            const noteText = r.handle_note ? ` (${r.handle_note})` : '';
            const msg = isEn
                ? (() => {
                    const actionLabel = r.action === 'ban_user'
                        ? 'account suspended'
                        : r.action === 'warn'
                            ? 'moderation warning'
                            : 'post removed';
                    return `Moderation notice: ${actionLabel} for "${postLabel}"${noteText}`;
                })()
                : (() => {
                    const actionLabel = r.action === 'ban_user'
                        ? 'tài khoản bị khóa'
                        : r.action === 'warn'
                            ? 'nhận cảnh cáo kiểm duyệt'
                            : 'bài viết bị gỡ';
                    return `Thông báo kiểm duyệt: ${actionLabel} cho "${postLabel}"${noteText}`;
                })();
            items.push({
                id: `report-author-${r.id}-${timeKey}`,
                type: 'moderation_action',
                actor_name: r.display_name || (isEn ? 'Admin' : 'Quản trị viên'),
                actor_handle: r.handle || 'admin',
                actor_avatar: r.avatar_url || 'https://i.pravatar.cc/150?u=admin',
                message: msg,
                target_url: this.toAngularUrl('my-posts.html', '/my-posts'),
                created_at: this.toIsoDate(timeRaw),
                is_read: false,
            });
        }
        if (items.length === 0) {
            const meRows = await this.safeQuery(`SELECT display_name, handle, avatar_url FROM users WHERE CAST(id AS UNSIGNED) = ? LIMIT 1`, [userId]);
            const me = meRows[0];
            items.push({
                id: `welcome-${userId}`,
                type: 'system',
                actor_name: isEn ? 'System' : 'Hệ thống',
                actor_handle: 'system',
                actor_avatar: me?.avatar_url || 'https://i.pravatar.cc/150?u=system',
                message: isEn
                    ? `Hi ${me?.display_name || 'there'}, no new interactions on your posts or account yet.`
                    : `Chào ${me?.display_name || 'bạn'}, chưa có tương tác mới nào trên bài viết hoặc tài khoản của bạn.`,
                target_url: '/my-posts',
                created_at: new Date().toISOString(),
                is_read: false,
            });
        }
        items.sort((a, b) => new Date(b.created_at || 0).getTime() -
            new Date(a.created_at || 0).getTime());
        return items;
    }
    async markRead(userIdRaw, notificationIdRaw) {
        const userId = this.parseUserId(userIdRaw);
        const notificationId = String(notificationIdRaw || '')
            .trim()
            .slice(0, MAX_NOTIFICATION_ID_LEN);
        if (!userId || !notificationId) {
            return { success: false };
        }
        const ready = await this.ensureReadTable();
        if (!ready) {
            return { success: false };
        }
        try {
            await this.dataSource.query(`INSERT INTO notification_reads (user_id, notification_id, read_at)
         VALUES (?, ?, NOW())
         ON DUPLICATE KEY UPDATE read_at = NOW()`, [userId, notificationId]);
            return { success: true, id: notificationId };
        }
        catch (err) {
            console.error('[NotificationsService markRead error]', err?.message || err);
            return { success: false };
        }
    }
    async markAllRead(userIdRaw) {
        const userId = this.parseUserId(userIdRaw);
        if (!userId)
            return { success: false, unread_count: 0 };
        const ready = await this.ensureReadTable();
        if (!ready) {
            return { success: false, unread_count: 0 };
        }
        const items = await this.collectUserItems(userId, false);
        const valuesToInsert = [
            [userId, READ_ALL_SENTINEL],
            ...items.map((item) => [
                userId,
                item.id.slice(0, MAX_NOTIFICATION_ID_LEN),
            ]),
        ];
        const placeholders = valuesToInsert.map(() => '(?, ?, NOW())').join(', ');
        const params = valuesToInsert.flat();
        try {
            await this.dataSource.query(`INSERT INTO notification_reads (user_id, notification_id, read_at)
         VALUES ${placeholders}
         ON DUPLICATE KEY UPDATE read_at = NOW()`, params);
            return { success: true, unread_count: 0 };
        }
        catch (err) {
            console.error('[NotificationsService markAllRead error]', err?.message || err);
            return { success: false };
        }
    }
    async getNotifications(userIdRaw, langRaw) {
        const userId = this.parseUserId(userIdRaw);
        const isEn = this.isEnglish(langRaw);
        if (!userId) {
            return {
                success: true,
                unread_count: 1,
                data: [
                    {
                        id: 'guest-welcome',
                        type: 'system',
                        actor_name: isEn ? 'System' : 'Hệ thống',
                        actor_handle: 'system',
                        actor_avatar: 'https://i.pravatar.cc/150?u=system',
                        message: isEn
                            ? 'Welcome to Substack. Sign in to view your personal notifications.'
                            : 'Chào mừng bạn đến với Substack. Đăng nhập để xem thông báo cá nhân.',
                        target_url: '/',
                        created_at: new Date().toISOString(),
                        is_read: false,
                    },
                ],
            };
        }
        const sliced = (await this.collectUserItems(userId, isEn)).slice(0, 20);
        const readIds = new Set();
        let readAllAtMs = 0;
        if (sliced.length > 0 && (await this.ensureReadTable())) {
            const queryIds = [
                READ_ALL_SENTINEL,
                ...sliced.map((i) => i.id.slice(0, MAX_NOTIFICATION_ID_LEN)),
            ];
            const placeholders = queryIds.map(() => '?').join(', ');
            const readRows = await this.safeQuery(`SELECT notification_id, read_at
         FROM notification_reads
         WHERE user_id = ? AND notification_id IN (${placeholders})`, [userId, ...queryIds]);
            for (const row of readRows) {
                const nid = String(row.notification_id || '');
                if (nid === READ_ALL_SENTINEL) {
                    const ts = new Date(row.read_at || 0).getTime();
                    if (Number.isFinite(ts) && ts > readAllAtMs)
                        readAllAtMs = ts;
                }
                else if (nid) {
                    readIds.add(nid);
                }
            }
        }
        for (const item of sliced) {
            const key = item.id.slice(0, MAX_NOTIFICATION_ID_LEN);
            const createdMs = new Date(item.created_at || 0).getTime();
            const markedOne = readIds.has(key);
            const markedByAll = item.type !== 'system' &&
                readAllAtMs > 0 &&
                Number.isFinite(createdMs) &&
                createdMs > 0 &&
                createdMs <= readAllAtMs;
            item.is_read = markedOne || markedByAll;
        }
        return {
            success: true,
            unread_count: sliced.filter((i) => !i.is_read).length,
            data: sliced,
        };
    }
};
exports.NotificationsService = NotificationsService;
exports.NotificationsService = NotificationsService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [typeorm_1.DataSource])
], NotificationsService);
//# sourceMappingURL=notifications.service.js.map