import { CommonModule, isPlatformBrowser } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, OnInit, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { API_ORIGIN } from '../../core/api-origin.token';
import { LayoutStateService } from '../../core/layout-state.service';

interface CategoryItem {
  id: number | string;
  slug: string;
  name?: string;
  name_vi?: string;
  name_en?: string;
  is_active?: boolean | number;
}

interface TagItem {
  id: number | string;
  slug: string;
  name?: string;
  name_vi?: string;
  name_en?: string;
}

interface SearchPost {
  id: number | string;
  slug: string;
  title: string;
  content?: string;
  content_html?: string;
  published_at?: string;
  created_at?: string;
  category_id?: number | string | null;
  category?: CategoryItem | null;
  category_slug?: string;
  tags?: TagItem[];
  author_name?: string;
  author_handle?: string;
  author_avatar?: string;
  author?: { display_name?: string; handle?: string; avatar_url?: string };
  views_count?: number;
  view_count?: number;
  views?: number;
}

const FALLBACK_CATEGORIES: CategoryItem[] = [
  { id: 1, slug: 'technology', name: 'Công nghệ & AI', name_en: 'Technology & AI', is_active: true },
  { id: 2, slug: 'programming', name: 'Lập trình & Kỹ thuật phần mềm', name_en: 'Programming & Software Engineering', is_active: true },
  { id: 3, slug: 'cloud-devops', name: 'Hạ tầng, Cloud & DevOps', name_en: 'Infrastructure, Cloud & DevOps', is_active: true },
  { id: 4, slug: 'design-ux', name: 'Thiết kế, Sản phẩm & UX', name_en: 'Design, Product & UX', is_active: true },
  { id: 5, slug: 'business-finance', name: 'Kinh tế, Tài chính & Khởi nghiệp', name_en: 'Business, Finance & Startups', is_active: true },
  { id: 6, slug: 'science-education', name: 'Khoa học & Giáo dục', name_en: 'Science & Education', is_active: true },
  { id: 7, slug: 'society-policy', name: 'Xã hội, Pháp luật & Chính sách', name_en: 'Society, Law & Policy', is_active: true },
  { id: 8, slug: 'culture-lifestyle', name: 'Văn hóa, Đời sống & Góc nhìn', name_en: 'Culture, Lifestyle & Perspectives', is_active: true },
];

