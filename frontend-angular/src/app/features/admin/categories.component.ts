import { CommonModule, isPlatformBrowser } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, OnDestroy, OnInit, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { API_ORIGIN } from '../../core/api-origin.token';
import { AuthSessionService } from '../../core/auth-session.service';
import { LayoutStateService } from '../../core/layout-state.service';
import { ToastService } from '../../core/toast.service';

interface AdminCategory {
  id: number | string;
  name: string;
  slug: string;
  description: string;
  is_active: boolean;
  post_count: number;
}

@Component({
  selector: 'app-admin-categories',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <main class="flex-1 px-4 sm:px-8 py-6 max-w-6xl w-full space-y-6">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-borderDark pb-4">
        <div>
          <h1 class="text-2xl font-extrabold text-white tracking-tight flex items-center space-x-2">
            <i class="fa-solid fa-layer-group text-substackOrange"></i>
            <span>Quản lý danh mục bài viết</span>
          </h1>
          <p class="text-xs text-gray-400 mt-1">Dữ liệu đồng bộ trực tiếp từ bảng categories trong MySQL.</p>
        </div>
        <button type="button" (click)="openModal('create')" class="bg-substackOrange hover:bg-substackOrangeHover text-white text-xs font-semibold px-4 py-2.5 rounded-xl transition shadow flex items-center space-x-2">
          <i class="fa-solid fa-plus"></i>
          <span>Thêm danh mục mới</span>
        </button>
      </div>

      <!-- Filter -->
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-sidebarBg p-3.5 rounded-2xl border border-borderDark text-xs">
        <div class="sm:col-span-2 relative">
          <i class="fa-solid fa-magnifying-glass absolute left-3 top-3 text-gray-500"></i>
          <input
            type="text"
            [ngModel]="searchInput()"
            (ngModelChange)="onSearchChange($event)"
            placeholder="Tìm kiếm theo tên danh mục, đường dẫn (slug) hoặc mô tả..."
            class="w-full bg-darkBg border border-borderDark rounded-xl pl-9 pr-3 py-2 text-white placeholder-gray-500 focus:outline-none focus:border-substackOrange"
          />
        </div>
        <div>
          <select [ngModel]="statusFilter()" (ngModelChange)="statusFilter.set($event); page.set(1)" class="w-full bg-darkBg border border-borderDark rounded-xl px-3 py-2 text-white focus:outline-none focus:border-substackOrange">
            <option value="all">Tất cả trạng thái</option>
            <option value="active">Đang kích hoạt</option>
            <option value="inactive">Đã tạm ẩn</option>
          </select>
        </div>
      </div>

      <!-- Table -->
      <div class="bg-sidebarBg border border-borderDark rounded-2xl overflow-hidden shadow-sm">
        <div class="overflow-x-auto">
          <table class="w-full text-left text-xs">
            <thead class="bg-cardBg/80 text-gray-400 uppercase font-semibold border-b border-borderDark text-[11px]">
              <tr>
                <th class="px-4 py-3">ID</th>
                <th class="px-4 py-3">Tên danh mục</th>
                <th class="px-4 py-3">Đường dẫn tĩnh (Slug)</th>
                <th class="px-4 py-3">Mô tả</th>
                <th class="px-4 py-3 text-center">Số bài viết</th>
                <th class="px-4 py-3 text-center">Trạng thái</th>
                <th class="px-4 py-3 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-borderDark text-gray-300">
              @if (loading()) {
                <tr><td colspan="7" class="px-4 py-4"><div class="h-6 bg-borderDark/40 rounded animate-pulse"></div></td></tr>
              } @else if (errorMsg()) {
                <tr>
                  <td colspan="7" class="px-4 py-8 text-center space-y-2">
                    <p class="text-rose-400 font-semibold">{{ errorMsg() }}</p>
                    <button type="button" (click)="loadCategories()" class="px-3.5 py-1.5 rounded-lg bg-substackOrange text-white text-xs font-semibold">Thử lại</button>
                  </td>
                </tr>
              } @else if (filtered().length === 0) {
                <tr><td colspan="7" class="px-4 py-8 text-center text-gray-500">Không tìm thấy danh mục nào</td></tr>
              } @else {
                @for (cat of paged(); track cat.id) {
                  <tr class="hover:bg-cardBg/40 transition">
                    <td class="px-4 py-3 font-mono text-gray-400">#{{ cat.id }}</td>
                    <td class="px-4 py-3 font-bold text-white">{{ cat.name }}</td>
                    <td class="px-4 py-3 font-mono text-substackOrange text-[11px]">/category/{{ cat.slug }}</td>
                    <td class="px-4 py-3 text-gray-400 max-w-xs truncate">{{ cat.description }}</td>
                    <td class="px-4 py-3 text-center">{{ cat.post_count }}</td>
                    <td class="px-4 py-3 text-center">
                      @if (cat.is_active) {
                        <span class="px-2 py-0.5 rounded-full text-[11px] bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">Đang kích hoạt</span>
                      } @else {
                        <span class="px-2 py-0.5 rounded-full text-[11px] bg-amber-500/15 text-amber-300 border border-amber-500/30">Đã tạm ẩn</span>
                      }
                    </td>
                    <td class="px-4 py-3 text-right whitespace-nowrap">
                      <button type="button" (click)="openModal('edit', cat)" class="p-1.5 px-2 bg-cardBg hover:bg-borderDark rounded-lg" title="Sửa">
                        <i class="fa-regular fa-pen-to-square"></i>
                      </button>
                      <button type="button" (click)="toggleActive(cat)" class="p-1.5 px-2 bg-cardBg hover:bg-borderDark rounded-lg ml-1 text-gray-300" [title]="cat.is_active ? 'Tạm ẩn danh mục' : 'Kích hoạt danh mục'">
                        <i class="fa-regular" [class.fa-eye-slash]="cat.is_active" [class.fa-eye]="!cat.is_active"></i>
                      </button>
                      @if (cat.post_count > 0) {
                        <button type="button" disabled class="p-1.5 px-2 bg-cardBg/50 text-gray-600 rounded-lg ml-1 cursor-not-allowed" title="Còn bài viết — hãy tạm ẩn trước">
                          <i class="fa-regular fa-trash-can"></i>
                        </button>
                      } @else {
                        <button type="button" (click)="deleteCategory(cat)" class="p-1.5 px-2 bg-cardBg hover:bg-rose-950/60 hover:text-rose-300 rounded-lg ml-1" title="Xóa">
                          <i class="fa-regular fa-trash-can"></i>
                        </button>
                      }
                    </td>
                  </tr>
                }
              }
            </tbody>
          </table>
        </div>
      </div>

      @if (totalPages() > 1) {
        <div class="flex items-center justify-center gap-2 pt-2 text-xs">
          <button type="button" [disabled]="page() <= 1" (click)="page.set(page() - 1)" class="px-3 py-1.5 rounded-lg bg-cardBg border border-borderDark disabled:opacity-40">Trước</button>
          <span class="text-gray-400 px-2 tabular-nums">Trang {{ page() }} / {{ totalPages() }}</span>
          <button type="button" [disabled]="page() >= totalPages()" (click)="page.set(page() + 1)" class="px-3 py-1.5 rounded-lg bg-cardBg border border-borderDark disabled:opacity-40">Sau</button>
        </div>
      }
    </main>

    <!-- Modal -->
    @if (modalOpen()) {
      <div class="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
        <div class="bg-sidebarBg border border-borderDark rounded-2xl w-full max-w-lg p-6 relative shadow-2xl space-y-4">
          <div class="flex items-center justify-between border-b border-borderDark pb-3">
            <h3 class="font-bold text-white text-base flex items-center space-x-2">
              <i class="fa-solid fa-layer-group text-substackOrange"></i>
              <span>{{ editingId() ? 'Sửa danh mục' : 'Thêm danh mục mới' }}</span>
            </h3>
            <button type="button" (click)="closeModal()" class="text-gray-400 hover:text-white"><i class="fa-solid fa-xmark"></i></button>
          </div>

          <form (ngSubmit)="saveCategory()" class="space-y-4 text-xs">
            <div>
              <label class="block font-semibold text-gray-300 mb-1" for="catName">Tên danh mục *</label>
              <input id="catName" name="catName" type="text" [(ngModel)]="formName" (ngModelChange)="onNameInput($event)" class="w-full bg-darkBg border border-borderDark rounded-xl p-2.5 text-white focus:outline-none focus:border-substackOrange" />
            </div>
            <div>
              <label class="block font-semibold text-gray-300 mb-1" for="catSlug">Đường dẫn tĩnh (Slug) *</label>
              <div class="relative">
                <span class="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 font-mono select-none">/category/</span>
                <input id="catSlug" name="catSlug" type="text" [(ngModel)]="formSlug" class="w-full bg-darkBg border border-borderDark rounded-xl py-2.5 pl-24 pr-3 text-substackOrange font-mono focus:outline-none focus:border-substackOrange" />
              </div>
            </div>
            <div>
              <label class="block font-semibold text-gray-300 mb-1" for="catDesc">Mô tả ngắn</label>
              <textarea id="catDesc" name="catDesc" rows="3" [(ngModel)]="formDesc" class="w-full bg-darkBg border border-borderDark rounded-xl p-2.5 text-white focus:outline-none focus:border-substackOrange"></textarea>
            </div>
            <div>
              <label class="block font-semibold text-gray-300 mb-1" for="catActive">Trạng thái hiển thị</label>
              <select id="catActive" name="catActive" [(ngModel)]="formActive" class="w-full bg-darkBg border border-borderDark rounded-xl p-2.5 text-white focus:outline-none focus:border-substackOrange">
                <option [ngValue]="true">Đang kích hoạt (Hiển thị công khai)</option>
                <option [ngValue]="false">Tạm ẩn (Không hiển thị ra giao diện độc giả)</option>
              </select>
            </div>
            <div class="flex justify-end space-x-2 pt-3 border-t border-borderDark">
              <button type="button" (click)="closeModal()" class="px-4 py-2 bg-cardBg text-gray-300 rounded-xl hover:bg-borderDark">Hủy</button>
              <button type="submit" [disabled]="saving()" class="px-5 py-2 bg-substackOrange hover:bg-substackOrangeHover disabled:opacity-50 text-white font-semibold rounded-xl shadow">Lưu danh mục</button>
            </div>
          </form>
        </div>
      </div>
    }
  `,
})
export class AdminCategoriesComponent implements OnInit, OnDestroy {
  readonly layout = inject(LayoutStateService);
  private readonly session = inject(AuthSessionService);
  private readonly http = inject(HttpClient);
  private readonly toast = inject(ToastService);
  private readonly apiOrigin = inject(API_ORIGIN);
  private readonly platformId = inject(PLATFORM_ID);

  readonly loading = signal(true);
  readonly errorMsg = signal('');
  readonly categories = signal<AdminCategory[]>([]);
  readonly searchInput = signal('');
  readonly searchQuery = signal('');
  readonly statusFilter = signal<'all' | 'active' | 'inactive'>('all');
  readonly page = signal(1);
  readonly pageSize = 10;

  readonly modalOpen = signal(false);
  readonly editingId = signal<number | string | null>(null);
  readonly saving = signal(false);

  formName = '';
  formSlug = '';
  formDesc = '';
  formActive = true;

  private debounceTimer: ReturnType<typeof setTimeout> | null = null;

  readonly filtered = computed(() => {
    const q = this.searchQuery().trim().toLowerCase();
    const st = this.statusFilter();
    return this.categories().filter((c) => {
      if (st === 'active' && !c.is_active) return false;
      if (st === 'inactive' && c.is_active) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.slug.toLowerCase().includes(q) ||
        c.description.toLowerCase().includes(q)
      );
    });
  });

  readonly totalPages = computed(() => Math.max(1, Math.ceil(this.filtered().length / this.pageSize)));
  readonly paged = computed(() => {
    const start = (this.page() - 1) * this.pageSize;
    return this.filtered().slice(start, start + this.pageSize);
  });

  ngOnInit(): void {
    if (!isPlatformBrowser(this.platformId)) return;
    void this.loadCategories();
  }

  ngOnDestroy(): void {
    if (this.debounceTimer) clearTimeout(this.debounceTimer);
  }

  onSearchChange(val: string): void {
    this.searchInput.set(val);
    if (this.debounceTimer) clearTimeout(this.debounceTimer);
    this.debounceTimer = setTimeout(() => {
      this.searchQuery.set(val);
      this.page.set(1);
    }, 250);
  }

  slugify(v: string): string {
    return String(v || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/gi, 'd')
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9 -]/g, '')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-');
  }

  onNameInput(val: string): void {
    if (!this.editingId()) this.formSlug = this.slugify(val);
  }

  async loadCategories(): Promise<void> {
    this.loading.set(true);
    this.errorMsg.set('');
    try {
      const res = await firstValueFrom(
        this.http.get<any>(`${this.apiOrigin}/api/categories`, { headers: this.session.buildHeaders(false) }),
      );
      const rows = Array.isArray(res) ? res : Array.isArray(res?.data) ? res.data : null;
      if (res?.success === false || !rows) throw new Error(res?.message || 'Không tải được danh mục.');
      this.categories.set(
        rows.map((c: any) => ({
          id: c.id,
          name: c.name || '',
          slug: c.slug || '',
          description: c.description || '',
          is_active: c.is_active === undefined ? true : Boolean(Number(c.is_active)),
          post_count: Number(c.post_count ?? c.posts_count ?? 0),
        })),
      );
    } catch (err: any) {
      this.categories.set([]);
      this.errorMsg.set(err?.error?.message || err?.message || 'Không thể tải danh mục từ database.');
    } finally {
      this.loading.set(false);
    }
  }

  openModal(mode: 'create' | 'edit', cat?: AdminCategory): void {
    if (mode === 'edit' && cat) {
      this.editingId.set(cat.id);
      this.formName = cat.name;
      this.formSlug = cat.slug;
      this.formDesc = cat.description || '';
      this.formActive = cat.is_active;
    } else {
      this.editingId.set(null);
      this.formName = '';
      this.formSlug = '';
      this.formDesc = '';
      this.formActive = true;
    }
    this.modalOpen.set(true);
  }

  closeModal(): void {
    this.modalOpen.set(false);
    this.editingId.set(null);
  }

  async saveCategory(): Promise<void> {
    const name = this.formName.trim();
    const slug = this.slugify(this.formSlug.trim());
    if (!name || !/^[a-z0-9-]+$/.test(slug)) {
      this.toast.show('Tên danh mục và slug (chữ thường, số, gạch ngang) là bắt buộc.', 'error');
      return;
    }
    this.saving.set(true);
    try {
      const id = this.editingId();
      const payload = { name, slug, description: this.formDesc.trim(), is_active: this.formActive };
      const url = id ? `${this.apiOrigin}/api/categories/${encodeURIComponent(String(id))}` : `${this.apiOrigin}/api/categories`;
      const res = await firstValueFrom(
        id
          ? this.http.patch<any>(url, payload, { headers: this.session.buildHeaders(true) })
          : this.http.post<any>(url, payload, { headers: this.session.buildHeaders(true) }),
      );
      if (res?.success === false) throw new Error(res?.message || 'Lỗi lưu danh mục.');
      this.closeModal();
      this.toast.show(id ? 'Đã cập nhật danh mục.' : 'Đã thêm danh mục mới.', 'success');
      await this.loadCategories();
    } catch (err: any) {
      this.toast.show(err?.error?.message || err?.message || 'Không thể lưu danh mục.', 'error');
    } finally {
      this.saving.set(false);
    }
  }

  async toggleActive(cat: AdminCategory): Promise<void> {
    const nextState = !cat.is_active;
    try {
      const res = await firstValueFrom(
        this.http.patch<any>(
          `${this.apiOrigin}/api/categories/${encodeURIComponent(String(cat.id))}`,
          { is_active: nextState },
          { headers: this.session.buildHeaders(true) },
        ),
      );
      if (res?.success === false) throw new Error(res?.message || 'Lỗi cập nhật trạng thái.');
      this.categories.update((list) => list.map((x) => (x.id === cat.id ? { ...x, is_active: nextState } : x)));
      this.toast.show(nextState ? 'Đã kích hoạt danh mục.' : 'Đã tạm ẩn danh mục.', 'success');
    } catch (err: any) {
      this.toast.show(err?.error?.message || err?.message || 'Không cập nhật được trạng thái.', 'error');
    }
  }

  async deleteCategory(cat: AdminCategory): Promise<void> {
    if (cat.post_count > 0) {
      this.toast.show(`Danh mục đang có ${cat.post_count} bài viết. Hãy tạm ẩn thay vì xóa.`, 'error');
      return;
    }
    try {
      const res = await firstValueFrom(
        this.http.delete<any>(`${this.apiOrigin}/api/categories/${encodeURIComponent(String(cat.id))}`, {
          headers: this.session.buildHeaders(false),
        }),
      );
      if (res?.success === false) throw new Error(res?.message || 'Lỗi xóa danh mục.');
      this.categories.update((list) => list.filter((x) => x.id !== cat.id));
      this.toast.show('Đã xóa danh mục.', 'success');
    } catch (err: any) {
      this.toast.show(err?.error?.message || err?.message || 'Không thể xóa danh mục.', 'error');
    }
  }
}
