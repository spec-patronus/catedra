import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { UiDialog } from '../ui-dialog/ui-dialog';
import { UiIcon } from '../ui-icon/ui-icon';

export type ConfirmTone = 'accent' | 'warn' | 'bad';

@Component({
  selector: 'ui-confirm-dialog',
  imports: [UiDialog, UiIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ui-dialog
      [open]="open()"
      [title]="title()"
      maxWidth="440px"
      (closed)="cancelled.emit()"
    >
      <div class="confirm-body">
        <div class="confirm-head">
          <div class="confirm-badge" [attr.data-tone]="tone()" aria-hidden="true">
            <ui-icon
              [name]="tone() === 'bad' ? 'alert' : tone() === 'warn' ? 'alert' : 'info'"
              [tone]="tone() === 'accent' ? 'accent' : tone()"
              [size]="20"
            />
          </div>
          <p class="confirm-msg">{{ message() }}</p>
        </div>

        <div class="confirm-actions">
          <button type="button" class="btn ghost" (click)="cancelled.emit()">
            {{ cancelLabel() }}
          </button>
          <button
            type="button"
            class="btn"
            [class.primary]="tone() !== 'bad'"
            [class.danger-fill]="tone() === 'bad'"
            (click)="confirmed.emit()"
          >
            {{ confirmLabel() }}
          </button>
        </div>
      </div>
    </ui-dialog>
  `,
  styles: `
    .confirm-body {
      display: flex;
      flex-direction: column;
      gap: 18px;
    }

    .confirm-head {
      display: flex;
      align-items: flex-start;
      gap: 12px;
    }

    .confirm-badge {
      width: 40px;
      height: 40px;
      border-radius: 12px;
      flex: none;
      display: grid;
      place-items: center;
      border: 1px solid var(--ln);
      background: color-mix(in srgb, var(--ac) 10%, var(--pn));

      &[data-tone='warn'] {
        background: color-mix(in srgb, var(--warn) 14%, var(--pn));
        border-color: color-mix(in srgb, var(--warn) 35%, var(--ln));
      }

      &[data-tone='bad'] {
        background: color-mix(in srgb, var(--bad) 14%, var(--pn));
        border-color: color-mix(in srgb, var(--bad) 35%, var(--ln));
      }
    }

    .confirm-msg {
      margin: 2px 0 0;
      font-size: 13.5px;
      line-height: 1.5;
      color: var(--ink);
    }

    .confirm-actions {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
    }

    .danger-fill {
      background: var(--bad);
      color: #fff;
      border-color: var(--bad);

      &:hover {
        filter: brightness(1.06);
      }
    }
  `,
})
export class UiConfirmDialog {
  readonly open = input(false);
  readonly title = input('Confirmar acción');
  readonly message = input('');
  readonly confirmLabel = input('Confirmar');
  readonly cancelLabel = input('Cancelar');
  readonly tone = input<ConfirmTone>('accent');

  readonly confirmed = output<void>();
  readonly cancelled = output<void>();
}
