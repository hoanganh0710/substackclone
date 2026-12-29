import { CommonModule, isPlatformBrowser } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, OnInit, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { API_ORIGIN } from '../../core/api-origin.token';
import { AuthSessionService } from '../../core/auth-session.service';
import { LayoutStateService } from '../../core/layout-state.service';
import { ToastService } from '../../core/toast.service';

interface AdminUserRow {
  id: string;
  role_id: number;
  display_name: string;
  handle: string;
  email: string;
  avatar_url: string;
  is_active: boolean;
  banned_at?: string | null;
  ban_reason?: string | null;
  created_at?: string;
}

interface BloggerRequestRow {
  id: number;
  status: 'pending' | 'approved' | 'rejected' | string;
  display_name?: string;
  handle: string;
  email?: string;
  reason?: string;
  created_at?: string;
}

@Component({
  selector: 'app-admin-users',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <main class="flex-1 px-4 sm:px-8 py-6 max-w-6xl w-full space-y-6">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-borderDark pb-4">
        <div>
          <h1 class="text-2xl font-extrabold text-white tracking-tight flex items-center space-x-2">
            <i class="fa-solid fa-users-gear text-substackOrange"></i>
            <span>Quản lý tài khoản người dùng</span>
          </h1>
          <p class="text-xs text-gray-400 mt-1">Danh sách thành viên, phân quyền vai trò, duyệt yêu cầu lên Blogger và khóa tài khoản.</p>
        </div>
        <button type="button" (click)="refreshAll()" class="bg-cardBg hover:bg-borderDark border border-borderDark text-gray-200 text-xs font-semibold px-3.5 py-2 rounded-xl transition flex items-center space-x-2 w-max">
          <i class="fa-solid fa-rotate-right"></i>
          <span>Làm mới</span>
        </button>
      </div>

      <!-- Blogger requests -->
      <section class="bg-sidebarBg border border-borderDark rounded-2xl p-5 space-y-4 shadow-sm">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div class="flex items-center space-x-2.5">
            <h2 class="text-sm font-bold text-white flex items-center space-x-2">
              <i class="fa-solid fa-user-check text-substackOrange"></i>
              <span>Yêu cầu nâng cấp lên Blogger</span>
            </h2>
            <span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">
              {{ pendingBloggerCount() }} chờ duyệt
            </span>
          </div>
          <select [ngModel]="bloggerStatusFilter()" (ngModelChange)="onBloggerStatusChange($event)" class="bg-darkBg border border-borderDark rounded-xl px-3 py-1.5 text-xs text-white">
            <option value="pending">Đang chờ duyệt</option>
            <option value="approved">Đã duyệt</option>
            <option value="rejected">Đã từ chối</option>
            <option value="">Tất cả</option>
          </select>
        </div>

        @if (bloggerRequests().length === 0) {
          <p class="text-xs text-gray-500">Không có yêu cầu nào ở trạng thái này.</p>
        } @else {
          <div class="space-y-3 text-xs">
            @for (r of bloggerRequests(); track r.id) {
              <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-darkBg border border-borderDark">
                <div class="min-w-0 space-y-1">
                  <div class="flex items-center gap-2 flex-wrap">
                    <span class="font-bold text-white">{{ r.display_name || r.handle }}</span>
                    <span class="text-gray-400">&#64;{{ r.handle }}</span>
                    <span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">{{ r.status }}</span>
                  </div>
                  <p class="text-gray-300">{{ r.reason || 'Không ghi lý do.' }}</p>
                </div>
                @if (r.status === 'pending') {
                  <div class="flex items-center gap-2 flex-shrink-0">
                    <button type="button" (click)="reviewBlogger(r.id, 'approved')" class="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold">Duyệt</button>
                    <button type="button" (click)="reviewBlogger(r.id, 'rejected')" class="px-3.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-semibold">Từ chối</button>
                  </div>
                }
              </div>
            }
          </div>
        }
      </section>

      <!-- Filters -->
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-sidebarBg p-4 rounded-2xl border border-borderDark text-xs">
        <input type="text" [ngModel]="search()" (ngModelChange)="search.set($event); page.set(1)" placeholder="Tìm theo tên, @handle, email..." class="w-full bg-darkBg border border-borderDark rounded-xl px-3 py-2 text-white focus:outline-none focus:border-substackOrange" />
        <select [ngModel]="roleFilter()" (ngModelChange)="roleFilter.set($event); page.set(1)" class="w-full bg-darkBg border border-borderDark rounded-xl px-3 py-2 text-white">
          <option value="all">Tất cả vai trò</option>
          <option value="1">Admin</option>
          <option value="2">Blogger</option>
          <option value="3">User</option>
        </select>
        <select [ngModel]="statusFilter()" (ngModelChange)="statusFilter.set($event); page.set(1)" class="w-full bg-darkBg border border-borderDark rounded-xl px-3 py-2 text-white">
          <option value="all">Tất cả trạng thái</option>
          <option value="active">Đang hoạt động</option>
          <option value="banned">Bị đình chỉ</option>
        </select>
      </div>

      <!-- Users Table -->
      <div class="bg-sidebarBg border border-borderDark rounded-2xl overflow-hidden shadow-sm">
        <div class="overflow-x-auto">
          <table class="w-full text-left text-xs border-collapse">
            <thead>
              <tr class="bg-cardBg/80 border-b border-borderDark text-gray-400 font-bold uppercase tracking-wider text-[11px]">
                <th class="p-3.5">Thành viên</th>
                <th class="p-3.5">Email</th>
                <th class="p-3.5">Vai trò</th>
                <th class="p-3.5">Trạng thái</th>
                <th class="p-3.5">Ngày tham gia &amp; Lý do khóa</th>
                <th class="p-3.5 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-borderDark">
              @if (loading()) {
                <tr><td colspan="6" class="p-4"><div class="h-6 bg-borderDark/40 rounded animate-pulse"></div></td></tr>
              } @else if (filteredUsers().length === 0) {
                <tr><td colspan="6" class="p-8 text-center text-gray-500">Không tìm thấy người dùng nào.</td></tr>
              } @else {
                @for (u of pagedUsers(); track u.id) {
                  @let isSelf = currentUserId() === u.id;
                  <tr class="hover:bg-cardBg/40 transition">
                    <td class="p-3.5">
                      <div class="flex items-center space-x-3">
                        <span class="w-8 h-8 rounded-full bg-cardBg border border-borderDark text-[10px] font-bold text-white flex items-center justify-center">
                          {{ layout.getInitials(u.display_name) }}
                        </span>
                        <div>
                          <div class="font-bold text-white">{{ u.display_name }}</div>
                          <a [routerLink]="['/profile']" [queryParams]="{ handle: u.handle }" class="text-gray-400 hover:text-substackOrange text-[11px]">&#64;{{ u.handle }}</a>
                        </div>
                      </div>
                    </td>
                    <td class="p-3.5 font-mono text-gray-300">{{ u.email }}</td>
                    <td class="p-3.5 font-semibold">{{ u.role_id === 1 ? 'ADMIN' : (u.role_id === 2 ? 'BLOGGER' : 'USER') }}</td>
                    <td class="p-3.5">
                      <span class="px-2 py-0.5 rounded font-bold border" [class.text-emerald-400]="u.is_active" [class.border-emerald-500/40]="u.is_active" [class.text-red-400]="!u.is_active" [class.border-red-500/40]="!u.is_active">
                        {{ u.is_active ? 'Hoạt động' : 'Bị khóa' }}
                      </span>
                    </td>
                    <td class="p-3.5 max-w-xs text-[11px]">
                      <div>{{ layout.formatDate(u.created_at) }}</div>
                      @if (!u.is_active && u.ban_reason) {
                        <div class="text-red-400 mt-1">Lý do: {{ u.ban_reason }}</div>
                      }
                    </td>
                    <td class="p-3.5 text-right whitespace-nowrap">
                      @if (isSelf) {
                        <span class="text-gray-500 text-[11px] italic">Không thể tự khóa</span>
                      } @else if (u.is_active) {
                        <button type="button" (click)="openBan(u)" class="px-3 py-1.5 bg-cardBg hover:bg-red-950/60 text-gray-300 hover:text-red-400 border border-borderDark rounded-xl font-medium">
                          Khóa tài khoản
                        </button>
                      } @else {
                        <button type="button" (click)="unban(u)" class="px-3 py-1.5 bg-emerald-950/60 hover:bg-emerald-900 border border-emerald-500/40 text-emerald-300 rounded-xl font-medium">
                          Mở khóa
                        </button>
                      }
                    </td>
                  </tr>
                }
              }
            </tbody>
          </table>
        </div>
      </div>

      @if (totalPages() > 1) {
        <div class="flex items-center justify-center gap-2 pt-2 text-xs">
          <button type="button" [disabled]="page() <= 1" (click)="page.set(page() - 1)" class="px-3 py-1.5 rounded-lg bg-cardBg border border-borderDark disabled:opacity-40">Trước</button>
          <span class="text-gray-400 px-2 tabular-nums">Trang {{ page() }} / {{ totalPages() }}</span>
          <button type="button" [disabled]="page() >= totalPages()" (click)="page.set(page() + 1)" class="px-3 py-1.5 rounded-lg bg-cardBg border border-borderDark disabled:opacity-40">Sau</button>
        </div>
      }
    </main>

    @if (banTarget(); as target) {
      <div class="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
        <div class="bg-sidebarBg border border-borderDark rounded-2xl w-full max-w-md p-6 relative shadow-2xl space-y-4">
          <div class="flex items-center justify-between border-b border-borderDark pb-3">
            <h3 class="font-bold text-base text-red-400">Đình chỉ tài khoản {{ target.handle }}</h3>
            <button type="button" (click)="banTarget.set(null)" class="text-gray-400 hover:text-white"><i class="fa-solid fa-xmark"></i></button>
          </div>
          <form (ngSubmit)="confirmBan()" class="space-y-4 text-xs">
            <textarea rows="3" [(ngModel)]="banReason" name="banReason" placeholder="Nhập lý do khóa tài khoản..." class="w-full bg-darkBg border border-borderDark rounded-xl p-3 text-white"></textarea>
            <div class="flex justify-end space-x-2 pt-2 border-t border-borderDark">
              <button type="button" (click)="banTarget.set(null)" class="px-4 py-2 bg-cardBg text-gray-300 rounded-xl">Hủy</button>
              <button type="submit" class="px-5 py-2 bg-red-600 hover:bg-red-700 text-white font-semibold rounded-xl">Xác nhận Ban</button>
            </div>
          </form>
        </div>
      </div>
    }
  `,
})
export class AdminUsersComponent implements OnInit {
  readonly layout = inject(LayoutStateService);
  private readonly session = inject(AuthSessionService);
  private readonly http = inject(HttpClient);
  private readonly toast = inject(ToastService);
  private readonly apiOrigin = inject(API_ORIGIN);
  private readonly platformId = inject(PLATFORM_ID);

  readonly loading = signal(true);
  readonly users = signal<AdminUserRow[]>([]);
  readonly bloggerRequests = signal<BloggerRequestRow[]>([]);
  readonly bloggerStatusFilter = signal('pending');

  readonly search = signal('');
  readonly roleFilter = signal('all');
  readonly statusFilter = signal('all');
  readonly page = signal(1);
  readonly pageSize = 10;

  readonly banTarget = signal<AdminUserRow | null>(null);
  banReason = '';

  readonly currentUserId = computed(() => String(this.layout.currentUser()?.id ?? ''));
  readonly pendingBloggerCount = computed(() => this.bloggerRequests().filter((r) => r.status === 'pending').length);

  readonly filteredUsers = computed(() => {
    const q = this.search().trim().toLowerCase();
    const role = this.roleFilter();
    const status = this.statusFilter();
    return this.users().filter((u) => {
      if (role !== 'all' && Number(u.role_id) !== Number(role)) return false;
      if (status === 'active' && !u.is_active) return false;
      if (status === 'banned' && u.is_active) return false;
      if (!q) return true;
      return u.display_name.toLowerCase().includes(q) || u.handle.toLowerCase().includes(q) || u.email.toLowerCase().includes(q);
    });
  });

  readonly totalPages = computed(() => Math.max(1, Math.ceil(this.filteredUsers().length / this.pageSize)));
  readonly pagedUsers = computed(() => {
    const start = (this.page() - 1) * this.pageSize;
    return this.filteredUsers().slice(start, start + this.pageSize);
  });

  ngOnInit(): void {
    if (!isPlatformBrowser(this.platformId)) return;
    void this.refreshAll();
  }

  onBloggerStatusChange(val: string): void {
    this.bloggerStatusFilter.set(val);
    void this.loadBloggerRequests();
  }

  async refreshAll(): Promise<void> {
    await Promise.all([this.loadUsers(), this.loadBloggerRequests()]);
  }

  async loadUsers(): Promise<void> {
    this.loading.set(true);
    try {
      const res = await firstValueFrom(
        this.http.get<any>(`${this.apiOrigin}/api/admin/users`, { headers: this.session.buildHeaders(false) }),
      );
      const rows = Array.isArray(res?.users) ? res.users : Array.isArray(res?.data) ? res.data : [];
      this.users.set(
        rows.map((u: any) => ({
          id: String(u.id),
          role_id: Number(u.role_id || 3),
          display_name: u.display_name || u.handle || `User #${u.id}`,
          handle: u.handle || 'user',
          email: u.email || '',
          avatar_url: u.avatar_url || '',
          is_active: typeof u.is_active === 'boolean' ? u.is_active : !u.banned_at,
          banned_at: u.banned_at || null,
          ban_reason: u.ban_reason || null,
          created_at: u.created_at,
        })),
      );
    } catch {
      this.users.set([]);
    } finally {
      this.loading.set(false);
    }
  }

  async loadBloggerRequests(): Promise<void> {
    try {
      const st = this.bloggerStatusFilter();
      const qs = st ? `?status=${encodeURIComponent(st)}` : '';
      const res = await firstValueFrom(
        this.http.get<any>(`${this.apiOrigin}/api/blogger-requests${qs}`, { headers: this.session.buildHeaders(false) }),
      );
      this.bloggerRequests.set(Array.isArray(res?.data) ? res.data : []);
    } catch {
      this.bloggerRequests.set([]);
    }
  }

  async reviewBlogger(id: number, action: 'approved' | 'rejected'): Promise<void> {
    try {
      const res = await firstValueFrom(
        this.http.patch<any>(
          `${this.apiOrigin}/api/blogger-requests/${encodeURIComponent(String(id))}/review`,
          { action },
          { headers: this.session.buildHeaders(true) },
        ),
      );
      if (res?.success === false) throw new Error(res?.message || 'Lỗi xử lý yêu cầu.');
      this.toast.show(res?.message || 'Đã cập nhật yêu cầu.', 'success');
      await this.refreshAll();
    } catch (err: any) {
      this.toast.show(err?.error?.message || err?.message || 'Không thể xử lý yêu cầu.', 'error');
    }
  }

  openBan(u: AdminUserRow): void {
    this.banTarget.set(u);
    this.banReason = '';
  }

  async confirmBan(): Promise<void> {
    const target = this.banTarget();
    const reason = this.banReason.trim();
    if (!target) return;
    if (!reason) {
      this.toast.show('Vui lòng nhập lý do khóa tài khoản.', 'error');
      return;
    }
    try {
      const res = await firstValueFrom(
        this.http.patch<any>(
          `${this.apiOrigin}/api/admin/users/${encodeURIComponent(target.id)}/ban`,
          { action: 'ban', reason },
          { headers: this.session.buildHeaders(true) },
        ),
      );
      if (res?.success === false) throw new Error(res?.message || 'Lỗi khóa tài khoản.');
      this.banTarget.set(null);
      this.toast.show(`Đã khóa @${target.handle}.`, 'success');
      await this.loadUsers();
    } catch (err: any) {
      this.toast.show(err?.error?.message || err?.message || 'Không thể khóa tài khoản.', 'error');
    }
  }

  async unban(u: AdminUserRow): Promise<void> {
    try {
      const res = await firstValueFrom(
        this.http.patch<any>(
          `${this.apiOrigin}/api/admin/users/${encodeURIComponent(u.id)}/ban`,
          { action: 'unban' },
          { headers: this.session.buildHeaders(true) },
        ),
      );
      if (res?.success === false) throw new Error(res?.message || 'Lỗi mở khóa.');
      this.toast.show(`Đã mở khóa @${u.handle}.`, 'success');
      await this.loadUsers();
    } catch (err: any) {
      this.toast.show(err?.error?.message || err?.message || 'Không thể mở khóa.', 'error');
    }
  }
}