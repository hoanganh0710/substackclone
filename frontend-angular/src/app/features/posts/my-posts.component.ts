import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthService } from '../../core/services/auth.service';
import { PostsService } from '../../core/services/posts.service';
import { ViewsService } from '../../core/services/views.service';
import { ToastService } from '../../core/services/toast.service';
import { SanitizeService } from '../../core/services/sanitize.service';
import { TranslatePipe } from '../../shared/pipes/translate.pipe';

type StatusTab = 'all' | 'published' | 'pending' | 'draft' | 'rejected';

@Component({
  selector: 'app-my-posts',
  imports: [RouterLink, FormsModule, TranslatePipe],
  template: `
    <div class="max-w-5xl mx-auto w-full space-y-6 py-2">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 class="text-2xl font-extrabold text-white tracking-tight flex items-center space-x-2">
            <i class="fa-solid fa-newspaper text-substackOrange"></i>
            <span>{{ 'myPosts.heading' | t:'Quản lý bài viết của tôi' }}</span>
          </h1>
          <p class="text-xs text-gray-400 mt-1">{{ 'myPosts.heading_desc' | t:'Theo dõi trạng thái kiểm duyệt, chỉnh sửa bản nháp và gán Publication.' }}</p>
        </div>
        <a routerLink="/post-editor" [queryParams]="{ new: 'true' }" class="bg-substackOrange hover:bg-substackOrangeHover text-white text-xs font-semibold px-5 py-2.5 rounded-xl transition shadow flex items-center space-x-2 self-start sm:self-auto">
          <i class="fa-solid fa-plus"></i><span>{{ 'myPosts.create' | t:'Tạo bài viết mới' }}</span>
        </a>
      </div>

      <!-- Tabs trạng thái -->
      <div class="flex space-x-2 border-b border-borderDark pb-2 overflow-x-auto text-xs font-semibold">
        @for (tab of statusTabs; track tab.key) {
          <button
            type="button"
            (click)="activeStatus.set(tab.key)"
            class="px-3.5 py-2 rounded-xl transition whitespace-nowrap"
            [class]="activeStatus() === tab.key ? 'bg-substackOrange text-white' : 'text-gray-400 hover:text-white'"
          >
            {{ tab.label }} ({{ countByStatus(tab.key) }})
          </button>
        }
      </div>

      @if (loading()) {
        <div class="space-y-4">
          @for (n of [1, 2, 3]; track n) {
            <div class="bg-sidebarBg border border-borderDark rounded-2xl p-5 space-y-3 animate-pulse">
              <div class="w-2/3 h-5 bg-borderDark rounded"></div>
              <div class="w-full h-10 bg-borderDark rounded"></div>
            </div>
          }
        </div>
      } @else if (errorMsg()) {
        <div class="bg-sidebarBg border border-rose-900/40 rounded-2xl p-8 text-center space-y-3">
          <i class="fa-solid fa-triangle-exclamation text-rose-500 text-3xl"></i>
          <h3 class="text-sm font-bold text-white">Không tải được danh sách bài viết</h3>
          <p class="text-xs text-gray-400">{{ errorMsg() }}</p>
          <button type="button" (click)="loadAll()" class="bg-substackOrange text-white text-xs px-4 py-2 rounded-lg">Thử lại</button>
        </div>
      } @else if (filteredPosts().length === 0) {
        <div class="bg-sidebarBg border border-borderDark rounded-2xl p-10 text-center space-y-3">
          <div class="w-12 h-12 bg-borderDark/60 text-gray-500 rounded-full flex items-center justify-center mx-auto text-xl">
            <i class="fa-regular fa-newspaper"></i>
          </div>
          <h3 class="text-sm font-bold text-white">Chưa có bài viết nào ở mục này</h3>
          <a routerLink="/post-editor" [queryParams]="{ new: 'true' }" class="inline-block bg-substackOrange text-white text-xs font-semibold px-4 py-2 rounded-xl shadow">Tạo bài viết mới</a>
        </div>
      } @else {
        <div class="space-y-4">
          @for (post of filteredPosts(); track post.id) {
            <div class="bg-sidebarBg border border-borderDark rounded-2xl p-4 sm:p-5 shadow-sm space-y-3 hover:border-gray-600 transition">
              <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div class="flex items-center flex-wrap gap-2">
                  @switch (post.status) {
                    @case ('published') {
                      <span class="px-2.5 py-1 bg-emerald-950/60 border border-emerald-500/40 text-emerald-400 text-[10px] font-bold rounded-lg flex items-center space-x-1">
                        <i class="fa-solid fa-circle-check"></i><span>Đã đăng</span>
                      </span>
                    }
                    @case ('pending') {
                      <span class="px-2.5 py-1 bg-amber-950/60 border border-amber-500/40 text-amber-400 text-[10px] font-bold rounded-lg flex items-center space-x-1">
                        <i class="fa-solid fa-clock"></i><span>Chờ duyệt</span>
                      </span>
                    }
                    @case ('draft') {
                      <span class="px-2.5 py-1 bg-gray-800 border border-borderDark text-gray-300 text-[10px] font-bold rounded-lg flex items-center space-x-1">
                        <i class="fa-regular fa-file-lines"></i><span>Bản nháp</span>
                      </span>
                    }
                    @case ('rejected') {
                      <span class="px-2.5 py-1 bg-rose-950/60 border border-rose-500/40 text-rose-400 text-[10px] font-bold rounded-lg flex items-center space-x-1">
                        <i class="fa-solid fa-ban"></i><span>Bị từ chối</span>
                      </span>
                    }
                  }
                  <span class="px-2.5 py-1 bg-cardBg border border-borderDark text-gray-300 text-[10px] font-semibold rounded-lg">
                    <i class="fa-solid fa-layer-group text-substackOrange mr-1"></i>{{ getPublicationName(post.publication_id) }}
                  </span>
                  <span class="text-[11px] text-gray-500">Ngày tạo: {{ formatDate(post.created_at) }}</span>
                </div>

                <div class="flex items-center flex-wrap gap-2 text-xs">
                  <select
                    [ngModel]="post.publication_id ?? ''"
                    (ngModelChange)="assignPublication(post, $event)"
                    class="px-2.5 py-1.5 bg-darkBg border border-borderDark rounded-lg text-gray-200 focus:outline-none focus:border-substackOrange"
                    title="Đưa bài vào Publication"
                  >
                    <option value="">Không (Mặc định)</option>
                    @for (pub of getPubOptionsForPost(post); track pub.id) {
                      <option [value]="pub.id + ''">{{ pub.name }}</option>
                    }
                  </select>

                  @if (post.status === 'published') {
                    <a [routerLink]="['/post', post.slug || post.id]" class="px-3 py-1.5 bg-cardBg hover:bg-borderDark text-gray-300 rounded-lg border border-borderDark">
                      <i class="fa-regular fa-eye mr-1"></i>Xem
                    </a>
                  }
                  <a routerLink="/post-editor" [queryParams]="{ id: post.id }" class="px-3 py-1.5 bg-cardBg hover:bg-borderDark text-gray-200 rounded-lg border border-borderDark font-medium">
                    <i class="fa-regular fa-pen-to-square mr-1"></i>Sửa
                  </a>
                  <button type="button" (click)="deleteTarget.set(post)" class="px-3 py-1.5 bg-cardBg hover:bg-red-950/60 text-gray-400 hover:text-red-400 rounded-lg border border-borderDark transition">
                    <i class="fa-regular fa-trash-can mr-1"></i>Xóa
                  </button>
                </div>
              </div>

              <div>
                <h2 class="text-base sm:text-lg font-bold text-white hover:text-substackOrange transition">
                  @if (post.status === 'published') {
                    <a [routerLink]="['/post', post.slug || post.id]">{{ post.title || post.slug }}</a>
                  } @else {
                    <a routerLink="/post-editor" [queryParams]="{ id: post.id }">{{ post.title || post.slug }}</a>
                  }
                </h2>
                <p class="text-xs text-gray-400 line-clamp-2 mt-1 leading-relaxed">{{ getExcerpt(post) }}</p>
              </div>

              @if (post.status === 'rejected') {
                <div class="p-3.5 bg-rose-950/40 border border-rose-500/40 rounded-xl space-y-2 text-xs">
                  <div class="flex items-center space-x-2 font-bold text-rose-300">
                    <i class="fa-solid fa-circle-exclamation text-rose-400"></i><span>Lý do bị từ chối:</span>
                  </div>
                  <p class="text-gray-300 leading-relaxed italic">{{ post.reject_reason || post.rejection_reason || 'Bài viết không đạt tiêu chuẩn kiểm duyệt.' }}</p>
                  <a routerLink="/post-editor" [queryParams]="{ id: post.id, resubmit: 'true' }" class="inline-flex items-center space-x-1.5 bg-rose-600 hover:bg-rose-700 text-white font-semibold px-3 py-1.5 rounded-lg text-xs shadow transition">
                    <i class="fa-solid fa-rotate-right"></i><span>Chỉnh sửa & Gửi duyệt lại</span>
                  </a>
                </div>
              }

              <div class="flex items-center justify-between text-[11px] text-gray-500 pt-1 border-t border-borderDark">
                <span>Slug: <code class="text-gray-400">/{{ post.slug }}</code></span>
                @if (post.status === 'published') {
                  <span class="tabular-nums"><i class="fa-regular fa-eye mr-1"></i>{{ views.getPostViews(post) }} lượt xem</span>
                }
              </div>
            </div>
          }
        </div>
      }
    </div>

    <!-- Modal xác nhận xóa -->
    @if (deleteTarget()) {
      <div class="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
        <div class="bg-sidebarBg border border-borderDark rounded-2xl w-full max-w-sm p-6 shadow-2xl space-y-4">
          <h3 class="text-base font-bold text-white">Xác nhận xóa bài viết</h3>
          <p class="text-xs text-gray-300 leading-relaxed">
            Bạn có chắc chắn muốn xóa bài <strong class="text-white">"{{ deleteTarget().title || deleteTarget().slug }}"</strong>?
          </p>
          <div class="flex justify-end gap-2 pt-2">
            <button type="button" (click)="deleteTarget.set(null)" class="px-4 py-2 bg-cardBg border border-borderDark text-gray-300 text-xs rounded-xl">Hủy</button>
            <button type="button" (click)="confirmDelete()" class="px-4 py-2 bg-red-600 hover:bg-red-700 text-white text-xs font-semibold rounded-xl">Xóa</button>
          </div>
        </div>
      </div>
    }
  `,
})
export class MyPostsComponent implements OnInit {
  readonly views = inject(ViewsService);
  private readonly auth = inject(AuthService);
  private readonly postsService = inject(PostsService);
  private readonly http = inject(HttpClient);
  private readonly toast = inject(ToastService);
  private readonly sanitize = inject(SanitizeService);
  private readonly router = inject(Router);
  private readonly apiBase = `${environment.apiOrigin.replace(/\/+$/, '')}/api`;

