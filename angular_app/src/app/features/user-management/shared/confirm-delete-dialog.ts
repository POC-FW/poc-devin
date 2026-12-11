import { Component, EventEmitter, Input, Output } from '@angular/core';

/** Delete confirmation dialog. Emits `confirmed` when the user confirms. */
@Component({
  selector: 'app-confirm-delete-dialog',
  template: `
    @if (visible) {
      <div class="overlay" (click)="cancel.emit()">
        <div class="dialog" (click)="$event.stopPropagation()">
          <h2 class="t-heading-3">{{ title }}</h2>
          <p class="t-body message">{{ message }}</p>
          <div class="actions">
            <button type="button" class="action cancel" (click)="cancel.emit()">Cancel</button>
            <button type="button" class="action delete" (click)="confirmed.emit()">
              {{ confirmLabel }}
            </button>
          </div>
        </div>
      </div>
    }
  `,
  styles: [`
    .overlay {
      position: fixed;
      inset: 0;
      background: rgba(20, 34, 56, 0.4);
      display: flex;
      align-items: center;
      justify-content: center;
      z-index: 1000;
    }
    .dialog {
      width: 100%;
      max-width: 420px;
      margin: 24px;
      padding: 24px;
      background: var(--color-white);
      border-radius: var(--radius);
      box-shadow: 0 12px 32px rgba(20, 34, 56, 0.2);
    }
    .message {
      margin: 16px 0 0;
      color: var(--color-text-secondary);
    }
    .actions {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
      margin-top: 24px;
    }
    .action {
      height: 40px;
      padding: 0 16px;
      border: none;
      border-radius: var(--radius);
      background: none;
      font-family: 'Inter', system-ui, sans-serif;
      font-size: 14px;
      line-height: 24px;
      font-weight: 500;
      cursor: pointer;
    }
    .cancel {
      color: var(--color-text-secondary);
    }
    .delete {
      color: var(--color-danger);
    }
  `],
})
export class ConfirmDeleteDialogComponent {
  @Input() visible = false;
  @Input() title = 'Delete user?';
  @Input() message = '';
  @Input() confirmLabel = 'Delete';
  @Output() confirmed = new EventEmitter<void>();
  @Output() cancel = new EventEmitter<void>();
}
