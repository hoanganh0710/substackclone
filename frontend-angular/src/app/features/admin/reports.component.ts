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

interface AdminReport {
  id: number | string;
  target_type: 'post' | 'note' | 'comment' | string;
  target_id?: number | string | null;
  target_slug?: string | null;
  target_content?: string | null;
  target_post_title?: string | null;
  target_author_name?: string | null;
  reporter_name?: string | null;
  reason?: string;
  status: 'pending' | 'reviewed' | 'resolved' | 'dismissed' | string;
  action?: string | null;
  handle_note?: string | null;
  handled_at?: string | null;
}

@Component({
  selector: 'app-admin-reports',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <main class="flex-1 px-4 sm:px-8 py-6 max-w-6xl w-full space-y-6">
      <div class="border-b border-borderDark pb-4">
        <h1 class="text-2xl font-extrabold text-white tracking-tight flex items-center space-x-2">
          <i class="fa-solid fa-shield-halved text-substackOrange"></i>
          <span>Quản lý &amp; Xử lý báo cáo vi phạm</span>
        </h1>
        <p class="text-xs text-gray-400 mt-1">Kiểm duyệt các khiếu nại về bài viết, ghi chú và bình luận từ độc giả.</p>
      </div>

      <div class="flex flex-wrap items-center justify-between gap-3 bg-sidebarBg p-4 rounded-2xl border border-borderDark text-xs">
        <div class="flex items-center space-x-2">
          <span class="text-gray-400 font-semibold">Trạng thái:</span>
          <select [ngModel]="statusFilter()" (ngModelChange)="statusFilter.set($event); void loadReports()" class="bg-darkBg border border-borderDark rounded-xl px-3 py-1.5 text-white focus:outline-none">
            <option value="all">Tất cả trạng thái</option>
            <option value="pending">Đang chờ xử lý (Pending)</option>
            <option value="resolved">Đã xử lý (Resolved)</option>
            <option value="dismissed">Đã bác bỏ (Dismissed)</option>
          </select>
        </div>
        <div class="flex items-center space-x-2">
          <span class="text-gray-400 font-semibold">Đối tượng:</span>
          <select [ngModel]="typeFilter()" (ngModelChange)="typeFilter.set($event); page.set(1)" class="bg-darkBg border border-borderDark rounded-xl px-3 py-1.5 text-white focus:outline-none">
            <option value="all">Tất cả loại đối tượng</option>
            <option value="post">Bài viết (Post)</option>
            <option value="note">Ghi chú (Note)</option>
            <option value="comment">Bình luận (Comment)</option>
          </select>
        </div>
      </div>

      <div class="bg-sidebarBg border border-borderDark rounded-2xl overflow-hidden shadow-sm">
        <div class="overflow-x-auto">
          <table class="w-full text-left text-xs border-collapse">
            <thead>
              <tr class="bg-cardBg/80 border-b border-borderDark text-gray-400 font-bold uppercase tracking-wider text-[11px]">
                <th class="p-3.5">ID</th>
                <th class="p-3.5">Đối tượng &amp; Nội dung vi phạm</th>
                <th class="p-3.5">Người báo cáo &amp; Lý do</th>
                <th class="p-3.5">Trạng thái</th>
                <th class="p-3.5">Kết quả xử lý</th>
                <th class="p-3.5 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-borderDark">
              @if (loading()) {
                <tr><td colspan="6" class="p-4"><div class="h-6 bg-borderDark/40 rounded animate-pulse"></div></td></tr>
              } @else if (filtered().length === 0) {
                <tr><td colspan="6" class="p-8 text-center text-gray-500">Không có báo cáo nào.</td></tr>
              } @else {
                @for (r of paged(); track r.id) {
                  <tr class="hover:bg-cardBg/40 transition">
                    <td class="p-3.5 font-mono text-gray-500">#{{ r.id }}</td>
                    <td class="p-3.5 max-w-xs">
                      <span class="px-2 py-0.5 rounded bg-darkBg border border-borderDark text-[10px] uppercase font-bold text-substackOrange inline-block mb-1">{{ r.target_type }}</span>
                      @if (r.target_slug) {
                        <a [routerLink]="['/post-detail']" [queryParams]="{ slug: r.target_slug }" class="block text-white font-bold hover:text-substackOrange truncate">
                          {{ r.target_content || r.target_post_title || ('#' + (r.target_id || '')) }}
                        </a>
                      } @else {
                        <p class="text-gray-300 truncate">{{ r.target_content || ('#' + (r.target_id || '')) }}</p>
                      }
                    </td>
                    <td class="p-3.5 max-w-xs">
                      <div class="font-bold text-white">{{ r.reporter_name || 'Ẩn danh' }}</div>
                      <div class="text-gray-400 line-clamp-2 mt-0.5">"{{ r.reason || '' }}"</div>
                    </td>
                    <td class="p-3.5 whitespace-nowrap">
                      <span class="px-2 py-0.5 rounded font-bold border" [class.text-amber-400]="r.status === 'pending'" [class.border-amber-500/40]="r.status === 'pending'" [class.text-emerald-400]="r.status === 'resolved'" [class.border-emerald-500/40]="r.status === 'resolved'" [class.text-gray-400]="r.status === 'dismissed'" [class.border-borderDark]="r.status === 'dismissed'">
                        {{ r.status }}
                      </span>
                    </td>
                    <td class="p-3.5 max-w-xs text-[11px]">
                      @if (r.status !== 'pending') {
                        <div class="text-gray-300">{{ r.action || 'Không vi phạm' }}</div>
                        <div class="text-gray-400 italic truncate">{{ r.handle_note || 'N/A' }}</div>
                      } @else {
                        <span class="text-gray-500 italic">Chưa xử lý</span>
                      }
                    </td>
                    <td class="p-3.5 text-right whitespace-nowrap">
                      <button type="button" (click)="openHandle(r)" class="px-3 py-1.5 rounded-xl text-xs font-semibold transition" [class.bg-substackOrange]="r.status === 'pending'" [class.text-white]="r.status === 'pending'" [class.bg-cardBg]="r.status !== 'pending'" [class.text-gray-300]="r.status !== 'pending'">
                        {{ r.status === 'pending' ? 'Xử lý' : 'Xem lại' }}
                      </button>
                    </td>
                  </tr>
                }
              }
            </tbody>
          </table>
        </div>
      </div>
    </main>

    @if (activeReport(); as rep) {
      <div class="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
        <div class="bg-sidebarBg border border-borderDark rounded-2xl w-full max-w-lg p-6 relative shadow-2xl space-y-4">
          <div class="flex items-center justify-between border-b border-borderDark pb-3">
            <h3 class="font-bold text-white text-base flex items-center space-x-2">
              <i class="fa-solid fa-gavel text-substackOrange"></i>
              <span>Xử lý báo cáo #{{ rep.id }}</span>
            </h3>
            <button type="button" (click)="activeReport.set(null)" class="text-gray-400 hover:text-white"><i class="fa-solid fa-xmark"></i></button>
          </div>
          <div class="p-3 bg-darkBg rounded-xl border border-borderDark text-xs space-y-1">
            <div><strong class="text-white">Loại:</strong> <span class="uppercase text-substackOrange">{{ rep.target_type }}</span></div>
            <div><strong class="text-white">Người báo cáo:</strong> {{ rep.reporter_name || 'Ẩn danh' }}</div>
            <div><strong class="text-white">Lý do:</strong> <span class="text-rose-300">"{{ rep.reason || '' }}"</span></div>
          </div>
          <form (ngSubmit)="submitHandle()" class="space-y-4 text-xs">
            <div class="grid grid-cols-2 gap-2">
              <label class="flex items-center space-x-2 p-2.5 bg-darkBg border border-borderDark rounded-xl cursor-pointer">
                <input type="radio" name="act" value="delete_content" [(ngModel)]="handleAction" />
                <span class="text-rose-300 font-medium">Xóa nội dung</span>
              </label>
              <label class="flex items-center space-x-2 p-2.5 bg-darkBg border border-borderDark rounded-xl cursor-pointer">
                <input type="radio" name="act" value="warn" [(ngModel)]="handleAction" />
                <span class="text-amber-300 font-medium">Gửi cảnh cáo</span>
              </label>
              <label class="flex items-center space-x-2 p-2.5 bg-darkBg border border-borderDark rounded-xl cursor-pointer">
                <input type="radio" name="act" value="ban_user" [(ngModel)]="handleAction" />
                <span class="text-red-400 font-medium">Khóa tài khoản (Ban)</span>
              </label>
              <label class="flex items-center space-x-2 p-2.5 bg-darkBg border border-borderDark rounded-xl cursor-pointer">
                <input type="radio" name="act" value="dismiss" [(ngModel)]="handleAction" />
                <span class="text-gray-300 font-medium">Bác bỏ</span>
              </label>
            </div>
            <div>
              <label class="block text-xs font-bold text-gray-300 mb-1" for="handleNote">Ghi chú xử lý (handle_note) *</label>
              <textarea id="handleNote" rows="3" [(ngModel)]="handleNote" name="handleNote" class="w-full bg-darkBg border border-borderDark rounded-xl p-2.5 text-white"></textarea>
            </div>
            <div class="flex justify-end space-x-2 pt-2 border-t border-borderDark">
              <button type="button" (click)="activeReport.set(null)" class="px-4 py-2 bg-cardBg text-gray-300 rounded-xl">Hủy</button>
              <button type="submit" class="px-5 py-2 bg-substackOrange hover:bg-substackOrangeHover text-white font-semibold rounded-xl">Xác nhận xử lý</button>
            </div>
          </form>
        </div>
      </div>
    }
  `,
})
export class AdminReportsComponent implements OnInit {
  readonly layout = inject(LayoutStateService);
  private readonly session = inject(AuthSessionService);
  private readonly http = inject(HttpClient);
  private readonly toast = inject(ToastService);
  private readonly apiOrigin = inject(API_ORIGIN);
  private readonly platformId = inject(PLATFORM_ID);

  readonly loading = signal(true);
  readonly reports = signal<AdminReport[]>([]);
  readonly statusFilter = signal('pending');
  readonly typeFilter = signal('all');
  readonly page = signal(1);
  readonly pageSize = 10;
  readonly activeReport = signal<AdminReport | null>(null);

  handleAction = 'delete_content';
  handleNote = '';

  readonly filtered = computed(() => {
    const t = this.typeFilter();
    return t === 'all' ? this.reports() : this.reports().filter((r) => r.target_type === t);
  });

  readonly paged = computed(() => {
    const start = (this.page() - 1) * this.pageSize;
    return this.filtered().slice(start, start + this.pageSize);
  });

  ngOnInit(): void {
    if (!isPlatformBrowser(this.platformId)) return;
    void this.loadReports();
  }

  async loadReports(): Promise<void> {
    this.loading.set(true);
    try {
      const st = this.statusFilter();
      const qs = st && st !== 'all' ? `?status=${encodeURIComponent(st)}` : '';
      const res = await firstValueFrom(
        this.http.get<any>(`${this.apiOrigin}/reports/admin${qs}`, { headers: this.session.buildHeaders(false) }),
      );
      this.reports.set(Array.isArray(res?.data) ? res.data : []);
    } catch {
      this.reports.set([]);
    } finally {
      this.loading.set(false);
    }
  }

  openHandle(r: AdminReport): void {
    this.activeReport.set(r);
    this.handleAction = r.action === 'delete_target' ? 'delete_content' : r.action || (r.status === 'dismissed' ? 'dismiss' : 'delete_content');
    this.handleNote = r.handle_note || '';
  }

  async submitHandle(): Promise<void> {
    const rep = this.activeReport();
    if (!rep) return;
    const note = this.handleNote.trim();
    if (!note) {
      this.toast.show('Vui lòng nhập ghi chú xử lý.', 'error');
      return;
    }

    const payload =
      this.handleAction === 'dismiss'
        ? { status: 'dismissed', action: null, handle_note: note }
        : { status: 'resolved', action: this.handleAction === 'delete_content' ? 'delete_target' : this.handleAction, handle_note: note };

    try {
      const res = await firstValueFrom(
        this.http.patch<any>(
          `${this.apiOrigin}/reports/admin/${encodeURIComponent(String(rep.id))}/handle`,
          payload,
          { headers: this.session.buildHeaders(true) },
        ),
      );
      if (res?.success === false) throw new Error(res?.message || 'Lỗi xử lý báo cáo.');
      this.activeReport.set(null);
      this.toast.show('Đã cập nhật xử lý báo cáo.', 'success');
      await this.loadReports();
    } catch (err: any) {
      this.toast.show(err?.error?.message || err?.message || 'Không thể xử lý báo cáo.', 'error');
    }
  }
}
