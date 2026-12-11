import { Component, EventEmitter, Input, Output } from '@angular/core';

/** Text field matching the design-system "Entry area": 48px, radius 8,
 * #D8E0EB border, helper caption; error state uses #B52A36 border + caption. */
@Component({
  selector: 'app-text-field',
  template: `
    <div class="field">
      <label class="t-label" [for]="inputId">{{ label }}</label>
      <div class="entry" [class.has-error]="!!errorText" [class.disabled]="disabled">
        <input
          [id]="inputId"
          [type]="type"
          [value]="value"
          [placeholder]="hint ?? ''"
          [disabled]="disabled"
          [attr.autocomplete]="autocomplete"
          (input)="onInput($event)"
          (keydown.enter)="submitted.emit()"
        />
      </div>
      @if (errorText || helper) {
        <p class="caption" [class.error]="!!errorText">{{ errorText ?? helper }}</p>
      }
    </div>
  `,
  styles: [`
    .field {
      display: flex;
      flex-direction: column;
    }
    .entry {
      margin-top: 8px;
      height: 48px;
      display: flex;
      align-items: center;
      padding: 0 16px;
      background: var(--color-white);
      border: 1px solid var(--color-border-default);
      border-radius: var(--radius);
    }
    .entry.has-error {
      border-color: var(--color-danger);
    }
    .entry.disabled {
      background: var(--color-neutral-subtle);
    }
    input {
      flex: 1;
      border: none;
      outline: none;
      background: transparent;
      font-family: 'Inter', system-ui, sans-serif;
      font-size: 16px;
      line-height: 24px;
      color: var(--color-text-primary);
      min-width: 0;
    }
    input:disabled {
      color: var(--color-text-secondary);
    }
    input::placeholder {
      color: var(--color-text-secondary);
    }
    .caption {
      margin: 8px 0 0;
      font-family: 'Inter', system-ui, sans-serif;
      font-size: 12px;
      line-height: 16px;
      color: var(--color-text-secondary);
    }
    .caption.error {
      color: var(--color-danger);
    }
  `],
})
export class AppTextFieldComponent {
  @Input({ required: true }) label!: string;
  @Input() hint?: string;
  @Input() helper?: string;
  @Input() errorText?: string | null;
  @Input() type: 'text' | 'email' | 'password' = 'text';
  @Input() disabled = false;
  @Input() autocomplete?: string;
  @Input() value = '';
  @Output() valueChange = new EventEmitter<string>();
  @Output() submitted = new EventEmitter<void>();

  private static nextId = 0;
  readonly inputId = `app-text-field-${AppTextFieldComponent.nextId++}`;

  onInput(event: Event): void {
    this.valueChange.emit((event.target as HTMLInputElement).value);
  }
}
