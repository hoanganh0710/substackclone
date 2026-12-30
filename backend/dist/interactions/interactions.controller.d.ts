import { type AuthenticatedActor } from '../auth/jwt-auth.guard';
import { InteractionsService } from './interactions.service';
export declare class InteractionsController {
    private readonly interactionsService;
    constructor(interactionsService: InteractionsService);
    getReactions(postId: string, user: AuthenticatedActor | null): Promise<{
        success: boolean;
        data: {
            post_id: number;
            total: number;
            counts: Record<string, number>;
            my_reaction: string | null;
        };
    }>;
    toggleReaction(postId: string, user: AuthenticatedActor, body: {
        type?: string;
    }): Promise<{
        success: boolean;
        action: "added" | "removed" | "updated";
        data: {
            post_id: number;
            total: number;
            counts: Record<string, number>;
            my_reaction: string | null;
        };
    }>;
    getComments(postId: string): Promise<{
        success: boolean;
        data: any;
    }>;
    createComment(postId: string, user: AuthenticatedActor, body: {
        content?: string;
        parent_id?: number | null;
    }): Promise<{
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
