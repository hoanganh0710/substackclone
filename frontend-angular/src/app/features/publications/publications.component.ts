import { CommonModule, isPlatformBrowser } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, OnInit, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { API_ORIGIN } from '../../core/api-origin.token';
import { AuthSessionService } from '../../core/auth-session.service';
import { LayoutStateService } from '../../core/layout-state.service';
import { ToastService } from '../../core/toast.service';

interface PublicationItem {
  id: string | number;
  owner_id?: string | number | null;
  name: string;
  slug: string;
  category_slug?: string;
  description?: string;
  logo_url?: string | null;
  cover_url?: string | null;
  subscribers_count?: number;
  posts_count?: number;
  is_subscribed?: boolean;
}

const CATEGORIES = [
  { slug: 'cong-nghe-phan-mem', name: 'Công nghệ & Phần mềm' },
  { slug: 'tri-tue-nhan-tao', name: 'Trí tuệ nhân tạo (AI)' },
  { slug: 'kinh-doanh-startup', name: 'Kinh doanh & Startup' },
  { slug: 'tai-chinh-ca-nhan', name: 'Tài chính cá nhân' },
  { slug: 'thiet-ke-ui-ux', name: 'Thiết kế UI/UX' },
  { slug: 'van-hoa-doi-song', name: 'Văn hóa & Đời sống' },
];

