import { isPlatformBrowser } from '@angular/common';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Injectable, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { API_ORIGIN } from './api-origin.token';
import { AuthSessionService, SessionUser } from './auth-session.service';
import { I18nService } from './i18n.service';
import { NotificationsService } from './notifications.service';

export type AppRole = 'guest' | 'user' | 'blogger' | 'admin';

const LEGACY_KEYS = [
  'demo_role',
  'isWhitelist',
  'register_user',
  'isLoggedIn',
  'userHandle',
  'onboarding_completed',
];

@Injectable({ providedIn: 'root' })
export class LayoutStateService {
  private readonly http = inject(HttpClient);
  private readonly session = inject(AuthSessionService);
  private readonly i18n = inject(I18nService);
  private readonly notifications = inject(NotificationsService);
  private readonly apiOrigin = inject(API_ORIGIN);
  private readonly platformId = inject(PLATFORM_ID);

  private readonly apiBaseUrl = `${this.apiOrigin}/api`;

  readonly mobileSidebarOpen = signal<boolean>(false);
  readonly authModalOpen = signal<boolean>(false);
  readonly notifPopoverOpen = signal<boolean>(false);
  readonly userMenuOpen = signal<boolean>(false);
  readonly langMenuOpen = signal<boolean>(false);

  readonly currentUser = computed<SessionUser | null>(() => {
    const token = this.session.getToken();
    const user = this.session.getUser();
    if (!token || !user || !user.handle) return null;
    return user;
  });

  readonly isLoggedIn = computed<boolean>(() => Boolean(this.currentUser()));

  readonly role = computed<AppRole>(() => {
    const user = this.currentUser();
    if (!user) return 'guest';
    if (user.role_id !== undefined && user.role_id !== null) {
      return this.roleNameFromId(Number(user.role_id));
    }
    const raw = String(user.role || 'user').toLowerCase();
    if (raw === 'admin' || raw === 'blogger' || raw === 'user') return raw;
    return 'user';
  });

  readonly canCompose = computed<boolean>(() => {
    const r = this.role();
    return r === 'blogger' || r === 'admin';
  });

  readonly isAdmin = computed<boolean>(() => this.role() === 'admin');

  private isBrowser(): boolean {
    return isPlatformBrowser(this.platformId);
  }

  roleNameFromId(roleId: number): AppRole {
    if (roleId === 1) return 'admin';
    if (roleId === 2) return 'blogger';
    return 'user';
  }

  cleanupLegacyKeys(): void {
    if (!this.isBrowser()) return;
    for (const k of LEGACY_KEYS) {
      localStorage.removeItem(k);
    }
    const raw = (localStorage.getItem('auth_token') || '').trim();
    if (raw && (raw.startsWith('token-') || raw.startsWith('session-') || raw.split('.').length !== 3)) {
      localStorage.removeItem('auth_token');
    }
  }

  saveSession(user: SessionUser, token?: string, refreshToken?: string): AppRole {
    const validToken = (token || this.session.getToken()).trim();
    if (!validToken || !user) return 'guest';

    this.cleanupLegacyKeys();
    const roleId = Number(user.role_id ?? 3);
    const roleName = this.roleNameFromId(roleId);

    this.session.setSession({
      token: validToken,
      refreshToken: refreshToken || this.session.getRefreshToken(),
      user: {
        ...user,
        preferred_language: user.preferred_language ?? 'vi',
        role_id: roleId,
        role: roleName,
      },
    });
    this.notifications.invalidateCache();
    return roleName;
  }

  clearSession(): void {
    this.session.clearSession();
    this.cleanupLegacyKeys();
    this.notifications.invalidateCache();
  }

  async logout(): Promise<void> {
    await this.session.logout();
    this.cleanupLegacyKeys();
    this.notifications.invalidateCache();
    this.closeAllMenus();
  }

