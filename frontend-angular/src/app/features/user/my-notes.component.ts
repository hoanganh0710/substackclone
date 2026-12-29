import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { AvatarComponent } from '../../shared/components/avatar.component';
import { PaginationComponent } from '../../shared/components/pagination.component';
import { TranslatePipe } from '../../shared/pipes/translate.pipe';

@Component({
  selector: 'app-my-notes',
  imports: [RouterLink, FormsModule, AvatarComponent, PaginationComponent, TranslatePipe],
  template: `
    <div class="max-w-4xl mx-auto w-full space-y-6 py-2">
      <div>
        <h1 class="text-2xl font-extrabold text-white tracking-tight flex items-center space-x-2">
          <i class="fa-regular fa-note-sticky text-substackOrange"></i>
          <span>{{ 'notes.title' | t:'Ghi chú của tôi' }}</span>
        </h1>
        <p class="text-xs text-gray-400 mt-1">{{ 'notes.subtitle' | t:'Xuất bản các ý tưởng ngắn, cập nhật tức thì tới những người theo dõi bạn.' }}</p>
      </div>

      <!-- Khung đăng ghi chú nhanh -->
      <form (ngSubmit)="publishNote()" class="bg-sidebarBg border border-borderDark rounded-2xl p-5 shadow-sm space-y-3">
        <div class="flex items-start space-x-3">
          <app-avatar
            [src]="auth.currentUser()?.avatar_url"
            [name]="auth.currentUser()?.display_name"
            [handle]="auth.currentUser()?.handle"
            sizeClass="w-10 h-10"
          />
          <div class="flex-1 space-y-2">
            <textarea
              [(ngModel)]="newContent"
              name="newContent"
              rows="3"
              maxlength="280"
              placeholder="Bạn đang nghĩ gì? Hãy chia sẻ suy nghĩ ngắn tới độc giả..."
              class="w-full bg-darkBg border border-borderDark rounded-xl p-3 text-xs sm:text-sm text-white focus:outline-none focus:border-substackOrange resize-none"
            ></textarea>

            @if (showImageRow()) {
              <div class="flex items-center space-x-2">
                <i class="fa-regular fa-image text-gray-400 text-xs"></i>
                <input
                  type="url"
                  [(ngModel)]="newImageUrl"
                  name="newImageUrl"
                  placeholder="Dán link ảnh (https://...)"
                  class="flex-1 bg-darkBg border border-borderDark rounded-lg px-3 py-1.5 text-xs text-white focus:outline-none focus:border-substackOrange"
                />
                <button type="button" (click)="showImageRow.set(false); newImageUrl = ''" class="text-gray-400 hover:text-white text-xs">
                  <i class="fa-solid fa-xmark"></i>
                </button>
              </div>
            }
          </div>
        </div>

        <div class="flex items-center justify-between pt-2 border-t border-borderDark">
          <div class="flex items-center space-x-3 text-xs text-gray-400">
            <button type="button" (click)="showImageRow.set(true)" class="hover:text-substackOrange transition flex items-center space-x-1">
              <i class="fa-regular fa-image"></i><span>{{ 'notes.add_image' | t:'Thêm ảnh' }}</span>
            </button>
            <span class="text-[11px] tabular-nums" [class]="newContent.length >= 260 ? 'text-amber-400 font-bold' : 'text-gray-500'">
              {{ newContent.length }} / 280 ký tự
            </span>
          </div>

          <button
            type="submit"
            [disabled]="publishing()"
            class="bg-substackOrange hover:bg-substackOrangeHover disabled:opacity-60 text-white text-xs font-semibold px-5 py-2 rounded-xl transition shadow"
          >
            {{ publishing() ? 'Đang đăng...' : ('notes.publish' | t:'Đăng ghi chú') }}
          </button>
        </div>
      </form>

      <!-- Danh sách lịch sử ghi chú -->
      <div class="space-y-4">
        <div class="flex items-center justify-between border-b border-borderDark pb-2">
          <h2 class="text-sm font-bold text-white uppercase tracking-wider">{{ 'notes.history_heading' | t:'Lịch sử ghi chú đã đăng' }}</h2>
          <span class="text-xs text-gray-400 tabular-nums">{{ notes().length }} ghi chú</span>
        </div>

        @if (loading()) {
          <div class="space-y-4">
            @for (n of [1, 2]; track n) {
              <div class="bg-sidebarBg border border-borderDark rounded-2xl p-5 space-y-3 animate-pulse">
                <div class="w-1/3 h-4 bg-borderDark rounded"></div>
                <div class="w-full h-12 bg-borderDark rounded"></div>
              </div>
            }
          </div>
        } @else if (errorMsg()) {
          <div class="bg-sidebarBg border border-rose-900/40 rounded-2xl p-8 text-center space-y-3">
            <i class="fa-solid fa-triangle-exclamation text-rose-500 text-3xl"></i>
            <p class="text-xs text-gray-400">{{ errorMsg() }}</p>
            <button type="button" (click)="fetchNotes()" class="bg-substackOrange text-white text-xs px-4 py-2 rounded-lg">Thử lại</button>
          </div>
        } @else if (notes().length === 0) {
          <div class="bg-sidebarBg border border-borderDark rounded-2xl p-10 text-center space-y-2">
            <i class="fa-regular fa-note-sticky text-3xl text-gray-500"></i>
            <h3 class="text-sm font-bold text-white">Chưa có ghi chú nào</h3>
            <p class="text-xs text-gray-400">Hãy viết suy nghĩ đầu tiên của bạn ở khung phía trên.</p>
          </div>
        } @else {
          <div class="space-y-4">
            @for (note of pagedNotes(); track note.id) {
              <div class="bg-sidebarBg border border-borderDark rounded-2xl p-4 sm:p-5 space-y-3 shadow-sm">
                <div class="flex items-center justify-between">
                  <span class="text-xs text-gray-400">{{ formatDate(note.created_at) }}</span>
                  <div class="flex items-center space-x-2 text-xs">
                    <button type="button" (click)="openEdit(note)" class="px-2.5 py-1 bg-cardBg hover:bg-borderDark text-gray-300 rounded-lg border border-borderDark">
                      <i class="fa-regular fa-pen-to-square mr-1"></i>Sửa
                    </button>
                    <button type="button" (click)="deleteTargetId.set(note.id)" class="px-2.5 py-1 bg-cardBg hover:bg-red-950/60 text-gray-400 hover:text-red-400 rounded-lg border border-borderDark">
                      <i class="fa-regular fa-trash-can mr-1"></i>Xóa
                    </button>
                  </div>
                </div>

                @if (note.content) {
                  <p class="text-xs sm:text-sm text-gray-200 leading-relaxed whitespace-pre-line">{{ note.content }}</p>
                }

                @if (note.source_post) {
                  <a [routerLink]="['/post', note.source_post.slug || note.source_post.id]" class="block bg-darkBg border border-borderDark hover:border-substackOrange/60 rounded-xl p-3 text-xs space-y-0.5 transition">
                    <span class="text-[10px] text-substackOrange font-semibold uppercase tracking-wide">Bài viết đã lưu</span>
                    <div class="font-bold text-white line-clamp-2">{{ note.source_post.title }}</div>
                    @if (note.source_post.author_name) {
                      <div class="text-[11px] text-gray-400">{{ note.source_post.author_name }}</div>
                    }
                  </a>
                }

                @if (note.image_url) {
                  <div class="rounded-xl overflow-hidden max-h-60 border border-borderDark">
                    <img [src]="note.image_url" alt="Ảnh ghi chú" class="w-full h-full object-cover" />
                  </div>
                }
              </div>
            }
          </div>

          <app-pagination
            [totalItems]="notes().length"
            [(currentPage)]="currentPage"
            [(pageSize)]="pageSize"
          />
        }
      </div>
    </div>

    <!-- Modal Chỉnh sửa ghi chú -->
    @if (editingNote()) {
      <div class="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
        <div class="bg-sidebarBg border border-borderDark rounded-2xl w-full max-w-md p-6 shadow-2xl space-y-4">
          <div class="flex items-center justify-between border-b border-borderDark pb-3">
            <h3 class="font-bold text-white text-sm">Chỉnh sửa ghi chú</h3>
            <button type="button" (click)="editingNote.set(null)" class="text-gray-400 hover:text-white"><i class="fa-solid fa-xmark"></i></button>
          </div>
          <form (ngSubmit)="saveEdit()" class="space-y-3">
            <textarea [(ngModel)]="editContent" name="editContent" rows="4" maxlength="280" placeholder="Nội dung ghi chú..." class="w-full bg-darkBg border border-borderDark rounded-xl p-3 text-xs text-white focus:outline-none focus:border-substackOrange"></textarea>
            <div>
              <label class="block text-xs text-gray-400 mb-1">Link ảnh:</label>
              <input type="url" [(ngModel)]="editImageUrl" name="editImageUrl" class="w-full bg-darkBg border border-borderDark rounded-xl p-2.5 text-xs text-white focus:outline-none focus:border-substackOrange" />
            </div>
            <div class="flex justify-end space-x-2 pt-2 border-t border-borderDark">
              <button type="button" (click)="editingNote.set(null)" class="px-4 py-2 bg-cardBg text-gray-300 text-xs rounded-xl hover:bg-borderDark">Hủy</button>
              <button type="submit" [disabled]="savingEdit()" class="px-5 py-2 bg-substackOrange hover:bg-substackOrangeHover disabled:opacity-60 text-white text-xs font-semibold rounded-xl shadow">Lưu cập nhật</button>
            </div>
          </form>
        </div>
      </div>
    }

    <!-- Modal Xác nhận xóa -->
    @if (deleteTargetId() !== null) {
      <div class="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
        <div class="bg-sidebarBg border border-borderDark rounded-2xl w-full max-w-sm p-6 shadow-2xl space-y-4">
          <h3 class="text-base font-bold text-white">Xác nhận xóa ghi chú</h3>
          <p class="text-xs text-gray-300">Bạn có chắc chắn muốn xóa ghi chú này? Thao tác không thể hoàn tác.</p>
          <div class="flex justify-end gap-2 pt-2">
            <button type="button" (click)="deleteTargetId.set(null)" class="px-4 py-2 bg-cardBg border border-borderDark text-gray-300 text-xs rounded-xl">Hủy</button>
            <button type="button" (click)="confirmDelete()" class="px-4 py-2 bg-red-600 hover:bg-red-700 text-white text-xs font-semibold rounded-xl">Xóa</button>
          </div>
        </div>
      </div>
    }
  `,
})
export class MyNotesComponent implements OnInit {
  readonly auth = inject(AuthService);
  private readonly http = inject(HttpClient);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  private readonly notesApi = `${environment.apiOrigin.replace(/\/+$/, '')}/api/notes`;

