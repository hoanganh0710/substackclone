import { CommonModule, isPlatformBrowser } from '@angular/common';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import {
  AfterViewInit,
  Component,
  ElementRef,
  HostListener,
  OnDestroy,
  OnInit,
  PLATFORM_ID,
  ViewChild,
  computed,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthService } from '../../core/auth.service';
import { I18nService } from '../../core/i18n.service';
import { ToastService } from '../../core/toast.service';
import { TranslatePipe } from '../../core/translate.pipe';

interface AuthorInfo {
  id?: number | string;
  display_name?: string;
  handle?: string;
  avatar_url?: string | null;
}

interface FeedPost {
  id: number | string;
  title?: string;
  slug?: string;
  content?: string;
  content_html?: string;
  thumbnail_url?: string;
  cover_image?: string;
  category_id?: number | string;
  category?: { slug?: string };
  category_slug?: string;
  lang?: string;
  language?: string;
  locale?: string;
  author_id?: number | string;
  author?: AuthorInfo;
  author_name?: string;
  published_at?: string;
  created_at?: string;
  views_count?: number;
  view_count?: number;
  views?: number;
  stats?: {
    views_count?: number;
    comments_count?: number;
    reactions_count?: number;
    user_reaction?: boolean;
  };
  comments_count?: number;
  reactions_count?: number;
  like_count?: number;
}

interface CategoryItem {
  id?: number | string;
  slug?: string;
  name?: string;
  name_vi?: string;
  name_en?: string;
  label_en?: string;
}

interface SuggestedAuthor {
  id: number | string;
  display_name?: string;
  handle?: string;
  avatar_url?: string;
  posts_count?: number;
  followers_count?: number;
}

interface CommentItem {
  id: number | string;
  content: string;
  author?: AuthorInfo;
}

