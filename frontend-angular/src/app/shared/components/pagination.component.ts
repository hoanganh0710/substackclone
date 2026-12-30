import { Component, OnInit, computed, inject, input, model } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';

@Component({
  selector: 'app-pagination',
  standalone: true,
  template: `
    @if (totalItems() > 0) {
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 bg-sidebarBg border border-borderDark rounded-2xl text-xs text-gray-400">
        <!-- Info + Page size -->
        <div class="flex items-center flex-wrap gap-3">
          <span>
            Hiển thị
            <strong class="text-white tabular-nums">{{ startItem() }}–{{ endItem() }}</strong>
            /
            <strong class="text-white tabular-nums">{{ totalItems() }}</strong>
          </span>

          <select
            [value]="pageSize()"
            (change)="onPageSizeChange($any($event.target).value)"
            class="bg-darkBg border border-borderDark rounded-lg px-2 py-1 text-xs text-gray-200 focus:outline-none focus:border-substackOrange cursor-pointer"
          >
            @for (size of pageSizeOptions(); track size) {
              <option [value]="size" [selected]="size === pageSize()">{{ size }} / trang</option>
            }
          </select>
        </div>

        <!-- Page buttons -->
        <div class="flex items-center gap-1">
          <button
            type="button"
            [disabled]="currentPage() <= 1"
            (click)="goToPage(currentPage() - 1)"
            class="w-7 h-7 rounded-lg flex items-center justify-center border border-borderDark bg-darkBg text-gray-300 hover:bg-borderDark hover:text-white disabled:opacity-40 disabled:cursor-not-allowed transition"
            title="Trang trước"
          >
            <i class="fa-solid fa-chevron-left text-[10px]"></i>
          </button>

          @for (p of visiblePages(); track $index) {
            @if (p === '...') {
              <span class="px-1.5 text-gray-500 select-none">…</span>
            } @else {
              <button
                type="button"
                (click)="goToPage(p)"
                class="min-w-[28px] h-7 px-2 rounded-lg text-xs font-semibold tabular-nums transition border"
                [class]="p === currentPage()
                  ? 'bg-substackOrange border-substackOrange text-white shadow'
                  : 'bg-darkBg border-borderDark text-gray-300 hover:bg-borderDark hover:text-white'"
              >
                {{ p }}
              </button>
            }
          }

          <button
            type="button"
            [disabled]="currentPage() >= totalPages()"
            (click)="goToPage(currentPage() + 1)"
            class="w-7 h-7 rounded-lg flex items-center justify-center border border-borderDark bg-darkBg text-gray-300 hover:bg-borderDark hover:text-white disabled:opacity-40 disabled:cursor-not-allowed transition"
            title="Trang sau"
          >
            <i class="fa-solid fa-chevron-right text-[10px]"></i>
          </button>
        </div>
      </div>
    }
  `,
})
export class PaginationComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  totalItems = input<number>(0);
  pageSizeOptions = input<number[]>([5, 10, 20, 50]);
  currentPage = model<number>(1);
  pageSize = model<number>(10);

  totalPages = computed(() => Math.max(1, Math.ceil(this.totalItems() / Math.max(1, this.pageSize()))));

  startItem = computed(() => {
    if (this.totalItems() === 0) return 0;
    return (this.currentPage() - 1) * this.pageSize() + 1;
  });

  endItem = computed(() => Math.min(this.totalItems(), this.currentPage() * this.pageSize()));

  visiblePages = computed<(number | '...')[]>(() => {
    const total = this.totalPages();
    const cur = this.currentPage();
    if (total <= 7) {
      return Array.from({ length: total }, (_, i) => i + 1);
    }
    const pages: (number | '...')[] = [1];
    if (cur > 3) pages.push('...');
    const start = Math.max(2, cur - 1);
    const end = Math.min(total - 1, cur + 1);
    for (let i = start; i <= end; i++) pages.push(i);
    if (cur < total - 2) pages.push('...');
    pages.push(total);
    return pages;
  });

  ngOnInit(): void {
    const qp = this.route.snapshot.queryParamMap;
    const urlSize = Number(qp.get('pageSize'));
    const urlPage = Number(qp.get('page'));

    if (Number.isInteger(urlSize) && urlSize > 0 && urlSize !== this.pageSize()) {
      this.pageSize.set(urlSize);
    }
    if (Number.isInteger(urlPage) && urlPage > 0 && urlPage !== this.currentPage()) {
      this.currentPage.set(urlPage);
    }
  }

  goToPage(page: number): void {
    const next = Math.min(Math.max(1, page), this.totalPages());
    this.currentPage.set(next);
    this.syncUrl(next, this.pageSize());
  }

  onPageSizeChange(rawSize: string | number): void {
    const size = Number(rawSize);
    if (!Number.isInteger(size) || size <= 0) return;
    this.pageSize.set(size);
    this.currentPage.set(1);
    this.syncUrl(1, size);
  }

  private syncUrl(page: number, pageSize: number): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { page, pageSize },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }
}