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
exports.NotesService = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("typeorm");
let NotesService = class NotesService {
    dataSource;
    constructor(dataSource) {
        this.dataSource = dataSource;
    }
    parseSourcePost(raw) {
        if (!raw)
            return null;
        if (typeof raw === 'object') {
            const sp = raw;
            return {
                id: sp.id ?? null,
                title: String(sp.title || ''),
                slug: String(sp.slug || ''),
                author_name: String(sp.author_name || ''),
            };
        }
        if (typeof raw === 'string') {
            try {
                return this.parseSourcePost(JSON.parse(raw));
            }
            catch (_) {
                return null;
            }
        }
        return null;
    }
    mapRow(row) {
        return {
            id: Number(row.id),
            author_id: Number(row.author_id),
            content: String(row.content || ''),
            image_url: row.image_url ? String(row.image_url) : null,
            source_post: this.parseSourcePost(row.source_post_json ?? row.source_post),
            created_at: row.created_at
                ? new Date(row.created_at).toISOString()
                : new Date().toISOString(),
        };
    }
    async findAll(authorId) {
        const hasAuthor = authorId !== undefined && Number.isFinite(authorId);
        const rows = hasAuthor
            ? await this.dataSource.query(`SELECT id, author_id, content, image_url, source_post_json, created_at
           FROM notes
           WHERE author_id = ?
           ORDER BY created_at DESC, id DESC`, [Number(authorId)])
            : await this.dataSource.query(`SELECT id, author_id, content, image_url, source_post_json, created_at
           FROM notes
           ORDER BY created_at DESC, id DESC`);
        return Array.isArray(rows) ? rows.map((r) => this.mapRow(r)) : [];
    }
    async create(authorId, dto) {
        const uid = Number(authorId);
        const content = String(dto.content || '').trim();
        const imageUrl = dto.image_url ? String(dto.image_url).trim() : null;
        const sourcePost = dto.source_post
            ? {
                id: dto.source_post.id ?? null,
                title: String(dto.source_post.title || ''),
                slug: String(dto.source_post.slug || ''),
                author_name: String(dto.source_post.author_name || ''),
            }
            : null;
        const result = await this.dataSource.query(`INSERT INTO notes (author_id, content, image_url, source_post_json, created_at)
       VALUES (?, ?, ?, ?, NOW())`, [
            uid,
            content,
            imageUrl,
            sourcePost ? JSON.stringify(sourcePost) : null,
        ]);
        const insertId = Number(result?.insertId);
        const rows = await this.dataSource.query(`SELECT id, author_id, content, image_url, source_post_json, created_at
       FROM notes
       WHERE id = ?
       LIMIT 1`, [insertId]);
        if (Array.isArray(rows) && rows[0]) {
            return this.mapRow(rows[0]);
        }
        return {
            id: insertId,
            author_id: uid,
            content,
            image_url: imageUrl,
            source_post: sourcePost,
            created_at: new Date().toISOString(),
        };
    }
    async remove(id, currentUserId) {
        const rows = await this.dataSource.query(`SELECT id, author_id FROM notes WHERE id = ? LIMIT 1`, [Number(id)]);
        const existing = Array.isArray(rows) ? rows[0] : null;
        if (!existing) {
            throw new common_1.NotFoundException('Không tìm thấy note.');
        }
        if (Number(existing.author_id) !== Number(currentUserId)) {
            throw new common_1.ForbiddenException('Bạn không có quyền xóa note này.');
        }
        await this.dataSource.query(`DELETE FROM notes WHERE id = ?`, [Number(id)]);
        return { deleted: true, id: Number(id) };
    }
};
exports.NotesService = NotesService;
exports.NotesService = NotesService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [typeorm_1.DataSource])
], NotesService);
//# sourceMappingURL=notes.service.js.map