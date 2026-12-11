import { Component } from '@angular/core';

/** 8px indeterminate progress bar shown under the disabled submit button
 * while a request is in flight. */
@Component({
  selector: 'app-indeterminate-progress',
  template: `<div class="track"><div class="segment"></div></div>`,
  styles: [`
    .track {
      height: 8px;
      border-radius: var(--radius);
      background: var(--color-neutral-subtle);
      overflow: hidden;
    }
    .segment {
      height: 100%;
      width: 28%;
      background: var(--color-action-default);
      animation: slide 1.4s ease-in-out infinite;
    }
    @keyframes slide {
      0% {
        transform: translateX(-75%);
      }
      100% {
        transform: translateX(360%);
      }
    }
  `],
})
export class IndeterminateProgressComponent {}
