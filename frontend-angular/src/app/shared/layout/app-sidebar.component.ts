import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../../core/auth.service';
import { LayoutStateService } from '../../core/layout-state.service';

export type UserRole = 'guest' | 'admin' | 'blogger' | 'user';

@Component({
  selector: 'app-sidebar',
  standalone: true,
  imports: [CommonModule, RouterLink, RouterLinkActive],
  template: `
    <div
      *ngIf="layoutState.mobileSidebarOpen()"
      (click)="layoutState.toggleMobileSidebar(false)"
      class="fixed inset-0 bg-black/60 z-40 md:hidden"
    ></div>

    <aside
      class="w-64 flex-shrink-0 px-3.5 py-3 flex flex-col justify-between border-r border-borderDark bg-sidebarBg/50 overflow-y-auto fixed md:sticky top-0 md:top-14 bottom-0 md:bottom-auto left-0 z-50 md:z-auto h-screen md:h-[calc(100vh-3.5rem)] transition-transform duration-200 md:translate-x-0"
      [class.-translate-x-full]="!layoutState.mobileSidebarOpen()"
    >
      <div class="space-y-2.5">
        <div class="flex items-center justify-between md:hidden pb-2 border-b border-borderDark">
          <span class="text-[11px] font-bold uppercase tracking-wider text-gray-500">Menu</span>
          <button type="button" (click)="layoutState.toggleMobileSidebar(false)" class="text-gray-400 hover:text-white p-1" title="Đóng">
            <i class="fa-solid fa-xmark text-base"></i>
          </button>
        </div>

        <nav class="space-y-0.5 text-sm">
          <a
            routerLink="/"
            routerLinkActive="bg-borderDark text-white"
            [routerLinkActiveOptions]="{ exact: true }"
            (click)="layoutState.toggleMobileSidebar(false)"
            class="flex items-center space-x-3 px-3 py-2 rounded-lg transition font-medium text-gray-400 hover:bg-borderDark hover:text-white"
          >
            <i class="fa-solid fa-house w-5"></i>
            <span>Trang chủ</span>
          </a>

          <a
            routerLink="/search"
            routerLinkActive="bg-borderDark text-white"
            (click)="layoutState.toggleMobileSidebar(false)"
            class="flex items-center space-x-3 px-3 py-2 rounded-lg transition font-medium text-gray-400 hover:bg-borderDark hover:text-white"
          >
            <i class="fa-solid fa-magnifying-glass w-5"></i>
            <span>Khám phá &amp; Tìm kiếm</span>
          </a>

          <a
            routerLink="/publications"
            routerLinkActive="bg-borderDark text-white"
            (click)="layoutState.toggleMobileSidebar(false)"
            class="flex items-center space-x-3 px-3 py-2 rounded-lg transition font-medium text-gray-400 hover:bg-borderDark hover:text-white"
          >
            <i class="fa-solid fa-layer-group w-5"></i>
            <span>Kênh xuất bản</span>
          </a>

          <a
            routerLink="/tag"
            [queryParams]="{ slug: 'trending' }"
            routerLinkActive="bg-borderDark text-white"
            (click)="layoutState.toggleMobileSidebar(false)"
            class="flex items-center space-x-3 px-3 py-2 rounded-lg transition font-medium text-gray-400 hover:bg-borderDark hover:text-white"
          >
            <i class="fa-solid fa-hashtag w-5"></i>
            <span>Chủ đề nổi bật</span>
          </a>

          <a
            *ngIf="auth.user(); else guestProfileLink"
            routerLink="/profile"
            [queryParams]="{ handle: auth.user()?.handle }"
            routerLinkActive="bg-borderDark text-white"
            (click)="layoutState.toggleMobileSidebar(false)"
            class="flex items-center space-x-3 px-3 py-2 rounded-lg transition font-medium text-gray-400 hover:bg-borderDark hover:text-white"
          >
            <i class="fa-regular fa-user w-5"></i>
            <span>Hồ sơ cá nhân</span>
          </a>
          <ng-template #guestProfileLink>
            <button
              type="button"
              (click)="layoutState.openAuthModal(); layoutState.toggleMobileSidebar(false)"
              class="w-full flex items-center space-x-3 px-3 py-2 rounded-lg transition font-medium text-gray-400 hover:bg-borderDark hover:text-white"
            >
              <i class="fa-regular fa-user w-5"></i>
              <span>Hồ sơ cá nhân</span>
            </button>
          </ng-template>

          <ng-container *ngIf="role === 'blogger' || role === 'admin'">
            <div class="pt-2 pb-0.5 px-3 text-[10px] font-semibold text-gray-500 uppercase tracking-wider">Tác giả</div>
            <a routerLink="/my-posts" routerLinkActive="bg-borderDark text-white" class="flex items-center space-x-3 px-3 py-2 rounded-lg transition font-medium text-gray-400 hover:bg-borderDark hover:text-white">
              <i class="fa-regular fa-newspaper w-5"></i>
              <span>Bài viết của tôi</span>
            </a>
            <a routerLink="/my-notes" routerLinkActive="bg-borderDark text-white" class="flex items-center space-x-3 px-3 py-2 rounded-lg transition font-medium text-gray-400 hover:bg-borderDark hover:text-white">
              <i class="fa-regular fa-note-sticky w-5"></i>
              <span>Ghi chú của tôi</span>
            </a>
          </ng-container>

          <ng-container *ngIf="role === 'admin'">
            <div class="pt-2 pb-0.5 px-3 text-[10px] font-semibold text-substackOrange uppercase tracking-wider">Quản trị</div>
            <a routerLink="/admin/post-review" class="flex items-center space-x-3 px-3 py-2 rounded-lg transition font-medium text-substackOrange hover:bg-borderDark">
              <i class="fa-solid fa-shield-halved w-5"></i>
              <span>Bảng quản trị Admin</span>
            </a>
          </ng-container>
        </nav>

        <div *ngIf="role === 'blogger' || role === 'admin'" class="pt-1">
          <a routerLink="/post-editor" [queryParams]="{ new: 'true' }" class="w-full bg-substackOrange hover:bg-substackOrangeHover text-white font-semibold py-2 px-4 rounded-xl transition shadow-md flex items-center justify-center space-x-2 text-sm">
            <i class="fa-solid fa-pen"></i>
            <span>Viết bài mới</span>
          </a>
        </div>
      </div>

      <div class="pt-2.5 border-t border-borderDark text-xs text-gray-500 space-y-1">
        <div class="flex items-center justify-between">
          <a routerLink="/screens" class="text-gray-400 hover:text-substackOrange transition font-medium">Mục lục giao diện</a>
          <span class="bg-borderDark text-gray-300 px-2 py-0.5 rounded text-[10px] uppercase">{{ role }}</span>
        </div>
        <p class="text-[11px] leading-snug">Substack Clone © 2026.</p>
      </div>
    </aside>
  `,
})
export class AppSidebarComponent {
  auth = inject(AuthService);
  layoutState = inject(LayoutStateService);

  get role(): UserRole {
    const u = this.auth.user() as { role_id?: number | string; role?: string } | null;
    if (!u) return 'guest';
    if (u.role_id !== undefined && u.role_id !== null) {
      const id = Number(u.role_id);
      if (id === 1) return 'admin';
      if (id === 2) return 'blogger';
      return 'user';
    }
    const normalized = String(u.role || 'user').toLowerCase();
    return normalized === 'admin' || normalized === 'blogger' || normalized === 'user'
      ? normalized
      : 'user';
  }
}
