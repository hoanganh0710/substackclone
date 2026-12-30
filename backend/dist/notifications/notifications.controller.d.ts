import { NotificationsService } from './notifications.service';
export declare class NotificationsController {
    private readonly notificationsService;
    constructor(notificationsService: NotificationsService);
    private resolveUserId;
    list(req: any, headerUserId?: string, lang?: string): Promise<{
        success: boolean;
        unread_count: number;
        data: import("./notifications.service").NotificationItem[];
    }>;
    markAllRead(req: any, headerUserId?: string): Promise<{
        success: boolean;
        unread_count: number;
    } | {
        success: boolean;
        unread_count?: undefined;
    }>;
    markRead(id: string, req: any, headerUserId?: string): Promise<{
        success: boolean;
        id?: undefined;
    } | {
        success: boolean;
        id: string;
    }>;
}
