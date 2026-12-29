
import { Component, OnInit, inject, signal } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { SafeHtml } from '@angular/platform-browser';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthService } from '../../core/services/auth.service';
import { FollowsService } from '../../core/services/follows.service';
import { InteractionsService } from '../../core/services/interactions.service';
import { I18nService } from '../../core/services/i18n.service';
import { ToastService } from '../../core/services/toast.service';
import { SanitizeService } from '../../core/services/sanitize.service';
import { AvatarComponent } from '../../shared/components/avatar.component';
import { ViewsService } from '../../core/services/views.service';




interface TagBadge {
  label: string;
  slug: string;
}

@Component({
  selector: 'app-post-detail',
  imports: [RouterLink, FormsModule, NgTemplateOutlet, AvatarComponent],
  template: `
    <div class="max-w-3xl mx-auto w-full space-y-6 py-2">
      <!-- Thanh điều hướng trên cùng -->
      <div class="flex items-center justify-between gap-3">
        <a routerLink="/" class="inline-flex items-center gap-2 text-xs font-semibold text-gray-400 hover:text-white bg-sidebarBg/80 hover:bg-cardBg border border-borderDark px-3.5 py-2 rounded-full transition">
          <i class="fa-solid fa-arrow-left text-[11px]"></i>
          <span>Quay lại bảng tin</span>
        </a>

        @if (post()) {
          <div class="flex items-center gap-2">
            <button
              type="button"
              (click)="handleBookmarkClick()"
              class="inline-flex items-center gap-1.5 text-xs font-semibold px-3.5 py-2 rounded-full border transition"
              [class]="isBookmarked()
                ? 'bg-substackOrange/10 border-substackOrange/50 text-white'
                : 'bg-sidebarBg hover:bg-cardBg border-borderDark text-gray-200'"
            >
              <i [class]="isBookmarked() ? 'fa-solid fa-bookmark text-substackOrange' : 'fa-regular fa-bookmark text-gray-400'"></i>
              <span class="hidden sm:inline">{{ isBookmarked() ? 'Đã lưu' : 'Lưu ghi chú' }}</span>
            </button>

            <div class="relative">
              <button
                type="button"
                (click)="toggleMenu('post-menu')"
                class="w-9 h-9 inline-flex items-center justify-center rounded-full bg-sidebarBg hover:bg-cardBg border border-borderDark text-gray-400 hover:text-white transition"
                title="Tùy chọn bài viết"
              >
                <i class="fa-solid fa-ellipsis"></i>
              </button>
              @if (openMenuId() === 'post-menu') {
                <div class="absolute right-0 mt-2 w-52 bg-cardBg border border-borderDark rounded-2xl shadow-2xl py-1.5 z-30 text-xs overflow-hidden">
                  <button type="button" (click)="handleBookmarkClick()" class="w-full px-4 py-2.5 text-left text-gray-200 hover:bg-white/5 flex items-center gap-2.5">
                    <i class="w-4 text-center" [class]="isBookmarked() ? 'fa-solid fa-bookmark text-substackOrange' : 'fa-regular fa-bookmark text-gray-400'"></i>
                    <span>{{ isBookmarked() ? 'Bỏ lưu ghi chú' : 'Lưu ghi chú' }}</span>
                  </button>
                  <button type="button" (click)="copyLink()" class="w-full px-4 py-2.5 text-left text-gray-200 hover:bg-white/5 flex items-center gap-2.5">
                    <i class="fa-solid fa-link text-gray-400 w-4 text-center"></i>
                    <span>Sao chép liên kết</span>
                  </button>
                  <div class="border-t border-borderDark my-1"></div>
                  <button type="button" (click)="openReportModal('post', post().id)" class="w-full px-4 py-2.5 text-left text-rose-400 hover:bg-rose-500/10 flex items-center gap-2.5">
                    <i class="fa-regular fa-flag w-4 text-center"></i>
                    <span>Báo cáo bài viết</span>
                  </button>
                </div>
              }
            </div>
          </div>
        }
      </div>

      <!-- Thẻ nội dung bài viết -->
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
            <div class="space-y-2.5">
              <div class="w-full h-4 bg-borderDark rounded"></div>
              <div class="w-11/12 h-4 bg-borderDark rounded"></div>
              <div class="w-3/4 h-4 bg-borderDark rounded"></div>
            </div>
          </div>
        } @else if (!post()) {
          <div class="text-center py-14 space-y-3">
            <div class="w-14 h-14 mx-auto rounded-2xl bg-cardBg border border-borderDark flex items-center justify-center text-gray-500 text-2xl">
              <i class="fa-regular fa-file-excel"></i>
            </div>
            <h1 class="text-lg font-bold text-white">Không tìm thấy bài viết</h1>
            <p class="text-xs text-gray-400">Bài viết có thể đã bị xóa hoặc đường dẫn không hợp lệ.</p>
            <a routerLink="/" class="inline-block mt-2 bg-substackOrange hover:bg-substackOrangeHover text-white text-xs font-semibold px-5 py-2.5 rounded-full transition">Về trang chủ</a>
          </div>
        } @else {
          <div class="space-y-4">
            <h1 class="text-2xl sm:text-4xl font-extrabold text-white leading-[1.2] tracking-tight">{{ post().title }}</h1>

            <div class="flex flex-wrap items-center justify-between gap-3 pt-2 pb-4 border-b border-borderDark">
              <div class="flex items-center gap-3 min-w-0">
                <a routerLink="/profile" [queryParams]="{ handle: authorHandle() }" class="flex-shrink-0">
                  <app-avatar [src]="post().author?.avatar_url" [name]="authorName()" [handle]="authorHandle()" sizeClass="w-11 h-11" textClass="text-sm" />
                </a>
                <div class="min-w-0">
                  <a routerLink="/profile" [queryParams]="{ handle: authorHandle() }" class="text-sm font-bold text-white hover:text-substackOrange transition truncate block">{{ authorName() }}</a>
                  <div class="text-xs text-gray-400 flex items-center gap-1.5 flex-wrap">
                    <span>&#64;{{ authorHandle() }}</span>
                    <span>•</span>
                    <span>{{ formatDate(post().published_at || post().created_at) }}</span>
                    <span>•</span>
                    <span>{{ readingMins() }} phút đọc</span>
                  </div>
                </div>
              </div>

              @if (!isSelf(post().author_id)) {
                <button
                  type="button"
                  [disabled]="followBusy()"
                  (click)="toggleFollow()"
                  class="text-xs font-semibold px-4 py-1.5 rounded-full border transition"
                  [class]="isFollowingAuthor()
                    ? 'bg-substackOrange border-substackOrange text-white'
                    : 'bg-cardBg hover:bg-borderDark border-borderDark text-substackOrange'"
                >
                  {{ isFollowingAuthor() ? 'Đang theo dõi' : 'Theo dõi' }}
                </button>
              }
            </div>
          </div>

          @if (coverUrl()) {
            <div class="rounded-2xl overflow-hidden border border-borderDark bg-darkBg">
              <img [src]="coverUrl()" [alt]="post().title" referrerpolicy="no-referrer" class="w-full max-h-[440px] object-cover" />
            </div>
          }

          <div class="article-body" [innerHTML]="safeContentHtml()"></div>

          @if (hashtags().length > 0) {
            <div class="flex flex-wrap items-center gap-2 pt-5 border-t border-borderDark">
              @for (tag of hashtags(); track tag.slug) {
                <a
                  routerLink="/"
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

      @if (post()) {
        <!-- Thanh cảm xúc -->
        <section class="bg-sidebarBg border border-borderDark rounded-2xl px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div class="flex items-center flex-wrap gap-2 text-xs font-medium">
            @for (rx of reactionButtons; track rx.type) {
              <button
                type="button"
                (click)="toggleReaction(rx.type)"
                class="px-4 py-2 rounded-full border transition flex items-center gap-2"
                [class]="activeReaction() === rx.type
                  ? 'border-substackOrange bg-substackOrange/15 text-substackOrange'
                  : 'bg-cardBg border-borderDark hover:border-substackOrange/70 text-gray-200'"
              >
                <i [class]="(activeReaction() === rx.type ? 'fa-solid ' : 'fa-regular ') + rx.icon"></i>
                <span>{{ rx.label }}</span>
                <span class="font-bold tabular-nums">{{ reactionCounts()[rx.type] || 0 }}</span>
              </button>
            }
          </div>
          <span class="text-xs font-medium text-gray-400 tabular-nums">{{ reactionTotal() }} cảm xúc</span>
        </section>

        <!-- Khu vực bình luận -->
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
              [(ngModel)]="commentDraft"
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

          @if (comments().length === 0) {
            <div class="text-center py-8 bg-darkBg/50 border border-dashed border-borderDark rounded-2xl">
              <i class="fa-regular fa-comment-dots text-2xl text-gray-600 mb-2"></i>
              <p class="text-xs text-gray-400">Chưa có bình luận nào. Hãy là người đầu tiên chia sẻ!</p>
            </div>
          } @else {
            <div class="space-y-3.5 pt-1">
              @for (c of getReplies('root'); track c.id) {
                <ng-container *ngTemplateOutlet="commentNode; context: { $implicit: c, depth: 0 }" />
              }
            </div>
          }
        </section>
      }
    </div>

    <!-- Template đệ quy cho cây bình luận -->
    <ng-template #commentNode let-c let-depth="depth">
      @let replies = getReplies(c.id);
      @let expanded = isThreadExpanded(c.id);
      @let visibleReplies = expanded ? replies : replies.slice(0, 2);
      @let parsed = parseCommentText(c.content);
      @let menuKey = 'cmt-' + c.id;

      <div class="space-y-2.5" [class]="depth > 0 ? 'ml-4 sm:ml-6 pl-3.5 border-l-2 border-l-borderDark hover:border-l-substackOrange/60 transition' : ''">
        <div class="bg-cardBg/90 border border-borderDark rounded-2xl p-4 space-y-2.5 hover:border-gray-600/80 transition">
          <div class="flex items-center justify-between gap-2">
            <div class="flex items-center gap-2.5 min-w-0">
              <app-avatar [src]="c.author?.avatar_url" [name]="c.author?.display_name || 'Thành viên'" [handle]="c.author?.handle" sizeClass="w-7 h-7" textClass="text-[10px]" />
              <div class="min-w-0 flex items-center gap-1.5 flex-wrap">
                <span class="text-xs font-bold text-white truncate">{{ c.author?.display_name || 'Thành viên' }}</span>
                @if (c.author?.handle) {
                  <span class="text-[11px] text-gray-400 truncate">&#64;{{ c.author.handle }}</span>
                }
                <span class="text-[11px] text-gray-500 flex-shrink-0">• {{ formatDate(c.created_at) }}</span>
              </div>
            </div>

            <div class="flex items-center gap-2 text-[11px] flex-shrink-0">
              <button
                type="button"
                (click)="startReply(c.id, c.author?.display_name || 'Thành viên', c.author?.handle || '')"
                class="text-gray-400 hover:text-substackOrange font-medium px-2 py-1 rounded-lg hover:bg-white/5 transition"
              >
                Trả lời
              </button>
              <div class="relative">
                <button type="button" (click)="toggleMenu(menuKey)" class="text-gray-400 hover:text-white px-2 py-1 rounded-lg hover:bg-white/5 transition" title="Tùy chọn">
                  <i class="fa-solid fa-ellipsis"></i>
                </button>
                @if (openMenuId() === menuKey) {
                  <div class="absolute right-0 mt-1 w-44 bg-sidebarBg border border-borderDark rounded-xl shadow-2xl py-1 z-30 text-[11px] overflow-hidden">
                    <button type="button" (click)="copyCommentText(c.content)" class="w-full px-3.5 py-2 text-left text-gray-200 hover:bg-white/5 flex items-center gap-2">
                      <i class="fa-regular fa-copy text-gray-400"></i><span>Sao chép nội dung</span>
                    </button>
                    <button type="button" (click)="openReportModal('comment', post().id, c.id)" class="w-full px-3.5 py-2 text-left text-rose-400 hover:bg-rose-500/10 flex items-center gap-2">
                      <i class="fa-regular fa-flag"></i><span>Báo cáo bình luận</span>
                    </button>
                  </div>
                }
              </div>
            </div>
          </div>

          <div class="text-sm text-gray-200 leading-relaxed pl-9 break-words">
            @if (parsed.mention) {
              <div class="space-y-1">
                <span class="inline-block text-xs font-semibold text-substackOrange bg-substackOrange/10 border border-substackOrange/25 px-2 py-0.5 rounded-md">{{ parsed.mention }}</span>
                <div class="pl-3 border-l border-borderDark/80 text-gray-200 whitespace-pre-line">{{ parsed.body }}</div>
              </div>
            } @else {
              <span class="whitespace-pre-line">{{ parsed.body }}</span>
            }
          </div>
        </div>

        @for (r of visibleReplies; track r.id) {
          <ng-container *ngTemplateOutlet="commentNode; context: { $implicit: r, depth: depth + 1 }" />
        }

        @if (replies.length > 2) {
          <button type="button" (click)="toggleExpandReplies(c.id)" class="ml-6 text-[11px] text-substackOrange hover:underline font-semibold">
            {{ expanded ? 'Thu gọn trả lời' : 'Xem thêm ' + (replies.length - visibleReplies.length) + ' câu trả lời...' }}
          </button>
        }
      </div>
    </ng-template>

    <!-- Modal Lưu ghi chú -->
    @if (noteModalOpen() && post()) {
      <div class="fixed inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center z-50 p-4">
        <div class="bg-sidebarBg border border-borderDark rounded-2xl max-w-md w-full p-5 sm:p-6 space-y-4 shadow-2xl">
          <div class="flex items-center justify-between border-b border-borderDark pb-3">
            <h3 class="text-sm font-bold text-white flex items-center gap-2">
              <i class="fa-regular fa-note-sticky text-substackOrange"></i>
              <span>Lưu ghi chú vào My Notes</span>
            </h3>
            <button type="button" (click)="noteModalOpen.set(false)" class="text-gray-400 hover:text-white"><i class="fa-solid fa-xmark"></i></button>
          </div>
          <div class="bg-darkBg border border-borderDark rounded-xl p-3.5 text-xs space-y-1">
            <div class="text-[11px] font-semibold text-substackOrange uppercase tracking-wide">Bài viết đính kèm</div>
            <div class="font-bold text-white line-clamp-2 leading-snug">{{ post().title }}</div>
            <div class="text-[11px] text-gray-400">{{ authorName() }}</div>
          </div>
          <form (ngSubmit)="submitSaveNote()" class="space-y-3">
            <div>
              <textarea [(ngModel)]="noteContent" name="noteContent" rows="4" maxlength="280" placeholder="Viết ghi chú của bạn cho bài viết này (có thể để trống)..." class="w-full bg-darkBg border border-borderDark rounded-xl p-3.5 text-xs sm:text-sm text-white placeholder-gray-500 focus:outline-none focus:border-substackOrange resize-none"></textarea>
              <div class="flex justify-end mt-1">
                <span class="text-[11px] text-gray-500 tabular-nums">{{ noteContent.length }} / 280</span>
              </div>
            </div>
            <div class="flex justify-end gap-2 pt-2 border-t border-borderDark">
              <button type="button" (click)="noteModalOpen.set(false)" class="px-4 py-2 rounded-xl bg-cardBg hover:bg-borderDark border border-borderDark text-gray-300 text-xs font-medium">Hủy</button>
              <button type="submit" [disabled]="noteSaving()" class="px-5 py-2 rounded-xl bg-substackOrange hover:bg-substackOrangeHover disabled:opacity-50 text-white text-xs font-semibold shadow">Lưu vào My Notes</button>
            </div>
          </form>
        </div>
      </div>
    }

    <!-- Modal Báo cáo -->
    @if (reportTarget()) {
      <div class="fixed inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center z-50 p-4">
        <div class="bg-sidebarBg border border-borderDark rounded-2xl max-w-md w-full p-5 sm:p-6 space-y-4 shadow-2xl">
          <div class="flex items-center justify-between border-b border-borderDark pb-3">
            <h3 class="text-sm font-bold text-white flex items-center gap-2">
              <i class="fa-regular fa-flag text-rose-400"></i>
              <span>{{ reportTarget()!.type === 'comment' ? 'Báo cáo bình luận vi phạm' : 'Báo cáo bài viết vi phạm' }}</span>
            </h3>
            <button type="button" (click)="reportTarget.set(null)" class="text-gray-400 hover:text-white"><i class="fa-solid fa-xmark"></i></button>
          </div>
          <form (ngSubmit)="submitReport()" class="space-y-3 text-xs">
            <div>
              <label class="block text-gray-400 mb-1.5 font-medium">Lý do báo cáo *</label>
              <select [(ngModel)]="reportPreset" name="reportPreset" (ngModelChange)="syncReportPreset($event)" class="w-full bg-darkBg border border-borderDark rounded-xl px-3.5 py-2.5 text-white mb-2.5 focus:outline-none focus:border-substackOrange">
                <option value="Nội dung spam hoặc quảng cáo trái phép">Spam / quảng cáo</option>
                <option value="Thông tin sai lệch hoặc gây hiểu lầm">Thông tin sai lệch</option>
                <option value="Ngôn từ thù ghét, quấy rối hoặc kích động">Quấy rối / thù ghét</option>
                <option value="Vi phạm bản quyền">Vi phạm bản quyền</option>
                <option value="">Lý do khác...</option>
              </select>
              <textarea [(ngModel)]="reportReason" name="reportReason" rows="3" required placeholder="Mô tả chi tiết vi phạm..." class="w-full bg-darkBg border border-borderDark rounded-xl p-3.5 text-white placeholder-gray-500 focus:outline-none focus:border-substackOrange"></textarea>
            </div>
            <div class="flex justify-end gap-2 pt-2 border-t border-borderDark">
              <button type="button" (click)="reportTarget.set(null)" class="px-4 py-2 rounded-xl bg-cardBg hover:bg-borderDark border border-borderDark text-gray-300 font-medium">Hủy</button>
              <button type="submit" class="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold">Gửi báo cáo</button>
            </div>
          </form>
        </div>
      </div>
    }
  `,
})
export class PostDetailComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly follows = inject(FollowsService);
  private readonly interactions = inject(InteractionsService);
  private readonly i18n = inject(I18nService);
  private readonly toast = inject(ToastService);
  private readonly sanitize = inject(SanitizeService);
  private readonly views = inject(ViewsService);
    

  private readonly apiOrigin = environment.apiOrigin.replace(/\/+$/, '');
  private readonly apiBase = `${this.apiOrigin}/api`;
  private readonly savedPostsKey = 'saved_post_ids';
  private readonly savedNoteMapKey = 'saved_post_note_ids';

  readonly reactionButtons = [
    { type: 'like', label: 'Thích', icon: 'fa-thumbs-up' },
    { type: 'love', label: 'Yêu thích', icon: 'fa-heart' },
    { type: 'insightful', label: 'Sâu sắc', icon: 'fa-lightbulb' },
  ];

  loading = signal(true);
  post = signal<any>(null);
  safeContentHtml = signal<SafeHtml>('');
  hashtags = signal<TagBadge[]>([]);
  readingMins = signal(1);

  isFollowingAuthor = signal(false);
  followBusy = signal(false);
  isBookmarked = signal(false);
  openMenuId = signal<string | null>(null);

  reactionCounts = signal<Record<string, number>>({});
  activeReaction = signal<string | null>(null);
  reactionTotal = signal(0);

  comments = signal<any[]>([]);
  expandedThreads = signal<Record<string, boolean>>({});
  replyTarget = signal<{ id: number; label: string } | null>(null);
  commentDraft = '';

  noteModalOpen = signal(false);
  noteContent = '';
  noteSaving = signal(false);

  reportTarget = signal<{ type: 'post' | 'comment'; postId: number; commentId?: number } | null>(null);
  reportPreset = 'Nội dung spam hoặc quảng cáo trái phép';
  reportReason = 'Nội dung spam hoặc quảng cáo trái phép';

  ngOnInit(): void {
    this.route.paramMap.subscribe((params) => {
      const param = params.get('id') || this.route.snapshot.queryParamMap.get('slug') || '';
      this.loadPost(param);
    });
  }

  authorName(): string {
    const p = this.post();
    return p?.author?.display_name || `Tác giả #${p?.author_id || ''}`;
  }

  authorHandle(): string {
    return this.post()?.author?.handle || 'author';
  }

  coverUrl(): string {
    const p = this.post();
    return p?.thumbnail_url ?? p?.cover_image ?? '';
  }

  isSelf(authorId: any): boolean {
    const me = this.auth.currentUser();
    return Boolean(me && String(me.id) === String(authorId));
  }

  private async loadPost(param: string): Promise<void> {
    this.loading.set(true);
    this.post.set(null);

    try {
      const res = await firstValueFrom(this.http.get<any>(`${this.apiOrigin}/api/posts`));
      const list: any[] = Array.isArray(res?.data) ? res.data : [];
      const found = list.find((p) => param && (p.slug === param || String(p.id) === String(param))) || null;

      if (found) {
        this.post.set(found);
        const raw = String(found.content ?? found.content_html ?? '');
        const hasHtml = /<\/?[a-z][\s\S]*>/i.test(raw);
        const prepared = hasHtml ? raw : this.escapePlainToParagraphs(raw);
        this.safeContentHtml.set(this.sanitize.toSafeHtml(prepared));
        this.hashtags.set(this.extractHashtags(found, raw));
        const words = raw.replace(/<[^>]*>/g, ' ').trim().split(/\s+/).filter(Boolean).length;
        this.readingMins.set(Math.max(1, Math.round(words / 220)));

        this.isBookmarked.set(this.getSavedPostIds().has(String(found.id)));
        await Promise.all([
          this.refreshReactions(),
          this.refreshComments(),
          this.syncFollowState(found.author_id),
          this.syncBookmarkFromServer(),
        ]);
        this.views.trackPostViewOnce(found);
      }
    } catch {
      this.post.set(null);
    } finally {
      this.loading.set(false);
    }
  }

  private escapePlainToParagraphs(text: string): string {
    return text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/\n{2,}/g, '</p><p>')
      .replace(/\n/g, '<br>');
  }

  private slugify(input: string): string {
    return String(input)
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
  }

  private extractHashtags(post: any, raw: string): TagBadge[] {
    const map = new Map<string, TagBadge>();
    if (Array.isArray(post?.tags)) {
      for (const t of post.tags) {
        const name = String(typeof t === 'object' ? t?.name || t?.slug || '' : t || '').trim().replace(/^#+/, '');
        if (!name) continue;
        const slug = String(typeof t === 'object' ? t?.slug || this.slugify(name) : this.slugify(name)).toLowerCase();
        map.set(slug || name.toLowerCase(), { label: `#${name}`, slug });
      }
    }
    const plain = raw.replace(/<[^>]*>/g, ' ');
    const matches = plain.match(/#[\p{L}\p{N}_-]+/gu) || [];
    for (const m of matches) {
      const name = m.slice(1).trim();
      const slug = this.slugify(name);
      if (name && !map.has(slug)) map.set(slug, { label: `#${name}`, slug });
    }
    return Array.from(map.values());
  }

  toggleMenu(key: string): void {
    this.openMenuId.update((cur) => (cur === key ? null : key));
  }

  private getSavedPostIds(): Set<string> {
    try {
      const raw = JSON.parse(localStorage.getItem(this.savedPostsKey) || '[]');
      return new Set(Array.isArray(raw) ? raw.map(String) : []);
    } catch {
      return new Set();
    }
  }

  private getSavedNoteIdMap(): Record<string, any> {
    try {
      const raw = JSON.parse(localStorage.getItem(this.savedNoteMapKey) || '{}');
      return raw && typeof raw === 'object' ? raw : {};
    } catch {
      return {};
    }
  }

  private setSavedNoteId(postId: string, noteId: any): void {
    const map = this.getSavedNoteIdMap();
    if (noteId != null) map[postId] = noteId;
    else delete map[postId];
    localStorage.setItem(this.savedNoteMapKey, JSON.stringify(map));
  }

  private async syncBookmarkFromServer(): Promise<void> {
    const p = this.post();
    const user = this.auth.currentUser();
    if (!p?.id || !user?.id) return;

    try {
      const res = await firstValueFrom(this.http.get<any>(`${this.apiBase}/notes?authorId=${encodeURIComponent(String(user.id))}`));
      const notes: any[] = Array.isArray(res?.data) ? res.data : [];
      const matched = notes.find((n) =>
        Number(n?.source_post?.id) === Number(p.id) || (p.slug && n?.source_post?.slug === p.slug)
      );
      const saved = this.getSavedPostIds();
      const key = String(p.id);
      if (matched) {
        saved.add(key);
        this.setSavedNoteId(key, matched.id);
      } else {
        saved.delete(key);
        this.setSavedNoteId(key, null);
      }
      localStorage.setItem(this.savedPostsKey, JSON.stringify(Array.from(saved)));
      this.isBookmarked.set(Boolean(matched));
    } catch {}
  }

  handleBookmarkClick(): void {
    this.openMenuId.set(null);
    if (!this.auth.isLoggedIn()) {
      this.router.navigate(['/login'], { queryParams: { redirect: this.router.url } });
      return;
    }
    if (this.isBookmarked()) {
      this.removeSavedNote();
    } else {
      this.noteContent = '';
      this.noteModalOpen.set(true);
    }
  }

  async submitSaveNote(): Promise<void> {
    const p = this.post();
    if (!p?.id) return;
    this.noteSaving.set(true);
    try {
      const res = await firstValueFrom(
        this.http.post<any>(`${this.apiBase}/notes`, {
          content: this.noteContent.trim(),
          image_url: null,
          source_post: {
            id: p.id,
            title: p.title || '',
            slug: p.slug || '',
            author_name: this.authorName(),
          },
        })
      );
      const saved = this.getSavedPostIds();
      const key = String(p.id);
      saved.add(key);
      if (res?.data?.id != null) this.setSavedNoteId(key, res.data.id);
      localStorage.setItem(this.savedPostsKey, JSON.stringify(Array.from(saved)));
      this.isBookmarked.set(true);
      this.noteModalOpen.set(false);
      this.toast.show('Đã lưu bài viết vào My Notes.', 'success');
    } catch (err: any) {
      this.toast.show(err?.error?.message || 'Không lưu được ghi chú.', 'error');
    } finally {
      this.noteSaving.set(false);
    }
  }

  private async removeSavedNote(): Promise<void> {
    const p = this.post();
    const user = this.auth.currentUser();
    if (!p?.id) return;
    const key = String(p.id);

    try {
      let noteId = this.getSavedNoteIdMap()[key];
      if (!noteId && user?.id != null) {
        const res = await firstValueFrom(this.http.get<any>(`${this.apiBase}/notes?authorId=${encodeURIComponent(String(user.id))}`));
        const notes: any[] = Array.isArray(res?.data) ? res.data : [];
        noteId = notes.find((n) =>
          Number(n?.source_post?.id) === Number(p.id) || (p.slug && n?.source_post?.slug === p.slug)
        )?.id;
      }
      if (noteId) {
        await firstValueFrom(this.http.delete(`${this.apiBase}/notes/${encodeURIComponent(String(noteId))}`));
      }
      const saved = this.getSavedPostIds();
      saved.delete(key);
      this.setSavedNoteId(key, null);
      localStorage.setItem(this.savedPostsKey, JSON.stringify(Array.from(saved)));
      this.isBookmarked.set(false);
      this.toast.show('Đã bỏ lưu ghi chú.', 'info');
    } catch (err: any) {
      this.toast.show(err?.error?.message || 'Không bỏ lưu được ghi chú.', 'error');
    }
  }

  private async syncFollowState(authorId: any): Promise<void> {
    if (!authorId || this.isSelf(authorId)) return;
    try {
      const stats = await this.follows.getStats(authorId);
      this.isFollowingAuthor.set(stats.is_following);
    } catch {}
  }

  async toggleFollow(): Promise<void> {
    if (!this.auth.isLoggedIn()) {
      this.router.navigate(['/login'], { queryParams: { redirect: this.router.url } });
      return;
    }
    const authorId = this.post()?.author_id;
    if (!authorId || this.followBusy()) return;

    this.followBusy.set(true);
    const prev = this.isFollowingAuthor();
    const next = !prev;
    this.isFollowingAuthor.set(next);

    const name = this.authorName();
    const isEn = this.i18n.currentLang() === 'en';
    this.toast.show(
      isEn
        ? (next ? `Followed ${name}.` : `Unfollowed ${name}.`)
        : (next ? `Đã theo dõi ${name}.` : `Đã bỏ theo dõi ${name}.`),
      next ? 'success' : 'info'
    );

    try {
      const res = await this.follows.toggle(authorId);
      this.isFollowingAuthor.set(res.is_following);
    } catch (err: any) {
      this.isFollowingAuthor.set(prev);
      this.toast.show(err?.message || 'Không thể cập nhật theo dõi.', 'error');
    } finally {
      this.followBusy.set(false);
    }
  }

  async refreshReactions(): Promise<void> {
    const postId = this.post()?.id;
    if (!postId) return;
    try {
      const res = await this.interactions.getReactions(postId);
      const data = res?.data || {};
      this.reactionCounts.set(data.counts || {});
      this.activeReaction.set(data.user_reaction || data.my_reaction || null);
      this.reactionTotal.set(Number(data.total || 0));
    } catch {}
  }

  async toggleReaction(type: string): Promise<void> {
    if (!this.auth.isLoggedIn()) {
      this.router.navigate(['/login'], { queryParams: { redirect: this.router.url } });
      return;
    }
    try {
      await this.interactions.toggleReaction(this.post().id, type);
      await this.refreshReactions();
    } catch (err: any) {
      this.toast.show(err?.message || 'Không thể thả cảm xúc.', 'error');
    }
  }

  async refreshComments(): Promise<void> {
    const postId = this.post()?.id;
    if (!postId) return;
    try {
      const res = await this.interactions.getComments(postId);
      this.comments.set(Array.isArray(res?.data) ? res.data : []);
    } catch {}
  }

  getReplies(parentKey: string | number): any[] {
    const all = this.comments();
    const knownIds = new Set(all.map((c) => String(c.id)));
    if (parentKey === 'root') {
      return all.filter((c) => c.parent_id == null || !knownIds.has(String(c.parent_id)));
    }
    return all.filter((c) => String(c.parent_id) === String(parentKey));
  }

  isThreadExpanded(commentId: string | number): boolean {
    return Boolean(this.expandedThreads()[String(commentId)]);
  }

  toggleExpandReplies(commentId: string | number): void {
    const key = String(commentId);
    this.expandedThreads.update((m) => ({ ...m, [key]: !m[key] }));
  }

  parseCommentText(raw: string): { mention: string; body: string } {
    const text = String(raw || '');
    const match = text.match(/^(@[A-Za-z0-9_.-]+)\s*(?:\r?\n|\s)+([\s\S]*)$/);
    if (match) return { mention: match[1], body: match[2] };
    return { mention: '', body: text };
  }

  startReply(commentId: number, authorName: string, handle: string): void {
    this.replyTarget.set({ id: commentId, label: handle ? `${authorName} (@${handle})` : authorName });
    if (handle && !this.commentDraft.includes(`@${handle}`)) {
      const prefix = `@${handle}\n  `;
      this.commentDraft = this.commentDraft ? `${prefix}${this.commentDraft.trimStart()}` : prefix;
    }
  }

  cancelReply(): void {
    this.replyTarget.set(null);
  }

  async submitComment(): Promise<void> {
    if (!this.auth.isLoggedIn()) {
      this.router.navigate(['/login'], { queryParams: { redirect: this.router.url } });
      return;
    }
    const content = this.commentDraft.trim();
    if (!content) {
      this.toast.show('Vui lòng nhập nội dung bình luận.', 'warning');
      return;
    }
    try {
      await this.interactions.createComment(this.post().id, content, this.replyTarget()?.id ?? null);
      this.commentDraft = '';
      this.cancelReply();
      this.toast.show('Đã đăng bình luận!', 'success');
      await this.refreshComments();
    } catch (err: any) {
      this.toast.show(err?.message || 'Không thể gửi bình luận.', 'error');
    }
  }

  openReportModal(type: 'post' | 'comment', postId: number, commentId?: number): void {
    this.openMenuId.set(null);
    if (!this.auth.isLoggedIn()) {
      this.router.navigate(['/login'], { queryParams: { redirect: this.router.url } });
      return;
    }
    this.reportPreset = 'Nội dung spam hoặc quảng cáo trái phép';
    this.reportReason = this.reportPreset;
    this.reportTarget.set({ type, postId, commentId });
  }

  syncReportPreset(preset: string): void {
    if (preset) this.reportReason = preset;
  }

  async submitReport(): Promise<void> {
    const target = this.reportTarget();
    const reason = this.reportReason.trim();
    if (!target || !reason) return;
    try {
      await this.interactions.createReport({
        target_type: target.type,
        target_id: target.type === 'comment' ? Number(target.commentId) : Number(target.postId),
        post_id: target.postId,
        comment_id: target.commentId ?? null,
        reason,
      });
      this.reportTarget.set(null);
      this.toast.show('Đã gửi báo cáo vi phạm cho quản trị viên.', 'success');
    } catch (err: any) {
      this.toast.show(err?.message || 'Không thể gửi báo cáo.', 'error');
    }
  }

  copyLink(): void {
    this.openMenuId.set(null);
    navigator.clipboard?.writeText(window.location.href).catch(() => {});
    this.toast.show('Đã sao chép liên kết bài viết.', 'info');
  }

  copyCommentText(text: string): void {
    this.openMenuId.set(null);
    navigator.clipboard?.writeText(text || '').catch(() => {});
    this.toast.show('Đã sao chép nội dung bình luận.', 'info');
  }

  formatDate(dateStr: string): string {
    if (!dateStr) return '';
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
  }
}