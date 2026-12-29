import { CommonModule, isPlatformBrowser } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import {
  Component,
  ElementRef,
  OnDestroy,
  OnInit,
  PLATFORM_ID,
  ViewChild,
  effect,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { API_ORIGIN } from '../../core/api-origin.token';
import { AuthSessionService } from '../../core/auth-session.service';
import { I18nService } from '../../core/i18n.service';
import { LayoutStateService } from '../../core/layout-state.service';
import { PostsApiService } from '../../core/posts-api.service';
import { SanitizeService } from '../../core/sanitize.service';
import { ToastService } from '../../core/toast.service';
import { TranslatePipe } from '../../core/translate.pipe';
import { ViewsService } from '../../core/views.service';

interface CategoryItem {
  id?: number | string;
  slug?: string;
  name?: string;
  name_vi?: string;
  name_en?: string;
  label_en?: string;
  is_active?: number | boolean;
  post_count?: number;
}

interface AuthorInfo {
  id?: number | string;
  handle?: string;
  display_name?: string;
  avatar_url?: string | null;
  posts_count?: number;
  followers_count?: number;
}

interface FeedPost {
  id: number | string;
  slug?: string;
  title?: string;
  content?: string;
  content_html?: string;
  thumbnail_url?: string;
  cover_image?: string;
  category_id?: number | string;
  category_slug?: string;
  category?: { slug?: string };
  author_id?: number | string;
  published_at?: string;
  created_at?: string;
  lang?: string;
  language?: string;
  locale?: string;
  author?: AuthorInfo;
  stats?: {
    views_count?: number;
    comments_count?: number;
    reactions_count?: number;
    user_reaction?: boolean;
  };
  comments_count?: number;
  reactions_count?: number;
  like_count?: number;
  [key: string]: unknown;
}

interface InlineComment {
  id: number | string;
  content: string;
  author?: AuthorInfo;
}

const POSTS_PER_PAGE = 5;
const SUGGESTED_PAGE_SIZE = 8;
const SAVED_POSTS_KEY = 'saved_post_ids';
const FEED_SEEN_KEY = 'feed_seen_post_ids';
const NOTES_STORAGE_KEY = 'substack_demo_notes_v1';
const INTERESTS_STORAGE_KEY = 'interest_category_ids';
const PREFERRED_CATEGORY_IDS_KEY = 'preferred_category_ids';
const CACHE_TTL_MS = 60_000;

const FALLBACK_CATEGORIES: CategoryItem[] = [
  { id: 1, slug: 'cong-nghe-phan-mem', name: 'Công nghệ & Phần mềm', name_en: 'Technology & Software' },
  { id: 2, slug: 'tri-tue-nhan-tao', name: 'Trí tuệ nhân tạo (AI)', name_en: 'Artificial Intelligence (AI)' },
  { id: 3, slug: 'kinh-doanh-startup', name: 'Kinh doanh & Startup', name_en: 'Business & Startup' },
  { id: 4, slug: 'tai-chinh-ca-nhan', name: 'Tài chính cá nhân', name_en: 'Personal Finance' },
  { id: 5, slug: 'thiet-ke-ui-ux', name: 'Thiết kế UI/UX', name_en: 'UI/UX Design' },
  { id: 6, slug: 'van-hoa-doi-song', name: 'Văn hóa & Đời sống', name_en: 'Culture & Lifestyle' },
];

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
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, TranslatePipe],
  template: `
    <div class="flex flex-1 max-w-7xl mx-auto w-full">
      <main class="flex-1 px-3 sm:px-6 py-4 max-w-2xl mx-auto w-full">
        <!-- Guest Banner -->
        @if (!layout.isLoggedIn()) {
          <div class="bg-gradient-to-r from-[#0e4a3a] via-[#0c5646] to-[#0b443e] border border-emerald-700/30 rounded-2xl p-5 sm:p-6 text-center text-white mb-5 shadow-xl">
            <h2 class="text-xl sm:text-2xl font-bold mb-2">
              {{ 'feed.guest_title' | t:undefined:(i18n.currentLang() === 'en' ? 'Discover independent perspectives & deep knowledge' : 'Khám phá góc nhìn độc lập & tri thức chuyên sâu') }}
            </h2>
            <p class="text-xs sm:text-sm text-emerald-100/90 max-w-md mx-auto mb-4">
              {{ 'feed.guest_desc' | t:undefined:(i18n.currentLang() === 'en' ? 'Join the community of writers and readers to follow quality articles.' : 'Tham gia cộng đồng tác giả và độc giả để theo dõi các bài viết chất lượng.') }}
            </p>
            <div class="flex items-center justify-center gap-3">
              <a routerLink="/register" class="bg-substackOrange hover:bg-substackOrangeHover text-white font-medium px-5 py-2 rounded-full transition shadow text-sm">
                {{ 'feed.start_writing' | t:undefined:(i18n.currentLang() === 'en' ? 'Start writing on Substack' : 'Bắt đầu viết trên Substack') }}
              </a>
              <button type="button" (click)="layout.openAuthModal()" class="bg-[#1b1b1b]/90 hover:bg-[#242424] text-white font-medium px-5 py-2 rounded-full transition border border-[#2f2f2f] text-sm">
                {{ 'auth.signin' | t:undefined:(i18n.currentLang() === 'en' ? 'Sign in' : 'Đăng nhập') }}
              </button>
            </div>
          </div>
        }

        <!-- Quick Create Box -->
        @if (layout.canCompose()) {
          <div class="bg-[#171717] border border-[#262626] rounded-2xl p-3.5 mb-5 flex items-center space-x-3 shadow">
            <div class="w-9 h-9 rounded-full bg-[#222222] border border-[#2e2e2e] text-gray-200 font-bold text-xs flex items-center justify-center flex-shrink-0 overflow-hidden">
              @if (layout.currentUser()?.avatar_url) {
                <img [src]="layout.currentUser()?.avatar_url" alt="Avatar" class="w-full h-full object-cover" />
              } @else {
                {{ layout.getInitials(layout.currentUser()?.display_name || layout.currentUser()?.handle) }}
              }
            </div>
            <a
              routerLink="/post-editor"
              [queryParams]="{ new: 'true' }"
              class="flex-1 bg-[#121212] border border-[#262626] hover:border-gray-500 rounded-full px-4 py-2 text-gray-400 text-xs sm:text-sm transition"
            >
              {{ 'feed.composer_placeholder' | t:undefined:(i18n.currentLang() === 'en' ? 'What do you want to share with the community today?' : 'Hôm nay bạn muốn chia sẻ điều gì đến cộng đồng?') }}
            </a>
            <a
              routerLink="/post-editor"
              [queryParams]="{ new: 'true' }"
              class="bg-substackOrange hover:bg-substackOrangeHover text-white p-2 sm:px-3 sm:py-2 rounded-full transition text-xs flex items-center space-x-1"
            >
              <i class="fa-solid fa-pen"></i>
              <span class="hidden sm:inline">{{ 'feed.compose' | t:undefined:(i18n.currentLang() === 'en' ? 'Compose' : 'Soạn thảo') }}</span>
            </a>
          </div>
        }

        <!-- Feed Mode & Category Filter -->
        <div class="mb-4 space-y-2.5">
          @if (layout.isLoggedIn()) {
            <div class="flex items-center gap-2 text-xs">
              <button
                type="button"
                (click)="switchFeedMode('for_you')"
                class="px-4 py-1.5 rounded-full font-semibold transition"
                [class.bg-substackOrange]="feedMode() === 'for_you'"
                [class.text-white]="feedMode() === 'for_you'"
                [class.bg-[#1d1d1d]]="feedMode() !== 'for_you'"
                [class.text-gray-300]="feedMode() !== 'for_you'"
                [class.border]="feedMode() !== 'for_you'"
                [class.border-[#2a2a2a]]="feedMode() !== 'for_you'"
              >
                {{ 'feed.for_you' | t:undefined:(i18n.currentLang() === 'en' ? 'For you' : 'Đề xuất cho bạn') }}
              </button>
              <button
                type="button"
                (click)="switchFeedMode('following')"
                class="px-4 py-1.5 rounded-full font-semibold transition"
                [class.bg-substackOrange]="feedMode() === 'following'"
                [class.text-white]="feedMode() === 'following'"
                [class.bg-[#1d1d1d]]="feedMode() !== 'following'"
                [class.text-gray-300]="feedMode() !== 'following'"
                [class.border]="feedMode() !== 'following'"
                [class.border-[#2a2a2a]]="feedMode() !== 'following'"
              >
                {{ 'feed.following_feed' | t:undefined:(i18n.currentLang() === 'en' ? 'Following' : 'Đang theo dõi') }}
              </button>
            </div>
          }

          <div class="flex items-center justify-between">
            <span class="text-xs font-semibold uppercase tracking-wider text-gray-400">
              {{ 'feed.topics_title' | t:undefined:(i18n.currentLang() === 'en' ? 'Topics of interest:' : 'Chủ đề quan tâm:') }}
            </span>
            <a routerLink="/search" class="text-xs text-substackOrange hover:underline">
              {{ 'feed.all_categories' | t:undefined:(i18n.currentLang() === 'en' ? 'All categories' : 'Tất cả danh mục') }}
            </a>
          </div>

          <div class="flex space-x-2 overflow-x-auto pb-2 scrollbar-none text-xs">
            <button
              type="button"
              (click)="filterByCategory('all')"
              class="px-3.5 py-1.5 rounded-full border font-medium whitespace-nowrap transition"
              [class.border-substackOrange]="selectedCategory() === 'all'"
              [class.bg-substackOrange]="selectedCategory() === 'all'"
              [class.text-white]="selectedCategory() === 'all'"
              [class.border-[#2a2a2a]]="selectedCategory() !== 'all'"
              [class.bg-[#1d1d1d]]="selectedCategory() !== 'all'"
              [class.text-gray-300]="selectedCategory() !== 'all'"
            >
              {{ 'feed.for_you' | t:undefined:(i18n.currentLang() === 'en' ? 'For you' : 'Đề xuất cho bạn') }}
            </button>
            @for (cat of categories(); track cat.id ?? cat.slug ?? cat.name) {
              @let key = catKey(cat);
              <button
                type="button"
                (click)="filterByCategory(key)"
                class="px-3.5 py-1.5 rounded-full border font-medium whitespace-nowrap transition"
                [class.border-substackOrange]="selectedCategory() === key"
                [class.bg-substackOrange]="selectedCategory() === key"
                [class.text-white]="selectedCategory() === key"
                [class.border-[#2a2a2a]]="selectedCategory() !== key"
                [class.bg-[#1d1d1d]]="selectedCategory() !== key"
                [class.text-gray-300]="selectedCategory() !== key"
              >
                {{ categoryLabel(cat) }}
              </button>
            }
          </div>
        </div>

        <!-- Feed List -->
        @if (loadingFeed()) {
          <div class="space-y-4">
            @for (_ of [1, 2, 3]; track $index) {
              <div class="bg-[#171717] border border-[#262626] rounded-2xl p-4 space-y-3 animate-pulse">
                <div class="flex items-center space-x-3">
                  <div class="w-10 h-10 bg-[#262626] rounded-full"></div>
                  <div class="space-y-2 flex-1">
                    <div class="w-32 h-3 bg-[#262626] rounded"></div>
                    <div class="w-20 h-2 bg-[#262626] rounded"></div>
                  </div>
                </div>
                <div class="w-3/4 h-5 bg-[#262626] rounded"></div>
                <div class="w-full h-16 bg-[#262626] rounded"></div>
              </div>
            }
          </div>
        } @else if (feedError()) {
          <div class="bg-[#171717] border border-rose-900/40 rounded-2xl p-8 text-center space-y-3">
            <i class="fa-solid fa-triangle-exclamation text-rose-500 text-3xl"></i>
            <h3 class="text-base font-bold text-white">{{ 'feed.error_title' | t:undefined:(i18n.currentLang() === 'en' ? 'Failed to load posts' : 'Không thể tải danh sách bài viết') }}</h3>
            <p class="text-xs text-gray-400">{{ feedError() }}</p>
            <button type="button" (click)="fetchHomeFeed(true)" class="bg-substackOrange text-white text-xs px-4 py-2 rounded-lg">
              {{ 'common.retry' | t:undefined:(i18n.currentLang() === 'en' ? 'Retry' : 'Thử lại') }}
            </button>
          </div>
        } @else if (visiblePosts().length === 0) {
          <div class="bg-[#171717] border border-[#262626] rounded-2xl p-10 text-center space-y-3">
            <div class="w-14 h-14 bg-[#242424] text-gray-400 rounded-full flex items-center justify-center mx-auto text-2xl">
              <i class="fa-regular fa-folder-open"></i>
            </div>
            <h3 class="text-base font-bold text-white">
              {{ feedMode() === 'following'
                ? ('feed.empty_following_title' | t:undefined:(i18n.currentLang() === 'en' ? 'No posts from authors you follow yet' : 'Chưa có bài viết từ người bạn đang theo dõi'))
                : ('feed.empty_topic_title' | t:undefined:(i18n.currentLang() === 'en' ? 'No posts in this category yet' : 'Chưa có bài viết nào ở mục này')) }}
            </h3>
            <p class="text-xs text-gray-400 max-w-sm mx-auto">
              {{ feedMode() === 'following'
                ? ('feed.empty_following_desc' | t:undefined:(i18n.currentLang() === 'en' ? 'Follow more authors or switch to For you.' : 'Hãy theo dõi thêm tác giả hoặc chuyển về Đề xuất cho bạn.'))
                : ('feed.empty_topic_desc' | t:undefined:(i18n.currentLang() === 'en' ? 'Try another recommendation or go back to view all content.' : 'Hãy chọn đề xuất khác hoặc quay lại xem tất cả nội dung.')) }}
            </p>
            <button
              type="button"
              (click)="resetFilters()"
              class="mt-2 bg-substackOrange text-white text-xs font-semibold px-4 py-2 rounded-xl transition shadow"
            >
              {{ 'feed.explore_all' | t:undefined:(i18n.currentLang() === 'en' ? 'Explore all' : 'Khám phá tất cả') }}
            </button>
          </div>
        } @else {
          <div class="space-y-4">
            @for (post of visiblePosts(); track post.id) {
              @let postKey = '' + post.id;
              @let authorIdKey = '' + (post.author_id ?? post.author?.id ?? '');
              @let isLiked = !!(post.stats?.user_reaction);
              @let isSaved = isPostSaved(post);
              @let isFollowing = !!followMap()[authorIdKey];
              @let cover = post.thumbnail_url || post.cover_image || '';
              <article class="bg-[#171717] border border-[#262626] hover:border-gray-600 rounded-2xl p-4 transition shadow-sm space-y-3">
                <div class="flex items-center justify-between gap-2">
                  <div class="flex items-center space-x-3 min-w-0 flex-1">
                    <a [routerLink]="['/profile']" [queryParams]="{ handle: post.author?.handle }" class="flex-shrink-0">
                      <span class="w-10 h-10 rounded-full bg-[#222222] border border-[#2e2e2e] text-gray-200 font-bold text-xs flex items-center justify-center overflow-hidden">
                        @if (post.author?.avatar_url) {
                          <img [src]="post.author?.avatar_url" [alt]="post.author?.display_name || ''" class="w-full h-full object-cover" />
                        } @else {
                          {{ layout.getInitials(post.author?.display_name || post.author?.handle) }}
                        }
                      </span>
                    </a>
                    <div class="min-w-0">
                      <div class="flex items-center space-x-1.5 min-w-0">
                        <a [routerLink]="['/profile']" [queryParams]="{ handle: post.author?.handle }" class="font-bold text-sm text-white hover:text-substackOrange transition truncate">
                          {{ post.author?.display_name || ((i18n.currentLang() === 'en' ? 'Author #' : 'Tác giả #') + (post.author_id || '')) }}
                        </a>
                        <span class="text-xs text-gray-500 flex-shrink-0">•</span>
                        <span class="text-xs text-gray-400 truncate">&#64;{{ post.author?.handle || 'author' }}</span>
                      </div>
                      <span class="text-[11px] text-gray-500">{{ layout.formatDate(post.published_at || post.created_at) }}</span>
                    </div>
                  </div>

                  <div class="flex items-center space-x-2 flex-shrink-0">
                    @if (authorIdKey && authorIdKey !== ('' + (layout.currentUser()?.id ?? ''))) {
                      <button
                        type="button"
                        (click)="toggleFollowAuthor(authorIdKey, post.author?.display_name || post.author?.handle || '')"
                        class="text-xs font-semibold px-3 py-1 rounded-full transition whitespace-nowrap flex-shrink-0 leading-none border"
                        [class.bg-substackOrange]="isFollowing"
                        [class.text-white]="isFollowing"
                        [class.border-substackOrange]="isFollowing"
                        [class.bg-[#1f1f1f]]="!isFollowing"
                        [class.text-substackOrange]="!isFollowing"
                        [class.border-[#2e2e2e]]="!isFollowing"
                      >
                        {{ isFollowing ? ('feed.following' | t:undefined:(i18n.currentLang() === 'en' ? 'Following' : 'Đang theo dõi')) : ('feed.follow' | t:undefined:(i18n.currentLang() === 'en' ? 'Follow' : 'Theo dõi')) }}
                      </button>
                    }

                    <div class="relative" (click)="$event.stopPropagation()">
                      <button type="button" (click)="openMenuId.set(openMenuId() === postKey ? null : postKey)" class="text-gray-400 hover:text-white px-2 py-1.5 rounded-lg hover:bg-[#222222] transition">
                        <i class="fa-solid fa-ellipsis"></i>
                      </button>
                      @if (openMenuId() === postKey) {
                        <div class="absolute right-0 mt-1 w-52 bg-[#222222] border border-[#2e2e2e] rounded-xl shadow-xl py-1.5 z-30 text-xs">
                          <button type="button" (click)="openSaveNoteModal(post)" class="w-full px-3.5 py-2 text-left text-gray-200 hover:bg-[#2e2e2e] flex items-center space-x-2">
                            <i [class]="isSaved ? 'fa-solid fa-bookmark text-substackOrange' : 'fa-regular fa-bookmark text-gray-400'"></i>
                            <span>{{ isSaved ? ('feed.save_note_saved' | t:undefined:(i18n.currentLang() === 'en' ? 'Save note (already saved)' : 'Lưu ghi chú (đã có)')) : ('feed.save_note' | t:undefined:(i18n.currentLang() === 'en' ? 'Save note' : 'Lưu ghi chú')) }}</span>
                          </button>
                          <button type="button" (click)="copyPostLink(post.slug)" class="w-full px-3.5 py-2 text-left text-gray-200 hover:bg-[#2e2e2e] flex items-center space-x-2">
                            <i class="fa-solid fa-link text-gray-400"></i>
                            <span>{{ 'feed.copy_link' | t:undefined:(i18n.currentLang() === 'en' ? 'Copy link' : 'Sao chép liên kết') }}</span>
                          </button>
                          <div class="border-t border-[#2e2e2e] my-1"></div>
                          <button type="button" (click)="openReportModal('post', post.id, null)" class="w-full px-3.5 py-2 text-left text-rose-400 hover:bg-[#2e2e2e] flex items-center space-x-2">
                            <i class="fa-regular fa-flag"></i>
                            <span>{{ 'feed.report_post' | t:undefined:(i18n.currentLang() === 'en' ? 'Report post' : 'Báo cáo bài viết') }}</span>
                          </button>
                        </div>
                      }
                    </div>
                  </div>
                </div>

                <a [routerLink]="['/post-detail']" [queryParams]="{ slug: post.slug }" class="block space-y-1.5">
                  <h2 class="text-base font-bold text-white hover:text-substackOrange transition leading-snug line-clamp-2">
                    {{ post.title || post.slug }}
                  </h2>
                  <p class="text-xs sm:text-sm text-gray-300 line-clamp-3 leading-relaxed">
                    {{ sanitizer.text(post.content || post.content_html || '') }}
                  </p>
                </a>

                @if (cover) {
                  <a [routerLink]="['/post-detail']" [queryParams]="{ slug: post.slug }" class="block rounded-xl overflow-hidden aspect-video max-h-72 border border-[#262626] bg-[#121212]">
                    <img [src]="cover" [alt]="post.title || ''" referrerpolicy="no-referrer" (error)="onCoverError($event)" class="w-full h-full object-cover hover:scale-[1.01] transition duration-300" />
                  </a>
                }

                <div class="pt-2.5 border-t border-[#262626] flex items-center justify-between text-xs text-gray-400">
                  <div class="flex items-center space-x-3">
                    <button
                      type="button"
                      (click)="handleReaction(post)"
                      class="flex items-center space-x-1.5 transition py-1 px-2.5 rounded-lg hover:bg-[#222222] border border-transparent hover:border-[#2e2e2e]"
                      [class.text-substackOrange]="isLiked"
                      [class.font-bold]="isLiked"
                    >
                      <i [class]="isLiked ? 'fa-solid fa-thumbs-up' : 'fa-regular fa-thumbs-up'"></i>
                      <span>{{ 'feed.like' | t:undefined:(i18n.currentLang() === 'en' ? 'Like' : 'Thích') }}</span>
                      <span class="font-bold ml-0.5">{{ reactionCount(post) }}</span>
                    </button>
                    <button
                      type="button"
                      (click)="toggleCommentBox(post.id)"
                      class="flex items-center space-x-1.5 hover:text-white transition py-1 px-2.5 rounded-lg hover:bg-[#222222] border border-transparent hover:border-[#2e2e2e]"
                    >
                      <i class="fa-regular fa-comment"></i>
                      <span>{{ 'feed.comment' | t:undefined:(i18n.currentLang() === 'en' ? 'Comment' : 'Bình luận') }}</span>
                      <span class="font-bold ml-0.5">{{ commentCount(post) }}</span>
                    </button>
                  </div>

                  <a [routerLink]="['/post-detail']" [queryParams]="{ slug: post.slug }" class="text-substackOrange hover:underline font-medium">
                    {{ 'feed.read_more' | t:undefined:(i18n.currentLang() === 'en' ? 'Read full post →' : 'Đọc toàn bộ →') }}
                  </a>
                </div>

                @if (expandedComments()[postKey]) {
                  <div class="pt-3 border-t border-[#262626] space-y-3 bg-[#121212]/70 p-3.5 rounded-xl border">
                    <div class="flex items-center space-x-2">
                      <input
                        type="text"
                        [ngModel]="commentDrafts()[postKey] || ''"
                        (ngModelChange)="setCommentDraft(postKey, $event)"
                        [placeholder]="'feed.comment_placeholder' | t:undefined:(i18n.currentLang() === 'en' ? 'Share your thoughts on this post...' : 'Chia sẻ suy nghĩ của bạn về bài viết...')"
                        class="flex-1 bg-[#171717] border border-[#2a2a2a] rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none focus:border-substackOrange"
                      />
                      <button type="button" (click)="submitInlineComment(post)" class="bg-substackOrange hover:bg-substackOrangeHover text-white text-xs font-semibold px-4 py-2 rounded-xl transition shadow">
                        {{ 'common.send' | t:undefined:(i18n.currentLang() === 'en' ? 'Send' : 'Gửi') }}
                      </button>
                    </div>
                    <div class="space-y-2 max-h-48 overflow-y-auto text-xs">
                      @for (c of commentsByPost()[postKey] || []; track c.id) {
                        <div class="bg-[#1e1e1e] p-2 rounded-lg border border-[#2a2a2a] flex items-start justify-between gap-2">
                          <div class="flex-1 min-w-0">
                            <span class="font-bold text-white text-[11px]">{{ c.author?.display_name || ('detail.reader' | t:undefined:(i18n.currentLang() === 'en' ? 'Reader' : 'Độc giả')) }}:</span>
                            <span class="ml-1 text-gray-300 break-words">{{ c.content }}</span>
                          </div>
                          <div class="flex items-center gap-1 flex-shrink-0">
                            @if (c.author?.handle) {
                              <button type="button" (click)="replyInlineComment(postKey, c.author?.handle || '')" class="text-[10px] text-gray-400 hover:text-substackOrange px-1.5 py-0.5 rounded">
                                {{ i18n.currentLang() === 'en' ? 'Reply' : 'Trả lời' }}
                              </button>
                            }
                            <button type="button" (click)="copyCommentText(c.content)" class="text-gray-500 hover:text-white px-1 py-0.5 rounded" [title]="i18n.currentLang() === 'en' ? 'Copy' : 'Sao chép'">
                              <i class="fa-regular fa-copy text-[11px]"></i>
                            </button>
                            <button type="button" (click)="openReportModal('comment', post.id, c.id)" class="text-gray-500 hover:text-rose-400 px-1 py-0.5 rounded">
                              <i class="fa-regular fa-flag text-[11px]"></i>
                            </button>
                          </div>
                        </div>
                      }
                    </div>
                  </div>
                }
              </article>
            }
          </div>
        }

        <div #sentinel class="py-6 flex flex-col items-center justify-center text-xs text-gray-400">
          @if (loadingMore()) {
            <div class="flex items-center space-x-2">
              <i class="fa-solid fa-circle-notch fa-spin text-substackOrange"></i>
              <span>{{ 'feed.loading_more' | t:undefined:(i18n.currentLang() === 'en' ? 'Loading more posts...' : 'Đang tải thêm bài viết...') }}</span>
            </div>
          } @else if (!hasMore() && visiblePosts().length > 0) {
            <p class="text-gray-500">{{ 'feed.end_of_feed' | t:undefined:(i18n.currentLang() === 'en' ? "You've reached the end of the feed." : 'Bạn đã xem hết bài viết.') }}</p>
          }
        </div>
      </main>

      <!-- Right Sidebar -->
      <aside class="relative w-80 p-4 hidden lg:block sticky top-14 h-[calc(100vh-3.5rem)] overflow-y-auto space-y-5">
        <div class="relative z-10 space-y-5">
          <div class="relative">
            <span class="absolute inset-y-0 left-0 flex items-center pl-3 text-gray-400"><i class="fa-solid fa-magnifying-glass"></i></span>
            <input
              type="text"
              [(ngModel)]="sidebarSearch"
              (keydown.enter)="onSidebarSearch()"
              [placeholder]="'feed.search_posts' | t:undefined:(i18n.currentLang() === 'en' ? 'Search posts...' : 'Tìm kiếm bài viết...')"
              class="w-full bg-[#171717] border border-[#262626] rounded-xl pl-10 pr-4 py-2.5 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-substackOrange transition"
            />
          </div>

          <div class="bg-[#171717] border border-[#262626] rounded-2xl p-4 shadow-sm">
            <div class="flex items-center space-x-2 mb-3 border-b border-[#262626] pb-2.5">
              <i class="fa-solid fa-fire text-substackOrange text-sm"></i>
              <h3 class="font-bold text-sm text-white">{{ 'feed.most_read' | t:undefined:(i18n.currentLang() === 'en' ? 'Most read' : 'Đọc nhiều nhất') }}</h3>
            </div>
            <div class="space-y-3.5">
              @for (p of popularPosts(); track p.id; let idx = $index) {
                <a [routerLink]="['/post-detail']" [queryParams]="{ slug: p.slug }" class="flex items-start space-x-3 group">
                  <span class="text-base font-extrabold text-gray-600 group-hover:text-substackOrange transition">0{{ idx + 1 }}</span>
                  <div class="flex-1 min-w-0">
                    <h4 class="text-xs font-semibold text-white group-hover:text-substackOrange transition line-clamp-2 leading-snug">{{ p.title || p.slug }}</h4>
                    <span class="text-[10px] text-gray-500 mt-0.5 block tabular-nums">{{ layout.formatNumber(viewsService.getPostViews(p)) }} {{ 'feed.views' | t:undefined:(i18n.currentLang() === 'en' ? 'views' : 'lượt xem') }}</span>
                  </div>
                </a>
              } @empty {
                <p class="text-xs text-gray-500">{{ 'common.no_results' | t:undefined:(i18n.currentLang() === 'en' ? 'No data available.' : 'Chưa có dữ liệu.') }}</p>
              }
            </div>
          </div>

          <div class="bg-[#171717] border border-[#262626] rounded-2xl p-4 shadow-sm">
            <div class="flex items-center justify-between mb-3 border-b border-[#262626] pb-2">
              <h3 class="font-bold text-sm text-white">{{ 'feed.suggested_authors' | t:undefined:(i18n.currentLang() === 'en' ? 'Suggested authors' : 'Tác giả đề xuất') }}</h3>
              <button type="button" (click)="openSuggestedModal()" class="text-xs text-substackOrange hover:underline whitespace-nowrap">
                {{ 'feed.see_more' | t:undefined:(i18n.currentLang() === 'en' ? 'See more' : 'Xem thêm') }}
              </button>
            </div>
            <div class="space-y-3">
              @for (u of filteredSuggestedAuthors().slice(0, 3); track u.id) {
                @let uidKey = '' + u.id;
                <div class="flex items-center justify-between gap-2">
                  <a [routerLink]="['/profile']" [queryParams]="{ handle: u.handle }" class="flex items-center space-x-2.5 min-w-0 flex-1">
                    <span class="w-8 h-8 rounded-full bg-[#222222] border border-[#2e2e2e] text-gray-200 font-bold text-[11px] flex items-center justify-center flex-shrink-0 overflow-hidden">
                      @if (u.avatar_url) {
                        <img [src]="u.avatar_url" [alt]="u.display_name || ''" class="w-full h-full object-cover" />
                      } @else {
                        {{ layout.getInitials(u.display_name || u.handle) }}
                      }
                    </span>
                    <div class="min-w-0 flex-1">
                      <p class="text-xs font-bold text-white truncate hover:underline">{{ u.display_name }}</p>
                      <p class="text-[11px] text-gray-400 truncate">&#64;{{ u.handle }}</p>
                    </div>
                  </a>
                  <button
                    type="button"
                    (click)="toggleFollowAuthor(uidKey, u.display_name || u.handle || '')"
                    class="text-[11px] font-semibold px-2.5 py-1.5 rounded-full transition whitespace-nowrap flex-shrink-0 leading-none border"
                    [class.bg-substackOrange]="!!followMap()[uidKey]"
                    [class.text-white]="!!followMap()[uidKey]"
                    [class.border-substackOrange]="!!followMap()[uidKey]"
                    [class.bg-[#1f1f1f]]="!followMap()[uidKey]"
                    [class.text-substackOrange]="!followMap()[uidKey]"
                    [class.border-[#2e2e2e]]="!followMap()[uidKey]"
                  >
                    {{ followMap()[uidKey] ? ('feed.following' | t:undefined:(i18n.currentLang() === 'en' ? 'Following' : 'Đang theo dõi')) : ('feed.follow' | t:undefined:(i18n.currentLang() === 'en' ? 'Follow' : 'Theo dõi')) }}
                  </button>
                </div>
              } @empty {
                <p class="text-xs text-gray-500">{{ 'feed.no_more_suggested_authors' | t:undefined:(i18n.currentLang() === 'en' ? 'No more suggested authors.' : 'Không còn tác giả mới nào để đề xuất.') }}</p>
              }
            </div>
          </div>
        </div>
      </aside>
    </div>

    <!-- Report Modal -->
    @if (reportModalOpen()) {
      <div class="fixed inset-0 bg-black/75 z-[9999] flex items-center justify-center p-4 backdrop-blur-sm">
        <div class="bg-[#171717] border border-[#262626] rounded-2xl max-w-md w-full p-5 space-y-4 shadow-2xl">
          <div class="flex items-center justify-between border-b border-[#262626] pb-3">
            <h3 class="text-sm font-bold text-white flex items-center space-x-2">
              <i class="fa-regular fa-flag text-rose-400"></i>
              <span>{{ reportTarget.type === 'comment'
                ? ('feed.report_comment' | t:undefined:(i18n.currentLang() === 'en' ? 'Report comment' : 'Báo cáo bình luận'))
                : ('report.title' | t:undefined:(i18n.currentLang() === 'en' ? 'Report violation' : 'Báo cáo vi phạm')) }}</span>
            </h3>
            <button type="button" (click)="reportModalOpen.set(false)" class="text-gray-400 hover:text-white">
              <i class="fa-solid fa-xmark"></i>
            </button>
          </div>
          <form (ngSubmit)="submitReport()" class="space-y-3 text-xs">
            <select [(ngModel)]="reportReason" name="reasonPreset" class="w-full bg-[#121212] border border-[#262626] rounded-xl px-3 py-2 text-white">
              <option value="Nội dung spam hoặc quảng cáo trái phép">{{ 'detail.report_spam' | t:undefined:(i18n.currentLang() === 'en' ? 'Spam or advertising' : 'Spam hoặc quảng cáo') }}</option>
              <option value="Thông tin sai lệch hoặc gây hiểu lầm">{{ 'detail.report_reason_scam' | t:undefined:(i18n.currentLang() === 'en' ? 'Misinformation or scam' : 'Thông tin sai lệch') }}</option>
              <option value="Ngôn từ thù ghét, quấy rối hoặc kích động">{{ 'detail.report_hate' | t:undefined:(i18n.currentLang() === 'en' ? 'Hateful content' : 'Quấy rối / thù ghét') }}</option>
              <option value="Vi phạm bản quyền">{{ 'detail.report_reason_copyright' | t:undefined:(i18n.currentLang() === 'en' ? 'Copyright infringement' : 'Vi phạm bản quyền') }}</option>
            </select>
            <textarea [(ngModel)]="reportReason" name="reasonText" rows="3" required class="w-full bg-[#121212] border border-[#262626] rounded-xl p-3 text-white focus:outline-none focus:border-substackOrange"></textarea>
            <div class="flex justify-end gap-2 pt-1">
              <button type="button" (click)="reportModalOpen.set(false)" class="px-4 py-2 rounded-xl bg-[#222222] border border-[#2e2e2e] text-gray-300">
                {{ 'common.cancel' | t:undefined:(i18n.currentLang() === 'en' ? 'Cancel' : 'Hủy') }}
              </button>
              <button type="submit" class="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold">
                {{ 'report.submit' | t:undefined:(i18n.currentLang() === 'en' ? 'Submit report' : 'Gửi báo cáo') }}
              </button>
            </div>
          </form>
        </div>
      </div>
    }

    <!-- Save Note Modal -->
    @if (clipModalOpen() && pendingClipPost(); as clipPost) {
      <div class="fixed inset-0 bg-black/75 z-[9999] flex items-center justify-center p-4 backdrop-blur-sm">
        <div class="bg-[#171717] border border-[#262626] rounded-2xl w-full max-w-md p-5 relative shadow-2xl space-y-4">
          <div class="flex items-center justify-between border-b border-[#262626] pb-3">
            <h3 class="font-bold text-white text-sm flex items-center space-x-2">
              <i class="fa-regular fa-note-sticky text-substackOrange"></i>
              <span>{{ 'feed.save_note_modal_title' | t:undefined:(i18n.currentLang() === 'en' ? 'Save note to My Notes' : 'Lưu ghi chú vào My Notes') }}</span>
            </h3>
            <button type="button" (click)="clipModalOpen.set(false)" class="text-gray-400 hover:text-white">
              <i class="fa-solid fa-xmark"></i>
            </button>
          </div>
          <div class="bg-[#121212] border border-[#262626] rounded-xl p-3 text-xs text-gray-300 space-y-1">
            <div class="text-[11px] text-substackOrange font-semibold">{{ 'feed.attached_post' | t:undefined:(i18n.currentLang() === 'en' ? 'Attached post' : 'Bài viết đính kèm') }}</div>
            <div class="font-bold text-white line-clamp-2">{{ clipPost.title }}</div>
          </div>
          <form (ngSubmit)="submitClipNote()" class="space-y-3">
            <textarea [(ngModel)]="clipContent" name="clipContent" rows="4" maxlength="280" [placeholder]="'notes.composer_placeholder' | t:undefined:(i18n.currentLang() === 'en' ? 'Write a note for this post...' : 'Viết ghi chú cho bài này...')" class="w-full bg-[#121212] border border-[#262626] rounded-xl p-3 text-xs sm:text-sm text-white focus:outline-none focus:border-substackOrange resize-none"></textarea>
            <input type="url" [(ngModel)]="clipImage" name="clipImage" [placeholder]="'notes.image_placeholder' | t:undefined:(i18n.currentLang() === 'en' ? 'Optional image URL (https://...)' : 'Link ảnh tùy chọn (https://...)')" class="w-full bg-[#121212] border border-[#262626] rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-substackOrange" />
            <div class="flex justify-end space-x-2 pt-2 border-t border-[#262626]">
              <button type="button" (click)="clipModalOpen.set(false)" class="px-4 py-2 bg-[#222222] text-gray-300 text-xs rounded-xl hover:bg-[#2e2e2e]">
                {{ 'common.cancel' | t:undefined:(i18n.currentLang() === 'en' ? 'Cancel' : 'Hủy') }}
              </button>
              <button type="submit" class="px-5 py-2 bg-substackOrange hover:bg-substackOrangeHover text-white text-xs font-semibold rounded-xl shadow">
                {{ 'feed.save_to_my_notes' | t:undefined:(i18n.currentLang() === 'en' ? 'Save to My Notes' : 'Lưu vào My Notes') }}
              </button>
            </div>
          </form>
        </div>
      </div>
    }

    <!-- Suggested Authors Modal -->
    @if (suggestedModalOpen()) {
      <div class="fixed inset-0 bg-black/75 z-[9999] flex items-center justify-center p-4 backdrop-blur-sm">
        <div class="bg-[#171717] border border-[#262626] rounded-2xl w-full max-w-lg max-h-[82vh] flex flex-col overflow-hidden shadow-2xl">
          <div class="flex items-center justify-between px-5 py-3.5 border-b border-[#262626]">
            <h3 class="text-sm font-bold text-white flex items-center gap-2">
              <i class="fa-solid fa-user-plus text-substackOrange"></i>
              <span>{{ 'feed.suggested_authors_all' | t:undefined:(i18n.currentLang() === 'en' ? 'All suggested authors' : 'Tất cả tác giả đề xuất') }}</span>
            </h3>
            <button type="button" (click)="suggestedModalOpen.set(false)" class="text-gray-400 hover:text-white">
              <i class="fa-solid fa-xmark"></i>
            </button>
          </div>
          <div class="p-5 overflow-y-auto space-y-3 text-xs">
            @for (u of filteredSuggestedAuthors().slice(0, suggestedModalLimit()); track u.id) {
              @let uidKey = '' + u.id;
              <div class="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#121212] border border-[#262626]">
                <a [routerLink]="['/profile']" [queryParams]="{ handle: u.handle }" (click)="suggestedModalOpen.set(false)" class="flex items-center gap-3 min-w-0 flex-1">
                  <span class="w-10 h-10 rounded-full bg-[#222222] border border-[#2e2e2e] text-gray-200 font-bold text-xs flex items-center justify-center flex-shrink-0 overflow-hidden">
                    @if (u.avatar_url) {
                      <img [src]="u.avatar_url" [alt]="u.display_name || ''" class="w-full h-full object-cover" />
                    } @else {
                      {{ layout.getInitials(u.display_name || u.handle) }}
                    }
                  </span>
                  <div class="min-w-0 flex-1">
                    <p class="font-bold text-white truncate hover:text-substackOrange transition">{{ u.display_name }}</p>
                    <p class="text-[11px] text-gray-400 truncate">
                      &#64;{{ u.handle }} • {{ u.posts_count || 0 }} {{ 'feed.posts_unit' | t:undefined:(i18n.currentLang() === 'en' ? 'posts' : 'bài') }} • {{ u.followers_count || 0 }} {{ 'feed.followers_unit' | t:undefined:(i18n.currentLang() === 'en' ? 'followers' : 'theo dõi') }}
                    </p>
                  </div>
                </a>
                <button
                  type="button"
                  (click)="toggleFollowAuthor(uidKey, u.display_name || u.handle || '')"
                  class="text-[11px] font-semibold px-3 py-1.5 rounded-full border"
                  [class.bg-substackOrange]="!!followMap()[uidKey]"
                  [class.text-white]="!!followMap()[uidKey]"
                  [class.bg-[#1f1f1f]]="!followMap()[uidKey]"
                  [class.text-substackOrange]="!followMap()[uidKey]"
                >
                  {{ followMap()[uidKey] ? ('feed.following' | t:undefined:(i18n.currentLang() === 'en' ? 'Following' : 'Đang theo dõi')) : ('feed.follow' | t:undefined:(i18n.currentLang() === 'en' ? 'Follow' : 'Theo dõi')) }}
                </button>
              </div>
            }
            @if (filteredSuggestedAuthors().length > suggestedModalLimit()) {
              <button type="button" (click)="suggestedModalLimit.set(suggestedModalLimit() + SUGGESTED_PAGE_SIZE)" class="w-full py-2 rounded-xl bg-[#222222] border border-[#2e2e2e] text-gray-200 font-semibold">
                {{ 'feed.see_more' | t:undefined:(i18n.currentLang() === 'en' ? 'See more authors' : 'Xem thêm tác giả') }}
              </button>
            }
          </div>
        </div>
      </div>
    }
  `,
})
export class HomeComponent implements OnInit, OnDestroy {
  readonly layout = inject(LayoutStateService);
  readonly sanitizer = inject(SanitizeService);
  readonly viewsService = inject(ViewsService);
  readonly i18n = inject(I18nService);

