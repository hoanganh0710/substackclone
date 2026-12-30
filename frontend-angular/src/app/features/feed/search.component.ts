import { Component, OnInit, computed, effect, inject, signal, untracked } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { I18nService } from '../../core/services/i18n.service';
import { SanitizeService } from '../../core/services/sanitize.service';
import { ViewsService } from '../../core/services/views.service';
import { AvatarComponent } from '../../shared/components/avatar.component';
import { PaginationComponent } from '../../shared/components/pagination.component';
import { TranslatePipe } from '../../shared/pipes/translate.pipe';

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
  'tri-tue-nhan-tao-ai': 'Artificial Intelligence (AI)',
  'kinh-doanh-startup': 'Business & Startup',
  'tai-chinh-ca-nhan': 'Personal Finance',
};

const TAG_EN_MAP: Record<string, string> = {
  'cong-nghe': 'Technology',
  ai: 'AI',
  'ai-llm': 'AI & LLM',
  'nodejs-nestjs': 'Node.js & NestJS',
  'database-sql': 'Database & SQL',
  'frontend-ui': 'Frontend & UI',
  'cloud-devops': 'Cloud & DevOps',
  'bao-mat': 'Security',
  'kiem-duyet-noi-dung': 'Content Moderation',
  'san-pham': 'Product',
  'khoi-nghiep': 'Startups',
  'kinh-te-vi-mo': 'Macroeconomics',
  'an-sinh-xa-hoi': 'Society & Welfare',
  'su-nghiep-hoc-tap': 'Career & Study',
};

