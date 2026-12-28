import { type AuthenticatedActor } from '../auth/jwt-auth.guard';
import { BloggerRequestsService } from './blogger-requests.service';
export declare class BloggerRequestsController {
    private readonly bloggerRequestsService;
    constructor(bloggerRequestsService: BloggerRequestsService);
    getMyRequest(user: AuthenticatedActor): Promise<{
        success: boolean;
        data: any;
    }>;
    createRequest(user: AuthenticatedActor, body: {
        reason?: string;
    }): Promise<{
        success: boolean;
        message: string;
    }>;
    listRequests(user: AuthenticatedActor, status?: string): Promise<{
        success: boolean;
        data: any;
    }>;
    reviewRequest(user: AuthenticatedActor, id: string, body: {
        action: 'approved' | 'rejected';
    }): Promise<{
        success: boolean;
        message: string;
    }>;
}
