import { Component, ElementRef, HostListener, computed, inject, signal, viewChild } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../core/services/auth.service';
import { HomeRefreshService } from '../../core/services/home-refresh.service';
import { I18nService } from '../../core/services/i18n.service';
import { NotificationsService } from '../../core/services/notifications.service';
import { ToastService } from '../../core/services/toast.service';
import { AvatarComponent } from '../components/avatar.component';
import { LangSwitcherComponent } from '../components/lang-switcher.component';
import { NotificationsDropdownComponent } from '../components/notifications-dropdown.component';
import { TranslatePipe } from '../pipes/translate.pipe';

@Component({
  selector: 'app-main-layout',
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    FormsModule,
    AvatarComponent,
    LangSwitcherComponent,
    NotificationsDropdownComponent,
    TranslatePipe,
  ],
  template: `
    <div class="min-h-screen bg-darkBg text-gray-200 flex flex-col">
      <!-- Header full width -->
      <header class="h-14 border-b border-borderDark flex items-center justify-between px-4 sticky top-0 bg-darkBg z-40 w-full">
        <div class="flex items-center space-x-3">
          <button
            type="button"
            (click)="mobileSidebarOpen.set(!mobileSidebarOpen())"
            class="md:hidden text-gray-300 hover:text-white p-1 -ml-1"
            [title]="'header.menu' | t:(isEn() ? 'Open navigation menu' : 'Mở menu điều hướng')"
          >
            <i class="fa-solid fa-bars text-lg"></i>
          </button>

          <a
            routerLink="/"
            (click)="onHomeClick($event)"
            class="text-substackOrange text-2xl font-bold flex items-center space-x-2"
          >
            <i class="fa-solid fa-book-bookmark"></i>
            <span class="text-white text-base tracking-tight font-extrabold hidden sm:inline">Substack</span>
          </a>

          <app-lang-switcher />
        </div>

        <!-- Thanh tìm kiếm -->
        <div class="hidden md:flex items-center flex-1 max-w-xs mx-6">
          <form (ngSubmit)="onSearch()" class="w-full relative">
            <i class="fa-solid fa-magnifying-glass absolute left-3 top-2.5 text-gray-500 text-xs"></i>
            <input
              type="text"
              [(ngModel)]="searchQuery"
              name="q"
              [placeholder]="'header.search_placeholder' | t:(isEn() ? 'Search posts, authors, tags...' : 'Tìm kiếm bài viết, thẻ...')"
              class="w-full bg-sidebarBg border border-borderDark rounded-full pl-8 pr-3 py-1.5 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-substackOrange transition"
            />
          </form>
        </div>

        <!-- Khu vực tài khoản -->
        <div class="flex items-center space-x-3 text-gray-400">
          @if (!auth.isLoggedIn()) {
            <button
              type="button"
              (click)="authModalOpen.set(true)"
              class="bg-substackOrange hover:bg-substackOrangeHover text-white text-xs font-semibold px-4 py-1.5 rounded-full transition shadow"
            >
              {{ 'header.login' | t:(isEn() ? 'Sign in' : 'Đăng nhập') }}
            </button>
          } @else {
            <app-notifications-dropdown />

            <div class="relative" #userMenuWrap>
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
                <span class="text-xs text-white font-medium hidden sm:inline max-w-[100px] truncate">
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
                    <i class="fa-regular fa-user w-4"></i><span>{{ 'header.profile_page' | t:(isEn() ? 'View profile' : 'Xem trang hồ sơ') }}</span>
                  </a>
                  <a routerLink="/publications" (click)="userMenuOpen.set(false)" class="flex items-center space-x-2 px-3 py-2 hover:bg-borderDark">
                    <i class="fa-solid fa-layer-group w-4"></i><span>{{ 'nav.publications' | t:(isEn() ? 'Publications' : 'Kênh xuất bản') }}</span>
                  </a>
                  @if (auth.isBloggerOrAdmin()) {
                    <a routerLink="/my-posts" (click)="userMenuOpen.set(false)" class="flex items-center space-x-2 px-3 py-2 hover:bg-borderDark">
                      <i class="fa-regular fa-newspaper w-4"></i><span>{{ 'nav.my_posts' | t:(isEn() ? 'My Posts' : 'Bài viết của tôi') }}</span>
                    </a>
                    <a routerLink="/my-notes" (click)="userMenuOpen.set(false)" class="flex items-center space-x-2 px-3 py-2 hover:bg-borderDark">
                      <i class="fa-regular fa-note-sticky w-4"></i><span>{{ 'nav.my_notes' | t:(isEn() ? 'My Notes' : 'Ghi chú của tôi') }}</span>
                    </a>
                  }
                  @if (auth.isAdmin()) {
                    <a routerLink="/admin/post-review" (click)="userMenuOpen.set(false)" class="flex items-center space-x-2 px-3 py-2 hover:bg-borderDark text-substackOrange font-medium">
                      <i class="fa-solid fa-gauge-high w-4"></i><span>{{ 'header.admin_page' | t:(isEn() ? 'Admin Control Panel' : 'Trang Quản trị Admin') }}</span>
                    </a>
                  }
                  <div class="border-t border-borderDark my-1"></div>
                  <button type="button" (click)="logout()" class="w-full text-left flex items-center space-x-2 px-3 py-2 hover:bg-borderDark text-red-400">
                    <i class="fa-solid fa-arrow-right-from-bracket w-4"></i><span>{{ 'header.logout' | t:(isEn() ? 'Sign out' : 'Đăng xuất') }}</span>
                  </button>
                </div>
              }
            </div>
          }
        </div>
      </header>

      <!-- Thân trang căn giữa max-w-7xl -->
      <div class="flex flex-1 max-w-7xl mx-auto w-full">
        @if (mobileSidebarOpen()) {
          <div (click)="mobileSidebarOpen.set(false)" class="fixed inset-0 bg-black/60 z-[45] md:hidden"></div>
        }

        <aside
          class="w-64 flex-shrink-0 px-3.5 py-3 flex flex-col justify-between border-r border-borderDark bg-sidebarBg/50 overflow-y-auto fixed md:sticky top-0 md:top-14 bottom-0 md:bottom-auto left-0 z-50 md:z-auto h-screen md:h-[calc(100vh-3.5rem)] transition-transform duration-200"
          [class.-translate-x-full]="!mobileSidebarOpen()"
          [class.md:translate-x-0]="true"
        >
          <div class="space-y-2.5">
            <div class="flex items-center justify-between md:hidden pb-2 border-b border-borderDark">
              <span class="text-[11px] font-bold uppercase tracking-wider text-gray-500">Menu</span>
              <button type="button" (click)="mobileSidebarOpen.set(false)" class="text-gray-400 hover:text-white p-1" [title]="'common.close' | t:(isEn() ? 'Close' : 'Đóng')">
                <i class="fa-solid fa-xmark text-base"></i>
              </button>
            </div>

            <nav class="space-y-0.5 text-sm">
              <a
                routerLink="/"
                routerLinkActive
                #rlaHome="routerLinkActive"
                [routerLinkActiveOptions]="{ exact: true }"
                (click)="onHomeClick($event)"
                class="flex items-center space-x-3 px-3 py-2 rounded-lg transition font-medium"
                [class]="rlaHome.isActive ? 'bg-borderDark text-white' : 'text-gray-400 hover:bg-borderDark hover:text-white'"
              >
                <i class="fa-solid fa-house w-5"></i><span>{{ 'nav.home' | t:(isEn() ? 'Home' : 'Trang chủ') }}</span>
              </a>

              <a
                routerLink="/search"
                routerLinkActive
                #rlaSearch="routerLinkActive"
                (click)="mobileSidebarOpen.set(false)"
                class="flex items-center space-x-3 px-3 py-2 rounded-lg transition font-medium"
                [class]="rlaSearch.isActive ? 'bg-borderDark text-white' : 'text-gray-400 hover:bg-borderDark hover:text-white'"
              >
                <i class="fa-solid fa-magnifying-glass w-5"></i><span>{{ 'nav.explore' | t:(isEn() ? 'Explore & Search' : 'Khám phá & Tìm kiếm') }}</span>
              </a>

              <a
                routerLink="/publications"
                routerLinkActive
                #rlaPub="routerLinkActive"
                (click)="mobileSidebarOpen.set(false)"
                class="flex items-center space-x-3 px-3 py-2 rounded-lg transition font-medium"
                [class]="rlaPub.isActive ? 'bg-borderDark text-white' : 'text-gray-400 hover:bg-borderDark hover:text-white'"
              >
                <i class="fa-solid fa-layer-group w-5"></i><span>{{ 'nav.publications' | t:(isEn() ? 'Publications' : 'Kênh xuất bản') }}</span>
              </a>

              <a
                routerLink="/tag"
                [queryParams]="{ slug: 'trending' }"
                routerLinkActive
                #rlaTag="routerLinkActive"
                (click)="mobileSidebarOpen.set(false)"
                class="flex items-center space-x-3 px-3 py-2 rounded-lg transition font-medium"
                [class]="rlaTag.isActive ? 'bg-borderDark text-white' : 'text-gray-400 hover:bg-borderDark hover:text-white'"
              >
                <i class="fa-solid fa-hashtag w-5"></i><span>{{ 'nav.trending_topics' | t:(isEn() ? 'Trending Topics' : 'Chủ đề nổi bật') }}</span>
              </a>

              @if (auth.isLoggedIn()) {
                <a
                  routerLink="/profile"
                  [queryParams]="{ handle: auth.currentUser()?.handle }"
                  routerLinkActive
                  #rlaProfile="routerLinkActive"
                  (click)="mobileSidebarOpen.set(false)"
                  class="flex items-center space-x-3 px-3 py-2 rounded-lg transition font-medium"
                  [class]="rlaProfile.isActive ? 'bg-borderDark text-white' : 'text-gray-400 hover:bg-borderDark hover:text-white'"
                >
                  <i class="fa-regular fa-user w-5"></i><span>{{ 'nav.profile' | t:(isEn() ? 'Profile' : 'Hồ sơ cá nhân') }}</span>
                </a>
              } @else {
                <button
                  type="button"
                  (click)="openAuthModalFromNav()"
                  class="w-full text-left flex items-center space-x-3 px-3 py-2 rounded-lg transition font-medium text-gray-400 hover:bg-borderDark hover:text-white"
                >
                  <i class="fa-regular fa-user w-5"></i><span>{{ 'nav.profile' | t:(isEn() ? 'Profile' : 'Hồ sơ cá nhân') }}</span>
                </button>
              }

              @if (auth.isBloggerOrAdmin()) {
                <div class="pt-2 pb-0.5 px-3 text-[10px] font-semibold text-gray-500 uppercase tracking-wider">
                  {{ 'nav.author_section' | t:(isEn() ? 'Author' : 'Tác giả') }}
                </div>
                <a
                  routerLink="/my-posts"
                  routerLinkActive
                  #rlaMyPosts="routerLinkActive"
                  (click)="mobileSidebarOpen.set(false)"
                  class="flex items-center space-x-3 px-3 py-2 rounded-lg transition font-medium"
                  [class]="rlaMyPosts.isActive ? 'bg-borderDark text-white' : 'text-gray-400 hover:bg-borderDark hover:text-white'"
                >
                  <i class="fa-regular fa-newspaper w-5"></i><span>{{ 'nav.my_posts' | t:(isEn() ? 'My Posts' : 'Bài viết của tôi') }}</span>
                </a>
                <a
                  routerLink="/my-notes"
                  routerLinkActive
                  #rlaMyNotes="routerLinkActive"
                  (click)="mobileSidebarOpen.set(false)"
                  class="flex items-center space-x-3 px-3 py-2 rounded-lg transition font-medium"
                  [class]="rlaMyNotes.isActive ? 'bg-borderDark text-white' : 'text-gray-400 hover:bg-borderDark hover:text-white'"
                >
                  <i class="fa-regular fa-note-sticky w-5"></i><span>{{ 'nav.my_notes' | t:(isEn() ? 'My Notes' : 'Ghi chú của tôi') }}</span>
                </a>
              }

              @if (auth.isAdmin()) {
                <div class="pt-2 pb-0.5 px-3 text-[10px] font-semibold text-substackOrange uppercase tracking-wider">
                  {{ 'nav.admin_section' | t:(isEn() ? 'Admin' : 'Quản trị') }}
                </div>
                <a
                  routerLink="/admin/post-review"
                  (click)="mobileSidebarOpen.set(false)"
                  class="flex items-center space-x-3 px-3 py-2 rounded-lg transition font-medium text-substackOrange hover:bg-borderDark"
                >
                  <i class="fa-solid fa-shield-halved w-5"></i><span>{{ 'nav.admin_panel' | t:(isEn() ? 'Admin Control Panel' : 'Bảng quản trị Admin') }}</span>
                </a>
              }
            </nav>

            <!-- Nút Create post nằm dưới Admin Control Panel -->
            @if (auth.isBloggerOrAdmin()) {
              <div class="pt-2">
                <a
                  routerLink="/post-editor"
                  [queryParams]="{ new: 'true' }"
                  (click)="mobileSidebarOpen.set(false)"
                  class="w-full bg-substackOrange hover:bg-substackOrangeHover text-white font-semibold py-2 px-4 rounded-xl transition shadow-md flex items-center justify-center space-x-2 text-sm"
                >
                  <i class="fa-solid fa-pen"></i><span>{{ 'nav.create' | t:(isEn() ? 'Create post' : 'Viết bài mới') }}</span>
                </a>
              </div>
            }
          </div>

          <div class="pt-2.5 border-t border-borderDark text-xs text-gray-500 flex items-center justify-between">
            <span class="text-[11px]">{{ 'layout.sidebar_footer' | t:'Substack Clone © 2026.' }}</span>
            <span class="bg-borderDark text-gray-300 px-2 py-0.5 rounded text-[10px] uppercase">{{ auth.role() }}</span>
          </div>
        </aside>

        <main class="flex-1 min-w-0 px-3 sm:px-6 py-5 pb-20 md:pb-6">
          <router-outlet />
        </main>
      </div>

      <!-- Thanh điều hướng dưới cùng trên Mobile (BottomNav) -->
      <nav class="md:hidden fixed bottom-0 left-0 right-0 bg-sidebarBg border-t border-borderDark flex items-center justify-around py-2 px-1 z-40 text-xs">
        <a
          routerLink="/"
          routerLinkActive
          #bmHome="routerLinkActive"
          [routerLinkActiveOptions]="{ exact: true }"
          (click)="onHomeClick($event)"
          class="flex flex-col items-center py-1 px-2"
          [class]="bmHome.isActive ? 'text-substackOrange' : 'text-gray-400'"
        >
          <i class="fa-solid fa-house text-base"></i>
          <span class="text-[10px] mt-1">{{ 'nav.home' | t:(isEn() ? 'Home' : 'Trang chủ') }}</span>
        </a>

        <a
          routerLink="/publications"
          routerLinkActive
          #bmPub="routerLinkActive"
          class="flex flex-col items-center py-1 px-2"
          [class]="bmPub.isActive ? 'text-substackOrange' : 'text-gray-400'"
        >
          <i class="fa-solid fa-layer-group text-base"></i>
          <span class="text-[10px] mt-1">{{ 'nav.publications_short' | t:(isEn() ? 'Pubs' : 'Kênh') }}</span>
        </a>

        @if (auth.isBloggerOrAdmin()) {
          <a
            routerLink="/post-editor"
            [queryParams]="{ new: 'true' }"
            routerLinkActive
            #bmCreate="routerLinkActive"
            class="flex flex-col items-center py-1 px-2"
            [class]="bmCreate.isActive ? 'text-substackOrange' : 'text-gray-400'"
          >
            <div class="w-8 h-8 rounded-full bg-substackOrange text-white flex items-center justify-center -mt-3 shadow-lg">
              <i class="fa-solid fa-plus text-sm"></i>
            </div>
            <span class="text-[10px] mt-0.5">{{ 'nav.create' | t:(isEn() ? 'Write' : 'Viết bài') }}</span>
          </a>
        } @else {
          <a
            routerLink="/search"
            routerLinkActive
            #bmSearch="routerLinkActive"
            class="flex flex-col items-center py-1 px-2"
            [class]="bmSearch.isActive ? 'text-substackOrange' : 'text-gray-400'"
          >
            <i class="fa-solid fa-magnifying-glass text-base"></i>
            <span class="text-[10px] mt-1">{{ 'nav.explore' | t:(isEn() ? 'Explore' : 'Khám phá') }}</span>
          </a>
        }

        <a
          routerLink="/tag"
          [queryParams]="{ slug: 'trending' }"
          routerLinkActive
          #bmTag="routerLinkActive"
          class="flex flex-col items-center py-1 px-2"
          [class]="bmTag.isActive ? 'text-substackOrange' : 'text-gray-400'"
        >
          <i class="fa-solid fa-hashtag text-base"></i>
          <span class="text-[10px] mt-1">{{ 'nav.tags' | t:(isEn() ? 'Topics' : 'Chủ đề') }}</span>
        </a>

        @if (auth.isLoggedIn()) {
          <a
            routerLink="/profile"
            [queryParams]="{ handle: auth.currentUser()?.handle }"
            routerLinkActive
            #bmProfile="routerLinkActive"
            class="flex flex-col items-center py-1 px-2"
            [class]="bmProfile.isActive ? 'text-substackOrange' : 'text-gray-400'"
          >
            <i class="fa-regular fa-user text-base"></i>
            <span class="text-[10px] mt-1">{{ 'nav.profile' | t:(isEn() ? 'Profile' : 'Hồ sơ') }}</span>
          </a>
        } @else {
          <button
            type="button"
            (click)="openAuthModalFromNav()"
            class="flex flex-col items-center py-1 px-2 text-gray-400"
          >
            <i class="fa-regular fa-user text-base"></i>
            <span class="text-[10px] mt-1">{{ 'nav.profile' | t:(isEn() ? 'Profile' : 'Hồ sơ') }}</span>
          </button>
        }
      </nav>

      <!-- Modal đăng nhập nhanh -->
      @if (authModalOpen()) {
        <div class="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
          <div class="bg-sidebarBg border border-borderDark rounded-2xl w-full max-w-md p-6 relative shadow-2xl text-center">
            <button type="button" (click)="authModalOpen.set(false)" class="absolute top-4 right-4 text-gray-400 hover:text-white text-lg">
              <i class="fa-solid fa-xmark"></i>
            </button>
            <div class="text-substackOrange text-3xl mb-3 inline-block bg-borderDark p-3 rounded-full">
              <i class="fa-solid fa-book-bookmark"></i>
            </div>
            <h3 class="text-lg font-bold text-white mb-1">{{ 'layout.auth_title' | t:(isEn() ? 'Sign in to Substack' : 'Đăng nhập vào Substack') }}</h3>
            <p class="text-xs text-gray-400 mb-5">
              {{ 'layout.auth_subtitle' | t:(isEn() ? "Don't have an account?" : 'Chưa có tài khoản?') }}
              <a routerLink="/register" (click)="authModalOpen.set(false)" class="text-substackOrange hover:underline font-medium">
                {{ 'layout.auth_register_now' | t:(isEn() ? 'Sign up now' : 'Đăng ký ngay') }}
              </a>
            </p>
            <form (ngSubmit)="submitQuickLogin()" class="space-y-4 text-left">
              <div>
                <label class="block text-xs text-gray-400 mb-1">Email</label>
                <input type="email" [(ngModel)]="loginEmail" name="email" placeholder="name@example.com" class="w-full bg-darkBg border border-borderDark rounded-lg px-4 py-2.5 text-sm text-white focus:outline-none focus:border-substackOrange" />
              </div>
              <div>
                <label class="block text-xs text-gray-400 mb-1">{{ 'common.password' | t:(isEn() ? 'Password' : 'Mật khẩu') }}</label>
                <input type="password" [(ngModel)]="loginPassword" name="password" placeholder="••••••••" class="w-full bg-darkBg border border-borderDark rounded-lg px-4 py-2.5 text-sm text-white focus:outline-none focus:border-substackOrange" />
              </div>
              <button type="submit" [disabled]="loggingIn()" class="w-full bg-substackOrange hover:bg-substackOrangeHover disabled:opacity-50 text-white font-semibold py-2.5 rounded-lg transition text-sm shadow">
                {{
                  loggingIn()
                    ? (isEn() ? 'Signing in...' : 'Đang đăng nhập...')
                    : ('layout.auth_continue' | t:(isEn() ? 'Continue to sign in' : 'Tiếp tục đăng nhập'))
                }}
              </button>
            </form>
          </div>
        </div>
      }
    </div>
  `,
})
export class MainLayoutComponent {
  readonly auth = inject(AuthService);
  private readonly homeRefresh = inject(HomeRefreshService);
  private readonly i18n = inject(I18nService);
  private readonly notif = inject(NotificationsService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);

