import {
  Component,
  ElementRef,
  HostListener,
  OnDestroy,
  OnInit,
  computed,
  effect,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthService } from '../../core/services/auth.service';
import { HomeRefreshService } from '../../core/services/home-refresh.service';
import { PostsService } from '../../core/services/posts.service';
import { FollowsService } from '../../core/services/follows.service';
import { InteractionsService } from '../../core/services/interactions.service';
import { I18nService } from '../../core/services/i18n.service';
import { ToastService } from '../../core/services/toast.service';
import { AvatarComponent } from '../../shared/components/avatar.component';
import { TranslatePipe } from '../../shared/pipes/translate.pipe';

interface FeedSeenState {
  ids: string[];
  lastTop: string[];
  updatedAt: number;
}

interface RankedAuthor {
  user: any;
  score: number;
  postsCount: number;
  followersCount: number;
}

const SEEN_TTL_MS = 12 * 60 * 60 * 1000;
const MAX_STORED_SEEN = 100;
const MAX_QUERY_SEEN = 60;

const CATEGORY_EN_MAP: Record<string, string> = {
  'cong-nghe-ai': 'Technology & AI',
  'cong-nghe-va-ai': 'Technology & AI',
  'cong-nghe-phan-mem': 'Technology & Software',
  'lap-trinh-ky-thuat-phan-mem': 'Programming & Software Engineering',
  'ha-tang-cloud-devops': 'Infrastructure, Cloud & DevOps',
  'thiet-ke-san-pham-ux': 'Design, Product & UX',
  'thiet-ke-ui-ux': 'UI/UX Design',
  'kinh-te-tai-chinh-khoi-nghiep': 'Business, Finance & Startups',
  'khoa-hoc-giao-duc': 'Science & Education',
  'xa-hoi-phap-luat-chinh-sach': 'Society, Law & Policy',
  'van-hoa-doi-song-goc-nhin': 'Culture, Lifestyle & Perspectives',
  'van-hoa-doi-song': 'Culture & Lifestyle',
  'tri-tue-nhan-tao': 'Artificial Intelligence (AI)',
  'tri-tue-nhan-tao-ai': 'Artificial Intelligence (AI)',
  ai: 'Artificial Intelligence (AI)',
  'artificial-intelligence': 'Artificial Intelligence (AI)',
  'kinh-doanh-startup': 'Business & Startup',
  'tai-chinh-ca-nhan': 'Personal Finance',
};

