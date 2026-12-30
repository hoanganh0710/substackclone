import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { I18nService } from '../../core/services/i18n.service';
import { ToastService } from '../../core/services/toast.service';
import { PaginationComponent } from '../../shared/components/pagination.component';

interface LanguageRow {
  id: number | string;
  code: string;
  name: string;
  is_active: boolean;
  is_default: boolean;
}

@Component({
  selector: 'app-languages',
  imports: [FormsModule, PaginationComponent],
  template: `
    <div class="max-w-5xl w-full mx-auto space-y-6">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-borderDark pb-4">
        <div>
          <h1 class="text-2xl font-extrabold text-white tracking-tight flex items-center space-x-2">
            <i class="fa-solid fa-language text-substackOrange"></i>
            <span>Quản trị danh mục ngôn ngữ</span>
          </h1>
          <p class="text-xs text-gray-400 mt-1">Cấu hình các ngôn ngữ hỗ trợ xuất bản và chuyển đổi giao diện trong hệ thống.</p>
        </div>

        <button
          type="button"
          (click)="openAddModal()"
          class="bg-substackOrange hover:bg-substackOrangeHover text-white text-xs font-semibold px-4 py-2.5 rounded-xl transition shadow flex items-center space-x-2 w-max"
        >
          <i class="fa-solid fa-plus"></i><span>Thêm ngôn ngữ mới</span>
        </button>
      </div>

      <div class="bg-sidebarBg border border-borderDark rounded-2xl overflow-hidden shadow-sm">
        <div class="overflow-x-auto">
          <table class="w-full text-left text-xs border-collapse">
            <thead>
              <tr class="bg-cardBg/80 border-b border-borderDark text-gray-400 font-bold uppercase tracking-wider text-[11px]">
                <th class="p-3.5">Mã Code</th>
                <th class="p-3.5">Tên hiển thị</th>
                <th class="p-3.5">Mặc định hệ thống</th>
                <th class="p-3.5">Trạng thái hoạt động</th>
                <th class="p-3.5 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-borderDark">
              @if (loading()) {
                <tr><td colspan="5" class="p-4"><div class="h-6 bg-borderDark/40 rounded animate-pulse"></div></td></tr>
              } @else if (errorMsg()) {
                <tr>
                  <td colspan="5" class="p-8 text-center space-y-2">
                    <p class="text-rose-400 font-semibold">{{ errorMsg() }}</p>
                    <button type="button" (click)="loadLanguages()" class="px-3.5 py-1.5 rounded-lg bg-substackOrange text-white text-xs font-semibold">Thử lại</button>
                  </td>
                </tr>
              } @else {
                @for (lang of pagedLanguages(); track lang.id) {
                  <tr class="hover:bg-cardBg/40 transition">
                    <td class="p-3.5 font-mono text-sm font-bold text-white uppercase">{{ lang.code }}</td>
                    <td class="p-3.5 font-bold text-gray-200">{{ lang.name }}</td>
                    <td class="p-3.5">
                      @if (lang.is_default) {
                        <span class="px-2.5 py-1 bg-substackOrange/20 border border-substackOrange/40 text-substackOrange text-[10px] font-bold rounded-lg flex items-center space-x-1 w-max">
                          <i class="fa-solid fa-star"></i><span>Mặc định</span>
                        </span>
                      } @else {
                        <button type="button" (click)="setDefault(lang)" class="text-xs text-gray-400 hover:text-white underline">
                          Đặt làm mặc định
                        </button>
                      }
                    </td>
                    <td class="p-3.5">
                      <label class="relative inline-flex items-center" [class]="lang.is_default ? 'cursor-not-allowed' : 'cursor-pointer'">
                        <input
                          type="checkbox"
                          class="sr-only peer"
                          [checked]="lang.is_active"
                          [disabled]="lang.is_default"
                          (change)="toggleActive(lang, $event)"
                        />
                        <div
                          class="w-9 h-5 bg-borderDark rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-emerald-600"
                          [class.opacity-60]="lang.is_default"
                        ></div>
                        <span class="ml-2 text-xs font-medium" [class]="lang.is_active ? 'text-emerald-400' : 'text-gray-500'">
                          {{ lang.is_active ? 'Đang bật' : 'Đã tắt' }}
                        </span>
                      </label>
                    </td>
                    <td class="p-3.5 text-right whitespace-nowrap">
                      <span class="px-2.5 py-1 bg-darkBg text-gray-400 border border-borderDark rounded-lg font-mono text-[11px]">
                        locales/{{ lang.code }}.json
                      </span>
                    </td>
                  </tr>
                } @empty {
                  <tr><td colspan="5" class="p-8 text-center text-gray-500">Chưa có ngôn ngữ nào trong hệ thống.</td></tr>
                }
              }
            </tbody>
          </table>
        </div>
      </div>

      <app-pagination
        [totalItems]="languages().length"
        [(currentPage)]="currentPage"
        [(pageSize)]="pageSize"
      />
    </div>

    <!-- Modal Thêm ngôn ngữ -->
    @if (addModalOpen()) {
      <div class="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
        <div class="bg-sidebarBg border border-borderDark rounded-2xl w-full max-w-md p-6 shadow-2xl space-y-4">
          <div class="flex items-center justify-between border-b border-borderDark pb-3">
            <h3 class="font-bold text-white text-base flex items-center space-x-2">
              <i class="fa-solid fa-globe text-substackOrange"></i><span>Thêm ngôn ngữ hỗ trợ</span>
            </h3>
            <button type="button" (click)="addModalOpen.set(false)" class="text-gray-400 hover:text-white"><i class="fa-solid fa-xmark"></i></button>
          </div>

          <form (ngSubmit)="submitNewLanguage()" class="space-y-3 text-xs">
            <div>
              <label class="block font-bold text-gray-300 mb-1">Mã code ngôn ngữ (ISO 639-1) *</label>
              <input
                type="text"
                [(ngModel)]="newCode"
                name="newCode"
                (ngModelChange)="newCode = ($event || '').toLowerCase()"
                maxlength="2"
                placeholder="ví dụ: fr, de, ko..."
                class="w-full bg-darkBg border border-borderDark rounded-xl p-2.5 text-white uppercase focus:outline-none focus:border-substackOrange"
              />
              <p class="text-[10px] text-gray-500 mt-0.5">Mã 2 ký tự viết thường (vi, en, ja, fr...)</p>
              @if (formErrors().code) {
                <p class="text-rose-400 text-[11px] mt-1">{{ formErrors().code }}</p>
              }
            </div>

            <div>
              <label class="block font-bold text-gray-300 mb-1">Tên ngôn ngữ *</label>
              <input
                type="text"
                [(ngModel)]="newName"
                name="newName"
                maxlength="60"
                placeholder="ví dụ: Français (Pháp)..."
                class="w-full bg-darkBg border border-borderDark rounded-xl p-2.5 text-white focus:outline-none focus:border-substackOrange"
              />
              @if (formErrors().name) {
                <p class="text-rose-400 text-[11px] mt-1">{{ formErrors().name }}</p>
              }
            </div>

            <div class="flex justify-end space-x-2 pt-2 border-t border-borderDark">
              <button type="button" (click)="addModalOpen.set(false)" class="px-4 py-2 bg-cardBg text-gray-300 text-xs rounded-xl hover:bg-borderDark">Hủy</button>
              <button type="submit" [disabled]="saving()" class="px-5 py-2 bg-substackOrange hover:bg-substackOrangeHover disabled:opacity-50 text-white text-xs font-semibold rounded-xl shadow">Thêm vào hệ thống</button>
            </div>
          </form>
        </div>
      </div>
    }
  `,
})
export class LanguagesComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly i18n = inject(I18nService);
  private readonly toast = inject(ToastService);
  private readonly apiBase = `${environment.apiOrigin.replace(/\/+$/, '')}/api`;

  languages = signal<LanguageRow[]>([]);
  loading = signal(true);
  errorMsg = signal('');
  currentPage = signal(1);
  pageSize = signal(10);

  addModalOpen = signal(false);
  saving = signal(false);
  newCode = '';
  newName = '';
  formErrors = signal<{ code?: string; name?: string }>({});

  pagedLanguages = computed(() => {
    const start = (this.currentPage() - 1) * this.pageSize();
    return this.languages().slice(start, start + this.pageSize());
  });

  ngOnInit(): void {
    this.loadLanguages();
  }

  async loadLanguages(): Promise<void> {
    this.loading.set(true);
    this.errorMsg.set('');
    try {
      const json = await firstValueFrom(this.http.get<any>(`${this.apiBase}/languages`));
      const rows: any[] = Array.isArray(json) ? json : Array.isArray(json?.data) ? json.data : [];
      this.languages.set(
        rows.map((l: any) => ({
          id: l.id,
          code: String(l.code || '').toLowerCase(),
          name: String(l.name || l.name_vi || l.code || ''),
          is_active: Boolean(Number(l.is_active ?? 1)),
          is_default: Boolean(Number(l.is_default ?? 0)),
        }))
      );
    } catch (err: any) {
      this.errorMsg.set(err?.error?.message || 'Không tải được danh sách ngôn ngữ.');
      this.languages.set([]);
    } finally {
      this.loading.set(false);
    }
  }

  async setDefault(lang: LanguageRow): Promise<void> {
    try {
      await firstValueFrom(
        this.http.patch<any>(`${this.apiBase}/languages/${encodeURIComponent(String(lang.id))}`, {
          is_default: true,
          is_active: true,
        })
      );
      this.languages.update((list) =>
        list.map((l) =>
          String(l.id) === String(lang.id)
            ? { ...l, is_default: true, is_active: true }
            : { ...l, is_default: false }
        )
      );
      await this.i18n.refreshLanguages();
      this.toast.show(`Đã đặt "${lang.name}" làm ngôn ngữ mặc định.`, 'success');
    } catch (err: any) {
      this.toast.show(err?.error?.message || 'Không thể đặt ngôn ngữ mặc định.', 'error');
    }
  }

  async toggleActive(lang: LanguageRow, event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const active = input.checked;

    if (lang.is_default && !active) {
      input.checked = true;
      this.toast.show('Không thể tắt ngôn ngữ mặc định của hệ thống.', 'warning');
      return;
    }

    try {
      await firstValueFrom(
        this.http.patch<any>(`${this.apiBase}/languages/${encodeURIComponent(String(lang.id))}`, {
          is_active: active,
        })
      );
      this.languages.update((list) =>
        list.map((l) => (String(l.id) === String(lang.id) ? { ...l, is_active: active } : l))
      );
      await this.i18n.refreshLanguages();
      this.toast.show(active ? `Đã bật ngôn ngữ ${lang.name}.` : `Đã tắt ngôn ngữ ${lang.name}.`, 'info');
    } catch (err: any) {
      input.checked = lang.is_active;
      this.toast.show(err?.error?.message || 'Không cập nhật được trạng thái ngôn ngữ.', 'error');
    }
  }

  openAddModal(): void {
    this.newCode = '';
    this.newName = '';
    this.formErrors.set({});
    this.addModalOpen.set(true);
  }

  async submitNewLanguage(): Promise<void> {
    const code = this.newCode.trim().toLowerCase();
    const name = this.newName.trim();
    const errs: { code?: string; name?: string } = {};

    if (!/^[a-z]{2}$/.test(code)) {
      errs.code = 'Mã ngôn ngữ phải gồm đúng 2 ký tự chữ thường (ISO 639-1).';
    } else if (this.languages().some((l) => l.code === code)) {
      errs.code = `Mã ngôn ngữ "${code}" đã tồn tại.`;
    }
    if (!name) {
      errs.name = 'Vui lòng nhập tên ngôn ngữ.';
    }

    this.formErrors.set(errs);
    if (Object.keys(errs).length > 0) return;

    this.saving.set(true);
    try {
      await firstValueFrom(
        this.http.post<any>(`${this.apiBase}/languages`, {
          code,
          name,
          is_active: true,
          is_default: false,
        })
      );
      this.addModalOpen.set(false);
      this.toast.show(`Đã thêm ngôn ngữ "${name}".`, 'success');
      await Promise.all([this.loadLanguages(), this.i18n.refreshLanguages()]);
    } catch (err: any) {
      this.toast.show(err?.error?.message || 'Không thể thêm ngôn ngữ mới.', 'error');
    } finally {
      this.saving.set(false);
    }
  }
}