import { Injectable, inject } from '@angular/core';
import { API_ORIGIN } from './api-origin.token';
import { AuthSessionService, SessionUser } from './auth-session.service';
import { I18nService } from './i18n.service';

export interface PostsApiResponse<T = unknown> {
  success?: boolean;
  message?: string;
  data?: T;
  [key: string]: unknown;
}

export interface FeedQueryOptions {
  feed?: string;
  q?: string;
  seen?: Array<string | number>;
  categoryIds?: Array<number | string>;
  lang?: string;
  strictLang?: boolean;
}

@Injectable({ providedIn: 'root' })
export class PostsApiService {
  private readonly session = inject(AuthSessionService);
  private readonly i18n = inject(I18nService);
  private readonly apiOrigin = inject(API_ORIGIN);

  private readonly postsBase = `${String(this.apiOrigin || '').replace(/\/+$/, '')}/api/posts`;

  private decodeJwtPayload(token: string): Record<string, unknown> | null {
    if (!token || typeof token !== 'string' || typeof atob !== 'function') return null;
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    try {
      const normalized = parts[1].replace(/-/g, '+').replace(/_/g, '/');
      const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, '=');
      const json = atob(padded);
      return JSON.parse(json) as Record<string, unknown>;
    } catch {
      return null;
    }
  }

  private resolveUserAndRole(): {
    id: string | null;
    role: string | null;
    token: string | null;
  } {
    const user: SessionUser = this.session.getUser() || {};
    const token = this.session.getToken();
    const jwt = this.decodeJwtPayload(token);

    const rawId = user.id ?? jwt?.['sub'] ?? jwt?.['userId'] ?? jwt?.['id'] ?? null;
    const rawRole = user.role ?? jwt?.['role'] ?? '';

    let role = String(rawRole || '').toLowerCase();
    if (!role || role === 'guest') {
      const roleId = Number(user.role_id ?? jwt?.['role_id']);
      if (roleId === 1) role = 'admin';
      else if (roleId === 2) role = 'blogger';
      else if (roleId === 3) role = 'user';
    }

    return {
      id: rawId !== null && rawId !== undefined && String(rawId).trim() !== '' ? String(rawId) : null,
      role: role && role !== 'guest' ? role : null,
      token: token || null,
    };
  }

  private buildHeaders(): Record<string, string> {
    const auth = this.resolveUserAndRole();
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (auth.token) headers['Authorization'] = `Bearer ${auth.token}`;
    if (auth.id) headers['x-user-id'] = auth.id;
    if (auth.role) headers['x-user-role'] = auth.role;
    return headers;
  }

  private async request<T = unknown>(
    path: string,
    options: RequestInit = {},
  ): Promise<PostsApiResponse<T>> {
    const res = await this.session.authFetch(`${this.postsBase}${path}`, {
      ...options,
      headers: {
        ...this.buildHeaders(),
        ...(options.headers as Record<string, string> | undefined),
      },
    });
    const data = (await res.json().catch(() => ({}))) as PostsApiResponse<T>;
    if (!res.ok || data.success === false) {
      throw new Error(data.message || `HTTP ${res.status}`);
    }
    return data;
  }

  private getActiveLang(explicitLang?: string): string {
    const raw = explicitLang || this.i18n.currentLang() || 'vi';
    return String(raw).toLowerCase().slice(0, 2);
  }

  getFeed({
    feed = 'for_you',
    q = '',
    seen = [],
    categoryIds = [],
    lang,
    strictLang = true,
  }: FeedQueryOptions = {}) {
    const qs = new URLSearchParams();
    if (feed) qs.set('feed', feed);
    if (q) qs.set('q', q);
    if (Array.isArray(seen) && seen.length > 0) qs.set('seen', seen.join(','));
    if (Array.isArray(categoryIds) && categoryIds.length > 0) {
      const normalizedIds = categoryIds
        .map((id) => String(id ?? '').trim())
        .filter(Boolean);
      if (normalizedIds.length > 0) qs.set('categoryIds', normalizedIds.join(','));
    }
    const activeLang = this.getActiveLang(lang);
    if (activeLang) qs.set('lang', activeLang);
    qs.set('strict_lang', strictLang ? '1' : '0');
    return this.request(`?${qs.toString()}`, { cache: 'no-store' });
  }

  getPublished({ q = '', lang, strictLang = true }: Omit<FeedQueryOptions, 'feed' | 'seen' | 'categoryIds'> = {}) {
    const qs = new URLSearchParams();
    if (q) qs.set('q', q);
    const activeLang = this.getActiveLang(lang);
    if (activeLang) qs.set('lang', activeLang);
    qs.set('strict_lang', strictLang ? '1' : '0');
    return this.request(`?${qs.toString()}`, { cache: 'no-store' });
  }

  createPost(payload: unknown) {
    return this.request('', { method: 'POST', body: JSON.stringify(payload) });
  }

  updatePost(id: string | number, payload: unknown) {
    return this.request(`/${encodeURIComponent(String(id))}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  }

  deletePost(id: string | number) {
    return this.request(`/${encodeURIComponent(String(id))}`, { method: 'DELETE' });
  }

  deleteComment(postId: string | number, commentId: string | number) {
    return this.request(
      `/${encodeURIComponent(String(postId))}/comments/${encodeURIComponent(String(commentId))}`,
      { method: 'DELETE' },
    );
  }

  getMine(status = '') {
    const qs = status ? `?status=${encodeURIComponent(status)}` : '';
    return this.request(`/mine${qs}`);
  }

  getAdminReview(status = 'pending') {
    const qs = status ? `?status=${encodeURIComponent(status)}` : '';
    return this.request(`/admin/review${qs}`);
  }

  approvePost(id: string | number) {
    return this.request(`/${encodeURIComponent(String(id))}/approve`, { method: 'PATCH' });
  }

  rejectPost(id: string | number, rejectionReason: string) {
    return this.request(`/${encodeURIComponent(String(id))}/reject`, {
      method: 'PATCH',
      body: JSON.stringify({
        rejection_reason: rejectionReason,
        reject_reason: rejectionReason,
      }),
    });
  }
}