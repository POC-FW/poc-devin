import { InjectionToken } from '@angular/core';
import { User } from '../../core/models/user.model';

/**
 * Backend boundary for user management.
 *
 * PLACEHOLDER: no user-management API exists yet. `SimulatedUserRepository`
 * serves deterministic in-memory data so every designed state (list, search,
 * filters, pagination, empty, detail, add/edit, delete) is reachable.
 * Replace with an HttpClient-backed implementation once the API contract
 * exists.
 */
export abstract class UserRepository {
  abstract listUsers(): Promise<User[]>;
  abstract getUser(id: string): Promise<User | null>;
  abstract createUser(input: UserInput): Promise<User>;
  abstract updateUser(id: string, input: UserInput): Promise<User>;
  abstract deleteUser(id: string): Promise<void>;
}

export interface UserInput {
  name: string;
  email: string;
  role: string;
  department: string;
}

export const USER_REPOSITORY = new InjectionToken<UserRepository>('UserRepository');

export class SimulatedUserRepository implements UserRepository {
  private users: User[] = seedUsers().map((u) => ({ ...u }));
  private nextId = 100;

  listUsers(): Promise<User[]> {
    return delay(400).then(() => this.users.map((u) => ({ ...u })));
  }

  getUser(id: string): Promise<User | null> {
    return delay(200).then(() => {
      const found = this.users.find((u) => u.id === id);
      return found ? { ...found } : null;
    });
  }

  createUser(input: UserInput): Promise<User> {
    return delay(400).then(() => {
      const user: User = {
        id: `${this.nextId++}`,
        name: input.name,
        email: input.email,
        role: input.role,
        department: input.department,
        status: 'invited',
        lastActive: 'Never',
      };
      this.users.push(user);
      return { ...user };
    });
  }

  updateUser(id: string, input: UserInput): Promise<User> {
    return delay(400).then(() => {
      const index = this.users.findIndex((u) => u.id === id);
      if (index === -1) return Promise.reject(new Error(`User not found: ${id}`));
      const current = this.users[index];
      const updated: User = {
        id,
        name: input.name,
        email: input.email,
        role: input.role,
        department: input.department,
        status: current.status,
        lastActive: current.lastActive,
      };
      this.users[index] = updated;
      return { ...updated };
    });
  }

  deleteUser(id: string): Promise<void> {
    return delay(300).then(() => {
      this.users = this.users.filter((u) => u.id !== id);
    });
  }
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

const ROLES = ['Admin', 'Manager', 'Member', 'Viewer'];
const STATUSES = ['active', 'invited', 'suspended'];
const DEPARTMENTS = [
  'Engineering',
  'Design',
  'Product',
  'Sales',
  'Marketing',
  'Operations',
];

function seedUsers(): User[] {
  return Array.from({ length: 24 }, (_, i) => {
    const role = ROLES[i % ROLES.length];
    const status = STATUSES[i % STATUSES.length];
    const dept = DEPARTMENTS[i % DEPARTMENTS.length];
    return {
      id: `${i + 1}`,
      name: `User ${i + 1} Example`,
      email: `user${i + 1}@company.com`,
      role,
      status,
      department: dept,
      lastActive: status === 'invited' ? 'Never' : `${(i % 28) + 1} days ago`,
    };
  });
}
