import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';

interface AuthorInfo {
  id?: number | string;
  display_name?: string;
  handle?: string;
  avatar_url?: string | null;
}

interface TagInfo {
  id?: number | string;
  name?: string;
  slug?: string;
}

interface PostDetail {
  id: number | string;
  author_id?: number | string;
  slug?: string;
  title?: string;
  content?: string;
  content_html?: string;
  thumbnail_url?: string | null;
  cover_image?: string | null;
  published_at?: string;
  created_at?: string;
  author?: AuthorInfo;
  tags?: Array<TagInfo | string>;
}

interface CommentItem {
  id: number | string;
  parent_id?: number | string | null;
  content: string;
  created_at?: string;
  author?: AuthorInfo;
}

type ReactionType = 'like' | 'love' | 'insightful';

@Component({
  selector: 'app-post-detail-page',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <main class="flex-1 px-4 sm:px-8 py-6 max-w-3xl mx-auto w-full space-y-6 text-gray-200">
      <div class="flex items-center justify-between gap-3">
        <a
          routerLink="/"
          class="inline-flex items-center gap-2 text-xs font-semibold text-gray-400 hover:text-white bg-sidebarBg hover:bg-cardBg border border-borderDark px-3.5 py-2 rounded-full transition"
        >
          <i class="fa-solid fa-arrow-left text-[11px]"></i>
          <span>Quay lại bảng tin</span>
        </a>

        @if (post(); as current) {
          <div class="flex items-center gap-2">
            <button
              type="button"
              (click)="openSaveNoteModal()"
              class="inline-flex items-center gap-1.5 text-xs font-semibold px-3.5 py-2 rounded-full bg-sidebarBg hover:bg-cardBg border border-borderDark text-gray-200 transition"
              [class.border-substackOrange]="isSaved()"
            >
              <i class="fa-bookmark" [class.fa-solid]="isSaved()" [class.fa-regular]="!isSaved()" [class.text-substackOrange]="isSaved()"></i>
              <span class="hidden sm:inline">{{ isSaved() ? 'Đã lưu' : 'Lưu ghi chú' }}</span>
            </button>
            <button
              type="button"
              (click)="copyLink()"
              class="w-9 h-9 inline-flex items-center justify-center rounded-full bg-sidebarBg hover:bg-cardBg border border-borderDark text-gray-400 hover:text-white transition"
              title="Sao chép liên kết"
            >
              <i class="fa-solid fa-link"></i>
            </button>
            <button
              type="button"
              (click)="openReport('post', current.id)"
              class="w-9 h-9 inline-flex items-center justify-center rounded-full bg-sidebarBg hover:bg-rose-500/10 border border-borderDark text-rose-400 transition"
              title="Báo cáo bài viết"
            >
              <i class="fa-regular fa-flag"></i>
            </button>
          </div>
        }
      </div>

      @if (loading()) {
        <article class="bg-sidebarBg border border-borderDark rounded-3xl p-6 sm:p-9 space-y-5 animate-pulse">
          <div class="h-8 w-4/5 bg-borderDark rounded-lg"></div>
          <div class="h-64 w-full bg-borderDark rounded-2xl"></div>
          <div class="h-4 w-full bg-borderDark rounded"></div>
        </article>
      } @else if (post(); as current) {
        <article class="bg-sidebarBg border border-borderDark rounded-3xl p-6 sm:p-9 space-y-6 shadow-[0_12px_40px_rgba(0,0,0,0.35)]">
          <header class="space-y-4">
            <h1 class="text-2xl sm:text-4xl font-extrabold text-white leading-[1.2] tracking-tight">
              {{ current.title }}
            </h1>
            <div class="flex flex-wrap items-center justify-between gap-3 pt-2 pb-4 border-b border-borderDark">
              <div class="flex items-center gap-3 min-w-0">
                <a
                  [routerLink]="['/profile']"
                  [queryParams]="{ handle: current.author?.handle || 'author' }"
                  class="w-11 h-11 rounded-full bg-cardBg border border-borderDark flex items-center justify-center font-bold text-sm text-substackOrange overflow-hidden shrink-0"
                >
                  @if (current.author?.avatar_url) {
                    <img [src]="current.author?.avatar_url" [alt]="current.author?.display_name || ''" class="w-full h-full object-cover" />
                  } @else {
                    {{ initials(current.author?.display_name || current.author?.handle || 'A') }}
                  }
                </a>
                <div class="min-w-0">
                  <a
                    [routerLink]="['/profile']"
                    [queryParams]="{ handle: current.author?.handle || 'author' }"
                    class="text-sm font-bold text-white hover:text-substackOrange transition truncate block"
                  >
                    {{ current.author?.display_name || 'Tác giả' }}
                  </a>
                  <div class="text-xs text-gray-400 flex items-center gap-1.5 flex-wrap">
                    <span>&#64;{{ current.author?.handle || 'author' }}</span>
                    <span>•</span>
                    <span>{{ readingMinutes() }} phút đọc</span>
                  </div>
                </div>
              </div>

              @if (current.author_id) {
                <button
                  type="button"
                  [disabled]="followBusy()"
                  (click)="toggleFollow(current.author_id)"
                  class="text-xs font-semibold px-4 py-1.5 rounded-full border transition"
                  [class]="following()
                    ? 'bg-substackOrange border-substackOrange text-white'
                    : 'bg-cardBg hover:bg-borderDark border-borderDark text-substackOrange'"
                >
                  {{ following() ? 'Đang theo dõi' : 'Theo dõi' }}
                </button>
              }
            </div>
          </header>

          @if (coverUrl()) {
            <div class="rounded-2xl overflow-hidden border border-borderDark bg-darkBg">
              <img [src]="coverUrl()" [alt]="current.title || ''" class="w-full max-h-[440px] object-cover" />
            </div>
          }

          <div class="article-body whitespace-pre-line text-gray-200 leading-relaxed">
            {{ plainContent() }}
          </div>

          @if (hashtags().length > 0) {
            <div class="flex flex-wrap items-center gap-2 pt-5 border-t border-borderDark">
              @for (tag of hashtags(); track tag.slug) {
                <a
                  [routerLink]="['/search']"
                  [queryParams]="{ tag: tag.slug }"
                  class="px-3.5 py-1.5 rounded-full text-xs font-semibold bg-cardBg hover:bg-substackOrange/15 text-substackOrange border border-borderDark transition"
                >
                  #{{ tag.name }}
                </a>
              }
            </div>
          }
        </article>

        <section class="bg-sidebarBg border border-borderDark rounded-2xl px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div class="flex items-center flex-wrap gap-2 text-xs font-medium">
            @for (rx of reactionDefs; track rx.type) {
              <button
                type="button"
                (click)="toggleReaction(rx.type)"
                class="px-4 py-2 rounded-full bg-cardBg border transition flex items-center gap-2"
                [class]="userReaction() === rx.type
                  ? 'border-substackOrange bg-substackOrange/15 text-substackOrange'
                  : 'border-borderDark text-gray-200 hover:border-substackOrange/70'"
              >
                <i [class]="rx.icon"></i>
                <span>{{ rx.label }}</span>
                <span class="font-bold tabular-nums">{{ reactionCounts()[rx.type] || 0 }}</span>
              </button>
            }
          </div>
          <span class="text-xs font-medium text-gray-400 tabular-nums">{{ totalReactions() }} cảm xúc</span>
        </section>

        <section class="bg-sidebarBg border border-borderDark rounded-3xl p-5 sm:p-7 space-y-5">
          <div class="flex items-center justify-between border-b border-borderDark pb-3.5">
            <h2 class="text-base font-bold text-white">Bình luận ({{ comments().length }})</h2>
          </div>

          @if (replyTarget(); as rt) {
            <div class="bg-substackOrange/10 border border-substackOrange/30 rounded-xl px-4 py-2.5 text-xs flex items-center justify-between gap-3">
              <span class="text-gray-200">Đang trả lời <strong class="text-white">{{ rt.name }}</strong></span>
              <button type="button" (click)="cancelReply()" class="text-substackOrange hover:underline font-semibold">Hủy</button>
            </div>
          }

          <form (ngSubmit)="submitComment()" class="space-y-3">
            <textarea
              name="commentContent"
              [(ngModel)]="commentDraft"
              rows="3"
              placeholder="Chia sẻ góc nhìn của bạn về bài viết này..."
              class="w-full bg-darkBg border border-borderDark rounded-2xl p-4 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-substackOrange resize-y"
            ></textarea>
            <div class="flex justify-end">
              <button
                type="submit"
                [disabled]="commentSubmitting()"
                class="bg-substackOrange hover:bg-substackOrangeHover disabled:opacity-60 text-white text-xs font-semibold px-6 py-2.5 rounded-full transition"
              >
                Gửi bình luận
              </button>
            </div>
          </form>

          <div class="space-y-3.5">
            @for (cmt of comments(); track cmt.id) {
              <div class="bg-cardBg/90 border border-borderDark rounded-2xl p-4 space-y-2">
                <div class="flex items-center justify-between gap-2">
                  <div class="flex items-center gap-2 min-w-0">
                    <span class="text-xs font-bold text-white truncate">{{ cmt.author?.display_name || 'Thành viên' }}</span>
                    @if (cmt.author?.handle) {
                      <span class="text-[11px] text-gray-400">&#64;{{ cmt.author?.handle }}</span>
                    }
                  </div>
                  <div class="flex items-center gap-2 text-[11px]">
                    <button type="button" (click)="startReply(cmt)" class="text-gray-400 hover:text-substackOrange">Trả lời</button>
                    <button type="button" (click)="openReport('comment', current.id, cmt.id)" class="text-rose-400 hover:underline">Báo cáo</button>
                  </div>
                </div>
                <p class="text-sm text-gray-200 whitespace-pre-line">{{ cmt.content }}</p>
              </div>
            } @empty {
              <p class="text-center py-6 text-xs text-gray-400">Chưa có bình luận nào.</p>
            }
          </div>
        </section>
      } @else {
        <div class="bg-sidebarBg border border-borderDark rounded-3xl p-12 text-center space-y-3">
          <h1 class="text-lg font-bold text-white">Không tìm thấy bài viết</h1>
          <a routerLink="/" class="inline-block bg-substackOrange text-white text-xs font-semibold px-5 py-2.5 rounded-full">Về trang chủ</a>
        </div>
      }

      @if (toastMessage()) {
        <div class="fixed bottom-20 right-5 z-50 bg-cardBg border border-substackOrange/60 text-white text-xs font-semibold px-4 py-3 rounded-2xl shadow-2xl">
          {{ toastMessage() }}
        </div>
      }

      @if (noteModalOpen()) {
        <div class="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4">
          <div class="bg-sidebarBg border border-borderDark rounded-2xl max-w-md w-full p-5 space-y-4">
            <h3 class="text-sm font-bold text-white">Lưu ghi chú vào My Notes</h3>
            <textarea
              [(ngModel)]="noteDraft"
              rows="4"
              maxlength="280"
              placeholder="Viết ghi chú của bạn..."
              class="w-full bg-darkBg border border-borderDark rounded-xl p-3 text-xs text-white"
            ></textarea>
            <div class="flex justify-end gap-2">
              <button type="button" (click)="noteModalOpen.set(false)" class="px-4 py-2 rounded-xl bg-cardBg text-xs">Hủy</button>
              <button type="button" (click)="saveNote()" class="px-4 py-2 rounded-xl bg-substackOrange text-white text-xs font-semibold">Lưu</button>
            </div>
          </div>
        </div>
      }

      @if (reportModal().open) {
        <div class="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4">
          <div class="bg-sidebarBg border border-borderDark rounded-2xl max-w-md w-full p-5 space-y-4">
            <h3 class="text-sm font-bold text-rose-400">Báo cáo vi phạm</h3>
            <textarea
              [(ngModel)]="reportReason"
              rows="3"
              class="w-full bg-darkBg border border-borderDark rounded-xl p-3 text-xs text-white"
            ></textarea>
            <div class="flex justify-end gap-2">
              <button type="button" (click)="closeReport()" class="px-4 py-2 rounded-xl bg-cardBg text-xs">Hủy</button>
              <button type="button" (click)="submitReport()" class="px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-semibold">Gửi báo cáo</button>
            </div>
          </div>
        </div>
      }
    </main>
  `,
})
export class PostDetailPage implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly route = inject(ActivatedRoute);
  private readonly apiOrigin = (environment.apiOrigin || 'http://localhost:3000').replace(/\/+$/, '');

  readonly reactionDefs: Array<{ type: ReactionType; label: string; icon: string }> = [
    { type: 'like', label: 'Thích', icon: 'fa-regular fa-thumbs-up' },
    { type: 'love', label: 'Yêu thích', icon: 'fa-regular fa-heart' },
    { type: 'insightful', label: 'Sâu sắc', icon: 'fa-regular fa-lightbulb' },
  ];

  readonly loading = signal(true);
  readonly post = signal<PostDetail | null>(null);
  readonly comments = signal<CommentItem[]>([]);
  readonly reactionCounts = signal<Record<ReactionType, number>>({ like: 0, love: 0, insightful: 0 });
  readonly userReaction = signal<ReactionType | null>(null);
  readonly following = signal(false);
  readonly followBusy = signal(false);
  readonly isSaved = signal(false);
  readonly commentSubmitting = signal(false);
  readonly replyTarget = signal<{ id: number | string; name: string; handle: string } | null>(null);
  readonly noteModalOpen = signal(false);
  readonly reportModal = signal<{ open: boolean; type: 'post' | 'comment'; postId?: number | string; commentId?: number | string }>({
    open: false,
    type: 'post',
  });
  readonly toastMessage = signal<string | null>(null);

  commentDraft = '';
  noteDraft = '';
  reportReason = 'Nội dung spam hoặc quảng cáo trái phép';

  readonly totalReactions = computed(() => {
    const c = this.reactionCounts();
    return (c.like || 0) + (c.love || 0) + (c.insightful || 0);
  });

  readonly coverUrl = computed(() => {
    const p = this.post();
    return p?.thumbnail_url ?? p?.cover_image ?? '';
  });

  readonly plainContent = computed(() => {
    const raw = this.post()?.content ?? this.post()?.content_html ?? '';
    return raw.replace(/<[^>]*>/g, ' ').replace(/\s{2,}/g, ' ').trim();
  });

  readonly readingMinutes = computed(() => {
    const words = this.plainContent().split(/\s+/).filter(Boolean).length;
    return Math.max(1, Math.round(words / 220));
  });

  readonly hashtags = computed(() => {
    const p = this.post();
    const list = Array.isArray(p?.tags) ? p.tags : [];
    return list
      .map((t) => (typeof t === 'string' ? { name: t.replace(/^#+/, ''), slug: t.replace(/^#+/, '').toLowerCase() } : { name: t.name || t.slug || '', slug: t.slug || '' }))
      .filter((t) => t.name);
  });

  async ngOnInit(): Promise<void> {
    const qp = this.route.snapshot.queryParamMap;
    const slug = qp.get('slug') || '';
    const id = qp.get('id') || '';

    try {
      const res = await firstValueFrom(this.http.get<{ data?: PostDetail[] }>(`${this.apiOrigin}/posts`));
      const posts = Array.isArray(res?.data) ? res.data : [];
      const found = posts.find((p) => (slug && p.slug === slug) || (id && String(p.id) === String(id))) ?? null;
      this.post.set(found);

      if (found) {
        this.syncSavedFlag(found.id);
        await Promise.all([
          this.loadReactions(found.id),
          this.loadComments(found.id),
          found.author_id ? this.loadFollowStatus(found.author_id) : Promise.resolve(),
        ]);
      }
    } finally {
      this.loading.set(false);
    }
  }

  initials(name: string): string {
    return (name || 'A').trim().slice(0, 2).toUpperCase();
  }

  private syncSavedFlag(postId: number | string): void {
    try {
      const ids = JSON.parse(localStorage.getItem('saved_post_ids') || '[]') as Array<string | number>;
      this.isSaved.set(ids.map(String).includes(String(postId)));
    } catch {
      this.isSaved.set(false);
    }
  }

  private showToast(msg: string): void {
    this.toastMessage.set(msg);
    setTimeout(() => {
      if (this.toastMessage() === msg) this.toastMessage.set(null);
    }, 2600);
  }

  async loadReactions(postId: number | string): Promise<void> {
    try {
      const res = await firstValueFrom(
        this.http.get<{ data?: { counts?: Partial<Record<ReactionType, number>>; user_reaction?: ReactionType | null } }>(
          `${this.apiOrigin}/api/posts/${postId}/reactions`
        )
      );
      const counts = res?.data?.counts ?? {};
      this.reactionCounts.set({
        like: Number(counts.like || 0),
        love: Number(counts.love || 0),
        insightful: Number(counts.insightful || 0),
      });
      this.userReaction.set(res?.data?.user_reaction ?? null);
    } catch {
      // giữ mặc định
    }
  }

  async toggleReaction(type: ReactionType): Promise<void> {
    const p = this.post();
    if (!p) return;
    try {
      await firstValueFrom(this.http.post(`${this.apiOrigin}/api/posts/${p.id}/reactions`, { type }));
      await this.loadReactions(p.id);
    } catch {
      this.showToast('Không thể thả cảm xúc.');
    }
  }

  async loadComments(postId: number | string): Promise<void> {
    try {
      const res = await firstValueFrom(this.http.get<{ data?: CommentItem[] }>(`${this.apiOrigin}/api/posts/${postId}/comments`));
      this.comments.set(Array.isArray(res?.data) ? res.data : []);
    } catch {
      this.comments.set([]);
    }
  }

  startReply(cmt: CommentItem): void {
    const name = cmt.author?.display_name || 'Thành viên';
    const handle = cmt.author?.handle || '';
    this.replyTarget.set({ id: cmt.id, name, handle });
    if (handle && !this.commentDraft.includes(`@${handle}`)) {
      this.commentDraft = `@${handle}\n  ${this.commentDraft.trimStart()}`;
    }
  }

  cancelReply(): void {
    this.replyTarget.set(null);
  }

  async submitComment(): Promise<void> {
    const p = this.post();
    const content = this.commentDraft.trim();
    if (!p || !content) return;
    this.commentSubmitting.set(true);
    try {
      await firstValueFrom(
        this.http.post(`${this.apiOrigin}/api/posts/${p.id}/comments`, {
          content,
          parent_id: this.replyTarget()?.id ?? null,
        })
      );
      this.commentDraft = '';
      this.cancelReply();
      await this.loadComments(p.id);
      this.showToast('Đã đăng bình luận.');
    } catch {
      this.showToast('Không thể gửi bình luận.');
    } finally {
      this.commentSubmitting.set(false);
    }
  }

  async loadFollowStatus(authorId: number | string): Promise<void> {
    try {
      const res = await firstValueFrom(
        this.http.get<{ is_following?: boolean; data?: { is_following?: boolean } }>(
          `${this.apiOrigin}/api/follows/${authorId}/stats`
        )
      );
      this.following.set(Boolean(res?.is_following ?? res?.data?.is_following));
    } catch {
      this.following.set(false);
    }
  }

  async toggleFollow(authorId: number | string): Promise<void> {
    if (this.followBusy()) return;
    this.followBusy.set(true);
    const prev = this.following();
    this.following.set(!prev);
    try {
      const res = await firstValueFrom(
        this.http.post<{ following?: boolean; is_following?: boolean }>(`${this.apiOrigin}/api/follows/${authorId}/toggle`, {})
      );
      this.following.set(Boolean(res?.following ?? res?.is_following ?? !prev));
      this.showToast(this.following() ? 'Đã theo dõi tác giả.' : 'Đã bỏ theo dõi tác giả.');
    } catch {
      this.following.set(prev);
      this.showToast('Không thể cập nhật theo dõi.');
    } finally {
      this.followBusy.set(false);
    }
  }

  openSaveNoteModal(): void {
    this.noteDraft = '';
    this.noteModalOpen.set(true);
  }

  async saveNote(): Promise<void> {
    const p = this.post();
    if (!p) return;
    try {
      await firstValueFrom(
        this.http.post(`${this.apiOrigin}/api/notes`, {
          content: this.noteDraft.trim(),
          source_post: { id: p.id, title: p.title || '', slug: p.slug || '' },
        })
      );
      const ids = new Set<string>(JSON.parse(localStorage.getItem('saved_post_ids') || '[]'));
      ids.add(String(p.id));
      localStorage.setItem('saved_post_ids', JSON.stringify(Array.from(ids)));
      this.isSaved.set(true);
      this.noteModalOpen.set(false);
      this.showToast('Đã lưu bài viết vào My Notes.');
    } catch {
      this.showToast('Không lưu được ghi chú.');
    }
  }

  copyLink(): void {
    navigator.clipboard?.writeText(window.location.href).catch(() => {});
    this.showToast('Đã sao chép liên kết bài viết.');
  }

  openReport(type: 'post' | 'comment', postId?: number | string, commentId?: number | string): void {
    this.reportModal.set({ open: true, type, postId, commentId });
  }

  closeReport(): void {
    this.reportModal.set({ open: false, type: 'post' });
  }

  async submitReport(): Promise<void> {
    const modal = this.reportModal();
    const reason = this.reportReason.trim();
    if (!reason) return;
    try {
      await firstValueFrom(
        this.http.post(`${this.apiOrigin}/api/reports`, {
          target_type: modal.type,
          target_id: modal.type === 'comment' ? modal.commentId : modal.postId,
          post_id: modal.postId ?? null,
          comment_id: modal.commentId ?? null,
          reason,
        })
      );
      this.closeReport();
      this.showToast('Đã gửi báo cáo vi phạm.');
    } catch {
      this.showToast('Không thể gửi báo cáo.');
    }
  }
}
