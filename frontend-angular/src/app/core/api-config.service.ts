import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { catchError, throwError } from 'rxjs';
import { DOMAIN_API_ORIGIN, getApiOriginCandidates } from './api-origin';

function isRetryableNetworkOrGatewayError(err: unknown): boolean {
  if (!(err instanceof HttpErrorResponse)) return false;
  return err.status === 0 || err.status === 502 || err.status === 503 || err.status === 504;
}

export const apiFallbackInterceptor: HttpInterceptorFn = (req, next) => {
  const method = req.method.toUpperCase();
  if (method !== 'GET' && method !== 'HEAD') {
    return next(req);
  }

  const candidates: string[] = getApiOriginCandidates();
  if (candidates.length < 2) {
    return next(req);
  }

  const primary = candidates[0];
  const fallback = candidates.find((candidate: string) => candidate !== primary);
  if (!fallback) {
    return next(req);
  }

  const domainOrigin = String(DOMAIN_API_ORIGIN || '');
  const matchedOrigin = req.url.startsWith(primary)
    ? primary
    : domainOrigin && req.url.startsWith(domainOrigin)
      ? domainOrigin
      : null;

  if (!matchedOrigin) {
    return next(req);
  }

  const fallbackUrl = `${fallback}${req.url.slice(matchedOrigin.length)}`;

  return next(req).pipe(
    catchError((err: unknown) => {
      if (!isRetryableNetworkOrGatewayError(err)) {
        return throwError(() => err);
      }

      const retriedReq = req.clone({ url: fallbackUrl });
      return next(retriedReq);
    }),
  );
};
