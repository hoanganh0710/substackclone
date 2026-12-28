// src/app/core/notifications.service.ts
import { isPlatformBrowser } from '@angular/common';
import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Injectable, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';
import { AuthService } from './auth.service';
import { I18nService } from './i18n.service';

export interface NotificationItem {
  id: number | string;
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

@Injectable({ providedIn: 'root' })
export class NotificationsService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly i18n = inject(I18nService);
  private readonly platformId = inject(PLATFORM_ID);

  private readonly baseUrl = `${environment.apiOrigin.replace(/\/+$/, '')}/api/notifications`;

  private inFlightFetch: Promise<NotificationItem[]> | null = null;
  private inFlightKey = '';
  private lastFetchedKey = '';
  private lastFetchedAt = 0;

  readonly items = signal<NotificationItem[]>([]);
  readonly loading = signal<boolean>(false);
  readonly error = signal<string>('');
  readonly activeTab = signal<'all' | 'unread'>('all');

  readonly unreadCount = computed(
    () => this.items().filter((item) => this.isItemUnread(item)).length,
  );

  readonly filteredItems = computed(() => {
    const list = this.items();
    return this.activeTab() === 'unread'
      ? list.filter((item) => this.isItemUnread(item))
      : list;
  });

  private get isBrowser(): boolean {
    return isPlatformBrowser(this.platformId);
  }

  private getSeenSet(): Set<string> {
    if (!this.isBrowser) return new Set<string>();
    try {
      const raw = JSON.parse(localStorage.getItem(SEEN_KEY) || '[]');
      return new Set(Array.isArray(raw) ? raw.map(String) : []);
    } catch {
      return new Set<string>();
    }
  }

  private saveSeenSet(set: Set<string>): void {
    if (!this.isBrowser) return;
    try {
      localStorage.setItem(SEEN_KEY, JSON.stringify(Array.from(set).slice(-200)));
    } catch {
      // Bỏ qua lỗi quota storage
    }
  }

  isItemUnread(item: NotificationItem): boolean {
    if (item?.is_read === true) return false;
    return !this.getSeenSet().has(String(item?.id ?? ''));
  }

  invalidateCache(): void {
    this.lastFetchedKey = '';
    this.lastFetchedAt = 0;
  }

  async refreshBadge(force = false): Promise<NotificationItem[]> {
    const user = this.auth.getUser();
    const token = this.auth.getToken();
    if (!user?.id || !token) {
      this.items.set([]);
      this.invalidateCache();
      return [];
    }

    const lang = this.i18n.getCurrentLang().toLowerCase().slice(0, 2);
    const key = `${user.id}:${lang}`;
    const now = Date.now();

    if (!force && this.inFlightFetch && this.inFlightKey === key) {
      return this.inFlightFetch;
    }
    if (!force && this.lastFetchedKey === key && now - this.lastFetchedAt < DEDUPE_TTL_MS) {
      return this.items();
    }

    this.inFlightKey = key;
    this.inFlightFetch = (async (): Promise<NotificationItem[]> => {
      this.loading.set(true);
      this.error.set('');
      try {
        const params = new HttpParams().set('lang', lang);
        const res = await firstValueFrom(
          this.http.get<{ data?: NotificationItem[] }>(this.baseUrl, { params }),
        );
        const rows = Array.isArray(res?.data) ? res.data : [];
        this.items.set(rows);
        this.lastFetchedKey = key;
        this.lastFetchedAt = Date.now();
        return rows;
      } catch (err) {
        if (err instanceof HttpErrorResponse && err.status === 401) {
          this.items.set([]);
          return [];
        }
        this.error.set('Không tải được thông báo.');
        return this.items();
      } finally {
        this.loading.set(false);
        this.inFlightFetch = null;
        this.inFlightKey = '';
      }
    })();

    return this.inFlightFetch;
  }

  markOneRead(id: number | string): void {
    const seen = this.getSeenSet();
    seen.add(String(id));
    this.saveSeenSet(seen);
    this.items.update((list) =>
      list.map((it) => (String(it.id) === String(id) ? { ...it, is_read: true } : it)),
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

    try {
      await firstValueFrom(this.http.patch(`${this.baseUrl}/read-all`, {}));
    } catch {
      // Bỏ qua lỗi mạng
    }
  }
}
