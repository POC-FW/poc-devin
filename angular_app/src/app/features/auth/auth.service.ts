import { InjectionToken } from '@angular/core';

/**
 * Backend boundary for authentication.
 *
 * PLACEHOLDER: no workspace auth API exists yet (the Java backend exposes no
 * auth endpoints). `SimulatedAuthService` reproduces the designed state
 * machine deterministically so every state is reachable. Replace it with an
 * HttpClient-backed implementation once the API contract is defined.
 */
export abstract class AuthService {
  /** Resolves on success, rejects with `AuthError` on failure. */
  abstract signIn(email: string, password: string): Promise<void>;

  /** Resolves when the reset request is accepted (API never confirms whether
   * the email is registered). */
  abstract requestPasswordReset(email: string): Promise<void>;
}

export class AuthError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AuthError';
  }
}

export const AUTH_SERVICE = new InjectionToken<AuthService>('AuthService');

/** Swap the provider for an HttpClient-backed implementation once the
 * workspace auth API contract is defined. */
export class SimulatedAuthService implements AuthService {
  /** Any credentials succeed except password `wrong`, which exercises the
   * designed error state. */
  signIn(email: string, password: string): Promise<void> {
    return new Promise((resolve, reject) => {
      setTimeout(() => {
        if (password === 'wrong') {
          reject(new AuthError('invalid-credentials'));
        } else {
          resolve();
        }
      }, 1400);
    });
  }

  requestPasswordReset(email: string): Promise<void> {
    return new Promise((resolve, reject) => {
      setTimeout(() => {
        if (email.includes('fail')) {
          reject(new AuthError('send-failed'));
        } else {
          resolve();
        }
      }, 1400);
    });
  }
}


