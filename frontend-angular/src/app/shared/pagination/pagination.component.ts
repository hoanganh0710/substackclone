import { CommonModule, isPlatformBrowser } from '@angular/common';
import {
  Component,
  PLATFORM_ID,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { I18nService } from '../../core/i18n.service';

export interface PaginationMeta<T = unknown> {
  pagedItems: T[];
  currentPage: number;
  pageSize: number;
  totalPages: number;
  totalItems: number;
  from: number;
  to: number;
}

export type PageToken = number | '...';

export function paginateItems<T>(
  items: readonly T[] = [],
  page = 1,
  pageSize = 10,
): PaginationMeta<T> {
  const safeSize = Math.max(1, Number(pageSize) || 10);
  const totalItems = items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / safeSize));
  const currentPage = Math.min(Math.max(1, Number(page) || 1), totalPages);

  const startIndex = totalItems === 0 ? 0 : (currentPage - 1) * safeSize;
  const endIndex = Math.min(startIndex + safeSize, totalItems);
  const pagedItems = totalItems === 0 ? [] : items.slice(startIndex, endIndex);

  return {
    pagedItems,
    currentPage,
    pageSize: safeSize,
    totalPages,
    totalItems,
    from: totalItems === 0 ? 0 : startIndex + 1,
    to: endIndex,
  };
}

export function generatePageNumbers(currentPage: number, totalPages: number): PageToken[] {
  const pages: PageToken[] = [];
  if (totalPages <= 7) {
    for (let i = 1; i <= totalPages; i++) pages.push(i);
    return pages;
  }

  pages.push(1);
  if (currentPage > 3) pages.push('...');

  const start = Math.max(2, currentPage - 1);
  const end = Math.min(totalPages - 1, currentPage + 1);
  for (let i = start; i <= end; i++) pages.push(i);

  if (currentPage < totalPages - 2) pages.push('...');
  pages.push(totalPages);
  return pages;
}

