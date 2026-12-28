import { isPlatformBrowser } from '@angular/common';
import { PLATFORM_ID, inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';
import { ToastService } from './toast.service';

export type AppRole = 'guest' | 'user' | 'blogger' | 'admin';

export const roleGuard: CanActivateFn = (route, state) => {
  const platformId = inject(PLATFORM_ID);
  if (!isPlatformBrowser(platformId)) {
    return true;
  }

  const auth = inject(AuthService);
  const router = inject(Router);
  const toast = inject(ToastService);

  const allowedRoles = (route.data?.['roles'] as AppRole[] | undefined) ?? [];
  const currentRole = auth.getRole() as AppRole;

  if (!auth.getToken() || !auth.getUser()) {
    toast.openAuthModal();
    return router.createUrlTree(['/login'], {
      queryParams: { returnUrl: state.url },
    });
  }

  if (allowedRoles.length === 0 || allowedRoles.includes(currentRole)) {
    return true;
  }

  toast.show('Bạn không có quyền truy cập khu vực này.', 'error');
  return router.createUrlTree(['/']);
};
