import { Component, inject } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { Router } from '@angular/router';
import { AuthScaffoldComponent } from '../shared/auth-scaffold';
import { EditorialContent } from '../shared/editorial-panel';
import { AppTextFieldComponent } from '../shared/app-text-field';
import { AppButtonComponent } from '../shared/app-button';
import { AlertBannerComponent } from '../shared/alert-banner';
import { IndeterminateProgressComponent } from '../shared/indeterminate-progress';
import { LoginStore } from './login.store';

@Component({
  selector: 'app-login',
  imports: [
    NgTemplateOutlet,
    AuthScaffoldComponent,
    AppTextFieldComponent,
    AppButtonComponent,
    AlertBannerComponent,
    IndeterminateProgressComponent,
  ],
  templateUrl: './login.component.html',
  styleUrl: './login.component.scss',
})
export class LoginComponent {
  protected readonly store = inject(LoginStore);
  private readonly router = inject(Router);

  protected readonly editorial: EditorialContent = {
    headingLines: ['Your team.', 'One workspace.'],
    body: 'The people, permissions and everyday work that move your team forward. All in one place.',
    overline: 'MAKE ROOM FOR BETTER WORK',
    guidance: [
      'Bring your team together',
      'See what matters',
      'Keep work moving',
    ],
  };

  protected email = '';
  protected password = '';
  protected passwordType: 'password' | 'text' = 'password';
  protected keepSignedIn = false;

  protected get phase() {
    return this.store.phase();
  }

  protected async submit(): Promise<void> {
    await this.store.submit(this.email, this.password);
  }

  protected clearFieldErrors(): void {
    this.store.resetFieldErrors();
  }

  protected togglePassword(): void {
    this.passwordType = this.passwordType === 'password' ? 'text' : 'password';
  }

  protected goForgotPassword(): void {
    void this.router.navigate(['/forgot-password']);
  }

  protected goDashboard(): void {
    void this.router.navigate(['/dashboard']);
  }

  protected useDifferentAccount(): void {
    this.email = '';
    this.password = '';
    this.store.reset();
  }
}
