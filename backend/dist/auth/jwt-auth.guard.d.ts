import { CanActivate, ExecutionContext } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
export declare const ROLES_KEY = "roles";
export declare const Roles: (...roles: string[]) => import("@nestjs/common").CustomDecorator<string>;
export interface AuthUserPayload {
    sub: number;
    role: string;
    handle?: string;
    email?: string;
    jti?: string;
    typ?: 'access' | 'refresh';
    iss?: string;
    aud?: string;
    iat?: number;
    exp?: number;
}
export interface AuthenticatedActor {
    id: number;
    role: string;
    handle?: string;
    email?: string;
    jti?: string;
}
export declare const CurrentUser: (...dataOrPipes: unknown[]) => ParameterDecorator;
export declare const JWT_ISSUER: string;
export declare const JWT_AUDIENCE: string;
export declare function isProductionEnv(): boolean;
export declare function getJwtSecret(): string;
export declare function extractBearerToken(req: any): string | null;
export declare function extractLegacyActorFromRequest(req: any): AuthenticatedActor | null;
export declare function verifyAccessPayload(jwtService: JwtService, token: string): AuthenticatedActor | null;
export declare class JwtAuthGuard implements CanActivate {
    private readonly jwtService;
    constructor(jwtService: JwtService);
    canActivate(context: ExecutionContext): boolean;
}
export declare class OptionalJwtAuthGuard implements CanActivate {
    private readonly jwtService;
    constructor(jwtService: JwtService);
    canActivate(context: ExecutionContext): boolean;
}
export declare class RolesGuard implements CanActivate {
    canActivate(context: ExecutionContext): boolean;
}
