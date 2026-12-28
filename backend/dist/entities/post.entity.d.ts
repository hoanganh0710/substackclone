export type PostStatus = 'draft' | 'pending' | 'published' | 'rejected';
export declare class Post {
    id: string;
    author_id: string;
    publication_id: string;
    category_id: number | null;
    language_id: number;
    title: string;
    slug: string;
    original_language: string;
    content: string;
    thumbnail_url: string | null;
    status: PostStatus;
    reviewed_by: string | null;
    reviewed_at: Date | null;
    reject_reason: string | null;
    published_at: Date | null;
    views_count: string;
    created_at: Date;
    updated_at: Date;
}
