import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';

interface CategoryItem {
  id: number | string;
  slug: string;
  name: string;
  description?: string;
}

interface TrendingPost {
  id: number | string;
  slug: string;
  title: string;
  content?: string;
  content_html?: string;
  views_count?: number;
  category_id?: number | string;
  category?: { slug?: string; name?: string };
  author?: { display_name?: string; handle?: string };
}

@Component({
  selector: 'app-tag-page',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <main class="flex-1 min-w-0 px-4 sm:px-8 py-6 max-w-5xl w-full space-y-6 text-gray-200">
      <div class="bg-sidebarBg border border-borderDark rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 class="text-2xl font-extrabold text-white">{{ activeCategoryName() }}</h1>
          <p class="text-xs text-gray-400 mt-1">Bảng xếp hạng bài viết nổi bật theo lượt xem, lọc theo lĩnh vực.</p>
        </div>
        <span class="bg-darkBg border border-borderDark px-3 py-1.5 rounded-xl text-xs font-semibold text-gray-300">
          {{ filteredPosts().length }} bài viết
        </span>
      </div>

      <div class="flex flex-wrap gap-2 text-xs">
        <button
          type="button"
          (click)="selectedSlug.set(null)"
          class="px-3.5 py-1.5 rounded-full border font-semibold"
          [class]="selectedSlug() === null ? 'bg-substackOrange text-white border-substackOrange' : 'bg-cardBg text-gray-300 border-borderDark'"
        >
          Tất cả lĩnh vực
        </button>
        @for (cat of categories(); track cat.slug) {
          <button
            type="button"
            (click)="selectedSlug.set(cat.slug)"
            class="px-3.5 py-1.5 rounded-full border font-semibold"
            [class]="selectedSlug() === cat.slug ? 'bg-substackOrange text-white border-substackOrange' : 'bg-cardBg text-gray-300 border-borderDark'"
          >
            {{ cat.name }}
          </button>
        }
      </div>

      <div class="space-y-4">
        @for (post of filteredPosts(); track post.id; let i = $index) {
          <article class="bg-sidebarBg border border-borderDark rounded-2xl p-5 space-y-2.5">
            <div class="flex items-center justify-between text-xs text-gray-400">
              <div class="flex items-center gap-2">
                <span class="w-6 h-6 rounded-lg bg-substackOrange/15 text-substackOrange font-extrabold flex items-center justify-center">#{{ i + 1 }}</span>
                <span class="font-bold text-white">{{ post.author?.display_name || 'Tác giả' }}</span>
              </div>
              <span>{{ post.views_count || 0 }} lượt xem</span>
            </div>
            <a [routerLink]="['/post-detail']" [queryParams]="{ slug: post.slug }" class="block group">
              <h3 class="text-base font-bold text-white group-hover:text-substackOrange transition">{{ post.title }}</h3>
              <p class="text-xs text-gray-300 line-clamp-2 mt-1">{{ excerpt(post) }}</p>
            </a>
          </article>
        }
      </div>
    </main>
  `,
})
export class TagPage implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly route = inject(ActivatedRoute);
  private readonly apiOrigin = (environment.apiOrigin || 'http://localhost:3000').replace(/\/+$/, '');

  readonly categories = signal<CategoryItem[]>([]);
  readonly posts = signal<TrendingPost[]>([]);
  readonly selectedSlug = signal<string | null>(null);

  readonly activeCategoryName = computed(() => {
    const slug = this.selectedSlug();
    if (!slug) return 'Xu hướng nổi bật';
    return this.categories().find((c) => c.slug === slug)?.name || slug;
  });

  readonly filteredPosts = computed(() => {
    const slug = this.selectedSlug();
    const list = slug
      ? this.posts().filter((p) => (p.category?.slug || '') === slug)
      : this.posts();
    return [...list].sort((a, b) => (b.views_count || 0) - (a.views_count || 0));
  });

  async ngOnInit(): Promise<void> {
    const qp = this.route.snapshot.queryParamMap;
    const cat = qp.get('category') || qp.get('slug');
    if (cat && cat !== 'trending') this.selectedSlug.set(cat);

    try {
      const [catsRes, postsRes] = await Promise.all([
        firstValueFrom(this.http.get<{ data?: CategoryItem[] }>(`${this.apiOrigin}/api/categories`)),
        firstValueFrom(this.http.get<{ data?: TrendingPost[] }>(`${this.apiOrigin}/posts/trending`)),
      ]);
      this.categories.set(Array.isArray(catsRes?.data) ? catsRes.data : []);
      this.posts.set(Array.isArray(postsRes?.data) ? postsRes.data : []);
    } catch {
      this.categories.set([]);
      this.posts.set([]);
    }
  }

  excerpt(post: TrendingPost): string {
    return (post.content_html || post.content || '').replace(/<[^>]*>/g, ' ').trim();
  }
}