@Component({
  selector: 'app-search',
  imports: [RouterLink, FormsModule, AvatarComponent, PaginationComponent, TranslatePipe],
  template: `
    <div class="max-w-6xl mx-auto w-full space-y-5 py-2">
      <div>
        <h1 class="text-2xl sm:text-3xl font-extrabold text-white mb-1.5">{{ 'search.title' | t:'Tìm kiếm & Khám phá' }}</h1>
        <p class="text-xs sm:text-sm text-gray-400">{{ 'search.subtitle' | t:'Tìm kiếm bài viết theo từ khóa, tác giả và các thẻ chủ đề (tags).' }}</p>
      </div>

      <!-- Ô tìm kiếm -->
      <div class="space-y-1">
        <div class="relative">
          <i class="fa-solid fa-magnifying-glass absolute left-4 top-3.5 text-gray-400 text-sm"></i>
          <input
            type="text"
            [(ngModel)]="queryInput"
            (keydown.enter)="executeSearch()"
            [placeholder]="i18n.t('search.input_placeholder', undefined, isEn() ? 'Enter search keywords (title, content, author name)...' : 'Nhập từ khóa tìm kiếm (tiêu đề, nội dung, tên tác giả)...')"
            class="w-full bg-sidebarBg border border-borderDark focus:border-substackOrange rounded-2xl pl-11 pr-24 py-3 text-sm text-white placeholder-gray-500 focus:outline-none shadow-md transition"
          />
          <button type="button" (click)="executeSearch()" class="absolute right-2 top-2 bg-substackOrange hover:bg-substackOrangeHover text-white px-4 py-1.5 rounded-xl text-xs font-semibold transition shadow">
            {{ 'common.search' | t:'Tìm kiếm' }}
          </button>
        </div>
        @if (queryErrorCode() === 'html') {
          <p class="text-xs text-rose-400 font-medium pl-2">
            {{ isEn() ? 'Keywords must not contain HTML tags.' : 'Từ khóa không được chứa mã HTML.' }}
          </p>
        }
      </div>

      <!-- Chips chọn Tag -->
      <div class="space-y-2">
        <div class="flex items-center justify-between gap-2">
          <span class="text-xs font-semibold uppercase tracking-wider text-gray-400 flex items-center gap-1.5">
            <i class="fa-solid fa-hashtag text-substackOrange"></i>
            {{ i18n.t('search.tags_label', undefined, isEn() ? 'Topic tags:' : 'Thẻ chủ đề (Tags):') }}
          </span>
          @if (selectedTagSlug()) {
            <button type="button" (click)="selectTag(null)" class="text-[11px] text-substackOrange hover:underline">
              {{ isEn() ? 'Clear tag filter' : 'Xóa bộ lọc tag' }}
            </button>
          }
        </div>
        <div class="flex flex-wrap gap-2 text-xs">
          <button
            type="button"
            (click)="selectTag(null)"
            class="px-3.5 py-1.5 rounded-full border font-medium transition"
            [class]="selectedTagSlug() === null ? 'border-substackOrange bg-substackOrange text-white' : 'border-borderDark bg-cardBg text-gray-300 hover:border-substackOrange'"
          >
            {{ i18n.t('common.all', undefined, isEn() ? 'All' : 'Tất cả') }}
          </button>
          @for (t of allTags(); track t.slug) {
            <button
              type="button"
              (click)="toggleTag(t.slug)"
              class="px-3.5 py-1.5 rounded-full border font-medium transition"
              [class]="selectedTagSlug() === t.slug ? 'border-substackOrange bg-substackOrange text-white' : 'border-borderDark bg-cardBg text-gray-300 hover:border-substackOrange'"
            >
              # {{ getLocalizedTagName(t) }}
            </button>
          }
        </div>
      </div>

      <!-- Thanh thống kê & dropdown lọc -->
      <div class="flex flex-wrap items-center justify-between gap-3 border-b border-borderDark pb-3">
        <div class="text-xs text-gray-400 font-medium tabular-nums">
          @if (loading()) {
            {{ i18n.t('search.loading', undefined, isEn() ? 'Loading data...' : 'Đang tải dữ liệu...') }}
          } @else if (filteredResults().length === 0) {
            {{ i18n.t('search.zero_results', undefined, isEn() ? 'No matching posts found' : 'Không tìm thấy bài viết phù hợp') }}
          } @else {
            {{ i18n.t('search.results_count', { count: filteredResults().length }, isEn() ? ('Found ' + filteredResults().length + ' matching posts') : ('Tìm thấy ' + filteredResults().length + ' bài viết phù hợp')) }}
          }
        </div>

        <div class="flex flex-wrap items-center gap-3 text-xs">
          <div class="flex items-center space-x-1.5">
            <span class="text-gray-500">Tag:</span>
            <select [ngModel]="selectedTagSlug() ?? ''" (ngModelChange)="selectTag($event || null)" class="bg-cardBg border border-borderDark rounded-lg px-2.5 py-1 text-gray-300 focus:outline-none focus:border-substackOrange">
              <option value="">{{ isEn() ? 'All tags' : 'Tất cả tags' }}</option>
              @for (t of allTags(); track t.slug) {
                <option [value]="t.slug"># {{ getLocalizedTagName(t) }}</option>
              }
            </select>
          </div>
          <div class="flex items-center space-x-1.5">
            <span class="text-gray-500">{{ isEn() ? 'Category:' : 'Danh mục:' }}</span>
            <select [ngModel]="selectedCategorySlug() ?? ''" (ngModelChange)="selectCategory($event || null)" class="bg-cardBg border border-borderDark rounded-lg px-2.5 py-1 text-gray-300 focus:outline-none focus:border-substackOrange">
              <option value="">{{ i18n.t('common.all_categories', undefined, isEn() ? 'All categories' : 'Tất cả danh mục') }}</option>
              @for (c of activeCategories(); track c.id) {
                <option [value]="c.slug">{{ getLocalizedCategoryName(c) }}</option>
              }
            </select>
          </div>
          <div class="flex items-center space-x-1.5">
            <span class="text-gray-500">{{ i18n.t('search.sort_label', undefined, isEn() ? 'Sort:' : 'Sắp xếp:') }}</span>
            <select [ngModel]="sortBy()" (ngModelChange)="selectSort($event)" class="bg-cardBg border border-borderDark rounded-lg px-2.5 py-1 text-gray-300 focus:outline-none focus:border-substackOrange">
              <option value="newest">{{ i18n.t('search.sort_newest', undefined, isEn() ? 'Newest' : 'Mới nhất') }}</option>
              <option value="popular">{{ i18n.t('search.sort_popular', undefined, isEn() ? 'Most read' : 'Đọc nhiều nhất') }}</option>
            </select>
          </div>
        </div>
      </div>

      <!-- Kết quả -->
      @if (loading()) {
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          @for (n of [1, 2, 3, 4]; track n) {
            <div class="bg-sidebarBg border border-borderDark rounded-2xl p-5 space-y-3 animate-pulse">
              <div class="w-1/2 h-5 bg-borderDark rounded"></div>
              <div class="w-full h-12 bg-borderDark rounded"></div>
            </div>
          }
        </div>
      } @else if (filteredResults().length === 0) {
        <div class="bg-sidebarBg border border-borderDark rounded-2xl p-10 text-center space-y-3">
          <i class="fa-solid fa-magnifying-glass text-2xl text-gray-400"></i>
          <h3 class="text-sm font-bold text-white">{{ i18n.t('search.empty_title', undefined, isEn() ? 'No matching posts found' : 'Không tìm thấy bài viết nào') }}</h3>
          <button type="button" (click)="resetSearch()" class="text-xs text-substackOrange font-medium hover:underline">
            {{ i18n.t('search.empty_clear', undefined, isEn() ? 'Clear filters and try again' : 'Xóa bộ lọc và thử lại') }}
          </button>
        </div>
      } @else {
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          @for (post of pagedResults(); track post.id) {
            @let cat = getPostCategory(post);
            @let fallbackAuthor = i18n.t('common.author', undefined, isEn() ? 'Author' : 'Tác giả');
            <div class="bg-sidebarBg border border-borderDark hover:border-gray-600 rounded-2xl p-4 sm:p-5 transition shadow-sm flex flex-col justify-between space-y-3">
              <div class="space-y-3">
                <div class="flex items-center space-x-2.5">
                  <app-avatar [src]="post.author?.avatar_url" [name]="post.author?.display_name || fallbackAuthor" [handle]="post.author?.handle" sizeClass="w-7 h-7" textClass="text-[10px]" />
                  <span class="text-xs font-bold text-white truncate">{{ post.author?.display_name || post.author_name || fallbackAuthor }}</span>
                  <span class="text-xs text-gray-500">•</span>
                  <span class="text-[11px] text-gray-400 flex-shrink-0">{{ formatDate(post.published_at || post.created_at) }}</span>
                </div>
                <a [routerLink]="['/post', post.slug || post.id]" class="block group">
                  <h3 class="text-base font-bold text-white group-hover:text-substackOrange transition line-clamp-2 leading-snug">{{ post.title }}</h3>
                  <p class="text-xs sm:text-sm text-gray-300 line-clamp-3 mt-1 leading-relaxed">{{ getExcerpt(post) }}</p>
                </a>
              </div>

              <div class="flex items-center justify-between text-xs text-gray-400 pt-2 border-t border-borderDark/60 gap-2">
                <div class="flex items-center gap-1.5 flex-wrap">
                  @for (t of (post.tags || []).slice(0, 3); track t.slug || t.name) {
                    <button type="button" (click)="toggleTag(t.slug || normalizeSlug(t.name))" class="bg-cardBg hover:border-substackOrange border border-borderDark px-2 py-0.5 rounded-full text-[10px] text-gray-300 transition">
                      # {{ getLocalizedTagName(t) }}
                    </button>
                  }
                  @if (cat) {
                    <span class="bg-substackOrange/15 border border-substackOrange/40 px-2 py-0.5 rounded-full text-[10px] text-substackOrange font-semibold">
                      <i class="fa-regular fa-folder-open mr-1"></i>{{ getLocalizedCategoryName(cat) }}
                    </span>
                  }
                </div>
                <span class="text-[11px] text-gray-500 flex-shrink-0 tabular-nums"><i class="fa-regular fa-eye mr-1"></i>{{ views.getPostViews(post) }}</span>
              </div>
            </div>
          }
        </div>

        <app-pagination
          [totalItems]="filteredResults().length"
          [(currentPage)]="currentPage"
          [(pageSize)]="pageSize"
        />
      }
    </div>
  `,
})
export class SearchComponent implements OnInit {
  readonly i18n = inject(I18nService);
  readonly views = inject(ViewsService);
  private readonly http = inject(HttpClient);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly sanitize = inject(SanitizeService);
  private readonly apiOrigin = environment.apiOrigin.replace(/\/+$/, '');

