import { Injectable, inject, signal } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface FollowStats {
  user_id?: string | number;
  followers_count: number;
  following_count: number;
  is_following: boolean;
  following?: boolean;
  message?: string;
}

@Injectable({ providedIn: 'root' })
export class FollowsService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiOrigin.replace(/\/+$/, '')}/api/follows`;
  private readonly inFlight = new Map<string, Promise<FollowStats>>();

  // Trạng thái đang theo dõi theo authorId (dùng chung cho Feed, Sidebar, Modal)
  readonly followMap = signal<Record<string, boolean>>({});

  private normalizeStats(raw: any): FollowStats {
    const src = raw?.data && typeof raw.data === 'object' ? raw.data : raw || {};
    const isFollowing = Boolean(src.is_following ?? src.isFollowing ?? raw?.following ?? false);
    return {
      ...src,
      followers_count: Number(src.followers_count ?? src.followersCount ?? 0),
      following_count: Number(src.following_count ?? src.followingCount ?? 0),
      is_following: isFollowing,
      following: isFollowing,
      message: raw?.message || '',
    };
  }

  isFollowing(authorId: string | number | null | undefined): boolean {
    if (authorId == null) return false;
    return Boolean(this.followMap()[String(authorId)]);
  }

  setLocalFollow(authorId: string | number, following: boolean): void {
    this.followMap.update((map) => ({ ...map, [String(authorId)]: following }));
  }

  clearCache(): void {
    this.followMap.set({});
  }

  async getStats(authorId: string | number): Promise<FollowStats> {
    const data = await firstValueFrom(
      this.http.get<any>(`${this.baseUrl}/${encodeURIComponent(String(authorId))}/stats`)
    );
    const stats = this.normalizeStats(data);
    this.setLocalFollow(authorId, stats.is_following);
    return stats;
  }

  async syncBatchStats(authorIds: (string | number)[]): Promise<void> {
    const current = this.followMap();
    const missing = Array.from(
      new Set(authorIds.map((id) => String(id || '').trim()).filter((id) => id && !(id in current)))
    );
    if (missing.length === 0) return;

    try {
      const params = new HttpParams().set('ids', missing.join(','));
      const data = await firstValueFrom(this.http.get<any>(`${this.baseUrl}/stats`, { params }));
      const rows = Array.isArray(data?.data) ? data.data : Array.isArray(data) ? data : [];
      const patch: Record<string, boolean> = {};
      for (const row of rows) {
        const key = String(row?.user_id ?? row?.id ?? '');
        if (key) patch[key] = this.normalizeStats(row).is_following;
      }
      if (Object.keys(patch).length > 0) {
        this.followMap.update((map) => ({ ...map, ...patch }));
      }
    } catch {}
  }

  async getFollowers(userId: string | number): Promise<any> {
    return firstValueFrom(this.http.get<any>(`${this.baseUrl}/${encodeURIComponent(String(userId))}/followers`));
  }

  async getFollowing(userId: string | number): Promise<any> {
    return firstValueFrom(this.http.get<any>(`${this.baseUrl}/${encodeURIComponent(String(userId))}/following`));
  }

  async toggle(authorId: string | number): Promise<FollowStats> {
    const key = String(authorId);
    if (this.inFlight.has(key)) return this.inFlight.get(key)!;

    const promise = (async () => {
      try {
        const payload = await firstValueFrom(
          this.http.post<any>(`${this.baseUrl}/${encodeURIComponent(key)}/toggle`, {})
        );
        const stats = this.normalizeStats(payload);
        this.setLocalFollow(key, stats.is_following);
        return stats;
      } finally {
        this.inFlight.delete(key);
      }
    })();

    this.inFlight.set(key, promise);
    return promise;
  }
}