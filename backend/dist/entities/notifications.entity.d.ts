export declare class Notification {
    id: number;
    user_id: number;
    actor_id: number | null;
    type: string;
    message: string;
    target_url: string | null;
    is_read: boolean;
    created_at: Date;
}
