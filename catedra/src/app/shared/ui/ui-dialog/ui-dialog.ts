import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { UiIcon } from '../ui-icon/ui-icon';

@Component({
  selector: 'ui-dialog',
  imports: [UiIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:keydown.escape)': 'onEscape()',
  },
  template: `
    @if (open()) {
      <div class="dialog-backdrop" (click)="closed.emit()" aria-hidden="true"></div>
      <div
        class="dialog-box"
        role="dialog"
        aria-modal="true"
        [attr.aria-label]="title()"
        [style.max-width]="maxWidth()"
      >
        <header class="dialog-head">
          <h2>{{ title() }}</h2>
          <button type="button" class="btn ghost sm" (click)="closed.emit()" aria-label="Cerrar diálogo">
            <ui-icon name="x" [size]="16" />
          </button>
        </header>
        <div class="dialog-body">
          <ng-content />
        </div>
      </div>
    }
  `,
  styles: `
    .dialog-backdrop {
      position: fixed;
      inset: 0;
      background: rgba(11, 18, 26, 0.42);
      z-index: 100;
      animation: ui-fade-in 160ms var(--ease);
    }

    .dialog-box {
      position: fixed;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
      width: min(94vw, 560px);
      max-height: 88vh;
      background: var(--glass-bg-strong);
      border: var(--glass-border);
      border-radius: var(--r-lg);
      box-shadow: var(--shadow-lg);
      backdrop-filter: var(--glass-blur);
      -webkit-backdrop-filter: var(--glass-blur);
      z-index: 101;
      display: flex;
      flex-direction: column;
      overflow: hidden;
      animation: ui-pop-in 200ms var(--ease);
    }

    @supports not (backdrop-filter: blur(1px)) {
      .dialog-box {
        background: var(--glass-bg-strong);
        border: 1px solid var(--ln);
      }
    }

    .dialog-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 14px 18px;
      border-bottom: 1px solid var(--ln);

      h2 {
        margin: 0;
        font-size: 17px;
        font-weight: 700;
      }
    }

    .dialog-body {
      padding: 16px 18px 20px;
      overflow-y: auto;
    }
  `,
})
export class UiDialog {
  readonly open = input<boolean>(false);
  readonly title = input<string>('');
  readonly maxWidth = input<string>('560px');
  readonly closed = output<void>();

  protected onEscape(): void {
    if (this.open()) {
      this.closed.emit();
    }
  }
}