@Component({
  selector: 'app-home',
  imports: [RouterLink, FormsModule, AvatarComponent, TranslatePipe],
  template: `
    <div class="flex flex-1 max-w-6xl mx-auto w-full gap-6">
      <!-- Cột chính -->
      <div class="flex-1 min-w-0 max-w-2xl mx-auto w-full space-y-5">
        <!-- Guest Banner -->
        @if (!auth.isLoggedIn()) {
          <div class="bg-gradient-to-r from-emerald-900/80 via-emerald-800/80 to-teal-900/80 border border-emerald-600/30 rounded-2xl p-5 sm:p-6 text-center text-white shadow-xl">
            <h2 class="text-xl sm:text-2xl font-bold mb-2">{{ 'feed.guest_title' | t:(isEn() ? 'Discover independent perspectives & deep knowledge' : 'Khám phá góc nhìn độc lập & tri thức chuyên sâu') }}</h2>
            <p class="text-xs sm:text-sm text-emerald-100 max-w-md mx-auto mb-4">{{ 'feed.guest_desc' | t:(isEn() ? 'Join the community of writers and readers to follow quality articles.' : 'Tham gia cộng đồng tác giả và độc giả để theo dõi các bài viết chất lượng.') }}</p>
            <div class="flex items-center justify-center gap-3">
              <a routerLink="/register" class="bg-substackOrange hover:bg-substackOrangeHover text-white font-medium px-5 py-2 rounded-full transition shadow text-sm">
                {{ 'feed.start_writing' | t:(isEn() ? 'Start writing on Substack' : 'Bắt đầu viết trên Substack') }}
              </a>
              <a routerLink="/login" class="bg-cardBg/80 hover:bg-cardBg text-white font-medium px-5 py-2 rounded-full transition border border-borderDark text-sm">
                {{ 'header.login' | t:(isEn() ? 'Sign in' : 'Đăng nhập') }}
              </a>
            </div>
          </div>
        }

        <!-- Quick Composer (Blogger / Admin) -->
        @if (auth.isBloggerOrAdmin()) {
          <div class="bg-sidebarBg border border-borderDark rounded-2xl p-3.5 flex items-center space-x-3 shadow">
            <app-avatar
              [src]="auth.currentUser()?.avatar_url"
              [name]="auth.currentUser()?.display_name"
              [handle]="auth.currentUser()?.handle"
              sizeClass="w-9 h-9"
            />
            <a routerLink="/post-editor" [queryParams]="{ new: 'true' }" class="flex-1 bg-darkBg border border-borderDark hover:border-gray-500 rounded-full px-4 py-2 text-gray-400 text-xs sm:text-sm transition">
              {{ 'feed.composer_placeholder' | t:(isEn() ? 'What would you like to share with the community today?' : 'Hôm nay bạn muốn chia sẻ điều gì đến cộng đồng?') }}
            </a>
            <a routerLink="/post-editor" [queryParams]="{ new: 'true' }" class="bg-substackOrange hover:bg-substackOrangeHover text-white p-2 sm:px-3 sm:py-2 rounded-full transition text-xs flex items-center space-x-1">
              <i class="fa-solid fa-pen"></i>
              <span class="hidden sm:inline">{{ 'feed.compose' | t:(isEn() ? 'Write' : 'Soạn thảo') }}</span>
            </a>
          </div>
        }

        <!-- Tabs chế độ & Lọc danh mục -->
        <div class="space-y-2.5">
          @if (auth.isLoggedIn()) {
            <div class="flex items-center justify-between gap-2 text-xs">
              <div class="flex items-center gap-2">
                <button
                  type="button"
                  (click)="switchFeedMode('for_you')"
                  class="px-4 py-1.5 rounded-full font-semibold transition"
                  [class]="feedMode() === 'for_you' ? 'bg-substackOrange text-white' : 'bg-cardBg text-gray-300 border border-borderDark hover:border-substackOrange'"
                >
                  {{ 'feed.for_you' | t:(isEn() ? 'For you' : 'Đề xuất cho bạn') }}
                </button>
                <button
                  type="button"
                  (click)="switchFeedMode('following')"
                  class="px-4 py-1.5 rounded-full font-semibold transition"
                  [class]="feedMode() === 'following' ? 'bg-substackOrange text-white' : 'bg-cardBg text-gray-300 border border-borderDark hover:border-substackOrange'"
                >
                  {{ 'feed.following_feed' | t:(isEn() ? 'Following' : 'Đang theo dõi') }}
                </button>
              </div>

              <button
                type="button"
                (click)="refreshFeed()"
                [disabled]="loading()"
                class="text-gray-400 hover:text-substackOrange disabled:opacity-50 px-2.5 py-1.5 rounded-lg hover:bg-cardBg transition flex items-center gap-1.5"
                [title]="'feed.refresh_title' | t:(isEn() ? 'Refresh feed' : 'Làm mới bảng tin')"
              >
                <i class="fa-solid fa-rotate-right" [class.fa-spin]="loading()"></i>
                <span class="hidden sm:inline">{{ 'common.refresh' | t:(isEn() ? 'Refresh' : 'Làm mới') }}</span>
              </button>
            </div>
          }

          <div class="flex items-center justify-between">
            <span class="text-xs font-semibold uppercase tracking-wider text-gray-400">{{ 'feed.topics_title' | t:(isEn() ? 'Topics of interest:' : 'Chủ đề quan tâm:') }}</span>
            <a routerLink="/search" class="text-xs text-substackOrange hover:underline">{{ 'feed.all_categories' | t:(isEn() ? 'All categories' : 'Tất cả danh mục') }}</a>
          </div>

          <div class="flex space-x-2 overflow-x-auto pb-2 text-xs">
            <button
              type="button"
              (click)="selectCategory('all')"
              class="px-3.5 py-1.5 rounded-full border font-medium whitespace-nowrap transition"
              [class]="selectedCategory() === 'all' ? 'border-substackOrange bg-substackOrange text-white' : 'border-borderDark bg-cardBg hover:border-substackOrange text-gray-300'"
            >
              {{ 'feed.for_you' | t:(isEn() ? 'For you' : 'Đề xuất cho bạn') }}
            </button>
            @for (cat of categories(); track cat.id ?? cat.slug) {
              <button
                type="button"
                (click)="selectCategory(cat.id + '')"
                class="px-3.5 py-1.5 rounded-full border font-medium whitespace-nowrap transition"
                [class]="selectedCategory() === (cat.id + '') ? 'border-substackOrange bg-substackOrange text-white' : 'border-borderDark bg-cardBg hover:border-substackOrange text-gray-300'"
              >
                {{ getCategoryLabel(cat) }}
              </button>
            }
          </div>
        </div>

        <!-- Danh sách bài viết -->
        @if (loading()) {
          <div class="space-y-4">
            @for (n of [1, 2, 3]; track n) {
              <div class="bg-sidebarBg border border-borderDark rounded-2xl p-5 space-y-4 animate-pulse">
                <div class="flex items-center space-x-3">
                  <div class="w-10 h-10 bg-borderDark rounded-full"></div>
                  <div class="space-y-2 flex-1">
                    <div class="w-32 h-3 bg-borderDark rounded"></div>
                    <div class="w-20 h-2 bg-borderDark rounded"></div>
                  </div>
                </div>
                <div class="w-3/4 h-5 bg-borderDark rounded"></div>
                <div class="w-full h-16 bg-borderDark rounded"></div>
              </div>
            }
          </div>
        } @else if (errorMsg()) {
          <div class="bg-sidebarBg border border-rose-900/40 rounded-2xl p-8 text-center space-y-3">
            <i class="fa-solid fa-triangle-exclamation text-rose-500 text-3xl"></i>
            <h3 class="text-base font-bold text-white">{{ 'feed.error_title' | t:(isEn() ? 'Could not load posts' : 'Không thể tải danh sách bài viết') }}</h3>
            <p class="text-xs text-gray-400">{{ errorMsg() }}</p>
            <button type="button" (click)="loadFeed()" class="bg-substackOrange text-white text-xs px-4 py-2 rounded-lg">
              {{ 'common.retry' | t:(isEn() ? 'Retry' : 'Thử lại') }}
            </button>
          </div>
        } @else if (visiblePosts().length === 0) {
          <div class="bg-sidebarBg border border-borderDark rounded-2xl p-10 text-center space-y-3">
            <div class="w-14 h-14 bg-borderDark/60 text-gray-400 rounded-full flex items-center justify-center mx-auto text-2xl">
              <i class="fa-regular fa-folder-open"></i>
            </div>
            <h3 class="text-base font-bold text-white">
              {{
                feedMode() === 'following'
                  ? ('feed.empty_following_title' | t:(isEn() ? 'No posts from authors you follow yet' : 'Chưa có bài viết từ người bạn đang theo dõi'))
                  : ('feed.empty_topic_title' | t:(isEn() ? 'No posts in this section yet' : 'Chưa có bài viết nào ở mục này'))
              }}
            </h3>
            <button type="button" (click)="resetFilter()" class="bg-substackOrange text-white text-xs font-semibold px-4 py-2 rounded-xl shadow">
              {{ 'feed.explore_all' | t:(isEn() ? 'Explore all' : 'Khám phá tất cả') }}
            </button>
          </div>
        } @else {
          <div class="space-y-6">
            @for (post of visiblePosts(); track post.id) {
              <article class="bg-sidebarBg border border-borderDark hover:border-gray-600 rounded-2xl p-5 transition shadow-sm space-y-4">
                <!-- Header bài viết -->
                <div class="flex items-center justify-between gap-2">
                  <div class="flex items-center space-x-3 min-w-0 flex-1">
                    <a routerLink="/profile" [queryParams]="{ handle: post.author?.handle || 'author' }" class="flex-shrink-0">
                      <app-avatar [src]="post.author?.avatar_url" [name]="post.author?.display_name" [handle]="post.author?.handle" />
                    </a>
                    <div class="min-w-0">
                      <div class="flex items-center space-x-1.5 min-w-0">
                        <a routerLink="/profile" [queryParams]="{ handle: post.author?.handle || 'author' }" class="font-bold text-sm text-white hover:text-substackOrange transition truncate">
                          {{ post.author?.display_name || ((isEn() ? 'Author #' : 'Tác giả #') + post.author_id) }}
                        </a>
                        <span class="text-xs text-gray-500">•</span>
                        <span class="text-xs text-gray-400 truncate">&#64;{{ post.author?.handle || 'author' }}</span>
                      </div>
                      <span class="text-[11px] text-gray-500">{{ formatDate(post.published_at || post.created_at) }}</span>
                    </div>
                  </div>

                  <div class="flex items-center space-x-2 flex-shrink-0">
                    @if (!isSelf(post.author_id)) {
                      <button
                        type="button"
                        (click)="toggleFollow(post.author_id, post.author?.display_name)"
                        class="text-xs font-semibold px-3 py-1 rounded-full border transition whitespace-nowrap"
                        [class]="follows.isFollowing(post.author_id)
                          ? 'bg-substackOrange text-white border-substackOrange'
                          : 'bg-cardBg hover:bg-borderDark border-borderDark text-substackOrange'"
                      >
                        {{ follows.isFollowing(post.author_id) ? ('feed.following' | t:(isEn() ? 'Following' : 'Đang theo dõi')) : ('feed.follow' | t:(isEn() ? 'Follow' : 'Theo dõi')) }}
                      </button>
                    }

                    <div class="relative">
                      <button type="button" (click)="toggleMenu(post.id, $event)" class="text-gray-400 hover:text-white px-2 py-1.5 rounded-lg hover:bg-cardBg transition">
                        <i class="fa-solid fa-ellipsis"></i>
                      </button>
                      @if (openMenuPostId() === post.id) {
                        <div (click)="$event.stopPropagation()" class="absolute right-0 mt-1 w-48 bg-cardBg border border-borderDark rounded-xl shadow-xl py-1.5 z-30 text-xs">
                          <button type="button" (click)="openNoteModal(post)" class="w-full px-3.5 py-2 text-left text-gray-200 hover:bg-borderDark flex items-center space-x-2">
                            <i class="fa-regular fa-bookmark text-gray-400"></i>
                            <span>{{ 'feed.save_note' | t:(isEn() ? 'Save note' : 'Lưu ghi chú') }}</span>
                          </button>
                          <button type="button" (click)="copyPostLink(post.slug)" class="w-full px-3.5 py-2 text-left text-gray-200 hover:bg-borderDark flex items-center space-x-2">
                            <i class="fa-solid fa-link text-gray-400"></i>
                            <span>{{ 'feed.copy_link' | t:(isEn() ? 'Copy link' : 'Sao chép liên kết') }}</span>
                          </button>
                          <div class="border-t border-borderDark my-1"></div>
                          <button type="button" (click)="openReportModal('post', post.id)" class="w-full px-3.5 py-2 text-left text-rose-400 hover:bg-borderDark flex items-center space-x-2">
                            <i class="fa-regular fa-flag"></i>
                            <span>{{ 'feed.report_post' | t:(isEn() ? 'Report post' : 'Báo cáo bài viết') }}</span>
                          </button>
                        </div>
                      }
                    </div>
                  </div>
                </div>

                <!-- Nội dung tóm tắt -->
                <a [routerLink]="['/post', post.slug || post.id]" class="block space-y-2">
                  <h2 class="text-base sm:text-lg font-bold text-white hover:text-substackOrange transition leading-snug line-clamp-2">
                    {{ post.title || post.slug }}
                  </h2>
                  <p class="text-xs sm:text-sm text-gray-300 line-clamp-3 leading-relaxed">
                    {{ stripHtml(post.content || post.content_html) }}
                  </p>
                </a>

                @if (post.thumbnail_url || post.cover_image) {
                  <a [routerLink]="['/post', post.slug || post.id]" class="block rounded-xl overflow-hidden aspect-video max-h-72 border border-borderDark bg-darkBg">
                    <img [src]="post.thumbnail_url || post.cover_image" [alt]="post.title" referrerpolicy="no-referrer" class="w-full h-full object-cover hover:scale-[1.01] transition duration-300" />
                  </a>
                }

                <!-- Thanh tương tác -->
                <div class="pt-3 border-t border-borderDark flex items-center justify-between text-xs text-gray-400">
                  <div class="flex items-center space-x-3">
                    <button
                      type="button"
                      (click)="toggleLike(post)"
                      [disabled]="likingPosts()[post.id]"
                      class="flex items-center space-x-1.5 transition py-1 px-2.5 rounded-lg hover:bg-cardBg disabled:opacity-60"
                      [class.text-substackOrange]="post._liked"
                      [class.font-bold]="post._liked"
                    >
                      <i class="fa-thumbs-up" [class]="post._liked ? 'fa-solid' : 'fa-regular'"></i>
                      <span>{{ 'feed.like' | t:(isEn() ? 'Like' : 'Thích') }}</span>
                      <span class="font-bold ml-0.5 tabular-nums">{{ post._likesCount }}</span>
                    </button>

                    <button
                      type="button"
                      (click)="toggleComments(post.id)"
                      class="flex items-center space-x-1.5 transition py-1 px-2.5 rounded-lg"
                      [class]="expandedComments()[post.id]
                        ? 'text-white bg-cardBg font-semibold'
                        : 'hover:text-white hover:bg-cardBg'"
                    >
                      <i [class]="expandedComments()[post.id] ? 'fa-solid fa-comment text-substackOrange' : 'fa-regular fa-comment'"></i>
                      <span>{{ 'feed.comment' | t:(isEn() ? 'Comment' : 'Bình luận') }}</span>
                      <span class="font-bold ml-0.5 tabular-nums">{{ post._commentsCount }}</span>
                    </button>
                  </div>

                  <a [routerLink]="['/post', post.slug || post.id]" class="text-substackOrange hover:underline font-medium">
                    {{ 'feed.read_more' | t:(isEn() ? 'Read full post →' : 'Đọc toàn bộ →') }}
                  </a>
                </div>

                <!-- Khu vực bình luận nhanh -->
                @if (expandedComments()[post.id]) {
                  @let previewComments = getPreviewComments(post.id);
                  <div class="pt-4 border-t border-borderDark/70 space-y-4">
                    @if (auth.isLoggedIn()) {
                      <div class="flex items-center gap-2.5">
                        <app-avatar
                          [src]="auth.currentUser()?.avatar_url"
                          [name]="auth.currentUser()?.display_name"
                          [handle]="auth.currentUser()?.handle"
                          sizeClass="w-8 h-8"
                          textClass="text-[10px]"
                        />
                        <div class="flex-1 flex items-center gap-2 bg-darkBg border border-borderDark focus-within:border-substackOrange rounded-full pl-4 pr-1.5 py-1 transition">
                          <input
                            type="text"
                            [(ngModel)]="commentDrafts[post.id]"
                            (keydown.enter)="submitComment(post)"
                            [disabled]="sendingComment()[post.id]"
                            [placeholder]="'feed.comment_placeholder' | t:(isEn() ? 'Write a comment...' : 'Viết bình luận...')"
                            class="flex-1 min-w-0 bg-transparent text-xs sm:text-[13px] text-white placeholder-gray-500 focus:outline-none py-1"
                          />
                          <button
                            type="button"
                            (click)="submitComment(post)"
                            [disabled]="!(commentDrafts[post.id] || '').trim() || sendingComment()[post.id]"
                            class="bg-substackOrange hover:bg-substackOrangeHover disabled:opacity-35 disabled:hover:bg-substackOrange text-white text-xs font-semibold px-3.5 py-1.5 rounded-full transition flex-shrink-0"
                          >
                            @if (sendingComment()[post.id]) {
                              <i class="fa-solid fa-circle-notch fa-spin"></i>
                            } @else {
                              {{ 'common.send' | t:(isEn() ? 'Post' : 'Gửi') }}
                            }
                          </button>
                        </div>
                      </div>
                    } @else {
                      <div class="flex items-center justify-between gap-3 bg-darkBg/60 border border-borderDark/70 rounded-xl px-3.5 py-2.5 text-xs">
                        <span class="text-gray-400">
                          {{ isEn() ? 'Sign in to join the conversation.' : 'Đăng nhập để tham gia bình luận.' }}
                        </span>
                        <a
                          routerLink="/login"
                          class="text-substackOrange hover:underline font-semibold whitespace-nowrap flex-shrink-0"
                        >
                          {{ 'header.login' | t:(isEn() ? 'Sign in' : 'Đăng nhập') }}
                        </a>
                      </div>
                    }

                    @if (loadingComments()[post.id]) {
                      <div class="space-y-3 py-1">
                        @for (n of [1, 2]; track n) {
                          <div class="flex items-start gap-2.5 animate-pulse">
                            <div class="w-8 h-8 rounded-full bg-borderDark flex-shrink-0"></div>
                            <div class="flex-1 space-y-1.5 pt-0.5">
                              <div class="w-28 h-2.5 bg-borderDark rounded"></div>
                              <div class="w-3/4 h-3 bg-borderDark rounded"></div>
                            </div>
                          </div>
                        }
                      </div>
                    } @else if (commentsError()[post.id]) {
                      <div class="flex items-center justify-between text-xs text-gray-400 py-2">
                        <span>{{ isEn() ? 'Could not load comments.' : 'Không tải được bình luận.' }}</span>
                        <button type="button" (click)="fetchComments(post.id)" class="text-substackOrange hover:underline font-medium">
                          {{ 'common.retry' | t:(isEn() ? 'Retry' : 'Thử lại') }}
                        </button>
                      </div>
                    } @else if (previewComments.length === 0) {
                      <p class="text-xs text-gray-500 text-center py-2">
                        {{ isEn() ? 'No comments yet. Be the first to share your thoughts!' : 'Chưa có bình luận nào. Hãy là người đầu tiên chia sẻ!' }}
                      </p>
                    } @else {
                      <div class="divide-y divide-borderDark/50">
                        @for (c of previewComments; track c.id) {
                          <div class="group/cmt flex items-start gap-2.5 py-3 first:pt-1 last:pb-1">
                            @if (c.author?.handle) {
                              <a routerLink="/profile" [queryParams]="{ handle: c.author.handle }" class="flex-shrink-0 mt-0.5">
                                <app-avatar [src]="c.author?.avatar_url" [name]="c.author?.display_name" [handle]="c.author?.handle" sizeClass="w-8 h-8" textClass="text-[10px]" />
                              </a>
                            } @else {
                              <div class="flex-shrink-0 mt-0.5">
                                <app-avatar [src]="c.author?.avatar_url" [name]="c.author?.display_name" [handle]="c.author?.handle" sizeClass="w-8 h-8" textClass="text-[10px]" />
                              </div>
                            }

                            <div class="flex-1 min-w-0">
                              <div class="flex items-center justify-between gap-2">
                                <div class="flex items-center gap-1.5 min-w-0">
                                  @if (c.author?.handle) {
                                    <a
                                      routerLink="/profile"
                                      [queryParams]="{ handle: c.author.handle }"
                                      class="text-xs font-semibold text-white hover:text-substackOrange transition truncate"
                                    >
                                      {{ c.author?.display_name || (isEn() ? 'Reader' : 'Độc giả') }}
                                    </a>
                                  } @else {
                                    <span class="text-xs font-semibold text-white truncate">
                                      {{ c.author?.display_name || (isEn() ? 'Reader' : 'Độc giả') }}
                                    </span>
                                  }
                                  @if (formatRelativeTime(c.created_at)) {
                                    <span class="text-gray-600 text-[10px]">•</span>
                                    <span class="text-[11px] text-gray-500 flex-shrink-0">
                                      {{ formatRelativeTime(c.created_at) }}
                                    </span>
                                  }
                                </div>

                                @if (auth.isLoggedIn() && !isSelf(c.user_id ?? c.author_id ?? c.author?.id)) {
                                  <button
                                    type="button"
                                    (click)="openReportModal('comment', post.id, c.id)"
                                    [title]="isEn() ? 'Report comment' : 'Báo cáo bình luận'"
                                    class="text-gray-600 hover:text-rose-400 hover:bg-cardBg p-1 rounded-md transition flex-shrink-0 sm:opacity-0 sm:group-hover/cmt:opacity-100 focus-visible:opacity-100"
                                  >
                                    <i class="fa-regular fa-flag text-[11px]"></i>
                                  </button>
                                }
                              </div>

                              <p class="text-[13px] text-gray-200 leading-relaxed whitespace-pre-line break-words mt-0.5">
                                {{ c.content }}
                              </p>
                            </div>
                          </div>
                        }
                      </div>

                      @if (post._commentsCount > previewComments.length) {
                        <a
                          [routerLink]="['/post', post.slug || post.id]"
                          class="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-400 hover:text-substackOrange transition pt-1"
                        >
                          <span>
                            {{
                              isEn()
                                ? ('View all ' + post._commentsCount + ' comments')
                                : ('Xem tất cả ' + post._commentsCount + ' bình luận')
                            }}
                          </span>
                          <i class="fa-solid fa-arrow-right text-[10px]"></i>
                        </a>
                      }
                    }
                  </div>
                }
              </article>
            }

            <!-- Mốc tự động tải thêm khi cuộn tới cuối -->
            @if (hasMore()) {
              <div #scrollSentinel class="py-4 flex items-center justify-center text-xs text-gray-400">
                @if (loadingMore()) {
                  <span class="flex items-center gap-2">
                    <i class="fa-solid fa-circle-notch fa-spin text-substackOrange"></i>
                    <span>{{ 'feed.loading_more' | t:(isEn() ? 'Loading more posts...' : 'Đang tải thêm bài viết...') }}</span>
                  </span>
                } @else {
                  <span class="h-2 w-full"></span>
                }
              </div>
            } @else {
              <p class="text-center text-xs text-gray-500 py-4">{{ 'feed.end_of_feed' | t:(isEn() ? "You've reached the end." : 'Bạn đã xem hết bài viết.') }}</p>
            }
          </div>
        }
      </div>

      <!-- Cột phải: Đọc nhiều nhất & Tác giả đề xuất -->
      <aside class="w-80 flex-shrink-0 hidden lg:block sticky top-20 self-start space-y-6">
        <div class="relative">
          <span class="absolute inset-y-0 left-0 flex items-center pl-3 text-gray-400"><i class="fa-solid fa-magnifying-glass"></i></span>
          <input
            type="text"
            [(ngModel)]="sideSearch"
            (keydown.enter)="onSideSearch()"
            [placeholder]="'feed.search_posts' | t:(isEn() ? 'Search posts...' : 'Tìm kiếm bài viết...')"
            class="w-full bg-sidebarBg border border-borderDark rounded-xl pl-10 pr-4 py-2.5 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-substackOrange transition"
          />
        </div>

        <div class="bg-sidebarBg border border-borderDark rounded-2xl p-4 shadow-sm">
          <div class="flex items-center space-x-2 mb-3 border-b border-borderDark pb-2.5">
            <i class="fa-solid fa-fire text-substackOrange text-sm"></i>
            <h3 class="font-bold text-sm text-white">{{ 'feed.most_read' | t:(isEn() ? 'Most read' : 'Đọc nhiều nhất') }}</h3>
          </div>
          <div class="space-y-3.5">
            @for (p of popularPosts(); track p.id; let idx = $index) {
              <a [routerLink]="['/post', p.slug || p.id]" class="flex items-start space-x-3 group">
                <span class="text-base font-extrabold text-gray-600 group-hover:text-substackOrange transition">0{{ idx + 1 }}</span>
                <div class="flex-1 min-w-0">
                  <h4 class="text-xs font-semibold text-white group-hover:text-substackOrange transition line-clamp-2 leading-snug">{{ p.title }}</h4>
                  <span class="text-[10px] text-gray-500 mt-0.5 block tabular-nums">{{ getViews(p) }} {{ 'feed.views' | t:(isEn() ? 'views' : 'lượt xem') }}</span>
                </div>
              </a>
            } @empty {
              <p class="text-xs text-gray-500">{{ 'common.no_data' | t:(isEn() ? 'No data yet.' : 'Chưa có dữ liệu.') }}</p>
            }
          </div>
        </div>

        <!-- Gợi ý theo dõi -->
        <div class="bg-sidebarBg border border-borderDark rounded-2xl p-4 shadow-sm">
          <div class="flex items-center justify-between mb-3 border-b border-borderDark pb-2">
            <h3 class="font-bold text-sm text-white">{{ 'feed.suggested_authors' | t:(isEn() ? 'Suggested authors' : 'Tác giả đề xuất') }}</h3>
            @if (rankedSuggestedAuthors().length > 0) {
              <button
                type="button"
                (click)="openSuggestedModal()"
                class="text-[11px] font-semibold text-substackOrange hover:underline"
              >
                {{ isEn() ? 'See more' : 'Xem thêm' }}
              </button>
            }
          </div>
          <div class="space-y-3">
            @for (item of topThreeSuggested(); track item.user.id) {
              <div class="flex items-center justify-between gap-2.5">
                <a routerLink="/profile" [queryParams]="{ handle: item.user.handle }" class="flex items-center gap-2.5 min-w-0 flex-1">
                  <app-avatar [src]="item.user.avatar_url" [name]="item.user.display_name" [handle]="item.user.handle" sizeClass="w-9 h-9" textClass="text-[11px]" />
                  <div class="min-w-0 flex-1 leading-tight space-y-0.5">
                    <p class="text-xs font-semibold text-white truncate hover:underline">{{ item.user.handle }}</p>
                    <p class="text-[11px] text-gray-400 truncate">{{ item.user.display_name }}</p>
                    <p class="text-[10px] text-gray-500 truncate">{{ getSuggestionSubtitle(item.user) }}</p>
                  </div>
                </a>
                <button
                  type="button"
                  (click)="toggleFollow(item.user.id, item.user.display_name)"
                  class="text-[11px] font-semibold px-3 py-1.5 rounded-lg transition whitespace-nowrap flex-shrink-0"
                  [class]="follows.isFollowing(item.user.id)
                    ? 'bg-cardBg hover:bg-borderDark text-gray-200 border border-borderDark'
                    : 'bg-substackOrange hover:bg-substackOrangeHover text-white'"
                >
                  {{ follows.isFollowing(item.user.id) ? ('feed.following' | t:(isEn() ? 'Following' : 'Đang theo dõi')) : ('feed.follow' | t:(isEn() ? 'Follow' : 'Theo dõi')) }}
                </button>
              </div>
            } @empty {
              <p class="text-xs text-gray-500">
                {{ isEn() ? 'No suggestions available right now.' : 'Chưa có gợi ý phù hợp.' }}
              </p>
            }
          </div>
        </div>
      </aside>
    </div>

    <!-- Modal Xem thêm tác giả đề xuất -->
    @if (suggestedModalOpen()) {
      <div (click)="suggestedModalOpen.set(false)" class="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
        <div (click)="$event.stopPropagation()" class="bg-sidebarBg border border-borderDark rounded-2xl w-full max-w-md max-h-[80vh] flex flex-col shadow-2xl overflow-hidden">
          <div class="flex items-center justify-between px-5 pt-4 pb-3">
            <h3 class="text-base font-bold text-white">
              {{ isEn() ? 'Suggested' : 'Gợi ý' }}
            </h3>
            <button type="button" (click)="suggestedModalOpen.set(false)" class="text-gray-400 hover:text-white p-1">
              <i class="fa-solid fa-xmark"></i>
            </button>
          </div>

          <div class="flex-1 overflow-y-auto px-5 pb-5 space-y-3.5">
            @for (item of rankedSuggestedAuthors(); track item.user.id) {
              <div class="flex items-center justify-between gap-3">
                <a
                  routerLink="/profile"
                  [queryParams]="{ handle: item.user.handle }"
                  (click)="suggestedModalOpen.set(false)"
                  class="flex items-center gap-3 min-w-0 flex-1"
                >
                  <app-avatar
                    [src]="item.user.avatar_url"
                    [name]="item.user.display_name"
                    [handle]="item.user.handle"
                    sizeClass="w-11 h-11"
                    textClass="text-xs"
                  />
                  <div class="min-w-0 flex-1 leading-tight space-y-0.5">
                    <p class="text-sm font-semibold text-white truncate hover:underline">
                      {{ item.user.handle }}
                    </p>
                    <p class="text-xs text-gray-400 truncate">
                      {{ item.user.display_name }}
                    </p>
                    <p class="text-[11px] text-gray-500 truncate">
                      {{ getSuggestionSubtitle(item.user) }}
                    </p>
                  </div>
                </a>

                <button
                  type="button"
                  (click)="toggleFollowFromModal(item.user.id, item.user.display_name)"
                  class="text-xs font-semibold px-5 py-1.5 rounded-lg transition whitespace-nowrap flex-shrink-0"
                  [class]="follows.isFollowing(item.user.id)
                    ? 'bg-cardBg hover:bg-borderDark text-gray-200 border border-borderDark'
                    : 'bg-substackOrange hover:bg-substackOrangeHover text-white'"
                >
                  {{
                    follows.isFollowing(item.user.id)
                      ? ('feed.following' | t:(isEn() ? 'Following' : 'Đang theo dõi'))
                      : ('feed.follow' | t:(isEn() ? 'Follow' : 'Theo dõi'))
                  }}
                </button>
              </div>
            } @empty {
              <p class="py-8 text-center text-xs text-gray-500">
                {{ isEn() ? 'No suggestions available right now.' : 'Chưa có gợi ý phù hợp.' }}
              </p>
            }
          </div>
        </div>
      </div>
    }

    <!-- Modal Báo cáo -->
    @if (reportTarget()) {
      <div class="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
        <div class="bg-sidebarBg border border-borderDark rounded-2xl max-w-md w-full p-5 space-y-4 shadow-2xl">
          <div class="flex items-center justify-between border-b border-borderDark pb-3">
            <h3 class="text-sm font-bold text-white flex items-center space-x-2">
              <i class="fa-regular fa-flag text-rose-400"></i>
              <span>{{ reportTarget()!.type === 'comment' ? ('feed.report_comment' | t:(isEn() ? 'Report comment' : 'Báo cáo bình luận')) : ('feed.report_post' | t:(isEn() ? 'Report post' : 'Báo cáo bài viết')) }}</span>
            </h3>
            <button type="button" (click)="reportTarget.set(null)" class="text-gray-400 hover:text-white"><i class="fa-solid fa-xmark"></i></button>
          </div>
          <div class="space-y-3 text-xs">
            <textarea
              [(ngModel)]="reportReason"
              rows="3"
              [placeholder]="isEn() ? 'Describe the violation in detail...' : 'Mô tả chi tiết vi phạm...'"
              class="w-full bg-darkBg border border-borderDark rounded-xl p-3 text-white focus:outline-none focus:border-substackOrange"
            ></textarea>
            <div class="flex justify-end gap-2">
              <button type="button" (click)="reportTarget.set(null)" class="px-4 py-2 rounded-xl bg-cardBg border border-borderDark text-gray-300">{{ 'common.cancel' | t:(isEn() ? 'Cancel' : 'Hủy') }}</button>
              <button type="button" (click)="submitReport()" class="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold">{{ 'report.submit' | t:(isEn() ? 'Submit report' : 'Gửi báo cáo') }}</button>
            </div>
          </div>
        </div>
      </div>
    }

    <!-- Modal Lưu ghi chú vào My Notes -->
    @if (noteTargetPost()) {
      @let targetPost = noteTargetPost()!;
      <div class="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
        <div class="bg-sidebarBg border border-borderDark rounded-2xl w-full max-w-md p-5 space-y-4 shadow-2xl">
          <div class="flex items-center justify-between border-b border-borderDark pb-3">
            <h3 class="font-bold text-white text-sm">{{ 'feed.save_note_modal_title' | t:(isEn() ? 'Save note to My Notes' : 'Lưu ghi chú vào My Notes') }}</h3>
            <button type="button" (click)="noteTargetPost.set(null)" class="text-gray-400 hover:text-white"><i class="fa-solid fa-xmark"></i></button>
          </div>
          <div class="bg-darkBg border border-borderDark rounded-xl p-3 text-xs">
            <div class="text-[11px] text-substackOrange font-semibold">{{ 'feed.attached_post' | t:(isEn() ? 'Attached post' : 'Bài viết đính kèm') }}</div>
            <div class="font-bold text-white line-clamp-2">{{ targetPost.title }}</div>
          </div>
          <textarea
            [(ngModel)]="noteContent"
            rows="4"
            maxlength="280"
            [placeholder]="isEn() ? 'Write a note for this post (optional)...' : 'Viết ghi chú cho bài này (có thể để trống)...'"
            class="w-full bg-darkBg border border-borderDark rounded-xl p-3 text-xs text-white focus:outline-none focus:border-substackOrange"
          ></textarea>
          <input
            type="url"
            [(ngModel)]="noteImage"
            [placeholder]="isEn() ? 'Optional image URL (https://...)' : 'Link ảnh tùy chọn (https://...)'"
            class="w-full bg-darkBg border border-borderDark rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-substackOrange"
          />
          <div class="flex justify-end gap-2">
            <button type="button" (click)="noteTargetPost.set(null)" class="px-4 py-2 bg-cardBg text-gray-300 text-xs rounded-xl">{{ 'common.cancel' | t:(isEn() ? 'Cancel' : 'Hủy') }}</button>
            <button type="button" (click)="submitNote()" class="px-5 py-2 bg-substackOrange hover:bg-substackOrangeHover text-white text-xs font-semibold rounded-xl">{{ 'feed.save_to_my_notes' | t:(isEn() ? 'Save to My Notes' : 'Lưu vào My Notes') }}</button>
          </div>
        </div>
      </div>
    }
  `,
})
export class HomeComponent implements OnInit, OnDestroy {
  readonly auth = inject(AuthService);
  readonly follows = inject(FollowsService);
  private readonly homeRefresh = inject(HomeRefreshService);
  private readonly postsService = inject(PostsService);
  private readonly interactions = inject(InteractionsService);
  private readonly i18n = inject(I18nService);
  private readonly toast = inject(ToastService);
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly apiBase = `${environment.apiOrigin.replace(/\/+$/, '')}/api`;

