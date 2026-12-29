import { DataSource, Repository } from 'typeorm';
import { User } from '../entities/user.entity';
interface UpdateProfileDto {
    display_name?: string;
    handle?: string;
    bio?: string | null;
    avatar_url?: string | null;
    preferred_language?: string;
}
export declare class UsersService {
    private readonly userRepo;
    private readonly dataSource;
    constructor(userRepo: Repository<User>, dataSource: DataSource);
    private sanitizeHandle;
    private formatUser;
    private findEntity;
    getSuggestedAuthors(currentUserId: number | null, interestCategoryIds?: number[], limit?: number): Promise<any>;
    findByIdentifier(identifier: string): Promise<{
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
    updateProfile(identifier: string, dto: UpdateProfileDto): Promise<{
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
