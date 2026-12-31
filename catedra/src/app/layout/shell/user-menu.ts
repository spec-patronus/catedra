import {
  ChangeDetectionStrategy,
  Component,
  computed,
  HostListener,
  inject,
  signal,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { UiIcon } from '../../shared/ui';

@Component({
  selector: 'app-user-menu',
  imports: [RouterLink, UiIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="user-menu-wrap">
      <button
        type="button"
        class="user-btn"
        (click)="open.set(!open())"
        [attr.aria-expanded]="open()"
        aria-haspopup="menu"
        [attr.aria-label]="'Menú de usuario: ' + displayName()"
      >
        @if (avatarSrc()) {
          <img
            class="user-avatar-img"
            [src]="avatarSrc()"
            [alt]="displayName()"
            referrerpolicy="no-referrer"
            (error)="avatarFailed.set(true)"
          />
        } @else {
          <span class="user-avatar-fallback" aria-hidden="true">{{ initials() }}</span>
        }
      </button>

      @if (open()) {
        <div class="user-menu-backdrop" (click)="open.set(false)" aria-hidden="true"></div>
        <div class="user-popover" role="menu" aria-label="Cuenta de docente">
          <div class="user-popover-head">
            @if (avatarSrc()) {
              <img
                class="user-avatar-img lg"
                [src]="avatarSrc()"
                [alt]="displayName()"
                referrerpolicy="no-referrer"
                (error)="avatarFailed.set(true)"
              />
            } @else {
              <span class="user-avatar-fallback lg" aria-hidden="true">{{ initials() }}</span>
            }
            <div class="user-meta">
              <strong>{{ displayName() }}</strong>
              <small>{{ email() }}</small>
            </div>
          </div>

          <div class="user-status" [class.is-connected]="googleConnected()">
            <span class="status-dot" aria-hidden="true"></span>
            <span>{{ statusLabel() }}</span>
          </div>

          <div class="user-menu-divider" aria-hidden="true"></div>

          <a
            class="user-menu-item"
            role="menuitem"
            routerLink="/ajustes"
            (click)="open.set(false)"
          >
            <ui-icon name="settings" [size]="15" />
            <span>Ajustes</span>
          </a>

          @if (auth.user()) {
            <button
              type="button"
              class="user-menu-item danger"
              role="menuitem"
              (click)="cerrarSesion()"
            >
              <ui-icon name="log-out" [size]="15" />
              <span>Cerrar sesión</span>
            </button>
          } @else {
            <button
              type="button"
              class="user-menu-item"
              role="menuitem"
              (click)="irALogin()"
            >
              <ui-icon name="user" [size]="15" />
              <span>Iniciar sesión</span>
            </button>
          }
        </div>
      }
    </div>
  `,
  styles: `
    .user-menu-wrap {
      position: relative;
      display: inline-flex;
      align-items: center;
      margin-left: 2px;
    }

    .user-btn {
      width: 32px;
      height: 32px;
      padding: 0;
      border-radius: 50%;
      border: 1.5px solid color-mix(in srgb, var(--ac) 35%, var(--ln));
      background: var(--surface-chrome);
      box-shadow: var(--neu-shadow-sm);
      cursor: pointer;
      display: grid;
      place-items: center;
      overflow: hidden;
      transition: border-color 160ms var(--ease), transform 120ms var(--ease);

      &:hover {
        border-color: var(--ac);
      }

      &:focus-visible {
        outline: 2px solid var(--ac);
        outline-offset: 2px;
      }

      &:active {
        transform: scale(0.95);
      }
    }

    .user-avatar-img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      border-radius: 50%;
      display: block;

      &.lg {
        width: 40px;
        height: 40px;
        flex: none;
      }
    }

    .user-avatar-fallback {
      width: 100%;
      height: 100%;
      border-radius: 50%;
      display: grid;
      place-items: center;
      font-size: 11.5px;
      font-weight: 700;
      color: var(--ac);
      background: color-mix(in srgb, var(--ac) 12%, var(--surface-base));

      &.lg {
        width: 40px;
        height: 40px;
        flex: none;
        font-size: 14px;
      }
    }

    .user-menu-backdrop {
      position: fixed;
      inset: 0;
      z-index: 90;
    }

    .user-popover {
      position: absolute;
      top: calc(100% + 8px);
      right: 0;
      width: 268px;
      padding: 10px;
      border-radius: var(--r-lg);
      background: var(--glass-bg-strong);
      border: var(--glass-border);
      backdrop-filter: var(--glass-blur);
      box-shadow: var(--shadow-lg);
      z-index: 100;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }

    .user-popover-head {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 4px;
    }

    .user-meta {
      min-width: 0;
      display: flex;
      flex-direction: column;
      gap: 1px;

      strong {
        font-size: 13.5px;
        color: var(--ink);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      small {
        font-size: 12px;
        color: var(--mu);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
    }

    .user-status {
      display: flex;
      align-items: center;
      gap: 7px;
      padding: 6px 8px;
      border-radius: var(--r);
      font-size: 11.5px;
      font-weight: 600;
      color: var(--mu);
      background: color-mix(in srgb, var(--ln) 40%, transparent);

      .status-dot {
        width: 7px;
        height: 7px;
        border-radius: 50%;
        background: var(--mu);
        flex: none;
      }

      &.is-connected {
        color: var(--ok);
        background: color-mix(in srgb, var(--ok) 11%, transparent);

        .status-dot {
          background: var(--ok);
        }
      }
    }

    .user-menu-divider {
      height: 1px;
      background: var(--ln);
      margin: 2px 0;
    }

    .user-menu-item {
      display: flex;
      align-items: center;
      gap: 9px;
      width: 100%;
      padding: 8px 10px;
      border: 0;
      border-radius: var(--r);
      background: transparent;
      color: var(--ink);
      font-size: 13px;
      font-weight: 500;
      text-decoration: none;
      cursor: pointer;
      text-align: left;
      transition: background-color 140ms var(--ease), color 140ms var(--ease);

      &:hover {
        background: color-mix(in srgb, var(--ac) 10%, transparent);
        color: var(--ac);
      }

      &.danger:hover {
        background: color-mix(in srgb, var(--bad) 10%, transparent);
        color: var(--bad);
      }
    }
  `,
})
export class UserMenu {
  private readonly router = inject(Router);
  protected readonly auth = inject(AuthService);

  protected readonly open = signal(false);
  protected readonly avatarFailed = signal(false);

  constructor() {
    if (!this.auth.checked()) {
      void this.auth.loadSession();
    }
  }

  protected readonly displayName = computed(() => {
    const u = this.auth.user();
    if (!u) return 'Docente';
    const full = `${u.firstName ?? ''} ${u.lastName ?? ''}`.trim();
    return full || u.username || u.email || 'Docente';
  });

  protected readonly email = computed(() => this.auth.user()?.email || 'Sin sesión iniciada');

  protected readonly googleConnected = computed(() => !!this.auth.user()?.hasGoogleLinked);

  protected readonly statusLabel = computed(() => {
    if (this.googleConnected()) return 'Conectado con Google';
    if (this.auth.user()) return 'Sesión activa (sin Google)';
    return 'Modo local sin sesión';
  });

  protected readonly avatarSrc = computed(() => {
    if (this.avatarFailed()) return '';
    return this.auth.user()?.avatarUrl || '';
  });

  protected readonly initials = computed(() => {
    const u = this.auth.user();
    if (!u) return 'D';
    const parts = [u.firstName, u.lastName].map((s) => (s ?? '').trim()).filter(Boolean);
    if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    const base = parts[0] || u.username || u.email || 'D';
    return base.slice(0, 2).toUpperCase();
  });

  @HostListener('document:keydown.escape')
  protected onEscape(): void {
    if (this.open()) this.open.set(false);
  }

  protected irALogin(): void {
    this.open.set(false);
    void this.router.navigate(['/login']);
  }

  protected async cerrarSesion(): Promise<void> {
    this.open.set(false);
    try {
      await this.auth.logout();
    } finally {
      void this.router.navigate(['/login']);
    }
  }
}
