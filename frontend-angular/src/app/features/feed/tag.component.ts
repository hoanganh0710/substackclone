import { Component, OnInit, computed, effect, inject, signal, untracked } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { I18nService } from '../../core/services/i18n.service';
import { SanitizeService } from '../../core/services/sanitize.service';
import { ViewsService } from '../../core/services/views.service';
import { AvatarComponent } from '../../shared/components/avatar.component';
import { PaginationComponent } from '../../shared/components/pagination.component';

const CATEGORY_EN_MAP: Record<string, string> = {
  'cong-nghe-ai': 'Technology & AI',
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
  'kinh-doanh-startup': 'Business & Startup',
  'tai-chinh-ca-nhan': 'Personal Finance',
};

@Component({
  selector: 'app-tag',
  imports: [RouterLink, AvatarComponent, PaginationComponent],
  template: `
    <div class="max-w-5xl mx-auto w-full space-y-6 py-2">
      <!-- Header -->
      <div class="bg-sidebarBg border border-borderDark rounded-2xl p-6 shadow-sm">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div class="space-y-1.5">
            <div class="flex items-center space-x-2 flex-wrap gap-y-1">
              <span class="px-2.5 h-8 rounded-xl bg-substackOrange/10 border border-substackOrange/30 text-substackOrange flex items-center justify-center font-bold text-xs">
                @if (matchedCategory()) {
                  <i class="fa-solid fa-layer-group"></i>
                } @else if (legacyTag()) {
                  #
                } @else {
                  <i class="fa-solid fa-fire"></i>
                }
              </span>
              <h1 class="text-2xl font-extrabold text-white">{{ heading() }}</h1>
              @if (hasExplicitMismatch()) {
                <span class="text-[11px] text-amber-400 bg-amber-500/10 border border-amber-500/30 px-2.5 py-1 rounded-lg">
                  Không tìm thấy "{{ rawSlug() }}" — đang hiển thị Xu hướng
                </span>
              }
            </div>
            <p class="text-xs text-gray-400 max-w-xl leading-relaxed">{{ subtitle() }}</p>
          </div>
          <div class="flex items-center space-x-3">
            <span class="bg-darkBg border border-borderDark px-3 py-1.5 rounded-xl text-xs font-semibold text-gray-300 tabular-nums">
              {{ filteredPosts().length }} bài viết
            </span>
            <a routerLink="/search" [queryParams]="{ sort: 'popular' }" class="bg-cardBg hover:bg-borderDark border border-borderDark text-xs text-gray-300 px-3 py-1.5 rounded-xl transition">
              Tìm theo tag
            </a>
          </div>
        </div>
      </div>

      <!-- Chips chọn lĩnh vực -->
      <div class="space-y-2">
        <span class="text-xs font-semibold uppercase tracking-wider text-gray-400 flex items-center gap-1.5">
          <i class="fa-solid fa-layer-group text-substackOrange"></i> Lĩnh vực (Categories):
        </span>
        <div class="flex flex-wrap gap-2 text-xs">
          <button
            type="button"
            (click)="selectCategory(null)"
            class="px-3.5 py-1.5 rounded-full border transition"
            [class]="selectedCategorySlug() === null ? 'border-substackOrange bg-substackOrange text-white font-semibold' : 'border-borderDark bg-cardBg text-gray-300 hover:border-substackOrange font-medium'"
          >
            {{ i18n.currentLang() === 'en' ? 'All categories' : 'Tất cả lĩnh vực' }}
          </button>
          @for (c of activeCategories(); track c.id) {
            <button
              type="button"
              (click)="selectCategory(c.slug)"
              class="px-3.5 py-1.5 rounded-full border transition"
              [class]="selectedCategorySlug() === c.slug ? 'border-substackOrange bg-substackOrange text-white font-semibold' : 'border-borderDark bg-cardBg text-gray-300 hover:border-substackOrange font-medium'"
            >
              {{ getLocalizedCategoryName(c) }}
            </button>
          }
        </div>
      </div>

      <!-- Danh sách bài viết -->
      @if (loading()) {
        <div class="space-y-4">
          @for (n of [1, 2, 3]; track n) {
            <div class="bg-sidebarBg border border-borderDark rounded-2xl p-5 space-y-3 animate-pulse">
              <div class="w-2/3 h-5 bg-borderDark rounded"></div>
              <div class="w-full h-12 bg-borderDark rounded"></div>
            </div>
          }
        </div>
      } @else if (filteredPosts().length === 0) {
        <div class="bg-sidebarBg border border-borderDark rounded-2xl p-10 text-center space-y-3">
          <i class="fa-regular fa-folder-open text-3xl text-gray-500"></i>
          <h3 class="text-sm font-bold text-white">Chưa có bài viết phù hợp</h3>
          <p class="text-xs text-gray-400 max-w-sm mx-auto">Thử đổi sang lĩnh vực khác hoặc quay về bảng xếp hạng chung.</p>
          <button type="button" (click)="selectCategory(null)" class="text-xs text-substackOrange hover:underline font-medium">
            {{ i18n.currentLang() === 'en' ? 'All categories' : 'Tất cả lĩnh vực' }}
          </button>
        </div>
      } @else {
        <div class="space-y-4">
          @for (post of pagedPosts(); track post.id; let idx = $index) {
            @let rank = (currentPage() - 1) * pageSize() + idx + 1;
            @let cat = getPostCategory(post);
            <article class="bg-sidebarBg border border-borderDark hover:border-gray-600 rounded-2xl p-4 sm:p-5 transition shadow-sm space-y-3">
              <div class="flex items-center justify-between gap-2">
                <div class="flex items-center space-x-2.5 min-w-0">
                  <span class="w-6 h-6 rounded-lg bg-substackOrange/15 text-substackOrange font-extrabold text-xs flex items-center justify-center flex-shrink-0 tabular-nums">#{{ rank }}</span>
                  <app-avatar [src]="post.author?.avatar_url" [name]="post.author?.display_name || 'Tác giả'" [handle]="post.author?.handle" sizeClass="w-7 h-7" textClass="text-[10px]" />
                  <span class="text-xs font-bold text-white truncate">{{ post.author?.display_name || post.author_name || 'Tác giả' }}</span>
                  <span class="text-xs text-gray-500">•</span>
                  <span class="text-[11px] text-gray-400 flex-shrink-0">{{ formatDate(post.published_at || post.created_at) }}</span>
                </div>
                <span class="text-[11px] text-gray-400 flex-shrink-0 tabular-nums">
                  <i class="fa-regular fa-eye mr-1"></i>{{ views.getPostViews(post) }}
                </span>
              </div>

              <a [routerLink]="['/post', post.slug || post.id]" class="block group">
                <h3 class="text-base font-bold text-white group-hover:text-substackOrange transition line-clamp-2 leading-snug">{{ post.title }}</h3>
                <p class="text-xs sm:text-sm text-gray-300 line-clamp-2 mt-1 leading-relaxed">{{ getExcerpt(post) }}</p>
              </a>

              <div class="flex items-center justify-between text-xs text-gray-400 pt-1">
                <div>
                  @if (cat) {
                    <button
                      type="button"
                      (click)="selectCategory(cat.slug || normalizeSlug(cat.name))"
                      class="text-[10px] text-substackOrange bg-substackOrange/15 border border-substackOrange/40 px-2 py-0.5 rounded-full font-semibold hover:bg-substackOrange/25 transition"
                    >
                      <i class="fa-regular fa-folder-open mr-1"></i>{{ getLocalizedCategoryName(cat) }}
                    </button>
                  }
                </div>
                <a [routerLink]="['/post', post.slug || post.id]" class="text-substackOrange hover:underline font-medium">
                  Đọc bài <i class="fa-solid fa-arrow-right text-[10px] ml-1"></i>
                </a>
              </div>
            </article>
          }
        </div>

        <app-pagination
          [totalItems]="filteredPosts().length"
          [(currentPage)]="currentPage"
          [(pageSize)]="pageSize"
        />
      }
    </div>
  `,
})
export class TagComponent implements OnInit {
  readonly i18n = inject(I18nService);
  readonly views = inject(ViewsService);
  private readonly http = inject(HttpClient);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly sanitize = inject(SanitizeService);
  private readonly apiOrigin = environment.apiOrigin.replace(/\/+$/, '');

