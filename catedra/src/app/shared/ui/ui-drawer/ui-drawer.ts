import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { UiIcon } from '../ui-icon/ui-icon';

@Component({
  selector: 'ui-drawer',
  imports: [UiIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:keydown.escape)': 'onEscape()',
  },
  template: `
    @if (open()) {
      <div class="drawer-backdrop" (click)="closed.emit()" aria-hidden="true"></div>
      <aside
        class="drawer-panel"
        role="dialog"
        aria-modal="true"
        [attr.aria-label]="title()"
      >
        <header class="drawer-head">
          <div>
            <h2>{{ title() }}</h2>
            @if (subtitle()) {
              <p>{{ subtitle() }}</p>
            }
          </div>
          <button type="button" class="btn ghost sm" (click)="closed.emit()" aria-label="Cerrar panel">
            <ui-icon name="x" [size]="16" />
          </button>
        </header>
        <div class="drawer-body">
          <ng-content />
        </div>
      </aside>
    }
  `,
  styles: `
    .drawer-backdrop {
      position: fixed;
      inset: 0;
      background: rgba(11, 18, 26, 0.4);
      z-index: 90;
      animation: ui-fade-in 160ms var(--ease);
    }

    .drawer-panel {
      position: fixed;
      top: 0;
      right: 0;
      bottom: 0;
      width: min(520px, 95vw);
      background: var(--glass-bg-strong);
      border-left: var(--glass-border);
      box-shadow: var(--shadow-lg);
      backdrop-filter: var(--glass-blur);
      -webkit-backdrop-filter: var(--glass-blur);
      z-index: 91;
      display: flex;
      flex-direction: column;
      animation: ui-slide-in-right 220ms var(--ease);
    }

    @supports not (backdrop-filter: blur(1px)) {
      .drawer-panel {
        background: var(--glass-bg-strong);
        border-left: 1px solid var(--ln);
      }
    }

    .drawer-head {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 12px;
      padding: 16px 20px;
      border-bottom: 1px solid var(--ln);

      h2 {
        margin: 0;
        font-size: 18px;
        font-weight: 700;
      }

      p {
        margin: 2px 0 0;
        font-size: 12.5px;
        color: var(--mu);
      }
    }

    .drawer-body {
      flex: 1;
      overflow-y: auto;
      padding: 16px 20px 28px;
    }
  `,
})
export class UiDrawer {
  readonly open = input<boolean>(false);
  readonly title = input<string>('');
  readonly subtitle = input<string>('');
  readonly closed = output<void>();

  protected onEscape(): void {
    if (this.open()) {
      this.closed.emit();
    }
  }
}