  isEn = computed(() => this.i18n.currentLang().trim().toLowerCase().slice(0, 2) === 'en');

  loading = signal(true);
  allCategories = signal<any[]>([]);
  allTags = signal<any[]>([]);
  allPosts = signal<any[]>([]);

  queryInput = '';
  activeQuery = signal('');
  queryErrorCode = signal<'' | 'html'>('');
  selectedTagSlug = signal<string | null>(null);
  selectedCategorySlug = signal<string | null>(null);
  sortBy = signal<'newest' | 'popular'>('newest');
  currentPage = signal(1);
  pageSize = signal(10);

  private lastLang = '';

  activeCategories = computed(() =>
    this.allCategories().filter((c: any) => c.is_active !== false && c.is_active !== 0)
  );

  filteredResults = computed(() => {
    let list = [...this.allPosts()];
    const tagSlug = this.selectedTagSlug();
    if (tagSlug) {
      const target = this.normalizeSlug(tagSlug);
      const tagObj = this.allTags().find((t: any) => t.slug === tagSlug || this.normalizeSlug(t.slug) === target);
      list = list.filter(
        (p: any) =>
          Array.isArray(p.tags) &&
          p.tags.some(
            (pt: any) =>
              pt.slug === tagSlug ||
              this.normalizeSlug(pt.slug) === target ||
              (tagObj && (pt.id === tagObj.id || this.normalizeSlug(pt.name) === this.normalizeSlug(tagObj.name)))
          )
      );
    }

    const catSlug = this.selectedCategorySlug();
    if (catSlug) {
      const catObj = this.allCategories().find(
        (c: any) => c.slug === catSlug || this.normalizeSlug(c.slug) === this.normalizeSlug(catSlug)
      );
      if (catObj) {
        list = list.filter(
          (p: any) =>
            String(p.category_id) === String(catObj.id) ||
            p.category?.slug === catSlug ||
            p.category_slug === catSlug
        );
      }
    }

    const kw = this.activeQuery().trim().toLowerCase();
    if (kw) {
      list = list.filter((p: any) => {
        const authorName = String(p.author?.display_name || p.author_name || '').toLowerCase();
        const authorHandle = String(p.author?.handle || p.author_handle || '').toLowerCase();
        const tagNames = (Array.isArray(p.tags) ? p.tags : []).map((t: any) => String(t.name || '').toLowerCase()).join(' ');
        const textBody = this.sanitize.text(p.content_html || p.content || '').toLowerCase();
        return (
          String(p.title || '').toLowerCase().includes(kw) ||
          textBody.includes(kw) ||
          authorName.includes(kw) ||
          authorHandle.includes(kw) ||
          tagNames.includes(kw)
        );
      });
    }

    if (this.sortBy() === 'popular') {
      list.sort(
        (a: any, b: any) =>
          this.views.getPostViews(b) - this.views.getPostViews(a) ||
          new Date(b.published_at || b.created_at || 0).getTime() - new Date(a.published_at || a.created_at || 0).getTime()
      );
    } else {
      list.sort(
        (a: any, b: any) =>
          new Date(b.published_at || b.created_at || 0).getTime() - new Date(a.published_at || a.created_at || 0).getTime()
      );
    }
    return list;
  });

