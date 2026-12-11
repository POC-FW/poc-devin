import { Component } from '@angular/core';
import { REVENUE_MONTH_LABELS, REVENUE_Y_LABELS } from '../dashboard.data';

/** Line/area chart approximating Figma vectors 47:724–47:727 (SVG). */
@Component({
  selector: 'app-revenue-chart',
  template: `
    <div class="chart">
      <svg viewBox="0 0 600 300" preserveAspectRatio="none" aria-hidden="true">
        <!-- grid lines -->
        @for (y of gridYs; track y) {
          <line [attr.x1]="56" [attr.x2]="592" [attr.y1]="y" [attr.y2]="y" class="grid" />
        }
        <!-- June area -->
        <path [attr.d]="juneArea" class="area" />
        <!-- June line -->
        <path [attr.d]="juneLine" class="line-june" />
        <!-- May line -->
        <path [attr.d]="mayLine" class="line-may" />
        <!-- latest point -->
        <circle cx="592" cy="187.5" r="4" class="point" />
      </svg>
      <div class="y-labels">
        @for (label of yLabels; track label; let i = $index) {
          <span class="axis-label" [style.top.%]="i * 25">{{ label }}</span>
        }
      </div>
      <div class="x-labels">
        @for (label of monthLabels; track label; let i = $index) {
          <span
            class="axis-label"
            [style.left.%]="9.3 + (97.7 - 9.3) * (i / (monthLabels.length - 1))"
          >{{ label }}</span>
        }
      </div>
      <div class="legend">
        <span class="swatch june"></span><span class="t-caption legend-label">June</span>
        <span class="swatch may"></span><span class="t-caption legend-label">May</span>
      </div>
    </div>
  `,
  styles: [`
    .chart {
      position: relative;
      width: 100%;
      height: 100%;
    }
    svg {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
    }
    .grid {
      stroke: var(--color-border-default);
      stroke-width: 1;
      vector-effect: non-scaling-stroke;
    }
    .area {
      fill: var(--color-action-default);
      fill-opacity: 0.12;
    }
    .line-june {
      fill: none;
      stroke: var(--color-action-default);
      stroke-width: 2.5;
      stroke-linecap: round;
      vector-effect: non-scaling-stroke;
    }
    .line-may {
      fill: none;
      stroke: var(--color-border-strong);
      stroke-width: 2;
      stroke-linecap: round;
      vector-effect: non-scaling-stroke;
    }
    .point {
      fill: var(--color-action-default);
    }
    .axis-label {
      position: absolute;
      font-family: 'Inter', system-ui, sans-serif;
      font-size: 11px;
      line-height: 16px;
      color: var(--color-text-secondary);
      transform: translateY(-50%);
      white-space: nowrap;
    }
    .y-labels .axis-label {
      left: 0;
      width: 48px;
      text-align: right;
    }
    .x-labels .axis-label {
      bottom: 0;
      transform: translateX(-50%);
    }
    .legend {
      position: absolute;
      top: 0;
      right: 0;
      display: flex;
      align-items: center;
      gap: 4px;
    }
    .legend-label {
      margin-right: 12px;
    }
    .legend-label:last-child {
      margin-right: 0;
    }
    .swatch {
      width: 20px;
      height: 3px;
      margin-bottom: 6px;
      display: inline-block;
    }
    .swatch.june {
      background: var(--color-action-default);
    }
    .swatch.may {
      background: var(--color-border-strong);
      height: 2px;
    }
  `],
})
export class RevenueChartComponent {
  protected readonly yLabels = REVENUE_Y_LABELS;
  protected readonly monthLabels = REVENUE_MONTH_LABELS;
  protected readonly gridYs = [8, 74, 140, 206, 272];

  // viewBox 600x300; plot area x: 56→592, y: 8→272 (mirrors Flutter painter fractions)
  protected readonly juneLine =
    'M 56 50 C 190 61 324 98 458 145 C 538 172 581 182 592 188';
  protected readonly juneArea =
    'M 56 50 C 190 61 324 98 458 145 C 538 172 581 182 592 188 L 592 272 L 56 272 Z';
  protected readonly mayLine = 'M 56 82 C 217 98 378 129 592 166';
}
