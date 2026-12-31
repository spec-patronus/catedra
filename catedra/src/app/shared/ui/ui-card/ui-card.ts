import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'ui-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <article
      class="ui-card"
      [class.interactive]="interactive()"
      [class.flush]="flush()"
    >
      @if (accentColor()) {
        <div
          class="ui-card__band"
          [style.background]="
            'linear-gradient(135deg, ' + accentColor() + ', color-mix(in srgb, ' + accentColor() + ' 65%, #0F1B24))'
          "
        >
          <ng-content select="[card-header]" />
        </div>
      }
      <div class="ui-card__body">
        <ng-content />
      </div>
    </article>
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
    }

    .ui-card {
      flex: 1 0 auto;
      display: flex;
      flex-direction: column;
      background: var(--pn);
      border: 1px solid color-mix(in srgb, var(--ln) 80%, transparent);
      border-radius: var(--r-lg);
      box-shadow: var(--neu-shadow-raised);
      overflow: hidden;
      transition: transform 200ms var(--ease), box-shadow 200ms var(--ease), border-color 200ms var(--ease);
    }

    @media (hover: hover) {
      .ui-card.interactive:hover {
        transform: translateY(-2px);
        box-shadow: var(--shadow-lg);
        border-color: color-mix(in srgb, var(--ac) 45%, var(--ln));
      }
    }

    .ui-card__band {
      padding: 14px var(--card-pad);
      color: #ffffff;
    }

    .ui-card__body {
      flex: 1;
      display: flex;
      flex-direction: column;
      padding: var(--card-pad);
    }

    .ui-card.flush .ui-card__body {
      padding: 0;
    }
  `,
})
export class UiCard {
  readonly accentColor = input<string | null>(null);
  readonly interactive = input<boolean>(false);
  readonly flush = input<boolean>(false);
}
