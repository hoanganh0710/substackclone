import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface LanguageRow {
  id: number | string;
  code: string;
  name_vi?: string;
  name_en?: string;
  is_active: boolean;
}

@Component({
  selector: 'app-languages-page',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <main class="flex-1 px-4 sm:px-8 py-6 max-w-4xl mx-auto w-full space-y-6 text-gray-200">
      <div>
        <h1 class="text-2xl font-extrabold text-white tracking-tight">Quản lý ngôn ngữ</h1>
        <p class="text-xs text-gray-400 mt-1">Cấu hình các ngôn ngữ hỗ trợ trên nền tảng (VI / EN).</p>
      </div>

      <div class="bg-sidebarBg border border-borderDark rounded-2xl overflow-x-auto">
        <table class="w-full text-left text-xs">
          <thead class="bg-cardBg border-b border-borderDark text-gray-400 uppercase text-[10px]">
            <tr>
              <th class="px-4 py-3">Mã</th>
              <th class="px-4 py-3">Tên tiếng Việt</th>
              <th class="px-4 py-3">Tên tiếng Anh</th>
              <th class="px-4 py-3 text-center">Trạng thái</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-borderDark">
            @for (lang of languages(); track lang.id) {
              <tr>
                <td class="px-4 py-3 font-mono font-bold text-substackOrange uppercase">{{ lang.code }}</td>
                <td class="px-4 py-3 text-white">{{ lang.name_vi || lang.code }}</td>
                <td class="px-4 py-3 text-gray-300">{{ lang.name_en || lang.code }}</td>
                <td class="px-4 py-3 text-center">
                  <button
                    type="button"
                    (click)="toggleLanguage(lang)"
                    class="px-2.5 py-1 rounded-full text-[10px] font-bold border"
                    [class]="lang.is_active
                      ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-400'
                      : 'bg-gray-800 border-borderDark text-gray-400'"
                  >
                    {{ lang.is_active ? 'Đang bật' : 'Đã tắt' }}
                  </button>
                </td>
              </tr>
            } @empty {
              <tr>
                <td colspan="4" class="px-4 py-8 text-center text-gray-400">Chưa có ngôn ngữ nào.</td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    </main>
  `,
})
export class LanguagesPage implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly apiBase = `${(environment.apiOrigin || 'http://localhost:3000').replace(/\/+$/, '')}/api`;

  readonly languages = signal<LanguageRow[]>([]);

  async ngOnInit(): Promise<void> {
    try {
      const res = await firstValueFrom(this.http.get<{ data?: LanguageRow[] } | LanguageRow[]>(`${this.apiBase}/languages`));
      const rows = Array.isArray(res) ? res : (Array.isArray(res?.data) ? res.data : []);
      this.languages.set(rows.map((r: LanguageRow) => ({ ...r, is_active: r.is_active !== false })));
    } catch {
      this.languages.set([
        { id: 1, code: 'vi', name_vi: 'Tiếng Việt', name_en: 'Vietnamese', is_active: true },
        { id: 2, code: 'en', name_vi: 'Tiếng Anh', name_en: 'English', is_active: true },
      ]);
    }
  }

  async toggleLanguage(lang: LanguageRow): Promise<void> {
    const nextState = !lang.is_active;
    this.languages.set(this.languages().map((x: LanguageRow) => (x.id === lang.id ? { ...x, is_active: nextState } : x)));
    try {
      await firstValueFrom(this.http.patch(`${this.apiBase}/languages/${encodeURIComponent(String(lang.id))}`, { is_active: nextState }));
    } catch {
      // fallback giữ trạng thái
    }
  }
}
