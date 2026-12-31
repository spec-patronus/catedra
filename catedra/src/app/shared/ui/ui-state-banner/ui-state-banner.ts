import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { IconName, IconTone, UiIcon } from '../ui-icon/ui-icon';

export type StateBannerKind = 'loading' | 'error' | 'empty' | 'info';

@Component({
  selector: 'ui-state-banner',
  imports: [UiIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      class="state-banner"
      [attr.data-kind]="kind()"
      [attr.role]="kind() === 'error' ? 'alert' : 'status'"
      aria-live="polite"
    >
      <ui-icon
        [name]="resolvedIcon()"
        [tone]="resolvedTone()"
        variant="badge"
        [size]="16"
        [spin]="kind() === 'loading'"
      />
      <div class="state-copy">
        @if (title()) {
          <strong>{{ title() }}</strong>
        }
        <p>{{ message() }}</p>
      </div>
      <div class="state-actions">
        <ng-content />
      </div>
    </div>
  `,
  styles: `
    :host {
      display: block;
    }

    .state-banner {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 12px 14px;
      border-radius: var(--r);
      border: 1px solid var(--ln);
      background: color-mix(in srgb, var(--pn) 85%, var(--surface-base));
    }

    .state-banner[data-kind='error'] {
      border-color: color-mix(in srgb, var(--bad) 45%, var(--ln));
      background: color-mix(in srgb, var(--bad) 7%, var(--pn));
    }

    .state-banner[data-kind='loading'] {
      border-color: color-mix(in srgb, var(--ac) 35%, var(--ln));
      background: color-mix(in srgb, var(--ac) 6%, var(--pn));
    }

    .state-banner[data-kind='info'] {
      border-color: color-mix(in srgb, var(--ac) 30%, var(--ln));
    }

    .state-copy {
      flex: 1;
      min-width: 0;

      strong {
        display: block;
        font-size: 13.5px;
        line-height: 1.25;
        color: var(--ink);
      }

      p {
        margin: 0;
        font-size: 13px;
        color: var(--mu);
      }
    }

    .state-actions {
      display: flex;
      gap: 6px;
      flex: none;
    }

    .state-actions:empty {
      display: none;
    }

    @media (max-width: 560px) {
      .state-banner {
        flex-wrap: wrap;
      }

      .state-actions {
        width: 100%;
      }
    }
  `,
})
export class UiStateBanner {
  readonly kind = input<StateBannerKind>('info');
  readonly title = input<string>('');
  readonly message = input.required<string>();
  readonly icon = input<IconName | null>(null);

  protected readonly resolvedIcon = computed<IconName>(() => {
    const custom = this.icon();
    if (custom) return custom;
    switch (this.kind()) {
      case 'loading':
        return 'loader';
      case 'error':
        return 'alert';
      case 'empty':
        return 'folder';
      default:
        return 'info';
    }
  });

  protected readonly resolvedTone = computed<IconTone>(() => {
    switch (this.kind()) {
      case 'error':
        return 'bad';
      case 'loading':
      case 'info':
        return 'accent';
      default:
        return 'muted';
    }
  });
}
