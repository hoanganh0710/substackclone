import { Component, ElementRef, HostListener, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth.service';
import { LayoutStateService } from '../../core/layout-state.service';

export type UserRole = 'guest' | 'admin' | 'blogger' | 'user';

@Component({
  selector: 'app-header',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <header class="h-14 border-b border-borderDark flex items-center justify-between px-4 sticky top-0 bg-darkBg z-40 w-full">
      <div class="flex items-center space-x-3">
        <button
          type="button"
          (click)="layoutState.toggleMobileSidebar()"
          class="md:hidden text-gray-300 hover:text-white p-1 -ml-1"
          title="Mở menu điều hướng"
        >
          <i class="fa-solid fa-bars text-lg"></i>
        </button>

        <a routerLink="/" class="text-substackOrange text-2xl font-bold flex items-center space-x-2" title="Trang chủ Substack">
          <i class="fa-solid fa-book-bookmark"></i>
          <span class="text-white text-base tracking-tight font-extrabold hidden sm:inline">Substack</span>
        </a>

        <div class="relative inline-block text-left">
          <button
            type="button"
            (click)="toggleLangMenu($event)"
            class="bg-borderDark hover:bg-gray-700 text-xs text-white font-medium px-3 py-1.5 rounded-lg transition flex items-center space-x-2 border border-borderDark"
          >
            <i class="fa-solid fa-globe text-substackOrange"></i>
            <span class="uppercase font-bold text-gray-200">{{ lang }}</span>
            <span class="text-gray-300 hidden sm:inline text-[11px] font-normal">
              ({{ lang === 'vi' ? 'Tiếng Việt' : 'English' }})
            </span>
            <i class="fa-solid fa-chevron-down text-[10px] text-gray-400 ml-0.5"></i>
          </button>

          <div
            *ngIf="langMenuOpen"
            class="absolute left-0 mt-1.5 w-52 bg-sidebarBg border border-borderDark rounded-xl shadow-2xl py-1.5 text-xs text-gray-200 z-50"
          >
            <div class="px-3 py-1.5 text-[10px] uppercase font-bold text-gray-500 border-b border-borderDark">
              Chọn ngôn ngữ
            </div>
            <button
              type="button"
              (click)="selectLang('vi')"
              class="w-full text-left px-3 py-2 hover:bg-borderDark flex items-center justify-between transition"
              [class.text-substackOrange]="lang === 'vi'"
              [class.font-bold]="lang === 'vi'"
            >
              <span>Tiếng Việt (VI)</span>
              <i *ngIf="lang === 'vi'" class="fa-solid fa-check text-substackOrange text-xs"></i>
            </button>
            <button
              type="button"
              (click)="selectLang('en')"
              class="w-full text-left px-3 py-2 hover:bg-borderDark flex items-center justify-between transition"
              [class.text-substackOrange]="lang === 'en'"
              [class.font-bold]="lang === 'en'"
            >
              <span>English (EN)</span>
              <i *ngIf="lang === 'en'" class="fa-solid fa-check text-substackOrange text-xs"></i>
            </button>
          </div>
        </div>
      </div>

      <div class="hidden md:flex items-center flex-1 max-w-xs mx-6">
        <form (ngSubmit)="onSearch()" class="w-full relative">
          <i class="fa-solid fa-magnifying-glass absolute left-3 top-2.5 text-gray-500 text-xs"></i>
          <input
            type="text"
            [(ngModel)]="searchQuery"
            name="q"
            placeholder="Tìm kiếm bài viết, thẻ..."
            class="w-full bg-sidebarBg border border-borderDark rounded-full pl-8 pr-3 py-1.5 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-substackOrange transition"
          />
        </form>
      </div>

      <div class="flex items-center space-x-3 text-gray-400">
        <ng-container *ngIf="!auth.user(); else loggedInTpl">
          <button
            type="button"
            (click)="layoutState.openAuthModal()"
            class="bg-substackOrange hover:bg-substackOrangeHover text-white text-xs font-semibold px-4 py-1.5 rounded-full transition shadow"
          >
            Đăng nhập
          </button>
        </ng-container>

        <ng-template #loggedInTpl>
          <div class="relative">
            <div
              class="flex items-center space-x-2 cursor-pointer py-1"
              (click)="toggleUserMenu($event)"
            >
              <span class="w-7 h-7 rounded-full bg-cardBg border border-borderDark text-gray-200 font-bold text-[10px] flex items-center justify-center">
                {{ (auth.user()?.display_name || auth.user()?.handle || 'U').slice(0, 2).toUpperCase() }}
              </span>
              <span class="text-xs text-white font-medium hidden sm:inline max-w-[100px] truncate">
                {{ auth.user()?.display_name }}
              </span>
              <i class="fa-solid fa-chevron-down text-[10px] text-gray-400"></i>
            </div>

            <div
              *ngIf="userMenuOpen"
              class="absolute right-0 mt-2 w-48 bg-sidebarBg border border-borderDark rounded-xl shadow-2xl py-1.5 text-xs text-gray-300 z-50"
            >
              <div class="px-3 py-2 border-b border-borderDark">
                <p class="font-bold text-white truncate">{{ auth.user()?.display_name }}</p>
                <p class="text-gray-400 text-[11px] truncate">
                  @{{ auth.user()?.handle }} • <span class="text-substackOrange font-medium uppercase">{{ role }}</span>
                </p>
              </div>
              <a [routerLink]="['/profile']" [queryParams]="{ handle: auth.user()?.handle }" (click)="userMenuOpen = false" class="flex items-center space-x-2 px-3 py-2 hover:bg-borderDark text-gray-300">
                <i class="fa-regular fa-user w-4"></i><span>Xem trang hồ sơ</span>
              </a>
              <a routerLink="/publications" (click)="userMenuOpen = false" class="flex items-center space-x-2 px-3 py-2 hover:bg-borderDark text-gray-300">
                <i class="fa-solid fa-layer-group w-4"></i><span>Kênh xuất bản</span>
              </a>
              <ng-container *ngIf="role === 'blogger' || role === 'admin'">
                <a routerLink="/my-posts" (click)="userMenuOpen = false" class="flex items-center space-x-2 px-3 py-2 hover:bg-borderDark text-gray-300">
                  <i class="fa-regular fa-newspaper w-4"></i><span>Bài viết của tôi</span>
                </a>
                <a routerLink="/my-notes" (click)="userMenuOpen = false" class="flex items-center space-x-2 px-3 py-2 hover:bg-borderDark text-gray-300">
                  <i class="fa-regular fa-note-sticky w-4"></i><span>Ghi chú của tôi</span>
                </a>
              </ng-container>
              <a *ngIf="role === 'admin'" routerLink="/admin/post-review" (click)="userMenuOpen = false" class="flex items-center space-x-2 px-3 py-2 hover:bg-borderDark text-substackOrange font-medium">
                <i class="fa-solid fa-gauge-high w-4"></i><span>Trang Quản trị Admin</span>
              </a>
              <div class="border-t border-borderDark my-1"></div>
              <button type="button" (click)="logout()" class="w-full text-left flex items-center space-x-2 px-3 py-2 hover:bg-borderDark text-red-400">
                <i class="fa-solid fa-arrow-right-from-bracket w-4"></i><span>Đăng xuất</span>
              </button>
            </div>
          </div>
        </ng-template>
      </div>
    </header>
  `,
})
export class AppHeaderComponent {
  auth = inject(AuthService);
  layoutState = inject(LayoutStateService);
  private router = inject(Router);
  private el = inject(ElementRef);

  lang: 'vi' | 'en' =
    typeof localStorage !== 'undefined' && localStorage.getItem('lang') === 'en' ? 'en' : 'vi';
  searchQuery = '';
  langMenuOpen = false;
  userMenuOpen = false;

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

  toggleLangMenu(e: Event) {
    e.stopPropagation();
    this.userMenuOpen = false;
    this.langMenuOpen = !this.langMenuOpen;
  }

  toggleUserMenu(e: Event) {
    e.stopPropagation();
    this.langMenuOpen = false;
    this.userMenuOpen = !this.userMenuOpen;
  }

  selectLang(code: 'vi' | 'en') {
    this.lang = code;
    this.langMenuOpen = false;
    if (typeof localStorage !== 'undefined') localStorage.setItem('lang', code);
    window.location.reload();
  }

  onSearch() {
    this.router.navigate(['/search'], { queryParams: { q: this.searchQuery.trim() } });
  }

  logout() {
    this.userMenuOpen = false;
    this.auth.logout();
  }

  @HostListener('document:click', ['$event'])
  onDocClick(event: Event) {
    if (!this.el.nativeElement.contains(event.target)) {
      this.langMenuOpen = false;
      this.userMenuOpen = false;
    }
  }
}
