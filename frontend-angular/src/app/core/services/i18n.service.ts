import { Injectable, inject, signal } from '@angular/core';
import { HttpBackend, HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';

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
  private readonly apiBase = `${environment.apiOrigin.replace(/\/+$/, '')}/api`;
  private readonly defaultLangFallback = 'vi';
  private readonly storageKey = 'preferred_lang';
  private readonly legacyKey = 'preferred_language';

  readonly supportedLanguages = signal<LanguageOption[]>([
    { id: 1, code: 'vi', name: 'Tiếng Việt', is_active: true, is_default: true },
  ]);

  private readonly dictionaries = signal<Record<string, Record<string, string>>>({});
  readonly currentLang = signal<string>(this.resolveInitialLang());

  private initPromise: Promise<void> | null = null;

  private resolveInitialLang(): string {
    let userLang = '';
    try {
      const user = JSON.parse(
        localStorage.getItem('current_user') || localStorage.getItem('auth_user') || 'null'
      );
      userLang = String(user?.preferred_language || user?.preferred_lang || '').toLowerCase();
    } catch {}

    const candidates = [
      (localStorage.getItem(this.storageKey) || '').toLowerCase(),
      (localStorage.getItem(this.legacyKey) || '').toLowerCase(),
      userLang,
    ];

    for (const code of candidates) {
      if (code && /^[a-z]{2,10}(-[a-z0-9]{2,8})?$/.test(code)) return code;
    }
    return this.defaultLangFallback;
  }

  private getDefaultActiveCode(list: LanguageOption[]): string {
    const def = list.find((l) => l.is_default && l.is_active);
    if (def) return def.code.toLowerCase();
    const firstActive = list.find((l) => l.is_active);
    if (firstActive) return firstActive.code.toLowerCase();
    return this.defaultLangFallback;
  }

  async init(): Promise<void> {
    if (this.initPromise) return this.initPromise;
    this.initPromise = (async () => {
      await this.refreshLanguages();
      const lang = this.currentLang();
      await Promise.all([
        this.loadLanguage(this.defaultLangFallback),
        lang !== this.defaultLangFallback ? this.loadLanguage(lang) : Promise.resolve(),
      ]);
      document.documentElement.setAttribute('lang', lang);
    })();
    return this.initPromise;
  }

  async refreshLanguages(): Promise<LanguageOption[]> {
    try {
      const res = await firstValueFrom(
        this.rawHttp.get<any>(`${this.apiBase}/languages?_t=${Date.now()}`)
      );
      const rows: any[] = Array.isArray(res) ? res : Array.isArray(res?.data) ? res.data : [];
      if (rows.length > 0) {
        const normalized: LanguageOption[] = rows.map((r) => ({
          id: Number(r.id),
          code: String(r.code || '').toLowerCase(),
          name: String(r.name || r.name_vi || r.name_en || r.code || ''),
          is_active: r.is_active === true || Number(r.is_active) === 1,
          is_default: r.is_default === true || Number(r.is_default) === 1,
        }));
        this.supportedLanguages.set(normalized);

        // Nếu ngôn ngữ đang chọn bị tắt/xóa -> tự chuyển về ngôn ngữ mặc định đang bật
        const cur = this.currentLang().toLowerCase();
        const stillActive = normalized.some((l) => l.code === cur && l.is_active);
        if (!stillActive) {
          const fallback = this.getDefaultActiveCode(normalized);
          await this.loadLanguage(fallback);
          this.currentLang.set(fallback);
          localStorage.setItem(this.storageKey, fallback);
          localStorage.setItem(this.legacyKey, fallback);
          document.documentElement.setAttribute('lang', fallback);
        }
        return normalized;
      }
    } catch {
      // Giữ nguyên danh sách hiện có nếu lỗi mạng
    }
    return this.supportedLanguages();
  }

  private async loadLanguage(code: string): Promise<Record<string, string> | null> {
    const normalized = String(code).toLowerCase();
    if (!/^[a-z]{2}(-[a-z]{2})?$/.test(normalized)) return null;
    if (this.dictionaries()[normalized]) return this.dictionaries()[normalized];

    try {
      const dict = await firstValueFrom(
        this.rawHttp.get<Record<string, string>>(`i18n/${normalized}.json`)
      );
      this.dictionaries.update((all) => ({ ...all, [normalized]: dict }));
      return dict;
    } catch {
      return null;
    }
  }

  async setLang(code: string): Promise<boolean> {
    const normalized = String(code).toLowerCase();
    const activeCodes = this.supportedLanguages()
      .filter((l) => l.is_active)
      .map((l) => l.code.toLowerCase());
    if (!activeCodes.includes(normalized)) return false;

    const dict = await this.loadLanguage(normalized);
    if (!dict) return false;
    if (!this.dictionaries()[this.defaultLangFallback]) {
      await this.loadLanguage(this.defaultLangFallback);
    }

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
    let template: string | undefined =
      dicts[lang]?.[key] ?? dicts[this.defaultLangFallback]?.[key];

    if (template === undefined) template = fallback || key;

    if (params) {
      for (const p of Object.keys(params)) {
        template = String(template).replace(new RegExp(`\\{${p}\\}`, 'g'), String(params[p]));
      }
    }
    return String(template);
  }
}