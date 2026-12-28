import { isPlatformBrowser } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Injectable, PLATFORM_ID, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';

export interface PostViewable {
  id?: number | string;
  views_count?: number | string | null;
  view_count?: number | string | null;
  views?: number | string | null;
  viewsCount?: number | string | null;
  viewCount?: number | string | null;
  total_views?: number | string | null;
  stats?: {
    views_count?: number | string | null;
    view_count?: number | string | null;
    views?: number | string | null;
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
  private readonly http = inject(HttpClient);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly apiOrigin = environment.apiOrigin.replace(/\/+$/, '');

  private get isBrowser(): boolean {
    return isPlatformBrowser(this.platformId);
  }

  getPostViews(post: PostViewable | null | undefined): number {
    if (!post || typeof post !== 'object') return 0;

    for (const key of VIEW_KEYS) {
      const val = post[key];
      if (val !== undefined && val !== null && val !== '') {
        const n = Number(val);
        if (!Number.isNaN(n)) return Math.max(0, n);
      }
    }

    const nested = post.stats?.views_count ?? post.stats?.view_count ?? post.stats?.views;
    if (nested !== undefined && nested !== null) {
      const n = Number(nested);
      if (!Number.isNaN(n)) return Math.max(0, n);
    }
    return 0;
  }

  applyServerViewCount(post: PostViewable, serverViews: unknown): number {
    if (serverViews === undefined || serverViews === null) return this.getPostViews(post);
    const n = Number(serverViews);
    if (Number.isNaN(n)) return this.getPostViews(post);
    const safe = Math.max(0, n);
    post.views_count = safe;
    post.view_count = safe;
    return safe;
  }

  async trackPostViewOnce(
    post: PostViewable | null | undefined,
    onUpdated?: (views: number) => void,
  ): Promise<number> {
    if (!post || post.id === undefined || post.id === null) {
      return this.getPostViews(post);
    }
    if (!this.isBrowser) {
      return this.getPostViews(post);
    }

    const dedupeKey = `viewed_post_${post.id}`;
    try {
      if (sessionStorage.getItem(dedupeKey)) {
        return this.getPostViews(post);
      }
    } catch {
      // Bỏ qua lỗi sessionStorage
    }

    const url = `${this.apiOrigin}/api/posts/${encodeURIComponent(String(post.id))}/view`;
    try {
      const res = await firstValueFrom(
        this.http.post<{
          views_count?: number;
          view_count?: number;
          data?: { views_count?: number; view_count?: number };
        }>(url, {}),
      );

      const nextViews =
        res?.views_count ??
        res?.view_count ??
        res?.data?.views_count ??
        res?.data?.view_count ??
        this.getPostViews(post) + 1;

      const finalViews = this.applyServerViewCount(post, nextViews);
      try {
        sessionStorage.setItem(dedupeKey, '1');
      } catch {
        // Bỏ qua lỗi quota
      }
      onUpdated?.(finalViews);
      return finalViews;
    } catch {
      return this.getPostViews(post);
    }
  }
}
