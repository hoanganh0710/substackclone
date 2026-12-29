import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Injectable, PLATFORM_ID, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';

export interface LanguageOption {
  id: number | string;
  code: string;
  name: string;
  is_active?: boolean;
  is_default?: boolean;
}

const DEFAULT_LANG = 'vi';
const STORAGE_KEY = 'preferred_lang';
const LEGACY_STORAGE_KEY = 'preferred_language';
const LANG_CODE_REGEX = /^[a-z]{2}(-[a-z]{2})?$/;

const DEFAULT_LANGUAGES: LanguageOption[] = [
  { id: 1, code: 'vi', name: 'Tiếng Việt', is_active: true, is_default: true },
  { id: 2, code: 'en', name: 'English', is_active: true, is_default: false },
];

@Injectable({ providedIn: 'root' })
export class I18nService {
  private readonly http = inject(HttpClient);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly document = inject(DOCUMENT);

  private readonly dictionaries = new Map<string, Record<string, string>>();
  private readonly supportedLanguages = signal<LanguageOption[]>(DEFAULT_LANGUAGES);
  private initPromise: Promise<void> | null = null;

  readonly currentLang = signal<string>(DEFAULT_LANG);
  readonly dictVersion = signal<number>(0);
  readonly isReady = signal<boolean>(false);

  constructor() {
    if (this.isBrowser()) {
      this.currentLang.set(this.resolveInitialLang());
      void this.init();
    }
  }

  private isBrowser(): boolean {
    return isPlatformBrowser(this.platformId);
  }

  private readStoredUserLang(): string {
    if (!this.isBrowser()) return '';
    try {
      const raw = localStorage.getItem('auth_user') || localStorage.getItem('current_user');
      if (!raw) return '';
      const user = JSON.parse(raw) as Record<string, unknown>;
      return String(user?.['preferred_language'] || user?.['preferred_lang'] || '').toLowerCase();
    } catch {
      return '';
    }
  }

  private writeStoredLang(code: string): void {
    if (!this.isBrowser()) return;
    localStorage.setItem(STORAGE_KEY, code);
    localStorage.setItem(LEGACY_STORAGE_KEY, code);

    for (const key of ['auth_user', 'current_user']) {
      try {
        const raw = localStorage.getItem(key);
        if (!raw) continue;
        const user = JSON.parse(raw) as Record<string, unknown>;
        if (user && typeof user === 'object') {
          user['preferred_language'] = code;
          localStorage.setItem(key, JSON.stringify(user));
        }
      } catch {
        // ignore
      }
    }
  }

  setSupportedLanguages(langs: LanguageOption[]): void {
    if (!Array.isArray(langs) || langs.length === 0) return;
    const active = langs.filter((l) => l.is_active !== false);
    if (active.length > 0) {
      this.supportedLanguages.set(active);
    }
  }

  getSupportedLanguages(): LanguageOption[] {
    return this.supportedLanguages();
  }

  private resolveInitialLang(): string {
    const supported = this.supportedLanguages();
    const codes = supported.map((l) => String(l.code).toLowerCase());

    const candidates = this.isBrowser()
      ? [
          (localStorage.getItem(STORAGE_KEY) || '').toLowerCase(),
          (localStorage.getItem(LEGACY_STORAGE_KEY) || '').toLowerCase(),
          this.readStoredUserLang(),
        ]
      : [];

    for (const code of candidates) {
      if (code && codes.includes(code)) return code;
    }

    const def = supported.find((l) => l.is_default)?.code;
    if (def && codes.includes(String(def).toLowerCase())) {
      return String(def).toLowerCase();
    }
    return codes.includes(DEFAULT_LANG) ? DEFAULT_LANG : codes[0] || DEFAULT_LANG;
  }

  private getLocalesBaseUrl(): string {
    if (!this.isBrowser()) return 'locales/';
    const baseEl = this.document.querySelector('base');
    const href = baseEl?.getAttribute('href') || '/';
    const normalized = href.endsWith('/') ? href : `${href}/`;
    return `${normalized}locales/`;
  }

  async loadLanguage(langCode: string): Promise<Record<string, string> | null> {
    if (!langCode) return null;
    const code = String(langCode).toLowerCase();
    if (!LANG_CODE_REGEX.test(code)) return null;

    const cached = this.dictionaries.get(code);
    if (cached) return cached;

    const url = `${this.getLocalesBaseUrl()}${code}.json`;
    try {
      const dict = await firstValueFrom(this.http.get<Record<string, string>>(url));
      if (dict && typeof dict === 'object') {
        this.dictionaries.set(code, dict);
        this.dictVersion.update((v) => v + 1);
        return dict;
      }
      return null;
    } catch {
      return null;
    }
  }

  t(key: string, params?: Record<string, string | number>, fallback = ''): string {
    if (!key) return '';
    // Đọc signals để reactive khi dùng trong computed/effect/pipe
    const active = this.currentLang();
    this.dictVersion();

    const activeDict = this.dictionaries.get(active);
    const defaultDict = this.dictionaries.get(DEFAULT_LANG);

    let template: string | undefined;
    if (activeDict && Object.prototype.hasOwnProperty.call(activeDict, key)) {
      template = activeDict[key];
    } else if (defaultDict && Object.prototype.hasOwnProperty.call(defaultDict, key)) {
      template = defaultDict[key];
    }

    let result = template !== undefined ? String(template) : fallback || key;

    if (params && typeof params === 'object') {
      for (const [k, v] of Object.entries(params)) {
        result = result.replace(new RegExp(`\\{${k}\\}`, 'g'), String(v));
      }
    }
    return result;
  }

  async setLang(newLang: string): Promise<boolean> {
    if (!newLang) return false;
    const normalized = String(newLang).toLowerCase();
    const codes = this.supportedLanguages().map((l) => String(l.code).toLowerCase());
    if (!codes.includes(normalized)) return false;

    const dict = await this.loadLanguage(normalized);
    if (!dict) return false;
    if (!this.dictionaries.has(DEFAULT_LANG)) {
      await this.loadLanguage(DEFAULT_LANG);
    }

    this.currentLang.set(normalized);
    this.isReady.set(true);
    this.writeStoredLang(normalized);
    if (this.isBrowser()) {
      this.document.documentElement.setAttribute('lang', normalized);
      window.dispatchEvent(new CustomEvent('languageChanged', { detail: { lang: normalized } }));
    }
    return true;
  }

  init(): Promise<void> {
    if (this.initPromise) return this.initPromise;
    this.initPromise = (async () => {
      const lang = this.resolveInitialLang();
      await Promise.all([
        this.loadLanguage(DEFAULT_LANG),
        lang !== DEFAULT_LANG ? this.loadLanguage(lang) : Promise.resolve(null),
      ]);
      this.currentLang.set(lang);
      if (this.isBrowser()) {
        this.document.documentElement.setAttribute('lang', lang);
      }
      this.isReady.set(this.dictionaries.has(lang));
    })();
    return this.initPromise;
  }
}
