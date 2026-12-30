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
exports.LanguagesService = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("typeorm");
let LanguagesService = class LanguagesService {
    dataSource;
    constructor(dataSource) {
        this.dataSource = dataSource;
    }
    normalizeRow(r) {
        const displayName = String(r.name || r.code || '');
        return {
            id: Number(r.id),
            code: String(r.code || '').toLowerCase(),
            name: displayName,
            name_vi: displayName,
            name_en: displayName,
            is_default: Boolean(Number(r.is_default)),
            is_active: Boolean(Number(r.is_active)),
        };
    }
    async findAll(includeInactive = true) {
        const sql = includeInactive
            ? `SELECT id, code, name, is_default, is_active FROM languages ORDER BY is_default DESC, id ASC`
            : `SELECT id, code, name, is_default, is_active FROM languages WHERE is_active = 1 ORDER BY is_default DESC, id ASC`;
        const rows = await this.dataSource.query(sql);
        return {
            success: true,
            data: (Array.isArray(rows) ? rows : []).map((r) => this.normalizeRow(r)),
        };
    }
    async create(dto) {
        const code = String(dto.code || '').trim().toLowerCase();
        if (!/^[a-z]{2,10}(-[a-z0-9]{2,8})?$/.test(code)) {
            throw new common_1.BadRequestException('Mã ngôn ngữ không hợp lệ (ví dụ: vi, en, ja, zh-cn).');
        }
        const name = String(dto.name || dto.name_vi || dto.name_en || '').trim();
        if (!name) {
            throw new common_1.BadRequestException('Vui lòng nhập tên hiển thị.');
        }
        const existed = await this.dataSource.query(`SELECT id FROM languages WHERE LOWER(code) = ? LIMIT 1`, [code]);
        if (existed.length > 0) {
            throw new common_1.ConflictException(`Mã ngôn ngữ "${code}" đã tồn tại.`);
        }
        const isDefault = dto.is_default ? 1 : 0;
        const isActive = dto.is_active === false ? 0 : 1;
        if (isDefault === 1) {
            await this.dataSource.query(`UPDATE languages SET is_default = 0`);
        }
        const result = await this.dataSource.query(`INSERT INTO languages (code, name, is_default, is_active)
       VALUES (?, ?, ?, ?)`, [code, name, isDefault, isActive]);
        const rows = await this.dataSource.query(`SELECT id, code, name, is_default, is_active FROM languages WHERE id = ? LIMIT 1`, [result.insertId]);
        return {
            success: true,
            message: 'Đã thêm ngôn ngữ mới.',
            data: this.normalizeRow(rows[0]),
        };
    }
    async update(id, dto) {
        const rows = await this.dataSource.query(`SELECT id, code, name, is_default, is_active FROM languages WHERE id = ? LIMIT 1`, [id]);
        if (!rows.length) {
            throw new common_1.NotFoundException('Không tìm thấy ngôn ngữ.');
        }
        const current = rows[0];
        const code = dto.code !== undefined
            ? String(dto.code).trim().toLowerCase()
            : String(current.code).toLowerCase();
        if (!/^[a-z]{2,10}(-[a-z0-9]{2,8})?$/.test(code)) {
            throw new common_1.BadRequestException('Mã ngôn ngữ không hợp lệ.');
        }
        if (code !== String(current.code).toLowerCase()) {
            const dup = await this.dataSource.query(`SELECT id FROM languages WHERE LOWER(code) = ? AND id <> ? LIMIT 1`, [code, id]);
            if (dup.length > 0) {
                throw new common_1.ConflictException(`Mã ngôn ngữ "${code}" đã tồn tại.`);
            }
        }
        const rawName = dto.name ?? dto.name_vi ?? dto.name_en;
        const name = rawName !== undefined
            ? String(rawName).trim()
            : String(current.name || '').trim();
        if (!name) {
            throw new common_1.BadRequestException('Tên hiển thị không được để trống.');
        }
        const isDefault = dto.is_default !== undefined
            ? dto.is_default
                ? 1
                : 0
            : Number(current.is_default);
        const isActive = dto.is_active !== undefined
            ? dto.is_active
                ? 1
                : 0
            : Number(current.is_active);
        if (isDefault === 1) {
            await this.dataSource.query(`UPDATE languages SET is_default = 0`);
        }
        await this.dataSource.query(`UPDATE languages
       SET code = ?, name = ?, is_default = ?, is_active = ?
       WHERE id = ?`, [code, name, isDefault, isActive, id]);
        const updatedRows = await this.dataSource.query(`SELECT id, code, name, is_default, is_active FROM languages WHERE id = ? LIMIT 1`, [id]);
        return {
            success: true,
            message: 'Đã cập nhật ngôn ngữ.',
            data: this.normalizeRow(updatedRows[0]),
        };
    }
    async remove(id) {
        const rows = await this.dataSource.query(`SELECT id, is_default FROM languages WHERE id = ? LIMIT 1`, [id]);
        if (!rows.length) {
            throw new common_1.NotFoundException('Không tìm thấy ngôn ngữ.');
        }
        if (Number(rows[0].is_default) === 1) {
            throw new common_1.BadRequestException('Không thể xóa ngôn ngữ mặc định của hệ thống. Hãy đặt ngôn ngữ khác làm mặc định trước.');
        }
        await this.dataSource.query(`DELETE FROM languages WHERE id = ?`, [id]);
        return {
            success: true,
            message: 'Đã xóa ngôn ngữ.',
        };
    }
};
exports.LanguagesService = LanguagesService;
exports.LanguagesService = LanguagesService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [typeorm_1.DataSource])
], LanguagesService);
//# sourceMappingURL=languages.service.js.map