import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';
import { AuthService } from './auth.service';
import { I18nService } from './i18n.service';

export interface PostItem {
  id: number | string;
  title?: string;
  content_html?: string;
  excerpt?: string;
  status?: string;
  lang?: string;
  views_count?: number;
  view_count?: number;
  [key: string]: unknown;
}

export interface PostsListResponse<T = PostItem> {
  success?: boolean;
  message?: string;
  data?: T[];
  posts?: T[];
  [key: string]: unknown;
}

export interface FeedQueryOptions {
  feed?: string;
  q?: string;
  seen?: Array<number | string>;
  lang?: string;
  strictLang?: boolean;
}

export interface PublishedQueryOptions {
  q?: string;
  lang?: string;
  strictLang?: boolean;
}

@Injectable({ providedIn: 'root' })
export class PostsService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly i18n = inject(I18nService);
  private readonly apiOrigin = environment.apiOrigin.replace(/\/+$/, '');
  private readonly baseUrl = `${this.apiOrigin}/api/posts`;

  private buildActorHeaders(): Record<string, string> {
    const headers: Record<string, string> = {};
    const user = this.auth.getUser();
    const role = this.auth.getRole();
    if (user?.id != null && String(user.id).trim() !== '') {
      headers['x-user-id'] = String(user.id);
    }
    if (role && role !== 'guest') {
      headers['x-user-role'] = role;
    }
    return headers;
  }

  private resolveLang(explicitLang?: string): string {
    const raw = explicitLang || this.i18n.getCurrentLang() || 'vi';
    return String(raw).toLowerCase().slice(0, 2);
  }

  private async request<T>(
    method: 'GET' | 'POST' | 'PATCH' | 'DELETE',
    path: string,
    options: { body?: unknown; params?: HttpParams; noStore?: boolean } = {},
  ): Promise<T> {
    const url = `${this.baseUrl}${path}`;
    const headers: Record<string, string> = {
      ...this.buildActorHeaders(),
    };
    if (options.noStore) {
      headers['Cache-Control'] = 'no-store';
      headers['Pragma'] = 'no-cache';
    }

    const obs$ =
      method === 'GET'
        ? this.http.get<T>(url, { headers, params: options.params })
        : method === 'POST'
          ? this.http.post<T>(url, options.body ?? {}, { headers, params: options.params })
          : method === 'PATCH'
            ? this.http.patch<T>(url, options.body ?? {}, { headers, params: options.params })
            : this.http.delete<T>(url, { headers, params: options.params });

    const data = await firstValueFrom(obs$);
    if (
      data &&
      typeof data === 'object' &&
      'success' in data &&
      (data as { success?: boolean }).success === false
    ) {
      const msg = (data as { message?: string }).message || 'Yêu cầu bài viết thất bại.';
      throw new Error(msg);
    }
    return data;
  }

  getFeed(options: FeedQueryOptions = {}): Promise<PostsListResponse> {
    const {
      feed = 'for_you',
      q = '',
      seen = [],
      lang,
      strictLang = true,
    } = options;

    let params = new HttpParams();
    if (feed) params = params.set('feed', feed);
    if (q) params = params.set('q', q);
    if (Array.isArray(seen) && seen.length > 0) {
      params = params.set('seen', seen.map(String).join(','));
    }
    params = params.set('lang', this.resolveLang(lang));
    params = params.set('strict_lang', strictLang ? '1' : '0');

    return this.request<PostsListResponse>('GET', '', { params, noStore: true });
  }

  getPublished(options: PublishedQueryOptions = {}): Promise<PostsListResponse> {
    const { q = '', lang, strictLang = true } = options;
    let params = new HttpParams();
    if (q) params = params.set('q', q);
    params = params.set('lang', this.resolveLang(lang));
    params = params.set('strict_lang', strictLang ? '1' : '0');

    return this.request<PostsListResponse>('GET', '', { params, noStore: true });
  }

  createPost<T = unknown>(payload: Record<string, unknown>): Promise<T> {
    return this.request<T>('POST', '', { body: payload });
  }

  updatePost<T = unknown>(id: number | string, payload: Record<string, unknown>): Promise<T> {
    return this.request<T>('PATCH', `/${encodeURIComponent(String(id))}`, { body: payload });
  }

  deletePost<T = unknown>(id: number | string): Promise<T> {
    return this.request<T>('DELETE', `/${encodeURIComponent(String(id))}`);
  }

  deleteComment<T = unknown>(postId: number | string, commentId: number | string): Promise<T> {
    return this.request<T>(
      'DELETE',
      `/${encodeURIComponent(String(postId))}/comments/${encodeURIComponent(String(commentId))}`,
    );
  }

  getMine<T = PostsListResponse>(status = ''): Promise<T> {
    const params = status ? new HttpParams().set('status', status) : undefined;
    return this.request<T>('GET', '/mine', { params });
  }

  getAdminReview<T = PostsListResponse>(status = 'pending'): Promise<T> {
    const params = status ? new HttpParams().set('status', status) : undefined;
    return this.request<T>('GET', '/admin/review', { params });
  }

  approvePost<T = unknown>(id: number | string): Promise<T> {
    return this.request<T>('PATCH', `/${encodeURIComponent(String(id))}/approve`);
  }

  rejectPost<T = unknown>(id: number | string, rejectionReason: string): Promise<T> {
    return this.request<T>('PATCH', `/${encodeURIComponent(String(id))}/reject`, {
      body: {
        rejection_reason: rejectionReason,
        reject_reason: rejectionReason,
      },
    });
  }
}
