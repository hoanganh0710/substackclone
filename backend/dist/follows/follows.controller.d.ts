import { FollowsService } from './follows.service';
import { type AuthenticatedActor } from '../auth/jwt-auth.guard';
export declare class FollowsController {
    private readonly followsService;
    constructor(followsService: FollowsService);
    toggle(targetUserId: string, user: AuthenticatedActor): Promise<{
        success: boolean;
        following: boolean;
        message: string;
        data: {
            user_id: string;
            followers_count: number;
            following_count: number;
            is_following: boolean;
        };
    }>;
    batchStats(ids?: string, user?: AuthenticatedActor | null): Promise<{
        success: boolean;
        data: {
            user_id: string;
            followers_count: number;
            following_count: number;
            is_following: boolean;
        }[];
    }>;
    stats(userId: string, user?: AuthenticatedActor | null): Promise<{
        user_id: string;
        followers_count: number;
        following_count: number;
        is_following: boolean;
    }>;
    followers(userId: string, user?: AuthenticatedActor | null): Promise<{
        success: boolean;
        data: {
            id: string;
            display_name: any;
            handle: any;
            avatar_url: any;
            bio: any;
            followed_at: any;
            is_following: boolean;
        }[];
    }>;
    following(userId: string, user?: AuthenticatedActor | null): Promise<{
        success: boolean;
        data: {
            id: string;
            display_name: any;
            handle: any;
            avatar_url: any;
            bio: any;
            followed_at: any;
            is_following: boolean;
        }[];
    }>;
}