  loading = signal(true);
  allCategories = signal<any[]>([]);
  allTags = signal<any[]>([]);
  allPosts = signal<any[]>([]);

  rawSlug = signal('');
  selectedCategorySlug = signal<string | null>(null);
  currentPage = signal(1);
  pageSize = signal(10);

  private lastLang = '';

  activeCategories = computed(() =>
    this.allCategories().filter((c: any) => c.is_active !== false && c.is_active !== 0)
  );

  matchedCategory = computed(() => {
    const slug = this.selectedCategorySlug();
    if (!slug) return null;
    return this.findCategory(slug);
  });

  legacyTag = computed(() => {
    const slug = this.rawSlug();
    if (this.matchedCategory() || !slug || slug === 'trending') return null;
    const norm = this.normalizeSlug(slug);
    return this.allTags().find((t: any) => t.slug === slug || this.normalizeSlug(t.slug) === norm) || null;
  });

  hasExplicitMismatch = computed(() => {
    const slug = this.rawSlug();
    return Boolean(!this.matchedCategory() && !this.legacyTag() && slug && slug !== 'trending' && !this.selectedCategorySlug());
  });

  heading = computed(() => {
    const cat = this.matchedCategory();
    if (cat) return this.getLocalizedCategoryName(cat);
    const tag = this.legacyTag();
    if (tag) return `# ${tag.name}`;
    return this.i18n.currentLang() === 'en' ? 'Trending Topics' : 'Xu hướng nổi bật';
  });