  pagedResults = computed(() => {
    const start = (this.currentPage() - 1) * this.pageSize();
    return this.filteredResults().slice(start, start + this.pageSize());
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
    this.queryInput = params.get('q') || '';
    this.activeQuery.set(this.queryInput);
    this.selectedTagSlug.set(params.get('tag') || params.get('tags') || null);
    this.selectedCategorySlug.set(params.get('category') || null);
    const sortParam = params.get('sort');
    if (sortParam === 'popular' || sortParam === 'newest') this.sortBy.set(sortParam);

    await this.loadData();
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
    const lang = this.isEn() ? 'en' : 'vi';
    const [cats, tags, posts] = await Promise.all([
      this.fetchFirstOk([`${this.apiOrigin}/api/categories`]),
      this.fetchFirstOk([`${this.apiOrigin}/api/tags`]),
      this.fetchFirstOk([`${this.apiOrigin}/api/posts?lang=${encodeURIComponent(lang)}&strict_lang=1`]),
    ]);

    const filteredPosts = posts.filter((p: any) => this.matchesLang(p, lang));
    this.allCategories.set(cats);
    this.allPosts.set(filteredPosts);

    if (tags.length > 0) {
      this.allTags.set(tags);
    } else {
      const map = new Map<string, any>();
      for (const p of filteredPosts) {
        for (const t of Array.isArray(p.tags) ? p.tags : []) {
          const slug = t.slug || this.normalizeSlug(t.name);
          if (slug && !map.has(slug)) {
            map.set(slug, { id: t.id ?? slug, slug, name: t.name || slug, name_en: t.name_en || null });
          }
        }
      }
      this.allTags.set(Array.from(map.values()));
    }
    this.loading.set(false);
  }

  executeSearch(): void {
    this.queryErrorCode.set('');
    if (/<[a-z][\s\S]*>/i.test(this.queryInput)) {
      this.queryErrorCode.set('html');
      return;
    }
    this.activeQuery.set(this.queryInput.trim());
    this.currentPage.set(1);
    this.syncUrl();
  }

  toggleTag(slug: string): void {
    this.selectTag(this.selectedTagSlug() === slug ? null : slug);
  }

  selectTag(slug: string | null): void {
    this.selectedTagSlug.set(slug);
    this.currentPage.set(1);
    this.syncUrl();
  }

  selectCategory(slug: string | null): void {
    this.selectedCategorySlug.set(slug);
    this.currentPage.set(1);
    this.syncUrl();
  }

  selectSort(sort: 'newest' | 'popular'): void {
    this.sortBy.set(sort);
    this.currentPage.set(1);
    this.syncUrl();
  }

  resetSearch(): void {
    this.queryInput = '';
    this.activeQuery.set('');
    this.queryErrorCode.set('');
    this.selectedTagSlug.set(null);
    this.selectedCategorySlug.set(null);
    this.sortBy.set('newest');
    this.currentPage.set(1);
    this.syncUrl();
  }

  private syncUrl(): void {
    const queryParams: Record<string, string | null> = {
      q: this.activeQuery() || null,
      tag: this.selectedTagSlug(),
      category: this.selectedCategorySlug(),
      sort: this.sortBy() === 'popular' ? 'popular' : null,
    };
    this.router.navigate([], { relativeTo: this.route, queryParams, replaceUrl: true });
  }

  getPostCategory(post: any): any | null {
    return post?.category || this.allCategories().find((c: any) => String(c.id) === String(post?.category_id)) || null;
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
    if (this.isEn()) {
      if (cat.name_en) return String(cat.name_en);
      return CATEGORY_EN_MAP[this.normalizeSlug(cat.slug || cat.name || '')] || cat.name;
    }
    return String(cat.name_vi || cat.name || cat.slug || '');
  }

  getLocalizedTagName(tag: any): string {
    if (!tag) return '';
    if (this.isEn()) {
      if (tag.name_en) return String(tag.name_en);
      return TAG_EN_MAP[this.normalizeSlug(tag.slug || tag.name || '')] || tag.name;
    }
    return String(tag.name_vi || tag.name || tag.slug || '');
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