import { CommonModule, isPlatformBrowser } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, OnInit, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { firstValueFrom } from 'rxjs';
import { API_ORIGIN } from '../../core/api-origin.token';
import { AuthSessionService } from '../../core/auth-session.service';
import { LayoutStateService } from '../../core/layout-state.service';
import { ToastService } from '../../core/toast.service';

interface ReviewPost {
  id: number | string;
  title?: string;
  slug?: string;
  content?: string;
  content_html?: string;
  thumbnail_url?: string;
  cover_image?: string;
  created_at?: string;
  original_language?: string;
  languages?: { name?: string };
  author?: { display_name?: string; handle?: string; avatar_url?: string };
}

@Component({
  selector: 'app-admin-post-review',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <main class="flex-1 px-4 sm:px-8 py-6 max-w-6xl w-full space-y-6">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-borderDark pb-4">
        <div>
          <h1 class="text-2xl font-extrabold text-white tracking-tight flex items-center space-x-2">
            <i class="fa-solid fa-list-check text-rose-500"></i>
            <span>Hàng đợi kiểm duyệt bài viết</span>
          </h1>
          <p class="text-xs text-gray-400 mt-1">Đánh giá cấu trúc nội dung, hình ảnh và định dạng HTML trước khi phê duyệt xuất bản.</p>
        </div>
        <span class="bg-amber-500/20 border border-amber-500/40 text-amber-400 text-xs font-bold px-3 py-1.5 rounded-xl">
          Đang chờ duyệt: {{ queue().length }} bài
        </span>
      </div>

      @if (loading()) {
        <div class="space-y-6">
          @for (i of [1, 2]; track i) {
            <div class="bg-sidebarBg border border-borderDark rounded-2xl p-6 space-y-4 animate-pulse">
              <div class="w-1/3 h-5 bg-borderDark rounded"></div>
              <div class="w-full h-44 bg-borderDark rounded-xl"></div>
            </div>
          }
        </div>
      } @else if (queue().length === 0) {
        <div class="bg-sidebarBg border border-borderDark rounded-2xl p-12 text-center space-y-3">
          <div class="w-14 h-14 bg-emerald-950/60 text-emerald-400 border border-emerald-500/30 rounded-full flex items-center justify-center mx-auto text-2xl">
            <i class="fa-solid fa-circle-check"></i>
          </div>
          <h3 class="text-base font-bold text-white">Không còn bài viết chờ duyệt</h3>
          <p class="text-xs text-gray-400 max-w-sm mx-auto">Tất cả bài viết gửi lên đã được kiểm duyệt.</p>
        </div>
      } @else {
        <div class="space-y-6">
          @for (post of pagedQueue(); track post.id) {
            @let coverUrl = post.thumbnail_url || post.cover_image || '';
            <article class="bg-sidebarBg border border-borderDark rounded-2xl p-5 sm:p-6 shadow-sm space-y-5">
              <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-borderDark pb-4">
                <div class="flex items-center space-x-3">
                  <span class="w-10 h-10 rounded-full bg-cardBg border border-borderDark text-white font-bold text-xs flex items-center justify-center">
                    {{ layout.getInitials(post.author?.display_name || 'A') }}
                  </span>
                  <div>
                    <div class="flex items-center space-x-2">
                      <span class="font-bold text-sm text-white">{{ post.author?.display_name || 'Tác giả' }}</span>
                      <span class="text-xs text-gray-400">&#64;{{ post.author?.handle || 'author' }}</span>
                    </div>
                    <div class="text-[11px] text-gray-500 flex items-center space-x-2 mt-0.5">
                      <span>{{ layout.formatDate(post.created_at) }}</span>
                      <span>•</span>
                      <span class="text-substackOrange font-medium">{{ post.languages?.name || (post.original_language === 'en' ? 'English' : 'Tiếng Việt') }}</span>
                    </div>
                  </div>
                </div>
                <div class="flex items-center space-x-2">
                  <button type="button" (click)="previewPost.set(post)" class="px-3.5 py-2 bg-cardBg hover:bg-borderDark text-gray-200 border border-borderDark rounded-xl text-xs font-semibold transition flex items-center space-x-1.5">
                    <i class="fa-regular fa-window-maximize"></i>
                    <span>Xem trước</span>
                  </button>
                  <button type="button" (click)="openReject(post.id)" class="px-3.5 py-2 bg-cardBg hover:bg-rose-950/60 text-gray-300 hover:text-rose-400 border border-borderDark rounded-xl text-xs font-semibold transition flex items-center space-x-1.5">
                    <i class="fa-solid fa-xmark"></i>
                    <span>Từ chối</span>
                  </button>
                  <button type="button" (click)="approvePost(post.id)" class="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold shadow transition flex items-center space-x-1.5">
                    <i class="fa-solid fa-check"></i>
                    <span>Phê duyệt</span>
                  </button>
                </div>
              </div>

              <div class="space-y-4 bg-darkBg/60 p-4 sm:p-6 rounded-2xl border border-borderDark">
                <h2 class="text-xl sm:text-2xl font-extrabold text-white leading-snug">{{ post.title || post.slug }}</h2>
                @if (coverUrl) {
                  <div class="rounded-xl overflow-hidden aspect-video max-h-80 border border-borderDark shadow-inner">
                    <img [src]="coverUrl" [alt]="post.title || ''" class="w-full h-full object-cover" />
                  </div>
                }
                <div class="prose prose-invert max-w-none text-xs sm:text-sm text-gray-200 leading-relaxed space-y-3" [innerHTML]="sanitizeHtml(post.content || post.content_html || '')"></div>
              </div>
            </article>
          }
        </div>

        @if (totalPages() > 1) {
          <div class="pt-6 border-t border-borderDark flex items-center justify-between text-xs text-gray-400">
            <button type="button" [disabled]="page() <= 1" (click)="page.set(page() - 1)" class="px-3.5 py-2 rounded-xl bg-cardBg border border-borderDark text-white disabled:opacity-40">Trang trước</button>
            <span class="font-medium tabular-nums">Trang {{ page() }} / {{ totalPages() }}</span>
            <button type="button" [disabled]="page() >= totalPages()" (click)="page.set(page() + 1)" class="px-3.5 py-2 rounded-xl bg-cardBg border border-borderDark text-white disabled:opacity-40">Trang sau</button>
          </div>
        }
      }
    </main>

    <!-- Full Preview Modal -->
    @if (previewPost(); as p) {
      <div class="fixed inset-0 bg-black/85 z-50 flex items-center justify-center p-3 sm:p-6 backdrop-blur-md">
        <div class="bg-sidebarBg border border-borderDark rounded-3xl w-full max-w-4xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
          <div class="flex items-center justify-between p-4 sm:p-5 border-b border-borderDark">
            <div class="flex items-center space-x-2 text-substackOrange text-sm font-bold">
              <i class="fa-regular fa-eye"></i>
              <span>Xem trước giao diện người đọc</span>
            </div>
            <button type="button" (click)="previewPost.set(null)" class="text-gray-400 hover:text-white p-1 text-lg"><i class="fa-solid fa-xmark"></i></button>
          </div>
          <div class="p-6 sm:p-8 overflow-y-auto space-y-6">
            <h1 class="text-2xl sm:text-3xl font-extrabold text-white leading-tight">{{ p.title || p.slug }}</h1>
            <div class="prose prose-invert max-w-none text-sm text-gray-200 leading-relaxed" [innerHTML]="sanitizeHtml(p.content || p.content_html || '')"></div>
          </div>
          <div class="p-4 border-t border-borderDark flex items-center justify-end space-x-3 bg-darkBg/50">
            <button type="button" (click)="previewPost.set(null)" class="px-4 py-2 bg-cardBg text-gray-300 text-xs font-semibold rounded-xl border border-borderDark">Đóng</button>
            <button type="button" (click)="approvePost(p.id); previewPost.set(null)" class="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-xl shadow">Phê duyệt ngay</button>
          </div>
        </div>
      </div>
    }

    <!-- Reject Modal -->
    @if (rejectingPostId() !== null) {
      <div class="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
        <div class="bg-sidebarBg border border-borderDark rounded-2xl w-full max-w-md p-6 relative shadow-2xl space-y-4">
          <div class="flex items-center justify-between border-b border-borderDark pb-3">
            <div class="flex items-center space-x-2 text-rose-400">
              <i class="fa-solid fa-ban"></i>
              <h3 class="font-bold text-white text-base">Từ chối phê duyệt bài viết</h3>
            </div>
            <button type="button" (click)="rejectingPostId.set(null)" class="text-gray-400 hover:text-white"><i class="fa-solid fa-xmark"></i></button>
          </div>
          <div>
            <label class="block text-xs font-bold text-gray-300 mb-1.5" for="rejectReason">Lý do từ chối (bắt buộc) *</label>
            <textarea id="rejectReason" rows="4" [(ngModel)]="rejectReason" placeholder="Nhập lý do từ chối..." class="w-full bg-darkBg border border-borderDark rounded-xl p-3 text-xs text-white focus:outline-none focus:border-rose-500"></textarea>
            @if (rejectError()) {
              <p class="text-[11px] text-rose-400 mt-1 font-semibold">Vui lòng nhập lý do từ chối để hỗ trợ tác giả.</p>
            }
          </div>
          <div class="flex justify-end space-x-2 pt-2 border-t border-borderDark">
            <button type="button" (click)="rejectingPostId.set(null)" class="px-4 py-2 bg-cardBg text-gray-300 text-xs rounded-xl hover:bg-borderDark">Hủy</button>
            <button type="button" (click)="confirmReject()" class="px-5 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold rounded-xl shadow">Xác nhận từ chối</button>
          </div>
        </div>
      </div>
    }
  `,
})
export class AdminPostReviewComponent implements OnInit {
  readonly layout = inject(LayoutStateService);
  private readonly session = inject(AuthSessionService);
  private readonly http = inject(HttpClient);
  private readonly toast = inject(ToastService);
  private readonly sanitizer = inject(DomSanitizer);
  private readonly apiOrigin = inject(API_ORIGIN);
  private readonly platformId = inject(PLATFORM_ID);

  readonly loading = signal(true);
  readonly queue = signal<ReviewPost[]>([]);
  readonly page = signal(1);
  readonly pageSize = 3;
  readonly previewPost = signal<ReviewPost | null>(null);
  readonly rejectingPostId = signal<number | string | null>(null);
  readonly rejectError = signal(false);
  rejectReason = '';

  readonly totalPages = computed(() => Math.max(1, Math.ceil(this.queue().length / this.pageSize)));
  readonly pagedQueue = computed(() => {
    const start = (this.page() - 1) * this.pageSize;
    return this.queue().slice(start, start + this.pageSize);
  });

  ngOnInit(): void {
    if (!isPlatformBrowser(this.platformId)) return;
    void this.loadQueue();
  }

  sanitizeHtml(html: string): SafeHtml {
    return this.sanitizer.bypassSecurityTrustHtml(String(html || ''));
  }

  async loadQueue(): Promise<void> {
    this.loading.set(true);
    try {
      const res = await firstValueFrom(
        this.http.get<any>(`${this.apiOrigin}/api/posts/admin/review?status=pending`, {
          headers: this.session.buildHeaders(false),
        }),
      );
      this.queue.set(Array.isArray(res?.data) ? res.data : []);
    } catch {
      this.queue.set([]);
    } finally {
      this.loading.set(false);
    }
  }

  async approvePost(postId: number | string): Promise<void> {
    try {
      const res = await firstValueFrom(
        this.http.patch<any>(
          `${this.apiOrigin}/api/posts/${encodeURIComponent(String(postId))}/approve`,
          {},
          { headers: this.session.buildHeaders(true) },
        ),
      );
      if (res?.success === false) throw new Error(res?.message || 'Lỗi phê duyệt.');
      this.queue.update((list) => list.filter((p) => String(p.id) !== String(postId)));
      this.toast.show(res?.message || 'Đã phê duyệt bài viết.', 'success');
    } catch (err: any) {
      this.toast.show(err?.error?.message || err?.message || 'Không thể phê duyệt bài viết.', 'error');
    }
  }

  openReject(postId: number | string): void {
    this.rejectingPostId.set(postId);
    this.rejectReason = '';
    this.rejectError.set(false);
  }

  async confirmReject(): Promise<void> {
    const reason = this.rejectReason.trim();
    if (!reason) {
      this.rejectError.set(true);
      return;
    }
    const postId = this.rejectingPostId();
    if (postId == null) return;

    try {
      const res = await firstValueFrom(
        this.http.patch<any>(
          `${this.apiOrigin}/api/posts/${encodeURIComponent(String(postId))}/reject`,
          { reject_reason: reason, rejection_reason: reason },
          { headers: this.session.buildHeaders(true) },
        ),
      );
      if (res?.success === false) throw new Error(res?.message || 'Lỗi từ chối.');
      this.queue.update((list) => list.filter((p) => String(p.id) !== String(postId)));
      this.rejectingPostId.set(null);
      this.toast.show(res?.message || 'Đã từ chối bài viết.', 'info');
    } catch (err: any) {
      this.toast.show(err?.error?.message || err?.message || 'Không thể từ chối bài viết.', 'error');
    }
  }
}