  subtitle = computed(() => {
    const cat = this.matchedCategory();
    if (cat) {
      const name = this.getLocalizedCategoryName(cat);
      return cat.description || (this.i18n.currentLang() === 'en' ? `Top posts in ${name}.` : `Bài viết nổi bật trong lĩnh vực ${name}.`);
    }
    const tag = this.legacyTag();
    if (tag) return tag.description || `Bài viết gắn thẻ ${tag.name}.`;
    return this.i18n.currentLang() === 'en'
      ? 'Posts ranked by highest views across the platform.'
      : 'Bảng xếp hạng bài viết nổi bật theo lượt xem, lọc theo lĩnh vực.';
  });

  filteredPosts = computed(() => {
    let list = [...this.allPosts()];
    const cat = this.matchedCategory();
    const tag = this.legacyTag();
    if (cat) {
      list = list.filter((p: any) => this.postMatchesCategory(p, cat));
    } else if (tag) {
      list = list.filter((p: any) =>
        Array.isArray(p.tags) &&
        p.tags.some((pt: any) => pt.slug === this.rawSlug() || pt.id === tag.id || pt.name === tag.name)
      );
    }
    return list.sort((a: any, b: any) => {
      const viewDiff = this.views.getPostViews(b) - this.views.getPostViews(a);
      if (viewDiff !== 0) return viewDiff;
      return new Date(b.published_at || b.created_at || 0).getTime() - new Date(a.published_at || a.created_at || 0).getTime();
    });
  });

  pagedPosts = computed(() => {
    const start = (this.currentPage() - 1) * this.pageSize();
    return this.filteredPosts().slice(start, start + this.pageSize());
  });

  constructor() {
    effect(() => {
      const lang = this.i18n.currentLang();
      if (this.lastLang && lang !== this.lastLang) {
        this.lastLang = lang;
        untracked(() => this.loadData());
      }
    });
  }

