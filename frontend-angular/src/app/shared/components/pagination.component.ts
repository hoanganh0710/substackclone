import { Component, computed, inject, input, model } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { I18nService } from '../../core/services/i18n.service';

@Component({
  selector: 'app-pagination',
  imports: [FormsModule],
  template: `
    @if (totalItems() > 0) {
      <div class="flex flex-col sm:flex-row items-center justify-between gap-3 bg-sidebarBg border border-borderDark rounded-2xl px-4 py-3 text-xs text-gray-400">
        <div class="flex items-center gap-2">
          <span>
            {{ isEn() ? 'Showing' : 'Hiển thị' }}
            <strong class="text-white tabular-nums">{{ startItem() }}–{{ endItem() }}</strong>
            {{ isEn() ? 'of' : '/' }}
            <strong class="text-white tabular-nums">{{ totalItems() }}</strong>
          </span>
          <select
            [ngModel]="pageSize()"
            (ngModelChange)="onPageSizeChange($event)"
            class="bg-darkBg border border-borderDark rounded-lg px-2 py-1 text-gray-200 focus:outline-none focus:border-substackOrange"
          >
            @for (opt of pageSizeOptions(); track opt) {
              <option [ngValue]="opt">{{ opt }} / {{ isEn() ? 'page' : 'trang' }}</option>
            }
          </select>
        </div>

        @if (totalPages() > 1) {
          <div class="flex items-center gap-1.5 flex-wrap justify-center">
            <button
              type="button"
              [disabled]="currentPage() <= 1"
              (click)="goTo(currentPage() - 1)"
              class="px-3 py-1.5 rounded-lg bg-cardBg border border-borderDark text-gray-200 hover:border-substackOrange disabled:opacity-40 disabled:cursor-not-allowed transition"
            >
              <i class="fa-solid fa-chevron-left text-[10px]"></i>
            </button>

            @for (page of visiblePages(); track $index) {
              @if (page === -1) {
                <span class="px-1.5 text-gray-500">…</span>
              } @else {
                <button
                  type="button"
                  (click)="goTo(page)"
                  class="min-w-[32px] px-2.5 py-1.5 rounded-lg border font-semibold tabular-nums transition"
                  [class]="page === currentPage()
                    ? 'bg-substackOrange border-substackOrange text-white'
                    : 'bg-cardBg border-borderDark text-gray-300 hover:border-substackOrange'"
                >
                  {{ page }}
                </button>
              }
            }

            <button
              type="button"
              [disabled]="currentPage() >= totalPages()"
              (click)="goTo(currentPage() + 1)"
              class="px-3 py-1.5 rounded-lg bg-cardBg border border-borderDark text-gray-200 hover:border-substackOrange disabled:opacity-40 disabled:cursor-not-allowed transition"
            >
              <i class="fa-solid fa-chevron-right text-[10px]"></i>
            </button>
          </div>
        }
      </div>
    }
  `,
})
export class PaginationComponent {
  private readonly i18n = inject(I18nService);
  isEn = computed(() => this.i18n.currentLang().trim().toLowerCase().slice(0, 2) === 'en');

  totalItems = input.required<number>();
  currentPage = model<number>(1);
  pageSize = model<number>(10);
  pageSizeOptions = input<number[]>([10, 20, 50]);

  totalPages = computed(() => Math.max(1, Math.ceil(this.totalItems() / Math.max(1, this.pageSize()))));
  startItem = computed(() => (this.totalItems() === 0 ? 0 : (this.currentPage() - 1) * this.pageSize() + 1));
  endItem = computed(() => Math.min(this.totalItems(), this.currentPage() * this.pageSize()));

  visiblePages = computed<number[]>(() => {
    const total = this.totalPages();
    const cur = this.currentPage();
    if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);

    const pages: number[] = [1];
    if (cur > 3) pages.push(-1);
    for (let p = Math.max(2, cur - 1); p <= Math.min(total - 1, cur + 1); p++) {
      pages.push(p);
    }
    if (cur < total - 2) pages.push(-1);
    pages.push(total);
    return pages;
  });

  goTo(page: number): void {
    const safe = Math.max(1, Math.min(this.totalPages(), page));
    if (safe !== this.currentPage()) {
      this.currentPage.set(safe);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  onPageSizeChange(nextSize: number): void {
    this.pageSize.set(Number(nextSize) || 10);
    this.currentPage.set(1);
  }
}