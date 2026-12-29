import { CommonModule, isPlatformBrowser } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, OnInit, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { API_ORIGIN } from '../../core/api-origin.token';
import { AuthSessionService } from '../../core/auth-session.service';
import { I18nService } from '../../core/i18n.service';
import { LayoutStateService } from '../../core/layout-state.service';
import { SanitizeService } from '../../core/sanitize.service';
import { ToastService } from '../../core/toast.service';
import { TranslatePipe } from '../../core/translate.pipe';

interface PublicationItem {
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
  status: 'published' | 'pending' | 'draft' | 'rejected' | string;
  publication_id?: number | string | null;
  reject_reason?: string;
  rejection_reason?: string;
  views_count?: number;
  created_at?: string;
}

type StatusFilter = 'all' | 'published' | 'pending' | 'draft' | 'rejected';

@Component({
  selector: 'app-my-posts',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, TranslatePipe],
  template: `
    <main class="flex-1 px-4 sm:px-8 py-6 max-w-5xl mx-auto w-full space-y-6">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 class="text-2xl font-extrabold text-white tracking-tight flex items-center space-x-2">
            <i class="fa-solid fa-newspaper text-substackOrange"></i>
            <span>{{ 'myPosts.heading' | t:undefined:'Quản lý bài viết của tôi' }}</span>
          </h1>
          <p class="text-xs text-gray-400 mt-1">
            {{ 'myPosts.heading_desc' | t:undefined:'Theo dõi trạng thái kiểm duyệt, chỉnh sửa bản nháp, gán Publication và xuất bản các bài viết.' }}
          </p>
        </div>
        <a
          routerLink="/post-editor"
          [queryParams]="{ new: 'true' }"
          class="bg-substackOrange hover:bg-substackOrangeHover text-white text-xs font-semibold px-5 py-2.5 rounded-xl transition shadow flex items-center space-x-2 self-start sm:self-auto"
        >
          <i class="fa-solid fa-plus"></i>
          <span>{{ 'myPosts.create' | t:undefined:'Tạo bài viết mới' }}</span>
        </a>
      </div>

      <!-- Status Tabs -->
      <div class="flex space-x-2 border-b border-borderDark pb-2 overflow-x-auto text-xs font-semibold">
        @for (tab of statusTabs; track tab.key) {
          <button
            type="button"
            (click)="statusFilter.set(tab.key)"
            class="px-3.5 py-2 rounded-xl transition whitespace-nowrap"
            [class.bg-substackOrange]="statusFilter() === tab.key"
            [class.text-white]="statusFilter() === tab.key"
            [class.text-gray-400]="statusFilter() !== tab.key"
            [class.hover:text-white]="statusFilter() !== tab.key"
          >
            {{ tab.label | t:undefined:tab.fallback }} ({{ statusCounts()[tab.key] }})
          </button>
        }
      </div>

      <!-- List -->
      @if (loading()) {
        <div class="space-y-4">
          @for (_ of [1, 2, 3]; track $index) {
            <div class="bg-sidebarBg border border-borderDark rounded-2xl p-5 space-y-3 animate-pulse">
              <div class="w-2/3 h-5 bg-borderDark rounded"></div>
              <div class="w-full h-10 bg-borderDark rounded"></div>
            </div>
          }
        </div>
      } @else if (loadError()) {
        <div class="bg-sidebarBg border border-rose-900/40 rounded-2xl p-8 text-center space-y-3">
          <i class="fa-solid fa-triangle-exclamation text-rose-500 text-3xl"></i>
          <h3 class="text-sm font-bold text-white">{{ 'myPosts.error_title' | t:undefined:'Không thể tải bài viết' }}</h3>
          <p class="text-xs text-gray-400">{{ loadError() }}</p>
          <button type="button" (click)="fetchMyPosts()" class="bg-substackOrange text-white text-xs px-4 py-2 rounded-lg">
            {{ 'common.retry' | t:undefined:'Thử lại' }}
          </button>
        </div>
      } @else if (filteredPosts().length === 0) {
        <div class="bg-sidebarBg border border-borderDark rounded-2xl p-10 text-center space-y-3">
          <div class="w-12 h-12 bg-borderDark/60 text-gray-500 rounded-full flex items-center justify-center mx-auto text-xl">
            <i class="fa-regular fa-newspaper"></i>
          </div>
          <h3 class="text-sm font-bold text-white">{{ 'myPosts.empty_filter_title' | t:undefined:'Không có bài viết nào' }}</h3>
          <p class="text-xs text-gray-400 max-w-sm mx-auto">
            {{ 'myPosts.empty_filter_desc' | t:undefined:'Bạn chưa có bài viết nào ở trạng thái này.' }}
          </p>
          <a
            routerLink="/post-editor"
            [queryParams]="{ new: 'true' }"
            class="inline-block mt-2 bg-substackOrange text-white text-xs font-semibold px-4 py-2 rounded-xl transition shadow"
          >
            {{ 'myPosts.empty_cta' | t:undefined:'Viết bài đầu tiên' }}
          </a>
        </div>
      } @else {
        <div class="space-y-4">
          @for (post of filteredPosts(); track post.id) {
            <div class="bg-sidebarBg border border-borderDark rounded-2xl p-4 sm:p-5 shadow-sm space-y-3 hover:border-gray-600 transition">
              <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div class="flex items-center flex-wrap gap-2">
                  @if (post.status === 'published') {
                    <span class="px-2.5 py-1 bg-emerald-950/60 border border-emerald-500/40 text-emerald-400 text-[10px] font-bold rounded-lg flex items-center space-x-1">
                      <i class="fa-solid fa-circle-check"></i><span>{{ 'myPosts.status_published' | t:undefined:'Đã đăng' }}</span>
                    </span>
                  } @else if (post.status === 'pending') {
                    <span class="px-2.5 py-1 bg-amber-950/60 border border-amber-500/40 text-amber-400 text-[10px] font-bold rounded-lg flex items-center space-x-1">
                      <i class="fa-solid fa-clock"></i><span>{{ 'myPosts.status_pending' | t:undefined:'Chờ duyệt' }}</span>
                    </span>
                  } @else if (post.status === 'draft') {
                    <span class="px-2.5 py-1 bg-gray-800 border border-borderDark text-gray-300 text-[10px] font-bold rounded-lg flex items-center space-x-1">
                      <i class="fa-regular fa-file-lines"></i><span>{{ 'myPosts.status_draft' | t:undefined:'Bản nháp' }}</span>
                    </span>
                  } @else if (post.status === 'rejected') {
                    <span class="px-2.5 py-1 bg-rose-950/60 border border-rose-500/40 text-rose-400 text-[10px] font-bold rounded-lg flex items-center space-x-1">
                      <i class="fa-solid fa-ban"></i><span>{{ 'myPosts.status_rejected' | t:undefined:'Bị từ chối' }}</span>
                    </span>
                  }

                  <span class="px-2.5 py-1 bg-cardBg border border-borderDark text-gray-300 text-[10px] font-semibold rounded-lg">
                    <i class="fa-solid fa-layer-group text-substackOrange mr-1"></i>{{ getPublicationName(post.publication_id) }}
                  </span>
                  <span class="text-[11px] text-gray-500">
                    {{ 'myPosts.created_at' | t:undefined:'Ngày tạo' }}: {{ layout.formatDate(post.created_at) }}
                  </span>
                </div>

                <div class="flex items-center flex-wrap gap-2 text-xs">
                  <select
                    [ngModel]="post.publication_id ?? ''"
                    (ngModelChange)="assignPostPublication(post.id, $event)"
                    class="px-2.5 py-1.5 bg-darkBg border border-borderDark rounded-lg text-gray-200 focus:outline-none focus:border-substackOrange"
                    title="Đưa bài vào Publication"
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
                      <i class="fa-regular fa-eye mr-1"></i>{{ 'myPosts.view' | t:undefined:'Xem' }}
                    </a>
                  }

                  <a
                    [routerLink]="['/post-editor']"
                    [queryParams]="{ id: post.id }"
                    class="px-3 py-1.5 bg-cardBg hover:bg-borderDark text-gray-200 rounded-lg border border-borderDark font-medium"
                  >
                    <i class="fa-regular fa-pen-to-square mr-1"></i>{{ 'myPosts.edit' | t:undefined:'Sửa' }}
                  </a>

                  <button
                    type="button"
                    (click)="deleteMyPost(post)"
                    class="px-3 py-1.5 bg-cardBg hover:bg-red-950/60 text-gray-400 hover:text-red-400 rounded-lg border border-borderDark transition"
                  >
                    <i class="fa-regular fa-trash-can mr-1"></i>{{ 'myPosts.delete' | t:undefined:'Xóa' }}
                  </button>
                </div>
              </div>

              <div>
                <h2 class="text-base sm:text-lg font-bold text-white hover:text-substackOrange transition">
                  <a
                    [routerLink]="post.status === 'published' ? ['/post-detail'] : ['/post-editor']"
                    [queryParams]="post.status === 'published' ? (post.slug ? { slug: post.slug } : { id: post.id }) : { id: post.id }"
                  >
                    {{ post.title || post.slug || '' }}
                  </a>
                </h2>
                <p class="text-xs text-gray-400 line-clamp-2 mt-1 leading-relaxed">
                  {{ sanitizer.text(post.content || post.content_html || '') }}
                </p>
              </div>

              @if (post.status === 'rejected') {
                <div class="p-3.5 bg-rose-950/40 border border-rose-500/40 rounded-xl space-y-2 text-xs">
                  <div class="flex items-center space-x-2 font-bold text-rose-300">
                    <i class="fa-solid fa-circle-exclamation text-rose-400"></i>
                    <span>{{ 'myPosts.reject_reason' | t:undefined:'Lý do từ chối' }}</span>
                  </div>
                  <p class="text-gray-300 leading-relaxed italic">
                    {{ post.reject_reason || post.rejection_reason || ('myPosts.reject_default' | t:undefined:'Bài viết chưa đáp ứng tiêu chuẩn nội dung.') }}
                  </p>
                  <div class="pt-1">
                    <a
                      [routerLink]="['/post-editor']"
                      [queryParams]="{ id: post.id, resubmit: 'true' }"
                      class="inline-flex items-center space-x-1.5 bg-rose-600 hover:bg-rose-700 text-white font-semibold px-3 py-1.5 rounded-lg text-xs shadow transition"
                    >
                      <i class="fa-solid fa-rotate-right"></i>
                      <span>{{ 'myPosts.resubmit' | t:undefined:'Chỉnh sửa & Gửi duyệt lại' }}</span>
                    </a>
                  </div>
                </div>
              }

              <div class="flex items-center justify-between text-[11px] text-gray-500 pt-1 border-t border-borderDark">
                <span>{{ 'myPosts.slug_label' | t:undefined:'Slug' }}: <code class="text-gray-400">/{{ post.slug || '' }}</code></span>
                @if (post.status === 'published') {
                  <span><i class="fa-regular fa-eye mr-1"></i>{{ layout.formatNumber(post.views_count || 0) }} lượt xem</span>
                }
              </div>
            </div>
          }
        </div>
      }
    </main>
  `,
})
export class MyPostsComponent implements OnInit {
  readonly layout = inject(LayoutStateService);
  readonly sanitizer = inject(SanitizeService);
  private readonly session = inject(AuthSessionService);
  private readonly http = inject(HttpClient);
  private readonly toast = inject(ToastService);
  private readonly i18n = inject(I18nService);
  private readonly router = inject(Router);
  private readonly apiOrigin = inject(API_ORIGIN);
  private readonly platformId = inject(PLATFORM_ID);

