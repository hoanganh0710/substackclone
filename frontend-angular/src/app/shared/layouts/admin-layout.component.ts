import { Component, ElementRef, HostListener, inject, signal, viewChild } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { AvatarComponent } from '../components/avatar.component';
import { LangSwitcherComponent } from '../components/lang-switcher.component';
import { NotificationsDropdownComponent } from '../components/notifications-dropdown.component';
import { TranslatePipe } from '../pipes/translate.pipe';

@Component({
  selector: 'app-admin-layout',
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    AvatarComponent,
    LangSwitcherComponent,
    NotificationsDropdownComponent,
    TranslatePipe,
  ],
  template: `
    <div class="min-h-screen bg-darkBg text-gray-200 flex flex-col">
      <!-- Header -->
      <header class="h-14 border-b border-borderDark flex items-center justify-between px-4 sticky top-0 bg-darkBg z-40 w-full">
        <div class="flex items-center space-x-3">
          <button
            type="button"
            (click)="mobileSidebarOpen.set(!mobileSidebarOpen())"
            class="md:hidden text-gray-300 hover:text-white p-1 -ml-1"
            [title]="'header.menu' | t:'Mở menu điều hướng'"
          >
            <i class="fa-solid fa-bars text-lg"></i>
          </button>

          <a routerLink="/" class="text-substackOrange text-2xl font-bold flex items-center space-x-2">
            <i class="fa-solid fa-book-bookmark"></i>
            <span class="text-white text-base tracking-tight font-extrabold hidden sm:inline">Substack</span>
            <span class="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-400 border border-rose-500/30">Admin</span>
          </a>

          <app-lang-switcher />
        </div>

        <div class="flex items-center space-x-3 text-gray-400">
          <app-notifications-dropdown />

          <div class="relative" #adminUserMenuWrap>
            <button
              type="button"
              (click)="userMenuOpen.set(!userMenuOpen())"
              class="flex items-center space-x-2 py-1"
            >
              <app-avatar
                [src]="auth.currentUser()?.avatar_url"
                [name]="auth.currentUser()?.display_name"
                [handle]="auth.currentUser()?.handle"
                sizeClass="w-7 h-7"
                textClass="text-[10px]"
              />
              <span class="text-xs text-white font-medium hidden sm:inline max-w-[120px] truncate">
                {{ auth.currentUser()?.display_name }}
              </span>
              <i class="fa-solid fa-chevron-down text-[10px] text-gray-400"></i>
            </button>

            @if (userMenuOpen()) {
              <div class="absolute right-0 mt-2 w-48 bg-sidebarBg border border-borderDark rounded-xl shadow-2xl py-1.5 text-xs text-gray-300 z-50">
                <div class="px-3 py-2 border-b border-borderDark">
                  <p class="font-bold text-white truncate">{{ auth.currentUser()?.display_name }}</p>
                  <p class="text-gray-400 text-[11px] truncate">
                    &#64;{{ auth.currentUser()?.handle }} •
                    <span class="text-substackOrange font-medium uppercase">{{ auth.role() }}</span>
                  </p>
                </div>
                <a routerLink="/profile" [queryParams]="{ handle: auth.currentUser()?.handle }" (click)="userMenuOpen.set(false)" class="flex items-center space-x-2 px-3 py-2 hover:bg-borderDark">
                  <i class="fa-regular fa-user w-4"></i><span>{{ 'header.profile_page' | t:'Xem trang hồ sơ' }}</span>
                </a>
                <a routerLink="/" (click)="userMenuOpen.set(false)" class="flex items-center space-x-2 px-3 py-2 hover:bg-borderDark">
                  <i class="fa-solid fa-house w-4"></i><span>{{ 'nav.back_to_user' | t:'Quay lại trang người dùng' }}</span>
                </a>
                <div class="border-t border-borderDark my-1"></div>
                <button type="button" (click)="logout()" class="w-full text-left flex items-center space-x-2 px-3 py-2 hover:bg-borderDark text-red-400">
                  <i class="fa-solid fa-arrow-right-from-bracket w-4"></i><span>{{ 'header.logout' | t:'Đăng xuất' }}</span>
                </button>
              </div>
            }
          </div>
        </div>
      </header>

      <!-- Body: Admin Sidebar + Content -->
      <div class="flex flex-1 w-full">
        @if (mobileSidebarOpen()) {
          <div (click)="mobileSidebarOpen.set(false)" class="fixed inset-0 bg-black/60 z-40 md:hidden"></div>
        }

        <aside
          class="w-64 flex-shrink-0 p-4 flex flex-col justify-between border-r border-borderDark bg-sidebarBg overflow-y-auto fixed md:sticky top-0 md:top-14 bottom-0 md:bottom-auto left-0 z-50 md:z-auto h-screen md:h-[calc(100vh-3.5rem)] transition-transform duration-200"
          [class.-translate-x-full]="!mobileSidebarOpen()"
          [class.md:translate-x-0]="true"
        >
          <div class="space-y-4">
            <div class="flex items-center justify-between md:hidden pb-2 border-b border-borderDark">
              <span class="text-[11px] font-bold uppercase tracking-wider text-gray-500">Menu</span>
              <button type="button" (click)="mobileSidebarOpen.set(false)" class="text-gray-400 hover:text-white p-1" [title]="'common.close' | t:'Đóng'">
                <i class="fa-solid fa-xmark text-base"></i>
              </button>
            </div>

            <div class="px-3 py-2 bg-borderDark/60 rounded-xl border border-borderDark">
              <p class="text-xs text-gray-400">{{ 'layout.admin_space' | t:'Không gian quản trị' }}</p>
              <p class="text-sm font-bold text-white flex items-center space-x-2 mt-0.5">
                <i class="fa-solid fa-user-shield text-substackOrange"></i>
                <span>{{ 'layout.admin_panel' | t:'Admin Control Panel' }}</span>
              </p>
            </div>

            <nav class="space-y-1 text-sm">
              <a
                routerLink="/admin/post-review"
                routerLinkActive="bg-substackOrange text-white"
                (click)="mobileSidebarOpen.set(false)"
                class="flex items-center space-x-3 px-3 py-2.5 rounded-lg transition font-medium text-gray-300 hover:bg-borderDark hover:text-white"
              >
                <i class="fa-solid fa-list-check w-5"></i>
                <span>{{ 'nav.admin_review' | t:'Duyệt bài viết' }}</span>
              </a>

              <a
                routerLink="/admin/categories"
                routerLinkActive="bg-substackOrange text-white"
                (click)="mobileSidebarOpen.set(false)"
                class="flex items-center space-x-3 px-3 py-2.5 rounded-lg transition font-medium text-gray-300 hover:bg-borderDark hover:text-white"
              >
                <i class="fa-solid fa-layer-group w-5"></i>
                <span>{{ 'nav.admin_categories' | t:'Quản lý danh mục' }}</span>
              </a>

              <a
                routerLink="/admin/reports"
                routerLinkActive="bg-substackOrange text-white"
                (click)="mobileSidebarOpen.set(false)"
                class="flex items-center space-x-3 px-3 py-2.5 rounded-lg transition font-medium text-gray-300 hover:bg-borderDark hover:text-white"
              >
                <i class="fa-solid fa-flag w-5"></i>
                <span>{{ 'nav.admin_reports' | t:'Xử lý báo cáo' }}</span>
              </a>

              <a
                routerLink="/admin/users"
                routerLinkActive="bg-substackOrange text-white"
                (click)="mobileSidebarOpen.set(false)"
                class="flex items-center space-x-3 px-3 py-2.5 rounded-lg transition font-medium text-gray-300 hover:bg-borderDark hover:text-white"
              >
                <i class="fa-solid fa-users-gear w-5"></i>
                <span>{{ 'nav.admin_users' | t:'Quản lý người dùng' }}</span>
              </a>

              <a
                routerLink="/admin/languages"
                routerLinkActive="bg-substackOrange text-white"
                (click)="mobileSidebarOpen.set(false)"
                class="flex items-center space-x-3 px-3 py-2.5 rounded-lg transition font-medium text-gray-300 hover:bg-borderDark hover:text-white"
              >
                <i class="fa-solid fa-language w-5"></i>
                <span>{{ 'nav.admin_languages' | t:'Quản lý ngôn ngữ' }}</span>
              </a>
            </nav>
          </div>

          <div class="pt-4 border-t border-borderDark space-y-2">
            <a routerLink="/" class="flex items-center space-x-2 text-xs text-gray-400 hover:text-white px-3 py-2 rounded-lg hover:bg-borderDark transition">
              <i class="fa-solid fa-arrow-left"></i>
              <span>{{ 'nav.back_to_user' | t:'Quay lại trang người dùng' }}</span>
            </a>
          </div>
        </aside>

        <main class="flex-1 min-w-0 px-4 sm:px-8 py-6">
          <router-outlet />
        </main>
      </div>
    </div>
  `,
})
export class AdminLayoutComponent {
  readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly userMenuWrap = viewChild<ElementRef<HTMLElement>>('adminUserMenuWrap');

  mobileSidebarOpen = signal(false);
  userMenuOpen = signal(false);

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    const wrap = this.userMenuWrap()?.nativeElement;
    if (this.userMenuOpen() && wrap && !wrap.contains(event.target as Node)) {
      this.userMenuOpen.set(false);
    }
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.userMenuOpen.set(false);
  }

  async logout(): Promise<void> {
    this.userMenuOpen.set(false);
    await this.auth.logout(true);
    this.toast.show('Đã đăng xuất.', 'info');
  }
}