import { Injectable, inject, signal } from '@angular/core';
import { AUTH_SERVICE, AuthError } from '../auth.service';

export type ForgotPhase = 'ready' | 'submitting' | 'error' | 'success';

export interface ForgotPasswordState {
  phase: ForgotPhase;
  emailError: string | null;
  submittedEmail: string | null;
}

const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

/** Signal-based store mirroring ForgotPasswordController. */
@Injectable({ providedIn: 'root' })
export class ForgotPasswordStore {
  private readonly auth = inject(AUTH_SERVICE);

  readonly state = signal<ForgotPasswordState>({
    phase: 'ready',
    emailError: null,
    submittedEmail: null,
  });

  readonly phase = () => this.state().phase;

  reset(): void {
    this.state.set({ phase: 'ready', emailError: null, submittedEmail: null });
  }

  clearEmailError(): void {
    const s = this.state();
    if (s.phase === 'ready' && s.emailError) {
      this.state.set({ ...s, emailError: null });
    }
  }

  async submit(email: string): Promise<void> {
    const trimmed = email.trim();
    if (trimmed === '' || !EMAIL_PATTERN.test(trimmed)) {
      this.state.set({ ...this.state(), emailError: 'Enter a valid email address.' });
      return;
    }

    this.state.set({ phase: 'submitting', emailError: null, submittedEmail: null });
    try {
      await this.auth.requestPasswordReset(trimmed);
      this.state.set({ phase: 'success', emailError: null, submittedEmail: trimmed });
    } catch (e) {
      if (e instanceof AuthError) {
        this.state.set({ phase: 'error', emailError: null, submittedEmail: trimmed });
      } else {
        throw e;
      }
    }
  }
}