  readonly statusTabs: Array<{ key: StatusFilter; label: string; fallback: string }> = [
    { key: 'all', label: 'myPosts.tab_all', fallback: 'Tất cả' },
    { key: 'published', label: 'myPosts.tab_published', fallback: 'Đã đăng' },
    { key: 'pending', label: 'myPosts.tab_pending', fallback: 'Chờ duyệt' },
    { key: 'draft', label: 'myPosts.tab_draft', fallback: 'Bản nháp' },
    { key: 'rejected', label: 'myPosts.tab_rejected', fallback: 'Bị từ chối' },
  ];

  readonly statusFilter = signal<StatusFilter>('all');
  readonly myPosts = signal<MyPostItem[]>([]);
  readonly allPublications = signal<PublicationItem[]>([]);
  readonly myPublications = signal<PublicationItem[]>([]);
  readonly loading = signal(false);
  readonly loadError = signal('');

  readonly statusCounts = computed(() => {
    const list = this.myPosts();
    return {
      all: list.length,
      published: list.filter((p) => p.status === 'published').length,
      pending: list.filter((p) => p.status === 'pending').length,
      draft: list.filter((p) => p.status === 'draft').length,
      rejected: list.filter((p) => p.status === 'rejected').length,
    };
  });

  readonly filteredPosts = computed(() => {
    const filter = this.statusFilter();
    const list = this.myPosts();
    return filter === 'all' ? list : list.filter((p) => p.status === filter);
  });

