import { PostsService } from './posts.service';
import { type AuthenticatedActor } from '../auth/jwt-auth.guard';
export declare class PostsController {
    private readonly postsService;
    constructor(postsService: PostsService);
    private toServiceActor;
    private parseCategoryIds;
    private parseLimit;
    private parsePage;
    getRecommended(categoryIdsRaw?: string, limitRaw?: string, q?: string, lang?: string, strictLang?: string, actor?: AuthenticatedActor | null): Promise<{
        success: boolean;
        categoryIds: number[];
        data: any[];
    }>;
    getTrending(lang?: string, categoryIdsRaw?: string, limitRaw?: string, actor?: AuthenticatedActor | null): Promise<{
        success: boolean;
        lang: string | null;
        strict_lang: boolean;
        data: (import("../entities/post.entity").Post & {
            author: {
                id: string;
                display_name: string;
                handle: string;
                avatar_url: string | null;
            } | null;
        } & {
            tags: {
                id: number;
                name: string;
                slug: string;
            }[];
        } & {
            views_count: number;
            reactions_count: number;
            comments_count: number;
            stats: {
                views_count: number;
                reactions_count: number;
                comments_count: number;
                user_reaction: string | null;
            };
        } & {
            thumbnail_url: string | null | undefined;
            excerpt: string;
            content: string;
        })[];
    }>;
    findPublished(q?: string, feed?: 'for_you' | 'following' | 'latest', seen?: string, lang?: string, strictLang?: string, categoryIdsRaw?: string, limitRaw?: string, pageRaw?: string, actor?: AuthenticatedActor | null): Promise<{
        success: boolean;
        page: number;
        limit: number;
        data: (import("../entities/post.entity").Post & {
            author: {
                id: string;
                display_name: string;
                handle: string;
                avatar_url: string | null;
            } | null;
        } & {
            tags: {
                id: number;
                name: string;
                slug: string;
            }[];
        } & {
            views_count: number;
            reactions_count: number;
            comments_count: number;
            stats: {
                views_count: number;
                reactions_count: number;
                comments_count: number;
                user_reaction: string | null;
            };
        } & {
            thumbnail_url: string | null | undefined;
            excerpt: string;
            content: string;
        })[];
    } | {
        success: boolean;
        mode: "for_you" | "following" | "latest";
        page: number;
        limit: number;
        lang: string | null;
        strict_lang: boolean;
        personalized: boolean;
        preferred_category_ids: number[];
        data: any[];
    }>;
    findMine(actor: AuthenticatedActor, status?: string): Promise<{
        success: boolean;
        data: (import("../entities/post.entity").Post & {
            tags: {
                id: number;
                name: string;
                slug: string;
            }[];
        } & {
            views_count: number;
            reactions_count: number;
            comments_count: number;
            stats: {
                views_count: number;
                reactions_count: number;
                comments_count: number;
                user_reaction: string | null;
            };
        })[];
    }>;
    findForAdmin(status?: string): Promise<{
        success: boolean;
        data: (import("../entities/post.entity").Post & {
            author: {
                id: string;
                display_name: string;
                handle: string;
                avatar_url: string | null;
            } | null;
        } & {
            tags: {
                id: number;
                name: string;
                slug: string;
            }[];
        } & {
            views_count: number;
            reactions_count: number;
            comments_count: number;
            stats: {
                views_count: number;
                reactions_count: number;
                comments_count: number;
                user_reaction: string | null;
            };
        })[];
    }>;
    createReport(actor: AuthenticatedActor, body: {
        target_type: 'post' | 'comment' | 'note';
        post_id?: number;
        comment_id?: number;
        note_id?: number;
        reason: string;
    }): Promise<{
        success: boolean;
        message: string;
    }>;
    incrementView(id: string): Promise<{
        success: boolean;
        id: string;
        views_count: number;
        view_count: number;
    }>;
    create(actor: AuthenticatedActor, body: {
        title: string;
        slug?: string;
        content?: string;
        content_html?: string;
        thumbnail_url?: string | null;
        cover_image?: string | null;
        category_id?: number | null;
        language_id?: number | null;
        publication_id?: number | string | null;
        status?: 'draft' | 'pending';
    }): Promise<{
        success: boolean;
        message: string;
        data: import("../entities/post.entity").Post & {
            tags: {
                id: number;
                name: string;
                slug: string;
            }[];
        };
    }>;
    updateMine(id: string, actor: AuthenticatedActor, body: {
        title?: string;
        slug?: string;
        content?: string;
        content_html?: string;
        thumbnail_url?: string | null;
        cover_image?: string | null;
        category_id?: number | null;
        language_id?: number | null;
        publication_id?: number | string | null;
        status?: 'draft' | 'pending';
    }): Promise<{
        success: boolean;
        message: string;
        data: import("../entities/post.entity").Post & {
            tags: {
                id: number;
                name: string;
                slug: string;
            }[];
        };
    }>;
    deleteMine(id: string, actor: AuthenticatedActor): Promise<{
        success: boolean;
        message: string;
    }>;
    deleteCommentOnMyPost(postId: string, commentId: string, actor: AuthenticatedActor): Promise<{
        success: boolean;
        message: string;
    }>;
    approvePost(id: string, actor: AuthenticatedActor): Promise<{
        success: boolean;
        message: string;
        data: import("../entities/post.entity").Post;
    }>;
    rejectPost(id: string, actor: AuthenticatedActor, body: {
        reject_reason?: string;
        rejection_reason?: string;
    }): Promise<{
        success: boolean;
        message: string;
        data: import("../entities/post.entity").Post;
    }>;
    getReactions(id: string, actor?: AuthenticatedActor | null): Promise<{
        success: boolean;
        data: {
            counts: Record<string, number>;
            total: number;
            user_reaction: string | null;
        };
    }>;
    toggleReaction(id: string, actor: AuthenticatedActor, body: {
        type?: string;
    }): Promise<{
        success: boolean;
        data: {
            counts: Record<string, number>;
            total: number;
            user_reaction: string | null;
        };
    }>;
    getComments(id: string): Promise<{
        success: boolean;
        data: {
            id: string;
            post_id: string;
            user_id: string;
            parent_id: string | null;
            content: any;
            created_at: any;
            author: {
                id: string;
                display_name: any;
                handle: any;
                avatar_url: any;
            };
        }[];
    }>;
    createComment(id: string, actor: AuthenticatedActor, body: {
        content: string;
        parent_id?: number | null;
    }): Promise<{
        success: boolean;
        message: string;
        data: {
            id: string;
            post_id: string;
            user_id: string;
            parent_id: string | null;
            content: any;
            created_at: any;
            author: {
                id: string;
                display_name: any;
                handle: any;
                avatar_url: any;
            };
        } | null;
    }>;
}
