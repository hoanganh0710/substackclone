import { JwtService } from '@nestjs/jwt';
import { Repository } from 'typeorm';
import { User } from '../entities/user.entity';
import { Role } from '../entities/role.entity';
import { RefreshToken } from '../entities/refresh-token.entity';
import { MailService } from './mail.service';
interface RegisterPayload {
    email: string;
    password: string;
    preferred_language?: string;
    handle?: string;
}
interface CompleteProfilePayload {
    display_name?: string;
    handle?: string;
    bio?: string;
    avatar_url?: string | null;
    preferred_language?: string;
}
export declare class AuthService {
    private readonly userRepo;
    private readonly roleRepo;
    private readonly refreshRepo;
    private readonly mailService;
    private readonly jwtService;
    private readonly pendingStore;
    private readonly OTP_TTL_MS;
    private readonly MAX_OTP_ATTEMPTS;
    private readonly ACCESS_TTL_SEC;
    private readonly SESSION_TTL_SEC;
    constructor(userRepo: Repository<User>, roleRepo: Repository<Role>, refreshRepo: Repository<RefreshToken>, mailService: MailService, jwtService: JwtService);
    private generateOtp;
    private hashHex;
    private timingSafeHexEqual;
    private cleanupExpiredPending;
    private sanitizeHandle;
    private generateUniqueHandle;
    private resolveDefaultUserRole;
    private resolveRoleName;
    private formatUser;
    private issueTokenPair;
    private buildAuthResponse;
    private verifySessionPayload;
    getCurrentUserProfile(userId: number): Promise<{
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
    }>;
    refreshSession(sessionTokenRaw?: string): Promise<{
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
    revokeSessionToken(sessionTokenRaw?: string): Promise<void>;
    register(dto: RegisterPayload): Promise<{
        success: boolean;
        pending_verification: boolean;
        next_step: string;
        otp_sent: boolean;
        message: string;
    }>;
    verifyEmail(dto: {
        email?: string;
        otp?: string;
        code?: string;
    }): Promise<{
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
    resendOtp(dto: {
        email?: string;
    }): Promise<{
        success: boolean;
        otp_sent: boolean;
        message: string;
    }>;
    completeOnboarding(userId: number, dto: CompleteProfilePayload): Promise<{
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
    login(dto: {
        email: string;
        password?: string;
    }): Promise<{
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
}
export {};
