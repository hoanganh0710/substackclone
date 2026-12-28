import { PublicationsService } from './publications.service';
import { type AuthenticatedActor } from '../auth/jwt-auth.guard';
export declare class PublicationsController {
    private readonly publicationsService;
    constructor(publicationsService: PublicationsService);
    findAll(actor?: AuthenticatedActor | null): Promise<{
        success: boolean;
        data: any;
    }>;
    getPosts(id: string, actor?: AuthenticatedActor | null): Promise<{
        success: boolean;
        data: {
            publication: any;
            posts: any;
        };
    }>;
    mySubscriptions(actor: AuthenticatedActor): Promise<{
        success: boolean;
        data: any;
    }>;
    create(body: any, actor: AuthenticatedActor): Promise<{
        success: boolean;
        data: any;
    }>;
    update(id: string, body: any, actor: AuthenticatedActor): Promise<{
        success: boolean;
        data: any;
    }>;
    remove(id: string, actor: AuthenticatedActor): Promise<{
        success: boolean;
    }>;
    subscribe(id: string, actor: AuthenticatedActor): Promise<{
        success: boolean;
        subscribed: boolean;
        data: {
            publication_id: number;
            user_id: number;
        };
    }>;
    unsubscribe(id: string, actor: AuthenticatedActor): Promise<{
        success: boolean;
        subscribed: boolean;
        data: {
            publication_id: number;
            user_id: number;
        };
    }>;
}
