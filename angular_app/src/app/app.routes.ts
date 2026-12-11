import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'login' },
  {
    path: 'login',
    loadComponent: () =>
      import('./features/auth/login/login.component').then((m) => m.LoginComponent),
  },
  {
    path: 'forgot-password',
    loadComponent: () =>
      import('./features/auth/forgot-password/forgot-password.component').then(
        (m) => m.ForgotPasswordComponent,
      ),
  },
  {
    path: 'dashboard',
    loadComponent: () =>
      import('./features/dashboard/dashboard.component').then(
        (m) => m.DashboardComponent,
      ),
  },
  {
    path: 'users',
    loadComponent: () =>
      import('./features/user-management/users/users.component').then(
        (m) => m.UsersComponent,
      ),
  },
  {
    path: 'users/new',
    loadComponent: () =>
      import('./features/user-management/user-form/user-form.component').then(
        (m) => m.UserFormComponent,
      ),
  },
  {
    path: 'users/:id',
    loadComponent: () =>
      import('./features/user-management/user-detail/user-detail.component').then(
        (m) => m.UserDetailComponent,
      ),
  },
  {
    path: 'users/:id/edit',
    loadComponent: () =>
      import('./features/user-management/user-form/user-form.component').then(
        (m) => m.UserFormComponent,
      ),
  },
  { path: '**', redirectTo: 'login' },
];
