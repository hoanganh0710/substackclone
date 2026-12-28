import { DataSource } from 'typeorm';
export declare class BloggerRequestsService {
    private readonly dataSource;
    constructor(dataSource: DataSource);
    getMyLatestRequest(userId: number | string): Promise<any>;
    createRequest(userId: number | string, reason?: string): Promise<{
        success: boolean;
        message: string;
    }>;
    listRequests(adminId: number | string, status?: string): Promise<any>;
    reviewRequest(adminId: number | string, requestId: string, action: 'approved' | 'rejected'): Promise<{
        success: boolean;
        message: string;
    }>;
    private ensureAdmin;
}
