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
    tableColumnsCache = new Map();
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
    async getTableColumns(tableName) {
        const cached = this.tableColumnsCache.get(tableName);
        if (cached)
            return cached;
        const rows = await this.safeQuery(`SELECT COLUMN_NAME AS col
       FROM INFORMATION_SCHEMA.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?`, [tableName]);
        const cols = new Set(rows
            .map((r) => String(r.col ?? r.COLUMN_NAME ?? r.column_name ?? '').toLowerCase())
            .filter(Boolean));
        if (cols.size > 0) {
            this.tableColumnsCache.set(tableName, cols);
        }
        return cols;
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
    buildItem(item) {
        return {
            ...item,
            actor_avatar_url: item.actor_avatar,
        };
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
            items.push(this.buildItem({
                id: `follow-${r.follower_id}-${timeKey}`,
                type: 'follow',
                actor_name: r.display_name || (isEn ? 'User' : 'Người dùng'),
                actor_handle: r.handle || 'user',
                actor_avatar: r.avatar_url || 'https://i.pravatar.cc/150',
                message: isEn ? 'followed you' : 'đã theo dõi bạn',
                target_url: this.toAngularUrl(`profile.html?handle=${encodeURIComponent(r.handle || '')}`, '/profile'),
                created_at: this.toIsoDate(r.created_at),
                is_read: false,
            }));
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
            items.push(this.buildItem({
                id: `rx-${r.id}`,
                type: 'reaction',
                actor_name: r.display_name || (isEn ? 'User' : 'Người dùng'),
                actor_handle: r.handle || 'user',
                actor_avatar: r.avatar_url || 'https://i.pravatar.cc/150',
                message: msg,
                target_url: this.toAngularUrl(`post-detail.html?slug=${encodeURIComponent(r.slug || '')}`, '/'),
                created_at: this.toIsoDate(r.created_at),
                is_read: false,
            }));
        }
        const commentCols = await this.getTableColumns('comments');
        const replyCommentIds = new Set();
        if (commentCols.has('parent_id')) {
            const replies = await this.safeQuery(`SELECT c.id, c.user_id, c.post_id, c.created_at,
                u.display_name, u.handle, u.avatar_url, p.title, p.slug
         FROM comments c
         INNER JOIN comments parent ON CAST(parent.id AS UNSIGNED) = CAST(c.parent_id AS UNSIGNED)
         INNER JOIN posts p ON CAST(p.id AS UNSIGNED) = CAST(c.post_id AS UNSIGNED)
         INNER JOIN users u ON CAST(u.id AS UNSIGNED) = CAST(c.user_id AS UNSIGNED)
         WHERE c.parent_id IS NOT NULL
           AND CAST(parent.user_id AS UNSIGNED) = ?
           AND CAST(c.user_id AS UNSIGNED) <> ?
           AND COALESCE(c.is_deleted, 0) = 0
           AND c.deleted_at IS NULL
         ORDER BY c.created_at DESC
         LIMIT 15`, [userId, userId]);
            for (const r of replies) {
                replyCommentIds.add(String(r.id));
                const postLabel = r.title || r.slug || '';
                items.push(this.buildItem({
                    id: `cmt-reply-${r.id}`,
                    type: 'comment_reply',
                    actor_name: r.display_name || (isEn ? 'User' : 'Người dùng'),
                    actor_handle: r.handle || 'user',
                    actor_avatar: r.avatar_url || 'https://i.pravatar.cc/150',
                    message: isEn
                        ? `replied to your comment on "${postLabel}"`
                        : `đã trả lời bình luận của bạn trong bài "${postLabel}"`,
                    target_url: this.toAngularUrl(`post-detail.html?slug=${encodeURIComponent(r.slug || '')}`, '/'),
                    created_at: this.toIsoDate(r.created_at),
                    is_read: false,
                }));
            }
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
            if (replyCommentIds.has(String(r.id)))
                continue;
            const postLabel = r.title || r.slug || '';
            items.push(this.buildItem({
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
            }));
        }
        const bloggerReviews = await this.safeQuery(`SELECT br.id, br.status, br.reviewed_at, br.created_at,
              me_u.handle AS my_handle,
              admin_u.display_name AS admin_name,
              admin_u.handle AS admin_handle,
              admin_u.avatar_url AS admin_avatar
       FROM blogger_requests br
       LEFT JOIN users me_u ON CAST(me_u.id AS UNSIGNED) = CAST(br.user_id AS UNSIGNED)
       LEFT JOIN users admin_u ON CAST(admin_u.id AS UNSIGNED) = CAST(br.reviewed_by AS UNSIGNED)
       WHERE CAST(br.user_id AS UNSIGNED) = ?
         AND br.status IN ('approved', 'rejected')
       ORDER BY COALESCE(br.reviewed_at, br.created_at) DESC, br.id DESC
       LIMIT 10`, [userId]);
        for (const r of bloggerReviews) {
            const timeRaw = r.reviewed_at || r.created_at;
            const timeKey = this.toTimestampKey(timeRaw, r.id);
            const isApproved = String(r.status).toLowerCase() === 'approved';
            items.push(this.buildItem({
                id: `blogger-${isApproved ? 'approved' : 'rejected'}-${r.id}-${timeKey}`,
                type: isApproved ? 'blogger_approved' : 'blogger_rejected',
                actor_name: r.admin_name || (isEn ? 'Admin' : 'Quản trị viên'),
                actor_handle: r.admin_handle || 'admin',
                actor_avatar: r.admin_avatar || 'https://i.pravatar.cc/150?u=admin',
                message: isEn
                    ? isApproved
                        ? 'approved your request to become a Blogger. You can now write and publish posts!'
                        : 'declined your request to become a Blogger.'
                    : isApproved
                        ? 'đã duyệt yêu cầu lên Blogger của bạn. Bạn có thể bắt đầu viết bài ngay!'
                        : 'đã từ chối yêu cầu lên Blogger của bạn.',
                target_url: this.toAngularUrl(r.my_handle
                    ? `profile.html?handle=${encodeURIComponent(r.my_handle)}`
                    : 'profile.html', '/profile'),
                created_at: this.toIsoDate(timeRaw),
                is_read: false,
            }));
        }
        const postCols = await this.getTableColumns('posts');
        const hasReviewedAt = postCols.has('reviewed_at');
        const hasReviewedBy = postCols.has('reviewed_by');
        const hasPublishedAt = postCols.has('published_at');
        const hasUpdatedAt = postCols.has('updated_at');
        const hasDeletedAt = postCols.has('deleted_at');
        const rejectReasonCol = postCols.has('reject_reason')
            ? 'reject_reason'
            : postCols.has('rejection_reason')
                ? 'rejection_reason'
                : postCols.has('review_note')
                    ? 'review_note'
                    : postCols.has('admin_note')
                        ? 'admin_note'
                        : '';
        const timeExprParts = [];
        if (hasReviewedAt)
            timeExprParts.push('p.reviewed_at');
        if (hasPublishedAt)
            timeExprParts.push('p.published_at');
        if (hasUpdatedAt)
            timeExprParts.push('p.updated_at');
        timeExprParts.push('p.created_at');
        const eventAtExpr = `COALESCE(${timeExprParts.join(', ')})`;
        const postParams = [userId];
        let reviewerWhere = `AND (LOWER(COALESCE(p.status, '')) = 'rejected' OR CAST(author_u.role_id AS UNSIGNED) <> 1)`;
        if (hasReviewedBy) {
            reviewerWhere = `AND (LOWER(COALESCE(p.status, '')) = 'rejected' OR ((p.reviewed_by IS NULL OR CAST(p.reviewed_by AS UNSIGNED) <> ?) AND NOT (p.reviewed_by IS NULL AND CAST(author_u.role_id AS UNSIGNED) = 1)))`;
            postParams.push(userId);
        }
        const postReviews = await this.safeQuery(`SELECT p.id, p.title, p.slug, p.status,
              ${eventAtExpr} AS event_at
              ${rejectReasonCol ? `, p.${rejectReasonCol} AS reject_reason` : ''}
              ${hasReviewedBy
            ? `, reviewer_u.display_name AS reviewer_name, reviewer_u.handle AS reviewer_handle, reviewer_u.avatar_url AS reviewer_avatar`
            : ''}
       FROM posts p
       INNER JOIN users author_u ON CAST(author_u.id AS UNSIGNED) = CAST(p.author_id AS UNSIGNED)
       ${hasReviewedBy
            ? `LEFT JOIN users reviewer_u ON CAST(reviewer_u.id AS UNSIGNED) = CAST(p.reviewed_by AS UNSIGNED)`
            : ''}
       WHERE CAST(p.author_id AS UNSIGNED) = ?
         ${hasDeletedAt ? 'AND p.deleted_at IS NULL' : ''}
         AND LOWER(COALESCE(p.status, '')) IN ('published', 'approved', 'rejected')
         ${reviewerWhere}
       ORDER BY ${eventAtExpr} DESC, p.id DESC
       LIMIT 10`, postParams);
        for (const r of postReviews) {
            const timeKey = this.toTimestampKey(r.event_at, r.id);
            const statusLower = String(r.status || '').toLowerCase();
            const isApproved = statusLower === 'published' || statusLower === 'approved';
            const postLabel = r.title || r.slug || `#${r.id}`;
            const reasonRaw = String(r.reject_reason || '').trim();
            const reasonSuffix = reasonRaw
                ? isEn
                    ? ` — Reason: ${reasonRaw}`
                    : ` — Lý do: ${reasonRaw}`
                : '';
            items.push(this.buildItem({
                id: `post-${isApproved ? 'approved' : 'rejected'}-${r.id}-${timeKey}`,
                type: isApproved ? 'post_approved' : 'post_rejected',
                actor_name: r.reviewer_name || (isEn ? 'Admin' : 'Quản trị viên'),
                actor_handle: r.reviewer_handle || 'admin',
                actor_avatar: r.reviewer_avatar || 'https://i.pravatar.cc/150?u=admin',
                message: isEn
                    ? isApproved
                        ? `approved and published your post "${postLabel}"`
                        : `rejected your post "${postLabel}"${reasonSuffix}`
                    : isApproved
                        ? `đã duyệt và xuất bản bài viết "${postLabel}"`
                        : `đã từ chối bài viết "${postLabel}"${reasonSuffix}`,
                target_url: isApproved
                    ? this.toAngularUrl(`post-detail.html?slug=${encodeURIComponent(r.slug || '')}`, '/my-posts')
                    : '/my-posts',
                created_at: this.toIsoDate(r.event_at),
                is_read: false,
            }));
        }
        const handledReports = await this.safeQuery(`SELECT r.id, r.status, r.action, r.handle_note, r.handled_at, r.created_at, r.handled_by,
              r.target_type, r.target_id,
              u.display_name, u.handle, u.avatar_url,
              COALESCE(p.slug, p2.slug) AS post_slug,
              COALESCE(p.title, p2.title) AS post_title
       FROM reports r
       LEFT JOIN users u ON CAST(u.id AS UNSIGNED) = CAST(r.handled_by AS UNSIGNED)
       LEFT JOIN posts p ON CAST(p.id AS UNSIGNED) = CAST(r.target_id AS UNSIGNED) AND r.target_type = 'post'
       LEFT JOIN comments cmt ON CAST(cmt.id AS UNSIGNED) = CAST(r.target_id AS UNSIGNED) AND r.target_type = 'comment'
       LEFT JOIN posts p2 ON CAST(p2.id AS UNSIGNED) = CAST(cmt.post_id AS UNSIGNED)
       WHERE CAST(r.reporter_id AS UNSIGNED) = ? AND r.status <> 'pending'
       ORDER BY COALESCE(r.handled_at, r.created_at) DESC, r.id DESC
       LIMIT 15`, [userId]);
        for (const r of handledReports) {
            const timeRaw = r.handled_at || r.created_at;
            const timeKey = this.toTimestampKey(timeRaw, r.id);
            const isCommentReport = String(r.target_type || '').toLowerCase() === 'comment';
            const noteText = r.handle_note
                ? isEn
                    ? ` — Note: ${r.handle_note}`
                    : ` — Ghi chú: ${r.handle_note}`
                : '';
            const msg = isEn
                ? r.status === 'dismissed'
                    ? `dismissed your ${isCommentReport ? 'comment ' : ''}report #${r.id}${noteText}`
                    : `resolved your ${isCommentReport ? 'comment ' : ''}report #${r.id} (${r.action || 'resolved'})${noteText}`
                : r.status === 'dismissed'
                    ? `đã bác bỏ báo cáo${isCommentReport ? ' bình luận' : ''} #${r.id} của bạn${noteText}`
                    : `đã xử lý báo cáo${isCommentReport ? ' bình luận' : ''} #${r.id} (${r.action || 'resolved'})${noteText}`;
            items.push(this.buildItem({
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
            }));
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
            items.push(this.buildItem({
                id: `report-author-${r.id}-${timeKey}`,
                type: 'moderation_action',
                actor_name: r.display_name || (isEn ? 'Admin' : 'Quản trị viên'),
                actor_handle: r.handle || 'admin',
                actor_avatar: r.avatar_url || 'https://i.pravatar.cc/150?u=admin',
                message: msg,
                target_url: this.toAngularUrl('my-posts.html', '/my-posts'),
                created_at: this.toIsoDate(timeRaw),
                is_read: false,
            }));
        }
        const penalizedComments = await this.safeQuery(`SELECT r.id, r.action, r.handle_note, r.handled_at, r.created_at, r.handled_by,
              p.slug AS post_slug, p.title AS post_title,
              u.display_name, u.handle, u.avatar_url
       FROM reports r
       INNER JOIN comments cmt ON CAST(cmt.id AS UNSIGNED) = CAST(r.target_id AS UNSIGNED) AND r.target_type = 'comment'
       LEFT JOIN posts p ON CAST(p.id AS UNSIGNED) = CAST(cmt.post_id AS UNSIGNED)
       LEFT JOIN users u ON CAST(u.id AS UNSIGNED) = CAST(r.handled_by AS UNSIGNED)
       WHERE CAST(cmt.user_id AS UNSIGNED) = ?
         AND r.status = 'resolved'
         AND r.action IN ('delete_target', 'warn', 'ban_user')
       ORDER BY COALESCE(r.handled_at, r.created_at) DESC, r.id DESC
       LIMIT 10`, [userId]);
        for (const r of penalizedComments) {
            const timeRaw = r.handled_at || r.created_at;
            const timeKey = this.toTimestampKey(timeRaw, r.id);
            const postLabel = r.post_title || r.post_slug || `#${r.id}`;
            const noteText = r.handle_note ? ` (${r.handle_note})` : '';
            const msg = isEn
                ? (() => {
                    const actionLabel = r.action === 'ban_user'
                        ? 'account suspended'
                        : r.action === 'warn'
                            ? 'comment warning'
                            : 'comment removed';
                    return `Moderation notice: ${actionLabel} on "${postLabel}"${noteText}`;
                })()
                : (() => {
                    const actionLabel = r.action === 'ban_user'
                        ? 'tài khoản bị khóa'
                        : r.action === 'warn'
                            ? 'cảnh cáo bình luận'
                            : 'bình luận bị gỡ';
                    return `Thông báo kiểm duyệt: ${actionLabel} tại bài "${postLabel}"${noteText}`;
                })();
            items.push(this.buildItem({
                id: `report-comment-author-${r.id}-${timeKey}`,
                type: 'moderation_action',
                actor_name: r.display_name || (isEn ? 'Admin' : 'Quản trị viên'),
                actor_handle: r.handle || 'admin',
                actor_avatar: r.avatar_url || 'https://i.pravatar.cc/150?u=admin',
                message: msg,
                target_url: this.toAngularUrl(r.post_slug
                    ? `post-detail.html?slug=${encodeURIComponent(r.post_slug)}`
                    : 'index.html', '/'),
                created_at: this.toIsoDate(timeRaw),
                is_read: false,
            }));
        }
        if (items.length === 0) {
            const meRows = await this.safeQuery(`SELECT display_name, handle, avatar_url FROM users WHERE CAST(id AS UNSIGNED) = ? LIMIT 1`, [userId]);
            const me = meRows[0];
            items.push(this.buildItem({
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
            }));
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
                    this.buildItem({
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
                    }),
                ],
            };
        }
        const sliced = (await this.collectUserItems(userId, isEn)).slice(0, 30);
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