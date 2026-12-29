import { HttpInterceptorFn } from '@angular/common/http';
import { getApiOriginCandidates } from './api-origin';

const ASSET_PATH_PREFIXES = ['/assets/', '/i18n/'];

export const apiDoublePrefixInterceptor: HttpInterceptorFn = (req, next) => {
  const url = req.url;

  if (ASSET_PATH_PREFIXES.some((prefix) => url.includes(prefix))) {
    return next(req);
  }

  const origins = getApiOriginCandidates();
  const matchedOrigin = origins.find((origin) => url.startsWith(`${origin}/api/`));
  if (!matchedOrigin) {
    return next(req);
  }

  const rest = url.slice(`${matchedOrigin}/api/`.length);
  if (rest.startsWith('api/')) {
    return next(req);
  }

  return next(req.clone({ url: `${matchedOrigin}/api/api/${rest}` }));
};
