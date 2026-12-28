import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';

interface SearchPost {
  id: string | number;
  slug: string;
  title: string;
  content?: string;
  content_html?: string;
  views_count?: number;
  published_at?: string;
  created_at?: string;
  category_id?: number | string;
  category?: { id?: number | string; name?: string; slug?: string };
  tags?: Array<{ id?: number | string; name?: string; slug?: string }>;
  author?: { display_name?: string; handle?: string };
}

@Component({
  selector: 'app-search-page',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <main class="flex-1 min-w-0 px-4 sm:px-8 py-6 max-w-6xl w-full space-y-5 text-gray-200">
      <div>
        <h1 class="text-2xl sm:text-3xl font-extrabold text-white mb-1.5">Tìm kiếm & Khám phá</h1>
        <p class="text-xs sm:text-sm text-gray-400">Tìm kiếm bài viết theo từ khóa, tác giả và các thẻ chủ đề (tags).</p>
      </div>

      <div class="relative">
        <input
          type="text"
          [(ngModel)]="queryDraft"
          (ngModelChange)="querySignal.set($event)"
          placeholder="Nhập từ khóa tìm kiếm (tiêu đề, nội dung, tên tác giả)..."
          class="w-full bg-sidebarBg border border-borderDark focus:border-substackOrange rounded-2xl px-4 py-3 text-sm text-white"
        />
      </div>

      <div class="flex flex-wrap items-center justify-between gap-3 border-b border-borderDark pb-3 text-xs">
        <span class="text-gray-400">Hiển thị {{ filteredPosts().length }} bài viết</span>
        <select
          [(ngModel)]="sortDraft"
          (ngModelChange)="sortSignal.set($event)"
          class="bg-cardBg border border-borderDark rounded-lg px-2.5 py-1 text-gray-300"
        >
          <option value="newest">Mới nhất</option>
          <option value="popular">Đọc nhiều nhất</option>
        </select>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        @for (post of filteredPosts(); track post.id) {
          <article class="bg-sidebarBg border border-borderDark rounded-2xl p-5 space-y-2.5">
            <div class="text-xs text-gray-400 flex items-center gap-2">
              <span class="font-bold text-white">{{ post.author?.display_name || 'Tác giả' }}</span>
              <span>•</span>
              <span>{{ post.views_count || 0 }} lượt xem</span>
            </div>
            <a [routerLink]="['/post-detail']" [queryParams]="{ slug: post.slug }" class="block group">
              <h3 class="text-base font-bold text-white group-hover:text-substackOrange transition line-clamp-2">{{ post.title }}</h3>
              <p class="text-xs text-gray-300 line-clamp-3 mt-1">{{ excerpt(post) }}</p>
            </a>
          </article>
        } @empty {
          <div class="col-span-full bg-sidebarBg border border-borderDark rounded-2xl p-10 text-center text-xs text-gray-400">
            Không tìm thấy bài viết phù hợp.
          </div>
        }
      </div>
    </main>
  `,
})
export class SearchPage implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly route = inject(ActivatedRoute);
  private readonly apiOrigin = (environment.apiOrigin || 'http://localhost:3000').replace(/\/+$/, '');

  readonly posts = signal<SearchPost[]>([]);
  readonly querySignal = signal('');
  readonly tagSignal = signal('');
  readonly sortSignal = signal<'newest' | 'popular'>('newest');

  queryDraft = '';
  sortDraft: 'newest' | 'popular' = 'newest';

  readonly filteredPosts = computed(() => {
    const q = this.querySignal().trim().toLowerCase();
    const tag = this.tagSignal().trim().toLowerCase();
    const sort = this.sortSignal();

    const list = this.posts().filter((p) => {
      if (tag) {
        const hasTag = (p.tags || []).some((t) => (t.slug || t.name || '').toLowerCase() === tag);
        if (!hasTag) return false;
      }
      if (!q) return true;
      const body = this.excerpt(p).toLowerCase();
      return (
        (p.title || '').toLowerCase().includes(q) ||
        body.includes(q) ||
        (p.author?.display_name || '').toLowerCase().includes(q)
      );
    });

    return [...list].sort((a, b) =>
      sort === 'popular'
        ? (b.views_count || 0) - (a.views_count || 0)
        : new Date(b.published_at || b.created_at || 0).getTime() - new Date(a.published_at || a.created_at || 0).getTime()
    );
  });

  async ngOnInit(): Promise<void> {
    const qp = this.route.snapshot.queryParamMap;
    this.queryDraft = qp.get('q') || '';
    this.querySignal.set(this.queryDraft);
    this.tagSignal.set(qp.get('tag') || '');
    const sort = qp.get('sort') === 'popular' ? 'popular' : 'newest';
    this.sortDraft = sort;
    this.sortSignal.set(sort);

    try {
      const res = await firstValueFrom(this.http.get<{ data?: SearchPost[] }>(`${this.apiOrigin}/posts`));
      this.posts.set(Array.isArray(res?.data) ? res.data : []);
    } catch {
      this.posts.set([]);
    }
  }

  excerpt(post: SearchPost): string {
    return (post.content_html || post.content || '').replace(/<[^>]*>/g, ' ').trim();
  }
}
