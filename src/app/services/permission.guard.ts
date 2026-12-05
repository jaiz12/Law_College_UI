
import { isPlatformBrowser } from '@angular/common';
import { inject, PLATFORM_ID } from '@angular/core';
import {
  CanActivateChildFn,
  Router
} from '@angular/router';
import { catchError, map, of } from 'rxjs';
import { CmsApiService } from './cms-api-service.service';

export const permissionGuard: CanActivateChildFn = (childRoute, state) => {
  const router = inject(Router);
  const api = inject(CmsApiService);
  const platformId = inject(PLATFORM_ID);

  // Avoid accessing localStorage during server-side rendering.
  if (!isPlatformBrowser(platformId)) {
    return true;
  }

  const userData = localStorage.getItem('user');

  if (!userData) {
    return router.createUrlTree(['/']);
  }

  let user: any;

  try {
    user = JSON.parse(userData);
  } catch {
    return router.createUrlTree(['/']);
  }

  const roleId = user?.roleId ?? user?.RoleId ?? '';

  const roleName = String(
    user?.roleName ??
    user?.RoleName ??
    user?.role ??
    user?.Role ??
    user?.roles?.[0]?.name ??
    user?.Roles?.[0]?.Name ??
    ''
  ).trim().toLowerCase();

  // Super Admin has access to every route.
  if (roleName === 'super admin') {
    return true;
  }

  // Avoid blocking the unauthorized destination itself.
  const requestedUrl = state.url.split('?')[0].split('#')[0];

  if (requestedUrl.replace(/^\/+/, '') === 'under-construction') {
    return true;
  }

  if (!roleId) {
    return router.createUrlTree(['/']);
  }

  return api.GetRequest(
    `RolePermissionManagement?roleId=${encodeURIComponent(roleId)}`
  ).pipe(
    map((res: any) => {
      const result = res?.data ?? res?.Data ?? res;

      let permissions: any[] = result[0]?.permissions
        ?? result[0]?.Permissions
        ?? [];

      // API may return permissions as JSON text.
      if (typeof permissions === 'string') {
        try {
          permissions = JSON.parse(permissions);
        } catch {
          permissions = [];
        }
      }

      if (!Array.isArray(permissions)) {
        permissions = [];
      }

      const normalizeRoute = (route: any): string =>
        String(route ?? '')
          .trim()
          .replace(/^\/+|\/+$/g, '')
          .toLowerCase();

      const currentRoute = normalizeRoute(requestedUrl);

      // Match the exact route and check its own permission.
      const permission = permissions.find((item: any) => {
        const permissionRoute = normalizeRoute(
          item?.route ?? item?.Route
        );

        return permissionRoute !== '' &&
          permissionRoute === currentRoute;
      });

      const isSelected =
        permission?.isSelected ?? permission?.IsSelected;

      const hasAccess =
        isSelected === true ||
        String(isSelected).toLowerCase() === 'true' ||
        isSelected === 1 ||
        isSelected === '1';

      if (permission && hasAccess) {
        return true;
      }

      // No matching permission or permission is not selected.
      return router.createUrlTree(['/under-construction']);
    }),

    catchError((error) => {
      console.error('Permission check failed:', error);

      return of(
        router.createUrlTree(['/under-construction'])
      );
    })
  );
};
