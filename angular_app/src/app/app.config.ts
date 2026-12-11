import {
  ApplicationConfig,
  provideBrowserGlobalErrorListeners,
  provideZoneChangeDetection,
} from '@angular/core';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';

import { routes } from './app.routes';
import { AUTH_SERVICE, SimulatedAuthService } from './features/auth/auth.service';
import {
  USER_REPOSITORY,
  SimulatedUserRepository,
} from './features/user-management/user.repository';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideRouter(routes),
    provideHttpClient(),
    // PLACEHOLDER boundaries: swap for real API-backed implementations.
    { provide: AUTH_SERVICE, useClass: SimulatedAuthService },
    { provide: USER_REPOSITORY, useClass: SimulatedUserRepository },
  ],
};
