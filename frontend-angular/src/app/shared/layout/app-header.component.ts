import { CommonModule, isPlatformBrowser } from '@angular/common';
import {
  Component,
  HostListener,
  PLATFORM_ID,
  computed,
  effect,
  inject,
  output,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth.service';
import { I18nService } from '../../core/i18n.service';
import { NotificationsService } from '../../core/notifications.service';
import { ToastService } from '../../core/toast.service';
import { TranslatePipe } from '../../core/translate.pipe';

@Component({
  selector: 'app-header',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, TranslatePipe],
  template: `
    <header class="h-14 border-b border-borderDark flex items-center justify-between px-4 sticky top-0 bg-darkBg z-40 w-full">
      <div class="flex items-center space-x-3">
        <button
          type="button"
          (click)="toggleMobileSidebar.emit()"
          class="md:hidden text-gray-300 hover:text-white p-1 -ml-1"
          [title]="'header.menu' | t:undefined:'Mở menu điều hướng'"
        >
          <i class="fa-solid fa-bars text-lg"></i>
        </button>

        <a
          routerLink="/"
          class="text-substackOrange text-2xl font-bold flex items-center space-x-2"
          [title]="'header.brand_home' | t:undefined:'Trang chủ Substack'"
        >
          <i class="fa-solid fa-book-bookmark"></i>
          <span class="text-white text-base tracking-tight font-extrabold hidden sm:inline">Substack</span>
        </a>

        <!-- Dropdown ngôn ngữ -->
        <div class="relative inline-block text-left" data-header-lang>
          <button
            type="button"
            (click)="toggleLangMenu($event)"
            class="bg-borderDark hover:bg-gray-700 text-xs text-white font-medium px-3 py-1.5 rounded-lg transition flex items-center space-x-2 border border-borderDark"
            [title]="'header.language_title' | t:undefined:'Chọn ngôn ngữ hiển thị'"
          >
            <i class="fa-solid fa-globe text-substackOrange"></i>
            <span class="uppercase font-bold text-gray-200">{{ currentLangObj().code }}</span>
            <span class="text-gray-300 hidden sm:inline text-[11px] font-normal">({{ currentLangObj().name }})</span>
            <i class="fa-solid fa-chevron-down text-[10px] text-gray-400 ml-0.5"></i>
          </button>

          @if (langOpen()) {
            <div
              class="absolute left-0 mt-1.5 w-52 bg-sidebarBg border border-borderDark rounded-xl shadow-2xl py-1.5 text-xs text-gray-200 z-50"
            >
              <div class="px-3 py-1.5 text-[10px] uppercase font-bold text-gray-500 border-b border-borderDark">
                {{ 'header.select_language' | t:undefined:'Chọn ngôn ngữ' }}
              </div>
              <div class="py-1">
                @for (lang of languages(); track lang.code) {
                  <button
                    type="button"
                    (click)="onSelectLang(lang.code)"
                    class="w-full text-left px-3 py-2 hover:bg-borderDark flex items-center justify-between transition"
                    [class.text-substackOrange]="lang.code === i18n.currentLang()"
                    [class.font-bold]="lang.code === i18n.currentLang()"
                    [class.bg-borderDark/60]="lang.code === i18n.currentLang()"
                    [class.text-gray-300]="lang.code !== i18n.currentLang()"
                  >
                    <div class="flex items-center space-x-2.5">
                      <span class="w-6 text-center font-bold text-[10px] uppercase px-1 py-0.5 rounded bg-darkBg border border-borderDark">
                        {{ lang.code }}
                      </span>
                      <span class="text-xs">{{ lang.name }} ({{ lang.code.toUpperCase() }})</span>
                    </div>
                    @if (lang.code === i18n.currentLang()) {
                      <i class="fa-solid fa-check text-substackOrange text-xs"></i>
                    }
                  </button>
                }
              </div>
            </div>
          }
        </div>
      </div>

      <!-- Tìm kiếm -->
      <div class="hidden md:flex items-center flex-1 max-w-xs mx-6">
        <form (ngSubmit)="onSearch()" class="w-full relative">
          <i class="fa-solid fa-magnifying-glass absolute left-3 top-2.5 text-gray-500 text-xs"></i>
          <input
            type="text"
            [(ngModel)]="searchQuery"
            name="q"
            [placeholder]="'header.search_placeholder' | t:undefined:'Tìm kiếm bài viết, thẻ...'"
            class="w-full bg-sidebarBg border border-borderDark rounded-full pl-8 pr-3 py-1.5 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-substackOrange transition"
          />
        </form>
      </div>

      <!-- Khu vực tài khoản & thông báo -->
      <div class="flex items-center space-x-3 text-gray-400">
        @if (!auth.isLoggedIn() || !auth.user()) {
          <button
            type="button"
            (click)="toast.openAuthModal()"
            class="bg-substackOrange hover:bg-substackOrangeHover text-white text-xs font-semibold px-4 py-1.5 rounded-full transition shadow"
          >
            {{ 'header.login' | t:undefined:'Đăng nhập' }}
          </button>
        } @else {
          <!-- Chuông thông báo -->
          <div class="relative" data-notif-wrap>
            <button
              type="button"
              (click)="toggleNotifPopover($event)"
              class="relative text-gray-400 hover:text-white p-2 rounded-full hover:bg-cardBg transition"
              [title]="'header.notifications' | t:undefined:'Thông báo'"
            >
              <i class="fa-regular fa-bell text-base"></i>
              @if (notifications.unreadCount() > 0) {
                <span
                  class="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-substackOrange text-white text-[10px] font-bold flex items-center justify-center leading-none"
                >
                  {{ notifications.unreadCount() > 99 ? '99+' : notifications.unreadCount() }}
                </span>
              }
            </button>

            @if (notifOpen()) {
              <div
                class="fixed right-4 top-14 w-[360px] max-w-[92vw] max-h-[82vh] bg-[#242526] border border-[#3a3b3c] rounded-2xl shadow-2xl overflow-hidden z-50 flex flex-col text-xs"
              >
                <div class="px-4 pt-3 pb-2 border-b border-[#3a3b3c]">
                  <div class="flex items-center justify-between">
                    <h3 class="text-lg font-bold text-white">{{ 'notif.title' | t:undefined:'Thông báo' }}</h3>
                    <button
                      type="button"
                      (click)="notifications.markAllRead()"
                      class="text-xs text-sky-400 hover:underline"
                    >
                      {{ 'notif.read_all' | t:undefined:'Đọc tất cả' }}
                    </button>
                  </div>
                  <div class="flex items-center gap-2 mt-2.5">
                    <button
                      type="button"
                      (click)="notifications.activeTab.set('all')"
                      class="px-3.5 py-1.5 rounded-full text-xs font-semibold transition"
                      [class.bg-sky-500/20]="notifications.activeTab() === 'all'"
                      [class.text-sky-400]="notifications.activeTab() === 'all'"
                      [class.text-gray-300]="notifications.activeTab() !== 'all'"
                    >
                      {{ 'notif.tab_all' | t:undefined:'Tất cả' }}
                    </button>
                    <button
                      type="button"
                      (click)="notifications.activeTab.set('unread')"
                      class="px-3.5 py-1.5 rounded-full text-xs font-semibold transition"
                      [class.bg-sky-500/20]="notifications.activeTab() === 'unread'"
                      [class.text-sky-400]="notifications.activeTab() === 'unread'"
                      [class.text-gray-300]="notifications.activeTab() !== 'unread'"
                    >
                      {{ 'notif.tab_unread' | t:undefined:'Chưa đọc' }}
                    </button>
                  </div>
                </div>

                <div class="flex-1 overflow-y-auto px-2 py-2 space-y-1">
                  @if (notifications.loading()) {
                    <div class="py-10 text-center text-gray-400">
                      {{ 'notif.loading' | t:undefined:'Đang tải thông báo...' }}
                    </div>
                  } @else if (notifications.error()) {
                    <div class="py-10 text-center text-rose-400">{{ notifications.error() }}</div>
                  } @else if (notifications.filteredItems().length === 0) {
                    <div class="py-10 text-center text-gray-400">
                      {{
                        notifications.activeTab() === 'unread'
                          ? ('notif.empty_unread' | t:undefined:'Bạn không có thông báo chưa đọc nào.')
                          : ('notif.empty_all' | t:undefined:'Chưa có thông báo mới.')
                      }}
                    </div>
                  } @else {
                    @for (item of notifications.filteredItems(); track item.id) {
                      <a
                        [routerLink]="item.target_url || '/'"
                        (click)="notifications.markOneRead(item.id); notifOpen.set(false)"
                        class="flex items-start gap-3 px-2.5 py-2 rounded-xl hover:bg-[#3a3b3c] transition"
                        [class.bg-[#2e3033]/60]="notifications.isItemUnread(item)"
                      >
                        <div class="flex-1 min-w-0">
                          <p class="text-[13px] leading-snug text-gray-200 line-clamp-3">
                            <strong class="font-semibold text-white">{{ item.actor_name || 'Hệ thống' }}</strong>
                            @if (item.actor_handle) {
                              <span class="text-gray-400"> &#64;{{ item.actor_handle }}</span>
                            }
                            {{ item.message || '' }}
                          </p>
                          <span class="text-[11px] font-medium mt-0.5 block text-sky-400">
                            {{ item.created_at || '' }}
                          </span>
                        </div>
                        @if (notifications.isItemUnread(item)) {
                          <span class="w-2.5 h-2.5 rounded-full bg-sky-500 flex-shrink-0 mt-2"></span>
                        }
                      </a>
                    }
                  }
                </div>
              </div>
            }
          </div>

          <!-- Menu User -->
          <div class="relative" data-user-menu>
            <button
              type="button"
              (click)="toggleUserMenu($event)"
              class="flex items-center space-x-2 cursor-pointer py-1"
            >
              <span class="w-7 h-7 rounded-full bg-cardBg border border-borderDark text-gray-200 text-[10px] font-bold flex items-center justify-center">
                {{ initials() }}
              </span>
              <span class="text-xs text-white font-medium hidden sm:inline max-w-[100px] truncate">
                {{ auth.user()?.display_name || auth.user()?.handle }}
              </span>
              <i class="fa-solid fa-chevron-down text-[10px] text-gray-400"></i>
            </button>

            @if (userMenuOpen()) {
              <div class="absolute right-0 mt-2 w-52 bg-sidebarBg border border-borderDark rounded-xl shadow-2xl py-1.5 text-xs text-gray-300 z-50">
                <div class="px-3 py-2 border-b border-borderDark">
                  <p class="font-bold text-white truncate">{{ auth.user()?.display_name }}</p>
                  <p class="text-gray-400 text-[11px] truncate">
                    &#64;{{ auth.user()?.handle }} •
                    <span class="text-substackOrange font-medium uppercase">{{ auth.getRole() }}</span>
                  </p>
                </div>

                <a
                  routerLink="/profile"
                  [queryParams]="{ handle: auth.user()?.handle }"
                  (click)="userMenuOpen.set(false)"
                  class="flex items-center space-x-2 px-3 py-2 hover:bg-borderDark text-gray-300"
                >
                  <i class="fa-regular fa-user w-4"></i>
                  <span>{{ 'header.profile_page' | t:undefined:'Xem trang hồ sơ' }}</span>
                </a>

                <a
                  routerLink="/publications"
                  (click)="userMenuOpen.set(false)"
                  class="flex items-center space-x-2 px-3 py-2 hover:bg-borderDark text-gray-300"
                >
                  <i class="fa-solid fa-layer-group w-4"></i>
                  <span>{{ 'nav.publications' | t:undefined:'Kênh xuất bản' }}</span>
                </a>

                @if (auth.getRole() === 'blogger' || auth.getRole() === 'admin') {
                  <a
                    routerLink="/my-posts"
                    (click)="userMenuOpen.set(false)"
                    class="flex items-center space-x-2 px-3 py-2 hover:bg-borderDark text-gray-300"
                  >
                    <i class="fa-regular fa-newspaper w-4"></i>
                    <span>{{ 'nav.my_posts' | t:undefined:'Bài viết của tôi' }}</span>
                  </a>
                  <a
                    routerLink="/my-notes"
                    (click)="userMenuOpen.set(false)"
                    class="flex items-center space-x-2 px-3 py-2 hover:bg-borderDark text-gray-300"
                  >
                    <i class="fa-regular fa-note-sticky w-4"></i>
                    <span>{{ 'nav.my_notes' | t:undefined:'Ghi chú của tôi' }}</span>
                  </a>
                }

                @if (auth.getRole() === 'admin') {
                  <a
                    routerLink="/admin/post-review"
                    (click)="userMenuOpen.set(false)"
                    class="flex items-center space-x-2 px-3 py-2 hover:bg-borderDark text-substackOrange font-medium"
                  >
                    <i class="fa-solid fa-gauge-high w-4"></i>
                    <span>{{ 'header.admin_page' | t:undefined:'Trang Quản trị Admin' }}</span>
                  </a>
                }

                <div class="border-t border-borderDark my-1"></div>
                <button
                  type="button"
                  (click)="onLogout()"
                  class="w-full text-left flex items-center space-x-2 px-3 py-2 hover:bg-borderDark text-red-400"
                >
                  <i class="fa-solid fa-arrow-right-from-bracket w-4"></i>
                  <span>{{ 'header.logout' | t:undefined:'Đăng xuất' }}</span>
                </button>
              </div>
            }
          </div>
        }
      </div>
    </header>
  `,
})
export class AppHeaderComponent {
  readonly auth = inject(AuthService);
  readonly i18n = inject(I18nService);
  readonly notifications = inject(NotificationsService);
  readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  private readonly platformId = inject(PLATFORM_ID);