@Component({
  selector: 'app-publications',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <main class="flex-1 px-4 sm:px-8 py-6 max-w-5xl mx-auto w-full space-y-6">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-sidebarBg border border-borderDark rounded-2xl p-5">
        <div>
          <h1 class="text-xl font-bold text-white flex items-center gap-2">
            <i class="fa-solid fa-layer-group text-substackOrange"></i>
            <span>Kênh xuất bản (Publications)</span>
          </h1>
          <p class="text-xs text-gray-400 mt-1">Khám phá các kênh theo lĩnh vực, quản lý bản tin riêng và theo dõi các kênh bạn đã đăng ký.</p>
        </div>
        <button type="button" (click)="openEditModal()" class="self-start sm:self-auto px-4 py-2.5 rounded-xl bg-substackOrange hover:bg-substackOrangeHover text-white text-xs font-semibold transition shadow flex items-center gap-2">
          <i class="fa-solid fa-plus"></i><span>Tạo kênh mới</span>
        </button>
      </div>

      <!-- Tabs -->
      <div class="border-b border-borderDark flex space-x-6 text-sm font-semibold overflow-x-auto">
        <button type="button" (click)="activeTab.set('all')" class="pb-3 flex items-center space-x-2 whitespace-nowrap" [class.text-white]="activeTab() === 'all'" [class.border-b-2]="activeTab() === 'all'" [class.border-substackOrange]="activeTab() === 'all'" [class.text-gray-400]="activeTab() !== 'all'">
          <i class="fa-regular fa-compass"></i><span>Khám phá</span>
          <span class="bg-darkBg px-2 py-0.5 rounded-full text-xs text-gray-400">{{ explorePool().length }}</span>
        </button>
        <button type="button" (click)="activeTab.set('subscribed')" class="pb-3 flex items-center space-x-2 whitespace-nowrap" [class.text-white]="activeTab() === 'subscribed'" [class.border-b-2]="activeTab() === 'subscribed'" [class.border-substackOrange]="activeTab() === 'subscribed'" [class.text-gray-400]="activeTab() !== 'subscribed'">
          <i class="fa-regular fa-bell"></i><span>Đang đăng ký</span>
          <span class="bg-substackOrange/20 text-substackOrange px-2 py-0.5 rounded-full text-xs">{{ subscribedCount() }}</span>
        </button>
        <button type="button" (click)="activeTab.set('mine')" class="pb-3 flex items-center space-x-2 whitespace-nowrap" [class.text-white]="activeTab() === 'mine'" [class.border-b-2]="activeTab() === 'mine'" [class.border-substackOrange]="activeTab() === 'mine'" [class.text-gray-400]="activeTab() !== 'mine'">
          <i class="fa-solid fa-pen-nib"></i><span>Kênh của tôi</span>
          <span class="bg-darkBg px-2 py-0.5 rounded-full text-xs text-gray-400">{{ mineCount() }}</span>
        </button>
      </div>

      <!-- Category Chips & Search -->
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div class="flex items-center gap-2 overflow-x-auto pb-1 text-xs">
          <button type="button" (click)="categoryFilter.set('all')" class="px-3 py-1.5 rounded-full border font-semibold whitespace-nowrap" [class.bg-substackOrange]="categoryFilter() === 'all'" [class.text-white]="categoryFilter() === 'all'" [class.border-substackOrange]="categoryFilter() === 'all'" [class.bg-sidebarBg]="categoryFilter() !== 'all'" [class.text-gray-300]="categoryFilter() !== 'all'" [class.border-borderDark]="categoryFilter() !== 'all'">
            Tất cả lĩnh vực
          </button>
          @for (c of categories; track c.slug) {
            <button type="button" (click)="categoryFilter.set(c.slug)" class="px-3 py-1.5 rounded-full border font-semibold whitespace-nowrap" [class.bg-substackOrange]="categoryFilter() === c.slug" [class.text-white]="categoryFilter() === c.slug" [class.border-substackOrange]="categoryFilter() === c.slug" [class.bg-sidebarBg]="categoryFilter() !== c.slug" [class.text-gray-300]="categoryFilter() !== c.slug" [class.border-borderDark]="categoryFilter() !== c.slug">
              {{ c.name }}
            </button>
          }
        </div>
        <input [ngModel]="searchQuery()" (ngModelChange)="searchQuery.set($event)" type="text" placeholder="Tìm theo tên kênh, lĩnh vực hoặc slug..." class="bg-sidebarBg border border-borderDark rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none focus:border-substackOrange w-full sm:w-72 flex-shrink-0" />
      </div>

      <!-- Grid -->
      @if (filteredPublications().length === 0) {
        <div class="bg-sidebarBg border border-borderDark rounded-2xl p-10 text-center space-y-2">
          <i class="fa-solid fa-layer-group text-3xl text-gray-600"></i>
          <p class="text-sm font-bold text-white">Chưa có kênh phù hợp</p>
        </div>
      } @else {
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          @for (pub of filteredPublications(); track pub.id) {
            @let isSub = isSubscribed(pub.id);
            @let isOwner = isPubOwner(pub);
            <div class="bg-sidebarBg border border-borderDark rounded-2xl overflow-hidden flex flex-col">
              @if (pub.cover_url) {
                <img [src]="pub.cover_url" (click)="openDetail(pub.id)" class="w-full h-24 object-cover border-b border-borderDark cursor-pointer" alt="" />
              } @else {
                <div (click)="openDetail(pub.id)" class="w-full h-16 bg-gradient-to-r from-substackOrange/20 to-cardBg border-b border-borderDark cursor-pointer"></div>
              }
              <div class="p-4 flex-1 flex flex-col space-y-3">
                <div class="flex items-start justify-between gap-3">
                  <div class="flex items-center gap-3 min-w-0 cursor-pointer group" (click)="openDetail(pub.id)">
                    <img [src]="pub.logo_url || ('https://api.dicebear.com/7.x/initials/svg?seed=' + pub.name)" class="w-11 h-11 rounded-xl object-cover border border-borderDark flex-shrink-0 bg-darkBg" alt="" />
                    <div class="min-w-0">
                      <h3 class="text-sm font-bold text-white group-hover:text-substackOrange transition truncate">{{ pub.name }}</h3>
                      <div class="flex items-center gap-2 mt-0.5 flex-wrap">
                        <span class="px-2 py-0.5 rounded-md bg-substackOrange/15 border border-substackOrange/30 text-substackOrange text-[10px] font-semibold">{{ categoryLabel(pub.category_slug) }}</span>
                        <span class="text-[11px] text-gray-400 truncate">/{{ pub.slug }}</span>
                      </div>
                    </div>
                  </div>
                  @if (!isOwner) {
                    <button type="button" (click)="toggleSubscribe(pub)" class="px-3 py-1.5 rounded-full text-[11px] font-bold transition flex-shrink-0" [class.bg-cardBg]="isSub" [class.border]="isSub" [class.border-borderDark]="isSub" [class.text-gray-200]="isSub" [class.bg-substackOrange]="!isSub" [class.text-white]="!isSub">
                      {{ isSub ? 'Đã đăng ký' : 'Đăng ký' }}
                    </button>
                  } @else {
                    <span class="px-2.5 py-1 rounded-full bg-cardBg border border-borderDark text-[10px] text-gray-400 font-semibold flex-shrink-0">Kênh của bạn</span>
                  }
                </div>

                <p class="text-xs text-gray-300 line-clamp-2 flex-1">{{ pub.description || 'Chưa có mô tả cho kênh này.' }}</p>

                <div class="pt-3 border-t border-borderDark flex items-center justify-between text-[11px] text-gray-400">
                  <div class="flex items-center gap-3">
                    <span><strong class="text-white">{{ pub.subscribers_count || 0 }}</strong> người theo dõi</span>
                    <span>•</span>
                    <button type="button" (click)="openDetail(pub.id)" class="hover:text-substackOrange"><strong class="text-white">{{ pub.posts_count || 0 }}</strong> bài viết</button>
                  </div>
                  @if (isOwner) {
                    <div class="flex items-center gap-2">
                      <button type="button" (click)="openEditModal(pub)" class="text-gray-300 hover:text-substackOrange" title="Sửa"><i class="fa-solid fa-pen"></i></button>
                      <button type="button" (click)="deletePub(pub.id)" class="text-gray-300 hover:text-rose-400" title="Xóa"><i class="fa-solid fa-trash"></i></button>
                    </div>
                  }
                </div>
              </div>
            </div>
          }
        </div>
      }
    </main>

    <!-- Create/Edit Modal -->
    @if (formModalOpen()) {
      <div class="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
        <div class="bg-sidebarBg border border-borderDark rounded-2xl w-full max-w-lg p-6 space-y-4 text-xs">
          <div class="flex items-center justify-between border-b border-borderDark pb-3">
            <h3 class="text-sm font-bold text-white">{{ editId ? 'Sửa kênh xuất bản' : 'Tạo kênh xuất bản mới' }}</h3>
            <button type="button" (click)="formModalOpen.set(false)" class="text-gray-400 hover:text-white"><i class="fa-solid fa-xmark"></i></button>
          </div>
          <form (ngSubmit)="submitPub()" class="space-y-3">
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label class="block text-gray-400 mb-1">Tên kênh *</label>
                <input type="text" [(ngModel)]="formName" (ngModelChange)="onNameChange($event)" name="pubName" required class="w-full bg-darkBg border border-borderDark rounded-xl p-2.5 text-white" />
              </div>
              <div>
                <label class="block text-gray-400 mb-1">Lĩnh vực chính</label>
                <select [(ngModel)]="formCategory" name="pubCategory" class="w-full bg-darkBg border border-borderDark rounded-xl p-2.5 text-white">
                  @for (c of categories; track c.slug) {
                    <option [value]="c.slug">{{ c.name }}</option>
                  }
                </select>
              </div>
            </div>
            <div>
              <label class="block text-gray-400 mb-1">Slug *</label>
              <input type="text" [(ngModel)]="formSlug" name="pubSlug" required class="w-full bg-darkBg border border-borderDark rounded-xl p-2.5 text-white" />
            </div>
            <div>
              <label class="block text-gray-400 mb-1">Mô tả</label>
              <textarea [(ngModel)]="formDesc" name="pubDesc" rows="3" class="w-full bg-darkBg border border-borderDark rounded-xl p-2.5 text-white"></textarea>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label class="block text-gray-400 mb-1">Logo URL</label>
                <input type="text" [(ngModel)]="formLogo" name="pubLogo" class="w-full bg-darkBg border border-borderDark rounded-xl p-2.5 text-white" />
              </div>
              <div>
                <label class="block text-gray-400 mb-1">Ảnh bìa URL</label>
                <input type="text" [(ngModel)]="formCover" name="pubCover" class="w-full bg-darkBg border border-borderDark rounded-xl p-2.5 text-white" />
              </div>
            </div>
            <div class="flex justify-end gap-2 pt-3 border-t border-borderDark">
              <button type="button" (click)="formModalOpen.set(false)" class="px-4 py-2 rounded-xl bg-cardBg border border-borderDark text-gray-300">Hủy</button>
              <button type="submit" class="px-5 py-2 rounded-xl bg-substackOrange text-white font-semibold">Lưu kênh</button>
            </div>
          </form>
        </div>
      </div>
    }

    <!-- Detail Modal -->
    @if (detailModalOpen()) {
      <div class="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
        <div class="bg-sidebarBg border border-borderDark rounded-2xl w-full max-w-2xl max-h-[85vh] flex flex-col overflow-hidden">
          <div class="flex items-center justify-between px-5 py-3.5 border-b border-borderDark">
            <h3 class="text-sm font-bold text-white truncate">{{ detailData()?.publication?.name || 'Chi tiết kênh' }}</h3>
            <button type="button" (click)="detailModalOpen.set(false)" class="text-gray-400 hover:text-white"><i class="fa-solid fa-xmark"></i></button>
          </div>
          <div class="p-5 overflow-y-auto space-y-3 text-xs">
            @for (p of detailData()?.posts || []; track p.id) {
              <a [routerLink]="['/post-detail']" [queryParams]="{ id: p.id }" (click)="detailModalOpen.set(false)" class="flex items-center gap-3 p-3 rounded-xl bg-darkBg border border-borderDark hover:border-substackOrange">
                <div class="min-w-0 flex-1">
                  <p class="font-bold text-white truncate">{{ p.title }}</p>
                  <p class="text-[11px] text-gray-500 mt-0.5">{{ layout.formatDate(p.published_at || p.created_at) }}</p>
                </div>
              </a>
            }
          </div>
        </div>
      </div>
    }
  `,
})
export class PublicationsComponent implements OnInit {
  readonly layout = inject(LayoutStateService);
  private readonly session = inject(AuthSessionService);
  private readonly http = inject(HttpClient);
  private readonly toast = inject(ToastService);
  private readonly apiOrigin = inject(API_ORIGIN);
  private readonly platformId = inject(PLATFORM_ID);

  readonly categories = CATEGORIES;
  readonly publications = signal<PublicationItem[]>([]);
  readonly subscribedIds = signal<Set<string>>(new Set());
  readonly activeTab = signal<'all' | 'subscribed' | 'mine'>('all');
  readonly categoryFilter = signal('all');
  readonly searchQuery = signal('');

  readonly formModalOpen = signal(false);
  readonly detailModalOpen = signal(false);
  readonly detailData = signal<{ publication: PublicationItem; posts: any[] } | null>(null);

  editId: string | number | null = null;
  formName = '';
  formSlug = '';
  formCategory = 'cong-nghe-phan-mem';
  formDesc = '';
  formLogo = '';
  formCover = '';

  readonly explorePool = computed(() => {
    const me = this.layout.currentUser();
    const list = this.publications();
    const others = me ? list.filter((p) => String(p.owner_id) !== String(me.id)) : list;
    return others.length > 0 ? others : list;
  });

  readonly subscribedCount = computed(() => this.publications().filter((p) => this.subscribedIds().has(String(p.id))).length);
  readonly mineCount = computed(() => {
    const me = this.layout.currentUser();
    return me ? this.publications().filter((p) => String(p.owner_id) === String(me.id)).length : 0;
  });

  readonly filteredPublications = computed(() => {
    const me = this.layout.currentUser();
    const tab = this.activeTab();
    const cat = this.categoryFilter();
    const kw = this.searchQuery().trim().toLowerCase();

    let list = tab === 'subscribed'
      ? this.publications().filter((p) => this.subscribedIds().has(String(p.id)))
      : tab === 'mine'
        ? (me ? this.publications().filter((p) => String(p.owner_id) === String(me.id)) : [])
        : this.explorePool();

    if (cat !== 'all') list = list.filter((p) => (p.category_slug || 'cong-nghe-phan-mem') === cat);
    if (kw) {
      list = list.filter(
        (p) =>
          String(p.name || '').toLowerCase().includes(kw) ||
          String(p.slug || '').toLowerCase().includes(kw) ||
          String(p.description || '').toLowerCase().includes(kw),
      );
    }
    return list;
  });

  ngOnInit(): void {
    if (!isPlatformBrowser(this.platformId)) return;
    void this.loadPublications();
  }

  isSubscribed(id: string | number): boolean {
    return this.subscribedIds().has(String(id));
  }

  isPubOwner(pub: PublicationItem): boolean {
    const me = this.layout.currentUser();
    return Boolean(me && pub.owner_id != null && String(pub.owner_id) === String(me.id));
  }

  categoryLabel(slug?: string): string {
    return CATEGORIES.find((c) => c.slug === slug)?.name || 'Công nghệ & Phần mềm';
  }

  private toSlug(s: string): string {
    return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  }

  onNameChange(val: string): void {
    if (!this.editId) this.formSlug = this.toSlug(val);
  }

  async loadPublications(): Promise<void> {
    try {
      const res = await firstValueFrom(this.http.get<any>(`${this.apiOrigin}/api/publications`, { headers: this.session.buildHeaders(false) }));
      const list: PublicationItem[] = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];
      this.publications.set(list);
      this.subscribedIds.set(new Set(list.filter((p) => Boolean(p.is_subscribed)).map((p) => String(p.id))));
    } catch {
      this.publications.set([]);
    }
  }

  async toggleSubscribe(pub: PublicationItem): Promise<void> {
    if (!this.layout.isLoggedIn()) {
      this.layout.openAuthModal();
      return;
    }
    const key = String(pub.id);
    const isSub = this.subscribedIds().has(key);
    try {
      if (isSub) {
        await firstValueFrom(this.http.delete(`${this.apiOrigin}/api/publications/${encodeURIComponent(key)}/subscribe`, { headers: this.session.buildHeaders(false) }));
      } else {
        await firstValueFrom(this.http.post(`${this.apiOrigin}/api/publications/${encodeURIComponent(key)}/subscribe`, {}, { headers: this.session.buildHeaders(true) }));
      }
      const next = new Set(this.subscribedIds());
      if (isSub) next.delete(key);
      else next.add(key);
      this.subscribedIds.set(next);
      this.publications.update((arr) =>
        arr.map((item) =>
          String(item.id) === key
            ? { ...item, subscribers_count: Math.max(0, Number(item.subscribers_count || 0) + (isSub ? -1 : 1)) }
            : item,
        ),
      );
      this.toast.show(isSub ? 'Đã hủy đăng ký kênh.' : 'Đã đăng ký kênh!', 'success');
    } catch (err: any) {
      this.toast.show(err?.error?.message || 'Không thể cập nhật đăng ký.', 'error');
    }
  }

  openEditModal(pub?: PublicationItem): void {
    if (!this.layout.isLoggedIn()) {
      this.layout.openAuthModal();
      return;
    }
    this.editId = pub?.id ?? null;
    this.formName = pub?.name || '';
    this.formSlug = pub?.slug || '';
    this.formCategory = pub?.category_slug || 'cong-nghe-phan-mem';
    this.formDesc = pub?.description || '';
    this.formLogo = pub?.logo_url || '';
    this.formCover = pub?.cover_url || '';
    this.formModalOpen.set(true);
  }

  async submitPub(): Promise<void> {
    const me = this.layout.currentUser();
    if (!me?.id || !this.formName.trim()) return;
    const payload = {
      owner_id: me.id,
      name: this.formName.trim(),
      slug: this.formSlug.trim() || this.toSlug(this.formName),
      category_slug: this.formCategory,
      description: this.formDesc.trim(),
      logo_url: this.formLogo.trim() || null,
      cover_url: this.formCover.trim() || null,
    };
    try {
      if (this.editId) {
        await firstValueFrom(this.http.put(`${this.apiOrigin}/api/publications/${encodeURIComponent(String(this.editId))}`, payload, { headers: this.session.buildHeaders(true) }));
      } else {
        await firstValueFrom(this.http.post(`${this.apiOrigin}/api/publications`, payload, { headers: this.session.buildHeaders(true) }));
      }
      this.formModalOpen.set(false);
      this.toast.show(this.editId ? 'Đã cập nhật kênh.' : 'Đã tạo kênh mới.', 'success');
      await this.loadPublications();
    } catch (err: any) {
      this.toast.show(err?.error?.message || 'Không thể lưu kênh.', 'error');
    }
  }

  async deletePub(id: string | number): Promise<void> {
    if (isPlatformBrowser(this.platformId) && !window.confirm('Bạn có chắc muốn xóa kênh này?')) return;
    try {
      await firstValueFrom(this.http.delete(`${this.apiOrigin}/api/publications/${encodeURIComponent(String(id))}`, { headers: this.session.buildHeaders(false) }));
      this.toast.show('Đã xóa kênh.', 'success');
      await this.loadPublications();
    } catch (err: any) {
      this.toast.show(err?.error?.message || 'Không thể xóa kênh.', 'error');
    }
  }

  async openDetail(pubId: string | number): Promise<void> {
    this.detailModalOpen.set(true);
    this.detailData.set(null);
    try {
      const res = await firstValueFrom(this.http.get<any>(`${this.apiOrigin}/api/publications/${encodeURIComponent(String(pubId))}/posts`, { headers: this.session.buildHeaders(false) }));
      if (res?.data) this.detailData.set(res.data);
    } catch {
      this.detailData.set(null);
    }
  }
}

