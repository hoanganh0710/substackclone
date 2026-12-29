import { CommonModule, isPlatformBrowser } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, OnInit, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { API_ORIGIN } from '../../core/api-origin.token';
import { AuthSessionService } from '../../core/auth-session.service';
import { LayoutStateService } from '../../core/layout-state.service';
import { SanitizeService } from '../../core/sanitize.service';
import { ToastService } from '../../core/toast.service';

interface LanguageItem { id: number; code: string; name_vi?: string; name_en?: string; }
interface CategoryItem { id: number; slug: string; name?: string; name_vi?: string; name_en?: string; }
interface TagItem { id: number; slug: string; name?: string; name_vi?: string; name_en?: string; }
interface PubItem { id: number | string; name: string; slug?: string; owner_id?: number | string | null; }
interface LocalDraft {
  id: string;
  title: string;
  slug: string;
  language_id: string;
  category_slug: string;
  publication_id: string;
  cover_image: string;
  content_html: string;
  tag_ids: number[];
  updated_at: string;
}

const LOCAL_DRAFTS_KEY = 'substack_editor_local_drafts_v1';

@Component({
  selector: 'app-post-editor',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <main class="flex-1 px-4 sm:px-8 py-6 max-w-4xl mx-auto w-full space-y-6">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-borderDark pb-4">
        <div class="flex items-center space-x-3">
          <a routerLink="/my-posts" class="p-2 text-gray-400 hover:text-white rounded-lg hover:bg-borderDark transition" title="Quay lại">
            <i class="fa-solid fa-arrow-left"></i>
          </a>
          <div>
            <h1 class="text-xl sm:text-2xl font-bold text-white tracking-tight">
              {{ editingPostId() ? ('Chỉnh sửa: ' + title) : 'Soạn bài viết mới' }}
            </h1>
            <p class="text-xs text-gray-400">
              {{ editingStatus() ? ('Trạng thái: ' + editingStatus().toUpperCase()) : 'Trạng thái hiện tại: Chưa lưu' }}
            </p>
          </div>
        </div>

        <div class="flex items-center flex-wrap gap-2">
          <button type="button" (click)="saveLocalDraft(true)" class="bg-darkBg hover:bg-cardBg border border-borderDark text-gray-300 text-xs font-semibold px-3.5 py-2.5 rounded-xl transition flex items-center space-x-1.5">
            <i class="fa-regular fa-bookmark"></i><span>Lưu nháp máy</span>
          </button>
          <button type="button" (click)="savePost('draft')" [disabled]="saving()" class="bg-cardBg hover:bg-borderDark border border-borderDark text-gray-200 text-xs font-semibold px-4 py-2.5 rounded-xl transition flex items-center space-x-1.5">
            <i class="fa-regular fa-floppy-disk"></i><span>Lưu nháp</span>
          </button>
          <button type="button" (click)="savePost('pending')" [disabled]="saving()" class="bg-substackOrange hover:bg-substackOrangeHover text-white text-xs font-semibold px-5 py-2.5 rounded-xl transition shadow flex items-center space-x-1.5">
            <i class="fa-solid fa-paper-plane"></i>
            <span>{{ editingStatus() === 'rejected' ? 'Gửi duyệt lại' : 'Gửi duyệt bài' }}</span>
          </button>
        </div>
      </div>

      <!-- Tabs -->
      <div class="flex flex-wrap items-center justify-between gap-3 bg-sidebarBg border border-borderDark rounded-2xl p-1.5 text-xs">
        <div class="flex items-center gap-1.5 flex-wrap">
          <button type="button" (click)="activeTab.set('write')" class="px-4 py-2 rounded-xl font-semibold transition flex items-center space-x-1.5" [class.bg-substackOrange]="activeTab() === 'write'" [class.text-white]="activeTab() === 'write'" [class.text-gray-300]="activeTab() !== 'write'">
            <i class="fa-solid fa-pen-nib"></i><span>Soạn thảo</span>
          </button>
          <button type="button" (click)="activeTab.set('preview')" class="px-4 py-2 rounded-xl font-medium transition flex items-center space-x-1.5" [class.bg-substackOrange]="activeTab() === 'preview'" [class.text-white]="activeTab() === 'preview'" [class.text-gray-300]="activeTab() !== 'preview'">
            <i class="fa-regular fa-eye"></i><span>Xem trước bài</span>
          </button>
          <button type="button" (click)="activeTab.set('drafts')" class="px-4 py-2 rounded-xl font-medium transition flex items-center space-x-1.5" [class.bg-substackOrange]="activeTab() === 'drafts'" [class.text-white]="activeTab() === 'drafts'" [class.text-gray-300]="activeTab() !== 'drafts'">
            <i class="fa-regular fa-folder-open"></i><span>Bản nháp</span>
            <span class="bg-darkBg border border-borderDark text-[10px] px-1.5 py-0.5 rounded-full tabular-nums">{{ localDrafts().length }}</span>
          </button>
        </div>
        <div class="px-3 text-[11px] text-gray-400 tabular-nums">{{ wordStats().words }} từ • ~{{ wordStats().minutes }} phút đọc</div>
      </div>

      @if (editingStatus() === 'rejected' && rejectReason()) {
        <div class="p-4 bg-rose-950/50 border border-rose-500/50 rounded-2xl space-y-2 text-xs">
          <div class="flex items-center space-x-2 text-rose-400 font-bold">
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
            <input id="postTitle" type="text" [(ngModel)]="title" (ngModelChange)="onTitleChange($event)" placeholder="Nhập tiêu đề ấn tượng và rõ nghĩa..." class="w-full bg-sidebarBg border border-borderDark focus:border-substackOrange rounded-2xl px-4 py-3.5 text-base sm:text-lg font-bold text-white focus:outline-none" />
          </div>

          <div class="flex items-center space-x-2 text-xs text-gray-400 bg-sidebarBg p-2.5 rounded-xl border border-borderDark">
            <span class="font-mono text-gray-500">Slug:</span>
            <span class="text-gray-500">/</span>
            <input type="text" [(ngModel)]="slug" placeholder="duong-dan-bai-viet" class="flex-1 bg-transparent border-none text-substackOrange font-mono text-xs focus:outline-none" />
            <button type="button" (click)="slug = generateSlug(title)" class="text-gray-400 hover:text-white" title="Tạo lại từ tiêu đề">
              <i class="fa-solid fa-rotate"></i>
            </button>
          </div>

          <div class="grid grid-cols-1 md:grid-cols-3 gap-4 bg-sidebarBg p-4 rounded-2xl border border-borderDark text-xs">
            <div>
              <label class="block text-gray-400 font-semibold mb-1">Ngôn ngữ bài viết *</label>
              <select [(ngModel)]="languageId" class="w-full bg-darkBg border border-borderDark rounded-xl p-2.5 text-white focus:outline-none focus:border-substackOrange">
                @for (l of languages(); track l.id) {
                  <option [ngValue]="l.id">{{ l.name_vi || l.code.toUpperCase() }}</option>
                }
              </select>
            </div>
            <div>
              <label class="block text-gray-400 font-semibold mb-1">Chuyên mục *</label>
              <select [(ngModel)]="categoryId" class="w-full bg-darkBg border border-borderDark rounded-xl p-2.5 text-white focus:outline-none focus:border-substackOrange">
                <option [ngValue]="null">-- Chọn chuyên mục --</option>
                @for (c of categories(); track c.id) {
                  <option [ngValue]="c.id">{{ c.name_vi || c.name || c.slug }}</option>
                }
              </select>
            </div>
            <div>
              <label class="block text-gray-400 font-semibold mb-1">Kênh xuất bản (Publication)</label>
              <select [(ngModel)]="publicationId" class="w-full bg-darkBg border border-borderDark rounded-xl p-2.5 text-white focus:outline-none focus:border-substackOrange">
                <option [ngValue]="null">Không (Mặc định)</option>
                @for (p of publications(); track p.id) {
                  <option [ngValue]="Number(p.id)">{{ p.name }}</option>
                }
              </select>
            </div>
          </div>

          <div class="bg-sidebarBg p-4 rounded-2xl border border-borderDark space-y-3 text-xs">
            <label class="block font-bold uppercase tracking-wider text-gray-400">
              <i class="fa-regular fa-image text-substackOrange mr-1"></i>Ảnh bìa bài viết
            </label>
            <div class="flex flex-col sm:flex-row gap-2.5">
              <input type="url" [(ngModel)]="coverImage" placeholder="https://..." class="flex-1 bg-darkBg border border-borderDark rounded-xl p-2.5 text-white focus:outline-none focus:border-substackOrange" />
              <label class="bg-cardBg hover:bg-borderDark border border-borderDark text-gray-300 px-4 py-2.5 rounded-xl cursor-pointer flex items-center justify-center space-x-1.5 font-medium">
                <i class="fa-solid fa-cloud-arrow-up"></i><span>Chọn tệp ảnh</span>
                <input type="file" accept="image/*" class="hidden" (change)="onCoverFileSelected($event)" />
              </label>
            </div>
            @if (coverImage) {
              <div class="relative rounded-2xl overflow-hidden aspect-video max-h-72 border border-borderDark">
                <img [src]="coverImage" alt="Ảnh bìa" class="w-full h-full object-cover" />
                <button type="button" (click)="coverImage = ''" class="absolute top-3 right-3 bg-rose-600/80 hover:bg-rose-600 text-white p-2 rounded-xl text-xs">
                  <i class="fa-solid fa-trash-can mr-1"></i>Xóa ảnh bìa
                </button>
              </div>
            }
          </div>

          <div class="bg-sidebarBg p-4 rounded-2xl border border-borderDark space-y-2">
            <label class="block text-xs font-bold uppercase tracking-wider text-gray-400">Gắn thẻ chủ đề</label>
            <div class="flex flex-wrap gap-2 text-xs">
              @for (t of tags(); track t.id) {
                <label class="flex items-center space-x-1.5 px-3 py-1.5 bg-cardBg border border-borderDark rounded-xl cursor-pointer hover:border-substackOrange transition">
                  <input type="checkbox" [checked]="selectedTagIds().has(t.id)" (change)="toggleTag(t.id)" class="rounded text-substackOrange bg-darkBg border-borderDark" />
                  <span class="text-gray-300"># {{ t.name_vi || t.name || t.slug }}</span>
                </label>
              }
            </div>
          </div>

          <div class="bg-sidebarBg border border-borderDark rounded-2xl overflow-hidden shadow-md">
            <div class="flex items-center justify-between border-b border-borderDark p-2 bg-cardBg/60 text-xs">
              <div class="flex items-center space-x-1 flex-wrap">
                <button type="button" (click)="insertTag('<b>', '</b>')" class="p-1.5 px-2.5 hover:bg-borderDark rounded text-gray-300 font-bold">B</button>
                <button type="button" (click)="insertTag('<i>', '</i>')" class="p-1.5 px-2.5 hover:bg-borderDark rounded text-gray-300 italic font-serif">I</button>
                <button type="button" (click)="insertTag('<h3>', '</h3>')" class="p-1.5 px-2 hover:bg-borderDark rounded text-gray-300 font-bold">H3</button>
                <button type="button" (click)="insertTag('<blockquote>', '</blockquote>')" class="p-1.5 px-2 hover:bg-borderDark rounded text-gray-300"><i class="fa-solid fa-quote-left"></i></button>
                <button type="button" (click)="insertTag('<code>', '</code>')" class="p-1.5 px-2 hover:bg-borderDark rounded text-gray-300 font-mono">&lt;/&gt;</button>
                <button type="button" (click)="insertTag('<p>', '</p>')" class="p-1.5 px-2 hover:bg-borderDark rounded text-gray-300">P</button>
              </div>
              <div class="flex space-x-1 bg-darkBg p-0.5 rounded-lg border border-borderDark">
                <button type="button" (click)="paneMode.set('edit')" class="px-3 py-1 rounded-md font-medium" [class.bg-substackOrange]="paneMode() === 'edit'" [class.text-white]="paneMode() === 'edit'">Soạn thảo</button>
                <button type="button" (click)="paneMode.set('preview')" class="px-3 py-1 rounded-md font-medium" [class.bg-substackOrange]="paneMode() === 'preview'" [class.text-white]="paneMode() === 'preview'">Xem trước</button>
              </div>
            </div>

            @if (paneMode() === 'edit') {
              <div class="p-4">
                <textarea [(ngModel)]="contentHtml" rows="14" placeholder="Viết nội dung bài viết bằng HTML hoặc văn bản tại đây..." class="w-full bg-transparent border-none text-sm text-gray-200 focus:outline-none resize-y leading-relaxed"></textarea>
              </div>
            } @else {
              <div class="p-6 prose prose-invert max-w-none text-sm sm:text-base leading-relaxed min-h-[300px] bg-darkBg/50" [innerHTML]="sanitizer.html(contentHtml)"></div>
            }
          </div>
        </div>
      } @else if (activeTab() === 'preview') {
        <div class="bg-sidebarBg border border-borderDark rounded-2xl p-6 sm:p-8 space-y-5 shadow-sm">
          <div class="flex items-center justify-between border-b border-borderDark pb-3 text-xs text-gray-400">
            <span class="font-semibold text-substackOrange uppercase tracking-wider">Bản xem trước bài viết</span>
            <button type="button" (click)="activeTab.set('write')" class="text-gray-300 hover:text-white underline">Quay lại soạn thảo</button>
          </div>
          <h2 class="text-2xl sm:text-3xl font-extrabold text-white">{{ title || 'Bài viết chưa có tiêu đề' }}</h2>
          @if (coverImage) {
            <div class="rounded-2xl overflow-hidden aspect-video max-h-80 border border-borderDark">
              <img [src]="coverImage" class="w-full h-full object-cover" alt="" />
            </div>
          }
          <div class="prose prose-invert max-w-none text-sm sm:text-base text-gray-200 leading-relaxed" [innerHTML]="sanitizer.html(contentHtml)"></div>
        </div>
      } @else {
        <div class="bg-sidebarBg border border-borderDark rounded-2xl p-5 space-y-4 shadow-sm">
          <div class="flex items-center justify-between border-b border-borderDark pb-3">
            <div>
              <h2 class="text-sm font-bold text-white">Bản nháp lưu trên trình duyệt</h2>
              <p class="text-xs text-gray-400">Dùng để khôi phục nhanh nếu bạn chưa muốn gửi lên máy chủ.</p>
            </div>
            <button type="button" (click)="saveLocalDraft(true)" class="bg-cardBg hover:bg-borderDark border border-borderDark text-xs text-white px-3 py-1.5 rounded-xl">+ Lưu bản hiện tại</button>
          </div>
          @if (localDrafts().length === 0) {
            <p class="text-gray-500 py-4 text-center text-xs">Chưa có bản nháp nào trên trình duyệt.</p>
          } @else {
            <div class="space-y-3 text-xs">
              @for (d of localDrafts(); track d.id) {
                <div class="bg-darkBg border border-borderDark rounded-xl p-3.5 flex items-center justify-between gap-3">
                  <div class="min-w-0">
                    <p class="font-bold text-white truncate">{{ d.title }}</p>
                    <p class="text-[11px] text-gray-500">Cập nhật: {{ layout.formatDate(d.updated_at) }}</p>
                  </div>
                  <div class="flex items-center gap-2 flex-shrink-0">
                    <button type="button" (click)="loadLocalDraft(d)" class="px-3 py-1.5 rounded-lg bg-substackOrange text-white font-semibold">Mở</button>
                    <button type="button" (click)="deleteLocalDraft(d.id)" class="px-2.5 py-1.5 rounded-lg bg-cardBg border border-borderDark text-rose-400">Xóa</button>
                  </div>
                </div>
              }
            </div>
          }
        </div>
      }
    </main>
  `,
})
export class PostEditorComponent implements OnInit {
  readonly layout = inject(LayoutStateService);
  readonly sanitizer = inject(SanitizeService);
  private readonly session = inject(AuthSessionService);
  private readonly http = inject(HttpClient);
  private readonly toast = inject(ToastService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly apiOrigin = inject(API_ORIGIN);
  private readonly platformId = inject(PLATFORM_ID);

  readonly Number = Number;
  readonly activeTab = signal<'write' | 'preview' | 'drafts'>('write');
  readonly paneMode = signal<'edit' | 'preview'>('edit');
  readonly saving = signal(false);

  readonly editingPostId = signal<string | null>(null);
  readonly editingStatus = signal('');
  readonly rejectReason = signal('');

  readonly languages = signal<LanguageItem[]>([
    { id: 1, code: 'vi', name_vi: 'Tiếng Việt', name_en: 'Vietnamese' },
    { id: 2, code: 'en', name_vi: 'Tiếng Anh', name_en: 'English' },
  ]);
  readonly categories = signal<CategoryItem[]>([]);
  readonly tags = signal<TagItem[]>([]);
  readonly publications = signal<PubItem[]>([]);
  readonly selectedTagIds = signal<Set<number>>(new Set());
  readonly localDrafts = signal<LocalDraft[]>([]);

  title = '';
  slug = '';
  contentHtml = '';
  coverImage = '';
  languageId: number | null = 1;
  categoryId: number | null = null;
  publicationId: number | null = null;

  readonly wordStats = computed(() => {
    const raw = (this.contentHtml || '').replace(/<[^>]*>?/gm, ' ').trim();
    const words = raw ? raw.split(/\s+/).length : 0;
    return { words, minutes: Math.max(1, Math.ceil(words / 200)) };
  });

  ngOnInit(): void {
    if (!isPlatformBrowser(this.platformId)) return;
    this.localDrafts.set(this.readLocalDrafts());
    void this.initEditor();
  }

  private async initEditor(): Promise<void> {
    await Promise.all([this.loadMeta(), this.loadPublications()]);
    const idParam = this.route.snapshot.queryParamMap.get('id');
    if (idParam) {
      this.editingPostId.set(idParam);
      await this.loadPostForEdit(idParam);
    }
  }

  private async loadMeta(): Promise<void> {
    try {
      const [langs, cats, tags] = await Promise.all([
        firstValueFrom(this.http.get<any>(`${this.apiOrigin}/api/languages`)).catch(() => null),
        firstValueFrom(this.http.get<any>(`${this.apiOrigin}/api/categories`)).catch(() => null),
        firstValueFrom(this.http.get<any>(`${this.apiOrigin}/api/tags`)).catch(() => null),
      ]);
      if (Array.isArray(langs?.data) && langs.data.length) this.languages.set(langs.data);
      if (Array.isArray(cats?.data)) this.categories.set(cats.data);
      if (Array.isArray(tags?.data)) this.tags.set(tags.data);
    } catch {
      // ignore
    }
  }

  private async loadPublications(): Promise<void> {
    const me = this.layout.currentUser();
    if (!me?.id) return;
    try {
      const res = await firstValueFrom(
        this.http.get<any>(`${this.apiOrigin}/api/publications`, { headers: this.session.buildHeaders(false) }),
      );
      const list: PubItem[] = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];
      this.publications.set(list.filter((p) => !p.owner_id || String(p.owner_id) === String(me.id)));
    } catch {
      // ignore
    }
  }

  private async loadPostForEdit(idParam: string): Promise<void> {
    try {
      const res = await firstValueFrom(
        this.http.get<any>(`${this.apiOrigin}/posts/mine`, { headers: this.session.buildHeaders(false) }),
      );
      const list = Array.isArray(res?.data) ? res.data : [];
      const post = list.find((p: any) => String(p.id) === String(idParam));
      if (!post) return;

      this.editingStatus.set(post.status || '');
      this.title = post.title || '';
      this.slug = post.slug || '';
      this.contentHtml = post.content_html ?? post.content ?? '';
      this.coverImage = post.cover_image ?? post.thumbnail_url ?? '';
      this.languageId = post.language_id ? Number(post.language_id) : 1;
      this.categoryId = post.category_id ? Number(post.category_id) : null;
      this.publicationId = post.publication_id ? Number(post.publication_id) : null;
      if (Array.isArray(post.tags)) {
        this.selectedTagIds.set(new Set(post.tags.map((t: any) => Number(typeof t === 'object' ? t.id : t)).filter((n: number) => n > 0)));
      }
      if (post.status === 'rejected') {
        this.rejectReason.set(post.rejection_reason || post.reject_reason || 'Bài viết bị từ chối kiểm duyệt.');
      }
    } catch {
      // ignore
    }
  }

  onTitleChange(val: string): void {
    if (!this.editingPostId()) this.slug = this.generateSlug(val);
  }

  generateSlug(text: string): string {
    return String(text || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9 -]/g, '')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-');
  }

  toggleTag(id: number): void {
    const next = new Set(this.selectedTagIds());
    if (next.has(id)) next.delete(id);
    else next.add(id);
    this.selectedTagIds.set(next);
  }

  insertTag(open: string, close: string): void {
    this.contentHtml = `${this.contentHtml || ''}${open}${close}`;
  }

  onCoverFileSelected(event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) return;
    if (file.size > 3 * 1024 * 1024) {
      this.toast.show('Ảnh bìa tối đa 3MB.', 'warning');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      this.coverImage = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  }

  private readLocalDrafts(): LocalDraft[] {
    try {
      const raw = JSON.parse(localStorage.getItem(LOCAL_DRAFTS_KEY) || '[]');
      return Array.isArray(raw) ? raw : [];
    } catch {
      return [];
    }
  }

  saveLocalDraft(showToast = false): void {
    if (!this.title.trim() && !this.contentHtml.trim()) {
      if (showToast) this.toast.show('Chưa có nội dung để lưu nháp.', 'warning');
      return;
    }
    const draft: LocalDraft = {
      id: this.editingPostId() ? `edit-${this.editingPostId()}` : 'new-draft',
      title: this.title.trim() || 'Bản nháp chưa đặt tên',
      slug: this.slug.trim() || this.generateSlug(this.title),
      language_id: String(this.languageId ?? ''),
      category_slug: '',
      publication_id: String(this.publicationId ?? ''),
      cover_image: this.coverImage.trim(),
      content_html: this.contentHtml.trim(),
      tag_ids: Array.from(this.selectedTagIds()),
      updated_at: new Date().toISOString(),
    };
    const next = [draft, ...this.readLocalDrafts().filter((d) => d.id !== draft.id)].slice(0, 10);
    localStorage.setItem(LOCAL_DRAFTS_KEY, JSON.stringify(next));
    this.localDrafts.set(next);
    if (showToast) this.toast.show('Đã lưu bản nháp trên máy.', 'success');
  }

  loadLocalDraft(d: LocalDraft): void {
    this.title = d.title || '';
    this.slug = d.slug || '';
    this.languageId = d.language_id ? Number(d.language_id) : 1;
    this.publicationId = d.publication_id ? Number(d.publication_id) : null;
    this.coverImage = d.cover_image || '';
    this.contentHtml = d.content_html || '';
    this.selectedTagIds.set(new Set(d.tag_ids || []));
    this.activeTab.set('write');
    this.toast.show('Đã khôi phục bản nháp.', 'info');
  }

  deleteLocalDraft(id: string): void {
    const next = this.readLocalDrafts().filter((d) => d.id !== id);
    localStorage.setItem(LOCAL_DRAFTS_KEY, JSON.stringify(next));
    this.localDrafts.set(next);
  }

  async savePost(newStatus: 'draft' | 'pending'): Promise<void> {
    if (!this.title.trim()) {
      this.activeTab.set('write');
      this.toast.show('Vui lòng nhập tiêu đề bài viết.', 'warning');
      return;
    }
    if (!this.contentHtml.trim()) {
      this.activeTab.set('write');
      this.toast.show('Vui lòng nhập nội dung bài viết.', 'warning');
      return;
    }

    const langObj = this.languages().find((l) => l.id === this.languageId);
    const payload = {
      title: this.title.trim(),
      slug: this.slug.trim() || this.generateSlug(this.title),
      content_html: this.contentHtml.trim(),
      cover_image: this.coverImage.trim(),
      language_id: this.languageId,
      original_language: langObj?.code || null,
      category_id: this.categoryId,
      publication_id: this.publicationId,
      tag_ids: Array.from(this.selectedTagIds()),
      status: newStatus,
    };

    this.saving.set(true);
    try {
      const id = this.editingPostId();
      const res = id
        ? await firstValueFrom(this.http.patch<any>(`${this.apiOrigin}/posts/${encodeURIComponent(id)}`, payload, { headers: this.session.buildHeaders(true) }))
        : await firstValueFrom(this.http.post<any>(`${this.apiOrigin}/posts`, payload, { headers: this.session.buildHeaders(true) }));

      this.toast.show(
        res?.message || (newStatus === 'pending' ? 'Đã gửi bài viết chờ kiểm duyệt.' : 'Đã lưu bản nháp.'),
        'success',
      );
      void this.router.navigate(['/my-posts']);
    } catch (err: any) {
      this.toast.show(err?.error?.message || 'Không thể lưu bài viết.', 'error');
    } finally {
      this.saving.set(false);
    }
  }
}
