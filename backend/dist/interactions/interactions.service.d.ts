import { DataSource } from 'typeorm';
export declare class InteractionsService {
    private readonly dataSource;
    constructor(dataSource: DataSource);
    private parsePositiveInt;
    private ensurePostExists;
    getPostReactions(postIdRaw: string, currentUserId?: number | null): Promise<{
        success: boolean;
        data: {
            post_id: number;
            total: number;
            counts: Record<string, number>;
            my_reaction: string | null;
        };
    }>;
    togglePostReaction(postIdRaw: string, userIdRaw: number | null, rawType?: string): Promise<{
        success: boolean;
        action: "updated" | "added" | "removed";
        data: {
            post_id: number;
            total: number;
            counts: Record<string, number>;
            my_reaction: string | null;
        };
    }>;
    getPostComments(postIdRaw: string): Promise<{
        success: boolean;
        data: any;
    }>;
    createPostComment(postIdRaw: string, userIdRaw: number | null, contentRaw?: string, parentIdRaw?: number | string | null): Promise<{
        success: boolean;
        data: {
            id: any;
            post_id: any;
            user_id: any;
            parent_id: any;
            content: any;
            created_at: any;
            author: {
                id: any;
                display_name: any;
                handle: any;
                avatar_url: any;
            };
        } | null;
    }>;
}