  private readonly scrollSentinel = viewChild<ElementRef<HTMLElement>>('scrollSentinel');
  private readonly pageSize = 5;
  private lastLang = '';
  private lastRefreshCount = 0;
  private loadMoreTimer: ReturnType<typeof setTimeout> | null = null;
  private recheckTimer: ReturnType<typeof setTimeout> | null = null;

  isEn = computed(() => this.i18n.currentLang().trim().toLowerCase().slice(0, 2) === 'en');

  feedMode = signal<'for_you' | 'following'>('for_you');
  selectedCategory = signal<string>('all');
  categories = signal<any[]>([]);
  allPosts = signal<any[]>([]);
  rawSuggestedAuthors = signal<any[]>([]);
  private followedSnapshot = signal<Set<string>>(new Set());

  visibleCount = signal(this.pageSize);
  loading = signal(true);
  loadingMore = signal(false);
  errorMsg = signal('');

  suggestedModalOpen = signal(false);

  openMenuPostId = signal<any>(null);
  likingPosts = signal<Record<string, boolean>>({});
  expandedComments = signal<Record<string, boolean>>({});
  commentsByPost = signal<Record<string, any[]>>({});
  loadingComments = signal<Record<string, boolean>>({});
  sendingComment = signal<Record<string, boolean>>({});
  commentsError = signal<Record<string, boolean>>({});
  commentDrafts: Record<string, string> = {};

