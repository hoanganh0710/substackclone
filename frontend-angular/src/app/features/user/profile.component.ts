import { ChangeDetectorRef, Component, OnInit, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthService } from '../../core/services/auth.service';
import { FollowsService } from '../../core/services/follows.service';
import { InteractionsService } from '../../core/services/interactions.service';
import { ToastService } from '../../core/services/toast.service';
import { SanitizeService } from '../../core/services/sanitize.service';
import { AvatarComponent } from '../../shared/components/avatar.component';
import { TranslatePipe } from '../../shared/pipes/translate.pipe';

@Component({
  selector: 'app-profile',
  imports: [RouterLink, FormsModule, AvatarComponent, TranslatePipe],
  template: `
    <div class="max-w-3xl mx-auto w-full space-y-6 py-2">
      <!-- Header hồ sơ -->
      <div class="bg-sidebarBg border border-borderDark rounded-2xl p-6 shadow-sm">
        @if (loading()) {
          <div class="animate-pulse space-y-4">
            <div class="h-20 bg-borderDark rounded-xl"></div>
          </div>
        } @else if (!profileUser()) {
          <div class="text-center py-6 space-y-2">
            <h2 class="text-lg font-bold text-white">{{ 'profile.not_found' | t:'Không tìm thấy người dùng này.' }}</h2>
            <a routerLink="/" class="text-xs text-substackOrange hover:underline">Quay về trang chủ</a>
          </div>
        } @else {
          @let user = profileUser()!;
          @let roleId = getRoleId(user);

          <div class="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
            <div class="flex items-start sm:items-center space-x-4">
              <app-avatar
                [src]="user.avatar_url"
                [name]="user.display_name"
                [handle]="user.handle"
                sizeClass="w-20 h-20"
                textClass="text-xl"
              />
              <div class="space-y-1">
                <div class="flex items-center space-x-2 flex-wrap">
                  <h1 class="text-xl sm:text-2xl font-bold text-white">{{ user.display_name || user.handle }}</h1>
                  @if (roleId === 1) {
                    <span class="bg-rose-500/20 text-rose-400 border border-rose-500/30 text-[10px] font-bold px-2 py-0.5 rounded-full">ADMIN</span>
                  } @else if (roleId === 2) {
                    <span class="bg-substackOrange/20 text-substackOrange border border-substackOrange/30 text-[10px] font-bold px-2 py-0.5 rounded-full">BLOGGER</span>
                  }
                </div>
                <p class="text-xs text-gray-400">&#64;{{ user.handle }}</p>

                <div class="flex items-center space-x-3 text-xs sm:text-sm text-gray-400 pt-1.5">
                  <button type="button" (click)="openFollowList('followers')" class="group hover:text-white transition flex items-baseline space-x-1">
                    <strong class="text-white font-semibold tabular-nums group-hover:text-substackOrange transition">{{ followersCount() }}</strong>
                    <span>{{ 'profile.followers_tab' | t:'Người theo dõi' }}</span>
                  </button>
                  <span class="text-gray-600">•</span>
                  <button type="button" (click)="openFollowList('following')" class="group hover:text-white transition flex items-baseline space-x-1">
                    <strong class="text-white font-semibold tabular-nums group-hover:text-substackOrange transition">{{ followingCount() }}</strong>
                    <span>{{ 'profile.following_tab' | t:'Đang theo dõi' }}</span>
                  </button>
                </div>
              </div>
            </div>

            <div class="flex flex-col sm:flex-row items-center gap-2.5 w-full sm:w-auto">
              @if (isOwner()) {
                @if (roleId === 3) {
                  @if (bloggerReqStatus() === 'pending') {
                    <button type="button" disabled class="w-full sm:w-auto bg-amber-500/20 border border-amber-500/40 text-amber-300 text-xs font-semibold px-4 py-2.5 rounded-xl flex items-center justify-center space-x-2 cursor-not-allowed">
                      <i class="fa-regular fa-clock"></i><span>Đang chờ duyệt Blogger</span>
                    </button>
                  } @else {
                    <button type="button" (click)="bloggerModalOpen.set(true)" class="w-full sm:w-auto bg-substackOrange hover:bg-substackOrangeHover text-white text-xs font-bold px-4 py-2.5 rounded-xl transition shadow flex items-center justify-center space-x-2">
                      <i class="fa-solid fa-pen-nib"></i><span>Đăng ký làm Blogger</span>
                    </button>
                  }
                }
                <button type="button" (click)="openEditModal()" class="w-full sm:w-auto bg-cardBg hover:bg-borderDark border border-borderDark text-white text-xs font-semibold px-5 py-2.5 rounded-xl transition shadow flex items-center justify-center space-x-2">
                  <i class="fa-solid fa-pen-to-square"></i><span>{{ 'profile.edit' | t:'Chỉnh sửa hồ sơ' }}</span>
                </button>
              } @else {
                <button
                  type="button"
                  (click)="toggleFollowProfile()"
                  class="w-full sm:w-auto min-w-[132px] text-xs font-bold px-5 py-2.5 rounded-full transition shadow-sm flex items-center justify-center space-x-1.5"
                  [class]="isFollowing()
                    ? 'bg-cardBg hover:bg-borderDark border border-borderDark text-gray-200'
                    : 'bg-substackOrange hover:bg-substackOrangeHover text-white'"
                >
                  <i class="fa-solid text-[10px]" [class]="isFollowing() ? 'fa-check' : 'fa-plus'"></i>
                  <span>{{ isFollowing() ? ('feed.following' | t:'Đang theo dõi') : ('feed.follow' | t:'Theo dõi') }}</span>
                </button>
              }
            </div>
          </div>

          <div class="mt-4 pt-4 border-t border-borderDark text-xs sm:text-sm text-gray-300 leading-relaxed">
            {{ user.bio || ('profile.no_bio' | t:'Chưa có tiểu sử.') }}
          </div>
        }
      </div>

      @if (profileUser()) {
        <!-- Tabs -->
        <div class="border-b border-borderDark flex space-x-6 text-sm font-semibold">
          <button
            type="button"
            (click)="activeTab.set('posts')"
            class="pb-3 flex items-center space-x-2 transition"
            [class]="activeTab() === 'posts' ? 'text-white border-b-2 border-substackOrange' : 'text-gray-400 hover:text-white'"
          >
            <i class="fa-regular fa-newspaper"></i>
            <span>{{ 'profile.posts' | t:'Bài viết' }}</span>
            <span class="bg-darkBg px-2 py-0.5 rounded-full text-xs text-gray-400 tabular-nums">{{ posts().length }}</span>
          </button>
          <button
            type="button"
            (click)="activeTab.set('notes')"
            class="pb-3 flex items-center space-x-2 transition"
            [class]="activeTab() === 'notes' ? 'text-white border-b-2 border-substackOrange' : 'text-gray-400 hover:text-white'"
          >
            <i class="fa-regular fa-note-sticky"></i>
            <span>{{ 'profile.notes' | t:'Ghi chú' }}</span>
            <span class="bg-darkBg px-2 py-0.5 rounded-full text-xs text-gray-400 tabular-nums">{{ notes().length }}</span>
          </button>
        </div>

        <!-- Nội dung tab -->
        @if (activeTab() === 'posts') {
          <div class="space-y-4">
            @for (post of posts(); track post.id) {
              <div class="bg-sidebarBg border border-borderDark rounded-2xl p-5 space-y-2.5 hover:border-gray-600 transition">
                <span class="text-[11px] text-gray-500">{{ formatDate(post.published_at || post.created_at) }}</span>
                <a [routerLink]="['/post', post.slug || post.id]" class="block group">
                  <h3 class="text-base font-bold text-white group-hover:text-substackOrange transition line-clamp-2">{{ post.title }}</h3>
                  <p class="text-xs sm:text-sm text-gray-300 line-clamp-2 mt-1">{{ getExcerpt(post) }}</p>
                </a>
              </div>
            } @empty {
              <div class="bg-sidebarBg border border-borderDark rounded-2xl p-10 text-center">
                <h3 class="text-sm font-bold text-white">{{ 'profile.posts_empty_title' | t:'Chưa có bài viết đã xuất bản' }}</h3>
              </div>
            }
          </div>
        } @else {
          <div class="space-y-4">
            @for (note of notes(); track note.id) {
              <div class="bg-sidebarBg border border-borderDark rounded-2xl p-4 sm:p-5 space-y-3">
                <div class="flex items-center justify-between text-xs text-gray-500">
                  <span>{{ formatDate(note.created_at) }}</span>
                  @if (!isOwner()) {
                    <button type="button" (click)="openNoteReport(note.id)" class="text-gray-400 hover:text-rose-400 transition">
                      <i class="fa-regular fa-flag mr-1"></i>Báo cáo
                    </button>
                  }
                </div>
                @if (note.content) {
                  <p class="text-xs sm:text-sm text-gray-200 whitespace-pre-line">{{ note.content }}</p>
                }
                @if (note.source_post) {
                  <a [routerLink]="['/post', note.source_post.slug || note.source_post.id]" class="block bg-darkBg border border-borderDark hover:border-substackOrange/60 rounded-xl p-3 text-xs space-y-0.5 transition">
                    <span class="text-[10px] text-substackOrange font-semibold uppercase">Bài viết đính kèm</span>
                    <div class="font-bold text-white line-clamp-2">{{ note.source_post.title }}</div>
                  </a>
                }
                @if (note.image_url) {
                  <div class="rounded-xl overflow-hidden max-h-60 border border-borderDark">
                    <img [src]="note.image_url" alt="Ảnh ghi chú" class="w-full h-full object-cover" />
                  </div>
                }
              </div>
            } @empty {
              <div class="bg-sidebarBg border border-borderDark rounded-2xl p-10 text-center">
                <h3 class="text-sm font-bold text-white">{{ 'profile.notes_empty_title' | t:'Chưa có ghi chú nào' }}</h3>
              </div>
            }
          </div>
        }
      }
    </div>

    <!-- Modal Đăng ký làm Blogger -->
    @if (bloggerModalOpen()) {
      <div class="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
        <div class="bg-sidebarBg border border-borderDark rounded-2xl w-full max-w-md p-6 shadow-2xl space-y-4 text-xs">
          <div class="flex items-center justify-between border-b border-borderDark pb-3">
            <h3 class="text-sm font-bold text-white flex items-center space-x-2">
              <i class="fa-solid fa-pen-nib text-substackOrange"></i><span>Đăng ký làm Blogger</span>
            </h3>
            <button type="button" (click)="bloggerModalOpen.set(false)" class="text-gray-400 hover:text-white"><i class="fa-solid fa-xmark"></i></button>
          </div>
          <div>
            <label class="block text-gray-400 mb-1">Lý do / chủ đề bạn muốn viết (không bắt buộc)</label>
            <textarea [(ngModel)]="bloggerReason" rows="3" maxlength="500" placeholder="Ví dụ: Mình muốn chia sẻ kiến thức về Backend, NestJS..." class="w-full bg-darkBg border border-borderDark rounded-xl p-2.5 text-white focus:outline-none focus:border-substackOrange"></textarea>
          </div>
          <div class="flex justify-end space-x-2 pt-2 border-t border-borderDark">
            <button type="button" (click)="bloggerModalOpen.set(false)" class="px-4 py-2 bg-cardBg text-gray-300 rounded-xl hover:bg-borderDark">Hủy</button>
            <button type="button" [disabled]="bloggerSubmitting()" (click)="submitBloggerRequest()" class="px-5 py-2 bg-substackOrange hover:bg-substackOrangeHover disabled:opacity-50 text-white font-semibold rounded-xl shadow">Gửi yêu cầu</button>
          </div>
        </div>
      </div>
    }

    <!-- Modal Chỉnh sửa hồ sơ -->
    @if (editModalOpen()) {
      <div class="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
        <div class="bg-sidebarBg border border-borderDark rounded-2xl w-full max-w-md p-6 shadow-2xl space-y-4">
          <div class="flex items-center justify-between border-b border-borderDark pb-3">
            <h3 class="text-base font-bold text-white flex items-center space-x-2">
              <i class="fa-solid fa-user-pen text-substackOrange"></i><span>{{ 'profile.edit_title' | t:'Chỉnh sửa hồ sơ cá nhân' }}</span>
            </h3>
            <button type="button" (click)="editModalOpen.set(false)" class="text-gray-400 hover:text-white"><i class="fa-solid fa-xmark"></i></button>
          </div>

          <div class="space-y-3 text-xs">
            <div class="flex items-center space-x-4 pb-2">
              <app-avatar [src]="editAvatarUrl" [name]="editDisplayName" [handle]="editHandle" sizeClass="w-16 h-16" textClass="text-base" />
              <div class="space-y-1.5 flex-1">
                <label class="block text-gray-300 font-semibold">{{ 'profile.avatar_label' | t:'Ảnh đại diện' }}</label>
                <div class="flex items-center gap-2 flex-wrap">
                  <label class="px-3 py-1.5 bg-cardBg hover:bg-borderDark border border-borderDark text-white rounded-lg cursor-pointer transition flex items-center space-x-1.5">
                    <i class="fa-solid fa-upload text-substackOrange"></i><span>{{ 'upload.choose' | t:'Chọn ảnh từ máy' }}</span>
                    <input type="file" accept="image/*" class="hidden" (change)="onAvatarFileChange($event)" />
                  </label>
                  <button type="button" (click)="editAvatarUrl = ''" class="px-2.5 py-1.5 text-gray-400 hover:text-rose-400 rounded-lg transition">{{ 'upload.remove' | t:'Xóa ảnh' }}</button>
                </div>
                <p class="text-[11px] text-gray-500">Hỗ trợ JPG, PNG, WebP (tự động nén gọn).</p>
              </div>
            </div>

            <div>
              <label class="block text-gray-400 mb-1">Tên hiển thị *</label>
              <input type="text" [(ngModel)]="editDisplayName" class="w-full bg-darkBg border border-borderDark rounded-xl p-2.5 text-white focus:outline-none focus:border-substackOrange" />
            </div>
            <div>
              <label class="block text-gray-400 mb-1">Tên định danh (Handle) *</label>
              <input type="text" [(ngModel)]="editHandle" class="w-full bg-darkBg border border-borderDark rounded-xl p-2.5 text-white focus:outline-none focus:border-substackOrange" />
            </div>
            <div>
              <label class="block text-gray-400 mb-1">Tiểu sử (Bio)</label>
              <textarea [(ngModel)]="editBio" rows="3" class="w-full bg-darkBg border border-borderDark rounded-xl p-2.5 text-white focus:outline-none focus:border-substackOrange"></textarea>
            </div>
            <div>
              <label class="block text-gray-400 mb-1">Đường dẫn ảnh đại diện (URL)</label>
              <input type="text" [(ngModel)]="editAvatarUrl" placeholder="https://..." class="w-full bg-darkBg border border-borderDark rounded-xl p-2.5 text-white focus:outline-none focus:border-substackOrange" />
            </div>
          </div>

          <div class="flex justify-end space-x-2 pt-2 border-t border-borderDark">
            <button type="button" (click)="editModalOpen.set(false)" class="px-4 py-2 bg-cardBg text-gray-300 rounded-xl hover:bg-borderDark">Hủy</button>
            <button type="button" [disabled]="savingProfile()" (click)="saveProfile()" class="px-5 py-2 bg-substackOrange hover:bg-substackOrangeHover disabled:opacity-50 text-white font-semibold rounded-xl shadow">Lưu thay đổi</button>
          </div>
        </div>
      </div>
    }

    <!-- Modal Followers / Following -->
    @if (followModalType()) {
      <div class="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
        <div class="bg-sidebarBg border border-borderDark rounded-2xl w-full max-w-md max-h-[80vh] flex flex-col shadow-2xl overflow-hidden">
          <div class="flex items-center justify-between px-5 py-4 border-b border-borderDark">
            <h3 class="text-sm font-bold text-white flex items-center space-x-2">
              <i class="fa-solid fa-users text-substackOrange"></i>
              <span>{{ followModalType() === 'followers' ? 'Người theo dõi' : 'Đang theo dõi' }}</span>
            </h3>
            <button type="button" (click)="followModalType.set(null)" class="text-gray-400 hover:text-white"><i class="fa-solid fa-xmark"></i></button>
          </div>

          <div class="p-4 overflow-y-auto space-y-3 text-xs flex-1">
            @if (followListLoading()) {
              <div class="py-8 text-center text-gray-400">Đang tải dữ liệu...</div>
            } @else {
              @for (u of followList(); track u.id) {
                <div class="flex items-center justify-between gap-3 bg-darkBg border border-borderDark rounded-xl p-3">
                  <a routerLink="/profile" [queryParams]="{ handle: u.handle }" (click)="followModalType.set(null)" class="flex items-center space-x-3 min-w-0 flex-1">
                    <app-avatar [src]="u.avatar_url" [name]="u.display_name" [handle]="u.handle" sizeClass="w-10 h-10" textClass="text-xs" />
                    <div class="min-w-0">
                      <p class="font-bold text-white truncate">{{ u.display_name }}</p>
                      <p class="text-[11px] text-gray-400 truncate">&#64;{{ u.handle }}</p>
                    </div>
                  </a>
                  @if (!isCurrentUser(u.id)) {
                    <button
                      type="button"
                      (click)="toggleFollowInList(u)"
                      class="px-3 py-1.5 rounded-lg text-[11px] font-bold transition flex-shrink-0"
                      [class]="u.is_following ? 'bg-cardBg border border-borderDark text-white' : 'bg-substackOrange hover:bg-substackOrangeHover text-white'"
                    >
                      {{ u.is_following ? 'Đang theo dõi' : 'Theo dõi' }}
                    </button>
                  }
                </div>
              } @empty {
                <div class="py-8 text-center text-gray-400">Chưa có ai trong danh sách này.</div>
              }
            }
          </div>
        </div>
      </div>
    }

    <!-- Modal Báo cáo ghi chú -->
    @if (reportingNoteId() !== null) {
      <div class="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
        <div class="bg-sidebarBg border border-borderDark rounded-2xl w-full max-w-md p-6 shadow-2xl space-y-4 text-xs">
          <h3 class="font-bold text-white text-sm flex items-center space-x-2 text-rose-400">
            <i class="fa-solid fa-flag"></i><span>Báo cáo ghi chú vi phạm</span>
          </h3>
          <div class="space-y-2">
            <label class="flex items-center space-x-2 p-2 bg-darkBg rounded-lg cursor-pointer">
              <input type="radio" name="noteReportReason" value="spam" [(ngModel)]="noteReportReason" />
              <span>Spam hoặc quảng cáo phiền toái</span>
            </label>
            <label class="flex items-center space-x-2 p-2 bg-darkBg rounded-lg cursor-pointer">
              <input type="radio" name="noteReportReason" value="harassment" [(ngModel)]="noteReportReason" />
              <span>Nội dung quấy rối hoặc xúc phạm</span>
            </label>
          </div>
          <div class="flex justify-end space-x-2 pt-2">
            <button type="button" (click)="reportingNoteId.set(null)" class="px-3 py-1.5 bg-cardBg rounded-lg text-gray-300">Hủy</button>
            <button type="button" (click)="submitNoteReport()" class="px-4 py-1.5 bg-rose-600 hover:bg-rose-700 text-white font-semibold rounded-lg">Gửi</button>
          </div>
        </div>
      </div>
    }
  `,
})
export class ProfileComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly follows = inject(FollowsService);
  private readonly interactions = inject(InteractionsService);
  private readonly toast = inject(ToastService);
  private readonly sanitize = inject(SanitizeService);
  private readonly cdr = inject(ChangeDetectorRef);

  private readonly apiOrigin = environment.apiOrigin.replace(/\/+$/, '');
  private readonly apiBase = `${this.apiOrigin}/api`;

  loading = signal(true);
  profileUser = signal<any>(null);
  activeTab = signal<'posts' | 'notes'>('posts');
  posts = signal<any[]>([]);
  notes = signal<any[]>([]);

  followersCount = signal(0);
  followingCount = signal(0);
  isFollowing = signal(false);

  bloggerReqStatus = signal<string>('');
  bloggerModalOpen = signal(false);
  bloggerReason = '';
  bloggerSubmitting = signal(false);

  editModalOpen = signal(false);
  savingProfile = signal(false);
  editDisplayName = '';
  editHandle = '';
  editBio = '';
  editAvatarUrl = '';

  followModalType = signal<'followers' | 'following' | null>(null);
  followListLoading = signal(false);
  followList = signal<any[]>([]);

  reportingNoteId = signal<number | null>(null);
  noteReportReason = 'spam';

  isOwner = computed(() => {
    const me = this.auth.currentUser();
    const target = this.profileUser();
    if (!me || !target) return false;
    return (
      (me.handle && target.handle && me.handle.toLowerCase() === String(target.handle).toLowerCase()) ||
      (me.id != null && target.id != null && String(me.id) === String(target.id))
    );
  });

  ngOnInit(): void {
    this.route.queryParamMap.subscribe((params) => {
      const handle = (params.get('handle') || this.auth.currentUser()?.handle || '').trim();
      if (!handle) {
        this.loading.set(false);
        this.profileUser.set(null);
        return;
      }
      this.loadProfile(handle);
    });
  }

  getRoleId(user: any): number {
    return Number(user?.role_id ?? 3);
  }

  isCurrentUser(userId: any): boolean {
    const me = this.auth.currentUser();
    return Boolean(me && String(me.id) === String(userId));
  }

  private async loadProfile(handle: string, silent = false): Promise<void> {
    if (!silent) {
      this.loading.set(true);
      this.profileUser.set(null);
      this.posts.set([]);
      this.notes.set([]);
      this.bloggerReqStatus.set('');
    }

    try {
      const res = await firstValueFrom(
        this.http.get<any>(`${this.apiBase}/users/${encodeURIComponent(handle)}`)
      );
      const user = res?.user || res?.data?.user || (res?.data && !Array.isArray(res.data) ? res.data : null);
      if (!user || (!user.id && !user.handle)) {
        if (!silent) this.profileUser.set(null);
        return;
      }

      this.profileUser.set(user);
      if (this.isOwner()) {
        this.auth.updateCurrentUser({
          ...(user.id !== undefined ? { id: user.id } : {}),
          ...(user.handle !== undefined ? { handle: user.handle } : {}),
          ...(user.display_name !== undefined ? { display_name: user.display_name } : {}),
          ...(user.bio !== undefined ? { bio: user.bio } : {}),
          ...(user.avatar_url !== undefined ? { avatar_url: user.avatar_url } : {}),
          ...(user.role_id !== undefined ? { role_id: user.role_id } : {}),
        });
      }
      this.followersCount.set(Number(user.followers_count ?? 0));
      this.followingCount.set(Number(user.following_count ?? 0));
      this.isFollowing.set(Boolean(user.is_following));

      await Promise.all([
        this.refreshFollowStats(user.id),
        this.loadPosts(user),
        this.loadNotes(user),
        this.isOwner() && this.getRoleId(user) === 3 ? this.checkBloggerRequestStatus() : Promise.resolve(),
      ]);
    } catch {
      if (!silent) this.profileUser.set(null);
    } finally {
      if (!silent) this.loading.set(false);
      this.cdr.detectChanges();
    }
  }

  private async refreshFollowStats(userId: any): Promise<void> {
    if (!userId) return;
    try {
      const stats = await this.follows.getStats(userId);
      this.followersCount.set(stats.followers_count);
      this.followingCount.set(stats.following_count);
      this.isFollowing.set(stats.is_following);
    } catch {}
  }

  private async loadPosts(user: any): Promise<void> {
    try {
      let json: any;
      try {
        json = await firstValueFrom(
          this.http.get<any>(
            `${this.apiOrigin}/api/posts?author_id=${encodeURIComponent(String(user.id))}&status=published`
          )
        );
      } catch (err: any) {
        if (err?.status === 404) {
          json = await firstValueFrom(this.http.get<any>(`${this.apiOrigin}/api/posts`));
        } else {
          throw err;
        }
      }
      const rows: any[] = Array.isArray(json)
        ? json
        : Array.isArray(json?.posts)
          ? json.posts
          : Array.isArray(json?.data)
            ? json.data
            : [];
      this.posts.set(
        rows.filter(
          (p: any) =>
            String(p.author_id ?? p.user_id ?? '') === String(user.id) &&
            (!p.status || p.status === 'published') &&
            !p.deleted_at
        )
      );
    } catch {}
  }

  private async loadNotes(user: any): Promise<void> {
    const urls = [
      `${this.apiBase}/notes?authorId=${encodeURIComponent(String(user.id))}`,
      `${this.apiBase}/notes?author_id=${encodeURIComponent(String(user.id))}`,
      `${this.apiBase}/notes?userId=${encodeURIComponent(String(user.id))}`,
    ];
    for (const url of urls) {
      try {
        const json = await firstValueFrom(this.http.get<any>(url));
        const rows: any[] = Array.isArray(json)
          ? json
          : Array.isArray(json?.notes)
            ? json.notes
            : Array.isArray(json?.data)
              ? json.data
              : [];
        this.notes.set(
          rows.filter((n: any) => {
            const ownerId = n?.author_id ?? n?.user_id ?? n?.author?.id;
            return ownerId == null || String(ownerId) === String(user.id);
          })
        );
        return;
      } catch {}
    }
    if (Array.isArray(user.notes)) this.notes.set(user.notes);
  }

  private async checkBloggerRequestStatus(): Promise<void> {
    try {
      const res = await firstValueFrom(this.http.get<any>(`${this.apiBase}/blogger-requests/me`));
      this.bloggerReqStatus.set(res?.data?.status || '');
    } catch {}
  }

  async submitBloggerRequest(): Promise<void> {
    this.bloggerSubmitting.set(true);
    try {
      const res = await firstValueFrom(
        this.http.post<any>(`${this.apiBase}/blogger-requests`, { reason: this.bloggerReason.trim() })
      );
      this.bloggerModalOpen.set(false);
      this.bloggerReason = '';
      this.toast.show(res?.message || 'Đã gửi yêu cầu làm Blogger!', 'success');
      await this.checkBloggerRequestStatus();
    } catch (err: any) {
      this.toast.show(err?.error?.message || 'Không thể gửi yêu cầu.', 'error');
    } finally {
      this.bloggerSubmitting.set(false);
    }
  }

  async toggleFollowProfile(): Promise<void> {
    if (!this.auth.isLoggedIn()) {
      this.router.navigate(['/login'], { queryParams: { redirect: this.router.url } });
      return;
    }
    const target = this.profileUser();
    if (!target?.id) return;

    try {
      const res = await this.follows.toggle(target.id);
      this.isFollowing.set(res.is_following);
      await this.refreshFollowStats(target.id);
      const name = target.display_name || target.handle || '';
      this.toast.show(
        res.message || (res.is_following ? `Đã theo dõi ${name}.` : `Đã bỏ theo dõi ${name}.`),
        'success'
      );
    } catch (err: any) {
      this.toast.show(err?.message || 'Không thể cập nhật theo dõi.', 'error');
    }
  }

  async openFollowList(type: 'followers' | 'following'): Promise<void> {
    const target = this.profileUser();
    if (!target?.id) return;
    this.followModalType.set(type);
    this.followListLoading.set(true);
    this.followList.set([]);

    try {
      const res =
        type === 'followers'
          ? await this.follows.getFollowers(target.id)
          : await this.follows.getFollowing(target.id);
      const list: any[] = Array.isArray(res?.data) ? res.data : [];
      const own = this.isOwner();
      this.followList.set(
        list.map((u: any) => ({
          ...u,
          is_following: type === 'following' && own ? true : Boolean(u.is_following),
        }))
      );
    } catch (err: any) {
      this.toast.show(err?.message || 'Không tải được danh sách.', 'error');
    } finally {
      this.followListLoading.set(false);
    }
  }

  async toggleFollowInList(u: any): Promise<void> {
    if (!this.auth.isLoggedIn()) {
      this.router.navigate(['/login'], { queryParams: { redirect: this.router.url } });
      return;
    }
    try {
      const res = await this.follows.toggle(u.id);
      this.followList.update((list) =>
        list.map((item) =>
          String(item.id) === String(u.id) ? { ...item, is_following: res.is_following } : item
        )
      );
      const target = this.profileUser();
      if (target?.id) await this.refreshFollowStats(target.id);
    } catch (err: any) {
      this.toast.show(err?.message || 'Không thể cập nhật theo dõi.', 'error');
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

  onAvatarFileChange(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      this.toast.show('Chỉ chấp nhận ảnh PNG, JPG hoặc WEBP.', 'warning');
      input.value = '';
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      this.toast.show('Ảnh vượt quá dung lượng tối đa 5MB.', 'warning');
      input.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const MAX_SIZE = 300;
        let width = img.width;
        let height = img.height;
        if (width > height && width > MAX_SIZE) {
          height = Math.round((height * MAX_SIZE) / width);
          width = MAX_SIZE;
        } else if (height > MAX_SIZE) {
          width = Math.round((width * MAX_SIZE) / height);
          height = MAX_SIZE;
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        canvas.getContext('2d')?.drawImage(img, 0, 0, width, height);
        this.editAvatarUrl = canvas.toDataURL('image/jpeg', 0.8);
        this.cdr.detectChanges();
        this.toast.show('Đã chọn ảnh đại diện. Nhấn "Lưu thay đổi" để cập nhật.', 'info');
      };
      img.onerror = () => {
        this.toast.show('Không đọc được file ảnh.', 'error');
      };
      img.src = String(reader.result || '');
      input.value = '';
    };
    reader.onerror = () => {
      this.toast.show('Không đọc được file ảnh.', 'error');
      input.value = '';
    };
    reader.readAsDataURL(file);
  }

  async saveProfile(): Promise<void> {
    const currentHandle = this.profileUser()?.handle;
    const nextDisplayName = this.editDisplayName.trim();
    const nextHandle = this.editHandle.trim();
    const nextBio = this.editBio.trim();
    const nextAvatarUrl = this.editAvatarUrl.trim() || null;

    if (!currentHandle || !nextDisplayName || !nextHandle) {
      this.toast.show('Vui lòng nhập đầy đủ Tên hiển thị và Handle.', 'warning');
      return;
    }

    this.savingProfile.set(true);
    try {
      const res = await firstValueFrom(
        this.http.put<any>(`${this.apiBase}/users/${encodeURIComponent(currentHandle)}`, {
          display_name: nextDisplayName,
          handle: nextHandle,
          bio: nextBio,
          avatar_url: nextAvatarUrl,
        })
      );

      const authPayload = this.auth.extractAuthPayload(res);
      if (authPayload.token || authPayload.refreshToken) {
        this.auth.setSession({
          token: authPayload.token || undefined,
          refreshToken: authPayload.refreshToken || undefined,
        });
      }

      const rawUser = res?.user ?? res?.data?.user ?? res?.data;
      const hasServerUser =
        rawUser &&
        typeof rawUser === 'object' &&
        !Array.isArray(rawUser) &&
        (rawUser.id != null || rawUser.handle || rawUser.display_name);

      const updatedFields: Record<string, any> = {
        display_name: nextDisplayName,
        handle: nextHandle,
        bio: nextBio,
        avatar_url: nextAvatarUrl,
        ...(hasServerUser ? rawUser : {}),
      };

      const userPatch: Record<string, any> = {
        display_name: updatedFields['display_name'],
        handle: updatedFields['handle'],
        bio: updatedFields['bio'],
        avatar_url: updatedFields['avatar_url'],
      };
      if (updatedFields['id'] !== undefined) userPatch['id'] = updatedFields['id'];
      if (updatedFields['email'] !== undefined) userPatch['email'] = updatedFields['email'];
      if (updatedFields['role_id'] !== undefined) userPatch['role_id'] = updatedFields['role_id'];

      this.auth.updateCurrentUser(userPatch);
      this.profileUser.update((prev) => ({ ...(prev || {}), ...updatedFields }));

      const savedHandle = String(updatedFields['handle'] || nextHandle).trim();
      const urlHandle = (this.route.snapshot.queryParamMap.get('handle') || '').trim();
      const handleChangedInUrl = urlHandle.toLowerCase() !== savedHandle.toLowerCase();

      this.editModalOpen.set(false);
      this.toast.show('Cập nhật hồ sơ thành công.', 'success');
      this.cdr.detectChanges();

      if (handleChangedInUrl) {
        await this.router.navigate(['/profile'], {
          queryParams: { handle: savedHandle },
          replaceUrl: true,
        });
      } else {
        await this.loadProfile(savedHandle, true);
      }
    } catch (err: any) {
      this.toast.show(err?.error?.message || 'Lỗi cập nhật hồ sơ.', 'error');
    } finally {
      this.savingProfile.set(false);
    }
  }

  openNoteReport(noteId: number): void {
    if (!this.auth.isLoggedIn()) {
      this.router.navigate(['/login'], { queryParams: { redirect: this.router.url } });
      return;
    }
    this.noteReportReason = 'spam';
    this.reportingNoteId.set(noteId);
  }

  async submitNoteReport(): Promise<void> {
    const noteId = this.reportingNoteId();
    if (noteId === null) return;
    try {
      await this.interactions.createReport({
        target_type: 'note',
        target_id: Number(noteId),
        note_id: Number(noteId),
        reason: this.noteReportReason,
      });
      this.reportingNoteId.set(null);
      this.toast.show('Đã gửi báo cáo ghi chú.', 'success');
    } catch (err: any) {
      this.toast.show(err?.message || 'Không gửi được báo cáo.', 'error');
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