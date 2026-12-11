import { Component, Input } from '@angular/core';
import { User } from '../../../core/models/user.model';
import { RECENT_USERS } from '../dashboard.data';
import { UserAvatarComponent } from '../../user-management/shared/user-avatar';
import { StatusBadgeComponent } from '../../user-management/shared/status-badge';

/** Recent activity table (Figma: Table/Users, 1536×474). */
@Component({
  selector: 'app-recent-activity',
  imports: [UserAvatarComponent, StatusBadgeComponent],
  template: `
    <section class="card">
      <h2 class="t-heading-3 title">Recent activity</h2>
      @if (isDesktop) {
        <div class="table">
          <div class="table-head">
            <span class="head-cell flex-3">User</span>
            <span class="head-cell flex-2">Role</span>
            <span class="head-cell flex-2">Department</span>
            <span class="head-cell flex-2">Status</span>
            <span class="head-cell flex-2">Last active</span>
          </div>
          @for (user of users; track user.id) {
            <div class="table-row">
              <span class="cell flex-3 user-cell">
                <app-user-avatar [user]="user" [size]="36" />
                <span class="user-meta">
                  <span class="t-label">{{ user.name }}</span>
                  <span class="t-caption">{{ user.email }}</span>
                </span>
              </span>
              <span class="cell flex-2 t-label">{{ user.role }}</span>
              <span class="cell flex-2 t-label">{{ user.department ?? '—' }}</span>
              <span class="cell flex-2"><app-status-badge [status]="user.status" /></span>
              <span class="cell flex-2 t-caption">{{ user.lastActive ?? '—' }}</span>
            </div>
          }
        </div>
      } @else {
        <div class="cards">
          @for (user of users; track user.id) {
            <div class="activity-card">
              <app-user-avatar [user]="user" />
              <span class="user-meta">
                <span class="t-label">{{ user.name }}</span>
                <span class="t-caption">{{ user.email }}</span>
                <span class="card-meta">
                  <app-status-badge [status]="user.status" />
                  <span class="t-caption">{{ user.role }} · {{ user.department ?? '—' }}</span>
                </span>
              </span>
              <span class="t-caption last-active">{{ user.lastActive ?? '—' }}</span>
            </div>
          }
        </div>
      }
    </section>
  `,
  styles: [`
    .card {
      background: var(--color-white);
      border: 1px solid var(--color-border-default);
      border-radius: var(--radius-lg);
      padding: 20px 24px 8px;
    }
    .title {
      margin: 0 0 16px;
    }
    .table-head,
    .table-row {
      display: flex;
      align-items: center;
      padding: 12px 0;
    }
    .table-head {
      border-bottom: 1px solid var(--color-border-default);
    }
    .table-row {
      border-bottom: 1px solid var(--color-border-default);
    }
    .table-row:last-child {
      border-bottom: none;
    }
    .head-cell {
      font-family: 'Inter', system-ui, sans-serif;
      font-size: 12px;
      line-height: 16px;
      font-weight: 600;
      color: var(--color-text-secondary);
    }
    .cell {
      min-width: 0;
    }
    .flex-3 {
      flex: 3;
    }
    .flex-2 {
      flex: 2;
    }
    .user-cell {
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .user-meta {
      display: flex;
      flex-direction: column;
      min-width: 0;
    }
    .user-meta .t-caption {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .cards {
      display: flex;
      flex-direction: column;
      gap: 8px;
      padding: 0 0 8px;
    }
    .activity-card {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 16px;
      background: var(--color-canvas);
      border: 1px solid var(--color-border-default);
      border-radius: var(--radius);
    }
    .card-meta {
      display: flex;
      align-items: center;
      gap: 8px;
      margin-top: 4px;
    }
    .card-meta .t-caption {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .last-active {
      margin-left: auto;
      flex-shrink: 0;
    }
  `],
})
export class RecentActivityComponent {
  @Input() isDesktop = true;
  protected readonly users = RECENT_USERS;
}