  reportTarget = signal<{ type: 'post' | 'comment'; postId: number; commentId?: number } | null>(null);
  reportReason = '';

  noteTargetPost = signal<any>(null);
  noteContent = '';
  noteImage = '';
  sideSearch = '';

  visiblePosts = computed(() => this.allPosts().slice(0, this.visibleCount()));
  hasMore = computed(() => this.visibleCount() < this.allPosts().length);
  popularPosts = computed(() =>
    [...this.allPosts()]
      .sort((a: any, b: any) => this.getViews(b) - this.getViews(a) || Number(b.id) - Number(a.id))
      .slice(0, 4)
  );

  private authorFeedStats = computed(() => {
    const map = new Map<string, { posts: number; categoryMatches: number; engagement: number }>();
    const selCat = this.selectedCategory();
    for (const p of this.allPosts()) {
      const key = this.getAuthorKey(p);
      if (!key) continue;
      const cur = map.get(key) || { posts: 0, categoryMatches: 0, engagement: 0 };
      cur.posts += 1;
      if (selCat !== 'all' && String(p.category_id) === selCat) {
        cur.categoryMatches += 1;
      }
      cur.engagement += (p._likesCount || 0) * 3 + (p._commentsCount || 0) * 5 + this.getViews(p) * 0.2;
      map.set(key, cur);
    }
    return map;
  });

