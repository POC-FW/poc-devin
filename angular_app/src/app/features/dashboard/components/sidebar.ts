import { Component } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { UserAvatarComponent } from '../../user-management/shared/user-avatar';
import { User } from '../../../core/models/user.model';

interface NavItem {
  icon: string;
  label: string;
  route: string | null;
}

const NAV_ITEMS: NavItem[] = [
  { icon: 'dashboard', label: 'Overview', route: '/dashboard' },
  { icon: 'group', label: 'User management', route: '/users' },
  { icon: 'description', label: 'Reports', route: null },
  { icon: 'settings', label: 'Settings', route: null },
];

const CURRENT_USER: User = {
  id: 'me',
  name: 'Jordan Lee',
  email: 'jordan.lee@company.com',
  role: 'Admin',
  status: 'active',
};

/** Sidebar (Figma: Navigation/Sidebar, 320 wide). */
@Component({
  selector: 'app-sidebar',
  imports: [NgTemplateOutlet, RouterLink, RouterLinkActive, UserAvatarComponent],
  template: `
    <nav class="sidebar">
      <div class="brand">
        <span class="logo">W</span>
        <span class="t-heading-3">Workspace</span>
      </div>
      <div class="divider"></div>
      <div class="nav-items">
        @for (item of items; track item.label) {
          @if (item.route) {
            <a
              class="nav-item"
              [routerLink]="item.route"
              routerLinkActive="active"
              [routerLinkActiveOptions]="{ exact: item.route === '/dashboard' }"
            >
              <ng-container *ngTemplateOutlet="navIcon; context: { $implicit: item.icon }" />
              <span class="t-label">{{ item.label }}</span>
            </a>
          } @else {
            <span class="nav-item disabled">
              <ng-container *ngTemplateOutlet="navIcon; context: { $implicit: item.icon }" />
              <span class="t-label">{{ item.label }}</span>
            </span>
          }
        }
      </div>
      <div class="spacer"></div>
      <div class="divider"></div>
      <div class="user-card">
        <app-user-avatar [user]="currentUser" [size]="36" />
        <div class="user-meta">
          <span class="t-label">Jordan Lee</span>
          <span class="t-caption">Workspace administrator</span>
        </div>
      </div>
    </nav>

    <ng-template #navIcon let-icon>
      <svg viewBox="0 0 20 20" width="20" height="20" fill="none" aria-hidden="true">
        @switch (icon) {
          @case ('dashboard') {
            <path d="M3 9.5L10 3l7 6.5V17a1 1 0 01-1 1h-4v-5H8v5H4a1 1 0 01-1-1V9.5z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>
          }
          @case ('group') {
            <circle cx="7" cy="7" r="3" stroke="currentColor" stroke-width="1.5"/>
            <path d="M2 17c0-2.8 2.2-5 5-5s5 2.2 5 5M13 5a3 3 0 010 6M15.5 12.5c1.4.7 2.5 2 2.5 4.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
          }
          @case ('description') {
            <path d="M5 3h10a1 1 0 011 1v12a1 1 0 01-1 1H5a1 1 0 01-1-1V4a1 1 0 011-1zM7.5 8h5M7.5 11.5h5M7.5 15h3" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
          }
          @case ('settings') {
            <circle cx="10" cy="10" r="2.5" stroke="currentColor" stroke-width="1.5"/>
            <path d="M10 2.5v2M10 15.5v2M2.5 10h2M15.5 10h2M4.7 4.7l1.4 1.4M13.9 13.9l1.4 1.4M4.7 15.3l1.4-1.4M13.9 6.1l1.4-1.4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
          }
        }
      </svg>
    </ng-template>
  `,
  styles: [`
    .sidebar {
      width: 320px;
      height: 100%;
      display: flex;
      flex-direction: column;
      background: var(--color-white);
      padding: 24px 12px 8px;
    }
    .brand {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 0 12px 16px;
    }
    .logo {
      width: 36px;
      height: 36px;
      display: flex;
      align-items: center;
      justify-content: center;
      background: var(--color-action-default);
      border-radius: var(--radius);
      color: var(--color-white);
      font-weight: 700;
      font-size: 16px;
    }
    .divider {
      height: 1px;
      background: var(--color-border-default);
      margin: 0 12px;
    }
    .nav-items {
      display: flex;
      flex-direction: column;
      gap: 2px;
      padding-top: 16px;
    }
    .nav-item {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 12px;
      border-radius: var(--radius);
      color: var(--color-text-secondary);
      text-decoration: none;
    }
    .nav-item:hover {
      background: var(--color-neutral-subtle);
    }
    .nav-item.active {
      background: var(--color-action-subtle);
      color: var(--color-action-default);
    }
    .nav-item.active .t-label {
      color: var(--color-action-default);
      font-weight: 600;
    }
    .nav-item.disabled {
      opacity: 0.6;
      cursor: default;
    }
    .nav-item.disabled:hover {
      background: transparent;
    }
    .spacer {
      flex: 1;
    }
    .user-card {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 8px 12px;
    }
    .user-meta {
      display: flex;
      flex-direction: column;
      min-width: 0;
    }
  `],
})
export class SidebarComponent {
  protected readonly items = NAV_ITEMS;
  protected readonly currentUser = CURRENT_USER;
}
