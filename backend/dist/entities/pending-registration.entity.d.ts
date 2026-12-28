export declare class PendingRegistration {
    id: string;
    email: string;
    handle: string | null;
    password_hash: string;
    preferred_language: string;
    otp_hash: string;
    expires_at: Date;
    attempts: number;
    created_at: Date;
    updated_at: Date;
}