  rankedSuggestedAuthors = computed<RankedAuthor[]>(() => {
    const followedSet = this.followedSnapshot();
    const feedStats = this.authorFeedStats();
    const seenIds = new Set<string>();

    const candidates: RankedAuthor[] = [];
    for (const u of this.rawSuggestedAuthors()) {
      if (!u || u.id == null || !u.handle) continue;
      const id = String(u.id);
      if (seenIds.has(id)) continue;
      seenIds.add(id);

      if (this.isSelf(u.id)) continue;
      if (u.banned_at || u.is_active === false) continue;
      if (followedSet.has(id)) continue;

      const feedStat = feedStats.get(id) || { posts: 0, categoryMatches: 0, engagement: 0 };
      const apiPosts = Number(u.posts_count ?? u.post_count ?? 0) || 0;
      const postsCount = Math.max(apiPosts, feedStat.posts);
      const followersCount = Number(u.followers_count ?? u.follower_count ?? 0) || 0;
      const isBlogger = Number(u.role_id) === 2;

      const postScore = Math.log1p(postsCount) * 10 + (postsCount > 0 ? 15 : 0);
      const feedLangScore = feedStat.posts > 0 ? 12 + Math.log1p(feedStat.engagement) * 4 : 0;
      const categoryScore = feedStat.categoryMatches > 0 ? 10 : 0;
      const followerScore = Math.log1p(followersCount) * 6;
      const roleScore = isBlogger ? 6 : 0;
      const profileScore = (u.avatar_url ? 3 : 0) + (String(u.bio || '').trim() ? 3 : 0);
      const score = postScore + feedLangScore + categoryScore + followerScore + roleScore + profileScore;

      candidates.push({
        user: u,
        score,
        postsCount,
        followersCount,
      });
    }

    candidates.sort(
      (a, b) =>
        b.score - a.score ||
        b.postsCount - a.postsCount ||
        b.followersCount - a.followersCount
    );
    return candidates;
  });

