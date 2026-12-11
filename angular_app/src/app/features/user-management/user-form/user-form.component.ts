import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { User } from '../../../core/models/user.model';
import { USER_REPOSITORY, UserInput } from '../user.repository';
import { UsersStore } from '../users.store';

const ROLES = ['Admin', 'Manager', 'Member', 'Viewer'];
const DEPARTMENTS = [
  'Engineering',
  'Design',
  'Product',
  'Sales',
  'Marketing',
  'Operations',
];

const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

@Component({
  selector: 'app-user-form',
  imports: [ReactiveFormsModule],
  templateUrl: './user-form.component.html',
  styleUrl: './user-form.component.scss',
})
export class UserFormComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly repo = inject(USER_REPOSITORY);
  private readonly usersStore = inject(UsersStore);
  private readonly fb = inject(FormBuilder);

  protected readonly roles = ROLES;
  protected readonly departments = DEPARTMENTS;

  protected readonly submitting = signal(false);
  protected readonly loadPhase = signal<'loading' | 'ready' | 'not-found' | 'error'>('ready');
  protected userId: string | null = null;

  protected readonly form = this.fb.nonNullable.group({
    name: ['', Validators.required],
    email: [
      '',
      [Validators.required, Validators.pattern(EMAIL_PATTERN)],
    ],
    role: ['Member'],
    department: ['Engineering'],
  });

  get isEdit(): boolean {
    return this.userId !== null;
  }

  async ngOnInit(): Promise<void> {
    const id = this.route.snapshot.paramMap.get('id');
    if (id === null) return; // add mode

    this.userId = id;
    this.loadPhase.set('loading');
    try {
      const user = await this.repo.getUser(id);
      if (!user) {
        this.loadPhase.set('not-found');
        return;
      }
      this.hydrate(user);
      this.loadPhase.set('ready');
    } catch {
      this.loadPhase.set('error');
    }
  }

  private hydrate(user: User): void {
    this.form.patchValue({
      name: user.name,
      email: user.email,
      role: user.role,
      department: user.department ?? 'Engineering',
    });
  }

  protected async submit(): Promise<void> {
    if (this.form.invalid || this.submitting()) return;
    this.submitting.set(true);
    const input: UserInput = {
      name: this.form.value.name!.trim(),
      email: this.form.value.email!.trim(),
      role: this.form.value.role!,
      department: this.form.value.department!,
    };
    try {
      if (this.isEdit) {
        await this.repo.updateUser(this.userId!, input);
      } else {
        await this.repo.createUser(input);
      }
      await this.usersStore.load();
      void this.router.navigate(['/users']);
    } finally {
      this.submitting.set(false);
    }
  }

  protected cancel(): void {
    void this.router.navigate(this.isEdit ? ['/users', this.userId] : ['/users']);
  }

  protected fieldError(control: 'name' | 'email'): string | null {
    const c = this.form.get(control);
    if (!c || !c.invalid || !(c.touched || c.dirty)) return null;
    if (c.hasError('required')) {
      return control === 'name' ? 'Enter the user’s name.' : 'Enter an email address.';
    }
    if (c.hasError('pattern')) return 'Enter a valid email address.';
    return null;
  }
}