  private readonly userMenuWrap = viewChild<ElementRef<HTMLElement>>('userMenuWrap');

  isEn = computed(() => this.i18n.currentLang().trim().toLowerCase().slice(0, 2) === 'en');

  mobileSidebarOpen = signal(false);
  userMenuOpen = signal(false);
  authModalOpen = signal(false);
  loggingIn = signal(false);

  searchQuery = '';
  loginEmail = '';
  loginPassword = '';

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
    this.authModalOpen.set(false);
  }

  onHomeClick(event: MouseEvent): void {
    // Giữ nguyên hành vi mặc định khi Ctrl/Cmd/Shift/chuột giữa để mở tab mới
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) {
      return;
    }

    this.mobileSidebarOpen.set(false);
    this.userMenuOpen.set(false);

    const cleanPath = this.router.url.split('?')[0].split('#')[0];
    const isHome = cleanPath === '/' || cleanPath === '';

    if (isHome) {
      event.preventDefault();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      this.homeRefresh.trigger();
      if (this.auth.isLoggedIn()) {
        this.notif.fetch(this.i18n.currentLang());
      }
    }
  }

  openAuthModalFromNav(): void {
    this.mobileSidebarOpen.set(false);
    this.authModalOpen.set(true);
  }

  onSearch(): void {
    this.router.navigate(['/search'], { queryParams: { q: this.searchQuery.trim() } });
  }

  async submitQuickLogin(): Promise<void> {
    const isEn = this.isEn();
    if (!this.loginEmail.trim() || !this.loginPassword.trim()) {
      this.toast.show(
        isEn ? 'Please enter both Email and Password.' : 'Vui lòng nhập đầy đủ Email và Mật khẩu.',
        'warning'
      );
      return;
    }
    this.loggingIn.set(true);
    try {
      const res = await this.auth.login(this.loginEmail, this.loginPassword);
      if (!res.success) {
        this.toast.show(
          res.message || (isEn ? 'Invalid email or password.' : 'Email hoặc mật khẩu không chính xác.'),
          'error'
        );
        this.loginPassword = '';
        return;
      }
      this.authModalOpen.set(false);
      this.loginPassword = '';
      this.toast.show(isEn ? 'Signed in successfully!' : 'Đăng nhập thành công!', 'success');
      this.notif.fetch(this.i18n.currentLang());
    } catch {
      this.toast.show(
        isEn ? 'Could not connect to the server.' : 'Không kết nối được tới máy chủ.',
        'error'
      );
    } finally {
      this.loggingIn.set(false);
    }
  }

  async logout(): Promise<void> {
    this.userMenuOpen.set(false);
    await this.auth.logout(true);
    this.toast.show(this.isEn() ? 'Signed out.' : 'Đã đăng xuất.', 'info');
  }
}