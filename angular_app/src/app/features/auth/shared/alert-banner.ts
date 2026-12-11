import { Component, Input } from '@angular/core';

type AlertTone = 'danger' | 'success';

/** Inline alert banner from the design system ("We couldn't sign you in",
 * "Sign-in complete", "Request received", ...). */
@Component({
  selector: 'app-alert-banner',
  template: `
    <div class="banner" [class.danger]="tone === 'danger'" [class.success]="tone === 'success'">
      <p class="title">{{ title }}</p>
      <p class="body">{{ body }}</p>
    </div>
  `,
  styles: [`
    .banner {
      width: 100%;
      padding: 24px;
      border-radius: var(--radius);
    }
    .banner.danger {
      background: var(--color-danger-subtle);
    }
    .banner.success {
      background: var(--color-success-subtle);
    }
    .title {
      margin: 0;
      font-family: 'Inter', system-ui, sans-serif;
      font-size: 16px;
      line-height: 24px;
      font-weight: 600;
    }
    .body {
      margin: 8px 0 0;
      font-family: 'Inter', system-ui, sans-serif;
      font-size: 16px;
      line-height: 24px;
      font-weight: 400;
    }
    .danger .title,
    .danger .body {
      color: var(--color-danger);
    }
    .success .title,
    .success .body {
      color: var(--color-success);
    }
  `],
})
export class AlertBannerComponent {
  @Input({ required: true }) title!: string;
  @Input({ required: true }) body!: string;
  @Input({ required: true }) tone!: AlertTone;
}
