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
import { ToastService } from '../../core/toast.service';
import { TranslatePipe } from '../../core/translate.pipe';

interface NoteSourcePost {
  id?: number | string;
  title?: string;
  slug?: string;
  author_name?: string;
}

interface NoteItem {
  id: number | string;
  content?: string;
  image_url?: string | null;
  created_at?: string;
  source_post?: NoteSourcePost | null;
}

@Component({
  selector: 'app-my-notes',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, TranslatePipe],
  template: `
    <main class="flex-1 min-w-0 px-4 sm:px-8 py-6 max-w-4xl w-full space-y-6 mx-auto">
      <div>
        <h1 class="text-2xl font-extrabold text-white tracking-tight flex items-center space-x-2">
          <i class="fa-regular fa-note-sticky text-substackOrange"></i>
          <span>{{ 'notes.title' | t:undefined:'Ghi chú của tôi' }}</span>
        </h1>
        <p class="text-xs text-gray-400 mt-1">
          {{ 'notes.subtitle' | t:undefined:'Xuất bản các ý tưởng ngắn, cập nhật tức thì tới những người theo dõi bạn.' }}
        </p>
      </div>

      <!-- Quick Note Composer -->
      <form (ngSubmit)="publishQuickNote()" class="bg-sidebarBg border border-borderDark rounded-2xl p-5 shadow-sm space-y-3" novalidate>
        <div class="flex items-start space-x-3">
          @if (layout.currentUser()?.avatar_url) {
            <img
              [src]="layout.currentUser()?.avatar_url"
              [alt]="'notes.avatar_alt' | t:undefined:'Avatar'"
              class="w-10 h-10 rounded-full object-cover border border-borderDark flex-shrink-0"
            />
          }
          <div class="flex-1 space-y-2">
            <textarea
              [(ngModel)]="noteContent"
              name="noteContentInput"
              rows="3"
              maxlength="280"
              [placeholder]="'notes.composer_placeholder' | t:undefined:'Bạn đang nghĩ gì? Hãy chia sẻ suy nghĩ ngắn tới độc giả...'"
              class="w-full bg-darkBg border border-borderDark rounded-xl p-3 text-xs sm:text-sm text-white focus:outline-none focus:border-substackOrange resize-none"
            ></textarea>

            @if (showImageRow()) {
              <div class="flex items-center space-x-2">
                <i class="fa-regular fa-image text-gray-400 text-xs"></i>
                <input
                  type="url"
                  [(ngModel)]="noteImageUrl"
                  name="noteImageUrlInput"
                  [placeholder]="'notes.image_placeholder' | t:undefined:'Dán link ảnh (https://...)'"
                  class="flex-1 bg-darkBg border border-borderDark rounded-lg px-3 py-1.5 text-xs text-white focus:outline-none focus:border-substackOrange"
                />
                <button type="button" (click)="toggleImageInput(false)" class="text-gray-400 hover:text-white text-xs">
                  <i class="fa-solid fa-xmark"></i>
                </button>
              </div>
            }
          </div>
        </div>

        <div class="flex items-center justify-between pt-2 border-t border-borderDark">
          <div class="flex items-center space-x-3 text-xs text-gray-400">
            <button
              type="button"
              (click)="toggleImageInput(true)"
              class="hover:text-substackOrange transition flex items-center space-x-1"
            >
              <i class="fa-regular fa-image"></i>
              <span>{{ 'notes.add_image' | t:undefined:'Thêm ảnh' }}</span>
            </button>
            <span
              class="text-[11px]"
              [class.text-amber-400]="noteContent.length >= 260"
              [class.font-bold]="noteContent.length >= 260"
              [class.text-gray-500]="noteContent.length < 260"
            >
              {{ noteContent.length }} / 280 {{ 'notes.chars' | t:undefined:'ký tự' }}
            </span>
          </div>

          <button
            type="submit"
            [disabled]="publishing()"
            class="bg-substackOrange hover:bg-substackOrangeHover disabled:opacity-60 text-white text-xs font-semibold px-5 py-2 rounded-xl transition shadow"
          >
            {{ 'notes.publish' | t:undefined:'Đăng ghi chú' }}
          </button>
        </div>
      </form>

      <!-- Notes History -->
      <div class="space-y-4">
        <div class="flex items-center justify-between border-b border-borderDark pb-2">
          <h2 class="text-sm font-bold text-white uppercase tracking-wider">
            {{ 'notes.history_heading' | t:undefined:'Lịch sử ghi chú đã đăng' }}
          </h2>
          <span class="text-xs text-gray-400">
            {{ 'notes.count' | t:{ count: notesList().length }:(notesList().length + ' ghi chú') }}
          </span>
        </div>

        @if (loading()) {
          <div class="space-y-4">
            @for (_ of [1, 2]; track $index) {
              <div class="bg-sidebarBg border border-borderDark rounded-2xl p-5 space-y-3 animate-pulse">
                <div class="w-1/3 h-4 bg-borderDark rounded"></div>
                <div class="w-full h-12 bg-borderDark rounded"></div>
              </div>
            }
          </div>
        } @else if (loadError()) {
          <div class="bg-sidebarBg border border-rose-900/40 rounded-2xl p-8 text-center space-y-3">
            <i class="fa-solid fa-triangle-exclamation text-rose-500 text-3xl"></i>
            <h3 class="text-sm font-bold text-white">{{ 'notes.error_title' | t:undefined:'Không thể tải ghi chú' }}</h3>
            <p class="text-xs text-gray-400">{{ loadError() }}</p>
            <button type="button" (click)="fetchNotes()" class="bg-substackOrange text-white text-xs px-4 py-2 rounded-lg">
              {{ 'common.retry' | t:undefined:'Thử lại' }}
            </button>
          </div>
        } @else if (notesList().length === 0) {
          <div class="bg-sidebarBg border border-borderDark rounded-2xl p-10 text-center space-y-2">
            <i class="fa-regular fa-note-sticky text-3xl text-gray-500"></i>
            <h3 class="text-sm font-bold text-white">{{ 'notes.empty_title' | t:undefined:'Chưa có ghi chú nào' }}</h3>
            <p class="text-xs text-gray-400">{{ 'notes.empty_desc' | t:undefined:'Hãy đăng ghi chú đầu tiên của bạn ở phía trên.' }}</p>
          </div>
        } @else {
          <div class="space-y-4">
            @for (note of pagedNotes(); track note.id) {
              <div class="bg-sidebarBg border border-borderDark rounded-2xl p-4 sm:p-5 space-y-3 shadow-sm">
                <div class="flex items-center justify-between">
                  <span class="text-xs text-gray-400">{{ layout.formatDate(note.created_at) }}</span>
                  <div class="flex items-center space-x-2 text-xs">
                    <button
                      type="button"
                      (click)="openEditNote(note)"
                      class="px-2.5 py-1 bg-cardBg hover:bg-borderDark text-gray-300 rounded-lg border border-borderDark"
                    >
                      <i class="fa-regular fa-pen-to-square mr-1"></i>
                      {{ 'common.edit' | t:undefined:'Sửa' }}
                    </button>
                    <button
                      type="button"
                      (click)="deleteNote(note.id)"
                      class="px-2.5 py-1 bg-cardBg hover:bg-red-950/60 text-gray-400 hover:text-red-400 rounded-lg border border-borderDark"
                    >
                      <i class="fa-regular fa-trash-can mr-1"></i>
                      {{ 'notes.delete' | t:undefined:'Xóa' }}
                    </button>
                  </div>
                </div>

                @if (note.content) {
                  <p class="text-xs sm:text-sm text-gray-200 leading-relaxed whitespace-pre-line">{{ note.content }}</p>
                }

                @if (note.source_post) {
                  <a
                    [routerLink]="['/post-detail']"
                    [queryParams]="{ slug: note.source_post.slug || '' }"
                    class="block bg-darkBg border border-borderDark hover:border-substackOrange/60 rounded-xl p-3 text-xs space-y-0.5 transition"
                  >
                    <span class="text-[10px] text-substackOrange font-semibold uppercase tracking-wide">
                      {{ 'notes.saved_post_badge' | t:undefined:'Bài viết đã lưu' }}
                    </span>
                    <div class="font-bold text-white line-clamp-2">{{ note.source_post.title || '' }}</div>
                    @if (note.source_post.author_name) {
                      <div class="text-[11px] text-gray-400">{{ note.source_post.author_name }}</div>
                    }
                  </a>
                }

                @if (note.image_url) {
                  <div class="rounded-xl overflow-hidden max-h-60 border border-borderDark">
                    <img
                      [src]="note.image_url"
                      [alt]="'notes.note_image_alt' | t:undefined:'Ảnh ghi chú'"
                      class="w-full h-full object-cover"
                    />
                  </div>
                }
              </div>
            }
          </div>

          <!-- Pagination -->
          @if (totalPages() > 1) {
            <div class="flex items-center justify-between pt-2 text-xs text-gray-400">
              <div class="flex items-center gap-2">
                <span>Hiển thị</span>
                <select
                  [ngModel]="pageSize()"
                  (ngModelChange)="onPageSizeChange($event)"
                  class="bg-sidebarBg border border-borderDark rounded-lg px-2 py-1 text-white"
                >
                  <option [ngValue]="10">10</option>
                  <option [ngValue]="20">20</option>
                  <option [ngValue]="50">50</option>
                </select>
                <span>/ trang</span>
              </div>
              <div class="flex items-center gap-2">
                <button
                  type="button"
                  [disabled]="page() <= 1"
                  (click)="page.set(page() - 1)"
                  class="px-3 py-1.5 rounded-lg bg-cardBg border border-borderDark disabled:opacity-40 hover:bg-borderDark"
                >
                  Trước
                </button>
                <span class="tabular-nums">{{ page() }} / {{ totalPages() }}</span>
                <button
                  type="button"
                  [disabled]="page() >= totalPages()"
                  (click)="page.set(page() + 1)"
                  class="px-3 py-1.5 rounded-lg bg-cardBg border border-borderDark disabled:opacity-40 hover:bg-borderDark"
                >
                  Sau
                </button>
              </div>
            </div>
          }
        }
      </div>
    </main>

    <!-- Edit Note Modal -->
    @if (editModalOpen()) {
      <div class="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
        <div class="bg-sidebarBg border border-borderDark rounded-2xl w-full max-w-md p-6 relative shadow-2xl space-y-4">
          <div class="flex items-center justify-between border-b border-borderDark pb-3">
            <h3 class="font-bold text-white text-sm">{{ 'notes.edit_title' | t:undefined:'Chỉnh sửa ghi chú' }}</h3>
            <button type="button" (click)="closeEditNoteModal()" class="text-gray-400 hover:text-white">
              <i class="fa-solid fa-xmark"></i>
            </button>
          </div>
          <form (ngSubmit)="saveEditNote()" class="space-y-3" novalidate>
            <textarea
              [(ngModel)]="editContent"
              name="editNoteContent"
              rows="4"
              maxlength="280"
              [placeholder]="'notes.edit_placeholder' | t:undefined:'Nội dung ghi chú...'"
              class="w-full bg-darkBg border border-borderDark rounded-xl p-3 text-xs text-white focus:outline-none focus:border-substackOrange"
            ></textarea>
            <div>
              <label class="block text-xs text-gray-400 mb-1" for="editNoteImageUrl">
                {{ 'notes.image_label' | t:undefined:'Link ảnh:' }}
              </label>
              <input
                id="editNoteImageUrl"
                type="url"
                [(ngModel)]="editImageUrl"
                name="editNoteImageUrl"
                class="w-full bg-darkBg border border-borderDark rounded-xl p-2.5 text-xs text-white focus:outline-none focus:border-substackOrange"
              />
            </div>
            <div class="flex justify-end space-x-2 pt-2 border-t border-borderDark">
              <button
                type="button"
                (click)="closeEditNoteModal()"
                class="px-4 py-2 bg-cardBg text-gray-300 text-xs rounded-xl hover:bg-borderDark"
              >
                {{ 'common.cancel' | t:undefined:'Hủy' }}
              </button>
              <button
                type="submit"
                [disabled]="savingEdit()"
                class="px-5 py-2 bg-substackOrange hover:bg-substackOrangeHover disabled:opacity-60 text-white text-xs font-semibold rounded-xl shadow"
              >
                {{ 'notes.save' | t:undefined:'Lưu cập nhật' }}
              </button>
            </div>
          </form>
        </div>
      </div>
    }
  `,
})
export class MyNotesComponent implements OnInit {
  readonly layout = inject(LayoutStateService);
  private readonly session = inject(AuthSessionService);
  private readonly http = inject(HttpClient);
  private readonly toast = inject(ToastService);
  private readonly i18n = inject(I18nService);
  private readonly router = inject(Router);
  private readonly apiOrigin = inject(API_ORIGIN);
  private readonly platformId = inject(PLATFORM_ID);

