import { CommonModule, isPlatformBrowser } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, OnInit, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import {
  resolveApiOrigin,
  safeGetLocalStorage,
  safeRemoveLocalStorage,
} from '../../core/api-origin';

type PostStatusFilter = 'all' | 'published' | 'pending' | 'draft' | 'rejected';

interface PublicationRef {
  id: number | string;
  name: string;
  owner_id?: number | string | null;
}

interface MyPostItem {
  id: number | string;
  slug?: string;
  title?: string;
  content?: string;
  content_html?: string;
  status: 'published' | 'pending' | 'draft' | 'rejected';
  publication_id?: number | string | null;
  reject_reason?: string;
  rejection_reason?: string;
  views_count?: number;
  created_at?: string;
}

@Component({
  selector: 'app-my-posts-page',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <main class="flex-1 px-4 sm:px-8 py-6 max-w-5xl mx-auto w-full space-y-6 text-gray-200">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 class="text-2xl font-extrabold text-white tracking-tight flex items-center gap-2">
            <i class="fa-solid fa-newspaper text-substackOrange"></i>
            <span>Quản lý bài viết của tôi</span>
          </h1>
          <p class="text-xs text-gray-400 mt-1">
            Theo dõi trạng thái kiểm duyệt, chỉnh sửa bản nháp, gán Publication và xuất bản bài viết.
          </p>
        </div>
        <a
          routerLink="/post-editor"
          [queryParams]="{ new: 'true' }"
          class="bg-substackOrange hover:bg-substackOrangeHover text-white text-xs font-semibold px-5 py-2.5 rounded-xl transition shadow flex items-center gap-2 self-start sm:self-auto"
        >
          <i class="fa-solid fa-plus"></i>
          <span>Tạo bài viết mới</span>
        </a>
      </div>

      <div class="flex gap-2 border-b border-borderDark pb-2 overflow-x-auto text-xs font-semibold">
        @for (tab of statusTabs; track tab.key) {
          <button
            type="button"
            (click)="activeFilter.set(tab.key)"
            class="px-3.5 py-2 rounded-xl transition whitespace-nowrap"
            [class]="activeFilter() === tab.key ? 'bg-substackOrange text-white' : 'text-gray-400 hover:text-white'"
          >
            {{ tab.label }} ({{ statusCounts()[tab.key] }})
          </button>
        }
      </div>

      @if (loading()) {
        <div class="space-y-4 animate-pulse">
          <div class="bg-sidebarBg border border-borderDark rounded-2xl p-5 h-28"></div>
          <div class="bg-sidebarBg border border-borderDark rounded-2xl p-5 h-28"></div>
        </div>
      } @else if (errorMessage()) {
        <div class="bg-sidebarBg border border-rose-900/40 rounded-2xl p-8 text-center space-y-3">
          <i class="fa-solid fa-triangle-exclamation text-rose-500 text-3xl"></i>
          <h3 class="text-sm font-bold text-white">Không thể tải bài viết</h3>
          <p class="text-xs text-gray-400">{{ errorMessage() }}</p>
          <button type="button" (click)="fetchMyPosts()" class="bg-substackOrange text-white text-xs px-4 py-2 rounded-lg">
            Thử lại
          </button>
        </div>
      } @else if (filteredPosts().length === 0) {
        <div class="bg-sidebarBg border border-borderDark rounded-2xl p-10 text-center space-y-3">
          <div class="w-12 h-12 bg-borderDark/60 text-gray-500 rounded-full flex items-center justify-center mx-auto text-xl">
            <i class="fa-regular fa-newspaper"></i>
          </div>
          <h3 class="text-sm font-bold text-white">Không có bài viết nào ở trạng thái này</h3>
          <a
            routerLink="/post-editor"
            [queryParams]="{ new: 'true' }"
            class="inline-block mt-2 bg-substackOrange text-white text-xs font-semibold px-4 py-2 rounded-xl transition shadow"
          >
            Soạn bài mới
          </a>
        </div>
      } @else {
        <div class="space-y-4">
          @for (post of filteredPosts(); track post.id) {
            <article class="bg-sidebarBg border border-borderDark rounded-2xl p-4 sm:p-5 shadow-sm space-y-3 hover:border-gray-600 transition">
              <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div class="flex items-center flex-wrap gap-2">
                  <span class="px-2.5 py-1 text-[10px] font-bold rounded-lg border" [class]="statusBadgeClass(post.status)">
                    {{ statusLabel(post.status) }}
                  </span>
                  <span class="px-2.5 py-1 bg-cardBg border border-borderDark text-gray-300 text-[10px] font-semibold rounded-lg">
                    <i class="fa-solid fa-layer-group text-substackOrange mr-1"></i>{{ getPublicationName(post.publication_id) }}
                  </span>
                  <span class="text-[11px] text-gray-500">{{ formatDate(post.created_at) }}</span>
                </div>

                <div class="flex items-center flex-wrap gap-2 text-xs">
                  <select
                    [value]="post.publication_id ?? ''"
                    (change)="assignPublication(post.id, $any($event.target).value)"
                    class="px-2.5 py-1.5 bg-darkBg border border-borderDark rounded-lg text-gray-200 focus:outline-none focus:border-substackOrange"
                  >
                    <option value="">Không (Mặc định)</option>
                    @for (pub of myPublications(); track pub.id) {
                      <option [value]="pub.id">{{ pub.name }}</option>
                    }
                  </select>

                  @if (post.status === 'published') {
                    <a
                      [routerLink]="['/post-detail']"
                      [queryParams]="post.slug ? { slug: post.slug } : { id: post.id }"
                      class="px-3 py-1.5 bg-cardBg hover:bg-borderDark text-gray-300 rounded-lg border border-borderDark"
                    >
                      <i class="fa-regular fa-eye mr-1"></i> Xem
                    </a>
                  }

                  <a
                    [routerLink]="['/post-editor']"
                    [queryParams]="{ id: post.id }"
                    class="px-3 py-1.5 bg-cardBg hover:bg-borderDark text-gray-200 rounded-lg border border-borderDark font-medium"
                  >
                    <i class="fa-regular fa-pen-to-square mr-1"></i> Sửa
                  </a>

                  <button
                    type="button"
                    (click)="deletePost(post.id)"
                    class="px-3 py-1.5 bg-cardBg hover:bg-red-950/60 text-gray-400 hover:text-red-400 rounded-lg border border-borderDark transition"
                  >
                    <i class="fa-regular fa-trash-can mr-1"></i> Xóa
                  </button>
                </div>
              </div>

              <div>
                <h2 class="text-base sm:text-lg font-bold text-white hover:text-substackOrange transition">
                  @if (post.status === 'published') {
                    <a [routerLink]="['/post-detail']" [queryParams]="post.slug ? { slug: post.slug } : { id: post.id }">
                      {{ post.title || post.slug || '' }}
                    </a>
                  } @else {
                    <a [routerLink]="['/post-editor']" [queryParams]="{ id: post.id }">
                      {{ post.title || post.slug || '' }}
                    </a>
                  }
                </h2>
                <p class="text-xs text-gray-400 line-clamp-2 mt-1 leading-relaxed">{{ snippet(post) }}</p>
              </div>

              @if (post.status === 'rejected') {
                <div class="p-3.5 bg-rose-950/40 border border-rose-500/40 rounded-xl space-y-2 text-xs">
                  <div class="flex items-center gap-2 font-bold text-rose-300">
                    <i class="fa-solid fa-circle-exclamation text-rose-400"></i>
                    <span>Lý do bị từ chối</span>
                  </div>
                  <p class="text-gray-300 leading-relaxed italic">
                    {{ post.rejection_reason || post.reject_reason || 'Bài viết chưa đáp ứng tiêu chuẩn kiểm duyệt.' }}
                  </p>
                  <a
                    [routerLink]="['/post-editor']"
                    [queryParams]="{ id: post.id, resubmit: 'true' }"
                    class="inline-flex items-center gap-1.5 bg-rose-600 hover:bg-rose-700 text-white font-semibold px-3 py-1.5 rounded-lg text-xs shadow transition"
                  >
                    <i class="fa-solid fa-rotate-right"></i>
                    <span>Chỉnh sửa & gửi lại</span>
                  </a>
                </div>
              }

              <div class="flex items-center justify-between text-[11px] text-gray-500 pt-1 border-t border-borderDark">
                <span>Slug: <code class="text-gray-400">/{{ post.slug || '' }}</code></span>
                @if (post.status === 'published') {
                  <span><i class="fa-regular fa-eye mr-1"></i>{{ post.views_count || 0 }} lượt xem</span>
                }
              </div>
            </article>
          }
        </div>
      }

      @if (toast()) {
        <div class="fixed bottom-20 right-5 z-50 bg-cardBg border border-substackOrange/60 text-white text-xs font-semibold px-4 py-3 rounded-2xl shadow-2xl">
          {{ toast() }}
        </div>
      }
    </main>
  `,
})
export class MyPostsPage implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly apiOrigin = resolveApiOrigin();

  readonly statusTabs: Array<{ key: PostStatusFilter; label: string }> = [
    { key: 'all', label: 'Tất cả' },
    { key: 'published', label: 'Đã đăng' },
    { key: 'pending', label: 'Chờ duyệt' },
    { key: 'draft', label: 'Bản nháp' },
    { key: 'rejected', label: 'Bị từ chối' },
  ];

  readonly posts = signal<MyPostItem[]>([]);
  readonly publications = signal<PublicationRef[]>([]);
  readonly myPublications = signal<PublicationRef[]>([]);
  readonly activeFilter = signal<PostStatusFilter>('all');
  readonly loading = signal(false);
  readonly errorMessage = signal('');
  readonly toast = signal<string | null>(null);

  readonly statusCounts = computed(() => {
    const all = this.posts();
    return {
      all: all.length,
      published: all.filter((p) => p.status === 'published').length,
      pending: all.filter((p) => p.status === 'pending').length,
      draft: all.filter((p) => p.status === 'draft').length,
      rejected: all.filter((p) => p.status === 'rejected').length,
    };
  });

  readonly filteredPosts = computed(() => {
    const filter = this.activeFilter();
    return filter === 'all' ? this.posts() : this.posts().filter((p) => p.status === filter);
  });

  async ngOnInit(): Promise<void> {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }
    await Promise.all([this.loadPublications(), this.fetchMyPosts()]);
  }

  private notify(msg: string): void {
    this.toast.set(msg);
    setTimeout(() => {
      if (this.toast() === msg) this.toast.set(null);
    }, 2600);
  }

  formatDate(raw?: string): string {
    if (!raw) return '';
    const d = new Date(raw);
    return Number.isNaN(d.getTime()) ? raw : d.toLocaleDateString('vi-VN');
  }

  snippet(post: MyPostItem): string {
    return (post.content ?? post.content_html ?? '').replace(/<[^>]*>?/gm, '').trim();
  }

  statusLabel(status: MyPostItem['status']): string {
    const map: Record<MyPostItem['status'], string> = {
      published: 'Đã đăng',
      pending: 'Chờ duyệt',
      draft: 'Bản nháp',
      rejected: 'Bị từ chối',
    };
    return map[status] || status;
  }

  statusBadgeClass(status: MyPostItem['status']): string {
    const map: Record<MyPostItem['status'], string> = {
      published: 'bg-emerald-950/60 border-emerald-500/40 text-emerald-400',
      pending: 'bg-amber-950/60 border-amber-500/40 text-amber-400',
      draft: 'bg-gray-800 border-borderDark text-gray-300',
      rejected: 'bg-rose-950/60 border-rose-500/40 text-rose-400',
    };
    return map[status] || 'bg-cardBg border-borderDark text-gray-300';
  }

  getPublicationName(pubId?: number | string | null): string {
    if (pubId == null || pubId === '') return 'Không (Mặc định)';
    const found = this.publications().find((p) => String(p.id) === String(pubId));
    return found ? found.name : `Publication #${pubId}`;
  }

  async loadPublications(): Promise<void> {
    try {
      const res = await firstValueFrom(
        this.http.get<{ data?: PublicationRef[] } | PublicationRef[]>(`${this.apiOrigin}/api/publications`)
      );
      const list = Array.isArray(res) ? res : Array.isArray(res?.data) ? res.data : [];
      this.publications.set(list);

      let userId: string | number | null = null;
      try {
        const raw = safeGetLocalStorage('current_user') || safeGetLocalStorage('user');
        if (raw) userId = (JSON.parse(raw) as { id?: string | number })?.id ?? null;
      } catch {
        userId = null;
      }

      const owned =
        userId != null ? list.filter((p) => p.owner_id != null && String(p.owner_id) === String(userId)) : [];
      this.myPublications.set(owned.length > 0 ? owned : list.filter((p) => p.owner_id == null));
    } catch {
      this.publications.set([]);
      this.myPublications.set([]);
    }
  }

  async fetchMyPosts(): Promise<void> {
    this.loading.set(true);
    this.errorMessage.set('');
    try {
      const res = await firstValueFrom(this.http.get<{ data?: MyPostItem[] }>(`${this.apiOrigin}/posts/mine`));
      this.posts.set(Array.isArray(res?.data) ? res.data : []);
    } catch (err: unknown) {
      const status = (err as { status?: number })?.status;
      if (status === 401) {
        safeRemoveLocalStorage('auth_token');
        await this.router.navigate(['/login'], { queryParams: { redirect: '/my-posts' } });
        return;
      }
      this.posts.set([]);
      this.errorMessage.set('Không thể tải danh sách bài viết.');
    } finally {
      this.loading.set(false);
    }
  }

  async assignPublication(postId: number | string, pubIdRaw: string): Promise<void> {
    const pubId = pubIdRaw === '' ? null : Number(pubIdRaw);
    try {
      await firstValueFrom(
        this.http.patch(`${this.apiOrigin}/posts/${encodeURIComponent(String(postId))}`, { publication_id: pubId })
      );
      this.posts.set(this.posts().map((p) => (String(p.id) === String(postId) ? { ...p, publication_id: pubId } : p)));
      this.notify(pubId ? `Đã đưa bài vào "${this.getPublicationName(pubId)}".` : 'Đã gỡ bài khỏi Publication.');
    } catch {
      this.notify('Không thể cập nhật Publication.');
    }
  }

  async deletePost(postId: number | string): Promise<void> {
    try {
      await firstValueFrom(this.http.delete(`${this.apiOrigin}/posts/${encodeURIComponent(String(postId))}`));
      this.posts.set(this.posts().filter((p) => String(p.id) !== String(postId)));
      this.notify('Đã xóa bài viết.');
    } catch {
      this.notify('Không thể xóa bài viết.');
    }
  }
}
