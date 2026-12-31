import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';

export const authGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const router = inject(Router);

  if (auth.user()) return true;
  const perfil = await auth.loadSession();
  if (perfil) return true;
  return router.createUrlTree(['/login']);
};
