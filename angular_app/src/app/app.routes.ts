import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./features/greeting/pages/greeting/greeting.component').then(
        (m) => m.GreetingComponent,
      ),
  },
  { path: '**', redirectTo: '' },
];
