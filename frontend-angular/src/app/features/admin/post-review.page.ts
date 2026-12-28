import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface ReviewPostRow {
  id: number | string;
  title?: string;
  slug?: string;
  content?: string;
  content_html?: string;
  cover_image?: string | null;
  thumbnail_url?: string | null;
  status: string;
  author?: { display_name?: string; handle?: string };
}

@Component({
  selector: 'app-post-review-page',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <main class="flex-1 px-4 sm:px-8 py-6 max-w-5xl mx-auto w-full space-y-6 text-gray-200">
      <div>
        <h1 class="text-2xl font-extrabold text-white tracking-tight">Kiểm duyệt bài viết</h1>
        <p class="text-xs text-gray-400 mt-1">Xem trước, phê duyệt hoặc từ chối các bài viết đang chờ duyệt.</p>
      </div>

      <div class="space-y-4">
        @for (post of posts(); track post.id) {
          <article class="bg-sidebarBg border border-borderDark rounded-2xl p-5 space-y-3">
            <div class="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 class="text-base font-bold text-white">{{ post.title || post.slug }}</h2>
                <p class="text-xs text-gray-400">
                  Tác giả: {{ post.author?.display_name || post.author?.handle || 'Không rõ' }}
                </p>
              </div>
              <div class="flex items-center gap-2 text-xs">
                <button
                  type="button"
                  (click)="approve(post.id)"
                  class="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
                >
                  Duyệt đăng
                </button>
                <button
                  type="button"
                  (click)="openReject(post.id)"
                  class="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold"
                >
                  Từ chối
                </button>
              </div>
            </div>
            @if (post.cover_image || post.thumbnail_url) {
              <img [src]="post.cover_image || post.thumbnail_url" [alt]="post.title || ''" class="w-full max-h-56 object-cover rounded-xl border border-borderDark" />
            }
            <p class="text-xs text-gray-300 line-clamp-3">{{ stripHtml(post.content_html || post.content || '') }}</p>
          </article>
        } @empty {
          <div class="bg-sidebarBg border border-borderDark rounded-2xl p-10 text-center text-xs text-gray-400">
            Hiện không có bài viết nào chờ duyệt.
          </div>
        }
      </div>

      @if (rejectTargetId() !== null) {
        <div class="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4">
          <div class="bg-sidebarBg border border-borderDark rounded-2xl w-full max-w-md p-6 space-y-3 text-xs">
            <h3 class="text-sm font-bold text-rose-400">Lý do từ chối bài viết</h3>
            <textarea
              [(ngModel)]="rejectReason"
              rows="3"
              placeholder="Nhập lý do để tác giả chỉnh sửa..."
              class="w-full bg-darkBg border border-borderDark rounded-xl p-3 text-white"
            ></textarea>
            <div class="flex justify-end gap-2">
              <button type="button" (click)="rejectTargetId.set(null)" class="px-4 py-2 rounded-xl bg-cardBg">Hủy</button>
              <button type="button" (click)="confirmReject()" class="px-4 py-2 rounded-xl bg-rose-600 text-white font-semibold">Xác nhận từ chối</button>
            </div>
          </div>
        </div>
      }
    </main>
  `,
})
export class PostReviewPage implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly apiOrigin = (environment.apiOrigin || 'http://localhost:3000').replace(/\/+$/, '');

  readonly posts = signal<ReviewPostRow[]>([]);
  readonly rejectTargetId = signal<number | string | null>(null);
  rejectReason = '';

  async ngOnInit(): Promise<void> {
    try {
      const res = await firstValueFrom(this.http.get<{ data?: ReviewPostRow[] }>(`${this.apiOrigin}/posts?status=pending`));
      this.posts.set(Array.isArray(res?.data) ? res.data : []);
    } catch {
      this.posts.set([]);
    }
  }

  stripHtml(raw: string): string {
    return (raw || '').replace(/<[^>]*>?/gm, ' ').trim();
  }

  async approve(postId: number | string): Promise<void> {
    try {
      await firstValueFrom(this.http.patch(`${this.apiOrigin}/posts/${encodeURIComponent(String(postId))}`, { status: 'published' }));
      this.posts.set(this.posts().filter((p: ReviewPostRow) => String(p.id) !== String(postId)));
    } catch {
      // bỏ qua lỗi tạm
    }
  }

  openReject(postId: number | string): void {
    this.rejectTargetId.set(postId);
    this.rejectReason = '';
  }

  async confirmReject(): Promise<void> {
    const id = this.rejectTargetId();
    if (id === null) return;
    try {
      await firstValueFrom(
        this.http.patch(`${this.apiOrigin}/posts/${encodeURIComponent(String(id))}`, {
          status: 'rejected',
          rejection_reason: this.rejectReason.trim(),
        })
      );
      this.posts.set(this.posts().filter((p: ReviewPostRow) => String(p.id) !== String(id)));
      this.rejectTargetId.set(null);
    } catch {
      // giữ modal mở
    }
  }
}