  notes = signal<any[]>([]);
  loading = signal(true);
  errorMsg = signal('');
  currentPage = signal(1);
  pageSize = signal(10);

  newContent = '';
  newImageUrl = '';
  showImageRow = signal(false);
  publishing = signal(false);

  editingNote = signal<any>(null);
  editContent = '';
  editImageUrl = '';
  savingEdit = signal(false);

  deleteTargetId = signal<string | number | null>(null);

  pagedNotes = computed(() => {
    const start = (this.currentPage() - 1) * this.pageSize();
    return this.notes().slice(start, start + this.pageSize());
  });

  ngOnInit(): void {
    this.fetchNotes();
  }

  async fetchNotes(): Promise<void> {
    const user = this.auth.currentUser();
    if (!user?.id) {
      this.errorMsg.set('Vui lòng đăng nhập để xem ghi chú của bạn.');
      this.loading.set(false);
      return;
    }

    this.loading.set(true);
    this.errorMsg.set('');
    try {
      const json = await firstValueFrom(
        this.http.get<any>(`${this.notesApi}?authorId=${encodeURIComponent(String(user.id))}`)
      );
      this.notes.set(Array.isArray(json?.data) ? json.data : Array.isArray(json) ? json : []);
    } catch (err: any) {
      if (err?.status === 401) {
        this.auth.clearSession();
        this.router.navigate(['/login'], { queryParams: { redirect: '/my-notes' } });
        return;
      }
      this.errorMsg.set(err?.error?.message || 'Không tải được danh sách ghi chú.');
      this.notes.set([]);
    } finally {
      this.loading.set(false);
    }
  }