  private readonly postsApi = inject(PostsApiService);
  private readonly session = inject(AuthSessionService);
  private readonly http = inject(HttpClient);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  private readonly apiOrigin = inject(API_ORIGIN);
  private readonly platformId = inject(PLATFORM_ID);

  @ViewChild('sentinel') sentinelRef?: ElementRef<HTMLElement>;

  readonly SUGGESTED_PAGE_SIZE = SUGGESTED_PAGE_SIZE;

  readonly feedMode = signal<'for_you' | 'following'>('for_you');
  readonly selectedCategory = signal<string>('all');
  readonly categories = signal<CategoryItem[]>(FALLBACK_CATEGORIES);
  readonly allPosts = signal<FeedPost[]>([]);
  readonly visiblePosts = signal<FeedPost[]>([]);
  readonly popularPosts = signal<FeedPost[]>([]);
  readonly suggestedAuthors = signal<AuthorInfo[]>([]);
  readonly followMap = signal<Record<string, boolean>>({});
  readonly savedPostIds = signal<Set<string>>(new Set());
  readonly savedPostRefs = signal<Set<string>>(new Set());

  readonly loadingFeed = signal(false);
  readonly loadingMore = signal(false);
  readonly hasMore = signal(false);
  readonly feedError = signal('');

  readonly openMenuId = signal<string | null>(null);
  readonly expandedComments = signal<Record<string, boolean>>({});
  readonly commentsByPost = signal<Record<string, InlineComment[]>>({});
  readonly commentDrafts = signal<Record<string, string>>({});

