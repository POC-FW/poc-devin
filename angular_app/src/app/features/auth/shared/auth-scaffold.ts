import { Component, Input } from '@angular/core';
import { EditorialPanelComponent, EditorialContent } from './editorial-panel';
import { AppButtonComponent } from './app-button';

/** Responsive shell for authentication screens.
 *
 * Desktop (>= 840px): dark editorial panel on the left and the authentication
 * pane on the right, matching Figma 1440×960.
 * Mobile: single scrollable column matching Figma 390×844. */
@Component({
  selector: 'app-auth-scaffold',
  imports: [EditorialPanelComponent, AppButtonComponent],
  template: `
    <div class="shell">
      <aside class="editorial desktop-only">
        <app-editorial-panel [content]="editorial" />
      </aside>
      <div class="pane">
        <header class="pane-header desktop-only">
          <span class="t-overline pane-overline">WORKSPACE ACCESS</span>
          <app-button label="Contact support" variant="ghost" [compact]="true" (pressed)="noop()" />
        </header>
        <header class="mobile-brand mobile-only">
          <span class="t-heading-3">Workspace</span>
          <span class="t-caption brand-tag">ACCOUNT</span>
        </header>
        <main class="pane-body">
          <ng-content />
        </main>
        <footer class="pane-footer desktop-only">
          <span class="t-caption">© Workspace</span>
          <span class="legal">
            <span class="t-caption">Privacy</span>
            <span class="t-caption">Terms</span>
          </span>
        </footer>
        <footer class="mobile-legal mobile-only">
          <div class="legal-row">
            <span class="t-caption">Privacy</span>
            <span class="t-caption">Terms</span>
            <span class="t-caption">Help</span>
          </div>
          <p class="t-caption">© Workspace</p>
        </footer>
      </div>
    </div>
  `,
  styles: [`
    :host {
      display: block;
      height: 100%;
    }
    .shell {
      display: flex;
      flex-direction: column;
      height: 100%;
      background: var(--color-white);
    }
    .editorial {
      display: none;
    }
    .pane {
      flex: 1;
      display: flex;
      flex-direction: column;
      min-height: 0;
      background: var(--color-white);
    }
    .pane-header,
    .pane-footer {
      height: 80px;
      flex-shrink: 0;
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 0 64px;
    }
    .pane-overline {
      color: var(--color-text-secondary);
    }
    .pane-footer .legal {
      display: flex;
      gap: 24px;
    }
    .pane-body {
      flex: 1;
      min-height: 0;
      overflow-y: auto;
      display: flex;
      padding: 40px 24px 32px;
    }
    .pane-body > * {
      width: 100%;
      max-width: 480px;
      margin: auto;
    }
    .mobile-brand {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 0 0 40px;
    }
    .brand-tag {
      color: var(--color-action-default);
      font-weight: 600;
    }
    .mobile-legal {
      flex-shrink: 0;
      text-align: center;
      padding-top: 40px;
    }
    .legal-row {
      display: flex;
      justify-content: center;
      gap: 24px;
      margin-bottom: 8px;
    }
    .mobile-only {
      display: flex;
    }
    .mobile-legal.mobile-only {
      display: block;
    }
    @media (min-width: 840px) {
      .shell {
        flex-direction: row;
        background: var(--color-canvas);
      }
      .editorial {
        display: block;
        flex: 544 1 0%;
        min-width: 0;
      }
      .pane {
        flex: 896 1 0%;
        background: var(--color-white);
      }
      .pane-body {
        padding: 0 104px;
        justify-content: center;
      }
      .mobile-only {
        display: none !important;
      }
      .desktop-only {
        display: flex !important;
      }
      .pane-header.desktop-only,
      .pane-footer.desktop-only {
        display: flex;
      }
    }
    .desktop-only {
      display: none;
    }
  `],
})
export class AuthScaffoldComponent {
  @Input({ required: true }) editorial!: EditorialContent;

  noop(): void {}
}