  ngOnInit(): void {
    if (!isPlatformBrowser(this.platformId)) return;
    void Promise.all([this.loadMyPublications(), this.fetchMyPosts()]);
  }

  private async loadMyPublications(): Promise<void> {
    const me = this.layout.currentUser();
    try {
      const res = await firstValueFrom(
        this.http.get<any>(`${this.apiOrigin}/api/publications`, {
          headers: this.session.buildHeaders(false),
        }),
      );
      const list: PublicationItem[] = Array.isArray(res) ? res : Array.isArray(res?.data) ? res.data : [];
      this.allPublications.set(list);
      if (!me) {
        this.myPublications.set([]);
        return;
      }
      const owned = list.filter((p) => p.owner_id != null && String(p.owner_id) === String(me.id));
      this.myPublications.set(owned.length > 0 ? owned : list.filter((p) => p.owner_id == null));
    } catch {
      this.allPublications.set([]);
      this.myPublications.set([]);
    }
  }

  getPublicationName(pubId: number | string | null | undefined): string {
    if (pubId == null || pubId === '') return 'Không (Mặc định)';
    const found = this.allPublications().find((p) => String(p.id) === String(pubId));
    return found ? found.name : `Publication #${pubId}`;
  }

  async fetchMyPosts(): Promise<void> {
    this.loading.set(true);
    this.loadError.set('');
    try {
      const res = await firstValueFrom(
        this.http.get<any>(`${this.apiOrigin}/posts/mine`, {
          headers: this.session.buildHeaders(false),
        }),
      );
      this.myPosts.set(Array.isArray(res?.data) ? res.data : []);
    } catch (err: any) {
      if (err?.status === 401) {
        this.layout.clearSession();
        void this.router.navigate(['/login'], { queryParams: { redirect: '/my-posts' } });
        return;
      }
      this.loadError.set(err?.error?.message || err?.message || this.i18n.t('myPosts.load_error', undefined, 'Không thể tải danh sách bài viết.'));
      this.myPosts.set([]);
    } finally {
      this.loading.set(false);
    }
  }