  readonly statusTabs: { key: StatusTab; label: string }[] = [
    { key: 'all', label: 'Tất cả' },
    { key: 'published', label: 'Đã đăng' },
    { key: 'pending', label: 'Chờ duyệt' },
    { key: 'draft', label: 'Bản nháp' },
    { key: 'rejected', label: 'Bị từ chối' },
  ];

  activeStatus = signal<StatusTab>('all');
  posts = signal<any[]>([]);
  allPublications = signal<any[]>([]);
  myPublications = signal<any[]>([]);
  loading = signal(true);
  errorMsg = signal('');
  deleteTarget = signal<any>(null);

  filteredPosts = computed(() => {
    const status = this.activeStatus();
    if (status === 'all') return this.posts();
    return this.posts().filter((p: any) => p.status === status);
  });

  ngOnInit(): void {
    this.loadAll();
  }

  countByStatus(status: StatusTab): number {
    if (status === 'all') return this.posts().length;
    return this.posts().filter((p: any) => p.status === status).length;
  }

  async loadAll(): Promise<void> {
    this.loading.set(true);
    this.errorMsg.set('');
    await Promise.all([this.loadPublications(), this.loadMyPosts()]);
    this.loading.set(false);
  }

  private async loadPublications(): Promise<void> {
    const me = this.auth.currentUser();
    try {
      const json = await firstValueFrom(this.http.get<any>(`${this.apiBase}/publications`));
      const rows: any[] = Array.isArray(json) ? json : Array.isArray(json?.data) ? json.data : [];
      this.allPublications.set(rows);
      if (!me) {
        this.myPublications.set([]);
        return;
      }
      const owned = rows.filter((p: any) => p.owner_id != null && String(p.owner_id) === String(me.id));
      this.myPublications.set(owned.length > 0 ? owned : rows.filter((p: any) => p.owner_id == null));
    } catch {
      this.allPublications.set([]);
      this.myPublications.set([]);
    }
  }

