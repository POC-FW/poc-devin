import { Injectable, inject, signal } from '@angular/core';
import { AUTH_SERVICE, AuthError } from '../auth.service';

export type LoginPhase = 'ready' | 'submitting' | 'error' | 'success';

export interface LoginState {
  phase: LoginPhase;
  emailError: string | null;
  passwordError: string | null;
}

const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

/** Signal-based store mirroring LoginController (Riverpod Notifier). */
@Injectable({ providedIn: 'root' })
export class LoginStore {
  private readonly auth = inject(AUTH_SERVICE);

  readonly state = signal<LoginState>({
    phase: 'ready',
    emailError: null,
    passwordError: null,
  });

  readonly phase = () => this.state().phase;

  reset(): void {
    this.state.set({ phase: 'ready', emailError: null, passwordError: null });
  }

  resetFieldErrors(): void {
    const s = this.state();
    if (s.phase === 'ready' && (s.emailError || s.passwordError)) {
      this.state.set({ ...s, emailError: null, passwordError: null });
    }
  }

  async submit(email: string, password: string): Promise<void> {
    const trimmed = email.trim();
    const emailError =
      trimmed === '' || !EMAIL_PATTERN.test(trimmed)
        ? 'Enter a valid email address.'
        : null;
    const passwordError = password === '' ? 'Enter your password.' : null;

    if (emailError || passwordError) {
      this.state.set({
        phase: 'ready',
        emailError,
        passwordError,
      });
      return;
    }

    this.state.set({ phase: 'submitting', emailError: null, passwordError: null });
    try {
      await this.auth.signIn(trimmed, password);
      this.state.set({ phase: 'success', emailError: null, passwordError: null });
    } catch (e) {
      if (e instanceof AuthError) {
        this.state.set({ phase: 'error', emailError: null, passwordError: null });
      } else {
        throw e;
      }
    }
  }
}
