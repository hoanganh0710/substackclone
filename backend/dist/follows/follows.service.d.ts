import { DataSource } from 'typeorm';
export declare class FollowsService {
    private readonly dataSource;
    constructor(dataSource: DataSource);
    private parseUserId;
    toggleFollow(followerIdRaw: string | undefined, targetUserIdRaw: string): Promise<{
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
    getBatchStats(idsRaw?: string | null, currentUserIdRaw?: string | number | null): Promise<{
        success: boolean;
        data: {
            user_id: string;
            followers_count: number;
            following_count: number;
            is_following: boolean;
        }[];
    }>;
    getStats(targetUserIdRaw: string | number, currentUserIdRaw?: string | number | null): Promise<{
        user_id: string;
        followers_count: number;
        following_count: number;
        is_following: boolean;
    }>;
    getFollowers(targetUserIdRaw: string, currentUserIdRaw?: string): Promise<{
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
    getFollowing(targetUserIdRaw: string, currentUserIdRaw?: string): Promise<{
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
    private getFollowingSet;
}
