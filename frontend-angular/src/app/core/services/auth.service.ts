import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpBackend, HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthPayload, User, UserRole } from '../models/auth.model';

type SessionAuthPayload = Partial<AuthPayload> & {
  sessionToken?: string;
  session_token?: string;
};

@Injectable({ providedIn: 'root' })
export class AuthService {
  // Dùng HttpBackend để gọi refresh/logout tránh vòng lặp vô hạn với AuthInterceptor
  private readonly rawHttp = new HttpClient(inject(HttpBackend));
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);

  private readonly apiOrigin = environment.apiOrigin.replace(/\/+$/, '');
  private readonly apiBaseUrl = `${this.apiOrigin}/api`;
  private refreshPromise: Promise<string | null> | null = null;

  private readonly _token = signal<string>(this.readStoredToken());
  private readonly _user = signal<User | null>(this.readStoredUser());

  readonly token = this._token.asReadonly();
  readonly currentUser = this._user.asReadonly();
  readonly isLoggedIn = computed(() => Boolean(this._token() && this._user()));

  readonly role = computed<UserRole>(() => {
    const user = this._user();
    if (!this._token() || !user) return 'guest';
    if (user.role_id !== undefined) return this.roleNameFromId(user.role_id);
    return (String(user.role || 'user').toLowerCase() as UserRole) || 'user';
  });

  readonly isAdmin = computed(() => this.role() === 'admin');
  readonly isBloggerOrAdmin = computed(() => this.role() === 'blogger' || this.role() === 'admin');

  constructor() {
    this.cleanupLegacyKeys();
  }

  roleNameFromId(roleId?: number): UserRole {
    const id = Number(roleId);
    if (id === 1) return 'admin';
    if (id === 2) return 'blogger';
    return 'user';
  }

  private cleanupLegacyKeys(): void {
    const legacyKeys = [
      'demo_role', 'isWhitelist', 'register_user',
      'isLoggedIn', 'userHandle', 'onboarding_completed',
    ];
    legacyKeys.forEach((k) => localStorage.removeItem(k));
    const raw = (localStorage.getItem('auth_token') || '').trim();
    if (raw && (raw.startsWith('token-') || raw.startsWith('session-') || raw.split('.').length !== 3)) {
      localStorage.removeItem('auth_token');
      localStorage.removeItem('token');
      this._token.set('');
    }
  }

  private readStoredToken(): string {
    return (localStorage.getItem('auth_token') || localStorage.getItem('token') || '').trim();
  }

  getSessionToken(): string {
    return (
      localStorage.getItem('session_token') ||
      localStorage.getItem('refresh_token') ||
      ''
    ).trim();
  }

  getRefreshToken(): string {
    return this.getSessionToken();
  }

  private readStoredUser(): User | null {
    try {
      return JSON.parse(
        localStorage.getItem('current_user') || localStorage.getItem('auth_user') || 'null'
      );
    } catch {
      return null;
    }
  }

  extractAuthPayload(payload: any): AuthPayload & { sessionToken: string } {
    const src = payload && typeof payload === 'object' ? payload : {};
    const nested = src.data && typeof src.data === 'object' ? src.data : {};
    const token =
      src.token || src.accessToken || src.access_token ||
      nested.token || nested.accessToken || nested.access_token || '';
    const sessionToken =
      src.sessionToken || src.session_token ||
      nested.sessionToken || nested.session_token ||
      src.refreshToken || src.refresh_token ||
      nested.refreshToken || nested.refresh_token || '';
    const user = src.user || nested.user || null;
    return { token, refreshToken: sessionToken, sessionToken, user };
  }

  setSession(data: SessionAuthPayload): void {
    if (data.token) {
      const clean = String(data.token).trim();
      localStorage.setItem('auth_token', clean);
      localStorage.setItem('token', clean);
      this._token.set(clean);
    }
    const nextSessionToken =
      data.sessionToken || data.session_token || data.refreshToken;
    if (nextSessionToken) {
      localStorage.setItem('session_token', String(nextSessionToken).trim());
      localStorage.removeItem('refresh_token');
    }
    if (data.user) {
      const normalizedUser: User = {
        ...data.user,
        role: data.user.role_id !== undefined
          ? this.roleNameFromId(data.user.role_id)
          : data.user.role || 'user',
      };
      localStorage.setItem('current_user', JSON.stringify(normalizedUser));
      localStorage.removeItem('auth_user');
      this._user.set(normalizedUser);
    }
  }

  updateCurrentUser(patch: Partial<User>): void {
    const prev = this._user();
    if (!prev || !patch || typeof patch !== 'object') return;
    const merged: User = { ...prev, ...patch };
    merged.role =
      merged.role_id !== undefined
        ? this.roleNameFromId(merged.role_id)
        : merged.role || 'user';
    localStorage.setItem('current_user', JSON.stringify(merged));
    localStorage.removeItem('auth_user');
    this._user.set(merged);
  }

  clearSession(): void {
    ['auth_token', 'token', 'session_token', 'refresh_token', 'current_user', 'auth_user']
      .forEach((k) => localStorage.removeItem(k));
    this._token.set('');
    this._user.set(null);
  }

  async login(email: string, password: string): Promise<{ success: boolean; user?: User; message?: string }> {
    const res = await firstValueFrom(
      this.rawHttp.post<any>(
        `${this.apiBaseUrl}/auth/login`,
        { email: email.trim().toLowerCase(), password: password.trim() },
        { withCredentials: true }
      )
    );
    const { token, sessionToken, user } = this.extractAuthPayload(res);
    if (!res?.success || !token) {
      return { success: false, message: res?.message || 'Đăng nhập thất bại.' };
    }
    this.setSession({ token, sessionToken, user });
    return { success: true, user: this._user() ?? undefined };
  }

  async refreshAccessToken(): Promise<string | null> {
    if (this.refreshPromise) return this.refreshPromise;

    this.refreshPromise = (async () => {
      try {
        const st = this.getSessionToken();
        const raw = await firstValueFrom(
          this.rawHttp.post<any>(
            `${this.apiBaseUrl}/auth/refresh`,
            st ? { sessionToken: st } : {},
            { withCredentials: true }
          )
        );
        const { token, sessionToken, user } = this.extractAuthPayload(raw);
        if (!token) {
          this.clearSession();
          return null;
        }
        this.setSession({ token, sessionToken, user });
        return token;
      } catch {
        this.clearSession();
        return null;
      }
    })().finally(() => {
      this.refreshPromise = null;
    });

    return this.refreshPromise;
  }

  async syncSession(): Promise<User | null> {
    const savedUser = this._user();
    const token = this._token();
    if (!token || !savedUser) return null;

    const identifier = savedUser.id || savedUser.handle;
    if (!identifier) return savedUser;

    try {
      const res = await firstValueFrom(
        this.http.get<any>(`${this.apiBaseUrl}/users/${encodeURIComponent(String(identifier))}`)
      );
      const freshUser =
        res?.user ||
        res?.data?.user ||
        (res?.data && !Array.isArray(res.data) ? res.data : null);
      if (freshUser && (freshUser.id || freshUser.handle)) {
        const roleFromId = (id: number): string =>
          id === 1 ? 'admin' : id === 2 ? 'blogger' : 'user';

        const payload = this.decodeJwtPayload(token);
        const jwtRole = payload?.['role']
          ? String(payload['role']).toLowerCase()
          : payload?.['role_id'] != null
            ? roleFromId(Number(payload['role_id']))
            : '';

        const freshRole =
          freshUser.role_id != null
            ? roleFromId(Number(freshUser.role_id))
            : String(freshUser.role || savedUser.role || 'user').toLowerCase();

        this.updateCurrentUser(freshUser);

        if (jwtRole && freshRole && jwtRole !== freshRole) {
          await this.refreshAccessToken();
        }
      }
      return this._user();
    } catch {
      return savedUser;
    }
  }

  async logout(redirectToHome = true): Promise<void> {
    const st = this.getSessionToken();
    try {
      await firstValueFrom(
        this.rawHttp.post(
          `${this.apiBaseUrl}/auth/logout`,
          st ? { sessionToken: st } : {},
          { withCredentials: true }
        )
      );
    } catch {
      // Bỏ qua lỗi mạng khi đăng xuất
    } finally {
      this.clearSession();
      if (redirectToHome) {
        this.router.navigate(['/']);
      }
    }
  }

  decodeJwtPayload(token: string): Record<string, any> | null {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    try {
      const normalized = parts[1].replace(/-/g, '+').replace(/_/g, '/');
      const padded = normalized.padEnd(normalized.length + ((4 - (normalized.length % 4)) % 4), '=');
      return JSON.parse(atob(padded));
    } catch {
      return null;
    }
  }

  resolvePostLoginRedirect(redirectParam?: string | null): string {
    if (redirectParam && !/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(redirectParam)) {
      return redirectParam.startsWith('/') ? redirectParam : `/${redirectParam}`;
    }
    return this.isAdmin() ? '/admin/post-review' : '/';
  }
}