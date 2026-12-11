import { Component, Input } from '@angular/core';
import { User, userInitials } from '../../../core/models/user.model';

/** Circular avatar with user initials. */
@Component({
  selector: 'app-user-avatar',
  template: `<span class="avatar" [style.width.px]="size" [style.height.px]="size" [style.font-size.px]="size * 0.5">{{ initials() }}</span>`,
  styles: [`
    .avatar {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      border-radius: 999px;
      background: var(--color-action-subtle);
      color: var(--color-action-default);
      font-family: 'Inter', system-ui, sans-serif;
      font-weight: 500;
    }
  `],
})
export class UserAvatarComponent {
  @Input({ required: true }) user!: User;
  /** Diameter in px (Flutter used radius; 36 ≈ radius 18). */
  @Input() size = 36;

  initials(): string {
    return userInitials(this.user);
  }
}
