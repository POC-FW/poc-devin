import { Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { User } from '../../../core/models/user.model';
import { USER_REPOSITORY } from '../user.repository';
import { UsersStore } from '../users.store';
import { UserAvatarComponent } from '../shared/user-avatar';
import { StatusBadgeComponent } from '../shared/status-badge';
import { ConfirmDeleteDialogComponent } from '../shared/confirm-delete-dialog';

type DetailPhase = 'loading' | 'ready' | 'error' | 'not-found';

@Component({
  selector: 'app-user-detail',
  imports: [
    UserAvatarComponent,
    StatusBadgeComponent,
    ConfirmDeleteDialogComponent,
  ],
  templateUrl: './user-detail.component.html',
  styleUrl: './user-detail.component.scss',
})
export class UserDetailComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly repo = inject(USER_REPOSITORY);
  private readonly usersStore = inject(UsersStore);

  protected readonly phase = signal<DetailPhase>('loading');
  protected readonly user = signal<User | null>(null);
  protected readonly showDeleteDialog = signal(false);

  protected userId = '';

  async ngOnInit(): Promise<void> {
    this.userId = this.route.snapshot.paramMap.get('id') ?? '';
    try {
      const user = await this.repo.getUser(this.userId);
      if (user) {
        this.user.set(user);
        this.phase.set('ready');
      } else {
        this.phase.set('not-found');
      }
    } catch {
      this.phase.set('error');
    }
  }

  protected editUser(): void {
    void this.router.navigate(['/users', this.userId, 'edit']);
  }

  protected askDelete(): void {
    this.showDeleteDialog.set(true);
  }

  protected cancelDelete(): void {
    this.showDeleteDialog.set(false);
  }

  protected async confirmDelete(): Promise<void> {
    this.showDeleteDialog.set(false);
    const current = this.user();
    if (!current) return;
    await this.repo.deleteUser(current.id);
    this.usersStore.removeUser(current.id);
    void this.router.navigate(['/users']);
  }

  protected back(): void {
    void this.router.navigate(['/users']);
  }
}