  async publishNote(): Promise<void> {
    const content = this.newContent.trim();
    if (!content) {
      this.toast.show('Vui lòng nhập nội dung ghi chú.', 'warning');
      return;
    }

    this.publishing.set(true);
    try {
      await firstValueFrom(
        this.http.post<any>(this.notesApi, { content, image_url: this.newImageUrl.trim() || null })
      );
      this.newContent = '';
      this.newImageUrl = '';
      this.showImageRow.set(false);
      this.currentPage.set(1);
      this.toast.show('Đã đăng ghi chú.', 'success');
      await this.fetchNotes();
    } catch (err: any) {
      this.toast.show(err?.error?.message || 'Không thể đăng ghi chú.', 'error');
    } finally {
      this.publishing.set(false);
    }
  }

  openEdit(note: any): void {
    this.editingNote.set(note);
    this.editContent = note.content || '';
    this.editImageUrl = note.image_url || '';
  }

  async saveEdit(): Promise<void> {
    const target = this.editingNote();
    if (!target || !this.editContent.trim()) {
      this.toast.show('Vui lòng nhập nội dung ghi chú.', 'warning');
      return;
    }

    this.savingEdit.set(true);
    try {
      await firstValueFrom(
        this.http.patch<any>(`${this.notesApi}/${encodeURIComponent(String(target.id))}`, {
          content: this.editContent.trim(),
          image_url: this.editImageUrl.trim() || null,
        })
      );
      this.editingNote.set(null);
      this.toast.show('Đã cập nhật ghi chú.', 'success');
      await this.fetchNotes();
    } catch (err: any) {
      this.toast.show(err?.error?.message || 'Không thể cập nhật ghi chú.', 'error');
    } finally {
      this.savingEdit.set(false);
    }
  }

  async confirmDelete(): Promise<void> {
    const id = this.deleteTargetId();
    if (id === null) return;
    this.deleteTargetId.set(null);

    try {
      await firstValueFrom(this.http.delete<any>(`${this.notesApi}/${encodeURIComponent(String(id))}`));
      this.notes.update((list) => list.filter((n: any) => String(n.id) !== String(id)));
      this.toast.show('Đã xóa ghi chú.', 'success');
    } catch (err: any) {
      this.toast.show(err?.error?.message || 'Không thể xóa ghi chú.', 'error');
    }
  }

  formatDate(dateStr: string): string {
    if (!dateStr) return '';
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
  }
}