  readonly notesList = signal<NoteItem[]>([]);
  readonly loading = signal(false);
  readonly loadError = signal('');
  readonly publishing = signal(false);
  readonly savingEdit = signal(false);
  readonly showImageRow = signal(false);

  readonly page = signal(1);
  readonly pageSize = signal(10);
  readonly totalPages = computed(() => Math.max(1, Math.ceil(this.notesList().length / this.pageSize())));
  readonly pagedNotes = computed(() => {
    const start = (this.page() - 1) * this.pageSize();
    return this.notesList().slice(start, start + this.pageSize());
  });

  readonly editModalOpen = signal(false);
  private editingNoteId: string | number | null = null;

  noteContent = '';
  noteImageUrl = '';
  editContent = '';
  editImageUrl = '';

  private get notesApiBase(): string {
    return `${this.apiOrigin}/api/notes`;
  }

  ngOnInit(): void {
    if (!isPlatformBrowser(this.platformId)) return;
    void this.fetchNotes();
  }

  toggleImageInput(show: boolean): void {
    this.showImageRow.set(show);
    if (!show) this.noteImageUrl = '';
  }

  onPageSizeChange(size: number): void {
    this.pageSize.set(Number(size) || 10);
    this.page.set(1);
  }

  async fetchNotes(): Promise<void> {
    const user = this.layout.currentUser();
    if (!user?.id) {
      this.notesList.set([]);
      this.loadError.set('Vui lòng đăng nhập để xem ghi chú của bạn.');
      return;
    }

    this.loading.set(true);
    this.loadError.set('');

    try {
      const res = await firstValueFrom(
        this.http.get<any>(`${this.notesApiBase}?authorId=${encodeURIComponent(String(user.id))}`, {
          headers: this.session.buildHeaders(true),
        }),
      );
      const list = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];
      this.notesList.set(list);
      if (this.page() > this.totalPages()) this.page.set(1);
    } catch (err: any) {
      if (err?.status === 401) {
        this.layout.clearSession();
        void this.router.navigate(['/login'], { queryParams: { redirect: '/my-notes' } });
        return;
      }
      this.loadError.set(err?.error?.message || err?.message || this.i18n.t('notes.load_error', undefined, 'Không thể tải ghi chú.'));
      this.notesList.set([]);
    } finally {
      this.loading.set(false);
    }
  }

  async publishQuickNote(): Promise<void> {
    if (!this.layout.isLoggedIn()) {
      this.layout.openAuthModal();
      return;
    }
    const content = this.noteContent.trim();
    const image_url = this.noteImageUrl.trim() || null;
    if (!content) {
      this.toast.show('Vui lòng nhập nội dung ghi chú.', 'warning');
      return;
    }

    this.publishing.set(true);
    try {
      await firstValueFrom(
        this.http.post(
          this.notesApiBase,
          { content, image_url },
          { headers: this.session.buildHeaders(true) },
        ),
      );
      this.noteContent = '';
      this.toggleImageInput(false);
      this.toast.show(this.i18n.t('notes.published', undefined, 'Đã đăng ghi chú!'), 'success');
      await this.fetchNotes();
    } catch (err: any) {
      this.toast.show(err?.error?.message || err?.message || 'Không thể đăng ghi chú.', 'error');
    } finally {
      this.publishing.set(false);
    }
  }

  openEditNote(note: NoteItem): void {
    this.editingNoteId = note.id;
    this.editContent = note.content || '';
    this.editImageUrl = note.image_url || '';
    this.editModalOpen.set(true);
  }

  closeEditNoteModal(): void {
    this.editModalOpen.set(false);
    this.editingNoteId = null;
  }

  async saveEditNote(): Promise<void> {
    if (this.editingNoteId === null) return;
    const content = this.editContent.trim();
    const image_url = this.editImageUrl.trim() || null;
    if (!content) {
      this.toast.show('Vui lòng nhập nội dung ghi chú.', 'warning');
      return;
    }

    this.savingEdit.set(true);
    try {
      await firstValueFrom(
        this.http.patch(
          `${this.notesApiBase}/${encodeURIComponent(String(this.editingNoteId))}`,
          { content, image_url },
          { headers: this.session.buildHeaders(true) },
        ),
      );
      this.closeEditNoteModal();
      this.toast.show(this.i18n.t('notes.updated', undefined, 'Đã cập nhật ghi chú.'), 'success');
      await this.fetchNotes();
    } catch (err: any) {
      this.toast.show(err?.error?.message || err?.message || 'Không thể cập nhật ghi chú.', 'error');
    } finally {
      this.savingEdit.set(false);
    }
  }

  async deleteNote(id: number | string): Promise<void> {
    if (isPlatformBrowser(this.platformId) && !window.confirm('Bạn có chắc muốn xóa ghi chú này không?')) {
      return;
    }
    try {
      await firstValueFrom(
        this.http.delete(`${this.notesApiBase}/${encodeURIComponent(String(id))}`, {
          headers: this.session.buildHeaders(true),
        }),
      );
      this.notesList.update((list) => list.filter((n) => String(n.id) !== String(id)));
      this.toast.show(this.i18n.t('notes.deleted', undefined, 'Đã xóa ghi chú.'), 'success');
    } catch (err: any) {
      this.toast.show(err?.error?.message || err?.message || 'Không thể xóa ghi chú.', 'error');
    }
  }
}
