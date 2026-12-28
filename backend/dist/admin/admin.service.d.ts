import { Repository } from 'typeorm';
import { User } from '../entities/user.entity';
import { Post, PostStatus } from '../entities/post.entity';
import { Language } from '../entities/language.entity';
export declare class AdminService {
    private readonly userRepo;
    private readonly postRepo;
    private readonly langRepo;
    constructor(userRepo: Repository<User>, postRepo: Repository<Post>, langRepo: Repository<Language>);
    listUsers(): Promise<{
        success: boolean;
        users: User[];
    }>;
    toggleBan(userId: string, action: 'ban' | 'unban', reason?: string): Promise<{
        success: boolean;
        message: string;
    }>;
    listPendingPosts(): Promise<{
        success: boolean;
        posts: Post[];
    }>;
    moderatePost(postId: string, status: Extract<PostStatus, 'published' | 'rejected'>, adminId?: string, rejectionReason?: string): Promise<{
        success: boolean;
        message: string;
    }>;
    listLanguages(): Promise<{
        success: boolean;
        languages: Language[];
    }>;
}
