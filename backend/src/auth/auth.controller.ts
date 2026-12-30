import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { AuthService } from './auth.service';
import {
  CurrentUser,
  JwtAuthGuard,
  type AuthenticatedActor,
} from './jwt-auth.guard';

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

function parseCookies(req: any): Record<string, string> {
  const header = String(req?.headers?.cookie || '');
  const out: Record<string, string> = {};
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    out[k] = decodeURIComponent(v);
  }
  return out;
}

function isHttpsRequest(req?: any): boolean {
  if (String(process.env.NODE_ENV || '').toLowerCase() === 'production') {
    return true;
  }
  const proto = String(req?.headers?.['x-forwarded-proto'] || '').toLowerCase();
  const cfVisitor = String(req?.headers?.['cf-visitor'] || '').toLowerCase();
  return proto.includes('https') || cfVisitor.includes('"scheme":"https"');
}

function buildCookieParts(
  name: string,
  value: string,
  maxAgeSec: number,
  secure: boolean,
): string {
  const domain = String(process.env.COOKIE_DOMAIN || '').trim();
  const parts = [
    `${name}=${value}`,
    'HttpOnly',
    'Path=/api/auth',
    `Max-Age=${maxAgeSec}`,
    secure ? 'SameSite=None' : 'SameSite=Lax',
  ];
  if (domain) parts.push(`Domain=${domain}`);
  if (secure) parts.push('Secure');
  return parts.join('; ');
}

function setSessionCookie(res: any, sessionToken: string, req?: any) {
  const secure = isHttpsRequest(req);
  const maxAge = Number(
    process.env.SESSION_COOKIE_MAX_AGE ||
      process.env.REFRESH_COOKIE_MAX_AGE ||
      604800,
  );
  res.setHeader(
    'Set-Cookie',
    buildCookieParts(
      'session_token',
      encodeURIComponent(sessionToken),
      maxAge,
      secure,
    ),
  );
}

function clearSessionCookies(res: any, req?: any) {
  const secure = isHttpsRequest(req);
  res.setHeader('Set-Cookie', [
    buildCookieParts('session_token', '', 0, secure),
    buildCookieParts('refresh_token', '', 0, secure),
  ]);
}

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  register(@Body() body: RegisterPayload) {
    return this.authService.register(body);
  }

  @Post('verify-email')
  @HttpCode(HttpStatus.OK)
  async verifyEmail(
    @Body() body: VerifyEmailPayload,
    @Req() req: any,
    @Res({ passthrough: true }) res: any,
  ) {
    const data = await this.authService.verifyEmail(body);
    if (data.sessionToken) setSessionCookie(res, data.sessionToken, req);
    return data;
  }

  @Post('resend-otp')
  @HttpCode(HttpStatus.OK)
  resendOtp(@Body() body: { email?: string }) {
    return this.authService.resendOtp(body);
  }

  @Post('onboarding')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  async onboarding(
    @CurrentUser() user: AuthenticatedActor,
    @Body() body: CompleteProfilePayload,
    @Req() req: any,
    @Res({ passthrough: true }) res: any,
  ) {
    const data = await this.authService.completeOnboarding(user.id, body);
    if (data.sessionToken) setSessionCookie(res, data.sessionToken, req);
    return data;
  }

  @Post('complete-profile')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  async completeProfile(
    @CurrentUser() user: AuthenticatedActor,
    @Body() body: CompleteProfilePayload,
    @Req() req: any,
    @Res({ passthrough: true }) res: any,
  ) {
    const data = await this.authService.completeOnboarding(user.id, body);
    if (data.sessionToken) setSessionCookie(res, data.sessionToken, req);
    return data;
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(
    @Body() body: { email: string; password?: string },
    @Req() req: any,
    @Res({ passthrough: true }) res: any,
  ) {
    const data = await this.authService.login(body);
    if (data.sessionToken) setSessionCookie(res, data.sessionToken, req);
    return data;
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  async refresh(
    @Body() body: { sessionToken?: string; refreshToken?: string },
    @Req() req: any,
    @Res({ passthrough: true }) res: any,
  ) {
    const cookies = parseCookies(req);
    const token =
      body?.sessionToken ||
      body?.refreshToken ||
      cookies.session_token ||
      cookies.refresh_token;
    const data = await this.authService.refreshSession(token);
    if (data.sessionToken) setSessionCookie(res, data.sessionToken, req);
    return data;
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  async logout(
    @Body() body: { sessionToken?: string; refreshToken?: string },
    @Req() req: any,
    @Res({ passthrough: true }) res: any,
  ) {
    const cookies = parseCookies(req);
    await this.authService.revokeSessionToken(
      body?.sessionToken ||
        body?.refreshToken ||
        cookies.session_token ||
        cookies.refresh_token,
    );
    clearSessionCookies(res, req);
    return { success: true, message: 'Đã đăng xuất.' };
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  async me(@CurrentUser() user: AuthenticatedActor) {
    const profile = await this.authService.getCurrentUserProfile(user.id);
    return { success: true, data: profile };
  }
}