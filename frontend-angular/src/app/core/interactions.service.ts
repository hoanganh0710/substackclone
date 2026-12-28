import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';
import { AuthService } from './auth.service';

export interface ApiEnvelope<T = unknown> {
  success?: boolean;
  message?: string;
  data?: T;
}

export interface CreateReportPayload {
  target_type: 'post' | 'comment' | 'user';
  target_id: number | string;
  reason: string;
  details?: string;
}

export interface HandleReportPayload {
  status: 'resolved' | 'rejected' | 'reviewed';
  action?: string;
  note?: string;
}

const READ_TTL_MS = 5000;

@Injectable({ providedIn: 'root' })
export class InteractionsService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly apiOrigin = environment.apiOrigin.replace(/\/+$/, '');

  private readonly postsBase = `${this.apiOrigin}/api/posts`;
  private readonly reportsBase = `${this.apiOrigin}/api/reports`;

  private readonly readCache = new Map<string, { expiresAt: number; data: unknown }>();
  private readonly readInFlight = new Map<string, Promise<unknown>>();

  private buildActorHeaders(): Record<string, string> {
    const headers: Record<string, string> = {};
    const user = this.auth.getUser();
    if (user?.id != null) headers['x-user-id'] = String(user.id);
    if (user?.role) headers['x-user-role'] = String(user.role).toLowerCase();
    return headers;
  }

  private async request<T>(
    method: 'GET' | 'POST' | 'PATCH',
    url: string,
    body?: unknown,
    params?: HttpParams,
  ): Promise<T> {
    const headers = this.buildActorHeaders();
    const obs$ =
      method === 'GET'
        ? this.http.get<ApiEnvelope<T> & T>(url, { headers, params })
        : method === 'POST'
          ? this.http.post<ApiEnvelope<T> & T>(url, body ?? {}, { headers, params })
          : this.http.patch<ApiEnvelope<T> & T>(url, body ?? {}, { headers, params });

    const data = await firstValueFrom(obs$);
    if (data && typeof data === 'object' && data.success === false) {
      throw new Error(data.message || 'Yêu cầu thất bại.');
    }
    return data as T;
  }

  private cachedGet<T>(cacheKey: string, url: string, force = false): Promise<T> {
    const now = Date.now();
    if (!force) {
      const hit = this.readCache.get(cacheKey);
      if (hit && hit.expiresAt > now) {
        return Promise.resolve(hit.data as T);
      }
      const inflight = this.readInFlight.get(cacheKey);
      if (inflight) {
        return inflight as Promise<T>;
      }
    }

    const promise = (async (): Promise<T> => {
      try {
        const data = await this.request<T>('GET', url);
        this.readCache.set(cacheKey, { expiresAt: Date.now() + READ_TTL_MS, data });
        return data;
      } finally {
        this.readInFlight.delete(cacheKey);
      }
    })();

    this.readInFlight.set(cacheKey, promise as Promise<unknown>);
    return promise;
  }

  invalidatePostReads(postId: number | string): void {
    const prefix = `post:${String(postId)}:`;
    for (const key of Array.from(this.readCache.keys())) {
      if (key.startsWith(prefix)) {
        this.readCache.delete(key);
      }
    }
  }

  getReactions<T = unknown>(postId: number | string, opts: { force?: boolean } = {}): Promise<T> {
    const id = encodeURIComponent(String(postId));
    return this.cachedGet<T>(`post:${postId}:reactions`, `${this.postsBase}/${id}/reactions`, opts.force);
  }

  async toggleReaction<T = unknown>(postId: number | string, type = 'like'): Promise<T> {
    const id = encodeURIComponent(String(postId));
    const res = await this.request<T>('POST', `${this.postsBase}/${id}/reactions`, { type });
    this.invalidatePostReads(postId);
    return res;
  }

  getComments<T = unknown>(postId: number | string, opts: { force?: boolean } = {}): Promise<T> {
    const id = encodeURIComponent(String(postId));
    return this.cachedGet<T>(`post:${postId}:comments`, `${this.postsBase}/${id}/comments`, opts.force);
  }

  async createComment<T = unknown>(
    postId: number | string,
    content: string,
    parentId: number | string | null = null,
  ): Promise<T> {
    const id = encodeURIComponent(String(postId));
    const res = await this.request<T>('POST', `${this.postsBase}/${id}/comments`, {
      content,
      parent_id: parentId,
    });
    this.invalidatePostReads(postId);
    return res;
  }

  createReport<T = unknown>(payload: CreateReportPayload): Promise<T> {
    return this.request<T>('POST', this.reportsBase, payload);
  }

  getAdminReports<T = unknown>(status = ''): Promise<T> {
    const params = status ? new HttpParams().set('status', status) : undefined;
    return this.request<T>('GET', `${this.reportsBase}/admin`, undefined, params);
  }

  handleAdminReport<T = unknown>(reportId: number | string, payload: HandleReportPayload): Promise<T> {
    const id = encodeURIComponent(String(reportId));
    return this.request<T>('PATCH', `${this.reportsBase}/admin/${id}/handle`, payload);
  }
}
