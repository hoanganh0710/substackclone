export declare class RefreshToken {
    id: string;
    jti: string;
    user_id: string;
    token_hash: string;
    expires_at: Date;
    revoked_at: Date | null;
    created_at: Date;
}
