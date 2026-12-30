import { Component, ElementRef, HostListener, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthService } from '../../core/services/auth.service';
import { I18nService, LanguageOption } from '../../core/services/i18n.service';
import { NotificationsService } from '../../core/services/notifications.service';
import { ToastService } from '../../core/services/toast.service';

@Component({
  selector: 'app-lang-switcher',
  template: `
    <div class="relative inline-block text-left">
      <button
        type="button"
        (click)="toggle()"
        (keydown.arrowDown)="$event.preventDefault(); openAndSync()"
        aria-haspopup="listbox"
        [attr.aria-expanded]="isOpen()"
        class="bg-borderDark hover:bg-gray-700 text-xs text-white font-medium px-3 py-1.5 rounded-lg transition flex items-center space-x-2 border border-borderDark focus:outline-none focus:ring-1 focus:ring-substackOrange"
        [title]="i18n.t('header.language_title', undefined, 'Chọn ngôn ngữ hiển thị')"
      >
        <i class="fa-solid fa-globe text-substackOrange"></i>
        <span class="uppercase font-bold text-gray-200">{{ activeLang().code }}</span>
        <span class="text-gray-300 hidden sm:inline text-[11px] font-normal">({{ activeLang().name }})</span>
        <i class="fa-solid fa-chevron-down text-[10px] text-gray-400 ml-0.5"></i>
      </button>

      @if (isOpen()) {
        <div
          role="listbox"
          class="absolute left-0 mt-1.5 w-52 bg-sidebarBg border border-borderDark rounded-xl shadow-2xl py-1.5 text-xs text-gray-200 z-50"
        >
          <div class="px-3 py-1.5 text-[10px] uppercase font-bold text-gray-500 border-b border-borderDark">
            {{ i18n.t('header.select_language', undefined, 'Chọn ngôn ngữ') }}
          </div>
          <div class="py-1">
            @for (lang of activeLanguages(); track lang.code) {
              @let selected = lang.code.toLowerCase() === i18n.currentLang().toLowerCase();
              <button
                type="button"
                role="option"
                [attr.aria-selected]="selected"
                (click)="selectLanguage(lang.code)"
                class="w-full text-left px-3 py-2 hover:bg-borderDark flex items-center justify-between transition"
                [class]="selected ? 'text-substackOrange font-bold bg-borderDark/60' : 'text-gray-300'"
              >
                <div class="flex items-center space-x-2.5">
                  <span
                    class="w-6 text-center font-bold text-[10px] uppercase px-1 py-0.5 rounded bg-darkBg border"
                    [class]="selected ? 'border-substackOrange/50 text-substackOrange' : 'border-borderDark text-gray-400'"
                  >
                    {{ lang.code }}
                  </span>
                  <span class="text-xs">{{ lang.name }} ({{ lang.code.toUpperCase() }})</span>
                </div>
                @if (selected) {
                  <i class="fa-solid fa-check text-substackOrange text-xs"></i>
                }
              </button>
            }
          </div>
        </div>
      }
    </div>
  `,
})
export class LangSwitcherComponent {
  readonly i18n = inject(I18nService);
  private readonly auth = inject(AuthService);
  private readonly notif = inject(NotificationsService);
  private readonly toast = inject(ToastService);
  private readonly http = inject(HttpClient);
  private readonly elRef = inject(ElementRef<HTMLElement>);

  private readonly apiBase = `${environment.apiOrigin.replace(/\/+$/, '')}/api`;

  isOpen = signal(false);

  activeLanguages = computed<LanguageOption[]>(() =>
    this.i18n.supportedLanguages().filter((l: LanguageOption) => l.is_active)
  );

  activeLang = computed<LanguageOption>(() => {
    const code = this.i18n.currentLang().toLowerCase();
    const list = this.activeLanguages();
    return list.find((l: LanguageOption) => l.code.toLowerCase() === code) ?? list[0] ?? {
      id: 1,
      code: 'vi',
      name: 'Tiếng Việt',
      is_active: true,
    };
  });

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (this.isOpen() && !this.elRef.nativeElement.contains(event.target as Node)) {
      this.isOpen.set(false);
    }
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.isOpen.set(false);
  }

  openAndSync(): void {
    this.isOpen.set(true);
    void this.i18n.refreshLanguages();
  }

  toggle(): void {
    const next = !this.isOpen();
    this.isOpen.set(next);
    if (next) {
      void this.i18n.refreshLanguages();
    }
  }

  async selectLanguage(code: string): Promise<void> {
    const normalized = code.toLowerCase();
    const prev = this.i18n.currentLang().toLowerCase();
    this.isOpen.set(false);

    if (normalized === prev) return;

    const changed = await this.i18n.setLang(normalized);
    if (!changed) {
      this.toast.show(`Không tải được tệp ngôn ngữ /i18n/${normalized}.json.`, 'error');
      return;
    }

    const user = this.auth.currentUser();
    if (user?.id != null && this.auth.isLoggedIn()) {
      this.auth.setSession({ user: { ...user, preferred_language: normalized } });
      try {
        await firstValueFrom(
          this.http.put(`${this.apiBase}/users/${encodeURIComponent(String(user.id))}`, {
            preferred_language: normalized,
          })
        );
      } catch {
        // Bỏ qua lỗi mạng khi đồng bộ preference lên server
      }
      await this.notif.fetch(normalized);
    }

    this.toast.show(
      normalized === 'en' ? 'Switched language to English.' : 'Đã chuyển ngôn ngữ sang Tiếng Việt.',
      'success'
    );
  }
}