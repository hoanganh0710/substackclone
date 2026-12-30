import { Component, ElementRef, HostListener, OnInit, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { NotificationItem } from '../../core/models/auth.model';
import { AuthService } from '../../core/services/auth.service';
import { I18nService } from '../../core/services/i18n.service';
import { NotificationsService } from '../../core/services/notifications.service';
import { AvatarComponent } from './avatar.component';

interface NotificationSection {
  key: string;
  title: string;
  items: NotificationItem[];
  showReadAll: boolean;
}

@Component({
  selector: 'app-notifications-dropdown',
  imports: [AvatarComponent],
  template: `
    <div class="relative">
      <button
        type="button"
        (click)="toggleDropdown()"
        class="relative text-gray-400 hover:text-white p-2 rounded-full hover:bg-cardBg transition"
        [title]="i18n.t('header.notifications', undefined, isEn() ? 'Notifications' : 'Thông báo')"
      >
        <i class="fa-regular fa-bell text-base"></i>
        @if (notif.unreadCount() > 0) {
          <span class="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-substackOrange text-white text-[10px] font-bold flex items-center justify-center leading-none tabular-nums">
            {{ notif.unreadCount() > 99 ? '99+' : notif.unreadCount() }}
          </span>
        }
      </button>

      @if (isOpen()) {
        <div class="fixed right-4 top-14 w-[360px] max-w-[92vw] max-h-[82vh] bg-[#242526] border border-[#3a3b3c] rounded-2xl shadow-2xl overflow-hidden z-50 flex flex-col text-xs">
          <!-- Header popover -->
          <div class="px-4 pt-3 pb-2 border-b border-[#3a3b3c]">
            <div class="flex items-center justify-between">
              <h3 class="text-lg font-bold text-white">
                {{ i18n.t('notif.title', undefined, isEn() ? 'Notifications' : 'Thông báo') }}
              </h3>

              <div class="relative">
                <button
                  type="button"
                  (click)="optionsOpen.set(!optionsOpen())"
                  class="w-8 h-8 rounded-full hover:bg-[#3a3b3c] text-gray-300 flex items-center justify-center transition"
                  [title]="i18n.t('common.options', undefined, isEn() ? 'Options' : 'Tùy chọn')"
                >
                  <i class="fa-solid fa-ellipsis"></i>
                </button>

                @if (optionsOpen()) {
                  <div class="absolute right-0 mt-1 w-56 bg-[#242526] border border-[#3a3b3c] rounded-xl shadow-xl py-1.5 z-50 text-xs">
                    <button
                      type="button"
                      (click)="markAllRead()"
                      class="w-full px-3.5 py-2 text-left text-gray-200 hover:bg-[#3a3b3c] flex items-center gap-2.5"
                    >
                      <i class="fa-solid fa-check-double text-sky-400"></i>
                      <span>{{ i18n.t('notif.mark_all_read', undefined, isEn() ? 'Mark all as read' : 'Đánh dấu tất cả là đã đọc') }}</span>
                    </button>
                  </div>
                }
              </div>
            </div>

            <div class="flex items-center gap-2 mt-2.5">
              <button
                type="button"
                (click)="currentTab.set('all')"
                class="px-3.5 py-1.5 rounded-full text-xs font-semibold transition"
                [class]="currentTab() === 'all' ? 'bg-sky-500/20 text-sky-400' : 'text-gray-300 hover:bg-[#3a3b3c]'"
              >
                {{ i18n.t('notif.tab_all', undefined, isEn() ? 'All' : 'Tất cả') }}
              </button>
              <button
                type="button"
                (click)="currentTab.set('unread')"
                class="px-3.5 py-1.5 rounded-full text-xs font-semibold transition"
                [class]="currentTab() === 'unread' ? 'bg-sky-500/20 text-sky-400' : 'text-gray-300 hover:bg-[#3a3b3c]'"
              >
                {{ i18n.t('notif.tab_unread', undefined, isEn() ? 'Unread' : 'Chưa đọc') }}
              </button>
            </div>
          </div>

          <!-- Nội dung danh sách -->
          <div class="flex-1 overflow-y-auto px-2 pb-3 space-y-1">
            @if (notif.loading()) {
              <div class="py-10 text-center text-gray-400">
                <i class="fa-solid fa-circle-notch fa-spin mr-1.5"></i>
                {{ i18n.t('notif.loading', undefined, isEn() ? 'Loading notifications...' : 'Đang tải thông báo...') }}
              </div>
            } @else if (notif.error()) {
              <div class="py-10 text-center text-rose-400">
                {{ i18n.t('notif.load_error', undefined, notif.error()) }}
              </div>
            } @else if (sections().length === 0) {
              <div class="py-10 text-center text-gray-400">
                {{
                  currentTab() === 'unread'
                    ? i18n.t('notif.empty_unread', undefined, isEn() ? 'You have no unread notifications.' : 'Bạn không có thông báo chưa đọc nào.')
                    : i18n.t('notif.empty_all', undefined, isEn() ? 'No notifications yet.' : 'Chưa có thông báo mới.')
                }}
              </div>
            } @else {
              @for (section of sections(); track section.key) {
                <div class="pt-2">
                  <div class="flex items-center justify-between px-2.5 pb-1">
                    <span class="text-[13px] font-bold text-white">{{ section.title }}</span>
                    @if (section.showReadAll) {
                      <button
                        type="button"
                        (click)="markAllRead()"
                        class="text-xs text-sky-400 hover:underline"
                      >
                        {{ i18n.t('notif.read_all', undefined, isEn() ? 'Mark all read' : 'Đọc tất cả') }}
                      </button>
                    }
                  </div>

                  <div class="space-y-0.5">
                    @for (item of section.items; track item.id) {
                      @let unread = notif.isUnread(item);
                      @let badge = getTypeBadge(item.type);
                      @let actorName = item.actor_name || i18n.t('notif.system', undefined, isEn() ? 'System' : 'Hệ thống');

                      <button
                        type="button"
                        (click)="openNotification(item)"
                        class="w-full text-left flex items-start gap-3 px-2.5 py-2 rounded-xl hover:bg-[#3a3b3c] transition"
                        [class.bg-[#2e3033]/60]="unread"
                      >
                        <div class="relative flex-shrink-0">
                          <app-avatar
                            [src]="getActorAvatar(item)"
                            [name]="actorName"
                            [handle]="item.actor_handle"
                            sizeClass="w-12 h-12"
                            textClass="text-sm"
                          />
                          <span
                            class="w-6 h-6 rounded-full border-2 border-[#242526] flex items-center justify-center absolute -bottom-0.5 -right-0.5 text-white text-[10px]"
                            [class]="badge.bg"
                          >
                            <i [class]="badge.icon"></i>
                          </span>
                        </div>

                        <div class="flex-1 min-w-0 pr-1">
                          <p
                            class="text-[13px] leading-snug line-clamp-3"
                            [class]="unread ? 'text-gray-100' : 'text-gray-300'"
                          >
                            <strong class="font-semibold text-white">{{ actorName }}</strong>
                            @if (item.actor_handle) {
                              <span class="text-gray-400"> &#64;{{ item.actor_handle }}</span>
                            }
                            <span> {{ item.message }}</span>
                          </p>
                          <span
                            class="text-[11px] font-medium mt-0.5 block"
                            [class]="unread ? 'text-sky-400' : 'text-gray-400'"
                          >
                            {{ formatRelativeTime(item.created_at) }}
                          </span>
                        </div>

                        @if (unread) {
                          <span class="w-2.5 h-2.5 rounded-full bg-sky-500 flex-shrink-0 mt-5"></span>
                        }
                      </button>
                    }
                  </div>
                </div>
              }
            }
          </div>
        </div>
      }
    </div>
  `,
})
export class NotificationsDropdownComponent implements OnInit {
  readonly notif = inject(NotificationsService);
  readonly i18n = inject(I18nService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly elRef = inject(ElementRef<HTMLElement>);

  isEn = computed(() => this.i18n.currentLang().trim().toLowerCase().slice(0, 2) === 'en');

  isOpen = signal(false);
  optionsOpen = signal(false);
  currentTab = signal<'all' | 'unread'>('all');

  sections = computed<NotificationSection[]>(() => {
    const all = this.notif.items();
    const filtered = this.currentTab() === 'unread'
      ? all.filter((it: NotificationItem) => this.notif.isUnread(it))
      : all;

    if (filtered.length === 0) return [];

    const now = Date.now();
    const groupNew: NotificationItem[] = [];
    const groupToday: NotificationItem[] = [];
    const groupEarlier: NotificationItem[] = [];

    for (const item of filtered) {
      const ts = new Date(item.created_at || 0).getTime();
      const diffHours = Number.isNaN(ts) ? 999 : (now - ts) / 3600000;
      if (diffHours <= 6) groupNew.push(item);
      else if (diffHours <= 24) groupToday.push(item);
      else groupEarlier.push(item);
    }

    const result: NotificationSection[] = [];
    if (groupNew.length > 0) {
      result.push({
        key: 'new',
        title: this.i18n.t('notif.group_new', undefined, this.isEn() ? 'New' : 'Mới'),
        items: groupNew,
        showReadAll: true,
      });
    }
    if (groupToday.length > 0) {
      result.push({
        key: 'today',
        title: this.i18n.t('notif.group_today', undefined, this.isEn() ? 'Today' : 'Hôm nay'),
        items: groupToday,
        showReadAll: groupNew.length === 0,
      });
    }
    if (groupEarlier.length > 0) {
      result.push({
        key: 'earlier',
        title: this.i18n.t('notif.group_earlier', undefined, this.isEn() ? 'Earlier' : 'Trước đó'),
        items: groupEarlier,
        showReadAll: groupNew.length === 0 && groupToday.length === 0,
      });
    }
    return result;
  });

  ngOnInit(): void {
    if (this.auth.isLoggedIn()) {
      this.notif.fetch(this.i18n.currentLang());
    }
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (this.isOpen() && !this.elRef.nativeElement.contains(event.target as Node)) {
      this.isOpen.set(false);
      this.optionsOpen.set(false);
    }
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.isOpen.set(false);
    this.optionsOpen.set(false);
  }

  async toggleDropdown(): Promise<void> {
    const willOpen = !this.isOpen();
    this.isOpen.set(willOpen);
    this.optionsOpen.set(false);
    if (willOpen) {
      await this.notif.fetch(this.i18n.currentLang());
    }
  }

  async markAllRead(): Promise<void> {
    this.optionsOpen.set(false);
    await this.notif.markAllRead();
  }

  openNotification(item: NotificationItem): void {
    this.notif.markOneRead(item.id);
    if (item.type === 'blogger_approved') {
      void this.auth.syncSession();
    }
    this.isOpen.set(false);
    this.optionsOpen.set(false);

    const raw = String(item.target_url || '').trim();
    if (!raw) {
      this.router.navigate(['/']);
      return;
    }

    if (/^https?:\/\//i.test(raw)) {
      window.open(raw, '_blank', 'noopener,noreferrer');
      return;
    }

    try {
      const normalized = raw.replace(/^(\.\.\/|\.\/)+/, '');
      const parsed = new URL(normalized, 'http://local');
      const path = parsed.pathname.replace(/^\/+/, '').replace(/\.html$/i, '');
      const queryParams: Record<string, string> = {};
      parsed.searchParams.forEach((v: string, k: string) => {
        queryParams[k] = v;
      });
      const fragment = parsed.hash ? parsed.hash.slice(1) : undefined;

      if (path === '' || path === 'index') {
        this.router.navigate(['/'], { queryParams, fragment });
      } else if (path === 'post-detail') {
        const key = queryParams['slug'] || queryParams['id'];
        if (key) {
          this.router.navigate(['/post', key], { fragment });
        } else {
          this.router.navigate(['/']);
        }
      } else {
        this.router.navigate([`/${path}`], { queryParams, fragment });
      }
    } catch {
      this.router.navigate(['/']);
    }
  }

  getActorAvatar(item: NotificationItem): string {
    const raw = item as NotificationItem & { actor_avatar?: string };
    return raw.actor_avatar_url || raw.avatar_url || raw.actor_avatar || '';
  }

  getTypeBadge(type: string): { icon: string; bg: string } {
    switch (type) {
      case 'follow':
        return { icon: 'fa-solid fa-user-plus', bg: 'bg-sky-500' };
      case 'reaction':
        return { icon: 'fa-solid fa-heart', bg: 'bg-rose-500' };
      case 'comment':
        return { icon: 'fa-solid fa-comment', bg: 'bg-emerald-500' };
      case 'comment_reply':
        return { icon: 'fa-solid fa-reply', bg: 'bg-teal-500' };
      case 'blogger_approved':
        return { icon: 'fa-solid fa-pen-nib', bg: 'bg-substackOrange' };
      case 'blogger_rejected':
        return { icon: 'fa-solid fa-user-xmark', bg: 'bg-rose-500' };
      case 'post_approved':
        return { icon: 'fa-solid fa-circle-check', bg: 'bg-emerald-600' };
      case 'post_rejected':
        return { icon: 'fa-solid fa-file-circle-xmark', bg: 'bg-rose-500' };
      case 'report_handled':
        return { icon: 'fa-solid fa-shield-halved', bg: 'bg-indigo-500' };
      case 'moderation_action':
        return { icon: 'fa-solid fa-triangle-exclamation', bg: 'bg-amber-500' };
      default:
        return { icon: 'fa-solid fa-bell', bg: 'bg-substackOrange' };
    }
  }

  formatRelativeTime(dateStr: string): string {
    if (!dateStr) return '';
    const ts = new Date(dateStr).getTime();
    if (Number.isNaN(ts)) return dateStr;

    const diffMs = Math.max(0, Date.now() - ts);
    const mins = Math.floor(diffMs / 60000);
    if (mins < 1) return this.i18n.t('notif.just_now', undefined, this.isEn() ? 'Just now' : 'Vừa xong');
    if (mins < 60) return this.i18n.t('notif.minutes_ago', { n: mins }, this.isEn() ? `${mins}m` : `${mins} phút`);
    const hours = Math.floor(mins / 60);
    if (hours < 24) return this.i18n.t('notif.hours_ago', { n: hours }, this.isEn() ? `${hours}h` : `${hours} giờ`);
    const days = Math.floor(hours / 24);
    if (days < 7) return this.i18n.t('notif.days_ago', { n: days }, this.isEn() ? `${days}d` : `${days} ngày`);

    const d = new Date(ts);
    return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
  }
}