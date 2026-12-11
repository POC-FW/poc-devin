import { TestBed } from '@angular/core/testing';
import { UsersStore } from './users.store';
import { USER_REPOSITORY, UserRepository, UserInput } from './user.repository';
import { User } from '../../core/models/user.model';

class FakeUserRepository implements UserRepository {
  users: User[] = [
    { id: '1', name: 'Alice', email: 'alice@x.com', role: 'Admin', status: 'active', department: 'Engineering' },
    { id: '2', name: 'Bob', email: 'bob@x.com', role: 'Member', status: 'invited', department: 'Design' },
    { id: '3', name: 'Cara', email: 'cara@x.com', role: 'Viewer', status: 'suspended', department: 'Sales' },
  ];

  listUsers(): Promise<User[]> {
    return Promise.resolve(this.users.map((u) => ({ ...u })));
  }
  getUser(id: string): Promise<User | null> {
    return Promise.resolve(this.users.find((u) => u.id === id) ?? null);
  }
  createUser(input: UserInput): Promise<User> {
    const u: User = { id: '9', ...input, status: 'invited' };
    this.users.push(u);
    return Promise.resolve(u);
  }
  updateUser(id: string, input: UserInput): Promise<User> {
    const u: User = { id, ...input, status: 'active' };
    this.users = this.users.map((x) => (x.id === id ? u : x));
    return Promise.resolve(u);
  }
  deleteUser(id: string): Promise<void> {
    this.users = this.users.filter((u) => u.id !== id);
    return Promise.resolve();
  }
}

describe('UsersStore', () => {
  let store: UsersStore;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [{ provide: USER_REPOSITORY, useClass: FakeUserRepository }],
    });
    store = TestBed.inject(UsersStore);
    await store.load();
  });

  it('loads users into ready phase', () => {
    expect(store.state().phase).toBe('ready');
    expect(store.state().users.length).toBe(3);
  });

  it('filters by query', () => {
    store.setQuery('alice');
    expect(store.filtered().map((u) => u.name)).toEqual(['Alice']);
  });

  it('filters by role and status', () => {
    store.setRoleFilter('Member');
    expect(store.filtered().map((u) => u.name)).toEqual(['Bob']);
    store.setStatusFilter('suspended');
    expect(store.filtered().length).toBe(0);
  });

  it('sorts by name descending when toggled', () => {
    store.toggleSort();
    expect(store.filtered()[0].name).toBe('Cara');
  });

  it('paginates results', () => {
    store.state.update((s) => ({ ...s, pageSize: 2 }));
    expect(store.totalPages()).toBe(2);
    expect(store.pageUsers().length).toBe(2);
    store.nextPage();
    expect(store.pageUsers().map((u) => u.name)).toEqual(['Cara']);
    store.nextPage(); // at last page — no-op
    expect(store.state().page).toBe(1);
  });

  it('removeUser drops the user and updates phase', () => {
    store.removeUser('2');
    expect(store.state().users.length).toBe(2);
    store.removeUser('1');
    store.removeUser('3');
    expect(store.state().phase).toBe('empty');
  });
});
