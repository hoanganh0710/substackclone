import { NotificationsService } from './notifications.service';
export declare class NotificationsController {
    private readonly notificationsService;
    constructor(notificationsService: NotificationsService);
    list(req: any, headerUserId?: string, lang?: string): Promise<{
        success: boolean;
        unread_count: number;
        data: import("./notifications.service").NotificationItem[];
    }>;
    markAllRead(req: any, headerUserId?: string): Promise<{
        success: boolean;
        unread_count: number;
    }>;
}
