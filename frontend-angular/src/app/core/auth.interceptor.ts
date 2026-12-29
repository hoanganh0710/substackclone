import { isPlatformBrowser } from '@angular/common';
import {
  HttpErrorResponse,
  HttpHandlerFn,
  HttpInterceptorFn,
  HttpRequest,
} from '@angular/common/http';
import { PLATFORM_ID, inject } from '@angular/core';
import { catchError, finalize, from, shareReplay, switchMap, throwError } from 'rxjs';
import { AuthService } from './auth.service';

const AUTH_ROUTE_PATTERNS = [
  '/api/auth/login',
  '/api/auth/register',
  '/api/auth/verify-email',
  '/api/auth/resend-otp',
  '/api/auth/onboarding',
  '/api/auth/complete-profile',
  '/api/auth/refresh',
  '/api/auth/logout',
];

let refreshInFlight$: ReturnType<typeof from<Promise<string | null>>> | null = null;

function isAuthEndpoint(url: string): boolean {
  const lower = String(url || '').toLowerCase();
  return AUTH_ROUTE_PATTERNS.some((path) => lower.includes(path));
}

function withBearer(req: HttpRequest<unknown>, token: string): HttpRequest<unknown> {
  return req.clone({
    setHeaders: { Authorization: `Bearer ${token}` },
  });
}

export const authInterceptor: HttpInterceptorFn = (
  req: HttpRequest<unknown>,
  next: HttpHandlerFn,
) => {
  const auth = inject(AuthService);
  const platformId = inject(PLATFORM_ID);

  if (!isPlatformBrowser(platformId)) {
    return next(req);
  }

  const token = auth.getToken();
  const skipAuthHeader = isAuthEndpoint(req.url);

  const authReq =
    token && !skipAuthHeader && !req.headers.has('Authorization')
      ? withBearer(req, token)
      : req;

  return next(authReq).pipe(
    catchError((err: unknown) => {
      const refreshToken = auth.getRefreshToken();
      if (
        !(err instanceof HttpErrorResponse) ||
        err.status !== 401 ||
        skipAuthHeader ||
        !refreshToken
      ) {
        return throwError(() => err);
      }

      if (!refreshInFlight$) {
        refreshInFlight$ = from(auth.refreshAccessToken()).pipe(
          finalize(() => {
            refreshInFlight$ = null;
          }),
          shareReplay(1),
        );
      }

      return refreshInFlight$.pipe(
        switchMap((nextToken) => {
          if (!nextToken) {
            return throwError(() => err);
          }
          return next(withBearer(req, nextToken));
        }),
      );
    }),
  );
};
