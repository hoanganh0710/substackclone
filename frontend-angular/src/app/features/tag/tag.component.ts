import { CommonModule, isPlatformBrowser } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, OnInit, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { API_ORIGIN } from '../../core/api-origin.token';
import { LayoutStateService } from '../../core/layout-state.service';

interface TagCategory {
  id: number | string;
  slug: string;
  name?: string;
  name_vi?: string;
  name_en?: string;
  description?: string;
  is_active?: boolean | number;
}

interface TrendingPost {
  id: number | string;
  slug: string;
  title: string;
  content?: string;
  content_html?: string;
  published_at?: string;
  created_at?: string;
  category_id?: number | string | null;
  category?: TagCategory | null;
  category_slug?: string;
  author_name?: string;
  author?: { display_name?: string; handle?: string; avatar_url?: string };
  views_count?: number;
  view_count?: number;
  views?: number;
}

const FALLBACK_CATEGORIES: TagCategory[] = [
  { id: 1, slug: 'cong-nghe-ai', name: 'Công nghệ & AI', is_active: true },
  { id: 2, slug: 'lap-trinh-ky-thuat-phan-mem', name: 'Lập trình & Kỹ thuật phần mềm', is_active: true },
  { id: 3, slug: 'ha-tang-cloud-devops', name: 'Hạ tầng, Cloud & DevOps', is_active: true },
  { id: 4, slug: 'thiet-ke-san-pham-ux', name: 'Thiết kế, Sản phẩm & UX', is_active: true },
  { id: 5, slug: 'kinh-te-tai-chinh-khoi-nghiep', name: 'Kinh tế, Tài chính & Khởi nghiệp', is_active: true },
  { id: 6, slug: 'khoa-hoc-giao-duc', name: 'Khoa học & Giáo dục', is_active: true },
  { id: 7, slug: 'xa-hoi-phap-luat-chinh-sach', name: 'Xã hội, Pháp luật & Chính sách', is_active: true },
  { id: 8, slug: 'van-hoa-doi-song-goc-nhin', name: 'Văn hóa, Đời sống & Góc nhìn', is_active: true },
];

