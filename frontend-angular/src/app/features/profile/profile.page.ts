import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';

interface UserProfile {
  id: number | string;
  handle: string;
  display_name?: string;
  bio?: string;
  avatar_url?: string | null;
  role_id?: number;
  followers_count?: number;
  following_count?: number;
  is_following?: boolean;
}

interface ProfilePost {
  id: number | string;
  slug: string;
  title: string;
  content?: string;
  content_html?: string;
  published_at?: string;
}

interface ProfileNote {
  id: number | string;
  content: string;
}

@Component({
  selector: 'app-profile-page',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <main class="flex-1 px-4 sm:px-8 py-6 max-w-3xl mx-auto w-full space-y-6 text-gray-200">
      @if (user(); as u) {
        <section class="bg-sidebarBg border border-borderDark rounded-2xl p-6 space-y-4">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div class="flex items-center gap-4">
              <div class="w-20 h-20 rounded-full bg-cardBg border-2 border-borderDark flex items-center justify-center font-bold text-xl text-substackOrange overflow-hidden">
                @if (u.avatar_url) {
                  <img [src]="u.avatar_url" [alt]="u.display_name || u.handle" class="w-full h-full object-cover" />
                } @else {
                  {{ (u.display_name || u.handle).slice(0, 2).toUpperCase() }}
                }
              </div>
              <div>
                <h1 class="text-xl sm:text-2xl font-bold text-white">{{ u.display_name || u.handle }}</h1>
                <p class="text-xs text-gray-400">&#64;{{ u.handle }}</p>
                <div class="flex items-center gap-3 text-xs text-gray-400 mt-1.5">
                  <span><strong class="text-white">{{ u.followers_count || 0 }}</strong> Followers</span>
                  <span>•</span>
                  <span><strong class="text-white">{{ u.following_count || 0 }}</strong> Following</span>
                </div>
              </div>
            </div>

            <div class="flex items-center gap-2">
              <button
                type="button"
                (click)="toggleFollow(u)"
                class="px-5 py-2.5 rounded-full text-xs font-bold transition"
                [class]="u.is_following ? 'bg-cardBg border border-borderDark text-gray-200' : 'bg-substackOrange text-white'"
              >
                {{ u.is_following ? 'Following' : 'Follow' }}
              </button>
              <button
                type="button"
                (click)="openEditModal(u)"
                class="px-4 py-2.5 rounded-xl bg-cardBg hover:bg-borderDark border border-borderDark text-xs font-semibold text-white"
              >
                Chỉnh sửa
              </button>
            </div>
          </div>
          <p class="text-xs sm:text-sm text-gray-300 border-t border-borderDark pt-4">{{ u.bio || 'Chưa có tiểu sử.' }}</p>
        </section>

        <div class="border-b border-borderDark flex space-x-6 text-sm font-semibold">
          <button
            type="button"
            (click)="activeTab.set('posts')"
            class="pb-3"
            [class]="activeTab() === 'posts' ? 'text-white border-b-2 border-substackOrange' : 'text-gray-400'"
          >
            Bài viết ({{ posts().length }})
          </button>
          <button
            type="button"
            (click)="activeTab.set('notes')"
            class="pb-3"
            [class]="activeTab() === 'notes' ? 'text-white border-b-2 border-substackOrange' : 'text-gray-400'"
          >
            Ghi chú ({{ notes().length }})
          </button>
        </div>

        @if (activeTab() === 'posts') {
          <div class="space-y-4">
            @for (post of posts(); track post.id) {
              <article class="bg-sidebarBg border border-borderDark rounded-2xl p-5 space-y-2">
                <a [routerLink]="['/post-detail']" [queryParams]="{ slug: post.slug }" class="block group">
                  <h3 class="text-base font-bold text-white group-hover:text-substackOrange transition">{{ post.title }}</h3>
                  <p class="text-xs text-gray-300 line-clamp-2 mt-1">{{ stripHtml(post.content || post.content_html || '') }}</p>
                </a>
              </article>
            } @empty {
              <div class="bg-sidebarBg border border-borderDark rounded-2xl p-8 text-center text-xs text-gray-400">Chưa có bài viết.</div>
            }
          </div>
        } @else {
          <div class="space-y-4">
            @for (note of notes(); track note.id) {
              <article class="bg-sidebarBg border border-borderDark rounded-2xl p-4 text-xs sm:text-sm text-gray-200">
                {{ note.content }}
              </article>
            } @empty {
              <div class="bg-sidebarBg border border-borderDark rounded-2xl p-8 text-center text-xs text-gray-400">Chưa có ghi chú.</div>
            }
          </div>
        }
      } @else {
        <div class="bg-sidebarBg border border-borderDark rounded-2xl p-10 text-center text-xs text-gray-400">
          Không tìm thấy hồ sơ người dùng.
        </div>
      }

      @if (editOpen()) {
        <div class="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4">
          <div class="bg-sidebarBg border border-borderDark rounded-2xl w-full max-w-md p-6 space-y-3 text-xs">
            <h3 class="text-sm font-bold text-white">Chỉnh sửa hồ sơ</h3>
            <input type="text" [(ngModel)]="editName" placeholder="Tên hiển thị" class="w-full bg-darkBg border border-borderDark rounded-xl p-2.5 text-white" />
            <input type="text" [(ngModel)]="editHandle" placeholder="Handle" class="w-full bg-darkBg border border-borderDark rounded-xl p-2.5 text-white" />
            <textarea [(ngModel)]="editBio" rows="3" placeholder="Tiểu sử" class="w-full bg-darkBg border border-borderDark rounded-xl p-2.5 text-white"></textarea>
            <input type="text" [(ngModel)]="editAvatar" placeholder="Avatar URL" class="w-full bg-darkBg border border-borderDark rounded-xl p-2.5 text-white" />
            <div class="flex justify-end gap-2 pt-2">
              <button type="button" (click)="editOpen.set(false)" class="px-4 py-2 rounded-xl bg-cardBg">Hủy</button>
              <button type="button" (click)="saveProfile()" class="px-5 py-2 rounded-xl bg-substackOrange text-white font-semibold">Lưu</button>
            </div>
          </div>
        </div>
      }
    </main>
  `,
})
export class ProfilePage implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly route = inject(ActivatedRoute);
  private readonly apiOrigin = (environment.apiOrigin || 'http://localhost:3000').replace(/\/+$/, '');

  readonly user = signal<UserProfile | null>(null);
  readonly posts = signal<ProfilePost[]>([]);
  readonly notes = signal<ProfileNote[]>([]);
  readonly activeTab = signal<'posts' | 'notes'>('posts');
  readonly editOpen = signal(false);

  editName = '';
  editHandle = '';
  editBio = '';
  editAvatar = '';

  async ngOnInit(): Promise<void> {
    const handle = this.route.snapshot.queryParamMap.get('handle') || 'hoanganh';
    try {
      const res = await firstValueFrom(
        this.http.get<{ data?: UserProfile; user?: UserProfile }>(`${this.apiOrigin}/api/users/${encodeURIComponent(handle)}`)
      );
      const u = res?.data ?? res?.user ?? null;
      this.user.set(u);
      if (u?.id) {
        const [postsRes, notesRes] = await Promise.all([
          firstValueFrom(this.http.get<{ data?: ProfilePost[] }>(`${this.apiOrigin}/posts?author_id=${u.id}&status=published`)).catch(() => ({ data: [] })),
          firstValueFrom(this.http.get<{ data?: ProfileNote[] }>(`${this.apiOrigin}/api/notes?authorId=${u.id}`)).catch(() => ({ data: [] })),
        ]);
        this.posts.set(Array.isArray(postsRes?.data) ? postsRes.data : []);
        this.notes.set(Array.isArray(notesRes?.data) ? notesRes.data : []);
      }
    } catch {
      this.user.set(null);
    }
  }

  stripHtml(raw: string): string {
    return raw.replace(/<[^>]*>/g, ' ').trim();
  }

  async toggleFollow(u: UserProfile): Promise<void> {
    const prev = Boolean(u.is_following);
    const next = !prev;
    this.user.set({
      ...u,
      is_following: next,
      followers_count: Math.max(0, (u.followers_count || 0) + (next ? 1 : -1)),
    });
    try {
      await firstValueFrom(this.http.post(`${this.apiOrigin}/api/follows/${u.id}/toggle`, {}));
    } catch {
      this.user.set(u);
    }
  }

  openEditModal(u: UserProfile): void {
    this.editName = u.display_name || '';
    this.editHandle = u.handle || '';
    this.editBio = u.bio || '';
    this.editAvatar = u.avatar_url || '';
    this.editOpen.set(true);
  }

  async saveProfile(): Promise<void> {
    const u = this.user();
    if (!u || !this.editName.trim() || !this.editHandle.trim()) return;
    try {
      await firstValueFrom(
        this.http.put(`${this.apiOrigin}/api/users/${encodeURIComponent(u.handle)}`, {
          display_name: this.editName.trim(),
          handle: this.editHandle.trim(),
          bio: this.editBio.trim(),
          avatar_url: this.editAvatar.trim() || null,
        })
      );
      this.user.set({
        ...u,
        display_name: this.editName.trim(),
        handle: this.editHandle.trim(),
        bio: this.editBio.trim(),
        avatar_url: this.editAvatar.trim() || null,
      });
      this.editOpen.set(false);
    } catch {
      // giữ modal mở nếu lỗi
    }
  }
}
