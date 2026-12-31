import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';

function readCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const match = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : null;
}

/**
 * Envía cookies de sesión + cabecera `X-CSRFToken` a `/api/` y maneja errores 401/403.
 */
export const apiErrorInterceptor: HttpInterceptorFn = (req, next) => {
  const router = inject(Router);
  let outReq = req;

  if (req.url.startsWith('/api/')) {
    const headers: Record<string, string> = {};
    if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method.toUpperCase())) {
      const csrf = readCookie('csrftoken');
      if (csrf) headers['X-CSRFToken'] = csrf;
    }
    outReq = req.clone({
      withCredentials: true,
      setHeaders: headers,
    });
  }

  return next(outReq).pipe(
    catchError((err: HttpErrorResponse) => {
      if (err.status === 401 && !req.url.includes('/api/auth/me/')) {
        router.navigate(['/login']);
      }
      return throwError(() => err);
    }),
  );
};