  async ngOnInit(): Promise<void> {
    this.lastLang = this.i18n.currentLang();
    const params = this.route.snapshot.queryParamMap;
    const slug = (params.get('category') || params.get('slug') || '').trim();
    this.rawSlug.set(slug);

    await this.loadData();

    if (slug && slug !== 'trending') {
      const matched = this.findCategory(slug);
      if (matched) this.selectedCategorySlug.set(matched.slug);
    }
  }

  private async fetchFirstOk(urls: string[]): Promise<any[]> {
    for (const url of urls) {
      try {
        const json = await firstValueFrom(this.http.get<any>(url));
        const rows = Array.isArray(json?.data) ? json.data : Array.isArray(json) ? json : null;
        if (rows) return rows;
      } catch {}
    }
    return [];
  }

  private async loadData(): Promise<void> {
    this.loading.set(true);
    const lang = this.i18n.currentLang().slice(0, 2) === 'en' ? 'en' : 'vi';
    const [cats, tags, posts] = await Promise.all([
      this.fetchFirstOk([`${this.apiOrigin}/api/categories`, `${this.apiOrigin}/categories`]),
      this.fetchFirstOk([`${this.apiOrigin}/api/tags`, `${this.apiOrigin}/tags`]),
      this.fetchFirstOk([
        `${this.apiOrigin}/posts/trending?lang=${encodeURIComponent(lang)}&strict_lang=1`,
        `${this.apiOrigin}/posts?lang=${encodeURIComponent(lang)}&strict_lang=1`,
      ]),
    ]);
    this.allCategories.set(cats);
    this.allTags.set(tags);
    this.allPosts.set(posts.filter((p: any) => this.matchesLang(p, lang)));
    this.loading.set(false);
  }

  selectCategory(slug: string | null): void {
    this.selectedCategorySlug.set(slug);
    this.currentPage.set(1);
    this.rawSlug.set(slug || 'trending');
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: slug ? { category: slug } : { slug: 'trending' },
      replaceUrl: true,
    });
  }

  private findCategory(slugOrName: string): any | null {
    const norm = this.normalizeSlug(slugOrName);
    return (
      this.activeCategories().find(
        (c: any) =>
          String(c.slug || '').toLowerCase() === slugOrName.toLowerCase() ||
          this.normalizeSlug(c.slug) === norm ||
          this.normalizeSlug(c.name) === norm
      ) || null
    );
  }

  private postMatchesCategory(post: any, cat: any): boolean {
    const catSlug = this.normalizeSlug(cat.slug || cat.name);
    return (
      String(post.category_id) === String(cat.id) ||
      this.normalizeSlug(post.category?.slug || post.category_slug || '') === catSlug ||
      this.normalizeSlug(post.category?.name || post.category_name || '') === catSlug
    );
  }

  getPostCategory(post: any): any | null {
    return post?.category || this.allCategories().find((c: any) => this.postMatchesCategory(post, c)) || null;
  }

  private matchesLang(post: any, lang: string): boolean {
    const expectedId = lang === 'en' ? 2 : 1;
    const rawCode = String(post?.original_language || post?.language_code || post?.lang || '').trim().toLowerCase().slice(0, 2);
    const rawId = Number(post?.language_id);
    if (rawCode) return rawCode === lang;
    if (Number.isFinite(rawId) && rawId > 0) return rawId === expectedId;
    return false;
  }

  getLocalizedCategoryName(cat: any): string {
    if (!cat) return '';
    if (this.i18n.currentLang() === 'en') {
      if (cat.name_en) return String(cat.name_en);
      return CATEGORY_EN_MAP[this.normalizeSlug(cat.slug || '')] || CATEGORY_EN_MAP[this.normalizeSlug(cat.name || '')] || cat.name;
    }
    return String(cat.name_vi || cat.name || cat.slug || '');
  }

  normalizeSlug(v: string): string {
    return String(v || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
  }

  getExcerpt(post: any): string {
    return this.sanitize.text(post?.content_html || post?.content || '');
  }

  formatDate(dateStr: string): string {
    if (!dateStr) return '';
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
  }
}