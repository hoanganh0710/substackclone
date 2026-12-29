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
exports.PublicationsService = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("typeorm");
let PublicationsService = class PublicationsService {
    dataSource;
    constructor(dataSource) {
        this.dataSource = dataSource;
    }
    async findAll(currentUserId) {
        const rows = await this.dataSource.query(`
      SELECT
        pub.id,
        pub.owner_id,
        pub.name,
        pub.slug,
        pub.description,
        pub.logo_url,
        pub.cover_url,
        pub.created_at,
        pub.updated_at,
        COUNT(DISTINCT sub.id) AS subscribers_count,
        COUNT(DISTINCT p.id) AS posts_count,
        CASE
          WHEN ? IS NULL THEN 0
          ELSE MAX(CASE WHEN sub.user_id = ? THEN 1 ELSE 0 END)
        END AS is_subscribed
      FROM publications pub
      LEFT JOIN subscriptions sub ON sub.publication_id = pub.id
      LEFT JOIN posts p ON p.publication_id = pub.id AND p.status = 'published'
      GROUP BY pub.id
      ORDER BY pub.created_at DESC, pub.id DESC
      `, [currentUserId, currentUserId]);
        return rows.map((r) => ({
            ...r,
            subscribers_count: Number(r.subscribers_count || 0),
            posts_count: Number(r.posts_count || 0),
            is_subscribed: Boolean(Number(r.is_subscribed || 0)),
        }));
    }
    async getPublicationDetailWithPosts(publicationId, currentUserId) {
        const [pub] = await this.dataSource.query(`
      SELECT
        pub.*,
        u.display_name AS owner_name,
        u.handle AS owner_handle,
        u.avatar_url AS owner_avatar,
        COUNT(DISTINCT sub.id) AS subscribers_count,
        CASE
          WHEN ? IS NULL THEN 0
          ELSE MAX(CASE WHEN sub.user_id = ? THEN 1 ELSE 0 END)
        END AS is_subscribed
      FROM publications pub
      LEFT JOIN users u ON u.id = pub.owner_id
      LEFT JOIN subscriptions sub ON sub.publication_id = pub.id
      WHERE pub.id = ?
      GROUP BY pub.id
      LIMIT 1
      `, [currentUserId, currentUserId, publicationId]);
        if (!pub) {
            throw new common_1.NotFoundException('Không tìm thấy kênh xuất bản.');
        }
        const posts = await this.dataSource.query(`
      SELECT id, title, slug, thumbnail_url, published_at, created_at
      FROM posts
      WHERE publication_id = ? AND status = 'published'
      ORDER BY COALESCE(published_at, created_at) DESC, id DESC
      `, [publicationId]);
        return {
            publication: {
                ...pub,
                subscribers_count: Number(pub.subscribers_count || 0),
                is_subscribed: Boolean(Number(pub.is_subscribed || 0)),
            },
            posts,
        };
    }
    async getSubscriptionsByUser(userId) {
        if (!userId)
            return [];
        return this.dataSource.query(`
      SELECT s.id, s.user_id, s.publication_id, s.created_at, pub.name, pub.slug
      FROM subscriptions s
      JOIN publications pub ON pub.id = s.publication_id
      WHERE s.user_id = ?
      ORDER BY s.created_at DESC
      `, [userId]);
    }
    async getOrCreateDefaultPublication(ownerId) {
        if (!ownerId) {
            throw new common_1.BadRequestException('Thiếu author_id / owner_id để xác định kênh xuất bản.');
        }
        const existing = await this.dataSource.query(`SELECT * FROM publications WHERE owner_id = ? ORDER BY id ASC LIMIT 1`, [ownerId]);
        if (existing.length > 0)
            return existing[0];
        const [user] = await this.dataSource.query(`SELECT id, handle, display_name FROM users WHERE id = ?`, [ownerId]);
        const baseName = user?.display_name || `Kênh của User #${ownerId}`;
        const baseSlug = `${user?.handle || `user-${ownerId}`}-channel`;
        const result = await this.dataSource.query(`INSERT INTO publications (owner_id, name, slug, description) VALUES (?, ?, ?, ?)`, [ownerId, baseName, baseSlug, `Kênh xuất bản mặc định của ${baseName}`]);
        const [created] = await this.dataSource.query(`SELECT * FROM publications WHERE id = ?`, [result.insertId]);
        return created;
    }
    async create(ownerId, payload) {
        if (!ownerId)
            throw new common_1.BadRequestException('Thiếu owner_id người sở hữu kênh.');
        const name = String(payload?.name || '').trim();
        const slug = String(payload?.slug || '').trim();
        if (!name || !slug) {
            throw new common_1.BadRequestException('Tên kênh và slug là bắt buộc.');
        }
        const result = await this.dataSource.query(`
      INSERT INTO publications (owner_id, name, slug, description, logo_url, cover_url)
      VALUES (?, ?, ?, ?, ?, ?)
      `, [
            ownerId,
            name,
            slug,
            payload?.description ? String(payload.description).trim() : null,
            payload?.logo_url ? String(payload.logo_url).trim() : null,
            payload?.cover_url ? String(payload.cover_url).trim() : null,
        ]);
        const [created] = await this.dataSource.query(`SELECT * FROM publications WHERE id = ?`, [result.insertId]);
        return created;
    }
    async update(id, actorId, payload) {
        const [existing] = await this.dataSource.query(`SELECT * FROM publications WHERE id = ?`, [id]);
        if (!existing)
            throw new common_1.NotFoundException('Không tìm thấy kênh xuất bản.');
        if (actorId && Number(existing.owner_id) !== Number(actorId)) {
            throw new common_1.ForbiddenException('Bạn không phải chủ sở hữu kênh này.');
        }
        const name = payload?.name !== undefined ? String(payload.name).trim() : existing.name;
        const slug = payload?.slug !== undefined ? String(payload.slug).trim() : existing.slug;
        const description = payload?.description !== undefined
            ? String(payload.description).trim()
            : existing.description;
        const logoUrl = payload?.logo_url !== undefined ? payload.logo_url : existing.logo_url;
        const coverUrl = payload?.cover_url !== undefined ? payload.cover_url : existing.cover_url;
        await this.dataSource.query(`
      UPDATE publications
      SET name = ?, slug = ?, description = ?, logo_url = ?, cover_url = ?, updated_at = NOW()
      WHERE id = ?
      `, [name, slug, description, logoUrl, coverUrl, id]);
        const [updated] = await this.dataSource.query(`SELECT * FROM publications WHERE id = ?`, [id]);
        return updated;
    }
    async remove(id, actorId) {
        const [existing] = await this.dataSource.query(`SELECT * FROM publications WHERE id = ?`, [id]);
        if (!existing)
            throw new common_1.NotFoundException('Không tìm thấy kênh xuất bản.');
        if (actorId && Number(existing.owner_id) !== Number(actorId)) {
            throw new common_1.ForbiddenException('Bạn không phải chủ sở hữu kênh này.');
        }
        await this.dataSource.query(`DELETE FROM subscriptions WHERE publication_id = ?`, [id]);
        await this.dataSource.query(`DELETE FROM publications WHERE id = ?`, [id]);
    }
    async subscribe(publicationId, userId) {
        if (!userId)
            throw new common_1.BadRequestException('Vui lòng đăng nhập để đăng ký kênh.');
        const [pub] = await this.dataSource.query(`SELECT id FROM publications WHERE id = ?`, [publicationId]);
        if (!pub)
            throw new common_1.NotFoundException('Không tìm thấy kênh xuất bản.');
        await this.dataSource.query(`
      INSERT IGNORE INTO subscriptions (user_id, publication_id)
      VALUES (?, ?)
      `, [userId, publicationId]);
        return { publication_id: publicationId, user_id: userId };
    }
    async unsubscribe(publicationId, userId) {
        if (!userId)
            throw new common_1.BadRequestException('Vui lòng đăng nhập.');
        await this.dataSource.query(`DELETE FROM subscriptions WHERE user_id = ? AND publication_id = ?`, [userId, publicationId]);
        return { publication_id: publicationId, user_id: userId };
    }
};
exports.PublicationsService = PublicationsService;
exports.PublicationsService = PublicationsService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [typeorm_1.DataSource])
], PublicationsService);
//# sourceMappingURL=publications.service.js.map