  topThreeSuggested = computed(() => this.rankedSuggestedAuthors().slice(0, 3));

  constructor() {
    this.lastRefreshCount = this.homeRefresh.count();

    effect(() => {
      const lang = this.i18n.currentLang();
      if (this.lastLang && lang !== this.lastLang) {
        this.lastLang = lang;
        untracked(() => this.loadFeed());
      }
    });

    effect(() => {
      const count = this.homeRefresh.count();
      if (count > this.lastRefreshCount) {
        this.lastRefreshCount = count;
        untracked(() => this.resetAndReloadHome());
      }
    });

    effect((onCleanup) => {
      const el = this.scrollSentinel()?.nativeElement;
      if (!el || typeof IntersectionObserver === 'undefined') return;

      const observer = new IntersectionObserver(
        (entries: IntersectionObserverEntry[]) => {
          if (entries.some((entry) => entry.isIntersecting)) {
            untracked(() => this.loadMore());
          }
        },
        { rootMargin: '250px 0px', threshold: 0 }
      );
      observer.observe(el);
      onCleanup(() => observer.disconnect());
    });
  }

  ngOnInit(): void {
    this.lastLang = this.i18n.currentLang();
    this.loadCategories();
    this.loadFeed();
    this.loadSuggestedAuthors();
  }

  ngOnDestroy(): void {
    this.clearTimers();
  }

  @HostListener('document:click')
  onDocumentClick(): void {
    if (this.openMenuPostId() !== null) {
      this.openMenuPostId.set(null);
    }
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.openMenuPostId.set(null);
    this.reportTarget.set(null);
    this.noteTargetPost.set(null);
    this.suggestedModalOpen.set(false);
  }

  private resetAndReloadHome(): void {
    this.openMenuPostId.set(null);
    this.expandedComments.set({});
    this.reportTarget.set(null);
    this.noteTargetPost.set(null);
    this.suggestedModalOpen.set(false);
    this.feedMode.set('for_you');
    this.selectedCategory.set('all');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    this.loadCategories();
    this.loadFeed();
    this.loadSuggestedAuthors();
  }

