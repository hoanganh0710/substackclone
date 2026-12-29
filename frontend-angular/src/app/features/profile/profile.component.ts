import { CommonModule, isPlatformBrowser } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, OnInit, PLATFORM_ID, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { API_ORIGIN } from '../../core/api-origin.token';
import { AuthSessionService } from '../../core/auth-session.service';
import { LayoutStateService } from '../../core/layout-state.service';
import { ToastService } from '../../core/toast.service';

interface ProfileUser {
  id: number | string;
  handle: string;
  display_name?: string | null;
  bio?: string | null;
  avatar_url?: string | null;
  role_id?: number | string | null;
}

interface FollowUser {
  id: number | string;
  handle: string;
  display_name?: string | null;
  avatar_url?: string | null;
}

interface ProfilePost {
  id: number | string;
  slug?: string;
  title?: string;
  content?: string;
  content_html?: string;
  published_at?: string;
  created_at?: string;
  deleted_at?: string | null;
}

interface ProfileNote {
  id: number | string;
  content?: string;
}

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <main class="flex-1 px-4 sm:px-8 py-6 max-w-3xl mx-auto w-full space-y-6">
      <!-- Header -->
      <div class="bg-sidebarBg border border-borderDark rounded-2xl p-6 shadow-sm">
        @if (loading()) {
          <div class="animate-pulse h-20 bg-borderDark rounded"></div>
        } @else if (!profileUser()) {
          <div class="text-center py-6">
            <h2 class="text-lg font-bold text-white">Không tìm thấy người dùng này.</h2>
          </div>
        } @else {
          @let user = profileUser()!;
          @let isOwner = isOwnProfile();
          <div class="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
            <div class="flex items-start sm:items-center space-x-4">
              @if (user.avatar_url) {
                <img [src]="user.avatar_url" class="w-20 h-20 rounded-full object-cover border-2 border-borderDark shadow-lg" alt="Avatar" />
              } @else {
                <span class="w-20 h-20 rounded-full bg-cardBg border-2 border-borderDark text-white font-bold text-xl flex items-center justify-center">
                  {{ layout.getInitials(user.display_name || user.handle || 'U') }}
                </span>
              }
              <div class="space-y-1">
                <div class="flex items-center space-x-2 flex-wrap">
                  <h1 class="text-xl sm:text-2xl font-bold text-white">{{ user.display_name || user.handle }}</h1>
                  @if (Number(user.role_id) === 1) {
                    <span class="bg-rose-500/20 text-rose-400 border border-rose-500/30 text-[10px] font-bold px-2 py-0.5 rounded-full">ADMIN</span>
                  } @else if (Number(user.role_id) === 2) {
                    <span class="bg-substackOrange/20 text-substackOrange border border-substackOrange/30 text-[10px] font-bold px-2 py-0.5 rounded-full">BLOGGER</span>
                  }
                </div>
                <p class="text-xs text-gray-400">&#64;{{ user.handle }}</p>
                <div class="flex items-center space-x-3 text-xs sm:text-sm text-gray-400 pt-1.5">
                  <button type="button" (click)="openFollowModal('followers')" class="hover:text-white transition flex items-baseline space-x-1">
                    <strong class="text-white font-semibold tabular-nums">{{ followStats().followers_count }}</strong>
                    <span>Người theo dõi</span>
                  </button>
                  <span class="text-gray-600">•</span>
                  <button type="button" (click)="openFollowModal('following')" class="hover:text-white transition flex items-baseline space-x-1">
                    <strong class="text-white font-semibold tabular-nums">{{ followStats().following_count }}</strong>
                    <span>Đang theo dõi</span>
                  </button>
                </div>
              </div>
            </div>

            <div class="flex flex-col sm:flex-row items-center gap-2.5 w-full sm:w-auto">
              @if (isOwner) {
                @if (Number(user.role_id) === 3) {
                  <button type="button" [disabled]="bloggerPending()" (click)="bloggerModalOpen.set(true)" class="w-full sm:w-auto bg-substackOrange hover:bg-substackOrangeHover disabled:bg-amber-500/20 disabled:text-amber-300 text-white text-xs font-bold px-4 py-2.5 rounded-xl transition shadow flex items-center justify-center space-x-2">
                    <i class="fa-solid fa-pen-nib"></i>
                    <span>{{ bloggerPending() ? 'Đang chờ duyệt Blogger' : 'Đăng ký làm Blogger' }}</span>
                  </button>
                }
                <button type="button" (click)="openEditModal()" class="w-full sm:w-auto bg-cardBg hover:bg-borderDark border border-borderDark text-white text-xs font-semibold px-5 py-2.5 rounded-xl transition flex items-center justify-center space-x-2">
                  <i class="fa-solid fa-pen-to-square"></i><span>Chỉnh sửa hồ sơ</span>
                </button>
              } @else {
                <button
                  type="button"
                  (click)="toggleFollow()"
                  class="w-full sm:w-auto min-w-[132px] text-xs font-bold px-5 py-2.5 rounded-full transition flex items-center justify-center space-x-1.5"
                  [class.bg-substackOrange]="!followStats().is_following"
                  [class.text-white]="!followStats().is_following"
                  [class.bg-cardBg]="followStats().is_following"
                  [class.border]="followStats().is_following"
                  [class.border-borderDark]="followStats().is_following"
                >
                  <i class="fa-solid text-[10px]" [class.fa-check]="followStats().is_following" [class.fa-plus]="!followStats().is_following"></i>
                  <span>{{ followStats().is_following ? 'Đang theo dõi' : 'Theo dõi' }}</span>
                </button>
              }
            </div>
          </div>

          <div class="mt-4 pt-4 border-t border-borderDark text-xs sm:text-sm text-gray-300 leading-relaxed">
            {{ user.bio || 'Chưa có tiểu sử.' }}
          </div>
        }
      </div>

      <!-- Tabs -->
      <div class="border-b border-borderDark flex space-x-6 text-sm font-semibold">
        <button type="button" (click)="activeTab.set('posts')" class="pb-3 flex items-center space-x-2" [class.text-white]="activeTab() === 'posts'" [class.border-b-2]="activeTab() === 'posts'" [class.border-substackOrange]="activeTab() === 'posts'" [class.text-gray-400]="activeTab() !== 'posts'">
          <i class="fa-regular fa-newspaper"></i><span>Bài viết</span>
          <span class="bg-darkBg px-2 py-0.5 rounded-full text-xs text-gray-400">{{ posts().length }}</span>
        </button>
        <button type="button" (click)="activeTab.set('notes')" class="pb-3 flex items-center space-x-2" [class.text-white]="activeTab() === 'notes'" [class.border-b-2]="activeTab() === 'notes'" [class.border-substackOrange]="activeTab() === 'notes'" [class.text-gray-400]="activeTab() !== 'notes'">
          <i class="fa-regular fa-note-sticky"></i><span>Ghi chú</span>
          <span class="bg-darkBg px-2 py-0.5 rounded-full text-xs text-gray-400">{{ notes().length }}</span>
        </button>
      </div>

      <!-- Tab Content -->
      <div class="space-y-4">
        @if (activeTab() === 'posts') {
          @if (posts().length === 0) {
            <div class="bg-sidebarBg border border-borderDark rounded-2xl p-10 text-center text-xs text-gray-400">Chưa có bài viết đã xuất bản.</div>
          } @else {
            @for (post of posts(); track post.id) {
              <div class="bg-sidebarBg border border-borderDark rounded-2xl p-5 space-y-2.5">
                <span class="text-[11px] text-gray-500">{{ layout.formatDate(post.published_at || post.created_at) }}</span>
                <a [routerLink]="['/post-detail']" [queryParams]="{ slug: post.slug }" class="block group">
                  <h3 class="text-base font-bold text-white group-hover:text-substackOrange transition line-clamp-2">{{ post.title }}</h3>
                  <p class="text-xs sm:text-sm text-gray-300 line-clamp-2 mt-1">{{ stripHtml(post.content || post.content_html || '') }}</p>
                </a>
              </div>
            }
          }
        } @else {
          @if (notes().length === 0) {
            <div class="bg-sidebarBg border border-borderDark rounded-2xl p-10 text-center text-xs text-gray-400">Chưa có ghi chú nào.</div>
          } @else {
            @for (note of notes(); track note.id) {
              <div class="bg-sidebarBg border border-borderDark rounded-2xl p-4 sm:p-5 space-y-3 flex items-start justify-between gap-3">
                <p class="text-xs sm:text-sm text-gray-200 whitespace-pre-line">{{ note.content || '' }}</p>
                <button type="button" (click)="reportNote(note.id)" class="text-gray-500 hover:text-rose-400 text-xs flex-shrink-0" title="Báo cáo">
                  <i class="fa-regular fa-flag"></i>
                </button>
              </div>
            }
          }
        }
      </div>
    </main>

    <!-- Blogger Request Modal -->
    @if (bloggerModalOpen()) {
      <div class="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
        <div class="bg-sidebarBg border border-borderDark rounded-2xl w-full max-w-md p-6 space-y-4 text-xs">
          <div class="flex items-center justify-between border-b border-borderDark pb-3">
            <h3 class="text-sm font-bold text-white">Đăng ký làm Blogger</h3>
            <button type="button" (click)="bloggerModalOpen.set(false)" class="text-gray-400 hover:text-white"><i class="fa-solid fa-xmark"></i></button>
          </div>
          <textarea [(ngModel)]="bloggerReason" rows="3" maxlength="500" placeholder="Lý do / chủ đề bạn muốn viết..." class="w-full bg-darkBg border border-borderDark rounded-xl p-2.5 text-white"></textarea>
          <div class="flex justify-end space-x-2">
            <button type="button" (click)="bloggerModalOpen.set(false)" class="px-4 py-2 bg-cardBg rounded-xl text-gray-300">Hủy</button>
            <button type="button" (click)="submitBloggerRequest()" class="px-5 py-2 bg-substackOrange text-white font-semibold rounded-xl">Gửi yêu cầu</button>
          </div>
        </div>
      </div>
    }

    <!-- Edit Profile Modal -->
    @if (editModalOpen()) {
      <div class="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
        <div class="bg-sidebarBg border border-borderDark rounded-2xl w-full max-w-md p-6 space-y-4 text-xs">
          <div class="flex items-center justify-between border-b border-borderDark pb-3">
            <h3 class="text-base font-bold text-white">Chỉnh sửa hồ sơ cá nhân</h3>
            <button type="button" (click)="editModalOpen.set(false)" class="text-gray-400 hover:text-white"><i class="fa-solid fa-xmark"></i></button>
          </div>
          <div class="space-y-3">
            <div>
              <label class="block text-gray-400 mb-1">Tên hiển thị *</label>
              <input type="text" [(ngModel)]="editDisplayName" class="w-full bg-darkBg border border-borderDark rounded-xl p-2.5 text-white" />
            </div>
            <div>
              <label class="block text-gray-400 mb-1">Handle *</label>
              <input type="text" [(ngModel)]="editHandle" class="w-full bg-darkBg border border-borderDark rounded-xl p-2.5 text-white" />
            </div>
            <div>
              <label class="block text-gray-400 mb-1">Tiểu sử</label>
              <textarea [(ngModel)]="editBio" rows="3" class="w-full bg-darkBg border border-borderDark rounded-xl p-2.5 text-white"></textarea>
            </div>
            <div>
              <label class="block text-gray-400 mb-1">Ảnh đại diện (URL hoặc chọn ảnh)</label>
              <input type="text" [(ngModel)]="editAvatarUrl" class="w-full bg-darkBg border border-borderDark rounded-xl p-2.5 text-white mb-2" />
              <input type="file" accept="image/*" (change)="onAvatarFile($event)" class="text-[11px] text-gray-400" />
            </div>
          </div>
          <div class="flex justify-end space-x-2 pt-2 border-t border-borderDark">
            <button type="button" (click)="editModalOpen.set(false)" class="px-4 py-2 bg-cardBg rounded-xl text-gray-300">Hủy</button>
            <button type="button" (click)="saveProfile()" class="px-5 py-2 bg-substackOrange text-white font-semibold rounded-xl">Lưu thay đổi</button>
          </div>
        </div>
      </div>
    }

    <!-- Follow List Modal -->
    @if (followModalOpen()) {
      <div class="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
        <div class="bg-sidebarBg border border-borderDark rounded-2xl w-full max-w-md max-h-[80vh] flex flex-col overflow-hidden">
          <div class="flex items-center justify-between px-5 py-4 border-b border-borderDark">
            <h3 class="text-sm font-bold text-white">{{ followModalType() === 'followers' ? 'Người theo dõi' : 'Đang theo dõi' }}</h3>
            <button type="button" (click)="followModalOpen.set(false)" class="text-gray-400 hover:text-white"><i class="fa-solid fa-xmark"></i></button>
          </div>
          <div class="p-4 overflow-y-auto space-y-3 text-xs">
            @for (u of followList(); track u.id) {
              <a [routerLink]="['/profile']" [queryParams]="{ handle: u.handle }" (click)="followModalOpen.set(false)" class="flex items-center gap-3 bg-darkBg border border-borderDark rounded-xl p-3 hover:border-substackOrange">
                <div class="min-w-0">
                  <p class="font-bold text-white truncate">{{ u.display_name }}</p>
                  <p class="text-[11px] text-gray-400 truncate">&#64;{{ u.handle }}</p>
                </div>
              </a>
            }
          </div>
        </div>
      </div>
    }
  `,
})
export class ProfileComponent implements OnInit {
  readonly layout = inject(LayoutStateService);
  private readonly session = inject(AuthSessionService);
  private readonly http = inject(HttpClient);
  private readonly toast = inject(ToastService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly apiOrigin = inject(API_ORIGIN);
  private readonly platformId = inject(PLATFORM_ID);

  readonly Number = Number;
  readonly loading = signal(true);
  readonly profileUser = signal<ProfileUser | null>(null);
  readonly followStats = signal({ followers_count: 0, following_count: 0, is_following: false });
  readonly posts = signal<ProfilePost[]>([]);
  readonly notes = signal<ProfileNote[]>([]);
  readonly activeTab = signal<'posts' | 'notes'>('posts');

  readonly bloggerModalOpen = signal(false);
  readonly bloggerPending = signal(false);
  readonly editModalOpen = signal(false);
  readonly followModalOpen = signal(false);
  readonly followModalType = signal<'followers' | 'following'>('followers');
  readonly followList = signal<FollowUser[]>([]);

  bloggerReason = '';
  editDisplayName = '';
  editHandle = '';
  editBio = '';
  editAvatarUrl = '';

  ngOnInit(): void {
    if (!isPlatformBrowser(this.platformId)) return;
    this.route.queryParamMap.subscribe(() => void this.loadProfile());
  }

  isOwnProfile(): boolean {
    const me = this.layout.currentUser();
    const u = this.profileUser();
    if (!me || !u) return false;
    return (
      (me.id != null && u.id != null && String(me.id) === String(u.id)) ||
      (Boolean(me.handle) && Boolean(u.handle) && String(me.handle).toLowerCase() === String(u.handle).toLowerCase())
    );
  }

  stripHtml(html: string): string {
    return String(html || '').replace(/<[^>]*>?/gm, '');
  }

  private async loadProfile(): Promise<void> {
    this.loading.set(true);
    const me = this.layout.currentUser();
    const handleParam = (this.route.snapshot.queryParamMap.get('handle') || me?.handle || 'hoanganh').trim();

    try {
      const res = await firstValueFrom(this.http.get<any>(`${this.apiOrigin}/api/users/${encodeURIComponent(handleParam)}`));
      const user: ProfileUser | null = res?.user || res?.data?.user || (res?.data && !Array.isArray(res.data) ? res.data : null);
      this.profileUser.set(user);
      if (user?.id) {
        await Promise.all([this.refreshStats(user.id), this.loadPosts(user.id), this.loadNotes(user.id)]);
        if (this.isOwnProfile() && Number(user.role_id) === 3) void this.syncBloggerRequest();
      }
    } catch {
      this.profileUser.set(null);
    } finally {
      this.loading.set(false);
    }
  }

  private async refreshStats(userId: string | number): Promise<void> {
    try {
      const res = await firstValueFrom(
        this.http.get<any>(`${this.apiOrigin}/api/follows/${encodeURIComponent(String(userId))}/stats`, {
          headers: this.session.buildHeaders(false),
        }),
      );
      const d = res?.data || res || {};
      this.followStats.set({
        followers_count: Number(d.followers_count ?? 0),
        following_count: Number(d.following_count ?? 0),
        is_following: Boolean(d.is_following),
      });
    } catch {
      // ignore
    }
  }

  private async loadPosts(userId: string | number): Promise<void> {
    try {
      const res = await firstValueFrom(
        this.http.get<any>(`${this.apiOrigin}/posts?author_id=${encodeURIComponent(String(userId))}&status=published`),
      );
      const list: ProfilePost[] = Array.isArray(res?.data) ? res.data : [];
      this.posts.set(list.filter((p) => !p.deleted_at));
    } catch {
      this.posts.set([]);
    }
  }

  private async loadNotes(userId: string | number): Promise<void> {
    try {
      const res = await firstValueFrom(
        this.http.get<any>(`${this.apiOrigin}/api/notes?authorId=${encodeURIComponent(String(userId))}`, {
          headers: this.session.buildHeaders(false),
        }),
      );
      this.notes.set(Array.isArray(res?.data) ? res.data : []);
    } catch {
      this.notes.set([]);
    }
  }

  async toggleFollow(): Promise<void> {
    const u = this.profileUser();
    if (!u?.id) return;
    if (!this.layout.isLoggedIn()) {
      this.layout.openAuthModal();
      return;
    }
    try {
      await firstValueFrom(
        this.http.post(
          `${this.apiOrigin}/api/follows/${encodeURIComponent(String(u.id))}/toggle`,
          {},
          { headers: this.session.buildHeaders(true) },
        ),
      );
      await this.refreshStats(u.id);
      this.toast.show('Đã cập nhật theo dõi.', 'success');
    } catch (err: any) {
      this.toast.show(err?.error?.message || 'Không thể cập nhật theo dõi.', 'error');
    }
  }

  async openFollowModal(type: 'followers' | 'following'): Promise<void> {
    const u = this.profileUser();
    if (!u?.id) return;
    this.followModalType.set(type);
    this.followModalOpen.set(true);
    try {
      const res = await firstValueFrom(
        this.http.get<any>(`${this.apiOrigin}/api/follows/${encodeURIComponent(String(u.id))}/${type}`, {
          headers: this.session.buildHeaders(false),
        }),
      );
      this.followList.set(Array.isArray(res?.data) ? res.data : []);
    } catch {
      this.followList.set([]);
    }
  }

  private async syncBloggerRequest(): Promise<void> {
    try {
      const res = await firstValueFrom(
        this.http.get<any>(`${this.apiOrigin}/api/blogger-requests/me`, {
          headers: this.session.buildHeaders(false),
        }),
      );
      this.bloggerPending.set(res?.data?.status === 'pending');
    } catch {
      // ignore
    }
  }

  async submitBloggerRequest(): Promise<void> {
    try {
      const res = await firstValueFrom(
        this.http.post<any>(
          `${this.apiOrigin}/api/blogger-requests`,
          { reason: this.bloggerReason.trim() },
          { headers: this.session.buildHeaders(true) },
        ),
      );
      this.bloggerModalOpen.set(false);
      this.toast.show(res?.message || 'Đã gửi yêu cầu làm Blogger!', 'success');
      await this.syncBloggerRequest();
    } catch (err: any) {
      this.toast.show(err?.error?.message || 'Không thể gửi yêu cầu.', 'error');
    }
  }

  openEditModal(): void {
    const u = this.profileUser();
    if (!u) return;
    this.editDisplayName = u.display_name || '';
    this.editHandle = u.handle || '';
    this.editBio = u.bio || '';
    this.editAvatarUrl = u.avatar_url || '';
    this.editModalOpen.set(true);
  }

  onAvatarFile(event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const max = 300;
        const scale = Math.min(1, max / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        canvas.getContext('2d')?.drawImage(img, 0, 0, canvas.width, canvas.height);
        this.editAvatarUrl = canvas.toDataURL('image/jpeg', 0.8);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  }

  async saveProfile(): Promise<void> {
    const u = this.profileUser();
    if (!u?.handle || !this.editDisplayName.trim() || !this.editHandle.trim()) return;
    try {
      const res = await firstValueFrom(
        this.http.put<any>(
          `${this.apiOrigin}/api/users/${encodeURIComponent(String(u.handle))}`,
          {
            display_name: this.editDisplayName.trim(),
            handle: this.editHandle.trim(),
            bio: this.editBio.trim(),
            avatar_url: this.editAvatarUrl.trim() || null,
          },
          { headers: this.session.buildHeaders(true) },
        ),
      );
      if (res?.success) {
        this.editModalOpen.set(false);
        this.toast.show('Đã cập nhật hồ sơ.', 'success');
        void this.router.navigate(['/profile'], { queryParams: { handle: this.editHandle.trim() } });
      }
    } catch (err: any) {
      this.toast.show(err?.error?.message || 'Lỗi cập nhật hồ sơ.', 'error');
    }
  }

  async reportNote(noteId: string | number): Promise<void> {
    if (!this.layout.isLoggedIn()) {
      this.layout.openAuthModal();
      return;
    }
    try {
      await firstValueFrom(
        this.http.post(
          `${this.apiOrigin}/api/reports`,
          { target_type: 'note', target_id: Number(noteId), note_id: Number(noteId), reason: 'spam' },
          { headers: this.session.buildHeaders(true) },
        ),
      );
      this.toast.show('Đã gửi báo cáo ghi chú.', 'success');
    } catch (err: any) {
      this.toast.show(err?.error?.message || 'Không thể gửi báo cáo.', 'error');
    }
  }
}
