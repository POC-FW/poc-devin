import { Component, EventEmitter, Input, Output } from '@angular/core';

type ButtonVariant = 'primary' | 'ghost' | 'outline';

/** Design-system button. Primary is 48px high, radius 8, #245CDA.
 * Ghost and outline are text/quiet variants used for secondary actions. */
@Component({
  selector: 'app-button',
  template: `
    <button
      class="app-button"
      [class.primary]="variant === 'primary'"
      [class.ghost]="variant === 'ghost'"
      [class.outline]="variant === 'outline'"
      [class.compact]="compact"
      [disabled]="disabled || !enabled"
      (click)="pressed.emit()"
    >
      {{ label }}
    </button>
  `,
  styles: [`
    .app-button {
      display: flex;
      align-items: center;
      justify-content: center;
      width: 100%;
      height: 48px;
      padding: 0 24px;
      border: none;
      border-radius: var(--radius);
      font-family: 'Inter', system-ui, sans-serif;
      font-size: 14px;
      line-height: 24px;
      font-weight: 500;
      cursor: pointer;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .app-button:disabled {
      background: var(--color-neutral-subtle);
      color: var(--color-text-secondary);
      cursor: default;
    }
    .app-button.primary {
      background: var(--color-action-default);
      color: var(--color-white);
    }
    .app-button.primary:not(:disabled):hover {
      background: var(--color-action-hover);
    }
    .app-button.outline {
      background: var(--color-white);
      color: var(--color-text-primary);
      border: 1px solid var(--color-border-strong);
      height: 40px;
    }
    .app-button.ghost {
      background: transparent;
      color: var(--color-action-default);
      height: 40px;
    }
    .app-button.compact {
      width: auto;
      height: 40px;
      padding: 0 16px;
    }
  `],
})
export class AppButtonComponent {
  @Input({ required: true }) label!: string;
  @Input() variant: ButtonVariant = 'primary';
  @Input() enabled = true;
  @Input() disabled = false;
  /** Compact mode for header actions (auto width, 40px). */
  @Input() compact = false;
  @Output() pressed = new EventEmitter<void>();
}