const NOTES_STORAGE_KEY = 'substack_demo_notes_v1';
const FEED_SEEN_KEY = 'feed_seen_post_ids';
const SAVED_POSTS_KEY = 'saved_post_ids';
const INTERESTS_STORAGE_KEY = 'interest_category_ids';
const PREFERRED_CATEGORY_IDS_KEY = 'preferred_category_ids';
const POSTS_PER_PAGE = 5;
const SUGGESTED_PAGE_SIZE = 8;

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
  selector: 'app-home-feed-page',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, TranslatePipe],
  templateUrl: './home-feed.page.html',
})
export class HomeFeedPage implements OnInit, AfterViewInit, OnDestroy {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly i18n = inject(I18nService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  private readonly platformId = inject(PLATFORM_ID);

  @ViewChild('sentinel') sentinelRef?: ElementRef<HTMLElement>;

  readonly currentUser = computed(() => this.auth.user());
  readonly isLoggedIn = computed(() => Boolean(this.auth.isLoggedIn() && this.auth.user()));
  readonly canCompose = computed(() => {
    if (!this.isLoggedIn()) return false;
    const role = this.auth.getRole();
    const roleId = Number(this.auth.user()?.role_id ?? 0);
    return role === 'blogger' || role === 'admin' || roleId === 1 || roleId === 2;
  });

  readonly currentFeedMode = signal<'for_you' | 'following'>('for_you');
  readonly currentSelectedCategory = signal<string>('all');
  readonly categories = signal<CategoryItem[]>([]);
  readonly loadingFeed = signal(true);
  readonly loadingMore = signal(false);
  readonly feedErrorMessage = signal('');

  private allFeedPosts: FeedPost[] = [];
  readonly visiblePosts = signal<FeedPost[]>([]);
  readonly hasMorePosts = signal(true);
  readonly popularPosts = signal<FeedPost[]>([]);
  readonly recommendedAuthors = signal<SuggestedAuthor[]>([]);

  readonly sidebarSearch = signal('');
  readonly openMenuId = signal<string | null>(null);
  readonly followMap = signal<Record<string, boolean>>({});
  readonly likedPostIds = signal<Record<string, boolean>>({});
  readonly savedPostIds = signal<Record<string, boolean>>({});
  readonly openCommentPostIds = signal<Set<string>>(new Set());
  readonly commentsByPost = signal<Record<string, CommentItem[]>>({});
  readonly commentDrafts = signal<Record<string, string>>({});

  readonly reportModalOpen = signal(false);
  readonly reportTarget = signal<{
    type: 'post' | 'comment';
    postId: number | string;
    commentId: number | string | null;
  }>({
    type: 'post',
    postId: '',
    commentId: null,
  });
  readonly reportPreset = signal('Nội dung spam hoặc quảng cáo trái phép');
  reportReason = 'Nội dung spam hoặc quảng cáo trái phép';

  readonly pendingClipPost = signal<FeedPost | null>(null);
  clippedNoteContent = '';
  clippedNoteImage = '';

  readonly suggestedModalOpen = signal(false);
  readonly suggestedAuthorsCache = signal<SuggestedAuthor[]>([]);
  readonly suggestedShownCount = signal(SUGGESTED_PAGE_SIZE);

  private scrollObserver: IntersectionObserver | null = null;
  private readonly apiOrigin = environment.apiOrigin.replace(/\/+$/, '');

  ngOnInit(): void {
    this.hydrateSavedPosts();
    void Promise.all([this.loadCategories(), this.fetchHomeFeed(true), this.loadSuggestedAuthors()]);
  }

  ngAfterViewInit(): void {
    if (!isPlatformBrowser(this.platformId) || !this.sentinelRef?.nativeElement) return;
    this.scrollObserver = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && this.hasMorePosts() && !this.loadingMore() && !this.feedErrorMessage()) {
          this.appendNextBatch();
        }
      },
      { rootMargin: '240px' },
    );
    this.scrollObserver.observe(this.sentinelRef.nativeElement);
  }

  ngOnDestroy(): void {
    this.scrollObserver?.disconnect();
  }

  @HostListener('document:click')
  onDocumentClick(): void {
    this.openMenuId.set(null);
  }

  private authHeaders(): HttpHeaders {
    const token = this.auth.getToken();
    const user = this.auth.getUser();
    const headers: Record<string, string> = {};
    if (token) headers['Authorization'] = `Bearer ${token}`;
    if (user?.id != null) headers['x-user-id'] = String(user.id);
    return new HttpHeaders(headers);
  }

  private getLangCode(): 'vi' | 'en' {
    const raw = (this.i18n.currentLang() || 'vi').toLowerCase().slice(0, 2);
    return raw === 'en' ? 'en' : 'vi';
  }

  categoryKey(cat: CategoryItem): string {
    return String(cat.id ?? cat.slug ?? cat.name ?? '');
  }

  getLocalizedCategoryName(cat: CategoryItem): string {
    const lang = this.getLangCode();
    if (lang === 'en') {
      if (cat.name_en) return cat.name_en;
      if (cat.label_en) return cat.label_en;
      const slug = String(cat.slug || '').toLowerCase();
      if (CATEGORY_EN_MAP[slug]) return CATEGORY_EN_MAP[slug];
    }
    return cat.name_vi || cat.name || cat.slug || '';
  }

  private async loadCategories(): Promise<void> {
    try {
      const res = await firstValueFrom(
        this.http.get<{ success?: boolean; data?: CategoryItem[] }>(`${this.apiOrigin}/api/categories`),
      );
      if (res?.success && Array.isArray(res.data) && res.data.length > 0) {
        this.categories.set(res.data);
        return;
      }
    } catch {
      // Fallback below
    }
    this.categories.set(FALLBACK_CATEGORIES);
  }

  switchFeedMode(mode: 'for_you' | 'following'): void {
    if (mode === 'following' && !this.isLoggedIn()) {
      void this.router.navigate(['/login'], { queryParams: { returnUrl: '/' } });
      return;
    }
    this.currentFeedMode.set(mode);
    void this.fetchHomeFeed(true);
  }

  filterByCategory(key: string): void {
    this.currentSelectedCategory.set(key || 'all');
    void this.fetchHomeFeed(true);
  }

  resetFeedFilters(): void {
    this.currentFeedMode.set('for_you');
    this.currentSelectedCategory.set('all');
    void this.fetchHomeFeed(true);
  }

  async fetchHomeFeed(reset = true): Promise<void> {
    if (reset) {
      this.loadingFeed.set(true);
      this.feedErrorMessage.set('');
      this.visiblePosts.set([]);
      this.hasMorePosts.set(true);
    }

    try {
      const lang = this.getLangCode();
      const params = new URLSearchParams({
        lang,
        strict_lang: '1',
        feed: this.currentFeedMode(),
      });

      const res = await firstValueFrom(
        this.http.get<{ success?: boolean; data?: FeedPost[]; message?: string }>(
          `${this.apiOrigin}/posts?${params.toString()}`,
          { headers: this.authHeaders(), withCredentials: true },
        ),
      );

      let list = Array.isArray(res?.data) ? res.data : [];
      list = list.filter((p) => {
        const postLang = String(p.lang || p.language || p.locale || '').toLowerCase().slice(0, 2);
        return !postLang || postLang === lang;
      });

      const selectedCat = this.currentSelectedCategory();
      if (selectedCat !== 'all') {
        const matchCat = this.categories().find((c) => this.categoryKey(c) === selectedCat);
        list = list.filter(
          (p) =>
            String(p.category_id) === selectedCat ||
            (matchCat?.id != null && String(p.category_id) === String(matchCat.id)) ||
            (matchCat?.slug && (p.category?.slug === matchCat.slug || p.category_slug === matchCat.slug)),
        );
      }

      this.allFeedPosts = list;
      const firstSlice = list.slice(0, POSTS_PER_PAGE);
      this.visiblePosts.set(firstSlice);
      this.hasMorePosts.set(firstSlice.length < list.length);

      const likedInit: Record<string, boolean> = {};
      for (const p of list) {
        if (p.stats?.user_reaction) likedInit[String(p.id)] = true;
      }
      this.likedPostIds.set(likedInit);

      const topPopular = [...list]
        .sort((a, b) => this.getPostViews(b) - this.getPostViews(a) || Number(b.id) - Number(a.id))
        .slice(0, 4);
      this.popularPosts.set(topPopular);

      if (isPlatformBrowser(this.platformId) && this.currentFeedMode() !== 'following') {
        try {
          const prev = JSON.parse(sessionStorage.getItem(FEED_SEEN_KEY) || '[]');
          const merged = Array.from(
            new Set([...(Array.isArray(prev) ? prev : []), ...firstSlice.map((p) => String(p.id))]),
          ).slice(-20);
          sessionStorage.setItem(FEED_SEEN_KEY, JSON.stringify(merged));
        } catch {
          // ignore
        }
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Không thể kết nối tới máy chủ bài viết.';
      this.feedErrorMessage.set(msg);
      this.allFeedPosts = [];
      this.visiblePosts.set([]);
    } finally {
      this.loadingFeed.set(false);
    }
  }

  appendNextBatch(): void {
    if (this.loadingMore() || !this.hasMorePosts()) return;
    this.loadingMore.set(true);
    const current = this.visiblePosts();
    const nextEnd = Math.min(current.length + POSTS_PER_PAGE, this.allFeedPosts.length);
    const nextSlice = this.allFeedPosts.slice(0, nextEnd);
    this.visiblePosts.set(nextSlice);
    this.hasMorePosts.set(nextSlice.length < this.allFeedPosts.length);
    this.loadingMore.set(false);
  }

  getAuthor(post: FeedPost): AuthorInfo {
    return (
      post.author || {
        display_name: post.author_name || `Tác giả #${post.author_id || ''}`,
        handle: 'author',
        avatar_url: '',
      }
    );
  }

  getCoverUrl(post: FeedPost): string {
    return post.thumbnail_url || post.cover_image || '';
  }

  stripHtml(html: string): string {
    return html.replace(/<[^>]*>?/gm, '');
  }

  formatDate(dateStr?: string): string {
    if (!dateStr) return '';
    const d = new Date(dateStr);
    return Number.isNaN(d.getTime()) ? dateStr : d.toLocaleDateString('vi-VN');
  }

  formatNumber(n: number): string {
    return new Intl.NumberFormat('vi-VN').format(n || 0);
  }

  getPostViews(post: FeedPost): number {
    return Number(post.stats?.views_count ?? post.views_count ?? post.view_count ?? post.views ?? 0) || 0;
  }

  getLikesCount(post: FeedPost): number {
    return Number(post.stats?.reactions_count ?? post.reactions_count ?? post.like_count ?? 0) || 0;
  }

  getCommentsCount(post: FeedPost): number {
    return Number(post.stats?.comments_count ?? post.comments_count ?? 0) || 0;
  }

  isPostLiked(post: FeedPost): boolean {
    return Boolean(this.likedPostIds()[String(post.id)] ?? post.stats?.user_reaction);
  }

  isFollowing(authorId?: number | string): boolean {
    if (authorId == null) return false;
    return Boolean(this.followMap()[String(authorId)]);
  }

  toggleMenu(id: string): void {
    this.openMenuId.set(this.openMenuId() === id ? null : id);
  }

  openPostDetail(slug?: string): void {
    if (!slug) return;
    void this.router.navigate(['/post-detail'], { queryParams: { slug } });
  }

  onSidebarSearchEnter(): void {
    const q = this.sidebarSearch().trim();
    void this.router.navigate(['/search'], { queryParams: q ? { q } : {} });
  }

  async handleReaction(post: FeedPost): Promise<void> {
    if (!this.isLoggedIn()) {
      void this.router.navigate(['/login'], { queryParams: { returnUrl: '/' } });
      return;
    }
    const key = String(post.id);
    const prevLiked = this.isPostLiked(post);
    const nextLiked = !prevLiked;
    this.likedPostIds.update((m) => ({ ...m, [key]: nextLiked }));

    try {
      const res = await firstValueFrom(
        this.http.post<{ success?: boolean; data?: { total?: number; my_reaction?: boolean } }>(
          `${this.apiOrigin}/api/posts/${post.id}/reactions`,
          { type: 'like' },
          { headers: this.authHeaders() },
        ),
      );
      const total = res?.data?.total;
      if (typeof total === 'number') {
        post.stats = { ...(post.stats || {}), reactions_count: Math.max(0, total) };
      }
      this.toast.show(
        nextLiked ? 'Bạn đã thích bài viết!' : 'Đã bỏ thích bài viết.',
        nextLiked ? 'success' : 'info',
      );
    } catch {
      this.likedPostIds.update((m) => ({ ...m, [key]: prevLiked }));
      this.toast.show('Lỗi thả cảm xúc.', 'error');
    }
  }

  toggleInlineCommentBox(postId: number | string): void {
    const key = String(postId);
    const set = new Set(this.openCommentPostIds());
    if (set.has(key)) {
      set.delete(key);
    } else {
      set.add(key);
      void this.loadPostComments(postId);
    }
    this.openCommentPostIds.set(set);
  }

  private async loadPostComments(postId: number | string): Promise<void> {
    const key = String(postId);
    try {
      const res = await firstValueFrom(
        this.http.get<{ success?: boolean; data?: CommentItem[] }>(`${this.apiOrigin}/api/posts/${postId}/comments`),
      );
      if (Array.isArray(res?.data)) {
        this.commentsByPost.update((m) => ({ ...m, [key]: res.data!.slice(-5).reverse() }));
      }
    } catch {
      // ignore
    }
  }

  setCommentDraft(postIdStr: string, val: string): void {
    this.commentDrafts.update((m) => ({ ...m, [postIdStr]: val }));
  }

  replyInlineComment(postIdStr: string, handle: string): void {
    if (!handle) return;
    const current = this.commentDrafts()[postIdStr] || '';
    if (!current.includes(`@${handle}`)) {
      this.setCommentDraft(postIdStr, `@${handle} ${current}`.trimStart());
    }
  }

  async submitInlineComment(post: FeedPost): Promise<void> {
    if (!this.isLoggedIn()) {
      void this.router.navigate(['/login'], { queryParams: { returnUrl: '/' } });
      return;
    }
    const key = String(post.id);
    const content = (this.commentDrafts()[key] || '').trim();
    if (!content) {
      this.toast.show('Vui lòng nhập nội dung bình luận.', 'warning');
      return;
    }

    try {
      const res = await firstValueFrom(
        this.http.post<{ success?: boolean; data?: CommentItem }>(
          `${this.apiOrigin}/api/posts/${post.id}/comments`,
          { content },
          { headers: this.authHeaders() },
        ),
      );
      const created: CommentItem = res?.data || {
        id: Date.now(),
        content,
        author: this.currentUser() || { display_name: 'Bạn', handle: 'user' },
      };
      this.commentsByPost.update((m) => ({ ...m, [key]: [created, ...(m[key] || [])] }));
      post.stats = { ...(post.stats || {}), comments_count: this.getCommentsCount(post) + 1 };
      this.setCommentDraft(key, '');
      this.toast.show('Đã gửi bình luận.', 'success');
    } catch {
      this.toast.show('Lỗi gửi bình luận.', 'error');
    }
  }

  async toggleFollowAuthor(authorId: number | string, authorName: string): Promise<void> {
    if (!this.isLoggedIn()) {
      void this.router.navigate(['/login'], { queryParams: { returnUrl: '/' } });
      return;
    }
    const key = String(authorId);
    const prev = this.isFollowing(authorId);
    const next = !prev;
    this.followMap.update((m) => ({ ...m, [key]: next }));
    this.toast.show(
      next ? `Đã theo dõi ${authorName}.` : `Đã bỏ theo dõi ${authorName}.`,
      next ? 'success' : 'info',
    );

    try {
      const res = await firstValueFrom(
        this.http.post<{ following?: boolean; is_following?: boolean }>(
          `${this.apiOrigin}/api/follows/toggle`,
          { target_user_id: authorId },
          { headers: this.authHeaders() },
        ),
      );
      const serverFollowing = Boolean(res?.following ?? res?.is_following ?? next);
      this.followMap.update((m) => ({ ...m, [key]: serverFollowing }));
      if (this.currentFeedMode() === 'following' && !serverFollowing) {
        void this.fetchHomeFeed(true);
      }
    } catch {
      this.followMap.update((m) => ({ ...m, [key]: prev }));
      this.toast.show('Không thể cập nhật theo dõi.', 'error');
    }
  }

  private hydrateSavedPosts(): void {
    if (!isPlatformBrowser(this.platformId)) return;
    try {
      const raw = JSON.parse(localStorage.getItem(SAVED_POSTS_KEY) || '[]');
      if (Array.isArray(raw)) {
        const map: Record<string, boolean> = {};
        for (const id of raw) map[String(id)] = true;
        this.savedPostIds.set(map);
      }
    } catch {
      // ignore
    }
  }

  isPostSaved(post: FeedPost): boolean {
    return Boolean(this.savedPostIds()[String(post.id)]);
  }

  openSavePostNoteModal(post: FeedPost): void {
    this.openMenuId.set(null);
    if (!this.isLoggedIn()) {
      void this.router.navigate(['/login'], { queryParams: { returnUrl: '/' } });
      return;
    }
    this.clippedNoteContent = '';
    this.clippedNoteImage = '';
    this.pendingClipPost.set(post);
  }

  closeSavePostNoteModal(): void {
    this.pendingClipPost.set(null);
  }

  async submitClippedNote(): Promise<void> {
    const post = this.pendingClipPost();
    if (!post) return;
    const payload = {
      content: this.clippedNoteContent.trim(),
      image_url: this.clippedNoteImage.trim() || null,
      source_post: {
        id: post.id,
        title: post.title || '',
        slug: post.slug || '',
        author_name: this.getAuthor(post).display_name || '',
      },
    };
    try {
      await firstValueFrom(
        this.http.post(`${this.apiOrigin}/api/notes`, payload, { headers: this.authHeaders() }),
      );
      const key = String(post.id);
      this.savedPostIds.update((m) => ({ ...m, [key]: true }));
      if (isPlatformBrowser(this.platformId)) {
        localStorage.setItem(SAVED_POSTS_KEY, JSON.stringify(Object.keys(this.savedPostIds())));
        try {
          const notes = JSON.parse(localStorage.getItem(NOTES_STORAGE_KEY) || '[]');
          notes.unshift({ ...payload, id: Date.now(), created_at: new Date().toISOString() });
          localStorage.setItem(NOTES_STORAGE_KEY, JSON.stringify(notes));
        } catch {
          // ignore
        }
      }
      this.closeSavePostNoteModal();
      this.toast.show('Đã lưu ghi chú vào My Notes.', 'success');
    } catch {
      this.toast.show('Không lưu được ghi chú lên máy chủ.', 'error');
    }
  }

  copyPostLink(slug: string): void {
    this.openMenuId.set(null);
    if (isPlatformBrowser(this.platformId)) {
      const url = `${window.location.origin}/post-detail?slug=${encodeURIComponent(slug)}`;
      void navigator.clipboard?.writeText(url);
    }
    this.toast.show('Đã sao chép liên kết bài viết.', 'info');
  }

  openReportModal(type: 'post' | 'comment', postId: number | string, commentId: number | string | null): void {
    this.openMenuId.set(null);
    if (!this.isLoggedIn()) {
      void this.router.navigate(['/login'], { queryParams: { returnUrl: '/' } });
      return;
    }
    this.reportTarget.set({ type, postId, commentId });
    this.reportPreset.set('Nội dung spam hoặc quảng cáo trái phép');
    this.reportReason = 'Nội dung spam hoặc quảng cáo trái phép';
    this.reportModalOpen.set(true);
  }

  closeReportModal(): void {
    this.reportModalOpen.set(false);
  }

  onReportPresetChange(val: string): void {
    this.reportPreset.set(val);
    if (val) this.reportReason = val;
  }

  async submitReport(): Promise<void> {
    const target = this.reportTarget();
    const reason = this.reportReason.trim();
    if (!reason) return;
    try {
      await firstValueFrom(
        this.http.post(
          `${this.apiOrigin}/api/reports`,
          {
            target_type: target.type,
            target_id: target.type === 'comment' ? Number(target.commentId) : Number(target.postId),
            post_id: Number(target.postId),
            comment_id: target.commentId ? Number(target.commentId) : null,
            reason,
          },
          { headers: this.authHeaders() },
        ),
      );
      this.closeReportModal();
      this.toast.show('Đã gửi báo cáo vi phạm cho quản trị viên.', 'success');
    } catch {
      this.toast.show('Không thể gửi báo cáo.', 'error');
    }
  }

  private async loadSuggestedAuthors(): Promise<void> {
    try {
      const prefIds = this.readPreferredCategoryIds();
      const params = new URLSearchParams({ limit: '50' });
      if (prefIds.length > 0) params.set('interests', prefIds.join(','));
      const res = await firstValueFrom(
        this.http.get<{ success?: boolean; data?: SuggestedAuthor[] }>(
          `${this.apiOrigin}/api/users/suggested-authors?${params.toString()}`,
        ),
      );
      const list = Array.isArray(res?.data) ? res.data : [];
      this.suggestedAuthorsCache.set(list);
      this.recommendedAuthors.set(list.slice(0, 3));
    } catch {
      // ignore
    }
  }

  private readPreferredCategoryIds(): number[] {
    if (!isPlatformBrowser(this.platformId)) return [];
    try {
      const pref = JSON.parse(localStorage.getItem(PREFERRED_CATEGORY_IDS_KEY) || '[]');
      if (Array.isArray(pref) && pref.length > 0) return pref.map(Number).filter((n) => n > 0);
      const legacy = JSON.parse(localStorage.getItem(INTERESTS_STORAGE_KEY) || '[]');
      if (Array.isArray(legacy) && legacy.length > 0) return legacy.map(Number).filter((n) => n > 0);
    } catch {
      // ignore
    }
    return [];
  }

  openSuggestedAuthorsModal(): void {
    this.suggestedShownCount.set(SUGGESTED_PAGE_SIZE);
    this.suggestedModalOpen.set(true);
  }

  closeSuggestedAuthorsModal(): void {
    this.suggestedModalOpen.set(false);
  }

  suggestedModalSlice(): SuggestedAuthor[] {
    return this.suggestedAuthorsCache().slice(0, this.suggestedShownCount());
  }

  appendMoreSuggestedAuthors(): void {
    this.suggestedShownCount.update((c) => Math.min(this.suggestedAuthorsCache().length, c + SUGGESTED_PAGE_SIZE));
  }
}
