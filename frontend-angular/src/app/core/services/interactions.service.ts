import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';

@Injectable({ providedIn: 'root' })
export class InteractionsService {
  private readonly http = inject(HttpClient);
  private readonly apiBase = `${environment.apiOrigin.replace(/\/+$/, '')}/api`;
  private readonly postsBase = `${this.apiBase}/posts`;
  private readonly reportsBase = `${this.apiBase}/reports`;

  private readonly readTtlMs = 5000;
  private readonly readCache = new Map<string, { expiresAt: number; data: any }>();
  private readonly inFlight = new Map<string, Promise<any>>();

  private cachedGet(cacheKey: string, url: string, force = false): Promise<any> {
    const now = Date.now();
    if (!force) {
      const hit = this.readCache.get(cacheKey);
      if (hit && hit.expiresAt > now) return Promise.resolve(hit.data);
      if (this.inFlight.has(cacheKey)) return this.inFlight.get(cacheKey)!;
    }

    const promise = (async () => {
      try {
        const data = await firstValueFrom(this.http.get<any>(url));
        this.readCache.set(cacheKey, { expiresAt: Date.now() + this.readTtlMs, data });
        return data;
      } finally {
        this.inFlight.delete(cacheKey);
      }
    })();

    this.inFlight.set(cacheKey, promise);
    return promise;
  }

  private invalidatePostReads(postId: string | number): void {
    const prefix = `post:${String(postId)}:`;
    for (const key of this.readCache.keys()) {
      if (key.startsWith(prefix)) this.readCache.delete(key);
    }
  }

  getReactions(postId: string | number, force = false): Promise<any> {
    return this.cachedGet(
      `post:${postId}:reactions`,
      `${this.postsBase}/${encodeURIComponent(String(postId))}/reactions`,
      force
    );
  }

  async toggleReaction(postId: string | number, type = 'like'): Promise<any> {
    const res = await firstValueFrom(
      this.http.post<any>(`${this.postsBase}/${encodeURIComponent(String(postId))}/reactions`, { type })
    );
    this.invalidatePostReads(postId);
    return res;
  }

  getComments(postId: string | number, force = false): Promise<any> {
    return this.cachedGet(
      `post:${postId}:comments`,
      `${this.postsBase}/${encodeURIComponent(String(postId))}/comments`,
      force
    );
  }

  async createComment(postId: string | number, content: string, parentId: number | null = null): Promise<any> {
    const res = await firstValueFrom(
      this.http.post<any>(`${this.postsBase}/${encodeURIComponent(String(postId))}/comments`, {
        content,
        parent_id: parentId,
      })
    );
    this.invalidatePostReads(postId);
    return res;
  }

  createReport(payload: {
  target_type: 'post' | 'comment' | 'note';
  target_id: number;
  post_id?: number | null;
  comment_id?: number | null;
  note_id?: number | null;
  reason: string;
}): Promise<any> {
  return firstValueFrom(this.http.post<any>(this.reportsBase, payload));
}

  getAdminReports(status = ''): Promise<any> {
    const params = status ? new HttpParams().set('status', status) : undefined;
    return firstValueFrom(this.http.get<any>(`${this.reportsBase}/admin`, { params }));
  }

  handleAdminReport(reportId: string | number, payload: Record<string, any>): Promise<any> {
    return firstValueFrom(
      this.http.patch<any>(`${this.reportsBase}/admin/${encodeURIComponent(String(reportId))}/handle`, payload)
    );
  }
}