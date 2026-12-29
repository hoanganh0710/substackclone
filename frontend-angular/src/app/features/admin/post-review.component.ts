import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { SafeHtml } from '@angular/platform-browser';
import { firstValueFrom } from 'rxjs';
import { PostsService } from '../../core/services/posts.service';
import { SanitizeService } from '../../core/services/sanitize.service';
import { ToastService } from '../../core/services/toast.service';
import { AvatarComponent } from '../../shared/components/avatar.component';

@Component({
  selector: 'app-post-review',
  imports: [FormsModule, AvatarComponent],
  template: `
    <div class="max-w-6xl w-full mx-auto space-y-6">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-borderDark pb-4">
        <div>
          <h1 class="text-2xl font-extrabold text-white tracking-tight flex items-center space-x-2">
            <i class="fa-solid fa-list-check text-rose-500"></i>
            <span>Hàng đợi kiểm duyệt bài viết</span>
          </h1>
          <p class="text-xs text-gray-400 mt-1">
            Đánh giá cấu trúc nội dung, hình ảnh và định dạng HTML trước khi phê duyệt xuất bản ra cộng đồng.
          </p>
        </div>

        <span class="bg-amber-500/20 border border-amber-500/40 text-amber-400 text-xs font-bold px-3 py-1.5 rounded-xl w-max tabular-nums">
          Đang chờ duyệt: {{ queue().length }} bài
        </span>
      </div>

      @if (loading()) {
        <div class="space-y-4">
          @for (n of [1, 2]; track n) {
            <div class="bg-sidebarBg border border-borderDark rounded-2xl p-6 space-y-4 animate-pulse">
              <div class="w-1/3 h-5 bg-borderDark rounded"></div>
              <div class="w-full h-44 bg-borderDark rounded-xl"></div>
              <div class="w-full h-16 bg-borderDark rounded"></div>
            </div>
          }
        </div>
      } @else if (errorMsg()) {
        <div class="bg-sidebarBg border border-rose-900/40 rounded-2xl p-8 text-center space-y-3">
          <i class="fa-solid fa-triangle-exclamation text-rose-500 text-3xl"></i>
          <h3 class="text-sm font-bold text-white">Không tải được hàng đợi kiểm duyệt</h3>
          <p class="text-xs text-gray-400">{{ errorMsg() }}</p>
          <button type="button" (click)="loadQueue()" class="bg-substackOrange text-white text-xs px-4 py-2 rounded-lg">Thử lại</button>
        </div>
      } @else if (queue().length === 0) {
        <div class="bg-sidebarBg border border-borderDark rounded-2xl p-12 text-center space-y-3">
          <div class="w-14 h-14 bg-emerald-950/60 text-emerald-400 border border-emerald-500/30 rounded-full flex items-center justify-center mx-auto text-2xl">
            <i class="fa-solid fa-circle-check"></i>
          </div>
          <h3 class="text-base font-bold text-white">Hàng đợi trống</h3>
          <p class="text-xs text-gray-400 max-w-sm mx-auto">Tất cả bài viết chờ duyệt đã được xử lý xong.</p>
        </div>
      } @else {
        <div class="space-y-6">
          @for (post of pagedQueue(); track post.id) {
            @let cover = getCover(post);
            @let authorName = post.author?.display_name || ('Tác giả #' + (post.author_id || ''));
            @let authorHandle = post.author?.handle || 'author';

            <article class="bg-sidebarBg border border-borderDark rounded-2xl p-5 sm:p-6 shadow-sm space-y-5">
              <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-borderDark pb-4">
                <div class="flex items-center space-x-3">
                  <app-avatar [src]="post.author?.avatar_url" [name]="authorName" [handle]="authorHandle" sizeClass="w-10 h-10" />
                  <div>
                    <div class="flex items-center space-x-2">
                      <span class="font-bold text-sm text-white">{{ authorName }}</span>
                      <span class="text-xs text-gray-400">&#64;{{ authorHandle }}</span>
                    </div>
                    <div class="text-[11px] text-gray-500 flex items-center space-x-2 mt-0.5 flex-wrap">
                      <span>Gửi lúc: {{ formatDate(post.created_at) }}</span>
                      <span>•</span>
                      <span class="text-substackOrange font-medium">Ngôn ngữ: {{ getLangName(post) }}</span>
                    </div>
                  </div>
                </div>

                <div class="flex items-center space-x-2 flex-wrap gap-y-2">
                  <button type="button" (click)="previewPost.set(post)" class="px-3.5 py-2 bg-cardBg hover:bg-borderDark text-gray-200 border border-borderDark rounded-xl text-xs font-semibold transition flex items-center space-x-1.5">
                    <i class="fa-regular fa-window-maximize"></i><span>Xem toàn màn hình</span>
                  </button>
                  <button type="button" [disabled]="busyId() === post.id" (click)="openReject(post)" class="px-3.5 py-2 bg-cardBg hover:bg-rose-950/60 text-gray-300 hover:text-rose-400 border border-borderDark disabled:opacity-50 rounded-xl text-xs font-semibold transition flex items-center space-x-1.5">
                    <i class="fa-solid fa-xmark"></i><span>Từ chối</span>
                  </button>
                  <button type="button" [disabled]="busyId() === post.id" (click)="approve(post)" class="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-xl text-xs font-semibold shadow transition flex items-center space-x-1.5">
                    <i class="fa-solid fa-check"></i><span>Phê duyệt</span>
                  </button>
                </div>
              </div>

              <div class="space-y-4 bg-darkBg/60 p-4 sm:p-6 rounded-2xl border border-borderDark">
                <h2 class="text-xl sm:text-2xl font-extrabold text-white leading-snug">{{ post.title || post.slug }}</h2>
                @if (cover) {
                  <div class="rounded-xl overflow-hidden aspect-video max-h-80 border border-borderDark shadow-inner">
                    <img [src]="cover" [alt]="post.title || ''" class="w-full h-full object-cover" />
                  </div>
                }
                <div class="article-body text-xs sm:text-sm" [innerHTML]="toSafeHtml(post.content ?? post.content_html)"></div>
              </div>
            </article>
          }
        </div>

        @if (totalPages() > 1) {
          <div class="pt-6 border-t border-borderDark flex items-center justify-between text-xs text-gray-400">
            <button type="button" [disabled]="currentPage() <= 1" (click)="changePage(-1)" class="px-3.5 py-2 rounded-xl bg-cardBg border border-borderDark hover:bg-borderDark text-white transition disabled:opacity-40 disabled:cursor-not-allowed flex items-center space-x-1.5">
              <i class="fa-solid fa-arrow-left"></i><span>Trang trước</span>
            </button>
            <span class="font-medium tabular-nums">Trang {{ currentPage() }} / {{ totalPages() }}</span>
            <button type="button" [disabled]="currentPage() >= totalPages()" (click)="changePage(1)" class="px-3.5 py-2 rounded-xl bg-cardBg border border-borderDark hover:bg-borderDark text-white transition disabled:opacity-40 disabled:cursor-not-allowed flex items-center space-x-1.5">
              <span>Trang sau</span><i class="fa-solid fa-arrow-right"></i>
            </button>
          </div>
        }
      }
    </div>

    <!-- Modal xem trước toàn màn hình -->
    @if (previewPost()) {
      @let post = previewPost()!;
      <div class="fixed inset-0 bg-black/85 z-50 flex items-center justify-center p-3 sm:p-6 backdrop-blur-md">
        <div class="bg-sidebarBg border border-borderDark rounded-3xl w-full max-w-4xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
          <div class="flex items-center justify-between p-4 sm:p-5 border-b border-borderDark">
            <div class="flex items-center space-x-2 text-substackOrange text-sm font-bold">
              <i class="fa-regular fa-eye"></i><span>Xem trước giao diện người đọc</span>
            </div>
            <button type="button" (click)="previewPost.set(null)" class="text-gray-400 hover:text-white p-1 text-lg">
              <i class="fa-solid fa-xmark"></i>
            </button>
          </div>

          <div class="p-6 sm:p-8 overflow-y-auto space-y-6">
            <h1 class="text-2xl sm:text-3xl font-extrabold text-white leading-tight">{{ post.title || post.slug }}</h1>
            <div class="flex items-center space-x-3 text-xs text-gray-400 border-b border-borderDark pb-4 flex-wrap gap-y-1">
              <span>Tác giả: <strong class="text-white">{{ post.author?.display_name || 'Tác giả' }}</strong> (&#64;{{ post.author?.handle || 'author' }})</span>
              <span>•</span>
              <span>Ngày tạo: {{ formatDate(post.created_at) }}</span>
            </div>
            @if (getCover(post)) {
              <div class="rounded-2xl overflow-hidden aspect-video max-h-96 border border-borderDark">
                <img [src]="getCover(post)" [alt]="post.title || ''" class="w-full h-full object-cover" />
              </div>
            }
            <div class="article-body pt-2" [innerHTML]="toSafeHtml(post.content ?? post.content_html)"></div>
          </div>

          <div class="p-4 border-t border-borderDark flex items-center justify-end space-x-3 bg-darkBg/50">
            <button type="button" (click)="previewPost.set(null)" class="px-4 py-2 bg-cardBg hover:bg-borderDark text-gray-300 text-xs font-semibold rounded-xl border border-borderDark transition">Đóng</button>
            <button type="button" (click)="approveFromModal(post)" class="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-xl shadow transition">Phê duyệt ngay</button>
          </div>
        </div>
      </div>
    }

    <!-- Modal từ chối -->
    @if (rejectTarget()) {
      <div class="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
        <div class="bg-sidebarBg border border-borderDark rounded-2xl w-full max-w-md p-6 shadow-2xl space-y-4">
          <div class="flex items-center justify-between border-b border-borderDark pb-3">
            <div class="flex items-center space-x-2 text-rose-400">
              <i class="fa-solid fa-ban"></i>
              <h3 class="font-bold text-white text-base">Từ chối phê duyệt bài viết</h3>
            </div>
            <button type="button" (click)="rejectTarget.set(null)" class="text-gray-400 hover:text-white"><i class="fa-solid fa-xmark"></i></button>
          </div>

          <p class="text-xs text-gray-300 leading-relaxed">
            Lý do từ chối sẽ hiển thị trực tiếp trong mục "Bài viết của tôi" để tác giả biết hướng chỉnh sửa:
          </p>

          <div>
            <label class="block text-xs font-bold text-gray-300 mb-1.5">Lý do từ chối (bắt buộc) *</label>
            <textarea
              [(ngModel)]="rejectReason"
              rows="4"
              placeholder="Ví dụ: Bài viết chứa nội dung quảng cáo chưa qua kiểm định, tiêu đề giật gân hoặc hình ảnh vi phạm bản quyền..."
              class="w-full bg-darkBg border border-borderDark rounded-xl p-3 text-xs text-white focus:outline-none focus:border-rose-500"
            ></textarea>
            @if (rejectError()) {
              <p class="text-[11px] text-rose-400 mt-1 font-semibold">{{ rejectError() }}</p>
            }
          </div>

          <div class="flex justify-end space-x-2 pt-2 border-t border-borderDark">
            <button type="button" (click)="rejectTarget.set(null)" class="px-4 py-2 bg-cardBg text-gray-300 text-xs rounded-xl hover:bg-borderDark">Hủy</button>
            <button type="button" (click)="confirmReject()" class="px-5 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold rounded-xl shadow">Xác nhận từ chối</button>
          </div>
        </div>
      </div>
    }
  `,
})
export class PostReviewComponent implements OnInit {
  private readonly postsService = inject(PostsService);
  private readonly sanitize = inject(SanitizeService);
  private readonly toast = inject(ToastService);