  readonly reportModalOpen = signal(false);
  readonly clipModalOpen = signal(false);
  readonly suggestedModalOpen = signal(false);
  readonly suggestedModalLimit = signal(SUGGESTED_PAGE_SIZE);
  readonly pendingClipPost = signal<FeedPost | null>(null);

  sidebarSearch = '';
  reportReason = 'Nội dung spam hoặc quảng cáo trái phép';
  clipContent = '';
  clipImage = '';

  reportTarget: { type: 'post' | 'comment'; postId: string | number; commentId: string | number | null } = {
    type: 'post',
    postId: '',
    commentId: null,
  };

  private observer: IntersectionObserver | null = null;
  private observerTimer: ReturnType<typeof setTimeout> | null = null;
  private initialized = false;
  private lastLang = '';

  constructor() {
    effect(() => {
      const lang = (this.i18n.currentLang() || 'vi').toLowerCase().slice(0, 2);
      if (!this.initialized || !this.isBrowser()) return;
      if (lang !== this.lastLang) {
        this.lastLang = lang;
        this.clearFeedSeenStorage();
        void this.loadCategories();
        void this.fetchHomeFeed(true);
        void this.loadSuggestedAuthors(true);
      }
    });
  }

  ngOnInit(): void {
    if (!this.isBrowser()) return;
    this.lastLang = (this.i18n.currentLang() || 'vi').toLowerCase().slice(0, 2);
    this.savedPostIds.set(this.readSavedPostIds());
    this.savedPostRefs.set(this.readSavedNoteRefs());
    this.initialized = true;

    void this.loadCategories();
    void this.fetchHomeFeed(true);
    void this.loadSuggestedAuthors(false);
    this.observerTimer = setTimeout(() => this.setupObserver(), 100);
  }