  async assignPostPublication(postId: number | string, pubIdRaw: string): Promise<void> {
    const pubId = pubIdRaw === '' ? null : Number(pubIdRaw);
    try {
      await firstValueFrom(
        this.http.patch(
          `${this.apiOrigin}/posts/${encodeURIComponent(String(postId))}`,
          { publication_id: pubId },
          { headers: this.session.buildHeaders(true) },
        ),
      );
      this.myPosts.update((list) =>
        list.map((p) => (String(p.id) === String(postId) ? { ...p, publication_id: pubId } : p)),
      );
      this.toast.show(
        pubId ? `Đã đưa bài vào "${this.getPublicationName(pubId)}".` : 'Đã gỡ bài khỏi Publication (về mặc định).',
        'success',
      );
    } catch (err: any) {
      this.toast.show(err?.error?.message || err?.message || 'Không thể cập nhật Publication.', 'error');
    }
  }

  async deleteMyPost(post: MyPostItem): Promise<void> {
    if (isPlatformBrowser(this.platformId) && !window.confirm(`Bạn có chắc muốn xóa bài "${post.title || post.slug || ''}"?`)) {
      return;
    }
    try {
      await firstValueFrom(
        this.http.delete(`${this.apiOrigin}/posts/${encodeURIComponent(String(post.id))}`, {
          headers: this.session.buildHeaders(false),
        }),
      );
      this.myPosts.update((list) => list.filter((p) => String(p.id) !== String(post.id)));
      this.toast.show(this.i18n.t('myPosts.deleted', undefined, 'Đã xóa bài viết.'), 'success');
    } catch (err: any) {
      this.toast.show(err?.error?.message || err?.message || 'Không thể xóa bài viết.', 'error');
    }
  }
}
