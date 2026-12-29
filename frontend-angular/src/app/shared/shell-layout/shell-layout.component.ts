import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, OnChanges, Output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink, RouterLinkActive } from '@angular/router';

export type ShellLang = 'vi' | 'en';

export interface ShellUser {
  id: number | string;
  display_name?: string;
  handle?: string;
  avatar_url?: string | null;
  role?: string;
}

export interface ShellNotification {
  id: number | string;
  type?: 'follow' | 'like' | 'reaction' | 'comment' | 'moderation' | 'report_handled' | string;
  actor_name?: string;
  actor_handle?: string;
  actor_avatar_url?: string | null;
  post_title?: string;
  report_id?: number | string;
  note?: string;
  message?: string;
  created_at?: string;
  read?: boolean;
  is_read?: boolean;
}

export interface TrendingItem {
  id: number | string;
  slug: string;
  title: string;
  views_count?: number;
}

export interface SuggestedAuthor {
  id: number | string;
  display_name: string;
  handle: string;
  avatar_url?: string | null;
  is_following?: boolean;
}

@Component({
  selector: 'app-shell-layout',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, RouterLinkActive],
  templateUrl: './shell-layout.component.html',
})
export class ShellLayoutComponent implements OnChanges {
  @Input() lang: ShellLang = 'vi';
  @Input() currentUser: ShellUser | null = null;
  @Input() searchQuery = '';
  @Input() trendingPosts: TrendingItem[] = [];
  @Input() suggestedAuthors: SuggestedAuthor[] = [];
  @Input() notifications: ShellNotification[] = [];
  @Input() showRightRail = true;

  @Output() langChange = new EventEmitter<ShellLang>();
  @Output() searchChange = new EventEmitter<string>();
  @Output() openAuth = new EventEmitter<void>();
  @Output() logout = new EventEmitter<void>();
  @Output() createPost = new EventEmitter<void>();
  @Output() toggleFollowAuthor = new EventEmitter<SuggestedAuthor>();
  @Output() markAllNotificationsRead = new EventEmitter<void>();
  @Output() notificationTabChange = new EventEmitter<'all' | 'unread'>();

  readonly notificationsOpen = signal(false);
  readonly notifFilter = signal<'all' | 'unread'>('all');
  readonly railSearch = signal('');

  ngOnChanges(): void {
    this.railSearch.set(this.searchQuery || '');
  }

  get filteredSuggestedAuthors(): SuggestedAuthor[] {
    const meId = this.currentUser?.id != null ? String(this.currentUser.id) : '';
    const meHandle = String(this.currentUser?.handle || '').toLowerCase();
    const seen = new Set<string>();

    return (this.suggestedAuthors || []).filter((author) => {
      const idStr = String(author.id);
      const handleStr = String(author.handle || '').toLowerCase();
      if (meId && idStr === meId) return false;
      if (meHandle && handleStr === meHandle) return false;
      if (seen.has(idStr || handleStr)) return false;
      seen.add(idStr || handleStr);
      return true;
    });
  }

  isUnread(n: ShellNotification): boolean {
    if (n.is_read === true || n.read === true) return false;
    return true;
  }

  get unreadCount(): number {
    return (this.notifications || []).filter((n) => this.isUnread(n)).length;
  }

  get visibleNotifications(): ShellNotification[] {
    const list = this.notifications || [];
    return this.notifFilter() === 'unread' ? list.filter((n) => this.isUnread(n)) : list;
  }

  toggleLang(): void {
    this.langChange.emit(this.lang === 'vi' ? 'en' : 'vi');
  }

  toggleNotifications(): void {
    this.notificationsOpen.update((v) => !v);
  }

  setNotifFilter(tab: 'all' | 'unread'): void {
    this.notifFilter.set(tab);
    this.notificationTabChange.emit(tab);
  }

  onSearchInput(value: string): void {
    this.searchQuery = value;
    this.railSearch.set(value);
    this.searchChange.emit(value);
  }

  formatNotificationText(n: ShellNotification): string {
    const actor = n.actor_name || n.actor_handle || (this.lang === 'en' ? 'System' : 'Hệ thống');
    const title = n.post_title ? `"${n.post_title}"` : '';

    if (this.lang === 'en') {
      switch (n.type) {
        case 'follow':
          return `${actor} followed you`;
        case 'like':
        case 'reaction':
          return `${actor} liked ${title || 'your post'}`;
        case 'comment':
          return `${actor} commented on ${title || 'your post'}`;
        case 'moderation':
        case 'report_handled':
          return `${actor} resolved report #${n.report_id ?? ''}${n.note ? ` — ${n.note}` : ''}`.trim();
        default:
          return n.message || `${actor} interacted with your activity`;
      }
    }

    switch (n.type) {
      case 'follow':
        return `${actor} đã theo dõi bạn`;
      case 'like':
      case 'reaction':
        return `${actor} đã thích bài viết ${title}`.trim();
      case 'comment':
        return `${actor} đã bình luận bài viết ${title}`.trim();
      case 'moderation':
      case 'report_handled':
        return `${actor} đã xử lý báo cáo #${n.report_id ?? ''}${n.note ? ` — ${n.note}` : ''}`.trim();
      default:
        return n.message || `${actor} có hoạt động mới`;
    }
  }

  avatarFallback(name?: string): string {
    return `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(name || 'U')}`;
  }
}
