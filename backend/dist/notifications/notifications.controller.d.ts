import { NotificationsService } from './notifications.service';
export declare class NotificationsController {
    private readonly notificationsService;
    constructor(notificationsService: NotificationsService);
    list(req: any, headerUserId?: string, _lang?: string): Promise<{
        success: boolean;
        unread_count: number;
        data: {
            id: string;
            type: "follow" | "reaction" | "comment" | "report_handled" | "moderation_action";
            actor_name: string;
            actor_handle: string;
            actor_avatar: string;
            message: string;
            target_url: string;
            created_at: string;
        }[];
    }>;
    markAllRead(req: any, headerUserId?: string): Promise<{
        success: boolean;
        unread_count: number;
    }>;
}
