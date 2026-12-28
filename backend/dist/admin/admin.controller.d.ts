import { AdminService } from './admin.service';
export declare class AdminController {
    private readonly adminService;
    constructor(adminService: AdminService);
    getUsers(): Promise<{
        success: boolean;
        users: import("../entities/user.entity").User[];
    }>;
    banUser(id: string, body: {
        action: 'ban' | 'unban';
        reason?: string;
    }): Promise<{
        success: boolean;
        message: string;
    }>;
    getPendingPosts(): Promise<{
        success: boolean;
        posts: import("../entities/post.entity").Post[];
    }>;
    moderatePost(id: string, body: {
        status: 'published' | 'rejected';
        adminId?: string;
        rejection_reason?: string;
    }): Promise<{
        success: boolean;
        message: string;
    }>;
    getLanguages(): Promise<{
        success: boolean;
        languages: import("../entities/language.entity").Language[];
    }>;
}
