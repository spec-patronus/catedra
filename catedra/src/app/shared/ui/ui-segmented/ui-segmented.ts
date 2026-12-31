import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { IconName, UiIcon } from '../ui-icon/ui-icon';

export interface SegmentedOption {
  id: string;
  label: string;
  icon?: IconName;
  count?: number;
}

@Component({
  selector: 'ui-segmented',
  imports: [UiIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="seg" role="tablist" [attr.aria-label]="ariaLabel()">
      @for (opt of options(); track opt.id) {
        <button
          type="button"
          role="tab"
          class="seg-btn"
          [class.active]="value() === opt.id"
          [attr.aria-selected]="value() === opt.id"
          (click)="changed.emit(opt.id)"
        >
          @if (opt.icon) {
            <ui-icon [name]="opt.icon" [size]="14" />
          }
          <span>{{ opt.label }}</span>
          @if (opt.count !== undefined) {
            <span class="seg-count">{{ opt.count }}</span>
          }
        </button>
      }
    </div>
  `,
  styles: `
    :host {
      display: block;
      width: 100%;
      max-width: 100%;
    }

    .seg {
      display: flex;
      width: 100%;
      align-items: center;
      gap: 4px;
      max-width: 100%;
      overflow-x: auto;
      padding: 4px;
      border-radius: var(--r);
      background: color-mix(in srgb, var(--gr) 70%, var(--surface-input));
      border: 1px solid var(--ln);
      box-shadow: var(--neu-shadow-inset);
    }

    .seg-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      flex: 1 0 auto;
      border: 1px solid transparent;
      background: transparent;
      color: var(--mu);
      font-size: 12.5px;
      font-weight: 500;
      padding: 6px 12px;
      border-radius: 9px;
      cursor: pointer;
      white-space: nowrap;
      transition:
        background-color 150ms var(--ease),
        color 150ms var(--ease),
        border-color 150ms var(--ease),
        box-shadow 150ms var(--ease);

      @media (hover: hover) {
        &:hover:not(.active) {
          color: var(--ink);
          background: color-mix(in srgb, var(--pn) 65%, transparent);
        }
      }

      &.active {
        background: var(--ac);
        border-color: var(--ac);
        color: #ffffff;
        font-weight: 600;
        box-shadow: 0 3px 10px -3px color-mix(in srgb, var(--ac) 50%, transparent);

        .seg-count {
          background: rgba(255, 255, 255, 0.22);
          color: #ffffff;
        }
      }
    }

    .seg-count {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-width: 18px;
      height: 18px;
      padding: 0 5px;
      border-radius: var(--r-full);
      font-size: 11px;
      font-weight: 600;
      font-variant-numeric: tabular-nums;
      background: var(--gr);
      color: var(--mu);
    }
  `,
})
export class UiSegmented {
  readonly options = input.required<readonly SegmentedOption[]>();
  readonly value = input.required<string>();
  readonly ariaLabel = input<string>('Opciones de vista');
  readonly changed = output<string>();
}
