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
exports.CategoriesService = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("typeorm");
let CategoriesService = class CategoriesService {
    dataSource;
    constructor(dataSource) {
        this.dataSource = dataSource;
    }
    async findAll(onlyActive = false) {
        const whereClause = onlyActive ? 'WHERE c.is_active = 1' : '';
        const rows = await this.dataSource.query(`
      SELECT
        c.id,
        c.name,
        c.slug,
        c.description,
        c.is_active,
        COUNT(p.id) AS post_count
      FROM categories c
      LEFT JOIN posts p ON p.category_id = c.id
      ${whereClause}
      GROUP BY c.id, c.name, c.slug, c.description, c.is_active
      ORDER BY c.id ASC
    `);
        return { success: true, data: rows };
    }
    async create(dto) {
        const existing = await this.dataSource.query(`SELECT id FROM categories WHERE slug = ? LIMIT 1`, [dto.slug]);
        if (existing.length > 0) {
            throw new common_1.ConflictException('Slug danh mục đã tồn tại');
        }
        const isActive = dto.is_active === undefined ? 1 : dto.is_active ? 1 : 0;
        const result = await this.dataSource.query(`INSERT INTO categories (name, slug, description, is_active) VALUES (?, ?, ?, ?)`, [
            dto.name.trim(),
            dto.slug.trim(),
            (dto.description || '').trim() || null,
            isActive,
        ]);
        const [created] = await this.dataSource.query(`SELECT id, name, slug, description, is_active, 0 AS post_count FROM categories WHERE id = ?`, [result.insertId]);
        return { success: true, data: created };
    }
    async update(id, dto) {
        const [current] = await this.dataSource.query(`SELECT id, name, slug, description, is_active FROM categories WHERE id = ? LIMIT 1`, [id]);
        if (!current) {
            throw new common_1.NotFoundException('Không tìm thấy danh mục');
        }
        const nextSlug = dto.slug !== undefined ? dto.slug.trim() : current.slug;
        if (nextSlug !== current.slug) {
            const dup = await this.dataSource.query(`SELECT id FROM categories WHERE slug = ? AND id <> ? LIMIT 1`, [nextSlug, id]);
            if (dup.length > 0) {
                throw new common_1.ConflictException('Slug danh mục đã tồn tại');
            }
        }
        const nextName = dto.name !== undefined ? dto.name.trim() : current.name;
        const nextDesc = dto.description !== undefined
            ? dto.description.trim() || null
            : current.description;
        const nextActive = dto.is_active !== undefined ? (dto.is_active ? 1 : 0) : current.is_active;
        await this.dataSource.query(`UPDATE categories SET name = ?, slug = ?, description = ?, is_active = ? WHERE id = ?`, [nextName, nextSlug, nextDesc, nextActive, id]);
        const [updated] = await this.dataSource.query(`
      SELECT
        c.id,
        c.name,
        c.slug,
        c.description,
        c.is_active,
        COUNT(p.id) AS post_count
      FROM categories c
      LEFT JOIN posts p ON p.category_id = c.id
      WHERE c.id = ?
      GROUP BY c.id, c.name, c.slug, c.description, c.is_active
      `, [id]);
        return { success: true, data: updated };
    }
    async remove(id) {
        const [current] = await this.dataSource.query(`SELECT id FROM categories WHERE id = ? LIMIT 1`, [id]);
        if (!current) {
            throw new common_1.NotFoundException('Không tìm thấy danh mục');
        }
        const [cnt] = await this.dataSource.query(`SELECT COUNT(*) AS total FROM posts WHERE category_id = ?`, [id]);
        if (Number(cnt?.total || 0) > 0) {
            throw new common_1.ConflictException('Danh mục đang có bài viết, hãy tạm ẩn thay vì xóa');
        }
        await this.dataSource.query(`DELETE FROM categories WHERE id = ?`, [id]);
        return { success: true, message: 'Đã xóa danh mục' };
    }
};
exports.CategoriesService = CategoriesService;
exports.CategoriesService = CategoriesService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [typeorm_1.DataSource])
], CategoriesService);
//# sourceMappingURL=categories.service.js.map