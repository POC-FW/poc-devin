import { Component, EventEmitter, Input, Output, inject } from '@angular/core';
import { Router } from '@angular/router';
import { UserAvatarComponent } from '../../user-management/shared/user-avatar';
import { User } from '../../../core/models/user.model';
import { NOTIFICATIONS } from '../dashboard.data';

const CURRENT_USER: User = {
  id: 'me',
  name: 'Jordan Lee',
  email: 'jordan.lee@company.com',
  role: 'Admin',
  status: 'active',
};

export type OpenMenu = 'notifications' | 'profile' | null;

/** Top navigation (Figma: Navigation/Top bar, 80 high). */
@Component({
  selector: 'app-topbar',
  imports: [UserAvatarComponent],
  template: `
    <header class="topbar">
      <button type="button" class="icon-btn hamburger" (click)="menu.emit()" aria-label="Open menu">
        <svg viewBox="0 0 20 20" width="22" height="22" fill="none" aria-hidden="true">
          <path d="M3 5h14M3 10h14M3 15h14" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
        </svg>
      </button>
      <div class="search">
        <svg viewBox="0 0 20 20" width="20" height="20" fill="none" aria-hidden="true">
          <circle cx="9" cy="9" r="6" stroke="currentColor" stroke-width="1.6"/>
          <path d="M13.5 13.5L17 17" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
        </svg>
        <input type="search" placeholder="Search…" />
      </div>
      <div class="actions">
        <button
          type="button"
          class="menu-btn"
          [class.open]="openMenu === 'notifications'"
          (click)="toggle('notifications')"
          aria-label="Notifications"
        >
          <svg viewBox="0 0 20 20" width="22" height="22" fill="none" aria-hidden="true">
            <path d="M10 3a5 5 0 00-5 5v3l-1.5 2.5h13L15 11V8a5 5 0 00-5-5zM8 16a2 2 0 004 0" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
          <span class="badge">3</span>
        </button>
        <button
          type="button"
          class="menu-btn profile-btn"
          [class.open]="openMenu === 'profile'"
          (click)="toggle('profile')"
          aria-label="Profile"
        >
          <app-user-avatar [user]="currentUser" [size]="28" />
        </button>
      </div>

      @if (openMenu === 'notifications') {
        <div class="dropdown notifications">
          <div class="dropdown-head">
            <span class="t-heading-3">Notifications</span>
            <span class="count-pill t-caption">3 new</span>
          </div>
          <div class="dropdown-divider"></div>
          <div class="dropdown-list">
            @for (n of notifications; track n.title) {
              <div class="notification">
                <p class="t-label">{{ n.title }}</p>
                <p class="t-caption">{{ n.body }}</p>
                <p class="t-caption time">{{ n.time }}</p>
              </div>
            }
          </div>
          <div class="dropdown-divider"></div>
          <div class="dropdown-foot">
            <button type="button" class="link-btn">Mark all as read</button>
            <button type="button" class="link-btn">View all notifications →</button>
          </div>
        </div>
      }

      @if (openMenu === 'profile') {
        <div class="dropdown profile">
          <div class="dropdown-head profile-head">
            <p class="t-heading-3">Jordan Lee</p>
            <p class="t-body email">jordan.lee@company.com</p>
            <p class="t-caption">Workspace administrator</p>
          </div>
          <div class="dropdown-divider"></div>
          @for (item of profileItems; track item) {
            <button type="button" class="menu-item">
              <span class="t-label">{{ item }}</span>
              <span class="chevron">›</span>
            </button>
          }
          <div class="dropdown-divider"></div>
          <button type="button" class="menu-item danger" (click)="signOut()">
            <span class="t-label">Sign out</span>
          </button>
        </div>
      }
    </header>
  `,
  styles: [`
    .topbar {
      position: relative;
      height: 80px;
      flex-shrink: 0;
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 0 16px;
      background: var(--color-white);
      border-bottom: 1px solid var(--color-border-default);
    }
    @media (min-width: 840px) {
      .topbar {
        padding: 0 32px;
      }
      .hamburger {
        display: none;
      }
    }
    .icon-btn {
      width: 44px;
      height: 44px;
      display: flex;
      align-items: center;
      justify-content: center;
      background: none;
      border: none;
      border-radius: var(--radius);
      color: var(--color-text-primary);
      cursor: pointer;
    }
    .icon-btn:hover {
      background: var(--color-neutral-subtle);
    }
    .search {
      flex: 1;
      max-width: 420px;
      display: flex;
      align-items: center;
      gap: 8px;
      height: 48px;
      padding: 0 16px;
      background: var(--color-canvas);
      border: 1px solid var(--color-border-default);
      border-radius: var(--radius);
      color: var(--color-text-secondary);
    }
    .search input {
      flex: 1;
      border: none;
      outline: none;
      background: transparent;
      font-family: 'Inter', system-ui, sans-serif;
      font-size: 16px;
      color: var(--color-text-primary);
      min-width: 0;
    }
    .search input::placeholder {
      color: var(--color-text-secondary);
    }
    .actions {
      margin-left: auto;
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .menu-btn {
      position: relative;
      width: 44px;
      height: 44px;
      display: flex;
      align-items: center;
      justify-content: center;
      background: none;
      border: 1px solid transparent;
      border-radius: var(--radius);
      color: var(--color-text-primary);
      cursor: pointer;
    }
    .menu-btn:hover,
    .menu-btn.open {
      background: var(--color-action-subtle);
      border-color: var(--color-action-default);
    }
    .badge {
      position: absolute;
      top: 6px;
      right: 6px;
      min-width: 16px;
      height: 16px;
      padding: 0 5px;
      display: flex;
      align-items: center;
      justify-content: center;
      background: var(--color-danger);
      border-radius: 999px;
      color: var(--color-white);
      font-size: 10px;
      font-weight: 600;
      line-height: 1;
    }
    .dropdown {
      position: absolute;
      top: 88px;
      right: 24px;
      width: 360px;
      max-height: 480px;
      overflow-y: auto;
      background: var(--color-white);
      border: 1px solid var(--color-border-default);
      border-radius: 12px;
      box-shadow: 0 12px 32px rgba(20, 34, 56, 0.16);
      z-index: 100;
    }
    .dropdown-head {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 20px 24px 0;
    }
    .profile-head {
      flex-direction: column;
      align-items: flex-start;
      gap: 4px;
    }
    .profile-head .email {
      margin: 0;
      color: var(--color-text-secondary);
    }
    .count-pill {
      padding: 2px 8px;
      background: var(--color-action-subtle);
      border-radius: 999px;
      color: var(--color-action-default);
      font-weight: 600;
    }
    .dropdown-divider {
      height: 1px;
      background: var(--color-border-default);
      margin: 16px 24px;
    }
    .dropdown-list {
      padding: 0 24px;
      display: flex;
      flex-direction: column;
      gap: 24px;
    }
    .notification .time {
      margin: 4px 0 0;
    }
    .notification .t-label,
    .notification .t-caption {
      margin: 0;
    }
    .notification .t-caption {
      margin-top: 4px;
    }
    .dropdown-foot {
      display: flex;
      justify-content: space-between;
      padding: 0 24px 16px;
    }
    .link-btn {
      background: none;
      border: none;
      padding: 0;
      font-family: 'Inter', system-ui, sans-serif;
      font-size: 14px;
      font-weight: 500;
      color: var(--color-action-default);
      cursor: pointer;
    }
    .menu-item {
      display: flex;
      align-items: center;
      justify-content: space-between;
      width: 100%;
      padding: 12px 24px;
      background: none;
      border: none;
      text-align: left;
      cursor: pointer;
    }
    .menu-item:hover {
      background: var(--color-canvas);
    }
    .menu-item .chevron {
      color: var(--color-text-secondary);
      font-size: 18px;
    }
    .menu-item.danger .t-label {
      color: var(--color-danger);
    }
  `],
})
export class TopbarComponent {
  private readonly router = inject(Router);

  @Input({ required: true }) openMenu!: OpenMenu;
  @Input() isDesktop = true;
  @Output() menu = new EventEmitter<void>();
  @Output() toggleMenu = new EventEmitter<Exclude<OpenMenu, null>>();

  protected readonly notifications = NOTIFICATIONS;
  protected readonly profileItems = [
    'My profile',
    'Account settings',
    'Workspace settings',
    'Help & support',
  ];
  protected readonly currentUser = CURRENT_USER;

  protected toggle(which: Exclude<OpenMenu, null>): void {
    this.toggleMenu.emit(which);
  }

  protected signOut(): void {
    this.toggleMenu.emit('profile'); // close
    void this.router.navigate(['/login']);
  }
}