  private async loadMyPosts(): Promise<void> {
    try {
      const res = await firstValueFrom(this.postsService.getMine());
      this.posts.set(Array.isArray(res?.data) ? res.data : []);
    } catch (err: any) {
      if (err?.status === 401) {
        this.auth.clearSession();
        this.router.navigate(['/login'], { queryParams: { redirect: '/my-posts' } });
        return;
      }
      this.errorMsg.set(err?.error?.message || err?.message || 'Không tải được danh sách bài viết.');
      this.posts.set([]);
    }
  }

  getPublicationName(pubId: any): string {
    if (pubId == null || pubId === '') return 'Không (Mặc định)';
    const found = this.allPublications().find((p: any) => String(p.id) === String(pubId));
    return found ? found.name : `Publication #${pubId}`;
  }

  getPubOptionsForPost(post: any): { id: any; name: string }[] {
    const options: { id: any; name: string }[] = [...this.myPublications()];
    const seen = new Set(options.map((o) => String(o.id)));
    if (post.publication_id != null && post.publication_id !== '' && !seen.has(String(post.publication_id))) {
      const legacy = this.allPublications().find((p: any) => String(p.id) === String(post.publication_id));
      options.push({ id: post.publication_id, name: legacy ? legacy.name : `Publication #${post.publication_id}` });
    }
    return options;
  }

