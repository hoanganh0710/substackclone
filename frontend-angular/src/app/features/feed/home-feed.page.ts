import { CommonModule } from '@angular/common';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { environment } from '../../../environments/environment';
import { AuthService } from '../../core/auth.service';
import {
  ShellLang,
  ShellLayoutComponent,
  ShellNotification,
  SuggestedAuthor,
  TrendingItem,
} from '../../shared/shell-layout/shell-layout.component';

export interface FeedCategory {
  id: number | string;
  slug: string;
  name: string;
  name_en?: string;
}

export interface FeedPost {
  id: number | string;
  slug: string;
  title: string;
  excerpt?: string;
  content_html?: string;
  content?: string;
  thumbnail_url?: string | null;
  published_at?: string;
  created_at?: string;
  views_count?: number;
  likes_count?: number;
  comments_count?: number;
  category_id?: number | string;
  category_slug?: string;
  author_name?: string;
  author_handle?: string;
  author_avatar?: string | null;
  author?: {
    id?: number | string;
    display_name?: string;
    handle?: string;
    avatar_url?: string | null;
  };
}

@Component({
  selector: 'app-home-feed-page',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, ShellLayoutComponent],
  templateUrl: './feed-page.component.html',
})
export class HomeFeedPage implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly env = environment as { apiOrigin?: string; apiBaseUrl?: string };
  private readonly apiOrigin = (
    (this.env.apiOrigin || '').trim() ||
    (this.env.apiBaseUrl || '').replace(/\/api\/?$/, '').trim() ||
    'http://127.0.0.1:3000'
  ).replace(/\/+$/, '');
  private readonly baseUrl = (
    (this.env.apiBaseUrl || '').trim() || `${this.apiOrigin}/api`
  ).replace(/\/+$/, '');

  readonly auth = inject(AuthService);
  readonly lang = signal<ShellLang>(this.readInitialLang());
  readonly feedTab = signal<'for-you' | 'following'>('for-you');
  readonly selectedCategory = signal<string>('all');
  readonly searchQuery = signal<string>('');
  readonly loading = signal<boolean>(true);
  readonly errorMessage = signal<string>('');

  readonly categories = signal<FeedCategory[]>([]);
  readonly posts = signal<FeedPost[]>([]);
  readonly trendingPosts = signal<TrendingItem[]>([]);
  readonly suggestedAuthors = signal<SuggestedAuthor[]>([]);
  readonly notifications = signal<ShellNotification[]>([]);

  // Auth modal state
  readonly authModalOpen = signal(false);
  loginEmail = '';
  loginPassword = '';
  authError = '';
  authSubmitting = false;

  readonly filteredPosts = computed(() => {
    const q = this.searchQuery().trim().toLowerCase();
    const cat = this.selectedCategory();

    return this.posts().filter((p) => {
      const pCat = p.category_slug || '';
      if (cat !== 'all' && pCat && pCat !== cat) return false;
      if (!q) return true;
      const author = (p.author?.display_name || p.author_name || '').toLowerCase();
      const handle = (p.author?.handle || p.author_handle || '').toLowerCase();
      return (
        String(p.title || '').toLowerCase().includes(q) ||
        String(p.excerpt || '').toLowerCase().includes(q) ||
        author.includes(q) ||
        handle.includes(q)
      );
    });
  });

  private readInitialLang(): ShellLang {
    try {
      return localStorage.getItem('lang') === 'en' ? 'en' : 'vi';
    } catch {
      return 'vi';
    }
  }

  ngOnInit(): void {
    this.loadAll();
  }

  onLangChange(next: ShellLang): void {
    this.lang.set(next);
    try {
      localStorage.setItem('lang', next);
    } catch {
      // Bỏ qua lỗi storage
    }
    this.loadAll();
  }

  switchFeedTab(tab: 'for-you' | 'following'): void {
    if (tab === 'following' && !this.auth.isAuthenticated()) {
      this.openAuthModal();
      return;
    }
    this.feedTab.set(tab);
    this.loadPosts();
  }

  selectCategory(slug: string): void {
    this.selectedCategory.set(slug);
    this.loadPosts();
  }

  loadAll(): void {
    this.loadCategories();
    this.loadPosts();
    this.loadTrending();
    this.loadSuggestedAuthors();
    if (this.auth.isAuthenticated()) {
      this.loadNotifications();
    } else {
      this.notifications.set([]);
    }
  }

  loadCategories(): void {
    this.http.get<{ data?: FeedCategory[] } | FeedCategory[]>(`${this.baseUrl}/categories`).subscribe({
      next: (res) => {
        const list = Array.isArray(res) ? res : (res?.data ?? []);
        this.categories.set(list);
      },
      error: () => this.categories.set([]),
    });
  }

  loadPosts(): void {
    this.loading.set(true);
    this.errorMessage.set('');
    const params = new HttpParams()
      .set('lang', this.lang())
      .set('strict_lang', '1')
      .set('feed', this.feedTab());

    this.http.get<{ data?: FeedPost[] } | FeedPost[]>(`${this.baseUrl}/posts`, { params }).subscribe({
      next: (res) => {
        const list = Array.isArray(res) ? res : (res?.data ?? []);
        this.posts.set(list);
        this.loading.set(false);
      },
      error: () => {
        this.errorMessage.set(
          this.lang() === 'en' ? 'Failed to load feed.' : 'Không tải được danh sách bài viết.',
        );
        this.loading.set(false);
      },
    });
  }

  loadTrending(): void {
    const params = new HttpParams().set('lang', this.lang()).set('limit', '4');
    this.http.get<{ data?: TrendingItem[] } | TrendingItem[]>(`${this.baseUrl}/posts/trending`, { params }).subscribe({
      next: (res) => {
        const list = Array.isArray(res) ? res : (res?.data ?? []);
        this.trendingPosts.set(list);
      },
      error: () => this.trendingPosts.set([]),
    });
  }

  loadSuggestedAuthors(): void {
    const params = new HttpParams().set('limit', '12');
    this.http
      .get<{ data?: SuggestedAuthor[] } | SuggestedAuthor[]>(`${this.baseUrl}/users/suggested`, { params })
      .subscribe({
        next: (res) => {
          const list = Array.isArray(res) ? res : (res?.data ?? []);
          this.suggestedAuthors.set(list);
        },
        error: () => this.suggestedAuthors.set([]),
      });
  }

  loadNotifications(): void {
    const params = new HttpParams().set('lang', this.lang());
    this.http
      .get<{ data?: ShellNotification[] } | ShellNotification[]>(`${this.baseUrl}/notifications`, { params })
      .subscribe({
        next: (res) => {
          const list = Array.isArray(res) ? res : (res?.data ?? []);
          this.notifications.set(list);
        },
        error: () => this.notifications.set([]),
      });
  }

  onMarkAllRead(): void {
    this.http.patch(`${this.baseUrl}/notifications/read-all`, {}).subscribe({
      next: () => {
        this.notifications.update((list) => list.map((n) => ({ ...n, read: true, is_read: true })));
      },
    });
  }

  onToggleFollow(author: SuggestedAuthor): void {
    if (!this.auth.isAuthenticated()) {
      this.openAuthModal();
      return;
    }
    const method = author.is_following ? 'DELETE' : 'POST';
    this.http.request(method, `${this.baseUrl}/follows/${author.id}`).subscribe({
      next: () => {
        this.suggestedAuthors.update((list) =>
          list.map((a) => (a.id === author.id ? { ...a, is_following: !a.is_following } : a)),
        );
      },
    });
  }

  openAuthModal(): void {
    this.authError = '';
    this.authModalOpen.set(true);
  }

  closeAuthModal(): void {
    this.authModalOpen.set(false);
  }

  async submitLogin(): Promise<void> {
    if (!this.loginEmail.trim() || !this.loginPassword) return;
    this.authSubmitting = true;
    this.authError = '';
    try {
      await this.auth.login(this.loginEmail.trim(), this.loginPassword);
      this.authModalOpen.set(false);
      this.loginPassword = '';
      this.loadNotifications();
    } catch (err: any) {
      this.authError = err?.error?.message || 'Đăng nhập thất bại.';
    } finally {
      this.authSubmitting = false;
    }
  }

  async onLogout(): Promise<void> {
    await this.auth.logout();
    this.notifications.set([]);
    if (this.feedTab() === 'following') {
      this.feedTab.set('for-you');
      this.loadPosts();
    }
  }

  openComposer(): void {
    if (!this.auth.isAuthenticated()) {
      this.openAuthModal();
      return;
    }
    this.router.navigate(['/editor']);
  }

  categoryLabel(cat: FeedCategory): string {
    return this.lang() === 'en' && cat.name_en ? cat.name_en : cat.name;
  }

  postAuthorName(p: FeedPost): string {
    return p.author?.display_name || p.author_name || (this.lang() === 'en' ? 'Author' : 'Tác giả');
  }

  postAuthorHandle(p: FeedPost): string {
    return p.author?.handle || p.author_handle || 'user';
  }

  postAvatar(p: FeedPost): string {
    const src = p.author?.avatar_url || p.author_avatar;
    if (src) return src;
    return `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(this.postAuthorName(p))}`;
  }

  postExcerpt(p: FeedPost): string {
    if (p.excerpt) return p.excerpt;
    const raw = p.content_html || p.content || '';
    return raw.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  }
}
