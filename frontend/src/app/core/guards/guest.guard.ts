import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';

import { AuthService } from '../services/auth.service';

/** Keeps already-authenticated users away from the login/register pages.
 * Anonymous guests are allowed through so they can link a permanent account. */
export const guestGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const router = inject(Router);

  await auth.ready;

  if (!auth.isAuthenticated() || auth.isAnonymous()) {
    return true;
  }

  return router.createUrlTree(['/dashboard']);
};
