import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';

interface PublicationItem {
  id: string | number;
  owner_id?: string | number;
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

const PUB_CATEGORIES = [
  { slug: 'cong-nghe-phan-mem', name: 'Công nghệ & Phần mềm' },
  { slug: 'tri-tue-nhan-tao', name: 'Trí tuệ nhân tạo (AI)' },
  { slug: 'kinh-doanh-startup', name: 'Kinh doanh & Startup' },
  { slug: 'tai-chinh-ca-nhan', name: 'Tài chính cá nhân' },
  { slug: 'thiet-ke-ui-ux', name: 'Thiết kế UI/UX' },
  { slug: 'van-hoa-doi-song', name: 'Văn hóa & Đời sống' },
];

@Component({
  selector: 'app-publications-page',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <main class="flex-1 px-4 sm:px-8 py-6 max-w-5xl mx-auto w-full space-y-6 text-gray-200">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-sidebarBg border border-borderDark rounded-2xl p-5">
        <div>
          <h1 class="text-xl font-bold text-white">Kênh xuất bản (Publications)</h1>
          <p class="text-xs text-gray-400 mt-1">Khám phá các kênh theo lĩnh vực, quản lý bản tin riêng và theo dõi các kênh bạn đã đăng ký.</p>
        </div>
        <button
          type="button"
          (click)="openCreateModal()"
          class="px-4 py-2.5 rounded-xl bg-substackOrange hover:bg-substackOrangeHover text-white text-xs font-semibold transition"
        >
          + Tạo kênh mới
        </button>
      </div>

      <div class="border-b border-borderDark flex space-x-6 text-sm font-semibold overflow-x-auto">
        <button
          type="button"
          (click)="activeTab.set('all')"
          class="pb-3 whitespace-nowrap"
          [class]="activeTab() === 'all' ? 'text-white border-b-2 border-substackOrange' : 'text-gray-400 hover:text-white'"
        >
          Khám phá ({{ publications().length }})
        </button>
        <button
          type="button"
          (click)="activeTab.set('subscribed')"
          class="pb-3 whitespace-nowrap"
          [class]="activeTab() === 'subscribed' ? 'text-white border-b-2 border-substackOrange' : 'text-gray-400 hover:text-white'"
        >
          Đang đăng ký ({{ subscribedIds().size }})
        </button>
      </div>

      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div class="flex items-center gap-2 overflow-x-auto pb-1 text-xs">
          <button
            type="button"
            (click)="activeCategory.set('all')"
            class="px-3 py-1.5 rounded-full border font-semibold whitespace-nowrap"
            [class]="activeCategory() === 'all' ? 'bg-substackOrange text-white border-substackOrange' : 'bg-sidebarBg text-gray-300 border-borderDark'"
          >
            Tất cả lĩnh vực
          </button>
          @for (cat of categories; track cat.slug) {
            <button
              type="button"
              (click)="activeCategory.set(cat.slug)"
              class="px-3 py-1.5 rounded-full border font-semibold whitespace-nowrap"
              [class]="activeCategory() === cat.slug ? 'bg-substackOrange text-white border-substackOrange' : 'bg-sidebarBg text-gray-300 border-borderDark'"
            >
              {{ cat.name }}
            </button>
          }
        </div>
        <input
          type="text"
          [(ngModel)]="searchKeyword"
          (ngModelChange)="keywordSignal.set($event)"
          placeholder="Tìm theo tên kênh, lĩnh vực hoặc slug..."
          class="bg-sidebarBg border border-borderDark rounded-xl px-3.5 py-2 text-xs text-white w-full sm:w-72"
        />
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        @for (pub of filteredPublications(); track pub.id) {
          <article class="bg-sidebarBg border border-borderDark rounded-2xl overflow-hidden flex flex-col">
            <div class="p-4 flex-1 flex flex-col space-y-3">
              <div class="flex items-start justify-between gap-3">
                <div class="min-w-0">
                  <h3 class="text-sm font-bold text-white truncate">{{ pub.name }}</h3>
                  <p class="text-[11px] text-gray-400 truncate">/{{ pub.slug }}</p>
                </div>
                <button
                  type="button"
                  (click)="toggleSubscribe(pub)"
                  class="px-3 py-1.5 rounded-full text-[11px] font-bold shrink-0"
                  [class]="isSubscribed(pub.id) ? 'bg-cardBg border border-borderDark text-gray-200' : 'bg-substackOrange text-white'"
                >
                  {{ isSubscribed(pub.id) ? 'Đã đăng ký' : 'Đăng ký' }}
                </button>
              </div>
              <p class="text-xs text-gray-300 line-clamp-2 flex-1">{{ pub.description || 'Chưa có mô tả cho kênh này.' }}</p>
              <div class="pt-3 border-t border-borderDark flex items-center justify-between text-[11px] text-gray-400">
                <span><strong class="text-white">{{ pub.subscribers_count || 0 }}</strong> người theo dõi</span>
                <a routerLink="/search" class="text-substackOrange hover:underline">Xem bài viết</a>
              </div>
            </div>
          </article>
        } @empty {
          <div class="col-span-full bg-sidebarBg border border-borderDark rounded-2xl p-10 text-center text-xs text-gray-400">
            Chưa có kênh phù hợp.
          </div>
        }
      </div>

      @if (createModalOpen()) {
        <div class="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4">
          <form (ngSubmit)="createPublication()" class="bg-sidebarBg border border-borderDark rounded-2xl w-full max-w-lg p-6 space-y-3 text-xs">
            <h3 class="text-sm font-bold text-white">Tạo kênh xuất bản mới</h3>
            <input type="text" [(ngModel)]="draftName" name="name" required placeholder="Tên kênh" class="w-full bg-darkBg border border-borderDark rounded-xl p-2.5 text-white" />
            <input type="text" [(ngModel)]="draftSlug" name="slug" required placeholder="slug-kenh" class="w-full bg-darkBg border border-borderDark rounded-xl p-2.5 text-white" />
            <select [(ngModel)]="draftCategory" name="category" class="w-full bg-darkBg border border-borderDark rounded-xl p-2.5 text-white">
              @for (cat of categories; track cat.slug) {
                <option [value]="cat.slug">{{ cat.name }}</option>
              }
            </select>
            <textarea [(ngModel)]="draftDesc" name="desc" rows="3" placeholder="Mô tả kênh" class="w-full bg-darkBg border border-borderDark rounded-xl p-2.5 text-white"></textarea>
            <div class="flex justify-end gap-2 pt-2">
              <button type="button" (click)="createModalOpen.set(false)" class="px-4 py-2 rounded-xl bg-cardBg">Hủy</button>
              <button type="submit" class="px-5 py-2 rounded-xl bg-substackOrange text-white font-semibold">Lưu kênh</button>
            </div>
          </form>
        </div>
      }
    </main>
  `,
})
export class PublicationsPage implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly apiOrigin = (environment.apiOrigin || 'http://localhost:3000').replace(/\/+$/, '');

  readonly categories = PUB_CATEGORIES;
  readonly publications = signal<PublicationItem[]>([]);
  readonly subscribedIds = signal<Set<string>>(new Set());
  readonly activeTab = signal<'all' | 'subscribed'>('all');
  readonly activeCategory = signal<string>('all');
  readonly keywordSignal = signal<string>('');
  readonly createModalOpen = signal(false);

  searchKeyword = '';
  draftName = '';
  draftSlug = '';
  draftCategory = PUB_CATEGORIES[0].slug;
  draftDesc = '';

  readonly filteredPublications = computed(() => {
    const kw = this.keywordSignal().trim().toLowerCase();
    const cat = this.activeCategory();
    const tab = this.activeTab();
    const subs = this.subscribedIds();

    return this.publications().filter((pub) => {
      if (tab === 'subscribed' && !subs.has(String(pub.id))) return false;
      if (cat !== 'all' && (pub.category_slug || 'cong-nghe-phan-mem') !== cat) return false;
      if (!kw) return true;
      return (
        (pub.name || '').toLowerCase().includes(kw) ||
        (pub.slug || '').toLowerCase().includes(kw) ||
        (pub.description || '').toLowerCase().includes(kw)
      );
    });
  });

  async ngOnInit(): Promise<void> {
    try {
      const res = await firstValueFrom(this.http.get<{ data?: PublicationItem[] }>(`${this.apiOrigin}/api/publications`));
      const list = Array.isArray(res?.data) ? res.data : [];
      this.publications.set(list);
      this.subscribedIds.set(new Set(list.filter((p) => p.is_subscribed).map((p) => String(p.id))));
    } catch {
      this.publications.set([
        { id: '1', name: 'Backend & System Architecture', slug: 'backend-architecture', category_slug: 'cong-nghe-phan-mem', description: 'NestJS, MySQL, query optimization.', subscribers_count: 12 },
        { id: '2', name: 'Bilingual Notes', slug: 'bilingual-notes', category_slug: 'van-hoa-doi-song', description: 'Vietnamese-English essays.', subscribers_count: 8 },
      ]);
    }
  }

  isSubscribed(id: string | number): boolean {
    return this.subscribedIds().has(String(id));
  }

  async toggleSubscribe(pub: PublicationItem): Promise<void> {
    const key = String(pub.id);
    const next = new Set(this.subscribedIds());
    const removing = next.has(key);
    if (removing) next.delete(key);
    else next.add(key);
    this.subscribedIds.set(next);

    try {
      await firstValueFrom(
        removing
          ? this.http.delete(`${this.apiOrigin}/api/publications/${pub.id}/subscribe`)
          : this.http.post(`${this.apiOrigin}/api/publications/${pub.id}/subscribe`, {})
      );
    } catch {
      // giữ trạng thái local nếu offline
    }
  }

  openCreateModal(): void {
    this.draftName = '';
    this.draftSlug = '';
    this.draftDesc = '';
    this.draftCategory = PUB_CATEGORIES[0].slug;
    this.createModalOpen.set(true);
  }

  async createPublication(): Promise<void> {
    const name = this.draftName.trim();
    const slug = (this.draftSlug.trim() || name.toLowerCase().replace(/[^a-z0-9]+/g, '-'));
    if (!name || !slug) return;
    try {
      const res = await firstValueFrom(
        this.http.post<{ data?: PublicationItem }>(`${this.apiOrigin}/api/publications`, {
          name,
          slug,
          category_slug: this.draftCategory,
          description: this.draftDesc.trim(),
        })
      );
      if (res?.data) {
        this.publications.set([res.data, ...this.publications()]);
      }
    } catch {
      this.publications.set([
        { id: String(Date.now()), name, slug, category_slug: this.draftCategory, description: this.draftDesc.trim(), subscribers_count: 0 },
        ...this.publications(),
      ]);
    }
    this.createModalOpen.set(false);
  }
}
