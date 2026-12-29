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
          [value]="pageSize()"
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
            @for (p of pageNumbers(); track $index) {
              @if (p === '...') {
                <span class="px-2 py-1 text-gray-500">...</span>
              } @else {
                <button
                  type="button"
                  [attr.aria-current]="p === meta().currentPage ? 'page' : null"
                  class="pagination-page-btn w-8 h-8 rounded-lg flex items-center justify-center font-medium transition"
                  [class.bg-substackOrange]="p === meta().currentPage"
                  [class.text-white]="p === meta().currentPage"
                  [class.font-bold]="p === meta().currentPage"
                  [class.shadow]="p === meta().currentPage"
                  [class.bg-cardBg]="p !== meta().currentPage"
                  [class.border]="p !== meta().currentPage"
                  [class.border-borderDark]="p !== meta().currentPage"
                  [class.text-gray-300]="p !== meta().currentPage"
                  (click)="goToPage(p)"
                >
                  {{ p }}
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

  readonly items = input<T[]>([]);
  readonly initialPage = input<number>(1);
  readonly initialPageSize = input<number>(10);
  readonly pageSizeOptions = input<number[]>([10, 20, 50]);
  readonly syncUrl = input<boolean>(true);
  readonly pageChange = output<PaginationMeta<T>>();

  readonly currentPage = signal<number>(1);
  readonly pageSize = signal<number>(10);

  private initialized = false;

  readonly meta = computed<PaginationMeta<T>>(() => {
    const list = this.items() || [];
    const totalItems = list.length;
    const size = this.pageSize() || 10;
    const totalPages = Math.max(1, Math.ceil(totalItems / size));
    const page = Math.min(Math.max(1, this.currentPage()), totalPages);

    const startIndex = totalItems === 0 ? 0 : (page - 1) * size;
    const endIndex = Math.min(startIndex + size, totalItems);
    const pagedItems = totalItems === 0 ? [] : list.slice(startIndex, endIndex);

    return {
      pagedItems,
      currentPage: page,
      pageSize: size,
      totalPages,
      totalItems,
      from: totalItems === 0 ? 0 : startIndex + 1,
      to: endIndex,
    };
  });

  readonly pageNumbers = computed<Array<number | '...'>>(() => {
    const { currentPage, totalPages } = this.meta();
    const pages: Array<number | '...'> = [];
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
  });

  readonly prevText = computed(() => this.i18n.t('pagination.prev', undefined, 'Trước'));
  readonly nextText = computed(() => this.i18n.t('pagination.next', undefined, 'Sau'));
  readonly perPageText = computed(() => this.i18n.t('pagination.perPage', undefined, 'mục/trang'));
  readonly showingText = computed(() => {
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
      const qp = this.route.snapshot.queryParamMap;
      const qpPage = Number(qp.get('page')) || 0;
      const qpSize = Number(qp.get('pageSize')) || 0;

      const nextSize =
        this.initialized
          ? this.pageSize()
          : opts.includes(qpSize)
            ? qpSize
            : opts.includes(this.initialPageSize())
              ? this.initialPageSize()
              : opts[0] || 10;

      const nextPage = this.initialized ? this.currentPage() : qpPage || this.initialPage() || 1;
      this.pageSize.set(nextSize);
      this.currentPage.set(nextPage);
      this.initialized = true;
    });

    effect(() => {
      const currentMeta = this.meta();
      this.pageChange.emit(currentMeta);
    });
  }

  goToPage(page: number): void {
    const total = this.meta().totalPages;
    const clamped = Math.min(Math.max(1, page), total);
    this.currentPage.set(clamped);
    this.syncQueryParams(clamped, this.pageSize());
  }

  onPageSizeChange(event: Event): void {
    const select = event.target as HTMLSelectElement | null;
    const nextSize = Number(select?.value) || this.pageSizeOptions()[0] || 10;
    this.pageSize.set(nextSize);
    this.currentPage.set(1);
    this.syncQueryParams(1, nextSize);
  }

  private syncQueryParams(page: number, size: number): void {
    if (!this.syncUrl() || !isPlatformBrowser(this.platformId)) return;
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: {
        page: page > 1 ? page : null,
        pageSize: size !== 10 ? size : null,
      },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }
}
