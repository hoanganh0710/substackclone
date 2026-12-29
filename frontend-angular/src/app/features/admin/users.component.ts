import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { AvatarComponent } from '../../shared/components/avatar.component';
import { PaginationComponent } from '../../shared/components/pagination.component';

interface AdminUserRow {
  id: string;
  role_id: number;
  display_name: string;
  handle: string;
  email: string;
  avatar_url: string;
  banned_at: string | null;
  ban_reason: string | null;
  is_active: boolean;
  created_at: string;
}

interface BloggerRequestRow {
  id: number;
  display_name?: string;
  handle: string;
  email?: string;
  reason?: string;
  status: 'pending' | 'approved' | 'rejected' | string;
  created_at?: string;
}

@Component({
  selector: 'app-users',
  imports: [RouterLink, FormsModule, AvatarComponent, PaginationComponent],
  template: `
    <div class="max-w-6xl w-full mx-auto space-y-6">
      <!-- Header -->
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-borderDark pb-4">
        <div>
          <h1 class="text-2xl font-extrabold text-white tracking-tight flex items-center space-x-2">
            <i class="fa-solid fa-users-gear text-substackOrange"></i>
            <span>Quản lý tài khoản người dùng</span>
          </h1>
          <p class="text-xs text-gray-400 mt-1">
            Danh sách thành viên, phân quyền vai trò, duyệt yêu cầu lên Blogger và thực thi khóa tài khoản.
          </p>
        </div>

        <button
          type="button"
          (click)="refreshAll()"
          class="bg-cardBg hover:bg-borderDark border border-borderDark text-gray-200 text-xs font-semibold px-3.5 py-2 rounded-xl transition flex items-center space-x-2 w-max"
        >
          <i class="fa-solid fa-rotate-right"></i>
          <span>Làm mới</span>
        </button>
      </div>

      <!-- KHU VỰC DUYỆT YÊU CẦU LÊN BLOGGER -->
      <section class="bg-sidebarBg border border-borderDark rounded-2xl p-5 space-y-4 shadow-sm">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div class="flex items-center space-x-2.5">
            <h2 class="text-sm font-bold text-white flex items-center space-x-2">
              <i class="fa-solid fa-user-check text-substackOrange"></i>
              <span>Yêu cầu nâng cấp lên Blogger</span>
            </h2>
            <span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30 tabular-nums">
              {{ pendingRequestsCount() }} chờ duyệt
            </span>
          </div>

          <div class="flex items-center gap-2">
            <select
              [ngModel]="bloggerStatusFilter()"
              (ngModelChange)="onBloggerStatusChange($event)"
              class="bg-darkBg border border-borderDark rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none focus:border-substackOrange"
            >
              <option value="pending">Đang chờ duyệt</option>
              <option value="approved">Đã duyệt</option>
              <option value="rejected">Đã từ chối</option>
              <option value="">Tất cả</option>
            </select>
            <button
              type="button"
              (click)="loadBloggerRequests()"
              class="text-xs px-3 py-1.5 rounded-xl bg-cardBg border border-borderDark text-gray-300 hover:text-white transition"
            >
              <i class="fa-solid fa-rotate-right mr-1"></i>Tải lại
            </button>
          </div>
        </div>

        <div class="space-y-3 text-xs">
          @if (bloggerLoading()) {
            <p class="text-gray-400">Đang tải danh sách yêu cầu...</p>
          } @else if (bloggerError()) {
            <p class="text-rose-400">{{ bloggerError() }}</p>
          } @else {
            @for (r of bloggerRequests(); track r.id) {
              <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-darkBg border border-borderDark">
                <div class="min-w-0 space-y-1">
                  <div class="flex items-center gap-2 flex-wrap">
                    <span class="font-bold text-white">{{ r.display_name || r.handle }}</span>
                    <span class="text-gray-400">&#64;{{ r.handle }}</span>
                    @if (r.email) {
                      <span class="text-gray-500">• {{ r.email }}</span>
                    }
                    @switch (r.status) {
                      @case ('approved') {
                        <span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">Đã duyệt</span>
                      }
                      @case ('rejected') {
                        <span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/20 text-rose-300 border border-rose-500/30">Đã từ chối</span>
                      }
                      @default {
                        <span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">Chờ duyệt</span>
                      }
                    }
                  </div>
                  <p class="text-gray-300">{{ r.reason || 'Không ghi lý do.' }}</p>
                  @if (r.created_at) {
                    <p class="text-[11px] text-gray-500">{{ formatDate(r.created_at) }}</p>
                  }
                </div>

                @if (r.status === 'pending') {
                  <div class="flex items-center gap-2 flex-shrink-0">
                    <button
                      type="button"
                      [disabled]="reviewingReqId() === r.id"
                      (click)="reviewBloggerRequest(r, 'approved')"
                      class="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-semibold transition"
                    >
                      Duyệt
                    </button>
                    <button
                      type="button"
                      [disabled]="reviewingReqId() === r.id"
                      (click)="reviewBloggerRequest(r, 'rejected')"
                      class="px-3.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white font-semibold transition"
                    >
                      Từ chối
                    </button>
                  </div>
                }
              </div>
            } @empty {
              <p class="text-gray-500">Không có yêu cầu nào ở trạng thái này.</p>
            }
          }
        </div>
      </section>

      <!-- BỘ LỌC NGƯỜI DÙNG -->
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-sidebarBg p-4 rounded-2xl border border-borderDark text-xs">
        <div class="relative">
          <i class="fa-solid fa-magnifying-glass absolute left-3 top-2.5 text-gray-500"></i>
          <input
            type="text"
            [(ngModel)]="searchInput"
            (ngModelChange)="onSearchChange($event)"
            placeholder="Tìm theo tên, @handle, email..."
            class="w-full bg-darkBg border border-borderDark rounded-xl pl-8 pr-3 py-2 text-white focus:outline-none focus:border-substackOrange"
          />
        </div>

        <div class="flex items-center space-x-2">
          <span class="text-gray-400 font-semibold whitespace-nowrap">Vai trò:</span>
          <select
            [ngModel]="roleFilter()"
            (ngModelChange)="roleFilter.set($event); currentPage.set(1)"
            class="w-full bg-darkBg border border-borderDark rounded-xl px-3 py-2 text-white focus:outline-none focus:border-substackOrange"
          >
            <option value="all">Tất cả vai trò</option>
            <option value="1">Admin (Quản trị viên)</option>
            <option value="2">Blogger (Tác giả)</option>
            <option value="3">User (Độc giả)</option>
          </select>
        </div>

        <div class="flex items-center space-x-2">
          <span class="text-gray-400 font-semibold whitespace-nowrap">Trạng thái:</span>
          <select
            [ngModel]="statusFilter()"
            (ngModelChange)="statusFilter.set($event); currentPage.set(1)"
            class="w-full bg-darkBg border border-borderDark rounded-xl px-3 py-2 text-white focus:outline-none focus:border-substackOrange"
          >
            <option value="all">Tất cả trạng thái</option>
            <option value="active">Đang hoạt động</option>
            <option value="banned">Bị đình chỉ (Banned)</option>
          </select>
        </div>
      </div>

      <!-- BẢNG NGƯỜI DÙNG -->
      <div class="bg-sidebarBg border border-borderDark rounded-2xl overflow-hidden shadow-sm">
        <div class="overflow-x-auto">
          <table class="w-full text-left text-xs border-collapse">
            <thead>
              <tr class="bg-cardBg/80 border-b border-borderDark text-gray-400 font-bold uppercase tracking-wider text-[11px]">
                <th class="p-3.5">Thành viên</th>
                <th class="p-3.5">Email</th>
                <th class="p-3.5">Vai trò</th>
                <th class="p-3.5">Trạng thái</th>
                <th class="p-3.5">Ngày tham gia & Lý do khóa</th>
                <th class="p-3.5 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-borderDark">
              @if (usersLoading()) {
                @for (n of [1, 2, 3]; track n) {
                  <tr>
                    <td colspan="6" class="p-4">
                      <div class="h-6 bg-borderDark/40 rounded animate-pulse w-full"></div>
                    </td>
                  </tr>
                }
              } @else if (usersError()) {
                <tr>
                  <td colspan="6" class="p-8 text-center space-y-2">
                    <p class="text-rose-400 font-semibold">{{ usersError() }}</p>
                    <button
                      type="button"
                      (click)="loadUsers()"
                      class="px-3.5 py-1.5 rounded-lg bg-substackOrange text-white text-xs font-semibold"
                    >
                      Thử lại
                    </button>
                  </td>
                </tr>
              } @else {
                @for (user of pagedUsers(); track user.id) {
                  @let self = isSelf(user);
                  <tr class="hover:bg-cardBg/40 transition">
                    <td class="p-3.5">
                      <div class="flex items-center space-x-3">
                        <app-avatar
                          [src]="user.avatar_url"
                          [name]="user.display_name"
                          [handle]="user.handle"
                          sizeClass="w-8 h-8"
                          textClass="text-[11px]"
                        />
                        <div>
                          <div class="font-bold text-white flex items-center space-x-1.5">
                            <span>{{ user.display_name }}</span>
                            @if (self) {
                              <span class="text-[9px] bg-borderDark px-1.5 py-0.5 rounded text-gray-400 font-normal">Bạn</span>
                            }
                          </div>
                          <a
                            routerLink="/profile"
                            [queryParams]="{ handle: user.handle }"
                            target="_blank"
                            class="text-gray-400 hover:text-substackOrange text-[11px]"
                          >
                            &#64;{{ user.handle }}
                          </a>
                        </div>
                      </div>
                    </td>

                    <td class="p-3.5 font-mono text-gray-300">{{ user.email }}</td>

                    <td class="p-3.5 whitespace-nowrap">
                      @switch (user.role_id) {
                        @case (1) {
                          <span class="px-2 py-0.5 rounded bg-rose-950/60 border border-rose-500/40 text-rose-400 font-bold">Admin</span>
                        }
                        @case (2) {
                          <span class="px-2 py-0.5 rounded bg-substackOrange/20 border border-substackOrange/40 text-substackOrange font-bold">Blogger</span>
                        }
                        @default {
                          <span class="px-2 py-0.5 rounded bg-darkBg border border-borderDark text-gray-300">User</span>
                        }
                      }
                    </td>

                    <td class="p-3.5 whitespace-nowrap">
                      @if (user.is_active) {
                        <span class="px-2 py-0.5 bg-emerald-950/60 border border-emerald-500/40 text-emerald-400 font-bold rounded">Đang hoạt động</span>
                      } @else {
                        <span class="px-2 py-0.5 bg-red-950/60 border border-red-500/40 text-red-400 font-bold rounded">Đã khóa</span>
                      }
                    </td>

                    <td class="p-3.5 max-w-xs text-[11px]">
                      <div>Tham gia: {{ formatDate(user.created_at) }}</div>
                      @if (!user.is_active) {
                        <div class="text-red-400 mt-1 leading-snug">
                          <strong>Bị khóa: {{ formatDate(user.banned_at || '') }}</strong><br />
                          <strong>Lý do: </strong>{{ user.ban_reason || 'Không rõ lý do' }}
                        </div>
                      }
                    </td>

                    <td class="p-3.5 text-right whitespace-nowrap">
                      @if (self) {
                        <span class="text-gray-500 text-[11px] italic">Không thể tự khóa</span>
                      } @else if (user.is_active) {
                        <button
                          type="button"
                          (click)="openBanModal(user)"
                          class="px-3 py-1.5 bg-cardBg hover:bg-red-950/60 text-gray-300 hover:text-red-400 border border-borderDark rounded-xl transition font-medium"
                        >
                          <i class="fa-solid fa-ban mr-1"></i>Khóa tài khoản
                        </button>
                      } @else {
                        <button
                          type="button"
                          (click)="unbanTarget.set(user)"
                          class="px-3 py-1.5 bg-emerald-950/60 hover:bg-emerald-900 border border-emerald-500/40 text-emerald-300 rounded-xl transition font-medium"
                        >
                          <i class="fa-solid fa-lock-open mr-1"></i>Mở khóa
                        </button>
                      }
                    </td>
                  </tr>
                } @empty {
                  <tr>
                    <td colspan="6" class="p-8 text-center text-gray-500">Không tìm thấy người dùng phù hợp.</td>
                  </tr>
                }
              }
            </tbody>
          </table>
        </div>
      </div>

      <app-pagination
        [totalItems]="filteredUsers().length"
        [(currentPage)]="currentPage"
        [(pageSize)]="pageSize"
      />
    </div>

    <!-- Modal Khóa tài khoản (Ban) -->
    @if (banTarget()) {
      @let target = banTarget()!;
      <div class="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
        <div class="bg-sidebarBg border border-borderDark rounded-2xl w-full max-w-md p-6 shadow-2xl space-y-4">
          <div class="flex items-center justify-between border-b border-borderDark pb-3">
            <div class="flex items-center space-x-2 text-red-400">
              <i class="fa-solid fa-user-slash"></i>
              <h3 class="font-bold text-white text-base">Đình chỉ tài khoản thành viên</h3>
            </div>
            <button type="button" (click)="banTarget.set(null)" class="text-gray-400 hover:text-white">
              <i class="fa-solid fa-xmark"></i>
            </button>
          </div>

          <div class="p-3 bg-darkBg rounded-xl border border-borderDark text-xs">
            <div class="font-bold text-white">{{ target.display_name }} (&#64;{{ target.handle }})</div>
            <div class="text-gray-400">Email: {{ target.email }}</div>
          </div>

          <form (ngSubmit)="confirmBan()" class="space-y-4">
            <div>
              <label class="block text-xs font-bold text-gray-300 mb-1.5">Lý do khóa tài khoản (bắt buộc) *</label>
              <textarea
                [(ngModel)]="banReason"
                name="banReason"
                rows="3"
                maxlength="300"
                placeholder="Nhập căn cứ xử phạt (ví dụ: Vi phạm quy định chống spam, phát tán nội dung độc hại...)"
                class="w-full bg-darkBg border border-borderDark rounded-xl p-3 text-xs text-white focus:outline-none focus:border-red-500"
              ></textarea>
              @if (banError()) {
                <p class="text-[11px] text-rose-400 mt-1">{{ banError() }}</p>
              }
            </div>

            <div class="flex justify-end space-x-2 pt-2 border-t border-borderDark">
              <button
                type="button"
                (click)="banTarget.set(null)"
                class="px-4 py-2 bg-cardBg text-gray-300 text-xs rounded-xl hover:bg-borderDark"
              >
                Hủy
              </button>
              <button
                type="submit"
                [disabled]="banBusy()"
                class="px-5 py-2 bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white text-xs font-semibold rounded-xl shadow"
              >
                Xác nhận Ban
              </button>
            </div>
          </form>
        </div>
      </div>
    }

    <!-- Modal xác nhận Mở khóa (Unban) -->
    @if (unbanTarget()) {
      @let target = unbanTarget()!;
      <div class="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
        <div class="bg-sidebarBg border border-borderDark rounded-2xl w-full max-w-sm p-6 shadow-2xl space-y-4">
          <h3 class="text-base font-bold text-white">Mở khóa tài khoản</h3>
          <p class="text-xs text-gray-300 leading-relaxed">
            Khôi phục quyền truy cập cho <strong class="text-white">{{ target.display_name }} (&#64;{{ target.handle }})</strong>?
          </p>
          <div class="flex justify-end gap-2 pt-2">
            <button
              type="button"
              (click)="unbanTarget.set(null)"
              class="px-4 py-2 bg-cardBg border border-borderDark text-gray-300 text-xs rounded-xl"
            >
              Hủy
            </button>
            <button
              type="button"
              [disabled]="banBusy()"
              (click)="confirmUnban()"
              class="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-semibold rounded-xl"
            >
              Xác nhận mở khóa
            </button>
          </div>
        </div>
      </div>
    }
  `,
})
export class UsersComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly apiBase = `${environment.apiOrigin.replace(/\/+$/, '')}/api`;

  bloggerRequests = signal<BloggerRequestRow[]>([]);
  bloggerStatusFilter = signal<string>('pending');
  bloggerLoading = signal(true);
  bloggerError = signal('');
  pendingRequestsCount = signal(0);
  reviewingReqId = signal<number | null>(null);

  users = signal<AdminUserRow[]>([]);
  usersLoading = signal(true);
  usersError = signal('');

  searchInput = '';
  searchSignal = signal('');
  roleFilter = signal<string>('all');
  statusFilter = signal<'all' | 'active' | 'banned'>('all');
  currentPage = signal(1);
  pageSize = signal(10);

  banTarget = signal<AdminUserRow | null>(null);
  banReason = '';
  banError = signal('');
  unbanTarget = signal<AdminUserRow | null>(null);
  banBusy = signal(false);

  filteredUsers = computed(() => {
    let list = [...this.users()];
    const kw = this.searchSignal().trim().toLowerCase();
    if (kw) {
      list = list.filter(
        (u) =>
          u.display_name.toLowerCase().includes(kw) ||
          u.handle.toLowerCase().includes(kw) ||
          u.email.toLowerCase().includes(kw)
      );
    }
    const role = this.roleFilter();
    if (role !== 'all') {
      const targetRoleId = Number(role);
      list = list.filter((u) => u.role_id === targetRoleId);
    }
    const status = this.statusFilter();
    if (status === 'active') list = list.filter((u) => u.is_active);
    if (status === 'banned') list = list.filter((u) => !u.is_active);
    return list;
  });

  pagedUsers = computed(() => {
    const start = (this.currentPage() - 1) * this.pageSize();
    return this.filteredUsers().slice(start, start + this.pageSize());
  });

  ngOnInit(): void {
    this.refreshAll();
  }

  async refreshAll(): Promise<void> {
    await Promise.all([this.loadUsers(), this.loadBloggerRequests()]);
  }

  onBloggerStatusChange(status: string): void {
    this.bloggerStatusFilter.set(status);
    this.loadBloggerRequests();
  }

  onSearchChange(value: string): void {
    this.searchSignal.set(value);
    this.currentPage.set(1);
  }

  async loadBloggerRequests(): Promise<void> {
    this.bloggerLoading.set(true);
    this.bloggerError.set('');
    const status = this.bloggerStatusFilter();
    const params = status ? new HttpParams().set('status', status) : undefined;

    try {
      const json = await firstValueFrom(
        this.http.get<any>(`${this.apiBase}/blogger-requests`, { params })
      );
      if (json?.success === false) {
        throw new Error(json?.message || 'Lỗi tải danh sách yêu cầu.');
      }
      const rows: BloggerRequestRow[] = Array.isArray(json?.data) ? json.data : [];
      this.bloggerRequests.set(rows);
      if (status === 'pending') {
        this.pendingRequestsCount.set(rows.length);
      } else if (status === '') {
        this.pendingRequestsCount.set(rows.filter((r: BloggerRequestRow) => r.status === 'pending').length);
      }
    } catch (err: any) {
      this.bloggerError.set(err?.error?.message || err?.message || 'Lỗi tải danh sách yêu cầu.');
      this.bloggerRequests.set([]);
    } finally {
      this.bloggerLoading.set(false);
    }
  }

  async reviewBloggerRequest(req: BloggerRequestRow, action: 'approved' | 'rejected'): Promise<void> {
    this.reviewingReqId.set(req.id);
    try {
      const json = await firstValueFrom(
        this.http.patch<any>(`${this.apiBase}/blogger-requests/${encodeURIComponent(String(req.id))}/review`, {
          action,
        })
      );
      if (json?.success === false) {
        throw new Error(json?.message || 'Không xử lý được yêu cầu.');
      }
      this.toast.show(json?.message || 'Đã cập nhật yêu cầu.', 'success');
      await Promise.all([this.loadBloggerRequests(), this.loadUsers()]);
    } catch (err: any) {
      this.toast.show(err?.error?.message || err?.message || 'Có lỗi xảy ra.', 'error');
    } finally {
      this.reviewingReqId.set(null);
    }
  }

  async loadUsers(): Promise<void> {
    this.usersLoading.set(true);
    this.usersError.set('');
    try {
      const result = await firstValueFrom(this.http.get<any>(`${this.apiBase}/admin/users`));
      const rawList: any[] | null = Array.isArray(result?.users)
        ? result.users
        : Array.isArray(result?.data)
          ? result.data
          : null;
      if (!rawList) {
        throw new Error(result?.message || 'Dữ liệu người dùng không hợp lệ.');
      }
      this.users.set(rawList.map((u: any) => this.normalizeUser(u)));
    } catch (err: any) {
      this.usersError.set(err?.error?.message || err?.message || 'Không tải được danh sách người dùng.');
      this.users.set([]);
    } finally {
      this.usersLoading.set(false);
    }
  }

  private normalizeUser(u: any): AdminUserRow {
    const bannedAt = u?.banned_at || null;
    const isActive = typeof u?.is_active === 'boolean' ? u.is_active : !bannedAt;
    return {
      id: String(u?.id ?? ''),
      role_id: Number(u?.role_id || 3),
      display_name: u?.display_name || u?.handle || `User #${u?.id ?? ''}`,
      handle: u?.handle || 'user',
      email: u?.email || '',
      avatar_url: u?.avatar_url || '',
      banned_at: bannedAt,
      ban_reason: u?.ban_reason || null,
      is_active: isActive,
      created_at: u?.created_at || '',
    };
  }

  isSelf(user: AdminUserRow): boolean {
    const me = this.auth.currentUser();
    return Boolean(me && String(me.id) === String(user.id));
  }

  openBanModal(user: AdminUserRow): void {
    this.banReason = '';
    this.banError.set('');
    this.banTarget.set(user);
  }

  async confirmBan(): Promise<void> {
    const target = this.banTarget();
    const reason = this.banReason.trim();
    if (!target) return;
    if (!reason) {
      this.banError.set('Vui lòng nhập lý do khóa tài khoản.');
      return;
    }

    this.banBusy.set(true);
    try {
      await firstValueFrom(
        this.http.patch<any>(`${this.apiBase}/admin/users/${encodeURIComponent(target.id)}/ban`, {
          action: 'ban',
          reason,
        })
      );
      const now = new Date().toISOString();
      this.users.update((list) =>
        list.map((u) =>
          u.id === target.id ? { ...u, is_active: false, ban_reason: reason, banned_at: now } : u
        )
      );
      this.banTarget.set(null);
      this.toast.show(`Đã khóa tài khoản @${target.handle}.`, 'success');
    } catch (err: any) {
      this.toast.show(err?.error?.message || err?.message || 'Không thể khóa tài khoản.', 'error');
    } finally {
      this.banBusy.set(false);
    }
  }

  async confirmUnban(): Promise<void> {
    const target = this.unbanTarget();
    if (!target) return;

    this.banBusy.set(true);
    try {
      await firstValueFrom(
        this.http.patch<any>(`${this.apiBase}/admin/users/${encodeURIComponent(target.id)}/ban`, {
          action: 'unban',
          reason: '',
        })
      );
      this.users.update((list) =>
        list.map((u) =>
          u.id === target.id ? { ...u, is_active: true, ban_reason: null, banned_at: null } : u
        )
      );
      this.unbanTarget.set(null);
      this.toast.show(`Đã mở khóa tài khoản @${target.handle}.`, 'success');
    } catch (err: any) {
      this.toast.show(err?.error?.message || err?.message || 'Không thể mở khóa tài khoản.', 'error');
    } finally {
      this.banBusy.set(false);
    }
  }

  formatDate(dateStr: string): string {
    if (!dateStr) return '';
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
  }
}