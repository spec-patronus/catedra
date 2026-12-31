import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

@Component({
  selector: 'ui-progress-ring',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      class="ring"
      [style.width.px]="size()"
      [style.height.px]="size()"
      role="progressbar"
      [attr.aria-valuenow]="clamped()"
      aria-valuemin="0"
      aria-valuemax="100"
    >
      <svg [attr.width]="size()" [attr.height]="size()" [attr.viewBox]="'0 0 ' + size() + ' ' + size()">
        <circle
          class="track"
          [attr.cx]="center()"
          [attr.cy]="center()"
          [attr.r]="radius()"
          [attr.stroke-width]="stroke()"
          fill="none"
        />
        <circle
          class="fill"
          [attr.cx]="center()"
          [attr.cy]="center()"
          [attr.r]="radius()"
          [attr.stroke-width]="stroke()"
          [attr.stroke]="color()"
          [attr.stroke-dasharray]="circumference()"
          [attr.stroke-dashoffset]="dashOffset()"
          stroke-linecap="round"
          fill="none"
        />
      </svg>
      <span class="label">{{ clamped() }}%</span>
    </div>
  `,
  styles: `
    .ring {
      position: relative;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex: none;
    }

    svg {
      transform: rotate(-90deg);
    }

    .track {
      stroke: var(--gr);
    }

    .fill {
      transition: stroke-dashoffset 450ms var(--ease);
    }

    .label {
      position: absolute;
      font-size: 11px;
      font-weight: 700;
      color: var(--ink);
    }
  `,
})
export class UiProgressRing {
  readonly value = input<number>(0);
  readonly size = input<number>(48);
  readonly stroke = input<number>(5);
  readonly color = input<string>('var(--ac)');

  protected readonly clamped = computed(() => Math.max(0, Math.min(100, Math.round(this.value()))));
  protected readonly center = computed(() => this.size() / 2);
  protected readonly radius = computed(() => (this.size() - this.stroke()) / 2);
  protected readonly circumference = computed(() => 2 * Math.PI * this.radius());
  protected readonly dashOffset = computed(
    () => this.circumference() * (1 - this.clamped() / 100),
  );
}