  async assignPublication(post: any, pubIdRaw: string): Promise<void> {
    const pubId = pubIdRaw === '' || pubIdRaw == null ? null : Number(pubIdRaw);
    const prev = post.publication_id;
    post.publication_id = pubId;

    try {
      await firstValueFrom(this.postsService.updatePost(post.id, { publication_id: pubId }));
      this.toast.show(
        pubId ? `Đã đưa bài vào "${this.getPublicationName(pubId)}".` : 'Đã gỡ bài khỏi Publication.',
        'success'
      );
    } catch (err: any) {
      post.publication_id = prev;
      this.toast.show(err?.error?.message || 'Không thể cập nhật Publication.', 'error');
    }
  }

  async confirmDelete(): Promise<void> {
    const target = this.deleteTarget();
    if (!target) return;
    this.deleteTarget.set(null);

    try {
      await firstValueFrom(this.postsService.deletePost(target.id));
      this.posts.update((list) => list.filter((p: any) => String(p.id) !== String(target.id)));
      this.toast.show('Đã xóa bài viết.', 'success');
    } catch (err: any) {
      this.toast.show(err?.error?.message || 'Không thể xóa bài viết.', 'error');
    }
  }

  getExcerpt(post: any): string {
    return this.sanitize.text(post?.content ?? post?.content_html ?? '');
  }

  formatDate(dateStr: string): string {
    if (!dateStr) return '';
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
  }
}