  private readonly pageSize = 3;

  loading = signal(true);
  errorMsg = signal('');
  queue = signal<any[]>([]);
  currentPage = signal(1);
  busyId = signal<any>(null);

  previewPost = signal<any>(null);
  rejectTarget = signal<any>(null);
  rejectReason = '';
  rejectError = signal('');

  totalPages = computed(() => Math.max(1, Math.ceil(this.queue().length / this.pageSize)));
  pagedQueue = computed(() => {
    const start = (this.currentPage() - 1) * this.pageSize;
    return this.queue().slice(start, start + this.pageSize);
  });

  ngOnInit(): void {
    this.loadQueue();
  }

  async loadQueue(): Promise<void> {
    this.loading.set(true);
    this.errorMsg.set('');
    try {
      const res = await firstValueFrom(this.postsService.getAdminReview('pending'));
      this.queue.set(Array.isArray(res?.data) ? res.data : []);
      this.clampPage();
    } catch (err: any) {
      this.errorMsg.set(err?.error?.message || err?.message || 'Không kết nối được API kiểm duyệt.');
      this.queue.set([]);
    } finally {
      this.loading.set(false);
    }
  }

  changePage(delta: number): void {
    const next = Math.max(1, Math.min(this.totalPages(), this.currentPage() + delta));
    this.currentPage.set(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  private clampPage(): void {
    if (this.currentPage() > this.totalPages()) {
      this.currentPage.set(this.totalPages());
    }
  }

  async approveFromModal(post: any): Promise<void> {
    this.previewPost.set(null);
    await this.approve(post);
  }

  async approve(post: any): Promise<void> {
    this.busyId.set(post.id);
    try {
      const res = await firstValueFrom(this.postsService.approvePost(post.id));
      this.queue.update((list) => list.filter((p: any) => String(p.id) !== String(post.id)));
      this.clampPage();
      this.toast.show(res?.message || 'Đã phê duyệt bài viết.', 'success');
    } catch (err: any) {
      this.toast.show(err?.error?.message || err?.message || 'Không thể phê duyệt bài viết.', 'error');
    } finally {
      this.busyId.set(null);
    }
  }

  openReject(post: any): void {
    this.rejectTarget.set(post);
    this.rejectReason = '';
    this.rejectError.set('');
  }

  async confirmReject(): Promise<void> {
    const target = this.rejectTarget();
    const reason = this.rejectReason.trim();
    if (!target) return;
    if (!reason) {
      this.rejectError.set('Vui lòng nhập lý do từ chối để hỗ trợ tác giả.');
      return;
    }

    this.busyId.set(target.id);
    try {
      const res = await firstValueFrom(this.postsService.rejectPost(target.id, reason));
      this.rejectTarget.set(null);
      this.queue.update((list) => list.filter((p: any) => String(p.id) !== String(target.id)));
      this.clampPage();
      this.toast.show(res?.message || 'Đã từ chối bài viết.', 'info');
    } catch (err: any) {
      this.toast.show(err?.error?.message || err?.message || 'Không thể từ chối bài viết.', 'error');
    } finally {
      this.busyId.set(null);
    }
  }

  getCover(post: any): string {
    return post?.thumbnail_url ?? post?.cover_image ?? '';
  }

  getLangName(post: any): string {
    return post?.languages?.name || (post?.original_language === 'en' ? 'English' : 'Tiếng Việt');
  }

  toSafeHtml(raw: string | null | undefined): SafeHtml {
    return this.sanitize.toSafeHtml(raw);
  }

  formatDate(dateStr: string): string {
    if (!dateStr) return '';
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
  }
}