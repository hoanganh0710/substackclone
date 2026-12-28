import { DataSource } from 'typeorm';
export declare class PublicationsService {
    private readonly dataSource;
    constructor(dataSource: DataSource);
    findAll(currentUserId: number | null): Promise<any>;
    getPublicationDetailWithPosts(publicationId: number, currentUserId: number | null): Promise<{
        publication: any;
        posts: any;
    }>;
    getSubscriptionsByUser(userId: number | null): Promise<any>;
    getOrCreateDefaultPublication(ownerId: number): Promise<any>;
    create(ownerId: number, payload: any): Promise<any>;
    update(id: number, actorId: number, payload: any): Promise<any>;
    remove(id: number, actorId: number | null): Promise<void>;
    subscribe(publicationId: number, userId: number): Promise<{
        publication_id: number;
        user_id: number;
    }>;
    unsubscribe(publicationId: number, userId: number): Promise<{
        publication_id: number;
        user_id: number;
    }>;
}
