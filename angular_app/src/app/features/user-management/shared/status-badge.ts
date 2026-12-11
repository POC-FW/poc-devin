import { Component, Input } from '@angular/core';

/** Status pill: active (success), invited (neutral), suspended (danger). */
@Component({
  selector: 'app-status-badge',
  template: `<span class="badge" [class]="'badge ' + tone()">{{ label() }}</span>`,
  styles: [`
    .badge {
      display: inline-block;
      padding: 4px 10px;
      border-radius: 999px;
      font-family: 'Inter', system-ui, sans-serif;
      font-size: 12px;
      line-height: 16px;
      font-weight: 600;
      white-space: nowrap;
    }
    .badge.active {
      background: var(--color-success-subtle);
      color: var(--color-success);
    }
    .badge.suspended {
      background: var(--color-danger-subtle);
      color: var(--color-danger);
    }
    .badge.invited {
      background: var(--color-neutral-subtle);
      color: var(--color-text-secondary);
    }
  `],
})
export class StatusBadgeComponent {
  @Input({ required: true }) status!: string;

  tone(): string {
    return this.status === 'active' || this.status === 'suspended'
      ? this.status
      : 'invited';
  }

  label(): string {
    const s = this.status || '';
    return s.charAt(0).toUpperCase() + s.slice(1);
  }
}
