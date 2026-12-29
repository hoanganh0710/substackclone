import {
  HttpContextToken,
  HttpErrorResponse,
  HttpInterceptorFn,
} from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, from, switchMap, throwError } from 'rxjs';
import { AuthService } from '../services/auth.service';

// Bật token này khi gọi API công khai muốn fallback không cần Authorization nếu refresh thất bại
export const PUBLIC_FALLBACK = new HttpContextToken<boolean>(() => false);
const IS_RETRY = new HttpContextToken<boolean>(() => false);

const AUTH_ROUTE_REGEX = /\/api\/auth\/(login|register|verify-email|resend-otp|refresh|logout)/;

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const token = auth.token();
  const user = auth.currentUser();

  let headers = req.headers;

  if (token && !headers.has('Authorization')) {
    headers = headers.set('Authorization', `Bearer ${token}`);
  }

  // Giữ tương thích với backend /posts cần x-user-id và x-user-role
  if (
  req.url.includes('/posts') ||
  req.url.includes('/reports') ||
  req.url.includes('/notes') ||
  req.url.includes('/categories') ||
  req.url.includes('/languages') ||
  req.url.includes('/admin') ||
  req.url.includes('/blogger-requests')
) {
    const jwt = token ? auth.decodeJwtPayload(token) : null;
    const userId = user?.id ?? jwt?.['sub'] ?? jwt?.['userId'] ?? jwt?.['id'];
    const role = auth.role();
    if (userId != null) headers = headers.set('x-user-id', String(userId));
    if (role && role !== 'guest') headers = headers.set('x-user-role', role);
  }

  const clonedReq = req.clone({
    headers,
    withCredentials: true,
  });

  return next(clonedReq).pipe(
    catchError((err: HttpErrorResponse) => {
      const isAuthRoute = AUTH_ROUTE_REGEX.test(req.url);
      const alreadyRetried = req.context.get(IS_RETRY);

      if (err.status === 401 && !isAuthRoute && !alreadyRetried) {
        return from(auth.refreshAccessToken()).pipe(
          switchMap((nextToken) => {
            if (nextToken) {
              const retryReq = clonedReq.clone({
                headers: clonedReq.headers.set('Authorization', `Bearer ${nextToken}`),
                context: clonedReq.context.set(IS_RETRY, true),
              });
              return next(retryReq);
            }

            if (req.context.get(PUBLIC_FALLBACK)) {
              const publicReq = clonedReq.clone({
                headers: clonedReq.headers.delete('Authorization'),
                context: clonedReq.context.set(IS_RETRY, true),
              });
              return next(publicReq);
            }

            return throwError(() => err);
          })
        );
      }

      return throwError(() => err);
    })
  );
};