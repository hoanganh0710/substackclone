import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { NotificationItem } from '../models/auth.model';
import { AuthService } from './auth.service';

@Injectable({ providedIn: 'root' })
export class NotificationsService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);

  private readonly baseUrl = `${environment.apiOrigin.replace(/\/+$/, '')}/api/notifications`;
  private readonly seenKey = 'seen_notification_ids';

  readonly items = signal<NotificationItem[]>([]);
  readonly loading = signal(false);
  readonly error = signal('');

  readonly unreadCount = computed(() =>
    this.items().filter((item) => this.isUnread(item)).length
  );

  private getSeenSet(): Set<string> {
    try {
      const arr = JSON.parse(localStorage.getItem(this.seenKey) || '[]');
      return new Set(Array.isArray(arr) ? arr.map(String) : []);
    } catch {
      return new Set();
    }
  }

  private saveSeenSet(set: Set<string>): void {
    try {
      localStorage.setItem(this.seenKey, JSON.stringify(Array.from(set).slice(-200)));
    } catch {}
  }

  isUnread(item: NotificationItem): boolean {
    if (item.is_read === true) return false;
    return !this.getSeenSet().has(String(item.id ?? ''));
  }

  async fetch(lang = 'vi'): Promise<void> {
    if (!this.auth.isLoggedIn()) {
      this.items.set([]);
      return;
    }
    this.loading.set(true);
    this.error.set('');
    try {
      const params = new HttpParams().set('lang', lang.toLowerCase().slice(0, 2));
      const res = await firstValueFrom(this.http.get<any>(this.baseUrl, { params }));
      this.items.set(Array.isArray(res?.data) ? res.data : []);
    } catch {
      this.error.set('Không tải được thông báo.');
    } finally {
      this.loading.set(false);
    }
  }

  markOneRead(id: string | number): void {
    const seen = this.getSeenSet();
    seen.add(String(id));
    this.saveSeenSet(seen);
    this.items.update((list) =>
      list.map((it) => (String(it.id) === String(id) ? { ...it, is_read: true } : it))
    );
  }

  async markAllRead(): Promise<void> {
    const seen = this.getSeenSet();
    this.items().forEach((it) => seen.add(String(it.id)));
    this.saveSeenSet(seen);
    this.items.update((list) => list.map((it) => ({ ...it, is_read: true })));

    try {
      await firstValueFrom(this.http.patch(`${this.baseUrl}/read-all`, {}));
    } catch {}
  }
}