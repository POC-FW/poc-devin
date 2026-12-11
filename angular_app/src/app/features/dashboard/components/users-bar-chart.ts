import { Component } from '@angular/core';
import { WEEKLY_LABELS, WEEKLY_USERS } from '../dashboard.data';

const MAX_VALUE = 800;

/** Bar chart approximating Figma "Active users" card. */
@Component({
  selector: 'app-users-bar-chart',
  template: `
    <div class="chart">
      <div class="bars">
        @for (value of values; track value; let i = $index) {
          <div class="bar-col">
            <span
              class="bar-value t-caption"
              [style.bottom.%]="pct(value)"
            >{{ value }}</span>
            <div class="bar" [style.height.%]="pct(value)"></div>
          </div>
        }
      </div>
      <div class="labels">
        @for (label of labels; track label) {
          <span class="axis-label t-caption">{{ label }}</span>
        }
      </div>
    </div>
  `,
  styles: [`
    .chart {
      display: flex;
      flex-direction: column;
      height: 100%;
    }
    .bars {
      flex: 1;
      min-height: 0;
      display: flex;
      align-items: stretch;
      gap: 20px;
    }
    .bar-col {
      position: relative;
      flex: 1;
      display: flex;
      align-items: flex-end;
    }
    .bar {
      width: 100%;
      min-height: 8px;
      background: var(--color-action-default);
      border-radius: 4px 4px 0 0;
    }
    .bar-value {
      position: absolute;
      left: 50%;
      transform: translate(-50%, calc(-100% - 4px));
      color: var(--color-text-secondary);
      white-space: nowrap;
    }
    .labels {
      display: flex;
      padding-top: 8px;
    }
    .axis-label {
      flex: 1;
      text-align: center;
      color: var(--color-text-secondary);
    }
  `],
})
export class UsersBarChartComponent {
  protected readonly values = WEEKLY_USERS;
  protected readonly labels = WEEKLY_LABELS;

  protected pct(value: number): number {
    return Math.max(1, (value / MAX_VALUE) * 100);
  }
}