  readonly toggleMobileSidebar = output<void>();

  readonly langOpen = signal(false);
  readonly notifOpen = signal(false);
  readonly userMenuOpen = signal(false);
  searchQuery = '';

  readonly languages = computed(() => this.i18n.getSupportedLanguages());
  readonly currentLangObj = computed(() => {
    const active = this.i18n.currentLang();
    return this.languages().find((l) => l.code === active) ?? this.languages()[0];
  });

  readonly initials = computed(() => {
    const u = this.auth.user();
    const clean = String(u?.display_name || u?.handle || 'U').trim();
    const parts = clean.split(/\s+/).filter(Boolean);
    return parts.length >= 2
      ? (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
      : clean.slice(0, 2).toUpperCase();
  });

  constructor() {
    effect(() => {
      if (!isPlatformBrowser(this.platformId)) return;
      if (this.auth.isLoggedIn()) {
        void this.notifications.refreshBadge();
      }
    });
  }

  toggleLangMenu(event: Event): void {
    event.stopPropagation();
    this.notifOpen.set(false);
    this.userMenuOpen.set(false);
    this.langOpen.update((v) => !v);
  }

  async onSelectLang(code: string): Promise<void> {
    this.langOpen.set(false);
    await this.i18n.setLang(code, true);
    void this.notifications.refreshBadge(true);
  }

  onSearch(): void {
    const q = this.searchQuery.trim();
    void this.router.navigate(['/search'], { queryParams: q ? { q } : {} });
  }

  toggleNotifPopover(event: Event): void {
    event.stopPropagation();
    this.langOpen.set(false);
    this.userMenuOpen.set(false);
    const next = !this.notifOpen();
    this.notifOpen.set(next);
    if (next) {
      void this.notifications.refreshBadge(true);
    }
  }

  toggleUserMenu(event: Event): void {
    event.stopPropagation();
    this.langOpen.set(false);
    this.notifOpen.set(false);
    this.userMenuOpen.update((v) => !v);
  }

  async onLogout(): Promise<void> {
    this.userMenuOpen.set(false);
    await this.auth.logout();
    this.notifications.invalidateCache();
    this.toast.show('Đã đăng xuất.', 'info');
    void this.router.navigate(['/']);
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: Event): void {
    const target = event.target as HTMLElement | null;
    if (!target?.closest('[data-header-lang]')) this.langOpen.set(false);
    if (!target?.closest('[data-notif-wrap]')) this.notifOpen.set(false);
    if (!target?.closest('[data-user-menu]')) this.userMenuOpen.set(false);
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.langOpen.set(false);
    this.notifOpen.set(false);
    this.userMenuOpen.set(false);
  }
}
