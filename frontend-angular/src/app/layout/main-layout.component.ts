import { CommonModule, isPlatformBrowser } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import {
  ChangeDetectorRef,
  Component,
  HostListener,
  OnInit,
  PLATFORM_ID,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { getApiOriginCandidates } from '../core/api-origin';
import { API_ORIGIN } from '../core/api-origin.token';
import { I18nService } from '../core/i18n.service';
import { LayoutStateService } from '../core/layout-state.service';
import { NotificationsService } from '../core/notifications.service';
import { ToastService } from '../core/toast.service';
import { TranslatePipe } from '../core/translate.pipe';

@Component({
  selector: 'app-main-layout',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterOutlet, RouterLink, RouterLinkActive, TranslatePipe],
  template: `
    <div class="min-h-screen bg-[#121212] text-gray-200 flex flex-col relative pb-16 md:pb-0">
      <!-- Header đứng yên -->
      <header class="h-14 shrink-0 border-b border-[#2a2a2a] flex items-center justify-between px-4 sticky top-0 bg-[#121212] z-40 w-full">
        <div class="flex items-center space-x-3 shrink-0">
          <button
            type="button"
            (click)="layout.toggleMobileSidebar()"
            class="md:hidden text-gray-300 hover:text-white p-1 -ml-1"
            [title]="'header.menu' | t:undefined:(i18n.currentLang() === 'en' ? 'Open navigation menu' : 'Mở menu điều hướng')"
          >
            <i class="fa-solid fa-bars text-lg"></i>
          </button>

          <a routerLink="/" class="text-[#ff6719] text-2xl font-bold flex items-center space-x-2">
            <i class="fa-solid fa-book-bookmark"></i>
            <span class="text-white text-base tracking-tight font-extrabold hidden sm:inline">Substack</span>
          </a>

          <!-- Language Dropdown -->
          <div class="relative inline-block text-left" (click)="$event.stopPropagation()">
            <button
              type="button"
              (click)="layout.toggleLangMenu()"
              class="bg-[#2a2a2a] hover:bg-gray-700 text-xs text-white font-medium px-3 py-1.5 rounded-lg transition flex items-center space-x-2 border border-[#2a2a2a]"
            >
              <i class="fa-solid fa-globe text-[#ff6719]"></i>
              <span class="uppercase font-bold text-gray-200">{{ i18n.currentLang() }}</span>
              <span class="text-gray-300 hidden sm:inline text-[11px] font-normal">
                ({{ i18n.currentLang() === 'vi' ? 'Tiếng Việt' : 'English' }})
              </span>
              <i class="fa-solid fa-chevron-down text-[10px] text-gray-400"></i>
            </button>

            @if (layout.langMenuOpen()) {
              <div class="absolute left-0 mt-1.5 w-52 bg-[#181818] border border-[#2a2a2a] rounded-xl shadow-2xl py-1.5 text-xs text-gray-200 z-50">
                <div class="px-3 py-1.5 text-[10px] uppercase font-bold text-gray-500 border-b border-[#2a2a2a]">
                  {{ 'header.select_language' | t:undefined:(i18n.currentLang() === 'en' ? 'Select language' : 'Chọn ngôn ngữ') }}
                </div>
                @for (lang of i18n.getSupportedLanguages(); track lang.code) {
                  <button
                    type="button"
                    (click)="onSelectLanguage(lang.code)"
                    class="w-full text-left px-3 py-2 hover:bg-[#2a2a2a] flex items-center justify-between transition"
                    [class.text-[#ff6719]]="lang.code === i18n.currentLang()"
                    [class.font-bold]="lang.code === i18n.currentLang()"
                  >
                    <span>{{ lang.name }} ({{ lang.code.toUpperCase() }})</span>
                    @if (lang.code === i18n.currentLang()) {
                      <i class="fa-solid fa-check text-[#ff6719] text-xs"></i>
                    }
                  </button>
                }
              </div>
            }
          </div>
        </div>

        <!-- Search -->
        <div class="hidden md:flex items-center flex-1 max-w-xs mx-6 min-w-0">
          <form (ngSubmit)="onHeaderSearch()" class="w-full relative">
            <i class="fa-solid fa-magnifying-glass absolute left-3 top-2.5 text-gray-500 text-xs"></i>
            <input
              type="text"
              [(ngModel)]="headerSearchQuery"
              name="q"
              [placeholder]="'header.search_placeholder' | t:undefined:(i18n.currentLang() === 'en' ? 'Search posts, tags...' : 'Tìm kiếm bài viết, thẻ...')"
              class="w-full bg-[#181818] border border-[#2a2a2a] rounded-full pl-8 pr-3 py-1.5 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-[#ff6719] transition"
            />
          </form>
        </div>

        <!-- Right Actions -->
        <div class="flex items-center space-x-3 text-gray-400 shrink-0">
          @if (!layout.isLoggedIn()) {
            <button
              type="button"
              (click)="layout.openAuthModal()"
              class="bg-[#ff6719] hover:bg-[#e05b15] text-white text-xs font-semibold px-4 py-1.5 rounded-full transition shadow cursor-pointer whitespace-nowrap"
            >
              {{ 'header.login' | t:undefined:(i18n.currentLang() === 'en' ? 'Sign in' : 'Đăng nhập') }}
            </button>
          } @else {
            <div class="relative" (click)="$event.stopPropagation()">
              <button
                type="button"
                (click)="layout.toggleNotifPopover()"
                class="relative text-gray-400 hover:text-white p-2 rounded-full hover:bg-[#1e1e1e] transition"
                [title]="'header.notifications' | t:undefined:(i18n.currentLang() === 'en' ? 'Notifications' : 'Thông báo')"
              >
                <i class="fa-regular fa-bell text-base"></i>
                @if (notifications.unreadCount() > 0) {
                  <span class="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-[#ff6719] text-white text-[10px] font-bold flex items-center justify-center leading-none">
                    {{ notifications.unreadCount() > 99 ? '99+' : notifications.unreadCount() }}
                  </span>
                }
              </button>

              @if (layout.notifPopoverOpen()) {
                <div class="fixed right-4 top-14 w-[360px] max-w-[92vw] max-h-[82vh] bg-[#242526] border border-[#3a3b3c] rounded-2xl shadow-2xl overflow-hidden z-50 flex flex-col text-xs">
                  <div class="px-4 pt-3 pb-2 border-b border-[#3a3b3c]">
                    <div class="flex items-center justify-between">
                      <h3 class="text-base font-bold text-white">{{ 'notif.title' | t:undefined:(i18n.currentLang() === 'en' ? 'Notifications' : 'Thông báo') }}</h3>
                      <button
                        type="button"
                        (click)="notifications.markAllRead()"
                        class="text-xs text-sky-400 hover:underline"
                      >
                        {{ 'notif.mark_all_read' | t:undefined:(i18n.currentLang() === 'en' ? 'Mark all as read' : 'Đánh dấu tất cả là đã đọc') }}
                      </button>
                    </div>
                    <div class="flex items-center gap-2 mt-2.5">
                      <button
                        type="button"
                        (click)="notifications.activeTab.set('all')"
                        class="px-3.5 py-1.5 rounded-full text-xs font-semibold transition"
                        [class.bg-sky-500/20]="notifications.activeTab() === 'all'"
                        [class.text-sky-400]="notifications.activeTab() === 'all'"
                      >
                        {{ 'notif.tab_all' | t:undefined:(i18n.currentLang() === 'en' ? 'All' : 'Tất cả') }}
                      </button>
                      <button
                        type="button"
                        (click)="notifications.activeTab.set('unread')"
                        class="px-3.5 py-1.5 rounded-full text-xs font-semibold transition"
                        [class.bg-sky-500/20]="notifications.activeTab() === 'unread'"
                        [class.text-sky-400]="notifications.activeTab() === 'unread'"
                      >
                        {{ 'notif.tab_unread' | t:undefined:(i18n.currentLang() === 'en' ? 'Unread' : 'Chưa đọc') }}
                      </button>
                    </div>
                  </div>
                  <div class="flex-1 overflow-y-auto px-2 py-2 space-y-1">
                    @if (notifications.loading()) {
                      <div class="py-10 text-center text-gray-400">
                        {{ 'notif.loading' | t:undefined:(i18n.currentLang() === 'en' ? 'Loading notifications...' : 'Đang tải thông báo...') }}
                      </div>
                    } @else if (notifications.error()) {
                      <div class="py-10 text-center text-rose-400">{{ notifications.error() }}</div>
                    } @else {
                      @for (item of notifications.filteredItems(); track item.id) {
                        <a
                          [routerLink]="item.target_url || '/'"
                          (click)="notifications.markOneRead(item.id); layout.closeAllMenus()"
                          class="flex items-start gap-3 px-2.5 py-2 rounded-xl hover:bg-[#3a3b3c] transition"
                        >
                          <div class="flex-1 min-w-0">
                            <p class="text-[13px] text-gray-200 line-clamp-3">
                              <strong class="font-semibold text-white">{{ item.actor_name || (i18n.currentLang() === 'en' ? 'System' : 'Hệ thống') }}</strong>
                              {{ item.message || '' }}
                            </p>
                            <span class="text-[11px] text-gray-400 block mt-0.5">
                              {{ layout.formatDate(item.created_at) }}
                            </span>
                          </div>
                        </a>
                      } @empty {
                        <div class="py-10 text-center text-gray-400">
                          {{ 'notif.empty_all' | t:undefined:(i18n.currentLang() === 'en' ? 'No new notifications.' : 'Chưa có thông báo mới.') }}
                        </div>
                      }
                    }
                  </div>
                </div>
              }
            </div>

            <div class="relative" (click)="$event.stopPropagation()">
              <button
                type="button"
                (click)="layout.toggleUserMenu()"
                class="flex items-center space-x-2 cursor-pointer py-1"
              >
                <span class="w-7 h-7 rounded-full bg-[#1e1e1e] border border-[#2a2a2a] text-gray-200 font-bold text-[10px] flex items-center justify-center overflow-hidden">
                  @if (layout.currentUser()?.avatar_url) {
                    <img [src]="layout.currentUser()?.avatar_url" alt="Avatar" class="w-full h-full object-cover" />
                  } @else {
                    {{ layout.getInitials(layout.currentUser()?.display_name || layout.currentUser()?.handle) }}
                  }
                </span>
                <span class="text-xs text-white font-medium hidden sm:inline max-w-[100px] truncate">
                  {{ layout.currentUser()?.display_name }}
                </span>
                <i class="fa-solid fa-chevron-down text-[10px] text-gray-400"></i>
              </button>

              @if (layout.userMenuOpen()) {
                <div class="absolute right-0 mt-2 w-48 bg-[#181818] border border-[#2a2a2a] rounded-xl shadow-2xl py-1.5 text-xs text-gray-300 z-50">
                  <div class="px-3 py-2 border-b border-[#2a2a2a]">
                    <p class="font-bold text-white truncate">{{ layout.currentUser()?.display_name }}</p>
                    <p class="text-gray-400 text-[11px] truncate">
                      &#64;{{ layout.currentUser()?.handle }} • <span class="text-[#ff6719] uppercase">{{ layout.role() }}</span>
                    </p>
                  </div>
                  <a
                    routerLink="/profile"
                    [queryParams]="{ handle: layout.currentUser()?.handle }"
                    (click)="layout.closeAllMenus()"
                    class="flex items-center space-x-2 px-3 py-2 hover:bg-[#2a2a2a]"
                  >
                    <i class="fa-regular fa-user w-4"></i>
                    <span>{{ 'header.profile_page' | t:undefined:(i18n.currentLang() === 'en' ? 'View profile' : 'Xem trang hồ sơ') }}</span>
                  </a>
                  @if (layout.canCompose()) {
                    <a routerLink="/my-posts" (click)="layout.closeAllMenus()" class="flex items-center space-x-2 px-3 py-2 hover:bg-[#2a2a2a]">
                      <i class="fa-regular fa-newspaper w-4"></i>
                      <span>{{ 'nav.my_posts' | t:undefined:(i18n.currentLang() === 'en' ? 'My posts' : 'Bài viết của tôi') }}</span>
                    </a>
                    <a routerLink="/my-notes" (click)="layout.closeAllMenus()" class="flex items-center space-x-2 px-3 py-2 hover:bg-[#2a2a2a]">
                      <i class="fa-regular fa-note-sticky w-4"></i>
                      <span>{{ 'nav.my_notes' | t:undefined:(i18n.currentLang() === 'en' ? 'My notes' : 'Ghi chú của tôi') }}</span>
                    </a>
                  }
                  @if (layout.isAdmin()) {
                    <a routerLink="/admin/post-review" (click)="layout.closeAllMenus()" class="flex items-center space-x-2 px-3 py-2 hover:bg-[#2a2a2a] text-[#ff6719] font-medium">
                      <i class="fa-solid fa-gauge-high w-4"></i>
                      <span>{{ 'header.admin_page' | t:undefined:(i18n.currentLang() === 'en' ? 'Admin panel' : 'Trang Quản trị Admin') }}</span>
                    </a>
                  }
                  <div class="border-t border-[#2a2a2a] my-1"></div>
                  <button
                    type="button"
                    (click)="onLogout()"
                    class="w-full text-left flex items-center space-x-2 px-3 py-2 hover:bg-[#2a2a2a] text-red-400"
                  >
                    <i class="fa-solid fa-arrow-right-from-bracket w-4"></i>
                    <span>{{ 'header.logout' | t:undefined:(i18n.currentLang() === 'en' ? 'Sign out' : 'Đăng xuất') }}</span>
                  </button>
                </div>
              }
            </div>
          }
        </div>
      </header>

      <!-- Mobile Sidebar Backdrop -->
      @if (layout.mobileSidebarOpen()) {
        <div
          class="fixed inset-0 bg-black/60 z-40 md:hidden"
          (click)="layout.toggleMobileSidebar(false)"
        ></div>
      }

      <!-- Body Shell -->
      <div class="flex flex-1 max-w-7xl mx-auto w-full items-start">
        <aside
          class="w-64 shrink-0 px-3.5 py-3 flex flex-col justify-between border-r border-[#2a2a2a] bg-[#181818]/50 overflow-y-auto fixed md:sticky top-0 md:top-14 bottom-0 md:bottom-auto left-0 z-50 md:z-auto h-screen md:h-[calc(100vh-3.5rem)] transition-transform duration-200 md:translate-x-0"
          [class.-translate-x-full]="!layout.mobileSidebarOpen()"
          [class.translate-x-0]="layout.mobileSidebarOpen()"
        >
          <div class="space-y-2.5">
            <nav class="space-y-0.5 text-sm">
              <a
                routerLink="/"
                [routerLinkActiveOptions]="{ exact: true }"
                routerLinkActive="bg-[#2a2a2a] text-white"
                (click)="layout.toggleMobileSidebar(false)"
                class="flex items-center space-x-3 px-3 py-2 rounded-lg transition font-medium text-gray-400 hover:bg-[#2a2a2a] hover:text-white"
              >
                <i class="fa-solid fa-house w-5"></i>
                <span>{{ 'nav.home' | t:undefined:(i18n.currentLang() === 'en' ? 'Home' : 'Trang chủ') }}</span>
              </a>
              <a
                routerLink="/search"
                routerLinkActive="bg-[#2a2a2a] text-white"
                (click)="layout.toggleMobileSidebar(false)"
                class="flex items-center space-x-3 px-3 py-2 rounded-lg transition font-medium text-gray-400 hover:bg-[#2a2a2a] hover:text-white"
              >
                <i class="fa-solid fa-magnifying-glass w-5"></i>
                <span>{{ 'nav.explore' | t:undefined:(i18n.currentLang() === 'en' ? 'Explore & Search' : 'Khám phá & Tìm kiếm') }}</span>
              </a>
              <a
                routerLink="/publications"
                routerLinkActive="bg-[#2a2a2a] text-white"
                (click)="layout.toggleMobileSidebar(false)"
                class="flex items-center space-x-3 px-3 py-2 rounded-lg transition font-medium text-gray-400 hover:bg-[#2a2a2a] hover:text-white"
              >
                <i class="fa-solid fa-layer-group w-5"></i>
                <span>{{ 'nav.publications' | t:undefined:(i18n.currentLang() === 'en' ? 'Publications' : 'Kênh xuất bản') }}</span>
              </a>
              <a
                routerLink="/tag"
                [queryParams]="{ slug: 'trending' }"
                routerLinkActive="bg-[#2a2a2a] text-white"
                (click)="layout.toggleMobileSidebar(false)"
                class="flex items-center space-x-3 px-3 py-2 rounded-lg transition font-medium text-gray-400 hover:bg-[#2a2a2a] hover:text-white"
              >
                <i class="fa-solid fa-hashtag w-5"></i>
                <span>{{ 'nav.trending_topics' | t:undefined:(i18n.currentLang() === 'en' ? 'Trending Topics' : 'Chủ đề nổi bật') }}</span>
              </a>

              @if (layout.isLoggedIn()) {
                <a
                  routerLink="/profile"
                  [queryParams]="{ handle: layout.currentUser()?.handle }"
                  routerLinkActive="bg-[#2a2a2a] text-white"
                  (click)="layout.toggleMobileSidebar(false)"
                  class="flex items-center space-x-3 px-3 py-2 rounded-lg transition font-medium text-gray-400 hover:bg-[#2a2a2a] hover:text-white"
                >
                  <i class="fa-regular fa-user w-5"></i>
                  <span>{{ 'nav.profile' | t:undefined:(i18n.currentLang() === 'en' ? 'Profile' : 'Hồ sơ cá nhân') }}</span>
                </a>
              } @else {
                <button
                  type="button"
                  (click)="layout.openAuthModal(); layout.toggleMobileSidebar(false)"
                  class="w-full flex items-center space-x-3 px-3 py-2 rounded-lg transition font-medium text-gray-400 hover:bg-[#2a2a2a] hover:text-white"
                >
                  <i class="fa-regular fa-user w-5"></i>
                  <span>{{ 'nav.profile' | t:undefined:(i18n.currentLang() === 'en' ? 'Profile' : 'Hồ sơ cá nhân') }}</span>
                </button>
              }

              @if (layout.canCompose()) {
                <div class="pt-2 pb-0.5 px-3 text-[10px] font-semibold text-gray-500 uppercase tracking-wider">
                  {{ 'nav.author_section' | t:undefined:(i18n.currentLang() === 'en' ? 'Author' : 'Tác giả') }}
                </div>
                <a routerLink="/my-posts" routerLinkActive="bg-[#2a2a2a] text-white" (click)="layout.toggleMobileSidebar(false)" class="flex items-center space-x-3 px-3 py-2 rounded-lg text-gray-400 hover:bg-[#2a2a2a] hover:text-white">
                  <i class="fa-regular fa-newspaper w-5"></i>
                  <span>{{ 'nav.my_posts' | t:undefined:(i18n.currentLang() === 'en' ? 'My posts' : 'Bài viết của tôi') }}</span>
                </a>
                <a routerLink="/my-notes" routerLinkActive="bg-[#2a2a2a] text-white" (click)="layout.toggleMobileSidebar(false)" class="flex items-center space-x-3 px-3 py-2 rounded-lg text-gray-400 hover:bg-[#2a2a2a] hover:text-white">
                  <i class="fa-regular fa-note-sticky w-5"></i>
                  <span>{{ 'nav.my_notes' | t:undefined:(i18n.currentLang() === 'en' ? 'My notes' : 'Ghi chú của tôi') }}</span>
                </a>
              }

              @if (layout.isAdmin()) {
                <div class="pt-2 pb-0.5 px-3 text-[10px] font-semibold text-[#ff6719] uppercase tracking-wider">
                  {{ 'nav.admin_section' | t:undefined:(i18n.currentLang() === 'en' ? 'Admin' : 'Quản trị') }}
                </div>
                <a routerLink="/admin/post-review" routerLinkActive="bg-[#2a2a2a] text-white" (click)="layout.toggleMobileSidebar(false)" class="flex items-center space-x-3 px-3 py-2 rounded-lg text-[#ff6719] hover:bg-[#2a2a2a]">
                  <i class="fa-solid fa-shield-halved w-5"></i>
                  <span>{{ 'nav.admin_panel' | t:undefined:(i18n.currentLang() === 'en' ? 'Admin Panel' : 'Bảng quản trị Admin') }}</span>
                </a>
              }
            </nav>

            @if (layout.canCompose()) {
              <div class="pt-1">
                <a
                  routerLink="/post-editor"
                  [queryParams]="{ new: 'true' }"
                  (click)="layout.toggleMobileSidebar(false)"
                  class="w-full bg-[#ff6719] hover:bg-[#e05b15] text-white font-semibold py-2 px-4 rounded-xl transition shadow-md flex items-center justify-center space-x-2 text-sm"
                >
                  <i class="fa-solid fa-pen"></i>
                  <span>{{ 'nav.create' | t:undefined:(i18n.currentLang() === 'en' ? 'New post' : 'Viết bài mới') }}</span>
                </a>
              </div>
            }
          </div>

          <div class="pt-2.5 border-t border-[#2a2a2a] text-xs text-gray-500 flex items-center justify-between">
            <span>Substack Clone © 2026.</span>
            <span class="bg-[#2a2a2a] text-gray-300 px-2 py-0.5 rounded text-[10px] uppercase">{{ layout.role() }}</span>
          </div>
        </aside>

        <div class="flex-1 min-w-0">
          <router-outlet></router-outlet>
        </div>
      </div>

      <!-- Mobile Bottom Nav -->
      <nav class="md:hidden fixed bottom-0 left-0 right-0 bg-[#181818] border-t border-[#2a2a2a] flex items-center justify-around py-2 px-1 z-40 text-xs">
        <a routerLink="/" [routerLinkActiveOptions]="{ exact: true }" routerLinkActive="text-[#ff6719]" class="flex flex-col items-center py-1 px-2 text-gray-400">
          <i class="fa-solid fa-house text-base"></i>
          <span class="text-[10px] mt-1">{{ 'nav.home' | t:undefined:(i18n.currentLang() === 'en' ? 'Home' : 'Trang chủ') }}</span>
        </a>
        <a routerLink="/publications" routerLinkActive="text-[#ff6719]" class="flex flex-col items-center py-1 px-2 text-gray-400">
          <i class="fa-solid fa-layer-group text-base"></i>
          <span class="text-[10px] mt-1">{{ 'nav.publications_short' | t:undefined:(i18n.currentLang() === 'en' ? 'Pubs' : 'Kênh') }}</span>
        </a>
        <a routerLink="/search" routerLinkActive="text-[#ff6719]" class="flex flex-col items-center py-1 px-2 text-gray-400">
          <i class="fa-solid fa-magnifying-glass text-base"></i>
          <span class="text-[10px] mt-1">{{ 'nav.explore' | t:undefined:(i18n.currentLang() === 'en' ? 'Explore' : 'Khám phá') }}</span>
        </a>
        <a routerLink="/tag" [queryParams]="{ slug: 'trending' }" routerLinkActive="text-[#ff6719]" class="flex flex-col items-center py-1 px-2 text-gray-400">
          <i class="fa-solid fa-hashtag text-base"></i>
          <span class="text-[10px] mt-1">{{ 'nav.tags' | t:undefined:(i18n.currentLang() === 'en' ? 'Topics' : 'Chủ đề') }}</span>
        </a>
      </nav>

      <!-- Quick Auth Modal -->
      @if (layout.authModalOpen()) {
        <div
          class="fixed inset-0 bg-black/75 z-[9999] flex items-center justify-center p-4 backdrop-blur-sm"
          (click)="layout.closeAuthModal()"
        >
          <div
            class="bg-[#181818] border border-[#2a2a2a] rounded-2xl w-full max-w-md p-6 relative z-10 shadow-2xl text-center"
            (click)="$event.stopPropagation()"
          >
            <button
              type="button"
              (click)="layout.closeAuthModal()"
              class="absolute top-4 right-4 text-gray-400 hover:text-white text-lg cursor-pointer"
              [attr.aria-label]="i18n.currentLang() === 'en' ? 'Close' : 'Đóng'"
            >
              <i class="fa-solid fa-xmark"></i>
            </button>

            <div class="w-10 h-10 mx-auto mb-3 rounded-xl bg-[#ff6719] text-white flex items-center justify-center shadow-md">
              <i class="fa-solid fa-book-bookmark text-lg"></i>
            </div>

            <h3 class="text-lg font-bold text-white mb-1">
              {{ 'layout.auth_title' | t:undefined:(i18n.currentLang() === 'en' ? 'Sign in to Substack' : 'Đăng nhập vào Substack') }}
            </h3>
            <p class="text-xs text-gray-400 mb-5">
              {{ 'layout.auth_subtitle' | t:undefined:(i18n.currentLang() === 'en' ? "Don't have an account?" : 'Chưa có tài khoản?') }}
              <a routerLink="/register" (click)="layout.closeAuthModal()" class="text-[#ff6719] hover:underline font-medium">
                {{ 'layout.auth_register_now' | t:undefined:(i18n.currentLang() === 'en' ? 'Sign up now' : 'Đăng ký ngay') }}
              </a>
            </p>
            <form (ngSubmit)="submitQuickLogin()" novalidate class="space-y-4 text-left">
              <div>
                <label class="block text-xs text-gray-400 mb-1">Email</label>
                <input
                  type="email"
                  [(ngModel)]="quickEmail"
                  name="email"
                  autocomplete="email"
                  placeholder="name@example.com"
                  class="w-full bg-[#121212] border border-[#2a2a2a] rounded-lg px-4 py-2.5 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-[#ff6719]"
                />
              </div>
              <div>
                <label class="block text-xs text-gray-400 mb-1">
                  {{ i18n.currentLang() === 'en' ? 'Password' : 'Mật khẩu' }}
                </label>
                <input
                  type="password"
                  [(ngModel)]="quickPassword"
                  name="password"
                  autocomplete="current-password"
                  placeholder="••••••••"
                  class="w-full bg-[#121212] border border-[#2a2a2a] rounded-lg px-4 py-2.5 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-[#ff6719]"
                />
              </div>
              <button
                type="submit"
                [disabled]="loggingIn()"
                class="w-full bg-[#ff6719] hover:bg-[#e05b15] disabled:opacity-60 text-white font-semibold py-2.5 rounded-lg transition text-sm shadow cursor-pointer"
              >
                {{
                  loggingIn()
                    ? (i18n.currentLang() === 'en' ? 'Signing in...' : 'Đang đăng nhập...')
                    : ('layout.auth_continue' | t:undefined:(i18n.currentLang() === 'en' ? 'Continue to sign in' : 'Tiếp tục đăng nhập'))
                }}
              </button>
            </form>
          </div>
        </div>
      }
    </div>
  `,
})
export class MainLayoutComponent implements OnInit {
  readonly layout = inject(LayoutStateService);
  readonly notifications = inject(NotificationsService);
  readonly i18n = inject(I18nService);

