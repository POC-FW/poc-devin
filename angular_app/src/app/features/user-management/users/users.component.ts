import { Component, HostListener, OnInit, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { User } from '../../../core/models/user.model';
import { UsersStore, UsersState } from '../users.store';
import { UserAvatarComponent } from '../shared/user-avatar';
import { StatusBadgeComponent } from '../shared/status-badge';

const ROLES = ['All', 'Admin', 'Manager', 'Member', 'Viewer'];
const STATUSES = ['All', 'active', 'invited', 'suspended'];
const DEPARTMENTS = [
  'All',
  'Engineering',
  'Design',
  'Product',
  'Sales',
  'Marketing',
  'Operations',
];

@Component({
  selector: 'app-users',
  imports: [
    FormsModule,
    UserAvatarComponent,
    StatusBadgeComponent,
  ],
  templateUrl: './users.component.html',
  styleUrl: './users.component.scss',
})
export class UsersComponent implements OnInit {
  protected readonly store = inject(UsersStore);
  private readonly router = inject(Router);

  protected readonly roles = ROLES;
  protected readonly statuses = STATUSES;
  protected readonly departments = DEPARTMENTS;

  protected readonly isDesktop = signal(
    typeof window !== 'undefined' && window.innerWidth >= 840,
  );

  protected query = '';

  ngOnInit(): void {
    void this.store.load();
  }

  @HostListener('window:resize')
  onResize(): void {
    this.isDesktop.set(window.innerWidth >= 840);
  }

  protected get state(): UsersState {
    return this.store.state();
  }

  protected onQueryInput(value: string): void {
    this.store.setQuery(value);
  }

  protected openUser(user: User): void {
    void this.router.navigate(['/users', user.id]);
  }

  protected addUser(): void {
    void this.router.navigate(['/users/new']);
  }

  protected trackById(_: number, user: User): string {
    return user.id;
  }
}
