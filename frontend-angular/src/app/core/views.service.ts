import { isPlatformBrowser } from '@angular/common';
import { Injectable, PLATFORM_ID, inject } from '@angular/core';
import { API_ORIGIN } from './api-origin.token';

export interface ViewablePost {
  id?: string | number;
  views_count?: number | string;
  view_count?: number | string;
  views?: number | string;
  viewsCount?: number | string;
  viewCount?: number | string;
  total_views?: number | string;
  stats?: {
    views_count?: number | string;
    view_count?: number | string;
    views?: number | string;
  };
  [key: string]: unknown;
}

const VIEW_KEYS = [
  'views_count',
  'view_count',
  'views',
  'viewsCount',
  'viewCount',
  'total_views',
] as const;

@Injectable({ providedIn: 'root' })
export class ViewsService {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly apiOrigin = inject(API_ORIGIN);

  getPostViews(post: ViewablePost | null | undefined): number {
    if (!post || typeof post !== 'object') return 0;

    for (const key of VIEW_KEYS) {
      const raw: unknown = post[key];
      if (raw !== undefined && raw !== null && String(raw).trim() !== '') {
        const n = Number(raw);
        if (!Number.isNaN(n)) return Math.max(0, n);
      }
    }

    const nested = post.stats?.views_count ?? post.stats?.view_count ?? post.stats?.views;
    if (nested !== undefined && nested !== null && String(nested).trim() !== '') {
      const n = Number(nested);
      if (!Number.isNaN(n)) return Math.max(0, n);
    }

    return 0;
  }

  applyServerViewCount(post: ViewablePost | null | undefined, serverViews: unknown): number {
    if (!post || serverViews === undefined || serverViews === null) return 0;
    const n = Number(serverViews);
    if (Number.isNaN(n)) return this.getPostViews(post);
    return Math.max(0, n);
  }

  async trackPostViewOnce(options: {
    apiBase?: string;
    post: ViewablePost | null | undefined;
    onUpdated?: (views: number) => void;
  }): Promise<number> {
    const { apiBase = this.apiOrigin, post, onUpdated } = options || {};
    if (!post || post.id === undefined || post.id === null) {
      return this.getPostViews(post);
    }

    const isBrowser = isPlatformBrowser(this.platformId);
    const dedupeKey = `viewed_post_${post.id}`;
    if (isBrowser) {
      try {
        if (sessionStorage.getItem(dedupeKey)) {
          return this.getPostViews(post);
        }
      } catch {
        // Bỏ qua lỗi truy cập sessionStorage
      }
    }

    const base = String(apiBase || this.apiOrigin).replace(/\/+$/, '');
    const url = `${base}/api/posts/${encodeURIComponent(String(post.id))}/view`;

    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        cache: 'no-store',
      });
      if (!res.ok) return this.getPostViews(post);

      const data = (await res.json().catch(() => ({}))) as Record<string, any>;
      const nextViews =
        data?.['views_count'] ??
        data?.['view_count'] ??
        data?.['data']?.['views_count'] ??
        data?.['data']?.['view_count'] ??
        this.getPostViews(post) + 1;

      const finalViews = this.applyServerViewCount(post, nextViews);
      if (isBrowser) {
        try {
          sessionStorage.setItem(dedupeKey, '1');
        } catch {
          // Bỏ qua lỗi ghi sessionStorage
        }
      }
      onUpdated?.(finalViews);
      return finalViews;
    } catch {
      return this.getPostViews(post);
    }
  }
}
