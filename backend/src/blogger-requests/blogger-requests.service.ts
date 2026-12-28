import {
  BadRequestException,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { DataSource } from 'typeorm';

@Injectable()
export class BloggerRequestsService {
  constructor(private readonly dataSource: DataSource) {}

  async getMyLatestRequest(userId: number | string) {
    const rows = await this.dataSource.query(
      `SELECT id, reason, status, created_at, reviewed_at
       FROM blogger_requests
       WHERE user_id = ?
       ORDER BY id DESC
       LIMIT 1`,
      [userId],
    );
    return rows[0] || null;
  }

  async createRequest(userId: number | string, reason?: string) {
    const userRows = await this.dataSource.query(
      `SELECT id, role_id FROM users WHERE id = ? LIMIT 1`,
      [userId],
    );
    if (!userRows.length) {
      throw new BadRequestException('Không tìm thấy tài khoản.');
    }
    if (Number(userRows[0].role_id) !== 3) {
      throw new BadRequestException(
        'Tài khoản của bạn đã là Blogger hoặc Admin.',
      );
    }

    const pending = await this.dataSource.query(
      `SELECT id FROM blogger_requests WHERE user_id = ? AND status = 'pending' LIMIT 1`,
      [userId],
    );
    if (pending.length > 0) {
      throw new BadRequestException(
        'Bạn đã gửi yêu cầu và đang chờ Admin duyệt.',
      );
    }

    const cleanReason = String(reason || '').trim().slice(0, 500) || null;
    await this.dataSource.query(
      `INSERT INTO blogger_requests (user_id, reason, status) VALUES (?, ?, 'pending')`,
      [userId, cleanReason],
    );

    return {
      success: true,
      message: 'Đã gửi yêu cầu làm Blogger. Vui lòng chờ Admin duyệt.',
    };
  }

  async listRequests(adminId: number | string, status?: string) {
    await this.ensureAdmin(adminId);

    const params: any[] = [];
    let where = '';
    if (status && ['pending', 'approved', 'rejected'].includes(status)) {
      where = 'WHERE br.status = ?';
      params.push(status);
    }

    return this.dataSource.query(
      `SELECT br.id, br.user_id, br.reason, br.status, br.created_at, br.reviewed_at,
              u.display_name, u.handle, u.email, u.avatar_url, u.role_id
       FROM blogger_requests br
       JOIN users u ON u.id = br.user_id
       ${where}
       ORDER BY br.created_at DESC`,
      params,
    );
  }

  async reviewRequest(
    adminId: number | string,
    requestId: string,
    action: 'approved' | 'rejected',
  ) {
    await this.ensureAdmin(adminId);

    if (action !== 'approved' && action !== 'rejected') {
      throw new BadRequestException('Hành động không hợp lệ.');
    }

    const rows = await this.dataSource.query(
      `SELECT id, user_id, status FROM blogger_requests WHERE id = ? LIMIT 1`,
      [requestId],
    );
    if (!rows.length) {
      throw new BadRequestException('Không tìm thấy yêu cầu.');
    }
    if (rows[0].status !== 'pending') {
      throw new BadRequestException('Yêu cầu này đã được xử lý trước đó.');
    }

    await this.dataSource.query(
      `UPDATE blogger_requests
       SET status = ?, reviewed_by = ?, reviewed_at = NOW()
       WHERE id = ?`,
      [action, adminId, requestId],
    );

    if (action === 'approved') {
      await this.dataSource.query(
        `UPDATE users SET role_id = 2 WHERE id = ? AND role_id = 3`,
        [rows[0].user_id],
      );
    }

    return {
      success: true,
      message:
        action === 'approved'
          ? 'Đã duyệt tài khoản lên Blogger.'
          : 'Đã từ chối yêu cầu.',
    };
  }

  private async ensureAdmin(userId: number | string) {
    const adminRows = await this.dataSource.query(
      `SELECT role_id FROM users WHERE id = ? LIMIT 1`,
      [userId],
    );
    if (!adminRows.length || Number(adminRows[0].role_id) !== 1) {
      throw new ForbiddenException('Chỉ Admin mới có quyền thực hiện thao tác này.');
    }
  }
}
