import { isPlatformBrowser } from '@angular/common';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Injectable, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { API_ORIGIN } from './api-origin.token';
import { AuthSessionService } from './auth-session.service';
import { I18nService } from './i18n.service';

export interface NotificationItem {
  id: string | number;
  type?: string;
  message?: string;
  target_url?: string;
  created_at?: string;
  is_read?: boolean;
  actor_name?: string;
  actor_handle?: string;
  actor_avatar_url?: string | null;
  avatar_url?: string | null;
}

const SEEN_KEY = 'seen_notification_ids';
const DEDUPE_TTL_MS = 800;
const NOT_FOUND_COOLDOWN_MS = 15000;

@Injectable({ providedIn: 'root' })
export class NotificationsService {
  private readonly http = inject(HttpClient);
  private readonly session = inject(AuthSessionService);
  private readonly i18n = inject(I18nService);
  private readonly apiOrigin = inject(API_ORIGIN);
  private readonly platformId = inject(PLATFORM_ID);

  private readonly baseUrl = `${this.apiOrigin}/api/notifications`;

  readonly items = signal<NotificationItem[]>([]);
  readonly loading = signal<boolean>(false);
  readonly error = signal<string>('');
  readonly activeTab = signal<'all' | 'unread'>('all');

  readonly unreadCount = computed(() =>
    this.items().filter((item) => this.isItemUnread(item)).length,
  );

  readonly filteredItems = computed(() => {
    const tab = this.activeTab();
    const list = this.items();
    return tab === 'unread' ? list.filter((it) => this.isItemUnread(it)) : list;
  });

  private inFlightFetch: Promise<NotificationItem[]> | null = null;
  private inFlightKey = '';
  private lastFetchedKey = '';
  private lastFetchedAt = 0;
  private lastNotFoundAt = 0;

  private isBrowser(): boolean {
    return isPlatformBrowser(this.platformId);
  }

  private getSeenSet(): Set<string> {
    if (!this.isBrowser()) return new Set<string>();
    try {
      const raw = JSON.parse(localStorage.getItem(SEEN_KEY) || '[]');
      return new Set<string>(Array.isArray(raw) ? raw.map(String) : []);
    } catch {
      return new Set<string>();
    }
  }

  private saveSeenSet(set: Set<string>): void {
    if (!this.isBrowser()) return;
    try {
      localStorage.setItem(SEEN_KEY, JSON.stringify(Array.from(set).slice(-200)));
    } catch {
      // ignore
    }
  }

  private normalizeTargetUrl(rawUrl?: string): string {
    const val = String(rawUrl || '').trim();
    if (!val) return '/';
    if (val.startsWith('/')) return val;
    if (val.startsWith('index.html')) return '/';
    if (val.startsWith('my-posts.html')) return '/my-posts';
    if (val.startsWith('profile.html')) {
      const query = val.split('?')[1];
      return query ? `/profile?${query}` : '/profile';
    }
    if (val.startsWith('post-detail.html')) {
      const query = val.split('?')[1];
      return query ? `/post-detail?${query}` : '/';
    }
    return `/${val.replace(/^\/+/, '')}`;
  }

  isItemUnread(item: NotificationItem): boolean {
    if (item?.is_read === true) return false;
    return !this.getSeenSet().has(String(item?.id ?? ''));
  }

  private buildHeaders(): HttpHeaders {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    const token = this.session.getToken();
    if (token) headers['Authorization'] = `Bearer ${token}`;
    return new HttpHeaders(headers);
  }

  invalidateCache(): void {
    this.lastFetchedKey = '';
    this.lastFetchedAt = 0;
    this.lastNotFoundAt = 0;
  }

  async fetchNotifications(options: { force?: boolean } = {}): Promise<NotificationItem[]> {
    const { force = false } = options;
    if (!this.isBrowser()) return [];

    const user = this.session.getUser();
    const token = this.session.getToken();
    if (!user?.id || !token) {
      this.items.set([]);
      this.error.set('');
      this.invalidateCache();
      return [];
    }

    const lang = (this.i18n.currentLang() || 'vi').toLowerCase().slice(0, 2);
    const key = `${user.id}:${lang}`;
    const now = Date.now();

    if (!force && this.inFlightFetch && this.inFlightKey === key) {
      return this.inFlightFetch;
    }
    if (!force && this.lastFetchedKey === key && now - this.lastFetchedAt < DEDUPE_TTL_MS) {
      return this.items();
    }
    if (!force && this.lastNotFoundAt > 0 && now - this.lastNotFoundAt < NOT_FOUND_COOLDOWN_MS) {
      this.error.set('');
      return this.items();
    }

    this.loading.set(true);
    this.error.set('');
    this.inFlightKey = key;

    const promise = (async (): Promise<NotificationItem[]> => {
      try {
        const res = await this.session.authFetch(
          `${this.baseUrl}?lang=${encodeURIComponent(lang)}`,
          {
            cache: 'no-store',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
          },
        );

        if (res.status === 401) {
          this.items.set([]);
          return [];
        }
        if (res.status === 404) {
          this.lastNotFoundAt = Date.now();
          this.error.set('');
          if (this.items().length === 0) {
            this.items.set([
              {
                id: `local-welcome-${user.id}`,
                type: 'system',
                actor_name: lang === 'en' ? 'System' : 'Hệ thống',
                message:
                  lang === 'en'
                    ? 'Notifications service is syncing. Please check back shortly.'
                    : 'Dịch vụ thông báo đang đồng bộ, vui lòng thử lại sau.',
                target_url: '/',
                created_at: new Date().toISOString(),
                is_read: false,
              },
            ]);
          }
          return this.items();
        }
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }

        this.lastNotFoundAt = 0;
        const payload = (await res.json().catch(() => ({}))) as { data?: NotificationItem[] };
        const list = (Array.isArray(payload?.data) ? payload.data : []).map((item) => ({
          ...item,
          target_url: this.normalizeTargetUrl(item.target_url),
        }));
        this.items.set(list);
        this.lastFetchedKey = key;
        this.lastFetchedAt = Date.now();
        return list;
      } catch {
        this.error.set(
          this.i18n.t('notif.load_error', undefined, 'Không tải được thông báo.'),
        );
        return this.items();
      } finally {
        this.loading.set(false);
        this.inFlightFetch = null;
        this.inFlightKey = '';
      }
    })();

    this.inFlightFetch = promise;
    return promise;
  }

  markOneRead(id: string | number): void {
    const key = String(id);
    const seen = this.getSeenSet();
    seen.add(key);
    this.saveSeenSet(seen);

    this.items.update((list) =>
      list.map((it) => (String(it.id) === key ? { ...it, is_read: true } : it)),
    );
  }

  async markAllRead(): Promise<void> {
    const seen = this.getSeenSet();
    for (const it of this.items()) {
      seen.add(String(it.id));
    }
    this.saveSeenSet(seen);
    this.items.update((list) => list.map((it) => ({ ...it, is_read: true })));
    this.lastFetchedAt = Date.now();

    if (!this.isBrowser()) return;
    try {
      await firstValueFrom(
        this.http.patch(`${this.baseUrl}/read-all`, {}, { headers: this.buildHeaders() }),
      );
    } catch {
      // ignore
    }
  }
}
