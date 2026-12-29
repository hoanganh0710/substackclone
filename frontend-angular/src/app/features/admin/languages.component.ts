import { CommonModule, isPlatformBrowser } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, OnInit, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { API_ORIGIN } from '../../core/api-origin.token';
import { AuthSessionService } from '../../core/auth-session.service';
import { ToastService } from '../../core/toast.service';

interface LanguageItem {
  id: number | string;
  code: string;
  name: string;
  is_default: boolean;
  is_active: boolean;
}

@Component({
  selector: 'app-admin-languages',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <main class="flex-1 px-4 sm:px-8 py-6 max-w-5xl w-full space-y-6">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-borderDark pb-4">
        <div>
          <h1 class="text-2xl font-extrabold text-white tracking-tight flex items-center space-x-2">
            <i class="fa-solid fa-language text-substackOrange"></i>
            <span>Quản trị danh mục ngôn ngữ</span>
          </h1>
          <p class="text-xs text-gray-400 mt-1">Cấu hình các ngôn ngữ hỗ trợ xuất bản và chuyển đổi giao diện trong hệ thống.</p>
        </div>
        <button type="button" (click)="openModal()" class="bg-substackOrange hover:bg-substackOrangeHover text-white text-xs font-semibold px-4 py-2.5 rounded-xl transition shadow flex items-center space-x-2">
          <i class="fa-solid fa-plus"></i>
          <span>Thêm ngôn ngữ mới</span>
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
              } @else if (languages().length === 0) {
                <tr><td colspan="5" class="p-8 text-center text-gray-500">Chưa có ngôn ngữ nào.</td></tr>
              } @else {
                @for (lang of paged(); track lang.id) {
                  <tr class="hover:bg-cardBg/40 transition">
                    <td class="p-3.5 font-mono text-sm font-bold text-white uppercase">{{ lang.code }}</td>
                    <td class="p-3.5 font-bold text-gray-200">{{ lang.name }}</td>
                    <td class="p-3.5">
                      @if (lang.is_default) {
                        <span class="px-2.5 py-1 bg-substackOrange/20 border border-substackOrange/40 text-substackOrange text-[10px] font-bold rounded-lg inline-flex items-center space-x-1">
                          <i class="fa-solid fa-star"></i>
                          <span>Mặc định</span>
                        </span>
                      } @else {
                        <button type="button" (click)="setDefault(lang)" class="text-xs text-gray-400 hover:text-white underline">
                          Đặt mặc định
                        </button>
                      }
                    </td>
                    <td class="p-3.5">
                      <label class="relative inline-flex items-center cursor-pointer">
                        <input
                          type="checkbox"
                          [checked]="lang.is_active"
                          [disabled]="lang.is_default"
                          (change)="toggleActive(lang, $any($event.target).checked)"
                          class="sr-only peer"
                        />
                        <div class="w-9 h-5 bg-borderDark rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-emerald-600" [class.opacity-60]="lang.is_default"></div>
                        <span class="ml-2 text-xs font-medium" [class.text-emerald-400]="lang.is_active" [class.text-gray-500]="!lang.is_active">
                          {{ lang.is_active ? 'Đang bật' : 'Tạm tắt' }}
                        </span>
                      </label>
                    </td>
                    <td class="p-3.5 text-right whitespace-nowrap">
                      <span class="px-2.5 py-1 bg-darkBg text-gray-400 border border-borderDark rounded-lg font-mono text-[11px]">
                        locales/{{ lang.code }}.json
                      </span>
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

    @if (modalOpen()) {
      <div class="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
        <div class="bg-sidebarBg border border-borderDark rounded-2xl w-full max-w-md p-6 relative shadow-2xl space-y-4">
          <div class="flex items-center justify-between border-b border-borderDark pb-3">
            <h3 class="font-bold text-white text-base flex items-center space-x-2">
              <i class="fa-solid fa-globe text-substackOrange"></i>
              <span>Thêm ngôn ngữ hỗ trợ</span>
            </h3>
            <button type="button" (click)="closeModal()" class="text-gray-400 hover:text-white"><i class="fa-solid fa-xmark"></i></button>
          </div>
          <form (ngSubmit)="submitNewLanguage()" class="space-y-3 text-xs">
            <div>
              <label class="block font-bold text-gray-300 mb-1" for="langCode">Mã code ngôn ngữ (ISO 639-1) *</label>
              <input id="langCode" name="langCode" type="text" maxlength="2" [(ngModel)]="newCode" (ngModelChange)="newCode = String($event || '').toLowerCase()" placeholder="ví dụ: fr, de, ko..." class="w-full bg-darkBg border border-borderDark rounded-xl p-2.5 text-white uppercase focus:outline-none focus:border-substackOrange" />
            </div>
            <div>
              <label class="block font-bold text-gray-300 mb-1" for="langName">Tên ngôn ngữ *</label>
              <input id="langName" name="langName" type="text" [(ngModel)]="newName" placeholder="ví dụ: Français (Pháp)..." class="w-full bg-darkBg border border-borderDark rounded-xl p-2.5 text-white focus:outline-none focus:border-substackOrange" />
            </div>
            <div class="flex justify-end space-x-2 pt-2 border-t border-borderDark">
              <button type="button" (click)="closeModal()" class="px-4 py-2 bg-cardBg text-gray-300 text-xs rounded-xl hover:bg-borderDark">Hủy</button>
              <button type="submit" class="px-5 py-2 bg-substackOrange hover:bg-substackOrangeHover text-white text-xs font-semibold rounded-xl shadow">Thêm vào hệ thống</button>
            </div>
          </form>
        </div>
      </div>
    }
  `,
})
export class AdminLanguagesComponent implements OnInit {
  private readonly session = inject(AuthSessionService);
  private readonly http = inject(HttpClient);
  private readonly toast = inject(ToastService);
  private readonly apiOrigin = inject(API_ORIGIN);
  private readonly platformId = inject(PLATFORM_ID);

  readonly String = String;
  readonly loading = signal(true);
  readonly languages = signal<LanguageItem[]>([]);
  readonly modalOpen = signal(false);
  readonly page = signal(1);
  readonly pageSize = 10;

  newCode = '';
  newName = '';

  readonly totalPages = computed(() => Math.max(1, Math.ceil(this.languages().length / this.pageSize)));
  readonly paged = computed(() => {
    const start = (this.page() - 1) * this.pageSize;
    return this.languages().slice(start, start + this.pageSize);
  });

  ngOnInit(): void {
    if (!isPlatformBrowser(this.platformId)) return;
    void this.loadLanguages();
  }

  async loadLanguages(): Promise<void> {
    this.loading.set(true);
    try {
      const res = await firstValueFrom(
        this.http.get<any>(`${this.apiOrigin}/api/languages`, { headers: this.session.buildHeaders(false) }),
      );
      const rows = Array.isArray(res) ? res : Array.isArray(res?.data) ? res.data : [];
      this.languages.set(
        rows.map((l: any) => ({
          id: l.id,
          code: String(l.code || '').toLowerCase(),
          name: l.name || '',
          is_default: Boolean(l.is_default),
          is_active: Boolean(l.is_active),
        })),
      );
    } catch {
      this.languages.set([]);
    } finally {
      this.loading.set(false);
    }
  }

  openModal(): void {
    this.newCode = '';
    this.newName = '';
    this.modalOpen.set(true);
  }

  closeModal(): void {
    this.modalOpen.set(false);
  }

  async setDefault(lang: LanguageItem): Promise<void> {
    try {
      await firstValueFrom(
        this.http.patch(
          `${this.apiOrigin}/api/languages/${encodeURIComponent(String(lang.id))}`,
          { is_default: true, is_active: true },
          { headers: this.session.buildHeaders(true) },
        ),
      );
      this.languages.update((list) =>
        list.map((x) => (x.id === lang.id ? { ...x, is_default: true, is_active: true } : { ...x, is_default: false })),
      );
      this.toast.show('Đã đặt ngôn ngữ mặc định.', 'success');
    } catch (err: any) {
      this.toast.show(err?.error?.message || 'Không thể đặt mặc định.', 'error');
    }
  }

  async toggleActive(lang: LanguageItem, active: boolean): Promise<void> {
    if (lang.is_default && !active) {
      this.toast.show('Không thể tắt ngôn ngữ mặc định.', 'error');
      return;
    }
    try {
      await firstValueFrom(
        this.http.patch(
          `${this.apiOrigin}/api/languages/${encodeURIComponent(String(lang.id))}`,
          { is_active: active },
          { headers: this.session.buildHeaders(true) },
        ),
      );
      this.languages.update((list) => list.map((x) => (x.id === lang.id ? { ...x, is_active: active } : x)));
      this.toast.show(active ? 'Đã bật ngôn ngữ.' : 'Đã tắt ngôn ngữ.', 'success');
    } catch (err: any) {
      this.toast.show(err?.error?.message || 'Lỗi cập nhật trạng thái.', 'error');
    }
  }

  async submitNewLanguage(): Promise<void> {
    const code = this.newCode.trim().toLowerCase();
    const name = this.newName.trim();
    if (!/^[a-z]{2}$/.test(code) || !name) {
      this.toast.show('Mã code phải gồm 2 chữ cái và tên không được để trống.', 'error');
      return;
    }
    if (this.languages().some((l) => l.code === code)) {
      this.toast.show('Mã ngôn ngữ đã tồn tại.', 'error');
      return;
    }
    try {
      const res = await firstValueFrom(
        this.http.post<any>(
          `${this.apiOrigin}/api/languages`,
          { code, name, is_active: true, is_default: false },
          { headers: this.session.buildHeaders(true) },
        ),
      );
      if (res?.success === false) throw new Error(res?.message || 'Không thể thêm ngôn ngữ.');
      this.closeModal();
      this.toast.show(`Đã thêm ngôn ngữ ${name}.`, 'success');
      await this.loadLanguages();
    } catch (err: any) {
      this.toast.show(err?.error?.message || err?.message || 'Lỗi thêm ngôn ngữ.', 'error');
    }
  }
}