@Component({
  selector: 'app-tag',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <main class="flex-1 min-w-0 px-4 sm:px-8 py-6 max-w-5xl w-full space-y-6">
      <!-- Header -->
      <div class="bg-sidebarBg border border-borderDark rounded-2xl p-6 shadow-sm">
        @if (loading()) {
          <div class="animate-pulse space-y-3">
            <div class="w-32 h-6 bg-borderDark rounded"></div>
            <div class="w-64 h-4 bg-borderDark rounded"></div>
          </div>
        } @else {
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div class="space-y-1.5">
              <div class="flex items-center space-x-2 flex-wrap gap-y-1">
                <span class="px-2.5 h-8 rounded-xl bg-substackOrange/10 border border-substackOrange/30 text-substackOrange flex items-center justify-center font-bold text-xs">
                  <i [class]="selectedCategory() ? 'fa-solid fa-layer-group' : 'fa-solid fa-fire'"></i>
                </span>
                <h1 class="text-2xl font-extrabold text-white">
                  {{ selectedCategory() ? categoryLabel(selectedCategory()!) : 'Xu hướng nổi bật' }}
                </h1>
              </div>
              <p class="text-xs text-gray-400 max-w-xl leading-relaxed">
                {{ selectedCategory()?.description || 'Bảng xếp hạng bài viết nổi bật theo lượt xem, lọc theo lĩnh vực.' }}
              </p>
            </div>
            <div class="flex items-center space-x-3">
              <span class="bg-darkBg border border-borderDark px-3 py-1.5 rounded-xl text-xs font-semibold text-gray-300 tabular-nums">
                {{ sortedPosts().length }} bài viết
              </span>
              <a routerLink="/search" [queryParams]="{ sort: 'popular' }" class="bg-cardBg hover:bg-borderDark border border-borderDark text-xs text-gray-300 px-3 py-1.5 rounded-xl transition">
                Tìm theo tag
              </a>
            </div>
          </div>
        }
      </div>

      <!-- Category chips -->
      <div class="space-y-2">
        <span class="text-xs font-semibold uppercase tracking-wider text-gray-400 flex items-center gap-1.5">
          <i class="fa-solid fa-layer-group text-substackOrange"></i> Lĩnh vực (Categories):
        </span>
        <div class="flex flex-wrap gap-2 text-xs">
          <button
            type="button"
            (click)="filterByCategory(null)"
            class="px-3.5 py-1.5 rounded-full border font-semibold transition"
            [class.bg-substackOrange]="!selectedCategorySlug()"
            [class.text-white]="!selectedCategorySlug()"
            [class.border-substackOrange]="!selectedCategorySlug()"
            [class.bg-sidebarBg]="!!selectedCategorySlug()"
            [class.text-gray-300]="!!selectedCategorySlug()"
            [class.border-borderDark]="!!selectedCategorySlug()"
          >
            Tất cả lĩnh vực
          </button>
          @for (c of activeCategories(); track c.slug) {
            <button
              type="button"
              (click)="filterByCategory(c.slug)"
              class="px-3.5 py-1.5 rounded-full border font-semibold transition"
              [class.bg-substackOrange]="selectedCategorySlug() === c.slug"
              [class.text-white]="selectedCategorySlug() === c.slug"
              [class.border-substackOrange]="selectedCategorySlug() === c.slug"
              [class.bg-sidebarBg]="selectedCategorySlug() !== c.slug"
              [class.text-gray-300]="selectedCategorySlug() !== c.slug"
              [class.border-borderDark]="selectedCategorySlug() !== c.slug"
            >
              {{ categoryLabel(c) }}
            </button>
          }
        </div>
      </div>

      <!-- List -->
      @if (!loading() && sortedPosts().length === 0) {
        <div class="bg-sidebarBg border border-borderDark rounded-2xl p-10 text-center space-y-3">
          <i class="fa-regular fa-folder-open text-3xl text-gray-500"></i>
          <h3 class="text-sm font-bold text-white">Chưa có bài viết phù hợp</h3>
          <button type="button" (click)="filterByCategory(null)" class="text-xs text-substackOrange hover:underline font-medium">
            Tất cả lĩnh vực
          </button>
        </div>
      } @else {
        <div class="space-y-4">
          @for (post of pagedPosts(); track post.id; let idx = $index) {
            @let rank = (page() - 1) * pageSize + idx + 1;
            @let cat = resolveCategory(post);
            <article class="bg-sidebarBg border border-borderDark hover:border-gray-600 rounded-2xl p-4 sm:p-5 transition shadow-sm space-y-3">
              <div class="flex items-center justify-between gap-2">
                <div class="flex items-center space-x-2.5 min-w-0">
                  <span class="w-6 h-6 rounded-lg bg-substackOrange/15 text-substackOrange font-extrabold text-xs flex items-center justify-center flex-shrink-0 tabular-nums">#{{ rank }}</span>
                  <span class="w-7 h-7 rounded-full bg-cardBg border border-borderDark text-[10px] font-bold text-white flex items-center justify-center flex-shrink-0">
                    {{ layout.getInitials(post.author?.display_name || post.author_name || 'A') }}
                  </span>
                  <span class="text-xs font-bold text-white truncate">{{ post.author?.display_name || post.author_name || 'Tác giả' }}</span>
                  <span class="text-xs text-gray-500">•</span>
                  <span class="text-[11px] text-gray-400 flex-shrink-0">{{ layout.formatDate(post.published_at || post.created_at) }}</span>
                </div>
                <span class="text-[11px] text-gray-400 flex-shrink-0 tabular-nums">
                  <i class="fa-regular fa-eye mr-1"></i>{{ layout.formatNumber(viewsOf(post)) }}
                </span>
              </div>

              <a [routerLink]="['/post-detail']" [queryParams]="{ slug: post.slug }" class="block group">
                <h3 class="text-base font-bold text-white group-hover:text-substackOrange transition line-clamp-2 leading-snug">{{ post.title }}</h3>
                <p class="text-xs sm:text-sm text-gray-300 line-clamp-2 mt-1 leading-relaxed">{{ stripHtml(post.content_html || post.content || '') }}</p>
              </a>

              <div class="flex items-center justify-between text-xs text-gray-400 pt-1">
                <div>
                  @if (cat) {
                    <button type="button" (click)="filterByCategory(cat.slug)" class="text-[10px] text-substackOrange bg-substackOrange/15 border border-substackOrange/40 px-2 py-0.5 rounded-full font-semibold hover:bg-substackOrange/25 transition">
                      <i class="fa-regular fa-folder-open mr-1"></i>{{ categoryLabel(cat) }}
                    </button>
                  }
                </div>
                <a [routerLink]="['/post-detail']" [queryParams]="{ slug: post.slug }" class="text-substackOrange hover:underline font-medium">
                  Đọc bài <i class="fa-solid fa-arrow-right text-[10px] ml-1"></i>
                </a>
              </div>
            </article>
          }
        </div>

        @if (totalPages() > 1) {
          <div class="flex items-center justify-center gap-2 pt-2 text-xs">
            <button type="button" [disabled]="page() <= 1" (click)="page.set(page() - 1)" class="px-3 py-1.5 rounded-lg bg-cardBg border border-borderDark disabled:opacity-40">Trước</button>
            <span class="text-gray-400 px-2 tabular-nums">Trang {{ page() }} / {{ totalPages() }}</span>
            <button type="button" [disabled]="page() >= totalPages()" (click)="page.set(page() + 1)" class="px-3 py-1.5 rounded-lg bg-cardBg border border-borderDark disabled:opacity-40">Sau</button>
          </div>
        }
      }
    </main>
  `,
})
export class TagComponent implements OnInit {
  readonly layout = inject(LayoutStateService);
  private readonly http = inject(HttpClient);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly apiOrigin = inject(API_ORIGIN);
  private readonly platformId = inject(PLATFORM_ID);

  readonly loading = signal(true);
  readonly categories = signal<TagCategory[]>(FALLBACK_CATEGORIES);
  readonly posts = signal<TrendingPost[]>([]);
  readonly selectedCategorySlug = signal<string | null>(null);
  readonly page = signal(1);
  readonly pageSize = 10;

  readonly activeCategories = computed(() =>
    this.categories().filter((c) => c.is_active !== false && c.is_active !== 0),
  );

  readonly selectedCategory = computed(() => {
    const slug = this.selectedCategorySlug();
    if (!slug) return null;
    const target = this.normalizeSlug(slug);
    return this.activeCategories().find((c) => c.slug === slug || this.normalizeSlug(c.slug) === target) || null;
  });

  readonly sortedPosts = computed(() => {
    const cat = this.selectedCategory();
    let list = [...this.posts()];
    if (cat) {
      const catSlug = this.normalizeSlug(cat.slug);
      list = list.filter(
        (p) =>
          Number(p.category_id) === Number(cat.id) ||
          this.normalizeSlug(p.category?.slug || p.category_slug || '') === catSlug,
      );
    }
    return list.sort((a, b) => this.viewsOf(b) - this.viewsOf(a));
  });

  readonly totalPages = computed(() => Math.max(1, Math.ceil(this.sortedPosts().length / this.pageSize)));
  readonly pagedPosts = computed(() => {
    const start = (this.page() - 1) * this.pageSize;
    return this.sortedPosts().slice(start, start + this.pageSize);
  });

  ngOnInit(): void {
    if (!isPlatformBrowser(this.platformId)) return;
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

  categoryLabel(c: TagCategory): string {
    return String(c.name_vi || c.name || c.slug || '');
  }

  stripHtml(html: string): string {
    return String(html || '').replace(/<[^>]*>?/gm, ' ').trim();
  }

  viewsOf(p: TrendingPost): number {
    return Number(p.views_count ?? p.view_count ?? p.views ?? 0) || 0;
  }

  resolveCategory(p: TrendingPost): TagCategory | null {
    return p.category || this.activeCategories().find((c) => Number(c.id) === Number(p.category_id)) || null;
  }

  private async loadData(): Promise<void> {
    this.loading.set(true);
    try {
      const [cats, trending] = await Promise.all([
        firstValueFrom(this.http.get<any>(`${this.apiOrigin}/api/categories`)).catch(() => null),
        firstValueFrom(this.http.get<any>(`${this.apiOrigin}/posts/trending`)).catch(() => null),
      ]);
      if (Array.isArray(cats?.data) && cats.data.length) this.categories.set(cats.data);
      const list = Array.isArray(trending?.data) ? trending.data : [];
      this.posts.set(list);

      const qm = this.route.snapshot.queryParamMap;
      const raw = (qm.get('category') || qm.get('slug') || '').trim();
      if (raw && raw !== 'trending') {
        const matched = this.activeCategories().find(
          (c) => c.slug === raw || this.normalizeSlug(c.slug) === this.normalizeSlug(raw),
        );
        if (matched) this.selectedCategorySlug.set(matched.slug);
      }
    } finally {
      this.loading.set(false);
    }
  }

  filterByCategory(slug: string | null): void {
    this.selectedCategorySlug.set(slug);
    this.page.set(1);
    const qp: Record<string, string> = slug ? { category: slug } : { slug: 'trending' };
    void this.router.navigate([], { relativeTo: this.route, queryParams: qp, replaceUrl: true });
  }
}
