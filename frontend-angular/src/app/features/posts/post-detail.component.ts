import { CommonModule, isPlatformBrowser } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, OnInit, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { API_ORIGIN } from '../../core/api-origin.token';
import { AuthSessionService } from '../../core/auth-session.service';
import { LayoutStateService } from '../../core/layout-state.service';
import { SanitizeService } from '../../core/sanitize.service';
import { ToastService } from '../../core/toast.service';

interface CommentItem {
  id: number | string;
  parent_id?: number | string | null;
  content: string;
  created_at?: string;
  author?: {
    display_name?: string;
    handle?: string;
    avatar_url?: string;
  };
}

interface PostDetail {
  id: number | string;
  slug?: string;
  title?: string;
  content?: string;
  content_html?: string;
  thumbnail_url?: string;
  cover_image?: string;
  author_id?: number | string;
  author_name?: string;
  published_at?: string;
  created_at?: string;
  tags?: Array<string | { name?: string; slug?: string }>;
  author?: {
    display_name?: string;
    handle?: string;
    avatar_url?: string;
  };
}

@Component({
  selector: 'app-post-detail',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <main class="flex-1 px-4 sm:px-8 py-6 max-w-3xl mx-auto w-full space-y-6">
      <!-- Top Bar -->
      <div class="flex items-center justify-between gap-3">
        <a
          routerLink="/"
          class="inline-flex items-center gap-2 text-xs font-semibold text-gray-400 hover:text-white bg-sidebarBg/80 hover:bg-cardBg border border-borderDark px-3.5 py-2 rounded-full transition"
        >
          <i class="fa-solid fa-arrow-left text-[11px]"></i>
          <span>Quay lại bảng tin</span>
        </a>

        <div class="flex items-center gap-2">
          <button
            type="button"
            (click)="handleBookmarkClick()"
            class="inline-flex items-center gap-1.5 text-xs font-semibold px-3.5 py-2 rounded-full bg-sidebarBg hover:bg-cardBg border border-borderDark text-gray-200 transition"
            [class.border-substackOrange/50]="isSaved()"
            [class.bg-substackOrange/10]="isSaved()"
          >
            <i class="fa-bookmark" [class.fa-solid]="isSaved()" [class.text-substackOrange]="isSaved()" [class.fa-regular]="!isSaved()" [class.text-gray-400]="!isSaved()"></i>
            <span class="hidden sm:inline">{{ isSaved() ? 'Đã lưu' : 'Lưu ghi chú' }}</span>
          </button>

          <div class="relative">
            <button
              type="button"
              (click)="menuOpen.set(!menuOpen())"
              class="w-9 h-9 inline-flex items-center justify-center rounded-full bg-sidebarBg hover:bg-cardBg border border-borderDark text-gray-400 hover:text-white transition"
              title="Tùy chọn bài viết"
            >
              <i class="fa-solid fa-ellipsis"></i>
            </button>
            @if (menuOpen()) {
              <div class="absolute right-0 mt-2 w-52 bg-cardBg border border-borderDark rounded-2xl shadow-2xl py-1.5 z-30 text-xs overflow-hidden">
                <button type="button" (click)="handleBookmarkClick(); menuOpen.set(false)" class="w-full px-4 py-2.5 text-left text-gray-200 hover:bg-white/5 flex items-center gap-2.5">
                  <i class="fa-bookmark w-4 text-center" [class.fa-solid]="isSaved()" [class.text-substackOrange]="isSaved()" [class.fa-regular]="!isSaved()"></i>
                  <span>{{ isSaved() ? 'Bỏ lưu ghi chú' : 'Lưu ghi chú' }}</span>
                </button>
                <button type="button" (click)="copyDetailLink()" class="w-full px-4 py-2.5 text-left text-gray-200 hover:bg-white/5 flex items-center gap-2.5">
                  <i class="fa-solid fa-link text-gray-400 w-4 text-center"></i>
                  <span>Sao chép liên kết</span>
                </button>
                <div class="border-t border-borderDark my-1"></div>
                <button type="button" (click)="openReportModal('post', currentPost()?.id ?? null)" class="w-full px-4 py-2.5 text-left text-rose-400 hover:bg-rose-500/10 flex items-center gap-2.5">
                  <i class="fa-regular fa-flag w-4 text-center"></i>
                  <span>Báo cáo bài viết</span>
                </button>
              </div>
            }
          </div>
        </div>
      </div>

      <!-- Article Card -->
      <article class="bg-sidebarBg border border-borderDark rounded-3xl p-6 sm:p-9 space-y-6 shadow-[0_12px_40px_rgba(0,0,0,0.35)]">
        @if (loading()) {
          <div class="animate-pulse space-y-5">
            <div class="flex items-center gap-3">
              <div class="w-11 h-11 rounded-full bg-borderDark"></div>
              <div class="space-y-2 flex-1">
                <div class="w-36 h-3.5 bg-borderDark rounded"></div>
                <div class="w-24 h-2.5 bg-borderDark rounded"></div>
              </div>
            </div>
            <div class="w-4/5 h-8 bg-borderDark rounded-lg"></div>
            <div class="w-full h-64 bg-borderDark rounded-2xl"></div>
          </div>
        } @else if (!currentPost()) {
          <div class="text-center py-14 space-y-3">
            <div class="w-14 h-14 mx-auto rounded-2xl bg-cardBg border border-borderDark flex items-center justify-center text-gray-500 text-2xl">
              <i class="fa-regular fa-file-excel"></i>
            </div>
            <h1 class="text-lg font-bold text-white">Không tìm thấy bài viết</h1>
            <p class="text-xs text-gray-400">Bài viết có thể đã bị xóa hoặc đường dẫn không hợp lệ.</p>
            <a routerLink="/" class="inline-block mt-2 bg-substackOrange hover:bg-substackOrangeHover text-white text-xs font-semibold px-5 py-2.5 rounded-full transition">
              Về trang chủ
            </a>
          </div>
        } @else {
          @let post = currentPost()!;
          @let author = post.author || { display_name: post.author_name || ('Tác giả #' + (post.author_id || '')), handle: 'author', avatar_url: '' };
          @let cover = post.thumbnail_url || post.cover_image || '';
          @let rawContent = post.content || post.content_html || '';

          <div class="space-y-4">
            <h1 class="text-2xl sm:text-4xl font-extrabold text-white leading-[1.2] tracking-tight">{{ post.title || '' }}</h1>

            <div class="flex flex-wrap items-center justify-between gap-3 pt-2 pb-4 border-b border-borderDark">
              <div class="flex items-center gap-3 min-w-0">
                <a [routerLink]="['/profile']" [queryParams]="{ handle: author.handle }" class="flex-shrink-0">
                  @if (author.avatar_url) {
                    <img [src]="author.avatar_url" class="w-11 h-11 rounded-full object-cover border border-borderDark" alt="Avatar" />
                  } @else {
                    <span class="w-11 h-11 rounded-full bg-cardBg border border-borderDark text-white font-bold text-sm flex items-center justify-center">
                      {{ layout.getInitials(author.display_name || author.handle || 'A') }}
                    </span>
                  }
                </a>
                <div class="min-w-0">
                  <a [routerLink]="['/profile']" [queryParams]="{ handle: author.handle }" class="text-sm font-bold text-white hover:text-substackOrange transition truncate block">
                    {{ author.display_name }}
                  </a>
                  <div class="text-xs text-gray-400 flex items-center gap-1.5 flex-wrap">
                    <span>&#64;{{ author.handle }}</span>
                    <span>•</span>
                    <span>{{ layout.formatDate(post.published_at || post.created_at) }}</span>
                    <span>•</span>
                    <span>{{ estimateReadingTime(rawContent) }} phút đọc</span>
                  </div>
                </div>
              </div>

              @if (post.author_id && String(layout.currentUser()?.id) !== String(post.author_id)) {
                <button
                  type="button"
                  [disabled]="followBusy()"
                  (click)="toggleFollow(post.author_id)"
                  class="text-xs font-semibold px-4 py-1.5 rounded-full border transition"
                  [class.bg-substackOrange]="isFollowing()"
                  [class.border-substackOrange]="isFollowing()"
                  [class.text-white]="isFollowing()"
                  [class.bg-cardBg]="!isFollowing()"
                  [class.border-borderDark]="!isFollowing()"
                  [class.text-substackOrange]="!isFollowing()"
                >
                  {{ isFollowing() ? 'Đang theo dõi' : 'Theo dõi' }}
                </button>
              }
            </div>
          </div>

          @if (cover) {
            <div class="rounded-2xl overflow-hidden border border-borderDark bg-darkBg">
              <img [src]="cover" [alt]="post.title || ''" referrerpolicy="no-referrer" class="w-full max-h-[440px] object-cover" />
            </div>
          }

          <div class="article-body" [innerHTML]="sanitizer.html(rawContent)"></div>

          @if (hashtags().length > 0) {
            <div class="flex flex-wrap items-center gap-2 pt-5 border-t border-borderDark">
              @for (tag of hashtags(); track tag.slug) {
                <a
                  [routerLink]="['/']"
                  [queryParams]="{ tag: tag.slug }"
                  class="px-3.5 py-1.5 rounded-full text-xs font-semibold bg-cardBg hover:bg-substackOrange/15 text-substackOrange border border-borderDark hover:border-substackOrange/50 transition"
                >
                  {{ tag.label }}
                </a>
              }
            </div>
          }
        }
      </article>

      <!-- Reactions -->
      <section class="bg-sidebarBg border border-borderDark rounded-2xl px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div class="flex items-center flex-wrap gap-2 text-xs font-medium">
          @for (rx of reactionDefs; track rx.type) {
            <button
              type="button"
              (click)="toggleReaction(rx.type)"
              class="px-4 py-2 rounded-full bg-cardBg border transition flex items-center gap-2"
              [class.border-substackOrange]="userReaction() === rx.type"
              [class.bg-substackOrange/15]="userReaction() === rx.type"
              [class.text-substackOrange]="userReaction() === rx.type"
              [class.border-borderDark]="userReaction() !== rx.type"
              [class.text-gray-200]="userReaction() !== rx.type"
            >
              <i [class]="rx.icon"></i>
              <span>{{ rx.label }}</span>
              <span class="font-bold tabular-nums">{{ reactionCounts()[rx.type] || 0 }}</span>
            </button>
          }
        </div>
        <span class="text-xs font-medium text-gray-400 tabular-nums">{{ reactionTotal() }} cảm xúc</span>
      </section>

      <!-- Comments -->
      <section class="bg-sidebarBg border border-borderDark rounded-3xl p-5 sm:p-7 space-y-5">
        <div class="flex items-center justify-between border-b border-borderDark pb-3.5">
          <h2 class="text-base font-bold text-white flex items-center gap-2.5">
            <span class="w-8 h-8 rounded-xl bg-substackOrange/15 text-substackOrange inline-flex items-center justify-center text-sm">
              <i class="fa-regular fa-comments"></i>
            </span>
            <span>Bình luận (<span class="tabular-nums">{{ comments().length }}</span>)</span>
          </h2>
        </div>

        @if (replyTarget()) {
          <div class="bg-substackOrange/10 border border-substackOrange/30 rounded-xl px-4 py-2.5 text-xs flex items-center justify-between gap-3">
            <span class="text-gray-200">Đang trả lời <strong class="text-white">{{ replyTarget()!.label }}</strong></span>
            <button type="button" (click)="cancelReply()" class="text-substackOrange hover:underline font-semibold flex-shrink-0">Hủy</button>
          </div>
        }

        <form (ngSubmit)="submitComment()" class="space-y-3">
          <textarea
            [(ngModel)]="commentText"
            name="commentInput"
            rows="3"
            placeholder="Chia sẻ góc nhìn của bạn về bài viết này..."
            class="w-full bg-darkBg border border-borderDark rounded-2xl p-4 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-substackOrange transition resize-y"
          ></textarea>
          <div class="flex justify-end">
            <button type="submit" class="bg-substackOrange hover:bg-substackOrangeHover text-white text-xs font-semibold px-6 py-2.5 rounded-full transition shadow-lg shadow-substackOrange/20">
              <i class="fa-regular fa-paper-plane mr-1.5"></i>Gửi bình luận
            </button>
          </div>
        </form>

        <div class="space-y-3.5 pt-1">
          @if (comments().length === 0) {
            <div class="text-center py-8 bg-darkBg/50 border border-dashed border-borderDark rounded-2xl">
              <i class="fa-regular fa-comment-dots text-2xl text-gray-600 mb-2"></i>
              <p class="text-xs text-gray-400">Chưa có bình luận nào. Hãy là người đầu tiên chia sẻ!</p>
            </div>
          } @else {
            @for (c of rootComments(); track c.id) {
              <ng-container *ngTemplateOutlet="commentNode; context: { $implicit: c, depth: 0 }"></ng-container>
            }
          }
        </div>
      </section>
    </main>

    <ng-template #commentNode let-c let-depth="depth">
      @let replies = repliesByParent().get(String(c.id)) || [];
      @let expanded = expandedIds().has(String(c.id));
      @let visibleReplies = expanded ? replies : replies.slice(0, 2);

      <div class="space-y-2.5" [class.ml-4]="depth > 0" [class.sm:ml-6]="depth > 0" [class.pl-3.5]="depth > 0" [class.border-l-2]="depth > 0" [class.border-l-borderDark]="depth > 0">
        <div class="bg-cardBg/90 border border-borderDark rounded-2xl p-4 space-y-2.5">
          <div class="flex items-center justify-between gap-2">
            <div class="flex items-center gap-2.5 min-w-0">
              @if (c.author?.avatar_url) {
                <img [src]="c.author?.avatar_url" class="w-7 h-7 rounded-full object-cover border border-borderDark flex-shrink-0" alt="" />
              }
              <div class="min-w-0 flex items-center gap-1.5 flex-wrap">
                <span class="text-xs font-bold text-white truncate">{{ c.author?.display_name || 'Thành viên' }}</span>
                @if (c.author?.handle) {
                  <span class="text-[11px] text-gray-400 truncate">&#64;{{ c.author?.handle }}</span>
                }
                <span class="text-[11px] text-gray-500 flex-shrink-0">• {{ layout.formatDate(c.created_at) }}</span>
              </div>
            </div>
            <div class="flex items-center gap-2 text-[11px] flex-shrink-0">
              <button type="button" (click)="startReply(c)" class="text-gray-400 hover:text-substackOrange font-medium px-2 py-1 rounded-lg hover:bg-white/5">
                Trả lời
              </button>
              <button type="button" (click)="copyText(c.content)" class="text-gray-400 hover:text-white px-2 py-1 rounded-lg hover:bg-white/5" title="Sao chép">
                <i class="fa-regular fa-copy"></i>
              </button>
              <button type="button" (click)="openReportModal('comment', currentPost()?.id ?? null, c.id)" class="text-rose-400 hover:bg-rose-500/10 px-2 py-1 rounded-lg" title="Báo cáo">
                <i class="fa-regular fa-flag"></i>
              </button>
            </div>
          </div>
          <div class="text-sm text-gray-200 leading-relaxed pl-9 break-words whitespace-pre-line">{{ c.content }}</div>
        </div>

        @for (r of visibleReplies; track r.id) {
          <ng-container *ngTemplateOutlet="commentNode; context: { $implicit: r, depth: depth + 1 }"></ng-container>
        }

        @if (replies.length > 2) {
          <button type="button" (click)="toggleExpandReplies(String(c.id))" class="ml-6 text-[11px] text-substackOrange hover:underline font-semibold">
            {{ expanded ? 'Thu gọn trả lời' : ('Xem thêm ' + (replies.length - visibleReplies.length) + ' câu trả lời...') }}
          </button>
        }
      </div>
    </ng-template>

    <!-- Save Note Modal -->
    @if (saveNoteModalOpen()) {
      <div class="fixed inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center z-50 p-4">
        <div class="bg-sidebarBg border border-borderDark rounded-2xl max-w-md w-full p-5 sm:p-6 space-y-4 shadow-2xl">
          <div class="flex items-center justify-between border-b border-borderDark pb-3">
            <h3 class="text-sm font-bold text-white flex items-center gap-2">
              <i class="fa-regular fa-note-sticky text-substackOrange"></i>
              <span>Lưu ghi chú vào My Notes</span>
            </h3>
            <button type="button" (click)="saveNoteModalOpen.set(false)" class="text-gray-400 hover:text-white">
              <i class="fa-solid fa-xmark"></i>
            </button>
          </div>
          <div class="bg-darkBg border border-borderDark rounded-xl p-3.5 text-xs space-y-1">
            <div class="text-[11px] font-semibold text-substackOrange uppercase tracking-wide">Bài viết đính kèm</div>
            <div class="font-bold text-white line-clamp-2">{{ currentPost()?.title || '' }}</div>
          </div>
          <form (ngSubmit)="submitSaveNote()" class="space-y-3">
            <textarea
              [(ngModel)]="saveNoteContent"
              name="saveNoteContent"
              rows="4"
              maxlength="280"
              placeholder="Viết ghi chú của bạn cho bài viết này (có thể để trống)..."
              class="w-full bg-darkBg border border-borderDark rounded-xl p-3.5 text-xs sm:text-sm text-white focus:outline-none focus:border-substackOrange resize-none"
            ></textarea>
            <div class="flex justify-end gap-2 pt-2 border-t border-borderDark">
              <button type="button" (click)="saveNoteModalOpen.set(false)" class="px-4 py-2 rounded-xl bg-cardBg border border-borderDark text-gray-300 text-xs">Hủy</button>
              <button type="submit" [disabled]="savingNote()" class="px-5 py-2 rounded-xl bg-substackOrange hover:bg-substackOrangeHover text-white text-xs font-semibold">Lưu vào My Notes</button>
            </div>
          </form>
        </div>
      </div>
    }

    <!-- Report Modal -->
    @if (reportModalOpen()) {
      <div class="fixed inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center z-50 p-4">
        <div class="bg-sidebarBg border border-borderDark rounded-2xl max-w-md w-full p-5 sm:p-6 space-y-4 shadow-2xl">
          <div class="flex items-center justify-between border-b border-borderDark pb-3">
            <h3 class="text-sm font-bold text-white flex items-center gap-2">
              <i class="fa-regular fa-flag text-rose-400"></i>
              <span>{{ reportTarget().type === 'comment' ? 'Báo cáo bình luận vi phạm' : 'Báo cáo bài viết vi phạm' }}</span>
            </h3>
            <button type="button" (click)="reportModalOpen.set(false)" class="text-gray-400 hover:text-white">
              <i class="fa-solid fa-xmark"></i>
            </button>
          </div>
          <form (ngSubmit)="submitReport()" class="space-y-3 text-xs">
            <select
              [(ngModel)]="reportReason"
              name="reportReasonPreset"
              class="w-full bg-darkBg border border-borderDark rounded-xl px-3.5 py-2.5 text-white focus:outline-none focus:border-substackOrange"
            >
              <option value="Nội dung spam hoặc quảng cáo trái phép">Spam / quảng cáo</option>
              <option value="Thông tin sai lệch hoặc gây hiểu lầm">Thông tin sai lệch</option>
              <option value="Ngôn từ thù ghét, quấy rối hoặc kích động">Quấy rối / thù ghét</option>
              <option value="Vi phạm bản quyền">Vi phạm bản quyền</option>
            </select>
            <div class="flex justify-end gap-2 pt-2 border-t border-borderDark">
              <button type="button" (click)="reportModalOpen.set(false)" class="px-4 py-2 rounded-xl bg-cardBg border border-borderDark text-gray-300">Hủy</button>
              <button type="submit" class="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold">Gửi báo cáo</button>
            </div>
          </form>
        </div>
      </div>
    }
  `,
})
export class PostDetailComponent implements OnInit {
  readonly layout = inject(LayoutStateService);
  readonly sanitizer = inject(SanitizeService);
  private readonly session = inject(AuthSessionService);
  private readonly http = inject(HttpClient);
  private readonly toast = inject(ToastService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly apiOrigin = inject(API_ORIGIN);
  private readonly platformId = inject(PLATFORM_ID);

  readonly String = String;
  readonly reactionDefs = [
    { type: 'like', label: 'Thích', icon: 'fa-regular fa-thumbs-up' },
    { type: 'love', label: 'Yêu thích', icon: 'fa-regular fa-heart' },
    { type: 'insightful', label: 'Sâu sắc', icon: 'fa-regular fa-lightbulb' },
  ];

  readonly loading = signal(true);
  readonly currentPost = signal<PostDetail | null>(null);
  readonly isFollowing = signal(false);
  readonly followBusy = signal(false);

  readonly reactionCounts = signal<Record<string, number>>({});
  readonly reactionTotal = signal(0);
  readonly userReaction = signal<string | null>(null);

  readonly comments = signal<CommentItem[]>([]);
  readonly expandedIds = signal<Set<string>>(new Set());
  readonly replyTarget = signal<{ id: string | number; label: string; handle: string } | null>(null);

  readonly savedIds = signal<Set<string>>(new Set());
  readonly isSaved = computed(() => {
    const id = this.currentPost()?.id;
    return id != null && this.savedIds().has(String(id));
  });

  readonly menuOpen = signal(false);
  readonly saveNoteModalOpen = signal(false);
  readonly savingNote = signal(false);
  readonly reportModalOpen = signal(false);
  readonly reportTarget = signal<{ type: 'post' | 'comment'; postId: string | number | null; commentId: string | number | null }>({
    type: 'post',
    postId: null,
    commentId: null,
  });

  commentText = '';
  saveNoteContent = '';
  reportReason = 'Nội dung spam hoặc quảng cáo trái phép';

  readonly repliesByParent = computed(() => {
    const map = new Map<string, CommentItem[]>();
    const known = new Set(this.comments().map((c) => String(c.id)));
    for (const c of this.comments()) {
      const hasParent = c.parent_id != null && known.has(String(c.parent_id));
      const key = hasParent ? String(c.parent_id) : 'root';
      const arr = map.get(key) || [];
      arr.push(c);
      map.set(key, arr);
    }
    return map;
  });

  readonly rootComments = computed(() => this.repliesByParent().get('root') || []);

  readonly hashtags = computed(() => {
    const post = this.currentPost();
    if (!post) return [];
    const map = new Map<string, { label: string; slug: string }>();
    const slugify = (s: string) =>
      s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

    if (Array.isArray(post.tags)) {
      for (const t of post.tags) {
        const name = (typeof t === 'object' ? (t.name || t.slug || '') : String(t || '')).replace(/^#+/, '').trim();
        if (!name) continue;
        const slug = (typeof t === 'object' && t.slug ? t.slug : slugify(name)).toLowerCase();
        map.set(slug, { label: `#${name}`, slug });
      }
    }
    const plain = String(post.content || post.content_html || '').replace(/<[^>]*>/g, ' ');
    for (const m of plain.match(/#[\p{L}\p{N}_-]+/gu) || []) {
      const name = m.slice(1).trim();
      const slug = slugify(name);
      if (name && !map.has(slug)) map.set(slug, { label: `#${name}`, slug });
    }
    return Array.from(map.values());
  });

  ngOnInit(): void {
    if (!isPlatformBrowser(this.platformId)) return;
    this.loadSavedIdsFromStorage();
    void this.loadPostDetail();
  }

  estimateReadingTime(rawHtml: string): number {
    const words = String(rawHtml || '').replace(/<[^>]*>/g, ' ').trim().split(/\s+/).filter(Boolean).length;
    return Math.max(1, Math.round(words / 220));
  }

  private loadSavedIdsFromStorage(): void {
    try {
      const raw = JSON.parse(localStorage.getItem('saved_post_ids') || '[]');
      this.savedIds.set(new Set(Array.isArray(raw) ? raw.map(String) : []));
    } catch {
      this.savedIds.set(new Set());
    }
  }

  private async loadPostDetail(): Promise<void> {
    this.loading.set(true);
    const qm = this.route.snapshot.queryParamMap;
    const slug = qm.get('slug') || '';
    const id = qm.get('id') || '';

    let post: PostDetail | null = null;
    if (slug || id) {
      try {
        const directUrl = slug
          ? `${this.apiOrigin}/posts/slug/${encodeURIComponent(slug)}`
          : `${this.apiOrigin}/posts/${encodeURIComponent(id)}`;
        const directRes = await firstValueFrom(this.http.get<any>(directUrl));
        post = directRes?.data && typeof directRes.data === 'object' ? directRes.data : null;
      } catch {
        // fallback to list
      }
    }

    if (!post) {
      try {
        const listRes = await firstValueFrom(this.http.get<any>(`${this.apiOrigin}/posts`));
        const list = Array.isArray(listRes?.data) ? listRes.data : [];
        post = list.find((p: PostDetail) => (slug && p.slug === slug) || (id && String(p.id) === String(id))) || null;
      } catch {
        post = null;
      }
    }

    this.currentPost.set(post);
    this.loading.set(false);

    if (!post) return;
    await Promise.all([
      this.refreshReactions(post.id),
      this.refreshComments(post.id),
      this.syncFollowState(post.author_id),
      this.syncSavedFromServer(post),
    ]);
  }

  private async syncFollowState(authorId?: string | number): Promise<void> {
    if (!authorId) return;
    try {
      const res = await firstValueFrom(
        this.http.get<any>(`${this.apiOrigin}/api/follows/${encodeURIComponent(String(authorId))}/stats`, {
          headers: this.session.buildHeaders(false),
        }),
      );
      this.isFollowing.set(Boolean(res?.data?.is_following ?? res?.is_following));
    } catch {
      // ignore
    }
  }

  async toggleFollow(authorId: string | number): Promise<void> {
    if (!this.layout.isLoggedIn()) {
      this.layout.openAuthModal();
      return;
    }
    if (String(this.layout.currentUser()?.id) === String(authorId)) {
      this.toast.show('Bạn không thể tự theo dõi chính mình.', 'warning');
      return;
    }
    this.followBusy.set(true);
    const prev = this.isFollowing();
    this.isFollowing.set(!prev);
    try {
      const res = await firstValueFrom(
        this.http.post<any>(
          `${this.apiOrigin}/api/follows/${encodeURIComponent(String(authorId))}/toggle`,
          {},
          { headers: this.session.buildHeaders(true) },
        ),
      );
      this.isFollowing.set(Boolean(res?.following ?? res?.is_following ?? !prev));
      this.toast.show(this.isFollowing() ? 'Đã theo dõi tác giả!' : 'Đã bỏ theo dõi tác giả.', 'success');
    } catch (err: any) {
      this.isFollowing.set(prev);
      this.toast.show(err?.error?.message || 'Không thể cập nhật theo dõi.', 'error');
    } finally {
      this.followBusy.set(false);
    }
  }

  private async refreshReactions(postId: string | number): Promise<void> {
    try {
      const res = await firstValueFrom(
        this.http.get<any>(`${this.apiOrigin}/api/posts/${encodeURIComponent(String(postId))}/reactions`, {
          headers: this.session.buildHeaders(false),
        }),
      );
      const data = res?.data || {};
      this.reactionCounts.set(data.counts || {});
      this.reactionTotal.set(Number(data.total || 0));
      this.userReaction.set(data.user_reaction || data.my_reaction || null);
    } catch {
      // ignore
    }
  }

  async toggleReaction(type: string): Promise<void> {
    const post = this.currentPost();
    if (!post) return;
    if (!this.layout.isLoggedIn()) {
      this.layout.openAuthModal();
      return;
    }
    try {
      await firstValueFrom(
        this.http.post(
          `${this.apiOrigin}/api/posts/${encodeURIComponent(String(post.id))}/reactions/toggle`,
          { type },
          { headers: this.session.buildHeaders(true) },
        ),
      );
      await this.refreshReactions(post.id);
    } catch (err: any) {
      this.toast.show(err?.error?.message || 'Không thể thả cảm xúc.', 'error');
    }
  }

  private async refreshComments(postId: string | number): Promise<void> {
    try {
      const res = await firstValueFrom(
        this.http.get<any>(`${this.apiOrigin}/api/posts/${encodeURIComponent(String(postId))}/comments`, {
          headers: this.session.buildHeaders(false),
        }),
      );
      this.comments.set(Array.isArray(res?.data) ? res.data : []);
    } catch {
      // ignore
    }
  }

  startReply(c: CommentItem): void {
    const name = c.author?.display_name || 'Thành viên';
    const handle = c.author?.handle || '';
    this.replyTarget.set({ id: c.id, label: handle ? `${name} (@${handle})` : name, handle });
    if (handle && !this.commentText.includes(`@${handle}`)) {
      const prefix = `@${handle}\n  `;
      this.commentText = this.commentText ? `${prefix}${this.commentText.trimStart()}` : prefix;
    }
  }

  cancelReply(): void {
    this.replyTarget.set(null);
  }

  toggleExpandReplies(id: string): void {
    const next = new Set(this.expandedIds());
    if (next.has(id)) next.delete(id);
    else next.add(id);
    this.expandedIds.set(next);
  }

  async submitComment(): Promise<void> {
    const post = this.currentPost();
    if (!post) return;
    if (!this.layout.isLoggedIn()) {
      this.layout.openAuthModal();
      return;
    }
    const content = this.commentText.trim();
    if (!content) {
      this.toast.show('Vui lòng nhập nội dung bình luận.', 'warning');
      return;
    }
    try {
      await firstValueFrom(
        this.http.post(
          `${this.apiOrigin}/api/posts/${encodeURIComponent(String(post.id))}/comments`,
          { content, parent_id: this.replyTarget()?.id ?? null },
          { headers: this.session.buildHeaders(true) },
        ),
      );
      this.commentText = '';
      this.cancelReply();
      this.toast.show('Đã đăng bình luận!', 'success');
      await this.refreshComments(post.id);
    } catch (err: any) {
      this.toast.show(err?.error?.message || 'Không thể gửi bình luận.', 'error');
    }
  }

  private async syncSavedFromServer(post: PostDetail): Promise<void> {
    const user = this.layout.currentUser();
    if (!user?.id) return;
    try {
      const res = await firstValueFrom(
        this.http.get<any>(`${this.apiOrigin}/api/notes?authorId=${encodeURIComponent(String(user.id))}`, {
          headers: this.session.buildHeaders(false),
        }),
      );
      const notes = Array.isArray(res?.data) ? res.data : [];
      const matched = notes.some(
        (n: any) =>
          Number(n?.source_post?.id) === Number(post.id) ||
          (post.slug && n?.source_post?.slug === post.slug),
      );
      const next = new Set(this.savedIds());
      if (matched) next.add(String(post.id));
      else next.delete(String(post.id));
      this.savedIds.set(next);
      if (isPlatformBrowser(this.platformId)) {
        localStorage.setItem('saved_post_ids', JSON.stringify(Array.from(next)));
      }
    } catch {
      // ignore
    }
  }

  handleBookmarkClick(): void {
    const post = this.currentPost();
    if (!post) return;
    if (!this.layout.isLoggedIn()) {
      this.layout.openAuthModal();
      return;
    }
    if (this.isSaved()) {
      void this.removeSavedNote(post);
    } else {
      this.saveNoteContent = '';
      this.saveNoteModalOpen.set(true);
    }
  }

  async submitSaveNote(): Promise<void> {
    const post = this.currentPost();
    if (!post) return;
    this.savingNote.set(true);
    try {
      await firstValueFrom(
        this.http.post(
          `${this.apiOrigin}/api/notes`,
          {
            content: this.saveNoteContent.trim(),
            image_url: null,
            source_post: {
              id: post.id,
              title: post.title || '',
              slug: post.slug || '',
              author_name: post.author?.display_name || post.author_name || '',
            },
          },
          { headers: this.session.buildHeaders(true) },
        ),
      );
      const next = new Set(this.savedIds());
      next.add(String(post.id));
      this.savedIds.set(next);
      if (isPlatformBrowser(this.platformId)) {
        localStorage.setItem('saved_post_ids', JSON.stringify(Array.from(next)));
      }
      this.saveNoteModalOpen.set(false);
      this.toast.show('Đã lưu bài viết vào My Notes.', 'success');
    } catch (err: any) {
      this.toast.show(err?.error?.message || 'Không lưu được ghi chú.', 'error');
    } finally {
      this.savingNote.set(false);
    }
  }

  private async removeSavedNote(post: PostDetail): Promise<void> {
    const user = this.layout.currentUser();
    if (!user?.id) return;
    try {
      const listRes = await firstValueFrom(
        this.http.get<any>(`${this.apiOrigin}/api/notes?authorId=${encodeURIComponent(String(user.id))}`, {
          headers: this.session.buildHeaders(false),
        }),
      );
      const notes = Array.isArray(listRes?.data) ? listRes.data : [];
      const found = notes.find(
        (n: any) =>
          Number(n?.source_post?.id) === Number(post.id) ||
          (post.slug && n?.source_post?.slug === post.slug),
      );
      if (found?.id) {
        await firstValueFrom(
          this.http.delete(`${this.apiOrigin}/api/notes/${encodeURIComponent(String(found.id))}`, {
            headers: this.session.buildHeaders(false),
          }),
        );
      }
      const next = new Set(this.savedIds());
      next.delete(String(post.id));
      this.savedIds.set(next);
      if (isPlatformBrowser(this.platformId)) {
        localStorage.setItem('saved_post_ids', JSON.stringify(Array.from(next)));
      }
      this.toast.show('Đã bỏ lưu ghi chú.', 'info');
    } catch (err: any) {
      this.toast.show(err?.error?.message || 'Không bỏ lưu được ghi chú.', 'error');
    }
  }

  copyDetailLink(): void {
    this.menuOpen.set(false);
    if (isPlatformBrowser(this.platformId)) {
      void navigator.clipboard?.writeText(window.location.href);
    }
    this.toast.show('Đã sao chép liên kết bài viết.', 'info');
  }

  copyText(text: string): void {
    if (isPlatformBrowser(this.platformId)) {
      void navigator.clipboard?.writeText(text || '');
    }
    this.toast.show('Đã sao chép nội dung bình luận.', 'info');
  }

  openReportModal(type: 'post' | 'comment', postId: string | number | null, commentId: string | number | null = null): void {
    this.menuOpen.set(false);
    if (!this.layout.isLoggedIn()) {
      this.layout.openAuthModal();
      return;
    }
    this.reportTarget.set({ type, postId, commentId });
    this.reportModalOpen.set(true);
  }

  async submitReport(): Promise<void> {
    const t = this.reportTarget();
    try {
      await firstValueFrom(
        this.http.post(
          `${this.apiOrigin}/api/reports`,
          {
            target_type: t.type,
            target_id: t.type === 'comment' ? Number(t.commentId) : Number(t.postId),
            post_id: t.postId ? Number(t.postId) : null,
            comment_id: t.commentId ? Number(t.commentId) : null,
            reason: this.reportReason,
          },
          { headers: this.session.buildHeaders(true) },
        ),
      );
      this.reportModalOpen.set(false);
      this.toast.show('Đã gửi báo cáo vi phạm cho quản trị viên.', 'success');
    } catch (err: any) {
      this.toast.show(err?.error?.message || 'Không thể gửi báo cáo.', 'error');
    }
  }
}
