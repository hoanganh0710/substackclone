import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';
import { AuthService } from './auth.service';

export interface FollowStats {
  followers_count: number;
  following_count: number;
  is_following: boolean;
  user_id?: number | string;
  id?: number | string;
  [key: string]: unknown;
}

export interface FollowToggleResult extends FollowStats {
  following: boolean;
  message: string;
  data: FollowStats;
}

export interface FollowListResponse<T = unknown> {
  success?: boolean;
  message?: string;
  data?: T[];
  users?: T[];
  [key: string]: unknown;
}

interface FollowApiEnvelope {
  success?: boolean;
  message?: string;
  following?: boolean;
  data?: FollowStats | FollowStats[] | null;
  followers_count?: number;
  followersCount?: number;
  following_count?: number;
  followingCount?: number;
  is_following?: boolean;
  isFollowing?: boolean;
  user_id?: number | string;
  id?: number | string;
}

@Injectable({ providedIn: 'root' })
export class FollowsService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly apiOrigin = environment.apiOrigin.replace(/\/+$/, '');

  private readonly inFlightToggles = new Map<string, Promise<FollowToggleResult>>();

  private buildUrl(path: string): string {
    const normalized = path.startsWith('/') ? path : `/${path}`;
    const apiPath = normalized.startsWith('/api/') ? normalized : `/api${normalized}`;
    return `${this.apiOrigin}${apiPath}`;
  }

  private normalizeStats(raw: unknown): FollowStats {
    const envelope = raw && typeof raw === 'object' ? (raw as FollowApiEnvelope) : {};
    const src =
      envelope.data && typeof envelope.data === 'object' && !Array.isArray(envelope.data)
        ? (envelope.data as Record<string, unknown>)
        : (envelope as Record<string, unknown>);

    const followersRaw = src['followers_count'] ?? src['followersCount'] ?? 0;
    const followingRaw = src['following_count'] ?? src['followingCount'] ?? 0;
    const isFollowingRaw = src['is_following'] ?? src['isFollowing'] ?? false;

    return {
      ...src,
      followers_count: Number(followersRaw) || 0,
      following_count: Number(followingRaw) || 0,
      is_following: Boolean(isFollowingRaw),
    };
  }

  async getStats(authorId: number | string): Promise<FollowStats> {
    const url = this.buildUrl(`/follows/${encodeURIComponent(String(authorId))}/stats`);
    const payload = await firstValueFrom(this.http.get<FollowApiEnvelope>(url));
    if (payload?.success === false) {
      throw new Error(payload.message || 'Không thể tải thống kê theo dõi.');
    }
    return this.normalizeStats(payload);
  }

  async getBatchStats(authorIds: Array<number | string> = []): Promise<Map<string, FollowStats>> {
    const ids = Array.from(
      new Set((authorIds || []).map((id) => String(id).trim()).filter(Boolean)),
    );
    const map = new Map<string, FollowStats>();
    if (ids.length === 0) return map;

    const url = this.buildUrl('/follows/stats');
    const params = new HttpParams().set('ids', ids.join(','));

    try {
      const payload = await firstValueFrom(
        this.http.get<FollowApiEnvelope | FollowStats[]>(url, { params }),
      );

      if (!Array.isArray(payload) && payload?.success === false) {
        return map;
      }

      const rows = Array.isArray(payload)
        ? payload
        : Array.isArray(payload?.data)
          ? payload.data
          : [];

      for (const row of rows) {
        const normalized = this.normalizeStats(row);
        const key = row?.user_id ?? row?.id ?? normalized['user_id'] ?? normalized['id'];
        if (key != null) {
          map.set(String(key), normalized);
        }
      }
      return map;
    } catch (err) {
      if (err instanceof HttpErrorResponse && err.status === 404) {
        return map;
      }
      return map;
    }
  }

  async getFollowers<T = unknown>(userId: number | string): Promise<FollowListResponse<T>> {
    const url = this.buildUrl(`/follows/${encodeURIComponent(String(userId))}/followers`);
    const payload = await firstValueFrom(this.http.get<FollowListResponse<T>>(url));
    if (payload?.success === false) {
      throw new Error(payload.message || 'Không thể tải danh sách người theo dõi.');
    }
    return payload;
  }

  async getFollowing<T = unknown>(userId: number | string): Promise<FollowListResponse<T>> {
    const url = this.buildUrl(`/follows/${encodeURIComponent(String(userId))}/following`);
    const payload = await firstValueFrom(this.http.get<FollowListResponse<T>>(url));
    if (payload?.success === false) {
      throw new Error(payload.message || 'Không thể tải danh sách đang theo dõi.');
    }
    return payload;
  }

  async toggle(authorId: number | string): Promise<FollowToggleResult> {
    const key = String(authorId);
    const existing = this.inFlightToggles.get(key);
    if (existing) return existing;

    if (!this.auth.getToken()) {
      window.dispatchEvent(new CustomEvent('auth:required'));
      throw new Error('Vui lòng đăng nhập để theo dõi người dùng.');
    }

    const promise = (async (): Promise<FollowToggleResult> => {
      try {
        const url = this.buildUrl(`/follows/${encodeURIComponent(key)}/toggle`);
        const payload = await firstValueFrom(
          this.http.post<FollowApiEnvelope>(url, {}),
        );

        if (payload?.success === false) {
          throw new Error(payload.message || 'Không thể cập nhật trạng thái theo dõi.');
        }

        const stats = this.normalizeStats(payload);
        const following = Boolean(payload?.following ?? stats.is_following ?? false);

        return {
          ...stats,
          following,
          is_following: following,
          message: payload?.message || '',
          data: stats,
        };
      } catch (err) {
        if (err instanceof HttpErrorResponse && (err.status === 401 || err.status === 403)) {
          window.dispatchEvent(new CustomEvent('auth:required'));
          const msg =
            (err.error && typeof err.error === 'object' && 'message' in err.error
              ? String((err.error as { message?: string }).message || '')
              : '') || 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn.';
          throw new Error(msg);
        }
        throw err;
      } finally {
        this.inFlightToggles.delete(key);
      }
    })();

    this.inFlightToggles.set(key, promise);
    return promise;
  }
}
