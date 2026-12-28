import { isPlatformBrowser } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Injectable, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';
import { AuthService } from './auth.service';

export interface SupportedLanguage {
  id: number;
  code: string;
  name: string;
  is_active: boolean;
  is_default?: boolean;
}

const DEFAULT_LANG = 'vi';
const STORAGE_KEY = 'preferred_lang';
const LEGACY_STORAGE_KEY = 'preferred_language';
const LANG_CODE_RE = /^[a-z]{2}(-[a-z]{2})?$/;

const FALLBACK_LANGUAGES: SupportedLanguage[] = [
  { id: 1, code: 'vi', name: 'Tiếng Việt', is_active: true, is_default: true },
  { id: 2, code: 'en', name: 'English', is_active: true, is_default: false },
];

@Injectable({ providedIn: 'root' })
export class I18nService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly apiOrigin = environment.apiOrigin.replace(/\/+$/, '');

  private readonly dictionaries = new Map<string, Record<string, string>>();
  private initPromise: Promise<void> | null = null;

  readonly supportedLanguages = signal<SupportedLanguage[]>(FALLBACK_LANGUAGES);
  readonly currentLang = signal<string>(this.resolveInitialLang());
  readonly ready = signal<boolean>(false);
  readonly dictionaryVersion = signal<number>(0);

  readonly isReady = computed(() => this.ready() && this.dictionaries.has(this.currentLang()));

  private get isBrowser(): boolean {
    return isPlatformBrowser(this.platformId);
  }

  private readStoredUserLang(): string {
    if (!this.isBrowser) return '';
    try {
      const raw =
        localStorage.getItem('current_user') ||
        localStorage.getItem('auth_user') ||
        '';
      if (!raw) return '';
      const user = JSON.parse(raw) as {
        preferred_language?: string;
        preferred_lang?: string;
      };
      return String(user?.preferred_language || user?.preferred_lang || '').toLowerCase();
    } catch {
      return '';
    }
  }

  private writeStoredLang(code: string): void {
    if (!this.isBrowser) return;
    localStorage.setItem(STORAGE_KEY, code);
    localStorage.setItem(LEGACY_STORAGE_KEY, code);
    for (const key of ['current_user', 'auth_user']) {
      try {
        const raw = localStorage.getItem(key);
        if (!raw) continue;
        const parsed = JSON.parse(raw) as Record<string, unknown>;
        if (parsed && typeof parsed === 'object') {
          parsed['preferred_language'] = code;
          parsed['preferred_lang'] = code;
          localStorage.setItem(key, JSON.stringify(parsed));
        }
      } catch {
        // Bỏ qua lỗi parse
      }
    }
  }

  private resolveInitialLang(): string {
    const supportedCodes = FALLBACK_LANGUAGES.map((l) => l.code.toLowerCase());
    if (!this.isBrowser) return DEFAULT_LANG;

    const candidates = [
      (localStorage.getItem(STORAGE_KEY) || '').toLowerCase(),
      (localStorage.getItem(LEGACY_STORAGE_KEY) || '').toLowerCase(),
      this.readStoredUserLang(),
    ];

    for (const code of candidates) {
      if (code && supportedCodes.includes(code)) return code;
    }
    return DEFAULT_LANG;
  }

  getCurrentLang(): string {
    return this.currentLang();
  }

  getSupportedLanguages(): SupportedLanguage[] {
    return this.supportedLanguages().filter((l) => l.is_active);
  }

  async loadLanguage(langCode: string): Promise<Record<string, string> | null> {
    if (!langCode) return null;
    const code = String(langCode).toLowerCase();
    if (!LANG_CODE_RE.test(code)) return null;

    const cached = this.dictionaries.get(code);
    if (cached) return cached;

    try {
      const dict = await firstValueFrom(
        this.http.get<Record<string, string>>(`/locales/${encodeURIComponent(code)}.json`),
      );
      if (dict && typeof dict === 'object') {
        this.dictionaries.set(code, dict);
        this.dictionaryVersion.update((v) => v + 1);
        return dict;
      }
      return null;
    } catch {
      return null;
    }
  }

  t(key: string, params?: Record<string, string | number>, fallback = ''): string {
    if (!key) return '';
    const active = this.currentLang();
    const activeDict = this.dictionaries.get(active);
    const defaultDict = this.dictionaries.get(DEFAULT_LANG);

    let template: string | undefined;
    if (activeDict && Object.prototype.hasOwnProperty.call(activeDict, key)) {
      template = activeDict[key];
    } else if (defaultDict && Object.prototype.hasOwnProperty.call(defaultDict, key)) {
      template = defaultDict[key];
    }

    let result = template !== undefined ? String(template) : (fallback || key);

    if (params && typeof params === 'object') {
      for (const [paramKey, val] of Object.entries(params)) {
        result = result.replace(new RegExp(`\\{${paramKey}\\}`, 'g'), String(val));
      }
    }
    return result;
  }

  async setLang(newLang: string, syncBackend = true): Promise<boolean> {
    if (!newLang) return false;
    const normalized = String(newLang).toLowerCase();
    const supportedCodes = this.getSupportedLanguages().map((l) => l.code.toLowerCase());
    if (!supportedCodes.includes(normalized)) return false;

    const dictionary = await this.loadLanguage(normalized);
    if (!dictionary) return false;

    if (!this.dictionaries.has(DEFAULT_LANG)) {
      await this.loadLanguage(DEFAULT_LANG);
    }

    this.currentLang.set(normalized);
    this.writeStoredLang(normalized);

    if (this.isBrowser) {
      document.documentElement.setAttribute('lang', normalized);
      window.dispatchEvent(new CustomEvent('languageChanged', { detail: { lang: normalized } }));
    }

    if (syncBackend) {
      await this.persistUserPreferredLanguage(normalized);
    }
    return true;
  }

  async init(): Promise<void> {
    if (this.initPromise) return this.initPromise;

    this.initPromise = (async () => {
      const lang = this.resolveInitialLang();
      await Promise.all([
        this.loadLanguage(DEFAULT_LANG),
        lang !== DEFAULT_LANG ? this.loadLanguage(lang) : Promise.resolve(null),
      ]);
      this.currentLang.set(lang);
      if (this.isBrowser) {
        document.documentElement.setAttribute('lang', lang);
      }
      this.ready.set(true);
    })();

    return this.initPromise;
  }

  async persistUserPreferredLanguage(code: string): Promise<void> {
    const user = this.auth.getUser();
    const token = this.auth.getToken();
    if (!user?.id || !token) return;

    try {
      await firstValueFrom(
        this.http.patch(
          `${this.apiOrigin}/api/users/${encodeURIComponent(String(user.id))}/language`,
          { preferred_language: code },
        ),
      );
    } catch {
      // Bỏ qua lỗi mạng khi đồng bộ ngôn ngữ
    }
  }
}
