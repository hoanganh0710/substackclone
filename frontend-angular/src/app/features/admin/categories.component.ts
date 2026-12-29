import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ToastService } from '../../core/services/toast.service';
import { PaginationComponent } from '../../shared/components/pagination.component';

interface CategoryRow {
  id: number | string;
  name: string;
  slug: string;
  description: string;
  is_active: boolean;
  post_count: number;
}

@Component({
  selector: 'app-categories',
  imports: [FormsModule, PaginationComponent],
  template: `
    <div class="max-w-6xl w-full mx-auto space-y-6">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-borderDark pb-4">
        <div>
          <h1 class="text-2xl font-extrabold text-white tracking-tight flex items-center space-x-2">
            <i class="fa-solid fa-layer-group text-substackOrange"></i>
            <span>Quản lý danh mục bài viết</span>
          </h1>
          <p class="text-xs text-gray-400 mt-1">Dữ liệu đồng bộ trực tiếp từ bảng categories.</p>
        </div>

        <button
          type="button"
          (click)="openModal('create')"
          class="bg-substackOrange hover:bg-substackOrangeHover text-white text-xs font-semibold px-4 py-2.5 rounded-xl transition shadow flex items-center space-x-2 w-max"
        >
          <i class="fa-solid fa-plus"></i><span>Thêm danh mục mới</span>
        </button>
      </div>

      <!-- Bộ lọc -->
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-sidebarBg p-3.5 rounded-2xl border border-borderDark text-xs">
        <div class="sm:col-span-2 relative">
          <i class="fa-solid fa-magnifying-glass absolute left-3 top-3 text-gray-500"></i>
          <input
            type="text"
            [(ngModel)]="searchInput"
            (ngModelChange)="onSearchChange($event)"
            placeholder="Tìm kiếm theo tên danh mục, đường dẫn (slug) hoặc mô tả..."
            class="w-full bg-darkBg border border-borderDark rounded-xl pl-9 pr-3 py-2 text-white placeholder-gray-500 focus:outline-none focus:border-substackOrange"
          />
        </div>
        <div>
          <select
            [ngModel]="statusFilter()"
            (ngModelChange)="statusFilter.set($event); currentPage.set(1)"
            class="w-full bg-darkBg border border-borderDark rounded-xl px-3 py-2 text-white focus:outline-none focus:border-substackOrange"
          >
            <option value="all">Tất cả trạng thái</option>
            <option value="active">Đang kích hoạt</option>
            <option value="inactive">Đã tạm ẩn</option>
          </select>
        </div>
      </div>

      <!-- Bảng -->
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
                <tr><td colspan="7" class="px-4 py-5"><div class="h-6 bg-borderDark/40 rounded animate-pulse"></div></td></tr>
              } @else if (errorMsg()) {
                <tr>
                  <td colspan="7" class="px-4 py-8 text-center space-y-2">
                    <p class="text-rose-400 font-semibold">{{ errorMsg() }}</p>
                    <button type="button" (click)="loadCategories()" class="px-3.5 py-1.5 rounded-lg bg-substackOrange text-white text-xs font-semibold">Thử lại</button>
                  </td>
                </tr>
              } @else {
                @for (cat of pagedCategories(); track cat.id) {
                  <tr class="hover:bg-cardBg/40 transition">
                    <td class="px-4 py-3 font-mono text-gray-400">#{{ cat.id }}</td>
                    <td class="px-4 py-3 font-bold text-white">{{ cat.name }}</td>
                    <td class="px-4 py-3 font-mono text-substackOrange text-[11px]">/category/{{ cat.slug }}</td>
                    <td class="px-4 py-3 text-gray-400 max-w-xs truncate">{{ cat.description }}</td>
                    <td class="px-4 py-3 text-center tabular-nums">{{ cat.post_count }}</td>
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
                        <i class="fa-regular" [class]="cat.is_active ? 'fa-eye-slash' : 'fa-eye'"></i>
                      </button>
                      @if (cat.post_count > 0) {
                        <button type="button" disabled class="p-1.5 px-2 bg-cardBg/50 text-gray-600 rounded-lg ml-1 cursor-not-allowed" [title]="'Còn ' + cat.post_count + ' bài viết — hãy tạm ẩn trước'">
                          <i class="fa-regular fa-trash-can"></i>
                        </button>
                      } @else {
                        <button type="button" (click)="deleteTarget.set(cat)" class="p-1.5 px-2 bg-cardBg hover:bg-rose-950/60 hover:text-rose-300 rounded-lg ml-1" title="Xóa">
                          <i class="fa-regular fa-trash-can"></i>
                        </button>
                      }
                    </td>
                  </tr>
                } @empty {
                  <tr><td colspan="7" class="px-4 py-8 text-center text-gray-500">Không tìm thấy danh mục nào.</td></tr>
                }
              }
            </tbody>
          </table>
        </div>
      </div>

      <app-pagination
        [totalItems]="filteredCategories().length"
        [(currentPage)]="currentPage"
        [(pageSize)]="pageSize"
      />
    </div>

    <!-- Modal Thêm / Sửa -->
    @if (modalOpen()) {
      <div class="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
        <div class="bg-sidebarBg border border-borderDark rounded-2xl w-full max-w-lg p-6 shadow-2xl space-y-4">
          <div class="flex items-center justify-between border-b border-borderDark pb-3">
            <h3 class="font-bold text-white text-base flex items-center space-x-2">
              <i class="fa-solid fa-layer-group text-substackOrange"></i>
              <span>{{ editingId() !== null ? 'Sửa danh mục' : 'Thêm danh mục mới' }}</span>
            </h3>
            <button type="button" (click)="modalOpen.set(false)" class="text-gray-400 hover:text-white"><i class="fa-solid fa-xmark"></i></button>
          </div>

          <form (ngSubmit)="saveCategory()" class="space-y-4 text-xs">
            <div>
              <label class="block font-semibold text-gray-300 mb-1">Tên danh mục *</label>
              <input type="text" [(ngModel)]="formName" name="formName" (ngModelChange)="onNameChange($event)" maxlength="80" class="w-full bg-darkBg border border-borderDark rounded-xl p-2.5 text-white focus:outline-none focus:border-substackOrange" />
              @if (formErrors().name) {
                <p class="text-rose-400 text-[11px] mt-1">{{ formErrors().name }}</p>
              }
            </div>

            <div>
              <label class="block font-semibold text-gray-300 mb-1">Đường dẫn tĩnh (Slug) *</label>
              <div class="relative">
                <span class="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 font-mono select-none">/category/</span>
                <input type="text" [(ngModel)]="formSlug" name="formSlug" maxlength="80" class="w-full bg-darkBg border border-borderDark rounded-xl py-2.5 pl-24 pr-3 text-substackOrange font-mono focus:outline-none focus:border-substackOrange" />
              </div>
              @if (formErrors().slug) {
                <p class="text-rose-400 text-[11px] mt-1">{{ formErrors().slug }}</p>
              }
            </div>

            <div>
              <label class="block font-semibold text-gray-300 mb-1">Mô tả ngắn</label>
              <textarea [(ngModel)]="formDesc" name="formDesc" rows="3" maxlength="300" class="w-full bg-darkBg border border-borderDark rounded-xl p-2.5 text-white focus:outline-none focus:border-substackOrange"></textarea>
            </div>

            <div>
              <label class="block font-semibold text-gray-300 mb-1">Trạng thái hiển thị</label>
              <select [(ngModel)]="formStatus" name="formStatus" class="w-full bg-darkBg border border-borderDark rounded-xl p-2.5 text-white focus:outline-none focus:border-substackOrange">
                <option value="true">Đang kích hoạt (Hiển thị công khai)</option>
                <option value="false">Tạm ẩn (Không hiển thị ra giao diện độc giả)</option>
              </select>
            </div>

            <div class="flex justify-end space-x-2 pt-3 border-t border-borderDark">
              <button type="button" (click)="modalOpen.set(false)" class="px-4 py-2 bg-cardBg text-gray-300 rounded-xl hover:bg-borderDark">Hủy</button>
              <button type="submit" [disabled]="saving()" class="px-5 py-2 bg-substackOrange hover:bg-substackOrangeHover disabled:opacity-50 text-white font-semibold rounded-xl shadow">Lưu danh mục</button>
            </div>
          </form>
        </div>
      </div>
    }

    <!-- Modal xác nhận xóa -->
    @if (deleteTarget()) {
      <div class="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
        <div class="bg-sidebarBg border border-borderDark rounded-2xl w-full max-w-sm p-6 shadow-2xl space-y-4">
          <h3 class="text-base font-bold text-white">Xóa danh mục</h3>
          <p class="text-xs text-gray-300">Xóa vĩnh viễn danh mục <strong class="text-white">"{{ deleteTarget()!.name }}"</strong>?</p>
          <div class="flex justify-end gap-2 pt-2">
            <button type="button" (click)="deleteTarget.set(null)" class="px-4 py-2 bg-cardBg border border-borderDark text-gray-300 text-xs rounded-xl">Hủy</button>
            <button type="button" (click)="confirmDelete()" class="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold rounded-xl">Xóa vĩnh viễn</button>
          </div>
        </div>
      </div>
    }
  `,
})
export class CategoriesComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly toast = inject(ToastService);
  private readonly apiBase = `${environment.apiOrigin.replace(/\/+$/, '')}/api`;

  categories = signal<CategoryRow[]>([]);
  loading = signal(true);
  errorMsg = signal('');

  searchInput = '';
  searchSignal = signal('');
  statusFilter = signal<'all' | 'active' | 'inactive'>('all');
  currentPage = signal(1);
  pageSize = signal(10);

  modalOpen = signal(false);
  editingId = signal<number | string | null>(null);
  saving = signal(false);
  formName = '';
  formSlug = '';
  formDesc = '';
  formStatus = 'true';
  formErrors = signal<{ name?: string; slug?: string }>({});

  deleteTarget = signal<CategoryRow | null>(null);

  filteredCategories = computed(() => {
    let list = [...this.categories()];
    const kw = this.searchSignal().trim().toLowerCase();
    if (kw) {
      list = list.filter(
        (c) =>
          c.name.toLowerCase().includes(kw) ||
          c.slug.toLowerCase().includes(kw) ||
          c.description.toLowerCase().includes(kw)
      );
    }
    if (this.statusFilter() === 'active') list = list.filter((c) => c.is_active);
    if (this.statusFilter() === 'inactive') list = list.filter((c) => !c.is_active);
    return list;
  });

  pagedCategories = computed(() => {
    const start = (this.currentPage() - 1) * this.pageSize();
    return this.filteredCategories().slice(start, start + this.pageSize());
  });

  ngOnInit(): void {
    this.loadCategories();
  }

  async loadCategories(): Promise<void> {
    this.loading.set(true);
    this.errorMsg.set('');
    try {
      const json = await firstValueFrom(this.http.get<any>(`${this.apiBase}/categories`));
      const rows: any[] = Array.isArray(json) ? json : Array.isArray(json?.data) ? json.data : [];
      this.categories.set(
        rows.map((c: any) => ({
          id: c.id,
          name: c.name || '',
          slug: c.slug || '',
          description: c.description || '',
          is_active: c.is_active === undefined ? true : Boolean(Number(c.is_active)),
          post_count: Number(c.post_count ?? c.posts_count ?? 0),
        }))
      );
    } catch (err: any) {
      this.errorMsg.set(err?.error?.message || 'Không thể tải danh mục từ database.');
      this.categories.set([]);
    } finally {
      this.loading.set(false);
    }
  }

  onSearchChange(value: string): void {
    this.searchSignal.set(value);
    this.currentPage.set(1);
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

  openModal(mode: 'create' | 'edit', cat?: CategoryRow): void {
    this.formErrors.set({});
    if (mode === 'edit' && cat) {
      this.editingId.set(cat.id);
      this.formName = cat.name;
      this.formSlug = cat.slug;
      this.formDesc = cat.description;
      this.formStatus = cat.is_active ? 'true' : 'false';
    } else {
      this.editingId.set(null);
      this.formName = '';
      this.formSlug = '';
      this.formDesc = '';
      this.formStatus = 'true';
    }
    this.modalOpen.set(true);
  }

  onNameChange(val: string): void {
    if (this.editingId() === null) {
      this.formSlug = this.slugify(val);
    }
  }

  async saveCategory(): Promise<void> {
    const name = this.formName.trim();
    const slug = this.slugify(this.formSlug.trim());
    const errs: { name?: string; slug?: string } = {};

    if (!name) errs.name = 'Vui lòng nhập tên danh mục.';
    if (!slug) errs.slug = 'Vui lòng nhập slug.';
    else if (!/^[a-z0-9-]+$/.test(slug)) errs.slug = 'Slug chỉ gồm chữ thường, số và dấu gạch ngang.';

    this.formErrors.set(errs);
    if (Object.keys(errs).length > 0) return;

    const payload = {
      name,
      slug,
      description: this.formDesc.trim(),
      is_active: this.formStatus === 'true',
    };

    const id = this.editingId();
    this.saving.set(true);
    try {
      await firstValueFrom(
        id !== null
          ? this.http.patch<any>(`${this.apiBase}/categories/${encodeURIComponent(String(id))}`, payload)
          : this.http.post<any>(`${this.apiBase}/categories`, payload)
      );
      this.modalOpen.set(false);
      this.toast.show(id !== null ? 'Đã cập nhật danh mục.' : 'Đã thêm danh mục mới.', 'success');
      await this.loadCategories();
    } catch (err: any) {
      this.toast.show(err?.error?.message || 'Không thể lưu danh mục vào database.', 'error');
    } finally {
      this.saving.set(false);
    }
  }

  async toggleActive(cat: CategoryRow): Promise<void> {
    const nextState = !cat.is_active;
    try {
      await firstValueFrom(
        this.http.patch<any>(`${this.apiBase}/categories/${encodeURIComponent(String(cat.id))}`, {
          is_active: nextState,
        })
      );
      this.categories.update((list) =>
        list.map((c) => (String(c.id) === String(cat.id) ? { ...c, is_active: nextState } : c))
      );
      this.toast.show(nextState ? 'Đã kích hoạt danh mục.' : 'Đã tạm ẩn danh mục.', 'success');
    } catch (err: any) {
      this.toast.show(err?.error?.message || 'Không cập nhật được trạng thái danh mục.', 'error');
    }
  }

  async confirmDelete(): Promise<void> {
    const target = this.deleteTarget();
    if (!target) return;
    this.deleteTarget.set(null);

    if (target.post_count > 0) {
      this.toast.show(`Danh mục đang có ${target.post_count} bài viết. Hãy tạm ẩn thay vì xóa.`, 'warning');
      return;
    }

    try {
      await firstValueFrom(this.http.delete<any>(`${this.apiBase}/categories/${encodeURIComponent(String(target.id))}`));
      this.categories.update((list) => list.filter((c) => String(c.id) !== String(target.id)));
      this.toast.show('Đã xóa danh mục.', 'success');
    } catch (err: any) {
      this.toast.show(err?.error?.message || 'Không thể xóa danh mục.', 'error');
    }
  }
}