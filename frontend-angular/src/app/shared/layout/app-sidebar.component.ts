import { CommonModule } from '@angular/common';
import { Component, inject, input, output } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../../core/auth.service';
import { ToastService } from '../../core/toast.service';
import { TranslatePipe } from '../../core/translate.pipe';

@Component({
  selector: 'app-sidebar',
  standalone: true,
  imports: [CommonModule, RouterLink, RouterLinkActive, TranslatePipe],
  template: `
    @if (mobileOpen()) {
      <div
        class="fixed inset-0 bg-black/60 z-40 md:hidden"
        (click)="closeMobile.emit()"
      ></div>
    }

    <aside
      class="w-64 flex-shrink-0 px-3.5 py-3 flex flex-col justify-between border-r border-borderDark bg-sidebarBg/50 overflow-y-auto fixed md:sticky top-0 md:top-14 bottom-0 md:bottom-auto left-0 z-50 md:z-auto h-screen md:h-[calc(100vh-3.5rem)] transition-transform duration-200"
      [class.-translate-x-full]="!mobileOpen()"
      [class.translate-x-0]="mobileOpen()"
      [class.md:translate-x-0]="true"
    >
      <div class="space-y-2.5">
        <div class="flex items-center justify-between md:hidden pb-2 border-b border-borderDark">
          <span class="text-[11px] font-bold uppercase tracking-wider text-gray-500">Menu</span>
          <button type="button" (click)="closeMobile.emit()" class="text-gray-400 hover:text-white p-1">
            <i class="fa-solid fa-xmark text-base"></i>
          </button>
        </div>

        <nav class="space-y-0.5 text-sm">
          <a
            routerLink="/"
            [routerLinkActiveOptions]="{ exact: true }"
            routerLinkActive="bg-borderDark text-white"
            (click)="closeMobile.emit()"
            class="flex items-center space-x-3 px-3 py-2 rounded-lg transition font-medium text-gray-400 hover:bg-borderDark hover:text-white"
          >
            <i class="fa-solid fa-house w-5"></i>
            <span>{{ 'nav.home' | t:undefined:'Trang chủ' }}</span>
          </a>

          <a
            routerLink="/search"
            routerLinkActive="bg-borderDark text-white"
            (click)="closeMobile.emit()"
            class="flex items-center space-x-3 px-3 py-2 rounded-lg transition font-medium text-gray-400 hover:bg-borderDark hover:text-white"
          >
            <i class="fa-solid fa-magnifying-glass w-5"></i>
            <span>{{ 'nav.explore' | t:undefined:'Khám phá & Tìm kiếm' }}</span>
          </a>

          <a
            routerLink="/publications"
            routerLinkActive="bg-borderDark text-white"
            (click)="closeMobile.emit()"
            class="flex items-center space-x-3 px-3 py-2 rounded-lg transition font-medium text-gray-400 hover:bg-borderDark hover:text-white"
          >
            <i class="fa-solid fa-layer-group w-5"></i>
            <span>{{ 'nav.publications' | t:undefined:'Kênh xuất bản' }}</span>
          </a>

          <a
            routerLink="/tag"
            [queryParams]="{ slug: 'trending' }"
            routerLinkActive="bg-borderDark text-white"
            (click)="closeMobile.emit()"
            class="flex items-center space-x-3 px-3 py-2 rounded-lg transition font-medium text-gray-400 hover:bg-borderDark hover:text-white"
          >
            <i class="fa-solid fa-hashtag w-5"></i>
            <span>{{ 'nav.trending_topics' | t:undefined:'Chủ đề nổi bật' }}</span>
          </a>

          @if (auth.isLoggedIn() && auth.user()?.handle) {
            <a
              routerLink="/profile"
              [queryParams]="{ handle: auth.user()?.handle }"
              routerLinkActive="bg-borderDark text-white"
              (click)="closeMobile.emit()"
              class="flex items-center space-x-3 px-3 py-2 rounded-lg transition font-medium text-gray-400 hover:bg-borderDark hover:text-white"
            >
              <i class="fa-regular fa-user w-5"></i>
              <span>{{ 'nav.profile' | t:undefined:'Hồ sơ cá nhân' }}</span>
            </a>
          } @else {
            <button
              type="button"
              (click)="closeMobile.emit(); toast.openAuthModal()"
              class="w-full flex items-center space-x-3 px-3 py-2 rounded-lg transition font-medium text-gray-400 hover:bg-borderDark hover:text-white text-left"
            >
              <i class="fa-regular fa-user w-5"></i>
              <span>{{ 'nav.profile' | t:undefined:'Hồ sơ cá nhân' }}</span>
            </button>
          }

          @if (auth.getRole() === 'blogger' || auth.getRole() === 'admin') {
            <div class="pt-2 pb-0.5 px-3 text-[10px] font-semibold text-gray-500 uppercase tracking-wider">
              {{ 'nav.author_section' | t:undefined:'Tác giả' }}
            </div>
            <a
              routerLink="/my-posts"
              routerLinkActive="bg-borderDark text-white"
              (click)="closeMobile.emit()"
              class="flex items-center space-x-3 px-3 py-2 rounded-lg transition font-medium text-gray-400 hover:bg-borderDark hover:text-white"
            >
              <i class="fa-regular fa-newspaper w-5"></i>
              <span>{{ 'nav.my_posts' | t:undefined:'Bài viết của tôi' }}</span>
            </a>
            <a
              routerLink="/my-notes"
              routerLinkActive="bg-borderDark text-white"
              (click)="closeMobile.emit()"
              class="flex items-center space-x-3 px-3 py-2 rounded-lg transition font-medium text-gray-400 hover:bg-borderDark hover:text-white"
            >
              <i class="fa-regular fa-note-sticky w-5"></i>
              <span>{{ 'nav.my_notes' | t:undefined:'Ghi chú của tôi' }}</span>
            </a>
          }

          @if (auth.getRole() === 'admin') {
            <div class="pt-2 pb-0.5 px-3 text-[10px] font-semibold text-substackOrange uppercase tracking-wider">
              {{ 'nav.admin_section' | t:undefined:'Quản trị' }}
            </div>
            <a
              routerLink="/admin/post-review"
              routerLinkActive="bg-borderDark text-white"
              (click)="closeMobile.emit()"
              class="flex items-center space-x-3 px-3 py-2 rounded-lg transition font-medium text-substackOrange hover:bg-borderDark"
            >
              <i class="fa-solid fa-shield-halved w-5"></i>
              <span>{{ 'nav.admin_panel' | t:undefined:'Bảng quản trị Admin' }}</span>
            </a>
          }
        </nav>

        @if (auth.getRole() === 'blogger' || auth.getRole() === 'admin') {
          <div class="pt-1">
            <a
              routerLink="/post-editor"
              [queryParams]="{ new: 'true' }"
              (click)="closeMobile.emit()"
              class="w-full bg-substackOrange hover:bg-substackOrangeHover text-white font-semibold py-2 px-4 rounded-xl transition shadow-md flex items-center justify-center space-x-2 text-sm"
            >
              <i class="fa-solid fa-pen"></i>
              <span>{{ 'nav.create' | t:undefined:'Viết bài mới' }}</span>
            </a>
          </div>
        }
      </div>

      <div class="pt-2.5 border-t border-borderDark text-xs text-gray-500 space-y-1">
        <div class="flex items-center justify-between">
          <a routerLink="/screens" class="text-gray-400 hover:text-substackOrange transition font-medium">
            {{ 'nav.screens_catalog' | t:undefined:'Mục lục giao diện' }}
          </a>
          <span class="bg-borderDark text-gray-300 px-2 py-0.5 rounded text-[10px] uppercase">
            {{ auth.getRole() }}
          </span>
        </div>
        <p class="text-[11px] leading-snug">Substack Clone © 2026.</p>
      </div>
    </aside>
  `,
})
export class AppSidebarComponent {
  readonly auth = inject(AuthService);
  readonly toast = inject(ToastService);

  readonly mobileOpen = input<boolean>(false);
  readonly closeMobile = output<void>();
}