  private readonly http = inject(HttpClient);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly apiOrigin = inject(API_ORIGIN);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly cdr = inject(ChangeDetectorRef);

  headerSearchQuery = '';
  quickEmail = '';
  quickPassword = '';
  readonly loggingIn = signal(false);

  ngOnInit(): void {
    if (!isPlatformBrowser(this.platformId)) return;
    try {
      this.layout.cleanupLegacyKeys();
      void this.layout
        .syncSession()
        .then(() => {
          if (this.layout.isLoggedIn()) {
            return this.notifications.fetchNotifications();
          }
          return undefined;
        })
        .catch(() => undefined);
    } catch {
      // Không để lỗi đồng bộ phiên chặn hiển thị shell
    }
  }

  @HostListener('document:click')
  onDocumentClick(): void {
    this.layout.closeAllMenus();
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.layout.closeAllMenus();
    this.layout.closeAuthModal();
    this.layout.toggleMobileSidebar(false);
  }

  onHeaderSearch(): void {
    const q = this.headerSearchQuery.trim();
    void this.router.navigate(['/search'], { queryParams: q ? { q } : {} });
  }

  async onSelectLanguage(code: string): Promise<void> {
    const prev = this.i18n.currentLang();
    const changed = await this.i18n.setLang(code);
    this.layout.closeAllMenus();
    if (!changed) return;

    this.cdr.detectChanges();
    if (isPlatformBrowser(this.platformId)) {
      window.dispatchEvent(new CustomEvent('languageChanged', { detail: { lang: code } }));
      window.dispatchEvent(new CustomEvent('i18n:changed', { detail: { lang: code } }));
    }

    await this.layout.persistUserPreferredLanguage(code);

    if (code !== prev && isPlatformBrowser(this.platformId)) {
      try {
        window.history.scrollRestoration = 'manual';
      } catch {
        // ignore
      }
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
      window.location.reload();
    }
  }