  ngOnDestroy(): void {
    if (this.observerTimer) clearTimeout(this.observerTimer);
    this.observer?.disconnect();
  }

  private isBrowser(): boolean {
    return isPlatformBrowser(this.platformId);
  }

  private readSessionCache<T>(key: string): T | null {
    if (!this.isBrowser()) return null;
    try {
      const raw = sessionStorage.getItem(key);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as { expiresAt?: number; data?: T };
      if (!parsed || !parsed.expiresAt || parsed.expiresAt <= Date.now()) return null;
      return parsed.data ?? null;
    } catch {
      return null;
    }
  }

  private writeSessionCache(key: string, data: unknown, ttlMs = CACHE_TTL_MS): void {
    if (!this.isBrowser()) return;
    try {
      sessionStorage.setItem(key, JSON.stringify({ expiresAt: Date.now() + ttlMs, data }));
    } catch {
      // ignore
    }
  }

  private clearFeedSeenStorage(): void {
    if (!this.isBrowser()) return;
    try {
      sessionStorage.removeItem(FEED_SEEN_KEY);
    } catch {
      // ignore
    }
  }

  private readSavedPostIds(): Set<string> {
    if (!this.isBrowser()) return new Set();
    try {
      const raw = JSON.parse(localStorage.getItem(SAVED_POSTS_KEY) || '[]');
      return new Set(Array.isArray(raw) ? raw.map(String) : []);
    } catch {
      return new Set();
    }
  }

