import { Injectable, inject } from '@angular/core';
import { API_ORIGIN } from './api-origin.token';
import { AuthSessionService } from './auth-session.service';

export interface ApiResponse<T = unknown> {
  success?: boolean;
  message?: string;
  data?: T;
  [key: string]: unknown;
}

export interface ReportPayload {
  target_type: 'post' | 'comment';
  target_id: number | string;
  post_id?: number | string;
  comment_id?: number | string | null;
  reason: string;
}

export interface HandleReportPayload {
  action?: string;
  status?: string;
  note?: string;
  [key: string]: unknown;
}

const READ_TTL_MS = 5000;

@Injectable({ providedIn: 'root' })
export class InteractionsApiService {
  private readonly session = inject(AuthSessionService);
  private readonly apiOrigin = inject(API_ORIGIN);

  private readonly postsBase = `${this.apiOrigin}/api/posts`;
  private readonly reportsBase = `${this.apiOrigin}/api/reports`;

  private readonly readCache = new Map<string, { expiresAt: number; data: ApiResponse }>();
  private readonly readInFlight = new Map<string, Promise<ApiResponse>>();

  private buildHeaders(includeJsonContentType = false): Record<string, string> {
    const headers: Record<string, string> = {};
    if (includeJsonContentType) headers['Content-Type'] = 'application/json';

    const token = this.session.getToken();
    if (token) headers['Authorization'] = `Bearer ${token}`;

    const user = this.session.getUser();
    if (user?.id != null) headers['x-user-id'] = String(user.id);
    if (user?.role) headers['x-user-role'] = String(user.role).toLowerCase();
    return headers;
  }

  private async request(url: string, options: RequestInit = {}): Promise<ApiResponse> {
    const hasBody = options.body !== undefined && options.body !== null;
    const res = await this.session.authFetch(url, {
      cache: 'no-store',
      ...options,
      headers: {
        ...this.buildHeaders(hasBody),
        ...(options.headers as Record<string, string> | undefined),
      },
    });

    const data = (await res.json().catch(() => ({}))) as ApiResponse;
    if (!res.ok || data.success === false) {
      throw new Error(data.message || `HTTP ${res.status}`);
    }
    return data;
  }

  private cachedGet(
    cacheKey: string,
    url: string,
    opts: { force?: boolean } = {},
  ): Promise<ApiResponse> {
    const now = Date.now();
    if (!opts.force) {
      const hit = this.readCache.get(cacheKey);
      if (hit && hit.expiresAt > now) return Promise.resolve(hit.data);
      const inflight = this.readInFlight.get(cacheKey);
      if (inflight) return inflight;
    }

    const promise = (async (): Promise<ApiResponse> => {
      try {
        const data = await this.request(url);
        this.readCache.set(cacheKey, { expiresAt: Date.now() + READ_TTL_MS, data });
        return data;
      } finally {
        this.readInFlight.delete(cacheKey);
      }
    })();

    this.readInFlight.set(cacheKey, promise);
    return promise;
  }

  invalidatePostReads(postId: string | number): void {
    const prefix = `post:${String(postId)}:`;
    for (const key of Array.from(this.readCache.keys())) {
      if (key.startsWith(prefix)) this.readCache.delete(key);
    }
  }

  getReactions(postId: string | number, opts: { force?: boolean } = {}): Promise<ApiResponse> {
    return this.cachedGet(
      `post:${String(postId)}:reactions`,
      `${this.postsBase}/${encodeURIComponent(String(postId))}/reactions`,
      opts,
    );
  }

  async toggleReaction(postId: string | number, type = 'like'): Promise<ApiResponse> {
    const res = await this.request(`${this.postsBase}/${encodeURIComponent(String(postId))}/reactions`, {
      method: 'POST',
      body: JSON.stringify({ type }),
    });
    this.invalidatePostReads(postId);
    return res;
  }

  getComments(postId: string | number, opts: { force?: boolean } = {}): Promise<ApiResponse> {
    return this.cachedGet(
      `post:${String(postId)}:comments`,
      `${this.postsBase}/${encodeURIComponent(String(postId))}/comments`,
      opts,
    );
  }

  async createComment(
    postId: string | number,
    content: string,
    parentId: string | number | null = null,
  ): Promise<ApiResponse> {
    const res = await this.request(`${this.postsBase}/${encodeURIComponent(String(postId))}/comments`, {
      method: 'POST',
      body: JSON.stringify({ content, parent_id: parentId }),
    });
    this.invalidatePostReads(postId);
    return res;
  }

  createReport(payload: ReportPayload): Promise<ApiResponse> {
    return this.request(this.reportsBase, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  getAdminReports(status = ''): Promise<ApiResponse> {
    const qs = status ? `?status=${encodeURIComponent(status)}` : '';
    return this.request(`${this.reportsBase}/admin${qs}`);
  }

  handleAdminReport(reportId: string | number, payload: HandleReportPayload): Promise<ApiResponse> {
    return this.request(`${this.reportsBase}/admin/${encodeURIComponent(String(reportId))}/handle`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  }
}