  async loadCategories(): Promise<void> {
    try {
      const res = await firstValueFrom(
        this.http.get<any>(`${this.apiBase}/categories?active=1&_t=${Date.now()}`)
      );
      const rows: any[] = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];
      const activeRows = rows.filter(
        (c: any) => c.is_active !== false && Number(c.is_active ?? 1) !== 0
      );
      this.categories.set(activeRows);

      // Nếu danh mục đang chọn vừa bị tạm ẩn -> tự quay về "Đề xuất cho bạn" (all)
      const cur = this.selectedCategory();
      if (cur !== 'all' && !activeRows.some((c: any) => String(c.id) === cur)) {
        this.selectedCategory.set('all');
        this.loadFeed();
      }
    } catch {}
  }

  loadFeed(retryWithoutSeen = false): void {
    this.clearTimers();
    this.loading.set(true);
    this.loadingMore.set(false);
    this.errorMsg.set('');
    this.visibleCount.set(this.pageSize);

    const seenState = this.readSeenState();
    const isForYou = this.feedMode() === 'for_you';
    const seenToSend =
      isForYou && !retryWithoutSeen ? seenState.ids.slice(-MAX_QUERY_SEEN) : [];

    this.postsService
      .getFeed({
        feed: this.feedMode(),
        lang: this.i18n.currentLang(),
        strictLang: true,
        seen: seenToSend.length > 0 ? seenToSend : undefined,
      })
      .subscribe({
        next: (res: any) => {
          let rows: any[] = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];

          if (rows.length === 0 && seenToSend.length > 0 && !retryWithoutSeen) {
            this.writeSeenState({ ids: [], lastTop: seenState.lastTop, updatedAt: Date.now() });
            this.loadFeed(true);
            return;
          }

          if (this.selectedCategory() !== 'all') {
            rows = rows.filter((p: any) => String(p.category_id) === this.selectedCategory());
          }

          const enriched = rows.map((p: any) => ({
            ...p,
            _liked: Boolean(p.stats?.user_reaction && p.stats.user_reaction !== 'none'),
            _likesCount: Number(p.stats?.reactions_count ?? p.reactions_count ?? p.like_count ?? 0),
            _commentsCount: Number(p.stats?.comments_count ?? p.comments_count ?? 0),
          }));

          const ordered = isForYou
            ? this.rankForYouPosts(enriched, seenState)
            : this.sortNewestFirst(enriched);

          this.allPosts.set(ordered);
          this.loading.set(false);

          if (isForYou && ordered.length > 0) {
            const unseenCount = ordered.filter((p: any) => !seenState.ids.includes(String(p.id))).length;
            this.markVisiblePostsAsSeen(true, unseenCount === 0);
          }

          this.follows.syncBatchStats(ordered.map((p: any) => p.author_id).filter(Boolean));
          this.scheduleViewportCheck();
        },
        error: (err: any) => {
          this.errorMsg.set(
            err?.message ||
              (this.isEn() ? 'Could not connect to the posts server.' : 'Không thể kết nối tới máy chủ bài viết.')
          );
          this.loading.set(false);
        },
      });
  }

  refreshFeed(): void {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    this.loadCategories();
    this.loadFeed();
    this.loadSuggestedAuthors();
  }

  async loadSuggestedAuthors(): Promise<void> {
    try {
      const res = await firstValueFrom(this.http.get<any>(`${this.apiBase}/users/suggested-authors?limit=30`));
      const list: any[] = Array.isArray(res?.data) ? res.data : [];
      try {
        await this.follows.syncBatchStats(list.map((u: any) => u.id));
      } catch {}
      this.followedSnapshot.set(
        new Set(
          list
            .filter((u: any) => this.follows.isFollowing(u.id))
            .map((u: any) => String(u.id))
        )
      );
      this.rawSuggestedAuthors.set(list);
    } catch {}
  }

  openSuggestedModal(): void {
    this.suggestedModalOpen.set(true);
  }

  getSuggestionSubtitle(user: any): string {
    const isEn = this.isEn();
    const rawMutuals =
      user?.mutual_followers ??
      user?.mutual_follower_names ??
      user?.followed_by ??
      [];

    if (typeof rawMutuals === 'string' && rawMutuals.trim()) {
      return isEn
        ? `Followed by ${rawMutuals.trim()}`
        : `Được theo dõi bởi ${rawMutuals.trim()}`;
    }

    if (Array.isArray(rawMutuals) && rawMutuals.length > 0) {
      const first =
        typeof rawMutuals[0] === 'string'
          ? rawMutuals[0]
          : rawMutuals[0]?.handle || rawMutuals[0]?.display_name || '';
      if (first) {
        const extra = rawMutuals.length - 1;
        if (extra > 0) {
          return isEn
            ? `Followed by ${first} + ${extra} more`
            : `Được theo dõi bởi ${first} và ${extra} người khác`;
        }
        return isEn ? `Followed by ${first}` : `Được theo dõi bởi ${first}`;
      }
    }

    return isEn ? 'Suggested for you' : 'Gợi ý cho bạn';
  }

  switchFeedMode(mode: 'for_you' | 'following'): void {
    if (this.feedMode() === mode) return;
    this.feedMode.set(mode);
    this.loadFeed();
  }

  selectCategory(catId: string): void {
    this.selectedCategory.set(catId);
    this.loadFeed();
  }

  resetFilter(): void {
    this.feedMode.set('for_you');
    this.selectedCategory.set('all');
    this.loadFeed();
  }

  loadMore(): void {
    if (this.loading() || this.loadingMore() || !this.hasMore()) return;
    this.loadingMore.set(true);
    this.loadMoreTimer = setTimeout(() => {
      this.visibleCount.update((c) => Math.min(c + this.pageSize, this.allPosts().length));
      if (this.feedMode() === 'for_you') {
        this.markVisiblePostsAsSeen(false, false);
      }
      this.loadingMore.set(false);
      this.scheduleViewportCheck();
    }, 200);
  }

  private scheduleViewportCheck(): void {
    if (!this.hasMore()) return;
    if (this.recheckTimer) clearTimeout(this.recheckTimer);
    this.recheckTimer = setTimeout(() => {
      const el = this.scrollSentinel()?.nativeElement;
      if (!el || !this.hasMore() || this.loadingMore()) return;
      const rect = el.getBoundingClientRect();
      if (rect.top <= window.innerHeight + 250) {
        this.loadMore();
      }
    }, 80);
  }

  private clearTimers(): void {
    if (this.loadMoreTimer) {
      clearTimeout(this.loadMoreTimer);
      this.loadMoreTimer = null;
    }
    if (this.recheckTimer) {
      clearTimeout(this.recheckTimer);
      this.recheckTimer = null;
    }
  }

  private getSeenStorageKey(): string {
    const lang = this.i18n.currentLang().slice(0, 2) || 'vi';
    return `substack_feed_seen_${this.feedMode()}_${lang}_${this.selectedCategory()}`;
  }

  private readSeenState(): FeedSeenState {
    try {
      const raw = localStorage.getItem(this.getSeenStorageKey());
      if (!raw) return { ids: [], lastTop: [], updatedAt: Date.now() };
      const parsed = JSON.parse(raw);
      const updatedAt = Number(parsed?.updatedAt || 0);
      if (!updatedAt || Date.now() - updatedAt > SEEN_TTL_MS) {
        return { ids: [], lastTop: [], updatedAt: Date.now() };
      }
      return {
        ids: Array.isArray(parsed?.ids) ? parsed.ids.map(String) : [],
        lastTop: Array.isArray(parsed?.lastTop) ? parsed.lastTop.map(String) : [],
        updatedAt,
      };
    } catch {
      return { ids: [], lastTop: [], updatedAt: Date.now() };
    }
  }

  private writeSeenState(state: FeedSeenState): void {
    try {
      localStorage.setItem(this.getSeenStorageKey(), JSON.stringify(state));
    } catch {}
  }

  private markVisiblePostsAsSeen(isInitialLoad: boolean, resetCycle: boolean): void {
    const currentVisibleIds = this.visiblePosts().map((p: any) => String(p.id));
    if (currentVisibleIds.length === 0) return;

    const prev = this.readSeenState();
    const baseIds = resetCycle ? [] : prev.ids;
    const mergedIds = Array.from(new Set([...baseIds, ...currentVisibleIds])).slice(-MAX_STORED_SEEN);

    this.writeSeenState({
      ids: mergedIds,
      lastTop: isInitialLoad ? currentVisibleIds.slice(0, this.pageSize) : prev.lastTop,
      updatedAt: Date.now(),
    });
  }

  private rankForYouPosts(posts: any[], seenState: FeedSeenState): any[] {
    const allSeen = seenState.ids.length > 0 && posts.every((p: any) => seenState.ids.includes(String(p.id)));
    const seenSet = allSeen ? new Set<string>() : new Set(seenState.ids);
    const lastTopSet = new Set(seenState.lastTop);
    const now = Date.now();

    const scored = posts.map((post: any) => {
      const id = String(post.id);
      const ts = new Date(post.published_at || post.created_at || 0).getTime();
      const ageHours = Number.isNaN(ts) || ts <= 0 ? 24 * 30 : Math.max(0, (now - ts) / 3600000);

      const recencyScore = 40 * Math.exp(-ageHours / (24 * 14));
      const rawEng = post._likesCount * 3 + post._commentsCount * 5 + this.getViews(post) * 0.2;
      const engagementScore = Math.log1p(Math.max(0, rawEng)) * 6;
      const followBoost = this.follows.isFollowing(post.author_id) ? 8 : 0;
      const seenBoost = !seenSet.has(id) ? 25 : 0;
      const repeatTopPenalty = lastTopSet.has(id) ? -18 : 0;
      const jitter = Math.random() * 14;

      return {
        post,
        score: recencyScore + engagementScore + followBoost + seenBoost + repeatTopPenalty + jitter,
      };
    });

    scored.sort((a, b) => b.score - a.score);
    return this.diversifyAuthors(scored.map((x) => x.post));
  }

  private sortNewestFirst(posts: any[]): any[] {
    return [...posts].sort((a: any, b: any) => {
      const ta = new Date(a.published_at || a.created_at || 0).getTime();
      const tb = new Date(b.published_at || b.created_at || 0).getTime();
      return tb - ta;
    });
  }

  private getAuthorKey(post: any): string {
    const raw = post?.author_id ?? post?.author?.id ?? post?.author?.handle ?? '';
    return raw === '' || raw === null || raw === undefined ? '' : String(raw);
  }

  private diversifyAuthors(posts: any[]): any[] {
    const remaining = [...posts];
    const result: any[] = [];
    let lastAuthor = '';

    while (remaining.length > 0) {
      let pickIdx = 0;
      if (lastAuthor) {
        const limit = Math.min(remaining.length, 6);
        for (let i = 0; i < limit; i++) {
          const key = this.getAuthorKey(remaining[i]);
          if (key && key !== lastAuthor) {
            pickIdx = i;
            break;
          }
        }
      }
      const [picked] = remaining.splice(pickIdx, 1);
      result.push(picked);
      lastAuthor = this.getAuthorKey(picked);
    }

    return result;
  }

  toggleMenu(postId: any, event: MouseEvent): void {
    event.stopPropagation();
    this.openMenuPostId.update((cur) => (cur === postId ? null : postId));
  }

  isSelf(authorId: any): boolean {
    const me = this.auth.currentUser();
    if (!me || authorId == null || authorId === '') return false;
    return String(me.id) === String(authorId);
  }

  async toggleFollowFromModal(authorId: any, authorName?: string): Promise<void> {
    if (!this.auth.isLoggedIn()) {
      this.suggestedModalOpen.set(false);
      this.router.navigate(['/login']);
      return;
    }
    await this.toggleFollow(authorId, authorName);
  }

  async toggleFollow(authorId: any, authorName?: string): Promise<void> {
    if (!this.auth.isLoggedIn()) {
      this.router.navigate(['/login']);
      return;
    }
    const isEn = this.isEn();
    const name = authorName || (isEn ? 'author' : 'tác giả');
    try {
      const res = await this.follows.toggle(authorId);
      this.toast.show(
        isEn
          ? (res.is_following ? `Followed ${name}.` : `Unfollowed ${name}.`)
          : (res.is_following ? `Đã theo dõi ${name}.` : `Đã bỏ theo dõi ${name}.`),
        res.is_following ? 'success' : 'info'
      );
      if (this.feedMode() === 'following' && !res.is_following) this.loadFeed();
    } catch (err: any) {
      this.toast.show(
        err?.message || (isEn ? 'Could not update follow status.' : 'Không thể cập nhật theo dõi.'),
        'error'
      );
    }
  }

  private patchPost(
    postId: any,
    patch: Record<string, any> | ((current: any) => Record<string, any>)
  ): void {
    const id = String(postId);
    this.allPosts.update((list) =>
      list.map((p: any) => {
        if (String(p.id) !== id) return p;
        const delta = typeof patch === 'function' ? patch(p) : patch;
        return {
          ...p,
          ...delta,
          ...(delta['stats'] ? { stats: { ...(p.stats || {}), ...delta['stats'] } } : {}),
        };
      })
    );
  }

  private resolveLikedState(res: any, prevLiked: boolean): boolean {
    const data: any = res?.data ?? res ?? {};
    const rawReaction =
      data.my_reaction !== undefined
        ? data.my_reaction
        : data.user_reaction !== undefined
          ? data.user_reaction
          : undefined;

    if (rawReaction !== undefined) {
      if (
        rawReaction === null ||
        rawReaction === false ||
        rawReaction === 0 ||
        rawReaction === '' ||
        rawReaction === 'none'
      ) {
        return false;
      }
      return true;
    }

    const action = res?.action ?? data?.action;
    if (action === 'added' || action === 'created') return true;
    if (action === 'removed' || action === 'deleted') return false;

    if (typeof data.is_liked === 'boolean') return data.is_liked;
    if (typeof data.liked === 'boolean') return data.liked;

    return !prevLiked;
  }

  async toggleLike(post: any): Promise<void> {
    if (!this.auth.isLoggedIn()) {
      this.router.navigate(['/login']);
      return;
    }

    const key = String(post.id);
    if (this.likingPosts()[key]) return;

    const prevLiked = Boolean(post._liked);
    const prevCount = Math.max(0, Number(post._likesCount) || 0);
    const optimisticLiked = !prevLiked;
    const optimisticCount = Math.max(0, prevCount + (optimisticLiked ? 1 : -1));

    this.likingPosts.update((m) => ({ ...m, [key]: true }));
    this.patchPost(post.id, {
      _liked: optimisticLiked,
      _likesCount: optimisticCount,
      stats: {
        user_reaction: optimisticLiked ? 'like' : null,
        reactions_count: optimisticCount,
      },
    });

    try {
      const res: any = await this.interactions.toggleReaction(post.id, 'like');
      const data: any = res?.data ?? res ?? {};
      const nextLiked = this.resolveLikedState(res, prevLiked);
      const rawTotal =
        data.total ??
        data.reactions_count ??
        data.like_count ??
        res?.total ??
        res?.reactions_count;
      const hasValidTotal =
        rawTotal !== null &&
        rawTotal !== undefined &&
        rawTotal !== '' &&
        Number.isFinite(Number(rawTotal));
      const nextCount = hasValidTotal
        ? Math.max(0, Number(rawTotal))
        : Math.max(0, prevCount + (nextLiked ? 1 : -1));

      this.patchPost(post.id, {
        _liked: nextLiked,
        _likesCount: nextCount,
        stats: {
          user_reaction: nextLiked ? 'like' : null,
          reactions_count: nextCount,
        },
      });
    } catch (err: any) {
      this.patchPost(post.id, {
        _liked: prevLiked,
        _likesCount: prevCount,
        stats: {
          user_reaction: prevLiked ? 'like' : null,
          reactions_count: prevCount,
        },
      });
      this.toast.show(
        err?.message || (this.isEn() ? 'Could not update reaction.' : 'Lỗi thả cảm xúc.'),
        'error'
      );
    } finally {
      this.likingPosts.update((m) => ({ ...m, [key]: false }));
    }
  }

  getPreviewComments(postId: any): any[] {
    return (this.commentsByPost()[postId] || []).slice(0, 3);
  }

  async toggleComments(postId: any): Promise<void> {
    const open = !this.expandedComments()[postId];
    this.expandedComments.update((m) => ({ ...m, [postId]: open }));
    if (open) {
      await this.fetchComments(postId);
    }
  }

  async fetchComments(postId: any): Promise<void> {
    this.loadingComments.update((m) => ({ ...m, [postId]: true }));
    this.commentsError.update((m) => ({ ...m, [postId]: false }));
    try {
      const res = await this.interactions.getComments(postId);
      const rows = Array.isArray(res?.data) ? res.data : [];
      const sorted = [...rows].sort(
        (a: any, b: any) =>
          new Date(b?.created_at || 0).getTime() - new Date(a?.created_at || 0).getTime() ||
          Number(b?.id || 0) - Number(a?.id || 0)
      );
      this.commentsByPost.update((m) => ({ ...m, [postId]: sorted }));
    } catch {
      this.commentsError.update((m) => ({ ...m, [postId]: true }));
    } finally {
      this.loadingComments.update((m) => ({ ...m, [postId]: false }));
    }
  }

  async submitComment(post: any): Promise<void> {
    if (!this.auth.isLoggedIn()) {
      this.router.navigate(['/login']);
      return;
    }
    const content = (this.commentDrafts[post.id] || '').trim();
    if (!content || this.sendingComment()[post.id]) return;

    this.sendingComment.update((m) => ({ ...m, [post.id]: true }));
    try {
      const res = await this.interactions.createComment(post.id, content);
      this.commentDrafts[post.id] = '';
      const raw = res?.data;
      const newCmt = {
        ...(raw || {}),
        id: raw?.id ?? Date.now(),
        content: raw?.content ?? content,
        user_id: raw?.user_id ?? this.auth.currentUser()?.id,
        author: raw?.author || this.auth.currentUser(),
        created_at: raw?.created_at || new Date().toISOString(),
      };
      this.commentsByPost.update((m) => ({ ...m, [post.id]: [newCmt, ...(m[post.id] || [])] }));
      this.patchPost(post.id, (p) => {
        const nextCount = (Number(p._commentsCount) || 0) + 1;
        return {
          _commentsCount: nextCount,
          stats: { comments_count: nextCount },
        };
      });
      this.toast.show(this.isEn() ? 'Comment posted.' : 'Đã gửi bình luận.', 'success');
    } catch (err: any) {
      this.toast.show(
        err?.message || (this.isEn() ? 'Could not post comment.' : 'Lỗi gửi bình luận.'),
        'error'
      );
    } finally {
      this.sendingComment.update((m) => ({ ...m, [post.id]: false }));
    }
  }

  openReportModal(type: 'post' | 'comment', postId: number, commentId?: number): void {
    this.openMenuPostId.set(null);
    if (!this.auth.isLoggedIn()) {
      this.router.navigate(['/login']);
      return;
    }
    this.reportReason = this.isEn()
      ? 'Spam or unauthorized advertising'
      : 'Nội dung spam hoặc quảng cáo trái phép';
    this.reportTarget.set({ type, postId, commentId });
  }

  async submitReport(): Promise<void> {
    const target = this.reportTarget();
    if (!target || !this.reportReason.trim()) return;
    try {
      await this.interactions.createReport({
        target_type: target.type,
        target_id: target.type === 'comment' ? Number(target.commentId) : Number(target.postId),
        post_id: target.postId,
        comment_id: target.commentId ?? null,
        reason: this.reportReason.trim(),
      });
      this.reportTarget.set(null);
      this.toast.show(
        this.isEn() ? 'Report submitted to administrators.' : 'Đã gửi báo cáo vi phạm cho quản trị viên.',
        'success'
      );
    } catch (err: any) {
      this.toast.show(
        err?.message || (this.isEn() ? 'Could not submit report.' : 'Không thể gửi báo cáo.'),
        'error'
      );
    }
  }

  openNoteModal(post: any): void {
    this.openMenuPostId.set(null);
    if (!this.auth.isLoggedIn()) {
      this.router.navigate(['/login']);
      return;
    }
    this.noteTargetPost.set(post);
    this.noteContent = '';
    this.noteImage = '';
  }

  async submitNote(): Promise<void> {
    const post = this.noteTargetPost();
    if (!post) return;
    try {
      await firstValueFrom(
        this.http.post(`${this.apiBase}/notes`, {
          content: this.noteContent.trim(),
          image_url: this.noteImage.trim() || null,
          source_post: {
            id: post.id,
            title: post.title || '',
            slug: post.slug || '',
            author_name: post.author?.display_name || '',
          },
        })
      );
      this.noteTargetPost.set(null);
      this.toast.show(
        this.isEn() ? 'Saved to My Notes.' : 'Đã lưu ghi chú vào My Notes.',
        'success'
      );
    } catch (err: any) {
      this.toast.show(
        err?.error?.message || (this.isEn() ? 'Could not save note.' : 'Không lưu được ghi chú.'),
        'error'
      );
    }
  }

  copyPostLink(slug: string): void {
    this.openMenuPostId.set(null);
    const url = `${window.location.origin}/post/${encodeURIComponent(slug || '')}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    this.toast.show(
      this.isEn() ? 'Post link copied.' : 'Đã sao chép liên kết bài viết.',
      'info'
    );
  }

  onSideSearch(): void {
    this.router.navigate(['/search'], { queryParams: { q: this.sideSearch.trim() } });
  }

  private normalizeSlug(v = ''): string {
    return String(v)
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
  }

  getCategoryLabel(cat: any): string {
    if (!cat) return '';
    if (this.isEn()) {
      if (cat.name_en) return String(cat.name_en);
      return (
        CATEGORY_EN_MAP[this.normalizeSlug(cat.slug || '')] ||
        CATEGORY_EN_MAP[this.normalizeSlug(cat.name || '')] ||
        String(cat.name || cat.slug || '')
      );
    }
    return String(cat.name_vi || cat.name || cat.slug || '');
  }

  getViews(post: any): number {
    return Number(post?.stats?.views_count ?? post?.views_count ?? post?.view_count ?? post?.views ?? 0) || 0;
  }

  stripHtml(html: unknown): string {
    return String(html || '').replace(/<[^>]*>?/gm, '');
  }

  formatRelativeTime(dateStr?: string): string {
    if (!dateStr) return '';
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return '';
    const diffSec = Math.floor((Date.now() - d.getTime()) / 1000);
    const en = this.isEn();
    if (diffSec < 60) return en ? 'Just now' : 'Vừa xong';
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return en ? `${diffMin}m` : `${diffMin} phút`;
    const diffHour = Math.floor(diffMin / 60);
    if (diffHour < 24) return en ? `${diffHour}h` : `${diffHour} giờ`;
    const diffDay = Math.floor(diffHour / 24);
    if (diffDay < 7) return en ? `${diffDay}d` : `${diffDay} ngày`;
    return this.formatDate(dateStr);
  }

  formatDate(dateStr: string): string {
    if (!dateStr) return '';
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
  }
}