  async syncSession(): Promise<SessionUser | null> {
    if (!this.isBrowser()) return null;
    const token = this.session.getToken();
    const savedUser = this.session.getUser();
    if (!token || !savedUser) {
      this.cleanupLegacyKeys();
      return null;
    }

    const identifier = savedUser.id || savedUser.handle;
    if (!identifier) return savedUser;

    try {
      const res = await this.session.authFetch(
        `${this.apiBaseUrl}/users/${encodeURIComponent(String(identifier))}`,
        {
          headers: { Authorization: `Bearer ${token}` },
          signal: AbortSignal.timeout(3500),
        },
      );
      if (res.status === 401 || !res.ok) return savedUser;
      const data = (await res.json().catch(() => null)) as {
        user?: SessionUser;
        data?: SessionUser;
      } | null;
      const freshUser = data?.user || data?.data;
      if (!freshUser || (!freshUser.id && !freshUser.handle)) return savedUser;

      this.saveSession(freshUser, this.session.getToken() || token);
      return this.session.getUser();
    } catch {
      return savedUser;
    }
  }

  sanitizeRedirect(raw: string | null | undefined): string | null {
    if (!raw) return null;
    if (/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(raw)) return null;
    return raw;
  }

  resolvePostLoginRedirect(user?: SessionUser | null, redirectParam?: string | null): string {
    const safeRedirect = this.sanitizeRedirect(redirectParam);
    if (safeRedirect) return safeRedirect;
    if (Number(user?.role_id) === 1) return '/admin/post-review';
    return '/';
  }

  async persistUserPreferredLanguage(code: string): Promise<void> {
    if (!this.isBrowser()) return;
    const token = this.session.getToken();
    const user = this.currentUser();
    if (!user?.id || !token) return;
    try {
      await firstValueFrom(
        this.http.patch(
          `${this.apiBaseUrl}/users/${encodeURIComponent(String(user.id))}/language`,
          { preferred_language: code },
          {
            headers: new HttpHeaders({
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            }),
          },
        ),
      );
    } catch {
      // ignore
    }
  }

  getInitials(nameOrHandle = ''): string {
    const clean = String(nameOrHandle || '').trim();
    if (!clean) return 'U';
    const parts = clean.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    }
    return clean.slice(0, 2).toUpperCase();
  }

  formatDate(dateStr?: string): string {
    if (!dateStr) return '';
    const d = new Date(dateStr);
    if (Number.isNaN(d.getTime())) return dateStr;
    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year = d.getFullYear();
    return `${day}/${month}/${year}`;
  }

  formatNumber(num: number | null | undefined): string {
    if (num === null || num === undefined) return '0';
    const locale = (this.i18n.currentLang() || 'vi') === 'vi' ? 'vi-VN' : 'en-US';
    return Number(num).toLocaleString(locale);
  }

  toggleMobileSidebar(forceOpen?: boolean): void {
    const next = typeof forceOpen === 'boolean' ? forceOpen : !this.mobileSidebarOpen();
    this.mobileSidebarOpen.set(next);
  }

  openAuthModal(): void {
    this.closeAllMenus();
    this.authModalOpen.set(true);
  }

  closeAuthModal(): void {
    this.authModalOpen.set(false);
  }

  toggleNotifPopover(): void {
    const next = !this.notifPopoverOpen();
    this.closeAllMenus();
    this.notifPopoverOpen.set(next);
    if (next) {
      void this.notifications.fetchNotifications({ force: true });
    }
  }

  toggleUserMenu(): void {
    const next = !this.userMenuOpen();
    this.closeAllMenus();
    this.userMenuOpen.set(next);
  }

  toggleLangMenu(): void {
    const next = !this.langMenuOpen();
    this.closeAllMenus();
    this.langMenuOpen.set(next);
  }

  closeAllMenus(): void {
    this.notifPopoverOpen.set(false);
    this.userMenuOpen.set(false);
    this.langMenuOpen.set(false);
  }
}
