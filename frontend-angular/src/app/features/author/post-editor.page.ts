import { CommonModule, isPlatformBrowser } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, OnInit, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { resolveApiOrigin, safeGetLocalStorage } from '../../core/api-origin';

interface LanguageOption {
  id: number;
  code: string;
  name_vi?: string;
  name_en?: string;
}

interface CategoryOption {
  id: number;
  slug: string;
  name?: string;
  name_vi?: string;
  name_en?: string;
}

interface TagOption {
  id: number;
  slug?: string;
  name?: string;
  name_vi?: string;
  name_en?: string;
}

interface PublicationOption {
  id: number | string;
  name: string;
  slug?: string;
  owner_id?: number | string | null;
}

interface LocalDraft {
  id: string;
  title: string;
  slug: string;
  language_id: number | null;
  category_id: number | null;
  publication_id: number | null;
  cover_image: string;
  content_html: string;
  tag_ids: number[];
  updated_at: string;
}

const LOCAL_DRAFTS_KEY = 'substack_editor_local_drafts_v1';

function safeSetLocalStorage(key: string, value: string): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(key, value);
  } catch {
    // bỏ qua trên SSR / Node
  }
}

@Component({
  selector: 'app-post-editor-page',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <main class="flex-1 px-4 sm:px-8 py-6 max-w-4xl mx-auto w-full space-y-6 text-gray-200">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-borderDark pb-4">
        <div class="flex items-center gap-3">
          <a routerLink="/my-posts" class="p-2 text-gray-400 hover:text-white rounded-lg hover:bg-borderDark transition">
            <i class="fa-solid fa-arrow-left"></i>
          </a>
          <div>
            <h1 class="text-xl sm:text-2xl font-bold text-white tracking-tight">
              {{ editingPostId() ? 'Chỉnh sửa bài viết' : 'Soạn bài viết mới' }}
            </h1>
            <p class="text-xs text-gray-400">
              Trạng thái hiện tại: <span class="uppercase font-bold text-substackOrange">{{ editingStatus() || 'Chưa lưu' }}</span>
            </p>
          </div>
        </div>

        <div class="flex items-center flex-wrap gap-2">
          <button
            type="button"
            (click)="saveLocalDraft(true)"
            class="bg-darkBg hover:bg-cardBg border border-borderDark text-gray-300 text-xs font-semibold px-3.5 py-2.5 rounded-xl transition flex items-center gap-1.5"
          >
            <i class="fa-regular fa-bookmark"></i>
            <span>Lưu nháp máy</span>
          </button>
          <button
            type="button"
            (click)="savePost('draft')"
            class="bg-cardBg hover:bg-borderDark border border-borderDark text-gray-200 text-xs font-semibold px-4 py-2.5 rounded-xl transition shadow flex items-center gap-1.5"
          >
            <i class="fa-regular fa-floppy-disk"></i>
            <span>Lưu nháp</span>
          </button>
          <button
            type="button"
            (click)="savePost('pending')"
            class="bg-substackOrange hover:bg-substackOrangeHover text-white text-xs font-semibold px-5 py-2.5 rounded-xl transition shadow flex items-center gap-1.5"
          >
            <i class="fa-solid fa-paper-plane"></i>
            <span>{{ editingStatus() === 'rejected' ? 'Gửi duyệt lại' : 'Gửi duyệt bài' }}</span>
          </button>
        </div>
      </div>

      <div class="flex flex-wrap items-center justify-between gap-3 bg-sidebarBg border border-borderDark rounded-2xl p-1.5 text-xs">
        <div class="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            (click)="activeTab.set('write')"
            class="px-4 py-2 rounded-xl font-semibold transition flex items-center gap-1.5"
            [class]="activeTab() === 'write' ? 'bg-substackOrange text-white' : 'text-gray-300 hover:bg-cardBg hover:text-white'"
          >
            <i class="fa-solid fa-pen-nib"></i>
            <span>Soạn thảo</span>
          </button>
          <button
            type="button"
            (click)="activeTab.set('preview')"
            class="px-4 py-2 rounded-xl font-semibold transition flex items-center gap-1.5"
            [class]="activeTab() === 'preview' ? 'bg-substackOrange text-white' : 'text-gray-300 hover:bg-cardBg hover:text-white'"
          >
            <i class="fa-regular fa-eye"></i>
            <span>Xem trước bài</span>
          </button>
          <button
            type="button"
            (click)="activeTab.set('drafts')"
            class="px-4 py-2 rounded-xl font-semibold transition flex items-center gap-1.5"
            [class]="activeTab() === 'drafts' ? 'bg-substackOrange text-white' : 'text-gray-300 hover:bg-cardBg hover:text-white'"
          >
            <i class="fa-regular fa-folder-open"></i>
            <span>Bản nháp</span>
            <span class="bg-darkBg border border-borderDark text-[10px] px-1.5 py-0.5 rounded-full tabular-nums">{{ localDrafts().length }}</span>
          </button>
        </div>
        <div class="px-3 text-[11px] text-gray-400 tabular-nums">
          {{ wordStats().words }} từ • ~{{ wordStats().minutes }} phút đọc
        </div>
      </div>

      @if (rejectReason()) {
        <div class="p-4 bg-rose-950/50 border border-rose-500/50 rounded-2xl space-y-2 text-xs">
          <div class="flex items-center gap-2 text-rose-400 font-bold">
            <i class="fa-solid fa-circle-exclamation text-base"></i>
            <span>Bài viết này đã bị Ban quản trị từ chối phê duyệt</span>
          </div>
          <p class="text-gray-200 leading-relaxed italic bg-darkBg/60 p-3 rounded-xl border border-rose-900/30">{{ rejectReason() }}</p>
        </div>
      }

      @if (activeTab() === 'write') {
        <div class="space-y-5">
          <div>
            <label for="postTitle" class="block text-xs font-bold uppercase tracking-wider text-gray-400 mb-1.5">Tiêu đề bài viết *</label>
            <input
              id="postTitle"
              type="text"
              [(ngModel)]="title"
              (ngModelChange)="onTitleChange($event)"
              placeholder="Nhập tiêu đề ấn tượng và rõ nghĩa..."
              class="w-full bg-sidebarBg border border-borderDark focus:border-substackOrange rounded-2xl px-4 py-3.5 text-base sm:text-lg font-bold text-white placeholder-gray-500 focus:outline-none shadow transition"
            />
          </div>

          <div class="flex items-center gap-2 text-xs text-gray-400 bg-sidebarBg p-2.5 rounded-xl border border-borderDark">
            <span class="font-mono text-gray-500">Slug: /</span>
            <input
              type="text"
              [(ngModel)]="slug"
              placeholder="duong-dan-bai-viet"
              class="flex-1 bg-transparent border-none text-substackOrange font-mono text-xs focus:outline-none"
            />
            <button type="button" (click)="slug = generateSlug(title)" class="text-gray-400 hover:text-white text-xs" title="Tạo lại từ tiêu đề">
              <i class="fa-solid fa-rotate"></i>
            </button>
          </div>

          <div class="grid grid-cols-1 md:grid-cols-3 gap-4 bg-sidebarBg p-4 rounded-2xl border border-borderDark text-xs">
            <div>
              <label for="postLang" class="block text-gray-400 font-semibold mb-1">Ngôn ngữ bài viết *</label>
              <select id="postLang" [(ngModel)]="languageId" class="w-full bg-darkBg border border-borderDark rounded-xl p-2.5 text-white">
                @for (l of languages(); track l.id) {
                  <option [ngValue]="l.id">{{ l.name_vi || l.name_en || l.code }} ({{ l.code.toUpperCase() }})</option>
                }
              </select>
            </div>
            <div>
              <label for="postCat" class="block text-gray-400 font-semibold mb-1">Chuyên mục *</label>
              <select id="postCat" [(ngModel)]="categoryId" class="w-full bg-darkBg border border-borderDark rounded-xl p-2.5 text-white">
                <option [ngValue]="null">-- Chọn chuyên mục --</option>
                @for (c of categories(); track c.id) {
                  <option [ngValue]="c.id">{{ c.name_vi || c.name || c.slug }}</option>
                }
              </select>
            </div>
            <div>
              <label for="postPub" class="block text-gray-400 font-semibold mb-1">Kênh xuất bản</label>
              <select id="postPub" [(ngModel)]="publicationId" class="w-full bg-darkBg border border-borderDark rounded-xl p-2.5 text-white">
                <option [ngValue]="null">Không (Mặc định)</option>
                @for (p of publications(); track p.id) {
                  <option [ngValue]="p.id">{{ p.name }}</option>
                }
              </select>
            </div>
          </div>

          <div class="bg-sidebarBg p-4 rounded-2xl border border-borderDark space-y-3 text-xs">
            <label for="postCover" class="block font-bold uppercase tracking-wider text-gray-400">Ảnh bìa bài viết</label>
            <input
              id="postCover"
              type="url"
              [(ngModel)]="coverImage"
              placeholder="https://..."
              class="w-full bg-darkBg border border-borderDark rounded-xl p-2.5 text-white"
            />
            @if (coverImage.trim()) {
              <div class="relative rounded-2xl overflow-hidden aspect-video max-h-72 border border-borderDark">
                <img [src]="coverImage" alt="Ảnh bìa" class="w-full h-full object-cover" />
                <button
                  type="button"
                  (click)="coverImage = ''"
                  class="absolute top-3 right-3 bg-rose-600/80 hover:bg-rose-600 text-white px-3 py-1.5 rounded-xl text-xs font-semibold"
                >
                  Xóa ảnh bìa
                </button>
              </div>
            }
          </div>

          <div class="bg-sidebarBg p-4 rounded-2xl border border-borderDark space-y-2">
            <label class="block text-xs font-bold uppercase tracking-wider text-gray-400">Gắn thẻ chủ đề</label>
            <div class="flex flex-wrap gap-2 text-xs">
              @for (tag of tags(); track tag.id) {
                <button
                  type="button"
                  (click)="toggleTag(tag.id)"
                  class="px-3 py-1.5 rounded-xl border transition"
                  [class]="selectedTagIds().includes(tag.id)
                    ? 'bg-substackOrange/20 border-substackOrange text-substackOrange font-semibold'
                    : 'bg-cardBg border-borderDark text-gray-300'"
                >
                  # {{ tag.name_vi || tag.name || tag.slug }}
                </button>
              }
            </div>
          </div>

          <div class="bg-sidebarBg border border-borderDark rounded-2xl overflow-hidden shadow-md">
            <div class="p-4">
              <textarea
                [(ngModel)]="contentHtml"
                rows="14"
                placeholder="Viết nội dung bài viết bằng HTML hoặc văn bản tại đây..."
                class="w-full bg-transparent border-none text-sm text-gray-200 focus:outline-none resize-y leading-relaxed"
              ></textarea>
            </div>
          </div>
        </div>
      } @else if (activeTab() === 'preview') {
        <div class="bg-sidebarBg border border-borderDark rounded-2xl p-6 sm:p-8 space-y-4">
          <h2 class="text-2xl sm:text-3xl font-extrabold text-white">{{ title || 'Bài viết chưa có tiêu đề' }}</h2>
          @if (coverImage.trim()) {
            <img [src]="coverImage" [alt]="title" class="w-full max-h-80 object-cover rounded-2xl border border-borderDark" />
          }
          <p class="text-sm sm:text-base text-gray-200 whitespace-pre-line leading-relaxed">
            {{ stripHtml(contentHtml) || 'Chưa có nội dung.' }}
          </p>
        </div>
      } @else {
        <div class="bg-sidebarBg border border-borderDark rounded-2xl p-5 space-y-3 text-xs">
          @for (d of localDrafts(); track d.id) {
            <div class="bg-darkBg border border-borderDark rounded-xl p-3.5 flex items-center justify-between gap-3">
              <div class="min-w-0">
                <p class="font-bold text-white truncate">{{ d.title }}</p>
                <p class="text-[11px] text-gray-500">{{ d.updated_at }}</p>
              </div>
              <div class="flex items-center gap-2 shrink-0">
                <button type="button" (click)="loadLocalDraft(d)" class="px-3 py-1.5 rounded-lg bg-substackOrange text-white font-semibold">
                  Mở
                </button>
                <button type="button" (click)="deleteLocalDraft(d.id)" class="px-2.5 py-1.5 rounded-lg bg-cardBg border border-borderDark text-rose-400">
                  Xóa
                </button>
              </div>
            </div>
          } @empty {
            <p class="text-gray-500 py-4 text-center">Chưa có bản nháp nào trên trình duyệt.</p>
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
export class PostEditorPage implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly apiOrigin = resolveApiOrigin();

  readonly activeTab = signal<'write' | 'preview' | 'drafts'>('write');
  readonly editingPostId = signal<string | null>(null);
  readonly editingStatus = signal<string>('');
  readonly rejectReason = signal<string>('');
  readonly languages = signal<LanguageOption[]>([
    { id: 1, code: 'vi', name_vi: 'Tiếng Việt', name_en: 'Vietnamese' },
    { id: 2, code: 'en', name_vi: 'Tiếng Anh', name_en: 'English' },
  ]);
  readonly categories = signal<CategoryOption[]>([]);
  readonly tags = signal<TagOption[]>([]);
  readonly publications = signal<PublicationOption[]>([]);
  readonly selectedTagIds = signal<number[]>([]);
  readonly localDrafts = signal<LocalDraft[]>([]);
  readonly toast = signal<string | null>(null);

  title = '';
  slug = '';
  languageId: number | null = 1;
  categoryId: number | null = null;
  publicationId: number | null = null;
  coverImage = '';
  contentHtml = '';

  readonly wordStats = computed(() => {
    const plain = this.stripHtml(this.contentHtml);
    const words = plain ? plain.split(/\s+/).length : 0;
    return { words, minutes: Math.max(1, Math.ceil(words / 200)) };
  });

  async ngOnInit(): Promise<void> {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }
    this.loadLocalDrafts();
    await Promise.all([this.loadMeta(), this.checkEditMode()]);
  }

  private notify(msg: string): void {
    this.toast.set(msg);
    setTimeout(() => {
      if (this.toast() === msg) this.toast.set(null);
    }, 2600);
  }

  stripHtml(raw: string): string {
    return (raw || '').replace(/<[^>]*>?/gm, ' ').trim();
  }

  generateSlug(text: string): string {
    return (text || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9 -]/g, '')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-');
  }

  onTitleChange(val: string): void {
    if (!this.editingPostId()) this.slug = this.generateSlug(val);
  }

  toggleTag(tagId: number): void {
    const current = new Set(this.selectedTagIds());
    if (current.has(tagId)) current.delete(tagId);
    else current.add(tagId);
    this.selectedTagIds.set(Array.from(current));
  }

  private async loadMeta(): Promise<void> {
    const [langs, cats, tags, pubs] = await Promise.all([
      firstValueFrom(this.http.get<{ data?: LanguageOption[] } | LanguageOption[]>(`${this.apiOrigin}/api/languages`)).catch(() => null),
      firstValueFrom(this.http.get<{ data?: CategoryOption[] } | CategoryOption[]>(`${this.apiOrigin}/api/categories`)).catch(() => null),
      firstValueFrom(this.http.get<{ data?: TagOption[] } | TagOption[]>(`${this.apiOrigin}/api/tags`)).catch(() => null),
      firstValueFrom(this.http.get<{ data?: PublicationOption[] } | PublicationOption[]>(`${this.apiOrigin}/api/publications`)).catch(() => null),
    ]);

    const toArr = <T>(v: { data?: T[] } | T[] | null): T[] =>
      Array.isArray(v) ? v : Array.isArray(v?.data) ? v.data : [];

    const langList = toArr<LanguageOption>(langs);
    if (langList.length) this.languages.set(langList);
    this.categories.set(toArr<CategoryOption>(cats));
    this.tags.set(toArr<TagOption>(tags));
    this.publications.set(toArr<PublicationOption>(pubs));
  }

  private async checkEditMode(): Promise<void> {
    const id = this.route.snapshot.queryParamMap.get('id');
    if (!id) return;
    this.editingPostId.set(id);

    try {
      const res = await firstValueFrom(this.http.get<{ data?: Array<Record<string, unknown>> }>(`${this.apiOrigin}/posts/mine`));
      const post = (res?.data || []).find((p) => String(p['id']) === String(id));
      if (!post) return;

      this.editingStatus.set(String(post['status'] || ''));
      this.title = String(post['title'] || '');
      this.slug = String(post['slug'] || '');
      this.contentHtml = String(post['content_html'] ?? post['content'] ?? '');
      this.coverImage = String(post['cover_image'] ?? post['thumbnail_url'] ?? '');
      this.languageId = post['language_id'] ? Number(post['language_id']) : this.languageId;
      this.categoryId = post['category_id'] ? Number(post['category_id']) : null;
      this.publicationId = post['publication_id'] ? Number(post['publication_id']) : null;
      this.rejectReason.set(String(post['rejection_reason'] ?? post['reject_reason'] ?? ''));

      const rawTags = Array.isArray(post['tags']) ? post['tags'] : [];
      this.selectedTagIds.set(
        rawTags
          .map((t) => Number(typeof t === 'object' && t !== null ? (t as { id?: number }).id : t))
          .filter((n) => Number.isInteger(n) && n > 0)
      );
    } catch {
      // bỏ qua nếu không tải được
    }
  }

  private loadLocalDrafts(): void {
    try {
      const raw = JSON.parse(safeGetLocalStorage(LOCAL_DRAFTS_KEY) || '[]') as LocalDraft[];
      this.localDrafts.set(Array.isArray(raw) ? raw : []);
    } catch {
      this.localDrafts.set([]);
    }
  }

  saveLocalDraft(showToast = false): void {
    if (!this.title.trim() && !this.contentHtml.trim()) {
      if (showToast) this.notify('Chưa có nội dung để lưu nháp.');
      return;
    }
    const id = this.editingPostId() ? `edit-${this.editingPostId()}` : 'new-draft';
    const nextDraft: LocalDraft = {
      id,
      title: this.title.trim() || 'Bản nháp chưa đặt tên',
      slug: this.slug.trim() || this.generateSlug(this.title),
      language_id: this.languageId,
      category_id: this.categoryId,
      publication_id: this.publicationId,
      cover_image: this.coverImage.trim(),
      content_html: this.contentHtml.trim(),
      tag_ids: [...this.selectedTagIds()],
      updated_at: new Date().toLocaleString('vi-VN'),
    };
    const next = [nextDraft, ...this.localDrafts().filter((d) => d.id !== id)].slice(0, 10);
    safeSetLocalStorage(LOCAL_DRAFTS_KEY, JSON.stringify(next));
    this.localDrafts.set(next);
    if (showToast) this.notify('Đã lưu bản nháp trên máy.');
  }

  loadLocalDraft(draft: LocalDraft): void {
    this.title = draft.title || '';
    this.slug = draft.slug || '';
    this.languageId = draft.language_id;
    this.categoryId = draft.category_id;
    this.publicationId = draft.publication_id;
    this.coverImage = draft.cover_image || '';
    this.contentHtml = draft.content_html || '';
    this.selectedTagIds.set(draft.tag_ids || []);
    this.activeTab.set('write');
    this.notify('Đã khôi phục bản nháp.');
  }

  deleteLocalDraft(id: string): void {
    const next = this.localDrafts().filter((d) => d.id !== id);
    safeSetLocalStorage(LOCAL_DRAFTS_KEY, JSON.stringify(next));
    this.localDrafts.set(next);
  }

  async savePost(newStatus: 'draft' | 'pending'): Promise<void> {
    if (!this.title.trim()) {
      this.activeTab.set('write');
      this.notify('Vui lòng nhập tiêu đề bài viết.');
      return;
    }
    if (!this.contentHtml.trim()) {
      this.activeTab.set('write');
      this.notify('Vui lòng nhập nội dung bài viết.');
      return;
    }

    const selectedLang = this.languages().find((l) => l.id === this.languageId);
    const payload = {
      title: this.title.trim(),
      slug: this.slug.trim() || this.generateSlug(this.title),
      content_html: this.contentHtml.trim(),
      cover_image: this.coverImage.trim(),
      language_id: this.languageId,
      original_language: selectedLang?.code?.toLowerCase() || null,
      category_id: this.categoryId,
      publication_id: this.publicationId,
      tag_ids: this.selectedTagIds(),
      status: newStatus,
    };

    try {
      const editId = this.editingPostId();
      if (editId) {
        await firstValueFrom(this.http.patch(`${this.apiOrigin}/posts/${encodeURIComponent(editId)}`, payload));
      } else {
        await firstValueFrom(this.http.post(`${this.apiOrigin}/posts`, payload));
      }
      this.notify(newStatus === 'pending' ? 'Đã gửi bài viết chờ kiểm duyệt.' : 'Đã lưu bản nháp.');
      setTimeout(() => {
        void this.router.navigate(['/my-posts']);
      }, 400);
    } catch {
      this.notify('Không thể lưu bài viết.');
    }
  }
}
