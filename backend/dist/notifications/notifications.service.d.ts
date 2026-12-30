import { DataSource } from 'typeorm';
export interface CreateReportNotificationInput {
    userId?: number | null;
    actorId?: number | null;
    type?: 'report_handled' | 'moderation_action';
    message?: string;
    targetUrl?: string | null;
}
export interface NotificationItem {
    id: string;
    type: 'follow' | 'reaction' | 'comment' | 'comment_reply' | 'blogger_approved' | 'blogger_rejected' | 'post_approved' | 'post_rejected' | 'report_handled' | 'moderation_action' | 'system';
    actor_name: string;
    actor_handle: string;
    actor_avatar: string;
    actor_avatar_url?: string;
    message: string;
    target_url: string;
    created_at: string;
    is_read?: boolean;
}
export declare class NotificationsService {
    private readonly dataSource;
    private tableReadyPromise;
    private tableColumnsCache;
    constructor(dataSource: DataSource);
    private parseUserId;
    private isEnglish;
    private toIsoDate;
    private toTimestampKey;
    private ensureReadTable;
    private getTableColumns;
    private safeQuery;
    private toAngularUrl;
    private buildItem;
    createReportNotification(_input: CreateReportNotificationInput): Promise<{
        success: boolean;
        persisted: boolean;
    }>;
    private collectUserItems;
    markRead(userIdRaw?: string | number | null, notificationIdRaw?: string): Promise<{
        success: boolean;
        id?: undefined;
    } | {
        success: boolean;
        id: string;
    }>;
    markAllRead(userIdRaw?: string | number | null): Promise<{
        success: boolean;
        unread_count: number;
    } | {
        success: boolean;
        unread_count?: undefined;
    }>;
    getNotifications(userIdRaw?: string | number | null, langRaw?: string): Promise<{
        success: boolean;
        unread_count: number;
        data: NotificationItem[];
    }>;
}
