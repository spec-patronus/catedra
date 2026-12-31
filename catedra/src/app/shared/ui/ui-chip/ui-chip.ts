import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export type ChipTone = 'neutral' | 'accent' | 'ok' | 'warn' | 'bad';

/**
 * Etiqueta / badge informativo (no interactivo).
 * Para filtros o pestañas seleccionables usa `<ui-segmented>`.
 */
@Component({
  selector: 'ui-chip',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="ui-chip" [attr.data-tone]="tone()">
      <ng-content />
    </span>
  `,
  styles: `
    .ui-chip {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding: 3px 9px;
      border-radius: var(--r-full);
      border: 1px solid var(--ln);
      background: var(--gr);
      color: var(--mu);
      font-size: 12px;
      font-weight: 500;
      line-height: 1.3;
      white-space: nowrap;
    }

    .ui-chip[data-tone='accent'] {
      background: color-mix(in srgb, var(--ac) 13%, var(--pn));
      border-color: color-mix(in srgb, var(--ac) 42%, var(--ln));
      color: var(--ac);
    }

    .ui-chip[data-tone='ok'] {
      background: color-mix(in srgb, var(--ok) 13%, var(--pn));
      border-color: color-mix(in srgb, var(--ok) 45%, var(--ln));
      color: var(--ok);
    }

    .ui-chip[data-tone='warn'] {
      background: color-mix(in srgb, var(--warn) 13%, var(--pn));
      border-color: color-mix(in srgb, var(--warn) 45%, var(--ln));
      color: var(--warn);
    }

    .ui-chip[data-tone='bad'] {
      background: color-mix(in srgb, var(--bad) 13%, var(--pn));
      border-color: color-mix(in srgb, var(--bad) 45%, var(--ln));
      color: var(--bad);
    }
  `,
})
export class UiChip {
  readonly tone = input<ChipTone>('neutral');
}
