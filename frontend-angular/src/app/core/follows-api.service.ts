import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { API_ORIGIN } from './api-origin.token';
import { AuthSessionService } from './auth-session.service';

export interface FollowStats {
  followers_count: number;
  following_count: number;
  is_following: boolean;
  [key: string]: unknown;
}

export interface FollowToggleResult extends FollowStats {
  following: boolean;
  message: string;
  data: FollowStats;
}

interface FollowApiResponse {
  success?: boolean;
  message?: string;
  following?: boolean;
  is_following?: boolean;
  isFollowing?: boolean;
  followers_count?: number;
  followersCount?: number;
  following_count?: number;
  followingCount?: number;
  user_id?: string | number;
  id?: string | number;
  data?: FollowApiResponse | FollowApiResponse[];
}

@Injectable({ providedIn: 'root' })
export class FollowsApiService {
  private readonly http = inject(HttpClient);
  private readonly session = inject(AuthSessionService);
  private readonly apiOrigin = inject(API_ORIGIN);

  private readonly inFlightToggles = new Map<string, Promise<FollowToggleResult>>();

  private buildAuthHeaders(extra: Record<string, string> = {}): HttpHeaders {
    const headers: Record<string, string> = { ...extra };
    const token = this.session.getToken();
    if (token && !headers['Authorization']) {
      headers['Authorization'] = `Bearer ${token}`;
    }
    return new HttpHeaders(headers);
  }

  private toApiUrl(path: string): string {
    const normalized = path.startsWith('/') ? path : `/${path}`;
    const apiPath = normalized.startsWith('/api/') ? normalized : `/api${normalized}`;
    return `${this.apiOrigin}${apiPath}`;
  }

  private normalizeStats(raw: FollowApiResponse | null | undefined): FollowStats {
    const src =
      raw?.data && typeof raw.data === 'object' && !Array.isArray(raw.data)
        ? raw.data
        : raw || {};
    return {
      ...src,
      followers_count: Number(src.followers_count ?? src.followersCount ?? 0),
      following_count: Number(src.following_count ?? src.followingCount ?? 0),
      is_following: Boolean(src.is_following ?? src.isFollowing ?? false),
    };
  }

  async getStats(authorId: string | number): Promise<FollowStats> {
    const url = this.toApiUrl(`/follows/${encodeURIComponent(String(authorId))}/stats`);
    const data = await firstValueFrom(
      this.http.get<FollowApiResponse>(url, {
        headers: this.buildAuthHeaders(),
        withCredentials: true,
      }),
    ).catch(() => ({} as FollowApiResponse));

    if (data?.success === false) {
      throw new Error(data.message || 'Không thể tải thống kê theo dõi.');
    }
    return this.normalizeStats(data);
  }

  async getBatchStats(authorIds: Array<number | string> = []): Promise<Map<string, FollowStats>> {
    const ids = Array.from(new Set((authorIds || []).map(String).filter(Boolean)));
    const map = new Map<string, FollowStats>();
    if (ids.length === 0) return map;

    const url = this.toApiUrl(`/follows/stats?ids=${encodeURIComponent(ids.join(','))}`);
    const data = await firstValueFrom(
      this.http.get<FollowApiResponse | FollowApiResponse[]>(url, {
        headers: this.buildAuthHeaders(),
        withCredentials: true,
      }),
    ).catch(() => null);

    if (!data || (!Array.isArray(data) && data.success === false)) {
      return map;
    }

    const rawData = Array.isArray(data) ? data : data.data;
    const rows: FollowApiResponse[] = Array.isArray(rawData)
      ? rawData
      : rawData && typeof rawData === 'object'
        ? [rawData]
        : [];

    for (const row of rows) {
      const normalized = this.normalizeStats(row);
      if (row.user_id != null) {
        map.set(String(row.user_id), normalized);
      } else if (row.id != null) {
        map.set(String(row.id), normalized);
      }
    }
    return map;
  }

  async getFollowers(userId: string | number): Promise<FollowApiResponse> {
    const url = this.toApiUrl(`/follows/${encodeURIComponent(String(userId))}/followers`);
    const data = await firstValueFrom(
      this.http.get<FollowApiResponse>(url, {
        headers: this.buildAuthHeaders(),
        withCredentials: true,
      }),
    );
    if (data?.success === false) {
      throw new Error(data.message || 'Không thể tải danh sách người theo dõi.');
    }
    return data;
  }

  async getFollowing(userId: string | number): Promise<FollowApiResponse> {
    const url = this.toApiUrl(`/follows/${encodeURIComponent(String(userId))}/following`);
    const data = await firstValueFrom(
      this.http.get<FollowApiResponse>(url, {
        headers: this.buildAuthHeaders(),
        withCredentials: true,
      }),
    );
    if (data?.success === false) {
      throw new Error(data.message || 'Không thể tải danh sách đang theo dõi.');
    }
    return data;
  }

  async toggle(authorId: string | number, onUnauthorized?: () => void): Promise<FollowToggleResult> {
    const key = String(authorId);
    const existing = this.inFlightToggles.get(key);
    if (existing) return existing;

    const token = this.session.getToken();
    if (!token) {
      onUnauthorized?.();
      throw new Error('Vui lòng đăng nhập để theo dõi người dùng.');
    }

    const promise = (async (): Promise<FollowToggleResult> => {
      try {
        const url = this.toApiUrl(`/follows/${encodeURIComponent(key)}/toggle`);
        const res = await this.session.authFetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
        });
        const payload = (await res.json().catch(() => ({}))) as FollowApiResponse;

        if (res.status === 401 || res.status === 403) {
          onUnauthorized?.();
          throw new Error(payload?.message || 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn.');
        }
        if (!res.ok || payload?.success === false) {
          throw new Error(payload?.message || `HTTP ${res.status}`);
        }

        const stats = this.normalizeStats(payload);
        const following = Boolean(payload?.following ?? stats.is_following ?? false);

        return {
          ...stats,
          following,
          is_following: following,
          message: String(payload?.message || ''),
          data: stats,
        };
      } finally {
        this.inFlightToggles.delete(key);
      }
    })();

    this.inFlightToggles.set(key, promise);
    return promise;
  }
}
