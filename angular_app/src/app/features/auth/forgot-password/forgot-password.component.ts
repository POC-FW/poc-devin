import { Component, inject } from '@angular/core';
import { Location } from '@angular/common';
import { AuthScaffoldComponent } from '../shared/auth-scaffold';
import { EditorialContent } from '../shared/editorial-panel';
import { AppTextFieldComponent } from '../shared/app-text-field';
import { AppButtonComponent } from '../shared/app-button';
import { AlertBannerComponent } from '../shared/alert-banner';
import { IndeterminateProgressComponent } from '../shared/indeterminate-progress';
import { ForgotPasswordStore } from './forgot-password.store';

@Component({
  selector: 'app-forgot-password',
  imports: [
    AuthScaffoldComponent,
    AppTextFieldComponent,
    AppButtonComponent,
    AlertBannerComponent,
    IndeterminateProgressComponent,
  ],
  templateUrl: './forgot-password.component.html',
  styleUrl: './forgot-password.component.scss',
})
export class ForgotPasswordComponent {
  protected readonly store = inject(ForgotPasswordStore);
  private readonly location = inject(Location);

  protected readonly editorial: EditorialContent = {
    headingLines: ['A fresh start.', 'Same workspace.'],
    body: 'A forgotten password shouldn’t slow you down. We’ll help you get back to your team.',
    overline: 'BACK IN THREE SIMPLE STEPS',
    guidance: [
      'Request a reset link',
      'Check your email',
      'Choose a new password',
    ],
  };

  protected email = '';

  protected get phase() {
    return this.store.phase();
  }

  protected get submittedEmail(): string {
    return this.store.state().submittedEmail ?? this.email.trim();
  }

  protected async submit(): Promise<void> {
    await this.store.submit(this.email);
  }

  protected backToSignIn(): void {
    this.location.back();
  }
}
