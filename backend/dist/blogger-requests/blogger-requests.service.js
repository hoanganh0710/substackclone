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
exports.BloggerRequestsService = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("typeorm");
let BloggerRequestsService = class BloggerRequestsService {
    dataSource;
    constructor(dataSource) {
        this.dataSource = dataSource;
    }
    async getMyLatestRequest(userId) {
        const rows = await this.dataSource.query(`SELECT id, reason, status, created_at, reviewed_at
       FROM blogger_requests
       WHERE user_id = ?
       ORDER BY id DESC
       LIMIT 1`, [userId]);
        return rows[0] || null;
    }
    async createRequest(userId, reason) {
        const userRows = await this.dataSource.query(`SELECT id, role_id FROM users WHERE id = ? LIMIT 1`, [userId]);
        if (!userRows.length) {
            throw new common_1.BadRequestException('Không tìm thấy tài khoản.');
        }
        if (Number(userRows[0].role_id) !== 3) {
            throw new common_1.BadRequestException('Tài khoản của bạn đã là Blogger hoặc Admin.');
        }
        const pending = await this.dataSource.query(`SELECT id FROM blogger_requests WHERE user_id = ? AND status = 'pending' LIMIT 1`, [userId]);
        if (pending.length > 0) {
            throw new common_1.BadRequestException('Bạn đã gửi yêu cầu và đang chờ Admin duyệt.');
        }
        const cleanReason = String(reason || '').trim().slice(0, 500) || null;
        await this.dataSource.query(`INSERT INTO blogger_requests (user_id, reason, status) VALUES (?, ?, 'pending')`, [userId, cleanReason]);
        return {
            success: true,
            message: 'Đã gửi yêu cầu làm Blogger. Vui lòng chờ Admin duyệt.',
        };
    }
    async listRequests(adminId, status) {
        await this.ensureAdmin(adminId);
        const params = [];
        let where = '';
        if (status && ['pending', 'approved', 'rejected'].includes(status)) {
            where = 'WHERE br.status = ?';
            params.push(status);
        }
        return this.dataSource.query(`SELECT br.id, br.user_id, br.reason, br.status, br.created_at, br.reviewed_at,
              u.display_name, u.handle, u.email, u.avatar_url, u.role_id
       FROM blogger_requests br
       JOIN users u ON u.id = br.user_id
       ${where}
       ORDER BY br.created_at DESC`, params);
    }
    async reviewRequest(adminId, requestId, action) {
        await this.ensureAdmin(adminId);
        if (action !== 'approved' && action !== 'rejected') {
            throw new common_1.BadRequestException('Hành động không hợp lệ.');
        }
        const rows = await this.dataSource.query(`SELECT id, user_id, status FROM blogger_requests WHERE id = ? LIMIT 1`, [requestId]);
        if (!rows.length) {
            throw new common_1.BadRequestException('Không tìm thấy yêu cầu.');
        }
        if (rows[0].status !== 'pending') {
            throw new common_1.BadRequestException('Yêu cầu này đã được xử lý trước đó.');
        }
        await this.dataSource.query(`UPDATE blogger_requests
       SET status = ?, reviewed_by = ?, reviewed_at = NOW()
       WHERE id = ?`, [action, adminId, requestId]);
        if (action === 'approved') {
            await this.dataSource.query(`UPDATE users SET role_id = 2 WHERE id = ? AND role_id = 3`, [rows[0].user_id]);
        }
        return {
            success: true,
            message: action === 'approved'
                ? 'Đã duyệt tài khoản lên Blogger.'
                : 'Đã từ chối yêu cầu.',
        };
    }
    async ensureAdmin(userId) {
        const adminRows = await this.dataSource.query(`SELECT role_id FROM users WHERE id = ? LIMIT 1`, [userId]);
        if (!adminRows.length || Number(adminRows[0].role_id) !== 1) {
            throw new common_1.ForbiddenException('Chỉ Admin mới có quyền thực hiện thao tác này.');
        }
    }
};
exports.BloggerRequestsService = BloggerRequestsService;
exports.BloggerRequestsService = BloggerRequestsService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [typeorm_1.DataSource])
], BloggerRequestsService);
//# sourceMappingURL=blogger-requests.service.js.map