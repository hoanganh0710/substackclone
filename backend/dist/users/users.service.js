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
exports.UsersService = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("@nestjs/typeorm");
const typeorm_2 = require("typeorm");
const user_entity_1 = require("../entities/user.entity");
let UsersService = class UsersService {
    userRepo;
    dataSource;
    constructor(userRepo, dataSource) {
        this.userRepo = userRepo;
        this.dataSource = dataSource;
    }
    sanitizeHandle(raw) {
        return raw
            .replace(/^@/, '')
            .trim()
            .toLowerCase()
            .replace(/[^a-z0-9_]/g, '_')
            .replace(/_+/g, '_')
            .replace(/^_|_$/g, '')
            .slice(0, 30);
    }
    formatUser(user) {
        return {
            id: user.id,
            role_id: user.role_id,
            handle: user.handle,
            email: user.email,
            display_name: user.display_name,
            bio: user.bio,
            avatar_url: user.avatar_url ?? null,
            preferred_language: user.preferred_language ?? 'vi',
        };
    }
    async findEntity(identifier) {
        const clean = (identifier || '').trim();
        const isNumericId = /^\d+$/.test(clean);
        const user = await this.userRepo
            .createQueryBuilder('u')
            .where(isNumericId ? 'u.id = :id' : 'LOWER(u.handle) = :handle', {
            id: Number(clean),
            handle: clean.toLowerCase(),
        })
            .getOne();
        if (!user) {
            throw new common_1.NotFoundException('Không tìm thấy người dùng.');
        }
        return user;
    }
    async getSuggestedAuthors(currentUserId, interestCategoryIds = [], limit = 5) {
        const safeLimit = Math.min(Math.max(Number(limit) || 5, 1), 20);
        const interestIds = interestCategoryIds
            .map((n) => Number(n))
            .filter((n) => Number.isFinite(n) && n > 0);
        if (!currentUserId) {
            const rows = await this.dataSource.query(`
        SELECT
          u.id,
          u.display_name,
          u.handle,
          u.avatar_url,
          COUNT(DISTINCT p.id) AS posts_count,
          COUNT(DISTINCT f_all.follower_id) AS followers_count
        FROM users u
        JOIN posts p
          ON p.author_id = u.id AND p.status = 'published'
        LEFT JOIN follows f_all
          ON f_all.following_id = u.id
        GROUP BY u.id
        ORDER BY followers_count DESC, posts_count DESC
        LIMIT ?
        `, [safeLimit]);
            return rows;
        }
        const interestClause = interestIds.length > 0
            ? `COUNT(DISTINCT CASE WHEN p.category_id IN (${interestIds.map(() => '?').join(',')}) THEN p.id END)`
            : '0';
        const params = [
            currentUserId,
            ...interestIds,
            currentUserId,
            currentUserId,
            safeLimit,
        ];
        const rows = await this.dataSource.query(`
      SELECT
        u.id,
        u.display_name,
        u.handle,
        u.avatar_url,
        COUNT(DISTINCT p.id) AS posts_count,
        COUNT(DISTINCT f_all.follower_id) AS followers_count,
        (
          ${interestClause} * 6
          + COUNT(DISTINCT CASE WHEN rx_p.category_id IS NOT NULL THEN p.id END) * 5
          + COUNT(DISTINCT p.id) * 2
          + COUNT(DISTINCT f_all.follower_id)
        ) AS score
      FROM users u
      JOIN posts p
        ON p.author_id = u.id AND p.status = 'published'
      LEFT JOIN (
        SELECT DISTINCT p2.category_id
        FROM reactions r
        JOIN posts p2 ON p2.id = r.target_id
        WHERE r.target_type = 'post'
          AND r.user_id = ?
          AND p2.category_id IS NOT NULL
      ) rx_p ON rx_p.category_id = p.category_id
      LEFT JOIN follows f_all
        ON f_all.following_id = u.id
      WHERE u.id != ?
        AND NOT EXISTS (
          SELECT 1 FROM follows f_me
          WHERE f_me.follower_id = ? AND f_me.following_id = u.id
        )
      GROUP BY u.id
      ORDER BY score DESC, posts_count DESC
      LIMIT ?
      `, params);
        return rows;
    }
    async findByIdentifier(identifier) {
        const user = await this.findEntity(identifier);
        return { success: true, user: this.formatUser(user) };
    }
    async updateProfile(identifier, dto) {
        const user = await this.findEntity(identifier);
        if (dto.handle !== undefined && dto.handle.trim() !== '') {
            const nextHandle = this.sanitizeHandle(dto.handle);
            if (nextHandle.length < 2) {
                throw new common_1.BadRequestException('Handle phải có ít nhất 2 ký tự.');
            }
            const conflict = await this.userRepo
                .createQueryBuilder('u')
                .where('LOWER(u.handle) = :handle AND u.id != :id', {
                handle: nextHandle,
                id: user.id,
            })
                .getOne();
            if (conflict) {
                throw new common_1.BadRequestException('Handle đã có người sử dụng.');
            }
            user.handle = nextHandle;
        }
        if (dto.display_name !== undefined) {
            const name = dto.display_name.trim();
            if (!name) {
                throw new common_1.BadRequestException('Tên hiển thị không được để trống.');
            }
            user.display_name = name;
        }
        if (dto.bio !== undefined) {
            user.bio = dto.bio ? dto.bio.trim() : null;
        }
        if (dto.avatar_url !== undefined) {
            user.avatar_url = dto.avatar_url || null;
        }
        if (dto.preferred_language) {
            user.preferred_language = dto.preferred_language;
        }
        const updated = await this.userRepo.save(user);
        return {
            success: true,
            message: 'Cập nhật hồ sơ thành công.',
            user: this.formatUser(updated),
        };
    }
};
exports.UsersService = UsersService;
exports.UsersService = UsersService = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, typeorm_1.InjectRepository)(user_entity_1.User)),
    __metadata("design:paramtypes", [typeorm_2.Repository,
        typeorm_2.DataSource])
], UsersService);
//# sourceMappingURL=users.service.js.map