import { Component, HostListener, OnInit, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { SidebarComponent } from './components/sidebar';
import { TopbarComponent, OpenMenu } from './components/topbar';
import { RevenueChartComponent } from './components/revenue-chart';
import { UsersBarChartComponent } from './components/users-bar-chart';
import { RecentActivityComponent } from './components/recent-activity';
import { METRICS, Metric } from './dashboard.data';

@Component({
  selector: 'app-dashboard',
  imports: [
    SidebarComponent,
    TopbarComponent,
    RevenueChartComponent,
    UsersBarChartComponent,
    RecentActivityComponent,
  ],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss',
})
export class DashboardComponent implements OnInit {
  private readonly router = inject(Router);

  protected readonly metrics = METRICS;
  protected readonly isDesktop = signal(
    typeof window !== 'undefined' && window.innerWidth >= 840,
  );
  protected readonly isWide = signal(
    typeof window !== 'undefined' && window.innerWidth >= 1100,
  );
  protected readonly openMenu = signal<OpenMenu>(null);
  protected readonly sidebarOpen = signal(false);
  /** Feature counter button (count starts at 0, tap to increment). */
  protected readonly counter = signal(0);

  ngOnInit(): void {
    this.updateBreakpoints();
  }

  @HostListener('window:resize')
  onResize(): void {
    this.updateBreakpoints();
  }

  private updateBreakpoints(): void {
    this.isDesktop.set(window.innerWidth >= 840);
    this.isWide.set(window.innerWidth >= 1100);
    if (this.isDesktop()) this.sidebarOpen.set(false);
  }

  protected toggleMenu(which: Exclude<OpenMenu, null>): void {
    this.openMenu.update((m) => (m === which ? null : which));
  }

  protected toggleSidebar(): void {
    this.sidebarOpen.update((v) => !v);
  }

  protected closeSidebar(): void {
    this.sidebarOpen.set(false);
  }

  protected closeMenus(): void {
    if (this.openMenu() !== null) this.openMenu.set(null);
  }

  protected inviteMember(): void {
    void this.router.navigate(['/users/new']);
  }
}
