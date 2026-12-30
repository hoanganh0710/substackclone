import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ToastService } from '../../core/services/toast.service';
import { PaginationComponent } from '../../shared/components/pagination.component';

@Component({
  selector: 'app-reports',
  imports: [FormsModule, PaginationComponent],
  template: `
    <div class="max-w-6xl w-full mx-auto space-y-6">
      <div class="border-b border-borderDark pb-4">
        <h1 class="text-2xl font-extrabold text-white tracking-tight flex items-center space-x-2">
          <i class="fa-solid fa-shield-halved text-substackOrange"></i>
          <span>Quản lý & Xử lý báo cáo vi phạm</span>
        </h1>
        <p class="text-xs text-gray-400 mt-1">Kiểm duyệt các khiếu nại về bài viết, ghi chú và bình luận từ độc giả trong cộng đồng.</p>
      </div>

      <!-- Bộ lọc -->
      <div class="flex flex-wrap items-center justify-between gap-3 bg-sidebarBg p-4 rounded-2xl border border-borderDark text-xs">
        <div class="flex items-center space-x-2">
          <span class="text-gray-400 font-semibold">Trạng thái:</span>
          <select
            [ngModel]="statusFilter()"
            (ngModelChange)="onStatusChange($event)"
            class="bg-darkBg border border-borderDark rounded-xl px-3 py-1.5 text-white focus:outline-none focus:border-substackOrange"
          >
            <option value="all">Tất cả trạng thái</option>
            <option value="pending">Đang chờ xử lý (Pending)</option>
            <option value="resolved">Đã xử lý (Resolved)</option>
            <option value="dismissed">Đã bác bỏ (Dismissed)</option>
          </select>
        </div>

        <div class="flex items-center space-x-2">
          <span class="text-gray-400 font-semibold">Đối tượng:</span>
          <select
            [ngModel]="typeFilter()"
            (ngModelChange)="typeFilter.set($event); currentPage.set(1)"
            class="bg-darkBg border border-borderDark rounded-xl px-3 py-1.5 text-white focus:outline-none focus:border-substackOrange"
          >
            <option value="all">Tất cả loại đối tượng</option>
            <option value="post">Bài viết (Post)</option>
            <option value="note">Ghi chú (Note)</option>
            <option value="comment">Bình luận (Comment)</option>
          </select>
        </div>
      </div>

      <!-- Bảng báo cáo -->
      <div class="bg-sidebarBg border border-borderDark rounded-2xl overflow-hidden shadow-sm">
        <div class="overflow-x-auto">
          <table class="w-full text-left text-xs border-collapse">
            <thead>
              <tr class="bg-cardBg/80 border-b border-borderDark text-gray-400 font-bold uppercase tracking-wider text-[11px]">
                <th class="p-3.5">ID</th>
                <th class="p-3.5">Đối tượng & Nội dung vi phạm</th>
                <th class="p-3.5">Người báo cáo & Lý do</th>
                <th class="p-3.5">Trạng thái</th>
                <th class="p-3.5">Kết quả xử lý</th>
                <th class="p-3.5 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-borderDark">
              @if (loading()) {
                <tr><td colspan="6" class="p-5"><div class="h-6 bg-borderDark/40 rounded animate-pulse"></div></td></tr>
              } @else if (errorMsg()) {
                <tr>
                  <td colspan="6" class="p-8 text-center space-y-2">
                    <p class="text-rose-400 font-semibold">{{ errorMsg() }}</p>
                    <button type="button" (click)="loadReports()" class="px-3.5 py-1.5 rounded-lg bg-substackOrange text-white text-xs font-semibold">Thử lại</button>
                  </td>
                </tr>
              } @else {
                @for (r of pagedReports(); track r.id) {
                  @let targetUrl = getTargetUrl(r);
                  <tr class="hover:bg-cardBg/40 transition">
                    <td class="p-3.5 font-mono text-gray-500">#{{ r.id }}</td>

                    <td class="p-3.5 max-w-xs">
                      <span class="px-2 py-0.5 rounded bg-darkBg border border-borderDark text-[10px] uppercase font-bold text-substackOrange inline-block mb-1">
                        {{ getTypeLabel(r.target_type) }}
                      </span>

                      @if (r.target_type === 'comment') {
                        <div class="space-y-1">
                          <p class="text-gray-200 italic line-clamp-2">"{{ r.target_content || ('Comment #' + (r.target_id ?? '?')) }}"</p>
                          <div class="text-[11px] text-gray-400">
                            @if (r.target_author_name) {
                              <span>Bởi {{ r.target_author_name }} • </span>
                            }
                            @if (targetUrl) {
                              <a [href]="targetUrl" target="_blank" rel="noopener noreferrer" class="text-substackOrange hover:underline inline-flex items-center gap-1">
                                <span>{{ r.target_post_title || 'Xem bài viết' }}</span>
                                <i class="fa-solid fa-arrow-up-right-from-square text-[9px]"></i>
                              </a>
                            }
                          </div>
                        </div>
                      } @else if (r.target_type === 'note') {
                        <span class="text-gray-300 italic line-clamp-2">{{ r.target_content || ('Note #' + (r.target_id ?? '?')) }}</span>
                      } @else {
                        @if (targetUrl) {
                          <a [href]="targetUrl" target="_blank" rel="noopener noreferrer" class="text-white font-bold hover:text-substackOrange hover:underline inline-flex items-center gap-1.5 line-clamp-1">
                            <span>{{ r.target_content || ('Post #' + (r.target_id ?? '?')) }}</span>
                            <i class="fa-solid fa-arrow-up-right-from-square text-[10px] text-gray-400"></i>
                          </a>
                        } @else {
                          <span class="text-gray-300">{{ r.target_content || ('Post #' + (r.target_id ?? '?')) }}</span>
                        }
                      }
                    </td>

                    <td class="p-3.5 max-w-xs">
                      <div class="font-bold text-white">{{ r.reporter_name || 'Ẩn danh' }}</div>
                      <div class="text-gray-400 line-clamp-2 mt-0.5">Lý do: "{{ r.reason || '' }}"</div>
                    </td>

                    <td class="p-3.5 whitespace-nowrap">
                      @switch (r.status) {
                        @case ('pending') {
                          <span class="px-2 py-0.5 bg-amber-950/60 border border-amber-500/40 text-amber-400 font-bold rounded">Đang chờ xử lý</span>
                        }
                        @case ('reviewed') {
                          <span class="px-2 py-0.5 bg-sky-950/60 border border-sky-500/40 text-sky-300 font-bold rounded">Đã xem xét</span>
                        }
                        @case ('resolved') {
                          <span class="px-2 py-0.5 bg-emerald-950/60 border border-emerald-500/40 text-emerald-400 font-bold rounded">Đã xử lý</span>
                        }
                        @case ('dismissed') {
                          <span class="px-2 py-0.5 bg-gray-800 border border-borderDark text-gray-400 font-bold rounded">Đã bác bỏ</span>
                        }
                      }
                    </td>

                    <td class="p-3.5 max-w-xs text-[11px]">
                      @if (r.status !== 'pending') {
                        <div>
                          @switch (r.action) {
                            @case ('delete_target') { <span class="text-rose-400 font-semibold"><i class="fa-solid fa-trash-can mr-1"></i>Xóa nội dung</span> }
                            @case ('delete_content') { <span class="text-rose-400 font-semibold"><i class="fa-solid fa-trash-can mr-1"></i>Xóa nội dung</span> }
                            @case ('warn') { <span class="text-amber-400 font-semibold"><i class="fa-solid fa-triangle-exclamation mr-1"></i>Gửi cảnh cáo</span> }
                            @case ('ban_user') { <span class="text-red-500 font-bold"><i class="fa-solid fa-ban mr-1"></i>Khóa tài khoản</span> }
                            @default { <span class="text-gray-400">Không vi phạm</span> }
                          }
                        </div>
                        <div class="text-gray-400 italic line-clamp-1 mt-0.5">Ghi chú: {{ r.handle_note || 'N/A' }}</div>
                        <div class="text-gray-500 text-[10px] mt-0.5">Bởi Admin • {{ formatDate(r.handled_at) }}</div>
                      } @else {
                        <span class="text-gray-500 italic">Chưa xử lý</span>
                      }
                    </td>

                    <td class="p-3.5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        (click)="openHandleModal(r)"
                        class="px-3 py-1.5 rounded-xl text-xs transition"
                        [class]="r.status === 'pending'
                          ? 'bg-substackOrange hover:bg-substackOrangeHover text-white font-semibold shadow'
                          : 'bg-cardBg hover:bg-borderDark text-gray-300 border border-borderDark'"
                      >
                        {{ r.status === 'pending' ? 'Xử lý ngay' : 'Xem lại' }}
                      </button>
                    </td>
                  </tr>
                } @empty {
                  <tr><td colspan="6" class="p-8 text-center text-gray-500">Không có báo cáo nào phù hợp.</td></tr>
                }
              }
            </tbody>
          </table>
        </div>
      </div>

      <app-pagination
        [totalItems]="filteredReports().length"
        [(currentPage)]="currentPage"
        [(pageSize)]="pageSize"
      />
    </div>

    <!-- Modal xử lý báo cáo -->
    @if (handlingReport()) {
      @let r = handlingReport()!;
      @let targetUrl = getTargetUrl(r);
      <div class="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
        <div class="bg-sidebarBg border border-borderDark rounded-2xl w-full max-w-lg p-6 shadow-2xl space-y-4">
          <div class="flex items-center justify-between border-b border-borderDark pb-3">
            <h3 class="font-bold text-white text-base flex items-center space-x-2">
              <i class="fa-solid fa-gavel text-substackOrange"></i><span>Xử lý báo cáo vi phạm</span>
            </h3>
            <button type="button" (click)="handlingReport.set(null)" class="text-gray-400 hover:text-white"><i class="fa-solid fa-xmark"></i></button>
          </div>

          <div class="p-3 bg-darkBg rounded-xl border border-borderDark text-xs space-y-1.5">
            <div><strong class="text-white">Loại đối tượng: </strong><span class="uppercase text-substackOrange font-bold">{{ getTypeLabel(r.target_type) }}</span></div>
            <div><strong class="text-white">Người báo cáo: </strong>{{ r.reporter_name || 'Ẩn danh' }}</div>
            <div><strong class="text-white">Lý do: </strong><span class="text-rose-300">"{{ r.reason || '' }}"</span></div>
            @if (r.target_type === 'comment') {
              <div class="pt-1">
                <strong class="text-white">Nội dung bình luận:</strong>
                <div class="p-2.5 mt-1 rounded-lg bg-sidebarBg border border-borderDark text-gray-200 whitespace-pre-wrap break-words">{{ r.target_content || 'Không tìm thấy nội dung bình luận.' }}</div>
                @if (r.target_author_name) {
                  <div class="text-[11px] text-gray-400 mt-1">Tác giả bình luận: <strong class="text-gray-200">{{ r.target_author_name }}</strong></div>
                }
              </div>
            }
            <div class="pt-1">
              <strong class="text-white">Liên kết đối tượng: </strong>
              @if (targetUrl) {
                <a [href]="targetUrl" target="_blank" rel="noopener noreferrer" class="text-substackOrange hover:underline inline-flex items-center gap-1 font-medium">
                  <span>{{ r.target_type === 'comment' ? 'Mở bài viết chứa bình luận' : 'Mở bài viết ở tab mới' }}</span>
                  <i class="fa-solid fa-arrow-up-right-from-square text-[10px]"></i>
                </a>
              } @else {
                <span class="text-gray-500">Không có liên kết trực tiếp</span>
              }
            </div>
          </div>

          <form (ngSubmit)="submitHandle()" class="space-y-4">
            <div class="space-y-2 text-xs">
              <label class="block font-bold text-gray-300">Biện pháp xử lý *</label>
              <div class="grid grid-cols-2 gap-2">
                <label class="flex items-center space-x-2 p-2.5 bg-darkBg border border-borderDark rounded-xl cursor-pointer hover:border-gray-500">
                  <input type="radio" name="reportAction" value="delete_content" [(ngModel)]="formAction" />
                  <span class="text-rose-300 font-medium">Xóa nội dung</span>
                </label>
                <label class="flex items-center space-x-2 p-2.5 bg-darkBg border border-borderDark rounded-xl cursor-pointer hover:border-gray-500">
                  <input type="radio" name="reportAction" value="warn" [(ngModel)]="formAction" />
                  <span class="text-amber-300 font-medium">Gửi cảnh cáo</span>
                </label>
                <label class="flex items-center space-x-2 p-2.5 bg-darkBg border border-borderDark rounded-xl cursor-pointer hover:border-gray-500">
                  <input type="radio" name="reportAction" value="ban_user" [(ngModel)]="formAction" />
                  <span class="text-red-400 font-medium">Khóa tài khoản (Ban)</span>
                </label>
                <label class="flex items-center space-x-2 p-2.5 bg-darkBg border border-borderDark rounded-xl cursor-pointer hover:border-gray-500">
                  <input type="radio" name="reportAction" value="dismiss" [(ngModel)]="formAction" />
                  <span class="text-gray-300 font-medium">Bác bỏ (Hợp lệ)</span>
                </label>
              </div>
            </div>

            <div>
              <label class="block text-xs font-bold text-gray-300 mb-1">Ghi chú xử lý kiểm duyệt (handle_note) *</label>
              <textarea
                [(ngModel)]="formNote"
                name="formNote"
                rows="3"
                maxlength="500"
                placeholder="Nhập căn cứ xử lý hoặc lý do bác bỏ khiếu nại..."
                class="w-full bg-darkBg border border-borderDark rounded-xl p-2.5 text-xs text-white focus:outline-none focus:border-substackOrange"
              ></textarea>
              @if (noteError()) {
                <p class="text-[11px] text-rose-400 mt-1">{{ noteError() }}</p>
              }
            </div>

            <div class="flex justify-end space-x-2 pt-2 border-t border-borderDark">
              <button type="button" (click)="handlingReport.set(null)" class="px-4 py-2 bg-cardBg text-gray-300 text-xs rounded-xl hover:bg-borderDark">Hủy</button>
              <button type="submit" [disabled]="submitting()" class="px-5 py-2 bg-substackOrange hover:bg-substackOrangeHover disabled:opacity-50 text-white text-xs font-semibold rounded-xl shadow">Xác nhận xử lý</button>
            </div>
          </form>
        </div>
      </div>
    }
  `,
})
export class ReportsComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly toast = inject(ToastService);
  private readonly apiOrigin = environment.apiOrigin.replace(/\/+$/, '');

  // Ưu tiên /api/reports/admin trước, fallback /reports/admin nếu 404
  private activeBase = `${this.apiOrigin}/api/reports`;

  reports = signal<any[]>([]);
  loading = signal(true);
  errorMsg = signal('');

  statusFilter = signal<'all' | 'pending' | 'resolved' | 'dismissed'>('pending');
  typeFilter = signal<'all' | 'post' | 'note' | 'comment'>('all');
  currentPage = signal(1);
  pageSize = signal(10);

  handlingReport = signal<any>(null);
  formAction = 'delete_content';
  formNote = '';
  noteError = signal('');
  submitting = signal(false);

  filteredReports = computed(() => {
    const type = this.typeFilter();
    if (type === 'all') return this.reports();
    return this.reports().filter((r: any) => r.target_type === type);
  });

  pagedReports = computed(() => {
    const start = (this.currentPage() - 1) * this.pageSize();
    return this.filteredReports().slice(start, start + this.pageSize());
  });

  ngOnInit(): void {
    this.loadReports();
  }

  onStatusChange(status: 'all' | 'pending' | 'resolved' | 'dismissed'): void {
    this.statusFilter.set(status);
    this.currentPage.set(1);
    this.loadReports();
  }

  async loadReports(): Promise<void> {
    this.loading.set(true);
    this.errorMsg.set('');
    const status = this.statusFilter();

    let params = new HttpParams().set('_t', String(Date.now()));
    if (status !== 'all') {
      params = params.set('status', status);
    }

    for (const base of [`${this.apiOrigin}/api/reports`, `${this.apiOrigin}/reports`]) {
      try {
        const json = await firstValueFrom(this.http.get<any>(`${base}/admin`, { params }));
        if (json?.success === false || !Array.isArray(json?.data)) {
          throw new Error(json?.message || 'Dữ liệu báo cáo không hợp lệ.');
        }
        this.activeBase = base;
        this.reports.set(json.data.map((r: any) => this.normalizeReport(r)));
        this.loading.set(false);
        return;
      } catch (err: any) {
        if (err?.status === 404) continue;
        this.errorMsg.set(err?.error?.message || err?.message || 'Không tải được danh sách báo cáo.');
        this.reports.set([]);
        this.loading.set(false);
        return;
      }
    }

    this.errorMsg.set('Không tìm thấy endpoint quản lý báo cáo trên máy chủ.');
    this.reports.set([]);
    this.loading.set(false);
  }

  private normalizeReport(r: any): any {
    const targetId = r.target_id ?? r.post_id ?? r.comment_id ?? r.note_id ?? null;
    return {
      ...r,
      target_id: targetId,
      post_id: r.post_id ?? (r.target_type === 'post' ? targetId : null),
      comment_id: r.comment_id ?? (r.target_type === 'comment' ? targetId : null),
      note_id: r.note_id ?? (r.target_type === 'note' ? targetId : null),
      target_post_id: r.target_post_id ?? (r.target_type === 'post' ? targetId : null),
    };
  }

  getTargetUrl(report: any): string | null {
    const slug = report.target_slug;
    const postId = report.target_post_id ?? report.post_id ?? (report.target_type === 'post' ? report.target_id : null);
    if (report.target_type === 'post') {
      if (slug) return `/post/${encodeURIComponent(String(slug))}`;
      if (postId != null) return `/post/${encodeURIComponent(String(postId))}`;
      return null;
    }
    if (report.target_type === 'comment') {
      const commentId = report.comment_id ?? report.target_id;
      const hash = commentId != null ? `#comment-${encodeURIComponent(String(commentId))}` : '';
      if (slug) return `/post/${encodeURIComponent(String(slug))}${hash}`;
      if (postId != null) return `/post/${encodeURIComponent(String(postId))}${hash}`;
      return null;
    }
    return null;
  }

  getTypeLabel(type: string): string {
    switch (type) {
      case 'post': return 'Bài viết';
      case 'note': return 'Ghi chú';
      case 'comment': return 'Bình luận';
      default: return type || 'Khác';
    }
  }

  openHandleModal(report: any): void {
    this.noteError.set('');
    this.formNote = report.handle_note || '';
    const mapped = report.action === 'delete_target' ? 'delete_content' : report.action;
    this.formAction = mapped || (report.status === 'dismissed' ? 'dismiss' : 'delete_content');
    this.handlingReport.set(report);
  }

  async submitHandle(): Promise<void> {
    const target = this.handlingReport();
    const note = this.formNote.trim();
    if (!target) return;
    if (!note) {
      this.noteError.set('Vui lòng nhập ghi chú xử lý kiểm duyệt.');
      return;
    }

    const payload =
      this.formAction === 'dismiss'
        ? { status: 'dismissed', action: null, handle_note: note }
        : {
            status: 'resolved',
            action: this.formAction === 'delete_content' ? 'delete_target' : this.formAction,
            handle_note: note,
          };

    this.submitting.set(true);
    try {
      await firstValueFrom(
        this.http.patch<any>(`${this.activeBase}/admin/${encodeURIComponent(String(target.id))}/handle`, payload)
      );
      this.handlingReport.set(null);
      this.toast.show('Đã cập nhật kết quả xử lý báo cáo.', 'success');
      await this.loadReports();
    } catch (err: any) {
      this.toast.show(err?.error?.message || 'Không cập nhật được báo cáo.', 'error');
    } finally {
      this.submitting.set(false);
    }
  }

  formatDate(dateStr: string): string {
    if (!dateStr) return '';
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
  }
}