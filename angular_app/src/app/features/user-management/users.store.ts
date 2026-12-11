import { Injectable, computed, inject, signal } from '@angular/core';
import { User } from '../../core/models/user.model';
import { USER_REPOSITORY } from './user.repository';

export type UsersPhase = 'loading' | 'ready' | 'empty' | 'error';

export interface UsersState {
  phase: UsersPhase;
  users: User[];
  query: string;
  roleFilter: string;
  statusFilter: string;
  departmentFilter: string;
  page: number;
  pageSize: number;
  sortNameAsc: boolean;
}

const initialState: UsersState = {
  phase: 'loading',
  users: [],
  query: '',
  roleFilter: 'All',
  statusFilter: 'All',
  departmentFilter: 'All',
  page: 0,
  pageSize: 8,
  sortNameAsc: true,
};

/** Signal-based store mirroring UsersController (Riverpod Notifier). */
@Injectable({ providedIn: 'root' })
export class UsersStore {
  private readonly repo = inject(USER_REPOSITORY);

  readonly state = signal<UsersState>({ ...initialState });

  readonly filtered = computed<User[]>(() => {
    const s = this.state();
    const q = s.query.trim().toLowerCase();
    const list = s.users.filter((u) => {
      if (
        q !== '' &&
        !u.name.toLowerCase().includes(q) &&
        !u.email.toLowerCase().includes(q)
      ) {
        return false;
      }
      if (s.roleFilter !== 'All' && u.role !== s.roleFilter) return false;
      if (s.statusFilter !== 'All' && u.status !== s.statusFilter) return false;
      if (s.departmentFilter !== 'All' && u.department !== s.departmentFilter) {
        return false;
      }
      return true;
    });
    list.sort((a, b) =>
      s.sortNameAsc ? a.name.localeCompare(b.name) : b.name.localeCompare(a.name),
    );
    return list;
  });

  readonly totalPages = computed(() => {
    const count = this.filtered().length;
    const size = this.state().pageSize;
    return count === 0 ? 1 : Math.ceil(count / size);
  });

  readonly pageCount = computed(() => this.filtered().length);

  readonly pageUsers = computed<User[]>(() => {
    const s = this.state();
    const all = this.filtered();
    const start = s.page * s.pageSize;
    if (start >= all.length) return [];
    return all.slice(start, Math.min(start + s.pageSize, all.length));
  });

  async load(): Promise<void> {
    this.state.update((s) => ({ ...s, phase: 'loading' }));
    try {
      const users = await this.repo.listUsers();
      this.state.set({
        ...initialState,
        phase: users.length === 0 ? 'empty' : 'ready',
        users,
      });
    } catch {
      this.state.update((s) => ({ ...s, phase: 'error' }));
    }
  }

  setQuery(query: string): void {
    this.state.update((s) => ({ ...s, query, page: 0 }));
  }

  setRoleFilter(role: string): void {
    this.state.update((s) => ({ ...s, roleFilter: role, page: 0 }));
  }

  setStatusFilter(status: string): void {
    this.state.update((s) => ({ ...s, statusFilter: status, page: 0 }));
  }

  setDepartmentFilter(department: string): void {
    this.state.update((s) => ({ ...s, departmentFilter: department, page: 0 }));
  }

  nextPage(): void {
    this.state.update((s) =>
      s.page < this.totalPages() - 1 ? { ...s, page: s.page + 1 } : s,
    );
  }

  previousPage(): void {
    this.state.update((s) => (s.page > 0 ? { ...s, page: s.page - 1 } : s));
  }

  toggleSort(): void {
    this.state.update((s) => ({ ...s, sortNameAsc: !s.sortNameAsc }));
  }

  /** Remove a user optimistically; used after a confirmed delete. */
  removeUser(id: string): void {
    this.state.update((s) => {
      const remaining = s.users.filter((u) => u.id !== id);
      const next: UsersState = {
        ...s,
        users: remaining,
        phase: remaining.length === 0 ? 'empty' : 'ready',
      };
      const maxPage = this.totalPagesFor(next) - 1;
      if (next.page > maxPage) {
        next.page = Math.max(0, maxPage);
      }
      return next;
    });
  }

  private totalPagesFor(s: UsersState): number {
    const q = s.query.trim().toLowerCase();
    const count = s.users.filter((u) => {
      if (
        q !== '' &&
        !u.name.toLowerCase().includes(q) &&
        !u.email.toLowerCase().includes(q)
      ) {
        return false;
      }
      if (s.roleFilter !== 'All' && u.role !== s.roleFilter) return false;
      if (s.statusFilter !== 'All' && u.status !== s.statusFilter) return false;
      if (s.departmentFilter !== 'All' && u.department !== s.departmentFilter) {
        return false;
      }
      return true;
    }).length;
    return count === 0 ? 1 : Math.ceil(count / s.pageSize);
  }
}