  private readSavedNoteRefs(): Set<string> {
    if (!this.isBrowser()) return new Set();
    try {
      const raw = JSON.parse(localStorage.getItem(NOTES_STORAGE_KEY) || '[]');
      const refs = new Set<string>();
      if (Array.isArray(raw)) {
        for (const n of raw) {
          if (n?.source_post?.id != null) refs.add(`id:${n.source_post.id}`);
          if (n?.source_post?.slug) refs.add(`slug:${n.source_post.slug}`);
        }
      }
      return refs;
    } catch {
      return new Set();
    }
  }

  isPostSaved(post: FeedPost): boolean {
    if (this.savedPostIds().has(String(post.id))) return true;
    const refs = this.savedPostRefs();
    return refs.has(`id:${post.id}`) || (!!post.slug && refs.has(`slug:${post.slug}`));
  }

  private getPreferredCategoryIds(): number[] {
    if (!this.isBrowser()) return [];
    try {
      const pref = JSON.parse(localStorage.getItem(PREFERRED_CATEGORY_IDS_KEY) || '[]');
      if (Array.isArray(pref) && pref.length > 0) {
        return pref.map(Number).filter((n) => Number.isFinite(n) && n > 0);
      }
      const legacy = JSON.parse(localStorage.getItem(INTERESTS_STORAGE_KEY) || '[]');
      if (Array.isArray(legacy) && legacy.length > 0) {
        return legacy.map(Number).filter((n) => Number.isFinite(n) && n > 0);
      }
    } catch {
      // ignore
    }
    return [];
  }

