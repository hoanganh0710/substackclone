import { UsersService } from './users.service';
interface UpdateProfileDto {
    display_name?: string;
    handle?: string;
    bio?: string | null;
    avatar_url?: string | null;
    preferred_language?: string;
}
export declare class UsersController {
    private readonly usersService;
    constructor(usersService: UsersService);
    getSuggestedAuthors(userIdHeader?: string, interests?: string, limit?: string): Promise<{
        success: boolean;
        data: any;
    }>;
    getProfile(identifier: string): Promise<{
        success: boolean;
        user: {
            id: string;
            role_id: string;
            handle: string;
            email: string;
            display_name: string;
            bio: string | null;
            avatar_url: string | null;
            preferred_language: string;
        };
    }>;
    updateProfile(identifier: string, body: UpdateProfileDto): Promise<{
        success: boolean;
        message: string;
        user: {
            id: string;
            role_id: string;
            handle: string;
            email: string;
            display_name: string;
            bio: string | null;
            avatar_url: string | null;
            preferred_language: string;
        };
    }>;
}
export {};
