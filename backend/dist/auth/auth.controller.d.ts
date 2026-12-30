import { AuthService } from './auth.service';
import { type AuthenticatedActor } from './jwt-auth.guard';
interface RegisterPayload {
    email: string;
    password: string;
    preferred_language?: string;
    handle?: string;
}
interface VerifyEmailPayload {
    email: string;
    otp?: string;
    code?: string;
}
interface CompleteProfilePayload {
    display_name?: string;
    handle?: string;
    bio?: string;
    avatar_url?: string | null;
    preferred_language?: string;
}
export declare class AuthController {
    private readonly authService;
    constructor(authService: AuthService);
    register(body: RegisterPayload): Promise<{
        success: boolean;
        pending_verification: boolean;
        next_step: string;
        otp_sent: boolean;
        message: string;
    }>;
    verifyEmail(body: VerifyEmailPayload, req: any, res: any): Promise<{
        message: string;
        token: string;
        sessionToken: string;
        refreshToken: string;
        expires_in: number;
        user: {
            id: string;
            role_id: string;
            role: string;
            handle: string;
            email: string;
            display_name: string;
            bio: string | null;
            avatar_url: string | null;
            preferred_language: string;
            email_verified: boolean;
        };
        success: boolean;
    }>;
    resendOtp(body: {
        email?: string;
    }): Promise<{
        success: boolean;
        otp_sent: boolean;
        message: string;
    }>;
    onboarding(user: AuthenticatedActor, body: CompleteProfilePayload, req: any, res: any): Promise<{
        message: string;
        token: string;
        sessionToken: string;
        refreshToken: string;
        expires_in: number;
        user: {
            id: string;
            role_id: string;
            role: string;
            handle: string;
            email: string;
            display_name: string;
            bio: string | null;
            avatar_url: string | null;
            preferred_language: string;
            email_verified: boolean;
        };
        success: boolean;
    }>;
    completeProfile(user: AuthenticatedActor, body: CompleteProfilePayload, req: any, res: any): Promise<{
        message: string;
        token: string;
        sessionToken: string;
        refreshToken: string;
        expires_in: number;
        user: {
            id: string;
            role_id: string;
            role: string;
            handle: string;
            email: string;
            display_name: string;
            bio: string | null;
            avatar_url: string | null;
            preferred_language: string;
            email_verified: boolean;
        };
        success: boolean;
    }>;
    login(body: {
        email: string;
        password?: string;
    }, req: any, res: any): Promise<{
        message: string;
        token: string;
        sessionToken: string;
        refreshToken: string;
        expires_in: number;
        user: {
            id: string;
            role_id: string;
            role: string;
            handle: string;
            email: string;
            display_name: string;
            bio: string | null;
            avatar_url: string | null;
            preferred_language: string;
            email_verified: boolean;
        };
        success: boolean;
    }>;
    refresh(body: {
        sessionToken?: string;
        refreshToken?: string;
    }, req: any, res: any): Promise<{
        message: string;
        token: string;
        sessionToken: string;
        refreshToken: string;
        expires_in: number;
        user: {
            id: string;
            role_id: string;
            role: string;
            handle: string;
            email: string;
            display_name: string;
            bio: string | null;
            avatar_url: string | null;
            preferred_language: string;
            email_verified: boolean;
        };
        success: boolean;
    }>;
    logout(body: {
        sessionToken?: string;
        refreshToken?: string;
    }, req: any, res: any): Promise<{
        success: boolean;
        message: string;
    }>;
    me(user: AuthenticatedActor): Promise<{
        success: boolean;
        data: {
            id: string;
            role_id: string;
            role: string;
            handle: string;
            email: string;
            display_name: string;
            bio: string | null;
            avatar_url: string | null;
            preferred_language: string;
            email_verified: boolean;
        };
    }>;
}
export {};