  private getSeenPostIds(): string[] {
    if (!this.isBrowser()) return [];
    try {
      const storage = window.sessionStorage;
      if (!storage) return [];
      const detailViewed = Object.keys(storage)
        .filter((k) => k.startsWith('viewed_post_'))
        .map((k) => k.replace('viewed_post_', ''));
      const feedSeen = JSON.parse(storage.getItem(FEED_SEEN_KEY) || '[]');
      return Array.from(new Set([...detailViewed, ...(Array.isArray(feedSeen) ? feedSeen : [])])).slice(-30);
    } catch {
      return [];
    }
  }

  private markPostsAsSeenOnFeed(posts: FeedPost[]): void {
    if (!this.isBrowser() || this.feedMode() === 'following') return;
    try {
      const prev = JSON.parse(sessionStorage.getItem(FEED_SEEN_KEY) || '[]');
      const ids = posts.map((p) => String(p.id)).filter(Boolean);
      const merged = Array.from(new Set([...(Array.isArray(prev) ? prev : []), ...ids])).slice(-20);
      sessionStorage.setItem(FEED_SEEN_KEY, JSON.stringify(merged));
    } catch {
      // ignore
    }
  }

  private normalizeSlug(v = ''): string {
    return String(v)
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
  }

  catKey(cat: CategoryItem): string {
    return String(cat.id ?? cat.slug ?? cat.name ?? '');
  }

  categoryLabel(cat: CategoryItem): string {
    const lang = (this.i18n.currentLang() || 'vi').toLowerCase().slice(0, 2);
    if (lang === 'en') {
      if (cat.name_en) return String(cat.name_en);
      if (cat.label_en) return String(cat.label_en);
      const mapped =
        CATEGORY_EN_MAP[this.normalizeSlug(cat.slug || '')] ||
        CATEGORY_EN_MAP[this.normalizeSlug(cat.name || '')];
      if (mapped) return mapped;
    }
    return cat.name_vi || cat.name || cat.slug || '';
  }

  reactionCount(post: FeedPost): number {
    return Number(post.stats?.reactions_count ?? post.reactions_count ?? post.like_count ?? 0) || 0;
  }

  commentCount(post: FeedPost): number {
    return Number(post.stats?.comments_count ?? post.comments_count ?? 0) || 0;
  }

  filteredSuggestedAuthors(): AuthorInfo[] {
    const map = this.followMap();
    return this.suggestedAuthors().filter((u) => !map[String(u.id ?? '')]);
  }

  setCommentDraft(postKey: string, val: string): void {
    this.commentDrafts.update((m) => ({ ...m, [postKey]: val }));
  }

  replyInlineComment(postKey: string, handle: string): void {
    const current = (this.commentDrafts()[postKey] || '').trim();
    const next = handle && !current.includes(`@${handle}`) ? `@${handle} ${current}`.trim() + ' ' : current;
    this.setCommentDraft(postKey, next);
  }

  copyCommentText(text: string): void {
    if (!this.isBrowser()) return;
    void navigator.clipboard?.writeText(text || '');
    this.toast.show(this.i18n.currentLang() === 'en' ? 'Comment copied.' : 'Đã sao chép nội dung bình luận.', 'info');
  }

  onCoverError(event: Event): void {
    const img = event.target as HTMLImageElement | null;
    img?.closest('a')?.classList.add('hidden');
  }

