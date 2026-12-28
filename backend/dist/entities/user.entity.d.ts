export declare class User {
    id: string;
    role_id: string;
    handle: string;
    email: string;
    password_hash: string;
    display_name: string;
    bio: string | null;
    avatar_url: string | null;
    preferred_language: string;
    banned_at: Date | null;
    ban_reason: string | null;
    created_at: Date;
    updated_at: Date;
}
