
import { Injectable, inject, signal } from '@angular/core';
import { HttpBackend, HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';

export interface LanguageOption {
  id: number;
  code: string;
  name: string;
  is_active: boolean;
  is_default?: boolean;
}

@Injectable({ providedIn: 'root' })
export class I18nService {
  private readonly rawHttp = new HttpClient(inject(HttpBackend));
  private readonly defaultLang = 'vi';
  private readonly storageKey = 'preferred_lang';
  private readonly legacyKey = 'preferred_language';

  readonly supportedLanguages = signal<LanguageOption[]>([
    { id: 1, code: 'vi', name: 'Tiếng Việt', is_active: true, is_default: true },
    { id: 2, code: 'en', name: 'English', is_active: true, is_default: false },
  ]);

  private readonly dictionaries = signal<Record<string, Record<string, string>>>({});
  readonly currentLang = signal<string>(this.resolveInitialLang());

  private initPromise: Promise<void> | null = null;

  private resolveInitialLang(): string {
    const supported = this.supportedLanguages().map((l) => l.code.toLowerCase());
    let userLang = '';
    try {
      const user = JSON.parse(localStorage.getItem('current_user') || localStorage.getItem('auth_user') || 'null');
      userLang = String(user?.preferred_language || user?.preferred_lang || '').toLowerCase();
    } catch {}

    const candidates = [
      (localStorage.getItem(this.storageKey) || '').toLowerCase(),
      (localStorage.getItem(this.legacyKey) || '').toLowerCase(),
      userLang,
    ];

    for (const code of candidates) {
      if (code && supported.includes(code)) return code;
    }
    return this.defaultLang;
  }

  async init(): Promise<void> {
    if (this.initPromise) return this.initPromise;
    this.initPromise = (async () => {
      const lang = this.currentLang();
      await Promise.all([
        this.loadLanguage(this.defaultLang),
        lang !== this.defaultLang ? this.loadLanguage(lang) : Promise.resolve(),
      ]);
      document.documentElement.setAttribute('lang', lang);
    })();
    return this.initPromise;
  }

  private async loadLanguage(code: string): Promise<Record<string, string> | null> {
    const normalized = String(code).toLowerCase();
    if (!/^[a-z]{2}(-[a-z]{2})?$/.test(normalized)) return null;
    if (this.dictionaries()[normalized]) return this.dictionaries()[normalized];

    try {
      const dict = await firstValueFrom(
        this.rawHttp.get<Record<string, string>>(`/i18n/${normalized}.json`)
      );
      this.dictionaries.update((all) => ({ ...all, [normalized]: dict }));
      return dict;
    } catch {
      return null;
    }
  }

  async setLang(code: string): Promise<boolean> {
    const normalized = String(code).toLowerCase();
    const supported = this.supportedLanguages().map((l) => l.code.toLowerCase());
    if (!supported.includes(normalized)) return false;

    const dict = await this.loadLanguage(normalized);
    if (!dict) return false;
    if (!this.dictionaries()[this.defaultLang]) await this.loadLanguage(this.defaultLang);

    this.currentLang.set(normalized);
    localStorage.setItem(this.storageKey, normalized);
    localStorage.setItem(this.legacyKey, normalized);
    document.documentElement.setAttribute('lang', normalized);
    return true;
  }

  t(key: string, params?: Record<string, string | number>, fallback = ''): string {
    if (!key) return '';
    const dicts = this.dictionaries();
    const lang = this.currentLang();
    let template: string | undefined = dicts[lang]?.[key] ?? dicts[this.defaultLang]?.[key];

    if (template === undefined) template = fallback || key;

    if (params) {
      for (const p of Object.keys(params)) {
        template = String(template).replace(new RegExp(`\\{${p}\\}`, 'g'), String(params[p]));
      }
    }
    return String(template);
  }
}