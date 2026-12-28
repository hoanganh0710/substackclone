import { CommonModule, isPlatformBrowser } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, OnInit, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import {
  resolveApiOrigin,
  safeGetLocalStorage,
  safeRemoveLocalStorage,
} from '../../core/api-origin';

interface SourcePostRef {
  id?: number | string;
  slug?: string;
  title?: string;
  author_name?: string;
}

interface NoteItem {
  id: number | string;
  content?: string;
  image_url?: string | null;
  created_at?: string;
  source_post?: SourcePostRef | null;
}

interface CurrentUser {
  id: number | string;
  avatar_url?: string | null;
  display_name?: string;
  handle?: string;
}

@Component({
  selector: 'app-my-notes-page',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <main class="flex-1 min-w-0 px-4 sm:px-8 py-6 max-w-4xl w-full space-y-6 text-gray-200">
      <div>
        <h1 class="text-2xl font-extrabold text-white tracking-tight flex items-center gap-2">
          <i class="fa-regular fa-note-sticky text-substackOrange"></i>
          <span>Ghi chú của tôi</span>
        </h1>
        <p class="text-xs text-gray-400 mt-1">
          Xuất bản các ý tưởng ngắn, cập nhật tức thì tới những người theo dõi bạn.
        </p>
      </div>

      <form (ngSubmit)="publishQuickNote()" class="bg-sidebarBg border border-borderDark rounded-2xl p-5 shadow-sm space-y-3" novalidate>
        <div class="flex items-start gap-3">
          @if (currentUser()?.avatar_url) {
            <img
              [src]="currentUser()?.avatar_url"
              alt="Avatar"
              class="w-10 h-10 rounded-full object-cover border border-borderDark shrink-0"
            />
          }
          <div class="flex-1 space-y-2">
            <textarea
              name="noteContent"
              [(ngModel)]="noteContent"
              rows="3"
              maxlength="280"
              placeholder="Bạn đang nghĩ gì? Hãy chia sẻ suy nghĩ ngắn tới độc giả..."
              class="w-full bg-darkBg border border-borderDark rounded-xl p-3 text-xs sm:text-sm text-white focus:outline-none focus:border-substackOrange resize-none"
            ></textarea>

            @if (showImageInput()) {
              <div class="flex items-center gap-2">
                <i class="fa-regular fa-image text-gray-400 text-xs"></i>
                <input
                  type="url"
                  name="noteImageUrl"
                  [(ngModel)]="noteImageUrl"
                  placeholder="Dán link ảnh (https://...)"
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
          <div class="flex items-center gap-3 text-xs text-gray-400">
            <button type="button" (click)="toggleImageInput(true)" class="hover:text-substackOrange transition flex items-center gap-1">
              <i class="fa-regular fa-image"></i>
              <span>Thêm ảnh</span>
            </button>
            <span
              class="text-[11px] tabular-nums"
              [class]="noteContent.length >= 260 ? 'text-amber-400 font-bold' : 'text-gray-500'"
            >
              {{ noteContent.length }} / 280 ký tự
            </span>
          </div>

          <button
            type="submit"
            [disabled]="publishing()"
            class="bg-substackOrange hover:bg-substackOrangeHover disabled:opacity-60 text-white text-xs font-semibold px-5 py-2 rounded-xl transition shadow"
          >
            Đăng ghi chú
          </button>
        </div>
      </form>

      <div class="space-y-4">
        <div class="flex items-center justify-between border-b border-borderDark pb-2">
          <h2 class="text-sm font-bold text-white uppercase tracking-wider">Lịch sử ghi chú đã đăng</h2>
          <span class="text-xs text-gray-400 tabular-nums">{{ notes().length }} ghi chú</span>
        </div>

        @if (loading()) {
          <div class="space-y-4 animate-pulse">
            <div class="bg-sidebarBg border border-borderDark rounded-2xl p-5 h-28"></div>
            <div class="bg-sidebarBg border border-borderDark rounded-2xl p-5 h-28"></div>
          </div>
        } @else if (errorMessage()) {
          <div class="bg-sidebarBg border border-rose-900/40 rounded-2xl p-8 text-center space-y-3">
            <i class="fa-solid fa-triangle-exclamation text-rose-500 text-3xl"></i>
            <h3 class="text-sm font-bold text-white">Không thể tải ghi chú</h3>
            <p class="text-xs text-gray-400">{{ errorMessage() }}</p>
            <button type="button" (click)="fetchNotes()" class="bg-substackOrange text-white text-xs px-4 py-2 rounded-lg">
              Thử lại
            </button>
          </div>
        } @else if (notes().length === 0) {
          <div class="bg-sidebarBg border border-borderDark rounded-2xl p-10 text-center space-y-2">
            <i class="fa-regular fa-note-sticky text-3xl text-gray-500"></i>
            <h3 class="text-sm font-bold text-white">Chưa có ghi chú nào</h3>
            <p class="text-xs text-gray-400">Bắt đầu viết ghi chú đầu tiên ở khung phía trên.</p>
          </div>
        } @else {
          <div class="space-y-4">
            @for (note of pagedNotes(); track note.id) {
              <article class="bg-sidebarBg border border-borderDark rounded-2xl p-4 sm:p-5 space-y-3 shadow-sm">
                <div class="flex items-center justify-between gap-2">
                  <span class="text-xs text-gray-400">{{ formatDate(note.created_at) }}</span>
                  <div class="flex items-center gap-2 text-xs">
                    <button
                      type="button"
                      (click)="openEditNote(note)"
                      class="px-2.5 py-1 bg-cardBg hover:bg-borderDark text-gray-300 rounded-lg border border-borderDark"
                    >
                      <i class="fa-regular fa-pen-to-square mr-1"></i> Sửa
                    </button>
                    <button
                      type="button"
                      (click)="deleteNote(note.id)"
                      class="px-2.5 py-1 bg-cardBg hover:bg-red-950/60 text-gray-400 hover:text-red-400 rounded-lg border border-borderDark"
                    >
                      <i class="fa-regular fa-trash-can mr-1"></i> Xóa
                    </button>
                  </div>
                </div>

                @if (note.content) {
                  <p class="text-xs sm:text-sm text-gray-200 leading-relaxed whitespace-pre-line">{{ note.content }}</p>
                }

                @if (note.source_post; as sp) {
                  <a
                    [routerLink]="['/post-detail']"
                    [queryParams]="{ slug: sp.slug || '' }"
                    class="block bg-darkBg border border-borderDark hover:border-substackOrange/60 rounded-xl p-3 text-xs space-y-0.5 transition"
                  >
                    <span class="text-[10px] text-substackOrange font-semibold uppercase tracking-wide">Bài viết đã lưu</span>
                    <div class="font-bold text-white line-clamp-2">{{ sp.title || '' }}</div>
                    @if (sp.author_name) {
                      <div class="text-[11px] text-gray-400">{{ sp.author_name }}</div>
                    }
                  </a>
                }

                @if (note.image_url) {
                  <div class="rounded-xl overflow-hidden max-h-60 border border-borderDark">
                    <img [src]="note.image_url" alt="Ảnh ghi chú" class="w-full h-full object-cover" />
                  </div>
                }
              </article>
            }
          </div>

          @if (totalPages() > 1) {
            <div class="flex items-center justify-between pt-2 text-xs text-gray-400">
              <span>Trang {{ currentPage() }} / {{ totalPages() }}</span>
              <div class="flex items-center gap-2">
                <button
                  type="button"
                  [disabled]="currentPage() <= 1"
                  (click)="currentPage.set(currentPage() - 1)"
                  class="px-3 py-1.5 rounded-lg bg-sidebarBg border border-borderDark disabled:opacity-40"
                >
                  Trước
                </button>
                <button
                  type="button"
                  [disabled]="currentPage() >= totalPages()"
                  (click)="currentPage.set(currentPage() + 1)"
                  class="px-3 py-1.5 rounded-lg bg-sidebarBg border border-borderDark disabled:opacity-40"
                >
                  Sau
                </button>
              </div>
            </div>
          }
        }
      </div>

      @if (editingNoteId() !== null) {
        <div class="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
          <div class="bg-sidebarBg border border-borderDark rounded-2xl w-full max-w-md p-6 shadow-2xl space-y-4">
            <div class="flex items-center justify-between border-b border-borderDark pb-3">
              <h3 class="font-bold text-white text-sm">Chỉnh sửa ghi chú</h3>
              <button type="button" (click)="closeEditModal()" class="text-gray-400 hover:text-white">
                <i class="fa-solid fa-xmark"></i>
              </button>
            </div>
            <form (ngSubmit)="saveEditNote()" class="space-y-3" novalidate>
              <textarea
                name="editContent"
                [(ngModel)]="editContent"
                rows="4"
                maxlength="280"
                placeholder="Nội dung ghi chú..."
                class="w-full bg-darkBg border border-borderDark rounded-xl p-3 text-xs text-white focus:outline-none focus:border-substackOrange"
              ></textarea>
              <div>
                <label class="block text-xs text-gray-400 mb-1" for="editNoteImageUrl">Link ảnh:</label>
                <input
                  id="editNoteImageUrl"
                  type="url"
                  name="editImageUrl"
                  [(ngModel)]="editImageUrl"
                  class="w-full bg-darkBg border border-borderDark rounded-xl p-2.5 text-xs text-white focus:outline-none focus:border-substackOrange"
                />
              </div>
              <div class="flex justify-end gap-2 pt-2 border-t border-borderDark">
                <button type="button" (click)="closeEditModal()" class="px-4 py-2 bg-cardBg text-gray-300 text-xs rounded-xl hover:bg-borderDark">
                  Hủy
                </button>
                <button
                  type="submit"
                  [disabled]="savingEdit()"
                  class="px-5 py-2 bg-substackOrange hover:bg-substackOrangeHover disabled:opacity-60 text-white text-xs font-semibold rounded-xl shadow"
                >
                  Lưu cập nhật
                </button>
              </div>
            </form>
          </div>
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
export class MyNotesPage implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly apiOrigin = resolveApiOrigin();
  private readonly notesApiBase = `${this.apiOrigin}/api/notes`;
  private readonly pageSize = 10;

  readonly currentUser = signal<CurrentUser | null>(null);
  readonly notes = signal<NoteItem[]>([]);
  readonly loading = signal(false);
  readonly errorMessage = signal('');
  readonly showImageInput = signal(false);
  readonly publishing = signal(false);
  readonly editingNoteId = signal<number | string | null>(null);
  readonly savingEdit = signal(false);
  readonly currentPage = signal(1);
  readonly toast = signal<string | null>(null);

  noteContent = '';
  noteImageUrl = '';
  editContent = '';
  editImageUrl = '';

  readonly totalPages = computed(() => Math.max(1, Math.ceil(this.notes().length / this.pageSize)));
  readonly pagedNotes = computed(() => {
    const start = (this.currentPage() - 1) * this.pageSize;
    return this.notes().slice(start, start + this.pageSize);
  });

  async ngOnInit(): Promise<void> {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }
    this.loadSessionUser();
    await this.fetchNotes();
  }

  private loadSessionUser(): void {
    try {
      const raw = safeGetLocalStorage('current_user') || safeGetLocalStorage('user');
      if (raw) {
        const parsed = JSON.parse(raw) as CurrentUser;
        if (parsed?.id) this.currentUser.set(parsed);
      }
    } catch {
      this.currentUser.set(null);
    }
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
    return Number.isNaN(d.getTime()) ? raw : d.toLocaleString('vi-VN');
  }

  toggleImageInput(show: boolean): void {
    this.showImageInput.set(show);
    if (!show) this.noteImageUrl = '';
  }

  async fetchNotes(): Promise<void> {
    const user = this.currentUser();
    if (!user?.id) {
      this.notes.set([]);
      this.errorMessage.set('Vui lòng đăng nhập để xem ghi chú của bạn.');
      return;
    }

    this.loading.set(true);
    this.errorMessage.set('');
    try {
      const res = await firstValueFrom(
        this.http.get<{ data?: NoteItem[] } | NoteItem[]>(
          `${this.notesApiBase}?authorId=${encodeURIComponent(String(user.id))}`
        )
      );
      const list = Array.isArray(res) ? res : Array.isArray(res?.data) ? res.data : [];
      this.notes.set(list);
      this.currentPage.set(1);
    } catch (err: unknown) {
      const status = (err as { status?: number })?.status;
      if (status === 401) {
        safeRemoveLocalStorage('auth_token');
        await this.router.navigate(['/login'], { queryParams: { redirect: '/my-notes' } });
        return;
      }
      this.notes.set([]);
      this.errorMessage.set('Không thể tải danh sách ghi chú.');
    } finally {
      this.loading.set(false);
    }
  }

  async publishQuickNote(): Promise<void> {
    const content = this.noteContent.trim();
    const imageUrl = this.noteImageUrl.trim() || null;
    if (!content) {
      this.notify('Vui lòng nhập nội dung ghi chú.');
      return;
    }

    this.publishing.set(true);
    try {
      await firstValueFrom(this.http.post(this.notesApiBase, { content, image_url: imageUrl }));
      this.noteContent = '';
      this.noteImageUrl = '';
      this.toggleImageInput(false);
      this.notify('Đã đăng ghi chú.');
      await this.fetchNotes();
    } catch {
      this.notify('Không thể đăng ghi chú.');
    } finally {
      this.publishing.set(false);
    }
  }

  openEditNote(note: NoteItem): void {
    this.editingNoteId.set(note.id);
    this.editContent = note.content || '';
    this.editImageUrl = note.image_url || '';
  }

  closeEditModal(): void {
    this.editingNoteId.set(null);
  }

  async saveEditNote(): Promise<void> {
    const id = this.editingNoteId();
    if (id === null) return;
    this.savingEdit.set(true);
    try {
      await firstValueFrom(
        this.http.patch(`${this.notesApiBase}/${encodeURIComponent(String(id))}`, {
          content: this.editContent.trim(),
          image_url: this.editImageUrl.trim() || null,
        })
      );
      this.closeEditModal();
      this.notify('Đã cập nhật ghi chú.');
      await this.fetchNotes();
    } catch {
      this.notify('Không thể cập nhật ghi chú.');
    } finally {
      this.savingEdit.set(false);
    }
  }

  async deleteNote(id: number | string): Promise<void> {
    try {
      await firstValueFrom(this.http.delete(`${this.notesApiBase}/${encodeURIComponent(String(id))}`));
      this.notes.set(this.notes().filter((n) => String(n.id) !== String(id)));
      this.notify('Đã xóa ghi chú.');
    } catch {
      this.notify('Không thể xóa ghi chú.');
    }
  }
}
