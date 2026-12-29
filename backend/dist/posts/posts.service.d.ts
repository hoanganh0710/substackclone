import { DataSource, Repository } from 'typeorm';
import { Post } from '../entities/post.entity';
import { PublicationsService } from '../publications/publications.service';
interface Actor {
    userId: number | null;
    role: string;
}
export declare class PostsService {
    private readonly postRepo;
    private readonly dataSource;
    private readonly publicationsService;
    private viewColumnCache;
    constructor(postRepo: Repository<Post>, dataSource: DataSource, publicationsService: PublicationsService);
    private toSlug;
    private assertAuthorOrAdmin;
    private normalizeLang;
    private toSummaryPost;
    private resolveLanguageIdByCode;
    private resolveViewColumn;
    incrementView(id: number): Promise<{
        success: boolean;
        id: string;
        views_count: number;
        view_count: number;
    }>;
    private diversifyByAuthor;
    private attachAuthors;
    private attachTags;
    private attachUserReactionsAndStatsShape;
    private attachStats;
    private syncPostTags;
    getRecommendedPosts(options: {
        categoryIds?: number[];
        limit?: number;
        q?: string;
        lang?: string;
        strictLang?: boolean;
        actorUserId?: number | null;
    }): Promise<{
        success: boolean;
        categoryIds: number[];
        data: any[];
    }>;
    getTrendingPosts(options: {
        lang?: string;
        strictLang?: boolean;
        categoryIds?: number[];
        limit?: number;
        actorUserId?: number | null;
    }): Promise<{
        success: boolean;
        lang: string | null;
        strict_lang: boolean;
        data: (Post & {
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
    findFeed(actorUserId: number | null, mode?: 'for_you' | 'following' | 'latest', q?: string, seenIds?: string[], lang?: string, strictLang?: boolean, categoryIds?: number[], limit?: number, page?: number): Promise<{
        success: boolean;
        page: number;
        limit: number;
        data: (Post & {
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
    private resolvePublicationId;
    private resolveLanguageCode;
    findPublished(q?: string, lang?: string, strictLang?: boolean, actorUserId?: number | null, limit?: number, page?: number): Promise<{
        success: boolean;
        page: number;
        limit: number;
        data: (Post & {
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
    findMine(userId: number, status?: string): Promise<{
        success: boolean;
        data: (Post & {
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
    create(actor: Actor, dto: {
        title: string;
        slug?: string;
        content?: string;
        content_html?: string;
        thumbnail_url?: string | null;
        cover_image?: string | null;
        category_id?: number | null;
        language_id?: number | null;
        publication_id?: number | string | null;
        tag_ids?: number[];
        tags?: Array<string | {
            id?: number;
            name?: string;
            slug?: string;
        }>;
        status?: 'draft' | 'pending';
    }): Promise<{
        success: boolean;
        message: string;
        data: Post & {
            tags: {
                id: number;
                name: string;
                slug: string;
            }[];
        };
    }>;
    updateMine(id: number, actor: Actor, dto: {
        title?: string;
        slug?: string;
        content?: string;
        content_html?: string;
        thumbnail_url?: string | null;
        cover_image?: string | null;
        category_id?: number | null;
        language_id?: number | null;
        publication_id?: number | string | null;
        tag_ids?: number[];
        tags?: Array<string | {
            id?: number;
            name?: string;
            slug?: string;
        }>;
        status?: 'draft' | 'pending';
    }): Promise<{
        success: boolean;
        message: string;
        data: Post & {
            tags: {
                id: number;
                name: string;
                slug: string;
            }[];
        };
    }>;
    deleteMine(id: number, actor: Actor): Promise<{
        success: boolean;
        message: string;
    }>;
    deleteCommentOnMyPost(postId: number, commentId: number, actor: Actor): Promise<{
        success: boolean;
        message: string;
    }>;
    findForAdmin(status?: string): Promise<{
        success: boolean;
        data: (Post & {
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
    reviewPost(id: number, nextStatus: 'published' | 'rejected', reviewerId: number | null, rejectReason?: string): Promise<{
        success: boolean;
        message: string;
        data: Post;
    }>;
    getPostReactions(postId: number, userId?: number | null): Promise<{
        success: boolean;
        data: {
            counts: Record<string, number>;
            total: number;
            user_reaction: string | null;
        };
    }>;
    togglePostReaction(postId: number, userId: number | null, type?: string): Promise<{
        success: boolean;
        data: {
            counts: Record<string, number>;
            total: number;
            user_reaction: string | null;
        };
    }>;
    getPostComments(postId: number): Promise<{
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
    createComment(postId: number, userId: number | null, content: string, parentId?: number | null): Promise<{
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
    createReport(reporterId: number | null, dto: {
        target_type: 'post' | 'comment' | 'note';
        post_id?: number | null;
        comment_id?: number | null;
        note_id?: number | null;
        reason: string;
    }): Promise<{
        success: boolean;
        message: string;
    }>;
}
export {};