  private setupObserver(): void {
    const el = this.sentinelRef?.nativeElement;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    this.observer?.disconnect();
    this.observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && this.hasMore() && !this.loadingMore() && !this.feedError()) {
          this.appendNextBatch();
        }
      },
      { rootMargin: '240px' },
    );
    this.observer.observe(el);
  }

  private async loadCategories(): Promise<void> {
    const lang = (this.i18n.currentLang() || 'vi').toLowerCase().slice(0, 2);
    const cacheKey = `categories:${lang}`;
    const failKey = `categories_404:${lang}`;

    const cached = this.readSessionCache<CategoryItem[]>(cacheKey);
    if (Array.isArray(cached) && cached.length > 0) {
      this.categories.set(cached);
      return;
    }

    if (this.readSessionCache<boolean>(failKey)) {
      this.categories.set(FALLBACK_CATEGORIES);
      return;
    }

    try {
      const baseUrl = String(this.apiOrigin || '').replace(/\/+$/, '');
      const res = await firstValueFrom(this.http.get<any>(`${baseUrl}/api/categories`));
      const rows = Array.isArray(res?.data) ? (res.data as CategoryItem[]) : [];
      const activeRows = rows.filter((c) => c.is_active === undefined || Number(c.is_active) === 1);
      if (res?.success !== false && activeRows.length > 0) {
        this.categories.set(activeRows);
        this.writeSessionCache(cacheKey, activeRows, 300_000);
        return;
      }
      this.categories.set(FALLBACK_CATEGORIES);
    } catch {
      this.categories.set(FALLBACK_CATEGORIES);
      this.writeSessionCache(failKey, true, 60_000);
    }
  }

  switchFeedMode(mode: 'for_you' | 'following'): void {
    if (mode === 'following' && !this.layout.isLoggedIn()) {
      this.layout.openAuthModal();
      return;
    }
    this.feedMode.set(mode);
    void this.fetchHomeFeed(true);
  }

  filterByCategory(key: string): void {
    this.selectedCategory.set(String(key || 'all'));
    void this.fetchHomeFeed(true);
  }

  resetFilters(): void {
    this.feedMode.set('for_you');
    this.selectedCategory.set('all');
    void this.fetchHomeFeed(true);
  }

  async fetchHomeFeed(reset = true): Promise<void> {
    if (!this.isBrowser()) return;
    if (reset) {
      this.visiblePosts.set([]);
      this.hasMore.set(false);
    }
    this.loadingFeed.set(true);
    this.feedError.set('');

    try {
      const lang = (this.i18n.currentLang() || 'vi').toLowerCase().slice(0, 2);
      const isFollowing = this.feedMode() === 'following';
      const seen = isFollowing ? [] : this.getSeenPostIds();
      const categoryIds = isFollowing ? [] : this.getPreferredCategoryIds();

      const res = await this.postsApi.getFeed({
        feed: this.feedMode(),
        seen,
        categoryIds,
        lang,
        strictLang: true,
      });

      let list = Array.isArray(res?.data) ? (res.data as FeedPost[]) : [];
      list = list.filter((p) => {
        const postLang = String(p.lang || p.language || p.locale || '').toLowerCase().slice(0, 2);
        return !postLang || postLang === lang;
      });

      const selectedCat = this.selectedCategory();
      if (selectedCat !== 'all') {
        const matchedCat = this.categories().find((c) => this.catKey(c) === selectedCat);
        list = list.filter(
          (p) =>
            String(p.category_id) === selectedCat ||
            (matchedCat?.id != null && String(p.category_id) === String(matchedCat.id)) ||
            String(p.category?.slug || p.category_slug || '') === selectedCat ||
            (!!matchedCat?.slug && String(p.category?.slug || p.category_slug || '') === matchedCat.slug),
        );
      }

      this.allPosts.set(list);
      const slice = list.slice(0, POSTS_PER_PAGE);
      this.visiblePosts.set(slice);
      this.hasMore.set(slice.length < list.length);
      this.markPostsAsSeenOnFeed(slice);

      this.popularPosts.set(
        [...list]
          .sort(
            (a, b) =>
              this.viewsService.getPostViews(b) - this.viewsService.getPostViews(a) ||
              Number(b.id) - Number(a.id),
          )
          .slice(0, 4),
      );

      if (this.suggestedAuthors().length === 0) {
        const fallbackAuthors = this.buildFallbackSuggestedAuthors();
        if (fallbackAuthors.length > 0) this.suggestedAuthors.set(fallbackAuthors);
      }

      const authorIds = slice
        .map((p) => p.author_id ?? p.author?.id)
        .filter((x): x is string | number => x !== undefined && x !== null);
      void this.syncFollowBatch(authorIds);
    } catch (err: any) {
      this.feedError.set(err?.message || 'Không thể tải danh sách bài viết.');
      this.allPosts.set([]);
      this.visiblePosts.set([]);
    } finally {
      this.loadingFeed.set(false);
    }
  }

  private appendNextBatch(): void {
    const current = this.visiblePosts();
    const all = this.allPosts();
    if (current.length >= all.length) {
      this.hasMore.set(false);
      return;
    }
    this.loadingMore.set(true);
    setTimeout(() => {
      const next = all.slice(0, current.length + POSTS_PER_PAGE);
      const newlyAdded = next.slice(current.length);
      this.visiblePosts.set(next);
      this.hasMore.set(next.length < all.length);
      this.markPostsAsSeenOnFeed(newlyAdded);
      void this.syncFollowBatch(newlyAdded.map((p) => p.author_id ?? p.author?.id ?? '').filter(Boolean));
      this.loadingMore.set(false);
    }, 180);
  }

  private buildFallbackSuggestedAuthors(): AuthorInfo[] {
    const currentId = this.layout.currentUser()?.id;
    const map = new Map<string, AuthorInfo>();

    for (const post of this.allPosts()) {
      const author = post.author;
      const key = String(author?.id ?? post.author_id ?? author?.handle ?? '').trim();
      if (!key || !author?.handle) continue;
      if (currentId != null && String(currentId) === String(author.id ?? post.author_id)) continue;
      if (!map.has(key)) {
        map.set(key, {
          id: author.id ?? post.author_id,
          handle: author.handle,
          display_name: author.display_name || author.handle,
          avatar_url: author.avatar_url ?? null,
        });
      }
    }

    return Array.from(map.values());
  }

  private async loadSuggestedAuthors(force = false): Promise<void> {
    if (!this.isBrowser()) return;
    const userIdKey =
      this.layout.isLoggedIn() && this.layout.currentUser()?.id != null
        ? String(this.layout.currentUser()?.id)
        : 'guest';
    const prefIds = this.getPreferredCategoryIds();
    const cacheKey = `suggested_authors:${userIdKey}:${prefIds.join(',')}:24`;
    const failKey = `suggested_authors_404:${userIdKey}`;

    if (!force) {
      const cached = this.readSessionCache<AuthorInfo[]>(cacheKey);
      if (Array.isArray(cached) && cached.length > 0) {
        this.suggestedAuthors.set(cached);
        void this.syncFollowBatch(cached.slice(0, 8).map((u) => u.id ?? '').filter(Boolean));
        return;
      }
      if (this.readSessionCache<boolean>(failKey)) {
        const fallback = this.buildFallbackSuggestedAuthors();
        this.suggestedAuthors.set(fallback);
        return;
      }
    }

    const params = new URLSearchParams({ limit: '24' });
    if (prefIds.length > 0) params.set('interests', prefIds.join(','));

    try {
      const baseUrl = String(this.apiOrigin || '').replace(/\/+$/, '');
      const res = await firstValueFrom(
        this.http.get<any>(`${baseUrl}/api/users/suggested-authors?${params.toString()}`),
      );
      const list = Array.isArray(res?.data) ? (res.data as AuthorInfo[]) : [];
      const resolved = list.length > 0 ? list : this.buildFallbackSuggestedAuthors();
      this.suggestedAuthors.set(resolved);
      if (list.length > 0) {
        this.writeSessionCache(cacheKey, list);
      }
      void this.syncFollowBatch(resolved.slice(0, 8).map((u) => u.id ?? '').filter(Boolean));
    } catch {
      this.writeSessionCache(failKey, true, 60_000);
      const fallback = this.buildFallbackSuggestedAuthors();
      this.suggestedAuthors.set(fallback);
      void this.syncFollowBatch(fallback.slice(0, 8).map((u) => u.id ?? '').filter(Boolean));
    }
  }

  private async syncFollowBatch(ids: Array<string | number>): Promise<void> {
    const unique = Array.from(new Set(ids.map(String).filter(Boolean)));
    if (!unique.length || !this.layout.isLoggedIn()) return;
    try {
      const baseUrl = String(this.apiOrigin || '').replace(/\/+$/, '');
      const res = await firstValueFrom(
        this.http.post<any>(
          `${baseUrl}/api/follows/batch-stats`,
          { userIds: unique },
          { headers: this.session.buildHeaders(true) },
        ),
      );
      const rows = Array.isArray(res?.data) ? res.data : [];
      const nextMap = { ...this.followMap() };
      for (const r of rows) {
        nextMap[String(r.user_id ?? r.id)] = Boolean(r.is_following);
      }
      this.followMap.set(nextMap);
    } catch {
      // ignore
    }
  }

  async toggleFollowAuthor(authorId: string, name: string): Promise<void> {
    if (!this.layout.isLoggedIn()) {
      this.layout.openAuthModal();
      return;
    }
    const prev = Boolean(this.followMap()[authorId]);
    this.followMap.update((m) => ({ ...m, [authorId]: !prev }));
    try {
      const baseUrl = String(this.apiOrigin || '').replace(/\/+$/, '');
      const res = await firstValueFrom(
        this.http.post<any>(
          `${baseUrl}/api/follows/${encodeURIComponent(authorId)}/toggle`,
          {},
          { headers: this.session.buildHeaders(true) },
        ),
      );
      const following = Boolean(res?.following ?? res?.is_following ?? res?.data?.is_following ?? !prev);
      this.followMap.update((m) => ({ ...m, [authorId]: following }));
      this.toast.show(
        following ? `Đã theo dõi ${name || 'tác giả'}.` : `Đã bỏ theo dõi ${name || 'tác giả'}.`,
        following ? 'success' : 'info',
      );
      if (this.feedMode() === 'following' && !following) {
        void this.fetchHomeFeed(true);
      }
    } catch {
      this.followMap.update((m) => ({ ...m, [authorId]: prev }));
      this.toast.show('Không thể cập nhật theo dõi.', 'error');
    }
  }

  async handleReaction(post: FeedPost): Promise<void> {
    if (!this.layout.isLoggedIn()) {
      this.layout.openAuthModal();
      return;
    }
    try {
      const baseUrl = String(this.apiOrigin || '').replace(/\/+$/, '');
      const res = await firstValueFrom(
        this.http.post<any>(
          `${baseUrl}/api/posts/${encodeURIComponent(String(post.id))}/reactions/toggle`,
          { type: 'like' },
          { headers: this.session.buildHeaders(true) },
        ),
      );
      const total = Number(res?.data?.total ?? this.reactionCount(post));
      const active = Boolean(res?.data?.my_reaction ?? res?.data?.user_reaction ?? !post.stats?.user_reaction);
      const patch = (p: FeedPost): FeedPost =>
        String(p.id) === String(post.id)
          ? {
              ...p,
              reactions_count: total,
              stats: { ...(p.stats || {}), reactions_count: total, user_reaction: active },
            }
          : p;
      this.allPosts.update((list) => list.map(patch));
      this.visiblePosts.update((list) => list.map(patch));
    } catch {
      this.toast.show('Lỗi thả cảm xúc.', 'error');
    }
  }

  async toggleCommentBox(postId: string | number): Promise<void> {
    const key = String(postId);
    const nextOpen = !this.expandedComments()[key];
    this.expandedComments.update((m) => ({ ...m, [key]: nextOpen }));
    if (nextOpen && !this.commentsByPost()[key]) {
      try {
        const baseUrl = String(this.apiOrigin || '').replace(/\/+$/, '');
        const res = await firstValueFrom(
          this.http.get<any>(`${baseUrl}/api/posts/${encodeURIComponent(key)}/comments`),
        );
        const list = Array.isArray(res?.data) ? res.data : [];
        this.commentsByPost.update((m) => ({ ...m, [key]: list }));
      } catch {
        this.commentsByPost.update((m) => ({ ...m, [key]: [] }));
      }
    }
  }

  async submitInlineComment(post: FeedPost): Promise<void> {
    if (!this.layout.isLoggedIn()) {
      this.layout.openAuthModal();
      return;
    }
    const key = String(post.id);
    const content = (this.commentDrafts()[key] || '').trim();
    if (!content) {
      this.toast.show('Vui lòng nhập nội dung bình luận.', 'warning');
      return;
    }
    try {
      const baseUrl = String(this.apiOrigin || '').replace(/\/+$/, '');
      const res = await firstValueFrom(
        this.http.post<any>(
          `${baseUrl}/api/posts/${encodeURIComponent(key)}/comments`,
          { content },
          { headers: this.session.buildHeaders(true) },
        ),
      );
      const created: InlineComment = res?.data || {
        id: Date.now(),
        content,
        author: {
          display_name: this.layout.currentUser()?.display_name || 'Bạn',
          handle: this.layout.currentUser()?.handle,
        },
      };
      this.commentsByPost.update((m) => ({ ...m, [key]: [created, ...(m[key] || [])] }));
      this.setCommentDraft(key, '');
      const patch = (p: FeedPost): FeedPost =>
        String(p.id) === key
          ? {
              ...p,
              comments_count: this.commentCount(p) + 1,
              stats: { ...(p.stats || {}), comments_count: this.commentCount(p) + 1 },
            }
          : p;
      this.allPosts.update((list) => list.map(patch));
      this.visiblePosts.update((list) => list.map(patch));
      this.toast.show('Đã gửi bình luận.', 'success');
    } catch {
      this.toast.show('Lỗi gửi bình luận.', 'error');
    }
  }

  copyPostLink(slug?: string): void {
    this.openMenuId.set(null);
    if (!this.isBrowser()) return;
    const url = `${window.location.origin}/post-detail?slug=${encodeURIComponent(slug || '')}`;
    void navigator.clipboard?.writeText(url);
    this.toast.show('Đã sao chép liên kết bài viết.', 'info');
  }

  openSaveNoteModal(post: FeedPost): void {
    this.openMenuId.set(null);
    if (!this.layout.isLoggedIn()) {
      this.layout.openAuthModal();
      return;
    }
    this.pendingClipPost.set(post);
    this.clipContent = '';
    this.clipImage = '';
    this.clipModalOpen.set(true);
  }

  async submitClipNote(): Promise<void> {
    const post = this.pendingClipPost();
    if (!post) return;
    try {
      const baseUrl = String(this.apiOrigin || '').replace(/\/+$/, '');
      await firstValueFrom(
        this.http.post(
          `${baseUrl}/api/notes`,
          {
            content: this.clipContent.trim(),
            image_url: this.clipImage.trim() || null,
            source_post: {
              id: post.id,
              title: post.title || '',
              slug: post.slug || '',
              author_name: post.author?.display_name || '',
            },
          },
          { headers: this.session.buildHeaders(true) },
        ),
      );
      const next = new Set(this.savedPostIds());
      next.add(String(post.id));
      this.savedPostIds.set(next);

      const refs = new Set(this.savedPostRefs());
      refs.add(`id:${post.id}`);
      if (post.slug) refs.add(`slug:${post.slug}`);
      this.savedPostRefs.set(refs);

      if (this.isBrowser()) {
        try {
          localStorage.setItem(SAVED_POSTS_KEY, JSON.stringify(Array.from(next)));
          const existingNotes = JSON.parse(localStorage.getItem(NOTES_STORAGE_KEY) || '[]');
          const arr = Array.isArray(existingNotes) ? existingNotes : [];
          arr.unshift({
            id: Date.now(),
            content: this.clipContent.trim(),
            image_url: this.clipImage.trim() || null,
            source_post: { id: post.id, title: post.title || '', slug: post.slug || '' },
            created_at: new Date().toISOString(),
          });
          localStorage.setItem(NOTES_STORAGE_KEY, JSON.stringify(arr));
        } catch {
          // ignore
        }
      }
      this.clipModalOpen.set(false);
      this.toast.show('Đã lưu ghi chú vào My Notes.', 'success');
    } catch {
      this.toast.show('Không lưu được ghi chú lên máy chủ.', 'error');
    }
  }

  openReportModal(type: 'post' | 'comment', postId: string | number, commentId: string | number | null): void {
    this.openMenuId.set(null);
    if (!this.layout.isLoggedIn()) {
      this.layout.openAuthModal();
      return;
    }
    this.reportTarget = { type, postId, commentId };
    this.reportReason = 'Nội dung spam hoặc quảng cáo trái phép';
    this.reportModalOpen.set(true);
  }

  async submitReport(): Promise<void> {
    const reason = this.reportReason.trim();
    if (!reason) return;
    const isComment = this.reportTarget.type === 'comment';
    try {
      const baseUrl = String(this.apiOrigin || '').replace(/\/+$/, '');
      await firstValueFrom(
        this.http.post(
          `${baseUrl}/api/reports`,
          {
            target_type: isComment ? 'comment' : 'post',
            target_id: isComment ? Number(this.reportTarget.commentId) : Number(this.reportTarget.postId),
            post_id: Number(this.reportTarget.postId),
            comment_id: isComment ? Number(this.reportTarget.commentId) : null,
            reason,
          },
          { headers: this.session.buildHeaders(true) },
        ),
      );
      this.reportModalOpen.set(false);
      this.toast.show('Đã gửi báo cáo vi phạm cho quản trị viên.', 'success');
    } catch {
      this.toast.show('Không thể gửi báo cáo.', 'error');
    }
  }

  openSuggestedModal(): void {
    this.suggestedModalLimit.set(SUGGESTED_PAGE_SIZE);
    this.suggestedModalOpen.set(true);
  }

  onSidebarSearch(): void {
    const q = this.sidebarSearch.trim();
    void this.router.navigate(['/search'], { queryParams: q ? { q } : {} });
  }
}