  async submitQuickLogin(): Promise<void> {
    const email = this.quickEmail.trim().toLowerCase();
    const password = this.quickPassword.trim();
    if (!email || !password) {
      this.toast.show(
        this.i18n.currentLang() === 'en'
          ? 'Please enter both Email and Password.'
          : 'Vui lòng nhập đầy đủ Email và Mật khẩu.',
        'warning',
      );
      return;
    }

    this.loggingIn.set(true);
    const candidates = Array.from(
      new Set(
        [String(this.apiOrigin || '').replace(/\/+$/, ''), ...getApiOriginCandidates()].filter(Boolean),
      ),
    );

    try {
      let res: any = null;
      let lastErrorOrigin = candidates[0] || this.apiOrigin;
      let saw404 = false;

      for (const origin of candidates) {
        lastErrorOrigin = origin;
        try {
          res = await firstValueFrom(
            this.http.post<any>(
              `${origin}/api/auth/login`,
              { email, password },
              { withCredentials: true },
            ),
          );
          break;
        } catch (err: any) {
          if (err?.status === 404) {
            saw404 = true;
            continue;
          }
          throw err;
        }
      }

      if (!res) {
        this.toast.show(
          saw404
            ? `Không tìm thấy endpoint đăng nhập (${lastErrorOrigin}/api/auth/login).`
            : `Không kết nối được tới máy chủ (${lastErrorOrigin}).`,
          'error',
        );
        return;
      }

      if (!res?.success || !res?.token) {
        this.toast.show(
          res?.message ||
            (this.i18n.currentLang() === 'en'
              ? 'Invalid email or password.'
              : 'Email hoặc mật khẩu không chính xác.'),
          'error',
        );
        this.quickPassword = '';
        return;
      }

      this.layout.saveSession(res.user, res.token, res.refreshToken);
      this.layout.closeAuthModal();
      this.toast.show(
        this.i18n.currentLang() === 'en' ? 'Signed in successfully!' : 'Đăng nhập thành công!',
        'success',
      );

      const redirect = this.route.snapshot.queryParamMap.get('redirect');
      const target = this.layout.resolvePostLoginRedirect(res.user, redirect);
      await this.router.navigateByUrl(target);
    } catch {
      this.toast.show(`Không kết nối được tới máy chủ (${this.apiOrigin}).`, 'error');
    } finally {
      this.loggingIn.set(false);
    }
  }

  async onLogout(): Promise<void> {
    await this.layout.logout();
    void this.router.navigate(['/']);
  }
}
