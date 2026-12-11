import { Component, Input } from '@angular/core';

export interface EditorialContent {
  headingLines: string[];
  body: string;
  overline: string;
  guidance: string[];
}

/** Dark left panel: workspace identity, editorial message, numbered guidance. */
@Component({
  selector: 'app-editorial-panel',
  template: `
    <div class="panel">
      <div class="brand">
        <p class="t-heading-3 brand-name">Workspace</p>
        <p class="t-caption brand-tag">PEOPLE. PERMISSIONS. POSSIBILITY.</p>
      </div>
      <div class="spacer"></div>
      <div class="message">
        @for (line of content.headingLines; track line) {
          <p class="t-display line">{{ line }}</p>
        }
        <p class="t-body body">{{ content.body }}</p>
      </div>
      <div class="spacer"></div>
      <div class="guidance">
        <p class="t-overline guidance-overline">{{ content.overline }}</p>
        @for (item of content.guidance; track item; let i = $index) {
          <div class="guidance-row">
            <span class="t-caption num">{{ pad(i + 1) }}</span>
            <span class="t-label item">{{ item }}</span>
          </div>
        }
      </div>
    </div>
  `,
  styles: [`
    .panel {
      height: 100%;
      display: flex;
      flex-direction: column;
      padding: 64px;
      background: var(--color-editorial-panel);
      color: var(--color-white);
    }
    .brand-name {
      color: var(--color-white);
      margin: 0;
    }
    .brand-tag {
      color: var(--color-action-focus);
      margin: 8px 0 0;
    }
    .spacer {
      flex: 1;
    }
    .line {
      color: var(--color-white);
      margin: 0;
    }
    .body {
      color: var(--color-action-focus);
      margin: 24px 0 0;
    }
    .guidance-overline {
      color: var(--color-action-focus);
      margin: 0 0 24px;
    }
    .guidance-row {
      display: flex;
      gap: 0;
      margin-bottom: 16px;
    }
    .num {
      width: 24px;
      flex-shrink: 0;
      color: var(--color-action-focus);
    }
    .item {
      color: var(--color-white);
      flex: 1;
    }
  `],
})
export class EditorialPanelComponent {
  @Input({ required: true }) content!: EditorialContent;

  pad(n: number): string {
    return n.toString().padStart(2, '0');
  }
}