@Component({
  selector: 'app-search',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <main class="flex-1 min-w-0 px-4 sm:px-8 py-6 max-w-6xl w-full space-y-5">
      <div>
        <h1 class="text-2xl sm:text-3xl font-extrabold text-white mb-1.5">Tìm kiếm &amp; Khám phá</h1>
        <p class="text-xs sm:text-sm text-gray-400">Tìm kiếm bài viết theo từ khóa, tác giả và các thẻ chủ đề (tags).</p>
      </div>

      <div class="relative">
        <i class="fa-solid fa-magnifying-glass absolute left-4 top-3.5 text-gray-400 text-sm"></i>
        <input
          type="text"
          [ngModel]="query()"
          (ngModelChange)="query.set($event)"
          (keydown.enter)="executeSearch(true)"
          placeholder="Nhập từ khóa tìm kiếm (tiêu đề, nội dung, tên tác giả)..."
          class="w-full bg-sidebarBg border border-borderDark focus:border-substackOrange rounded-2xl pl-11 pr-24 py-3 text-sm text-white placeholder-gray-500 focus:outline-none shadow-md transition"
        />
        <button
          type="button"
          (click)="executeSearch(true)"
          class="absolute right-2 top-2 bg-substackOrange hover:bg-substackOrangeHover text-white px-4 py-1.5 rounded-xl text-xs font-semibold transition shadow"
        >
          Tìm kiếm
        </button>
      </div>

      <!-- Tag chips -->
      <div class="space-y-2">
        <div class="flex items-center justify-between gap-2">
          <span class="text-xs font-semibold uppercase tracking-wider text-gray-400 flex items-center gap-1.5">
            <i class="fa-solid fa-hashtag text-substackOrange"></i> Thẻ chủ đề (Tags):
          </span>
          @if (selectedTagSlug()) {
            <button type="button" (click)="toggleTagFilter(null)" class="text-[11px] text-substackOrange hover:underline">
              Xóa bộ lọc tag
            </button>
          }
        </div>
        <div class="flex flex-wrap gap-2 text-xs">
          <button
            type="button"
            (click)="toggleTagFilter(null)"
            class="px-3.5 py-1.5 rounded-full border transition font-medium"
            [class.border-substackOrange]="!selectedTagSlug()"
            [class.bg-substackOrange]="!selectedTagSlug()"
            [class.text-white]="!selectedTagSlug()"
            [class.border-borderDark]="!!selectedTagSlug()"
            [class.bg-cardBg]="!!selectedTagSlug()"
            [class.text-gray-300]="!!selectedTagSlug()"
          >
            Tất cả
          </button>
          @for (t of tags(); track t.slug) {
            <button
              type="button"
              (click)="toggleTagFilter(t.slug)"
              class="px-3.5 py-1.5 rounded-full border transition font-medium"
              [class.border-substackOrange]="selectedTagSlug() === t.slug"
              [class.bg-substackOrange]="selectedTagSlug() === t.slug"
              [class.text-white]="selectedTagSlug() === t.slug"
              [class.border-borderDark]="selectedTagSlug() !== t.slug"
              [class.bg-cardBg]="selectedTagSlug() !== t.slug"
              [class.text-gray-300]="selectedTagSlug() !== t.slug"
            >
              # {{ getTagLabel(t) }}
            </button>
          }
        </div>
      </div>

      <!-- Filters & sort -->
      <div class="flex flex-wrap items-center justify-between gap-3 border-b border-borderDark pb-3">
        <div class="text-xs text-gray-400 font-medium">
          @if (loading()) {
            Đang tải kết quả...
          } @else if (filteredPosts().length === 0) {
            0 kết quả
          } @else {
            Tìm thấy {{ filteredPosts().length }} bài viết
          }
        </div>
        <div class="flex flex-wrap items-center gap-3 text-xs">
          <div class="flex items-center space-x-1.5">
            <span class="text-gray-500">Tag:</span>
            <select [ngModel]="selectedTagSlug() || ''" (ngModelChange)="toggleTagFilter($event || null)" class="bg-cardBg border border-borderDark rounded-lg px-2.5 py-1 text-gray-300 focus:outline-none focus:border-substackOrange">
              <option value="">Tất cả tags</option>
              @for (t of tags(); track t.slug) {
                <option [value]="t.slug"># {{ getTagLabel(t) }}</option>
              }
            </select>
          </div>
          <div class="flex items-center space-x-1.5">
            <span class="text-gray-500">Danh mục:</span>
            <select [ngModel]="selectedCategorySlug() || ''" (ngModelChange)="onCategoryChange($event || null)" class="bg-cardBg border border-borderDark rounded-lg px-2.5 py-1 text-gray-300 focus:outline-none focus:border-substackOrange">
              <option value="">Tất cả danh mục</option>
              @for (c of activeCategories(); track c.slug) {
                <option [value]="c.slug">{{ getCategoryLabel(c) }}</option>
              }
            </select>
          </div>
          <div class="flex items-center space-x-1.5">
            <span class="text-gray-500">Sắp xếp:</span>
            <select [ngModel]="sortBy()" (ngModelChange)="sortBy.set($event); syncUrl()" class="bg-cardBg border border-borderDark rounded-lg px-2.5 py-1 text-gray-300 focus:outline-none focus:border-substackOrange">
              <option value="newest">Mới nhất</option>
              <option value="popular">Đọc nhiều nhất</option>
            </select>
          </div>
        </div>
      </div>

      <!-- Results -->
      @if (loading()) {
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          @for (i of [1, 2, 3, 4]; track i) {
            <div class="bg-sidebarBg border border-borderDark rounded-2xl p-5 space-y-3 animate-pulse">
              <div class="w-1/2 h-5 bg-borderDark rounded"></div>
              <div class="w-full h-12 bg-borderDark rounded"></div>
            </div>
          }
        </div>
      } @else if (filteredPosts().length === 0) {
        <div class="bg-sidebarBg border border-borderDark rounded-2xl p-10 text-center space-y-3">
          <i class="fa-solid fa-magnifying-glass text-2xl text-gray-400"></i>
          <h3 class="text-sm font-bold text-white">Không tìm thấy bài viết phù hợp</h3>
          <button type="button" (click)="resetSearch()" class="text-xs text-substackOrange font-medium hover:underline">Xóa bộ lọc</button>
        </div>
      } @else {
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          @for (post of pagedPosts(); track post.id) {
            @let cat = resolveCategory(post);
            <div class="bg-sidebarBg border border-borderDark hover:border-gray-600 rounded-2xl p-4 sm:p-5 transition shadow-sm flex flex-col justify-between space-y-3">
              <div class="space-y-3">
                <div class="flex items-center space-x-2.5">
                  <span class="w-7 h-7 rounded-full bg-cardBg border border-borderDark text-[10px] font-bold text-white flex items-center justify-center flex-shrink-0">
                    {{ layout.getInitials(authorName(post)) }}
                  </span>
                  <span class="text-xs font-bold text-white truncate">{{ authorName(post) }}</span>
                  <span class="text-xs text-gray-500">•</span>
                  <span class="text-[11px] text-gray-400 flex-shrink-0">{{ layout.formatDate(post.published_at || post.created_at) }}</span>
                </div>
                <a [routerLink]="['/post-detail']" [queryParams]="{ slug: post.slug }" class="block group">
                  <h3 class="text-base font-bold text-white group-hover:text-substackOrange transition line-clamp-2 leading-snug">{{ post.title }}</h3>
                  <p class="text-xs sm:text-sm text-gray-300 line-clamp-3 mt-1 leading-relaxed">{{ stripHtml(post.content_html || post.content || '') }}</p>
                </a>
              </div>
              <div class="flex items-center justify-between text-xs text-gray-400 pt-2 border-t border-borderDark/60">
                <div class="flex items-center gap-1.5 flex-wrap">
                  @for (t of (post.tags || []).slice(0, 3); track t.slug || t.name) {
                    <button type="button" (click)="toggleTagFilter(t.slug || normalizeSlug(t.name || ''))" class="bg-cardBg hover:border-substackOrange border border-borderDark px-2 py-0.5 rounded-full text-[10px] text-gray-300 transition">
                      # {{ getTagLabel(t) }}
                    </button>
                  }
                  @if (cat) {
                    <span class="bg-substackOrange/15 border border-substackOrange/40 px-2 py-0.5 rounded-full text-[10px] text-substackOrange font-semibold">
                      <i class="fa-regular fa-folder-open mr-1"></i>{{ getCategoryLabel(cat) }}
                    </span>
                  }
                </div>
                <span class="text-[11px] text-gray-500 flex-shrink-0 tabular-nums">
                  <i class="fa-regular fa-eye mr-1"></i>{{ layout.formatNumber(viewsOf(post)) }}
                </span>
              </div>
            </div>
          }
        </div>

        @if (totalPages() > 1) {
          <div class="flex items-center justify-center gap-2 pt-2 text-xs">
            <button type="button" [disabled]="page() <= 1" (click)="setPage(page() - 1)" class="px-3 py-1.5 rounded-lg bg-cardBg border border-borderDark disabled:opacity-40">Trước</button>
            <span class="text-gray-400 px-2 tabular-nums">Trang {{ page() }} / {{ totalPages() }}</span>
            <button type="button" [disabled]="page() >= totalPages()" (click)="setPage(page() + 1)" class="px-3 py-1.5 rounded-lg bg-cardBg border border-borderDark disabled:opacity-40">Sau</button>
          </div>
        }
      }
    </main>
  `,
})
export class SearchComponent implements OnInit {
  readonly layout = inject(LayoutStateService);
  private readonly http = inject(HttpClient);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly apiOrigin = inject(API_ORIGIN);
  private readonly platformId = inject(PLATFORM_ID);

  readonly loading = signal(true);
  readonly query = signal('');
  readonly selectedTagSlug = signal<string | null>(null);
  readonly selectedCategorySlug = signal<string | null>(null);
  readonly sortBy = signal<'newest' | 'popular'>('newest');
  readonly page = signal(1);
  readonly pageSize = 10;

  readonly categories = signal<CategoryItem[]>(FALLBACK_CATEGORIES);
  readonly tags = signal<TagItem[]>([]);
  readonly posts = signal<SearchPost[]>([]);

  readonly activeCategories = computed(() =>
    this.categories().filter((c) => c.is_active !== false && c.is_active !== 0),
  );

  readonly filteredPosts = computed(() => {
    const q = this.query().trim().toLowerCase();
    const tagSlug = this.selectedTagSlug();
    const catSlug = this.selectedCategorySlug();
    const sort = this.sortBy();

    let list = [...this.posts()];

    if (tagSlug) {
      const target = this.normalizeSlug(tagSlug);
      list = list.filter((p) =>
        (p.tags || []).some((t) => t.slug === tagSlug || this.normalizeSlug(t.slug || t.name || '') === target),
      );
    }

    if (catSlug) {
      const cat = this.activeCategories().find((c) => c.slug === catSlug || this.normalizeSlug(c.slug) === this.normalizeSlug(catSlug));
      if (cat) {
        list = list.filter(
          (p) =>
            Number(p.category_id) === Number(cat.id) ||
            p.category?.slug === catSlug ||
            p.category_slug === catSlug,
        );
      }
    }

    if (q) {
      list = list.filter((p) => {
        const text = this.stripHtml(p.content_html || p.content || '').toLowerCase();
        const tagText = (p.tags || []).map((t) => String(t.name || '').toLowerCase()).join(' ');
        return (
          String(p.title || '').toLowerCase().includes(q) ||
          text.includes(q) ||
          this.authorName(p).toLowerCase().includes(q) ||
          tagText.includes(q)
        );
      });
    }

    if (sort === 'popular') {
      list.sort((a, b) => this.viewsOf(b) - this.viewsOf(a));
    } else {
      list.sort((a, b) => new Date(b.published_at || b.created_at || 0).getTime() - new Date(a.published_at || a.created_at || 0).getTime());
    }
    return list;
  });

  readonly totalPages = computed(() => Math.max(1, Math.ceil(this.filteredPosts().length / this.pageSize)));
  readonly pagedPosts = computed(() => {
    const start = (this.page() - 1) * this.pageSize;
    return this.filteredPosts().slice(start, start + this.pageSize);
  });

  ngOnInit(): void {
    if (!isPlatformBrowser(this.platformId)) return;
    const qm = this.route.snapshot.queryParamMap;
    this.query.set(qm.get('q') || '');
    this.selectedTagSlug.set(qm.get('tag') || qm.get('tags') || null);
    this.selectedCategorySlug.set(qm.get('category') || null);
    const s = qm.get('sort');
    if (s === 'popular' || s === 'newest') this.sortBy.set(s);
    void this.loadData();
  }

  normalizeSlug(v: string): string {
    return String(v || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
  }

  stripHtml(html: string): string {
    return String(html || '').replace(/<[^>]*>?/gm, ' ').trim();
  }

  authorName(p: SearchPost): string {
    return p.author?.display_name || p.author_name || 'Tác giả';
  }

  viewsOf(p: SearchPost): number {
    return Number(p.views_count ?? p.view_count ?? p.views ?? 0) || 0;
  }

  getTagLabel(t: TagItem): string {
    return String(t.name_vi || t.name || t.slug || '');
  }

  getCategoryLabel(c: CategoryItem): string {
    return String(c.name_vi || c.name || c.slug || '');
  }

  resolveCategory(p: SearchPost): CategoryItem | null {
    return p.category || this.activeCategories().find((c) => Number(c.id) === Number(p.category_id)) || null;
  }

  private async loadData(): Promise<void> {
    this.loading.set(true);
    try {
      const [cats, tags, posts] = await Promise.all([
        firstValueFrom(this.http.get<any>(`${this.apiOrigin}/api/categories`)).catch(() => null),
        firstValueFrom(this.http.get<any>(`${this.apiOrigin}/api/tags`)).catch(() => null),
        firstValueFrom(this.http.get<any>(`${this.apiOrigin}/posts`)).catch(() => null),
      ]);
      if (Array.isArray(cats?.data) && cats.data.length) this.categories.set(cats.data);
      if (Array.isArray(tags?.data)) this.tags.set(tags.data);
      const postList = Array.isArray(posts?.data) ? posts.data : [];
      this.posts.set(postList);

      if (!this.tags().length && postList.length) {
        const map = new Map<string, TagItem>();
        for (const p of postList) {
          for (const t of p.tags || []) {
            const slug = t.slug || this.normalizeSlug(t.name || '');
            if (slug && !map.has(slug)) map.set(slug, { id: t.id ?? slug, slug, name: t.name || slug });
          }
        }
        this.tags.set(Array.from(map.values()));
      }
    } finally {
      this.loading.set(false);
    }
  }

  toggleTagFilter(slug: string | null): void {
    this.selectedTagSlug.set(this.selectedTagSlug() === slug ? null : slug);
    this.page.set(1);
    this.syncUrl();
  }

  onCategoryChange(slug: string | null): void {
    this.selectedCategorySlug.set(slug);
    this.page.set(1);
    this.syncUrl();
  }

  executeSearch(resetPage: boolean): void {
    if (resetPage) this.page.set(1);
    this.syncUrl();
  }

  setPage(p: number): void {
    this.page.set(Math.min(this.totalPages(), Math.max(1, p)));
  }

  resetSearch(): void {
    this.query.set('');
    this.selectedTagSlug.set(null);
    this.selectedCategorySlug.set(null);
    this.sortBy.set('newest');
    this.page.set(1);
    this.syncUrl();
  }

  syncUrl(): void {
    const qp: Record<string, string> = {};
    if (this.query().trim()) qp['q'] = this.query().trim();
    if (this.selectedTagSlug()) qp['tag'] = this.selectedTagSlug()!;
    if (this.selectedCategorySlug()) qp['category'] = this.selectedCategorySlug()!;
    if (this.sortBy() !== 'newest') qp['sort'] = this.sortBy();
    void this.router.navigate([], { relativeTo: this.route, queryParams: qp, replaceUrl: true });
  }
}
