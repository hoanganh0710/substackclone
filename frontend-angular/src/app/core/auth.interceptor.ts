import { isPlatformBrowser } from '@angular/common';
import {
  HttpErrorResponse,
  HttpEvent,
  HttpHandlerFn,
  HttpInterceptorFn,
  HttpRequest,
} from '@angular/common/http';
import { PLATFORM_ID, inject } from '@angular/core';
import { catchError, from, switchMap, throwError } from 'rxjs';
import { AuthService } from './auth.service';

const AUTH_ROUTE_PATTERNS = [
  '/api/auth/login',
  '/api/auth/register',
  '/api/auth/refresh',
  '/api/auth/logout',
];

function isAuthEndpoint(url: string): boolean {
  const lower = String(url || '').toLowerCase();
  return AUTH_ROUTE_PATTERNS.some((path) => lower.includes(path));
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
      ? req.clone({
          setHeaders: { Authorization: `Bearer ${token}` },
        })
      : req;

  return next(authReq).pipe(
    catchError((err: unknown) => {
      if (
        err instanceof HttpErrorResponse &&
        err.status === 401 &&
        !skipAuthHeader &&
        auth.getRefreshToken()
      ) {
        return from(auth.refreshAccessToken()).pipe(
          switchMap((nextToken) => {
            if (!nextToken) {
              return throwError(() => err);
            }
            const retryReq = req.clone({
              setHeaders: { Authorization: `Bearer ${nextToken}` },
            });
            return next(retryReq) as unknown as ReturnType<HttpHandlerFn>;
          }),
        );
      }

      return throwError(() => err);
    }),
  );
};
