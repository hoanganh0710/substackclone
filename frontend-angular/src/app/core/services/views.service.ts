import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';

const VIEW_KEYS = [
  'views_count',
  'view_count',
  'views',
  'viewsCount',
  'viewCount',
  'total_views',
];

@Injectable({ providedIn: 'root' })
export class ViewsService {
  private readonly http = inject(HttpClient);
  private readonly apiOrigin = environment.apiOrigin.replace(/\/+$/, '');

  getPostViews(post: any): number {
    if (!post || typeof post !== 'object') return 0;

    for (const key of VIEW_KEYS) {
      if (post[key] !== undefined && post[key] !== null && post[key] !== '') {
        const n = Number(post[key]);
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

  applyServerViewCount(post: any, serverViews: unknown): number {
    if (!post || serverViews === undefined || serverViews === null) {
      return this.getPostViews(post);
    }
    const n = Number(serverViews);
    if (Number.isNaN(n)) return this.getPostViews(post);
    const safe = Math.max(0, n);
    post.views_count = safe;
    post.view_count = safe;
    return safe;
  }

  async trackPostViewOnce(post: any, onUpdated?: (views: number) => void): Promise<number> {
    if (!post || post.id === undefined || post.id === null) {
      return this.getPostViews(post);
    }

    const dedupeKey = `viewed_post_${post.id}`;
    if (sessionStorage.getItem(dedupeKey)) {
      return this.getPostViews(post);
    }

    try {
      const data = await firstValueFrom(
        this.http.post<any>(`${this.apiOrigin}/posts/${encodeURIComponent(String(post.id))}/view`, {})
      );
      const nextViews =
        data?.views_count ??
        data?.view_count ??
        data?.data?.views_count ??
        data?.data?.view_count ??
        this.getPostViews(post) + 1;

      const finalViews = this.applyServerViewCount(post, nextViews);
      sessionStorage.setItem(dedupeKey, '1');
      if (onUpdated) onUpdated(finalViews);
      return finalViews;
    } catch {
      return this.getPostViews(post);
    }
  }
}