import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface CategoryRow {
  id: number | string;
  slug: string;
  name: string;
  name_vi?: string;
  name_en?: string;
  description?: string;
  post_count: number;
  is_active: boolean;
}

@Component({
  selector: 'app-admin-categories-page',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <main class="flex-1 px-4 sm:px-8 py-6 max-w-5xl mx-auto w-full space-y-6 text-gray-200">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 class="text-2xl font-extrabold text-white tracking-tight flex items-center gap-2">
            <i class="fa-solid fa-folder-tree text-substackOrange"></i>
            <span>Quản lý danh mục</span>
          </h1>
          <p class="text-xs text-gray-400 mt-1">
            Thêm, sửa, tạm ẩn hoặc xóa các chuyên mục bài viết trên hệ thống.
          </p>
        </div>
        <button
          type="button"
          (click)="openCreateModal()"
          class="bg-substackOrange hover:bg-substackOrangeHover text-white text-xs font-semibold px-4 py-2.5 rounded-xl transition shadow self-start sm:self-auto"
        >
          + Thêm danh mục
        </button>
      </div>

      <div class="flex flex-wrap items-center justify-between gap-3">
        <input
          type="text"
          [(ngModel)]="searchKeyword"
          (ngModelChange)="keywordSignal.set($event)"
          placeholder="Tìm theo tên hoặc slug..."
          class="bg-sidebarBg border border-borderDark rounded-xl px-3.5 py-2 text-xs text-white w-full sm:w-72 focus:outline-none focus:border-substackOrange"
        />
        <span class="text-xs text-gray-400">Tổng: <strong class="text-white">{{ filteredCategories().length }}</strong> danh mục</span>
      </div>

      <div class="bg-sidebarBg border border-borderDark rounded-2xl overflow-x-auto">
        <table class="w-full text-left text-xs">
          <thead class="bg-cardBg border-b border-borderDark text-gray-400 uppercase text-[10px]">
            <tr>
              <th class="px-4 py-3">Tên danh mục</th>
              <th class="px-4 py-3">Slug</th>
              <th class="px-4 py-3 text-center">Bài viết</th>
              <th class="px-4 py-3 text-center">Trạng thái</th>
              <th class="px-4 py-3 text-right">Thao tác</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-borderDark">
            @for (cat of filteredCategories(); track cat.id) {
              <tr class="hover:bg-cardBg/50 transition">
                <td class="px-4 py-3">
                  <div class="font-bold text-white">{{ cat.name_vi || cat.name }}</div>
                  @if (cat.name_en) {
                    <div class="text-[11px] text-gray-400">{{ cat.name_en }}</div>
                  }
                </td>
                <td class="px-4 py-3 font-mono text-gray-400">/{{ cat.slug }}</td>
                <td class="px-4 py-3 text-center tabular-nums">{{ cat.post_count }}</td>
                <td class="px-4 py-3 text-center">
                  <button
                    type="button"
                    (click)="toggleActive(cat)"
                    class="px-2.5 py-1 rounded-full text-[10px] font-bold border transition"
                    [class]="cat.is_active
                      ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-400'
                      : 'bg-gray-800 border-borderDark text-gray-400'"
                  >
                    {{ cat.is_active ? 'Đang hiện' : 'Tạm ẩn' }}
                  </button>
                </td>
                <td class="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                  <button
                    type="button"
                    (click)="openEditModal(cat)"
                    class="px-2.5 py-1 bg-cardBg hover:bg-borderDark border border-borderDark rounded-lg text-gray-200"
                  >
                    Sửa
                  </button>
                  <button
                    type="button"
                    (click)="deleteCategory(cat)"
                    class="px-2.5 py-1 bg-cardBg hover:bg-rose-950/60 border border-borderDark rounded-lg text-rose-400"
                  >
                    Xóa
                  </button>
                </td>
              </tr>
            } @empty {
              <tr>
                <td colspan="5" class="px-4 py-8 text-center text-gray-400">Chưa có danh mục phù hợp.</td>
              </tr>
            }
          </tbody>
        </table>
      </div>

      @if (modalOpen()) {
        <div class="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
          <form (ngSubmit)="saveCategory()" class="bg-sidebarBg border border-borderDark rounded-2xl w-full max-w-md p-6 space-y-3 text-xs">
            <h3 class="text-sm font-bold text-white">{{ editingId() ? 'Chỉnh sửa danh mục' : 'Thêm danh mục mới' }}</h3>
            <input type="text" [(ngModel)]="formNameVi" name="nameVi" required placeholder="Tên tiếng Việt" class="w-full bg-darkBg border border-borderDark rounded-xl p-2.5 text-white" />
            <input type="text" [(ngModel)]="formNameEn" name="nameEn" placeholder="Tên tiếng Anh" class="w-full bg-darkBg border border-borderDark rounded-xl p-2.5 text-white" />
            <input type="text" [(ngModel)]="formSlug" name="slug" required placeholder="slug-danh-muc" class="w-full bg-darkBg border border-borderDark rounded-xl p-2.5 text-white font-mono" />
            <textarea [(ngModel)]="formDescription" name="description" rows="2" placeholder="Mô tả ngắn" class="w-full bg-darkBg border border-borderDark rounded-xl p-2.5 text-white"></textarea>
            <div class="flex justify-end gap-2 pt-2">
              <button type="button" (click)="modalOpen.set(false)" class="px-4 py-2 rounded-xl bg-cardBg text-gray-300">Hủy</button>
              <button type="submit" class="px-5 py-2 rounded-xl bg-substackOrange text-white font-semibold">Lưu</button>
            </div>
          </form>
        </div>
      }

      @if (toast()) {
        <div class="fixed bottom-20 right-5 z-50 bg-cardBg border border-substackOrange/60 text-white text-xs font-semibold px-4 py-3 rounded-2xl shadow-2xl">
          {{ toast() }}
        </div>
      }
    </main>
  `,
})
export class CategoriesPage implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly apiBase = `${(environment.apiOrigin || 'http://localhost:3000').replace(/\/+$/, '')}/api`;

  readonly categories = signal<CategoryRow[]>([]);
  readonly keywordSignal = signal('');
  readonly modalOpen = signal(false);
  readonly editingId = signal<number | string | null>(null);
  readonly toast = signal<string | null>(null);

  searchKeyword = '';
  formNameVi = '';
  formNameEn = '';
  formSlug = '';
  formDescription = '';

  readonly filteredCategories = computed(() => {
    const kw = this.keywordSignal().trim().toLowerCase();
    if (!kw) return this.categories();
    return this.categories().filter((c: CategoryRow) =>
      (c.name || '').toLowerCase().includes(kw) ||
      (c.name_vi || '').toLowerCase().includes(kw) ||
      (c.name_en || '').toLowerCase().includes(kw) ||
      (c.slug || '').toLowerCase().includes(kw)
    );
  });

  async ngOnInit(): Promise<void> {
    await this.loadCategories();
  }

  private notify(msg: string): void {
    this.toast.set(msg);
    setTimeout(() => {
      if (this.toast() === msg) this.toast.set(null);
    }, 2600);
  }

  async loadCategories(): Promise<void> {
    try {
      const res = await firstValueFrom(
        this.http.get<{ data?: Array<Record<string, unknown>> } | Array<Record<string, unknown>>>(
          `${this.apiBase}/categories`
        )
      );
      const rows = Array.isArray(res) ? res : (Array.isArray(res?.data) ? res.data : []);
      this.categories.set(
        rows.map((r: Record<string, unknown>) => ({
          id: (r['id'] as number | string) ?? '',
          slug: String(r['slug'] ?? ''),
          name: String(r['name'] ?? r['name_vi'] ?? ''),
          name_vi: r['name_vi'] ? String(r['name_vi']) : undefined,
          name_en: r['name_en'] ? String(r['name_en']) : undefined,
          description: r['description'] ? String(r['description']) : undefined,
          post_count: Number(r['post_count'] ?? 0),
          is_active: r['is_active'] !== false && r['is_active'] !== 0,
        }))
      );
    } catch {
      this.categories.set([]);
      this.notify('Không thể tải danh sách danh mục.');
    }
  }

  openCreateModal(): void {
    this.editingId.set(null);
    this.formNameVi = '';
    this.formNameEn = '';
    this.formSlug = '';
    this.formDescription = '';
    this.modalOpen.set(true);
  }

  openEditModal(cat: CategoryRow): void {
    this.editingId.set(cat.id);
    this.formNameVi = cat.name_vi || cat.name;
    this.formNameEn = cat.name_en || '';
    this.formSlug = cat.slug;
    this.formDescription = cat.description || '';
    this.modalOpen.set(true);
  }

  async saveCategory(): Promise<void> {
    const payload = {
      name: this.formNameVi.trim(),
      name_vi: this.formNameVi.trim(),
      name_en: this.formNameEn.trim() || null,
      slug: this.formSlug.trim(),
      description: this.formDescription.trim() || null,
    };
    if (!payload.name || !payload.slug) return;

    try {
      const id = this.editingId();
      if (id !== null) {
        await firstValueFrom(this.http.patch(`${this.apiBase}/categories/${encodeURIComponent(String(id))}`, payload));
        this.notify('Đã cập nhật danh mục.');
      } else {
        await firstValueFrom(this.http.post(`${this.apiBase}/categories`, payload));
        this.notify('Đã thêm danh mục mới.');
      }
      this.modalOpen.set(false);
      await this.loadCategories();
    } catch {
      this.notify('Không thể lưu danh mục.');
    }
  }

  async toggleActive(cat: CategoryRow): Promise<void> {
    const nextState = !cat.is_active;
    try {
      await firstValueFrom(
        this.http.patch(`${this.apiBase}/categories/${encodeURIComponent(String(cat.id))}`, { is_active: nextState })
      );
      this.categories.set(
        this.categories().map((x: CategoryRow) => (x.id === cat.id ? { ...x, is_active: nextState } : x))
      );
      this.notify(nextState ? 'Đã kích hoạt danh mục.' : 'Đã tạm ẩn danh mục.');
    } catch {
      this.notify('Không cập nhật được trạng thái danh mục.');
    }
  }

  async deleteCategory(cat: CategoryRow): Promise<void> {
    if (cat.post_count > 0) {
      this.notify('Danh mục đang có bài viết, hãy tạm ẩn trước.');
      return;
    }

    try {
      await firstValueFrom(this.http.delete(`${this.apiBase}/categories/${encodeURIComponent(String(cat.id))}`));
      this.categories.set(this.categories().filter((x: CategoryRow) => x.id !== cat.id));
      this.notify('Đã xóa danh mục.');
    } catch {
      this.notify('Không thể xóa danh mục.');
    }
  }
}

export { CategoriesPage as AdminCategoriesPage };