@Component({
  selector: 'app-pagination',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div
      class="pagination-wrapper flex flex-col sm:flex-row items-center justify-between gap-3 pt-5 border-t border-borderDark text-xs text-gray-400 w-full"
    >
      <div class="flex items-center space-x-3 w-full sm:w-auto justify-between sm:justify-start">
        <span class="pagination-info font-medium text-gray-300">
          {{ showingText() }}
        </span>

        <select
          class="pagination-pagesize-select bg-cardBg border border-borderDark text-gray-300 rounded-lg px-2.5 py-1 text-xs focus:outline-none focus:border-substackOrange transition cursor-pointer"
          [value]="activePageSize()"
          (change)="onPageSizeChange($event)"
        >
          @for (size of pageSizeOptions(); track size) {
            <option [value]="size">{{ size }} {{ perPageText() }}</option>
          }
        </select>
      </div>

      @if (meta().totalPages > 1) {
        <div class="flex items-center space-x-1.5">
          <button
            type="button"
            class="pagination-btn-prev px-3 py-1.5 rounded-lg bg-cardBg border border-borderDark text-white transition flex items-center space-x-1 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-borderDark"
            [disabled]="meta().currentPage <= 1"
            (click)="goToPage(meta().currentPage - 1)"
          >
            <i class="fa-solid fa-chevron-left text-[10px]"></i>
            <span>{{ prevText() }}</span>
          </button>

          <div class="pagination-pages-list flex items-center space-x-1">
            @for (token of pageTokens(); track $index) {
              @if (token === '...') {
                <span class="px-2 py-1 text-gray-500">...</span>
              } @else {
                <button
                  type="button"
                  class="pagination-page-btn w-8 h-8 rounded-lg flex items-center justify-center font-medium transition"
                  [attr.aria-current]="token === meta().currentPage ? 'page' : null"
                  [class.bg-substackOrange]="token === meta().currentPage"
                  [class.text-white]="token === meta().currentPage"
                  [class.font-bold]="token === meta().currentPage"
                  [class.shadow]="token === meta().currentPage"
                  [class.bg-cardBg]="token !== meta().currentPage"
                  [class.border]="token !== meta().currentPage"
                  [class.border-borderDark]="token !== meta().currentPage"
                  [class.text-gray-300]="token !== meta().currentPage"
                  (click)="goToPage(token)"
                >
                  {{ token }}
                </button>
              }
            }
          </div>

          <button
            type="button"
            class="pagination-btn-next px-3 py-1.5 rounded-lg bg-cardBg border border-borderDark text-white transition flex items-center space-x-1 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-borderDark"
            [disabled]="meta().currentPage >= meta().totalPages"
            (click)="goToPage(meta().currentPage + 1)"
          >
            <span>{{ nextText() }}</span>
            <i class="fa-solid fa-chevron-right text-[10px]"></i>
          </button>
        </div>
      }
    </div>
  `,
})
export class PaginationComponent<T = unknown> {
  private readonly i18n = inject(I18nService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly platformId = inject(PLATFORM_ID);

  readonly items = input<readonly T[]>([]);
  readonly initialPage = input<number>(1);
  readonly initialPageSize = input<number>(10);
  readonly pageSizeOptions = input<readonly number[]>([10, 20, 50]);
  readonly syncUrl = input<boolean>(true);
  readonly resetOnItemsChange = input<boolean>(true);

  readonly pageChange = output<PaginationMeta<T>>();

  private readonly activePage = signal<number>(1);
  private readonly activePageSizeSignal = signal<number>(10);
  private initializedFromQuery = false;
  private lastItemsRef: readonly T[] | null = null;

  readonly activePageSize = computed(() => {
    const opts = this.pageSizeOptions();
    const current = this.activePageSizeSignal();
    return opts.includes(current) ? current : (opts[0] ?? 10);
  });

  readonly meta = computed(() =>
    paginateItems(this.items(), this.activePage(), this.activePageSize()),
  );

  readonly pageTokens = computed(() =>
    generatePageNumbers(this.meta().currentPage, this.meta().totalPages),
  );

  readonly prevText = computed(() => {
    this.i18n.dictionaryVersion();
    return this.i18n.t('pagination.prev', {}, 'Trước');
  });

  readonly nextText = computed(() => {
    this.i18n.dictionaryVersion();
    return this.i18n.t('pagination.next', {}, 'Sau');
  });

  readonly perPageText = computed(() => {
    this.i18n.dictionaryVersion();
    return this.i18n.t('pagination.perPage', {}, 'mục/trang');
  });

  readonly showingText = computed(() => {
    this.i18n.dictionaryVersion();
    const { from, to, totalItems } = this.meta();
    return this.i18n.t(
      'pagination.showing',
      { from, to, total: totalItems },
      `Hiển thị ${from}–${to} / ${totalItems}`,
    );
  });

  constructor() {
    effect(() => {
      const opts = this.pageSizeOptions();
      const currentItems = this.items();

      if (!this.initializedFromQuery) {
        this.initializedFromQuery = true;
        const qp = this.route.snapshot.queryParamMap;
        const qPage = Number.parseInt(qp.get('page') || '', 10);
        const qSize = Number.parseInt(qp.get('pageSize') || '', 10);

        const startSize =
          this.syncUrl() && opts.includes(qSize)
            ? qSize
            : opts.includes(this.initialPageSize())
              ? this.initialPageSize()
              : (opts[0] ?? 10);
        const startPage =
          this.syncUrl() && Number.isFinite(qPage) && qPage > 0
            ? qPage
            : Math.max(1, this.initialPage());

        this.activePageSizeSignal.set(startSize);
        this.activePage.set(startPage);
        this.lastItemsRef = currentItems;
      } else if (this.resetOnItemsChange() && this.lastItemsRef !== currentItems) {
        this.lastItemsRef = currentItems;
        this.activePage.set(1);
      }

      const computedMeta = this.meta();
      if (computedMeta.currentPage !== this.activePage()) {
        this.activePage.set(computedMeta.currentPage);
      }
      this.pageChange.emit(computedMeta);
    });
  }

  goToPage(page: number): void {
    const nextMeta = paginateItems(this.items(), page, this.activePageSize());
    this.activePage.set(nextMeta.currentPage);
    this.syncQueryParams(nextMeta.currentPage, nextMeta.pageSize);
    this.pageChange.emit(nextMeta);
  }

  onPageSizeChange(event: Event): void {
    const target = event.target as HTMLSelectElement | null;
    const parsed = Number.parseInt(target?.value || '', 10);
    const nextSize = this.pageSizeOptions().includes(parsed) ? parsed : this.activePageSize();
    this.activePageSizeSignal.set(nextSize);
    const nextMeta = paginateItems(this.items(), 1, nextSize);
    this.activePage.set(nextMeta.currentPage);
    this.syncQueryParams(nextMeta.currentPage, nextMeta.pageSize);
    this.pageChange.emit(nextMeta);
  }

  private syncQueryParams(page: number, pageSize: number): void {
    if (!this.syncUrl() || !isPlatformBrowser(this.platformId)) return;
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: {
        page: page > 1 ? page : null,
        pageSize: pageSize !== 10 ? pageSize : null,
      },
      queryParamsHandling: 'merge',
      replaceUrl: false,
    });
  }
}
