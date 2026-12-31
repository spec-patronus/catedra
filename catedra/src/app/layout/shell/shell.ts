import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter, map, startWith } from 'rxjs';
import { DiaSemana } from '../../core/models';
import { ClasesStore } from '../../core/services/clases.store';
import { PlanesStore } from '../../core/services/planes.store';
import { TareasStore } from '../../core/services/tareas.store';
import { IconName, UiIcon } from '../../shared/ui';
import { TemaService } from '../tema.service';
import { UserMenu } from './user-menu';

interface NavItem {
  label: string;
  route: string;
  icon: IconName;
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, UiIcon, UserMenu],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="shell" [class.collapsed]="collapsed()">
      <aside class="sidebar" [class.is-collapsed]="collapsed()" aria-label="Navegación principal">
        <div class="brand">
          <div class="brand-mark" aria-hidden="true">C</div>
          @if (!collapsed()) {
            <div class="brand-text">
              <strong>Cátedra</strong>
              <small>ULSA · León</small>
            </div>
          }
        </div>

        <nav class="nav-groups">
          @for (group of groups; track group.title; let first = $first) {
            <div class="nav-group">
              @if (!collapsed()) {
                <span class="nav-group-title">{{ group.title }}</span>
              } @else if (!first) {
                <span class="nav-group-divider" aria-hidden="true"></span>
              }
              @for (item of group.items; track item.route) {
                <a
                  class="nav-link"
                  [routerLink]="item.route"
                  routerLinkActive="active"
                  [attr.title]="collapsed() ? item.label : null"
                  [attr.aria-label]="collapsed() ? item.label : null"
                >
                  <span class="nav-icon" aria-hidden="true">
                    <ui-icon [name]="item.icon" [size]="17" />
                  </span>
                  @if (!collapsed()) {
                    <span class="nav-label">{{ item.label }}</span>
                  }
                </a>
              }
            </div>
          }
        </nav>

        <div class="sidebar-footer">
          <button
            type="button"
            class="footer-btn theme-btn"
            (click)="tema.cycleTheme()"
            [attr.title]="'Tema: ' + temaLabel()"
            [attr.aria-label]="'Cambiar tema: ' + temaLabel()"
          >
            <span class="nav-icon footer-icon" aria-hidden="true">
              <ui-icon [name]="themeIcon()" tone="accent2" [size]="16" />
            </span>
            @if (!collapsed()) {
              <span class="nav-label">Tema</span>
              <span class="theme-pill">{{ temaLabel() }}</span>
            }
          </button>
        </div>
      </aside>

      <div class="content-wrap">
        <header class="topbar" aria-label="Barra superior">
          <div class="topbar-left">
            <button
              type="button"
              class="topbar-toggle"
              (click)="collapsed.set(!collapsed())"
              [attr.aria-expanded]="!collapsed()"
              [attr.aria-label]="collapsed() ? 'Expandir barra lateral' : 'Colapsar barra lateral'"
              [title]="collapsed() ? 'Expandir barra lateral' : 'Colapsar barra lateral'"
            >
              <ui-icon [name]="collapsed() ? 'panel-open' : 'panel-close'" [size]="17" />
            </button>
            <span class="topbar-divider" aria-hidden="true"></span>
            <span class="topbar-title">{{ currentTitle() }}</span>
          </div>

          <div class="topbar-right">
            @if (claseRelevante(); as info) {
              <a
                class="topbar-pill class-pill"
                [class.is-live]="info.enCurso"
                [routerLink]="['/proyector']"
                [queryParams]="{ claseId: info.clase.id }"
                [title]="info.enCurso ? 'Clase en curso — Abrir Proyector' : 'Próxima clase hoy — Abrir Proyector'"
              >
                <span class="pill-dot" [style.background]="info.enCurso ? 'var(--ok)' : info.clase.color"></span>
                <span class="pill-text">
                  <strong>{{ info.enCurso ? 'En curso' : info.horaInicio }}</strong>
                  <span class="pill-sep">·</span>
                  <span class="pill-name">{{ info.clase.asignatura }}</span>
                </span>
              </a>
            }

            @if (urgentesCount() > 0) {
              <a
                class="topbar-pill alert-pill"
                routerLink="/inicio"
                [title]="urgentesCount() + (urgentesCount() === 1 ? ' pendiente urgente' : ' pendientes urgentes') + ' — Ver en Inicio'"
              >
                <ui-icon name="alert" tone="bad" [size]="14" />
                <span>{{ urgentesCount() }} {{ urgentesCount() === 1 ? 'urgente' : 'urgentes' }}</span>
              </a>
            }

            @if (!isProyector()) {
              <a
                class="topbar-icon-btn"
                routerLink="/proyector"
                title="Abrir Proyector"
                aria-label="Abrir Proyector"
              >
                <ui-icon name="presentation" [size]="16" />
              </a>
            }

            <span class="topbar-divider topbar-date-sep" aria-hidden="true"></span>
            <span class="topbar-date">{{ fechaCorta() }}</span>
            <app-user-menu />
          </div>
        </header>

        <header class="mobile-header" aria-label="Barra superior móvil">
          <div class="mh-brand">
            <div class="brand-mark sm" aria-hidden="true">C</div>
            <strong>Cátedra</strong>
          </div>
          <div class="mh-actions">
            <button
              type="button"
              class="btn ghost sm"
              (click)="tema.cycleTheme()"
              [attr.aria-label]="'Cambiar tema: ' + temaLabel()"
            >
              <ui-icon [name]="themeIcon()" tone="accent2" [size]="18" />
            </button>
            <button
              type="button"
              class="btn ghost sm"
              (click)="mobileMenuOpen.set(true)"
              aria-label="Abrir menú completo"
            >
              <ui-icon name="menu" [size]="18" />
            </button>
          </div>
        </header>

        <main class="main-content" id="main-content">
          <router-outlet />
        </main>
      </div>

      @if (mobileMenuOpen()) {
        <div
          class="mob-backdrop"
          (click)="mobileMenuOpen.set(false)"
          aria-hidden="true"
        ></div>
        <aside class="mob-drawer" role="dialog" aria-modal="true" aria-label="Menú de navegación">
          <div class="mob-drawer-head">
            <div class="mh-brand">
              <div class="brand-mark sm" aria-hidden="true">C</div>
              <div>
                <strong>Cátedra</strong>
                <small>ULSA · León</small>
              </div>
            </div>
            <button
              type="button"
              class="btn ghost sm"
              (click)="mobileMenuOpen.set(false)"
              aria-label="Cerrar menú"
            >
              <ui-icon name="x" [size]="18" />
            </button>
          </div>

          <nav class="nav-groups">
            @for (group of groups; track group.title) {
              <div class="nav-group">
                <span class="nav-group-title">{{ group.title }}</span>
                @for (item of group.items; track item.route) {
                  <a
                    class="nav-link"
                    [routerLink]="item.route"
                    routerLinkActive="active"
                    (click)="mobileMenuOpen.set(false)"
                  >
                    <span class="nav-icon" aria-hidden="true">
                      <ui-icon [name]="item.icon" [size]="17" />
                    </span>
                    <span class="nav-label">{{ item.label }}</span>
                  </a>
                }
              </div>
            }
          </nav>

          <div class="sidebar-footer">
            <button
              type="button"
              class="footer-btn theme-btn"
              (click)="tema.cycleTheme()"
            >
              <span class="nav-icon footer-icon" aria-hidden="true">
                <ui-icon [name]="themeIcon()" tone="accent2" [size]="16" />
              </span>
              <span class="nav-label">Tema</span>
              <span class="theme-pill">{{ temaLabel() }}</span>
            </button>
          </div>
        </aside>
      }

      <nav class="mobile-bar" aria-label="Navegación móvil">
        @for (item of mobileItems; track item.route) {
          <a class="mobile-link" [routerLink]="item.route" routerLinkActive="active">
            <ui-icon [name]="item.icon" [size]="19" />
            <span>{{ item.label }}</span>
          </a>
        }
        <button
          type="button"
          class="mobile-link mob-more"
          (click)="mobileMenuOpen.set(true)"
          aria-label="Más módulos"
        >
          <ui-icon name="menu" [size]="19" />
          <span>Más</span>
        </button>
      </nav>
    </div>
  `,
  styles: `
    .shell {
      --topbar-h: 48px;
      --chrome-border: 1px solid color-mix(in srgb, var(--ac) 20%, var(--ln));
      display: flex;
      min-height: 100dvh;
      height: 100dvh;
      width: 100%;
      overflow: hidden;
      background: transparent;
    }

    .sidebar {
      width: 220px;
      height: 100dvh;
      flex: none;
      background: var(--surface-chrome);
      border-right: none;
      box-shadow: 2px 0 12px -8px rgba(13, 32, 22, 0.12);
      display: flex;
      flex-direction: column;
      padding: 0 0 12px;
      gap: 0;
      transition: width 260ms var(--ease);
      overflow: hidden;
      will-change: width;
      z-index: 15;
    }

    .shell.collapsed .sidebar {
      width: 72px;
      padding: 0 0 12px;
      align-items: center;
    }

    .brand {
      flex: none;
      display: flex;
      align-items: center;
      gap: 11px;
      width: 100%;
      height: var(--topbar-h);
      padding: 0 18px;
      border-bottom: var(--chrome-border);
      transition: padding 220ms var(--ease);
    }

    .shell.collapsed .brand {
      justify-content: center;
      padding: 0;
    }

    .brand-mark {
      width: 32px;
      height: 32px;
      border-radius: 9px;
      background: linear-gradient(135deg, var(--ac), var(--ac2));
      color: #ffffff;
      font-weight: 700;
      font-size: 15.5px;
      display: grid;
      place-items: center;
      flex: none;
      box-shadow: 0 5px 14px -4px color-mix(in srgb, var(--ac) 50%, transparent);
      transition: transform 220ms var(--ease);

      &.sm {
        width: 28px;
        height: 28px;
        font-size: 15px;
        border-radius: 8px;
      }
    }

    .brand-text {
      display: flex;
      flex-direction: column;
      line-height: 1.18;
      min-width: 0;
      flex: 1;
      overflow: hidden;
      white-space: nowrap;

      strong {
        font-size: 15.5px;
        font-weight: 700;
        letter-spacing: -0.01em;
        color: var(--ink);
        overflow: hidden;
        text-overflow: ellipsis;
      }

      small {
        font-size: 11.5px;
        color: var(--mu);
        overflow: hidden;
        text-overflow: ellipsis;
      }
    }

    .nav-groups {
      display: flex;
      flex-direction: column;
      gap: 12px;
      flex: 1 1 auto;
      min-height: 0;
      width: 100%;
      overflow-y: auto;
      overflow-x: hidden;
      padding: 12px 12px 6px;
      overscroll-behavior: contain;
    }

    .shell.collapsed .nav-groups {
      gap: 6px;
      padding: 12px 10px 6px;
    }

    .nav-group {
      display: flex;
      flex-direction: column;
      gap: 4px;
      width: 100%;
    }

    .nav-group-title {
      font-size: 10.5px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      color: color-mix(in srgb, var(--mu) 80%, transparent);
      padding: 2px 8px 3px;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .nav-group-divider {
      width: 28px;
      height: 1px;
      margin: 4px auto;
      border-radius: 999px;
      background: color-mix(in srgb, var(--ln) 70%, transparent);
    }

    /* Neumorphic icon tile */
    .nav-icon {
      display: grid;
      place-items: center;
      flex: none;
      width: 32px;
      height: 32px;
      border-radius: 10px;
      background: var(--surface-chrome);
      color: var(--mu);
      border: 1px solid color-mix(in srgb, var(--ln) 42%, transparent);
      box-shadow: var(--neu-shadow-sm);
      transition:
        background 180ms var(--ease),
        color 180ms var(--ease),
        border-color 180ms var(--ease),
        box-shadow 180ms var(--ease),
        transform 160ms var(--ease);
    }

    .nav-link,
    .footer-btn {
      position: relative;
      display: flex;
      align-items: center;
      gap: 11px;
      padding: 5px 10px 5px 6px;
      border-radius: 13px;
      text-decoration: none;
      color: var(--mu);
      font-size: 13.5px;
      font-weight: 500;
      border: 1px solid transparent;
      background: transparent;
      cursor: pointer;
      width: 100%;
      min-width: 0;
      text-align: left;
      white-space: nowrap;
      overflow: hidden;
      transition:
        background-color 160ms var(--ease),
        color 160ms var(--ease),
        border-color 160ms var(--ease),
        box-shadow 160ms var(--ease),
        padding 220ms var(--ease);

      .nav-label {
        flex: 1;
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      @media (hover: hover) {
        &:hover:not(.active) {
          background: color-mix(in srgb, var(--pn) 45%, transparent);
          color: var(--ink);

          .nav-icon {
            color: var(--ac);
            border-color: color-mix(in srgb, var(--ac) 32%, transparent);
          }
        }
      }

      &:active .nav-icon {
        box-shadow: var(--neu-shadow-inset);
        transform: scale(0.96);
      }

      &.active {
        background: var(--surface-chrome);
        border-color: color-mix(in srgb, var(--ln) 48%, transparent);
        box-shadow: var(--neu-shadow-inset);
        color: var(--ac);
        font-weight: 600;

        .nav-icon {
          background: linear-gradient(135deg, var(--ac), var(--ac2));
          border-color: transparent;
          color: #ffffff;
          box-shadow: 0 4px 12px -3px color-mix(in srgb, var(--ac) 52%, transparent);
        }
      }
    }

    .shell.collapsed .nav-link,
    .shell.collapsed .footer-btn {
      justify-content: center;
      padding: 4px;
      width: 44px;
      height: 44px;
      margin: 0 auto;
    }

    .sidebar-footer {
      flex: none;
      display: flex;
      flex-direction: column;
      gap: 6px;
      padding: 10px 12px 0;
      border-top: var(--chrome-border);
      width: 100%;
    }

    .shell.collapsed .sidebar-footer {
      padding: 10px 10px 0;
    }

    .footer-icon {
      width: 30px;
      height: 30px;
      border-radius: 9px;
    }

    .theme-pill {
      margin-left: auto;
      font-size: 11px;
      font-weight: 600;
      padding: 2px 8px;
      border-radius: var(--r-full);
      background: var(--surface-chrome);
      color: var(--ink);
      border: 1px solid color-mix(in srgb, var(--ln) 62%, transparent);
      box-shadow: var(--neu-shadow-inset);
    }

    .content-wrap {
      flex: 1;
      min-width: 0;
      display: flex;
      flex-direction: column;
      height: 100dvh;
      overflow: hidden;
    }

    .main-content {
      flex: 1;
      min-width: 0;
      width: 100%;
      overflow-y: auto;
      overflow-x: hidden;
      padding: clamp(14px, 2vw, 24px) clamp(14px, 2.2vw, 28px) 36px;
      -webkit-overflow-scrolling: touch;

      > *:not(router-outlet) {
        animation: ui-fade-in 180ms var(--ease);
      }
    }

    .mobile-header,
    .mobile-bar {
      display: none;
    }

    .mob-backdrop {
      position: fixed;
      inset: 0;
      background: rgba(11, 18, 26, 0.44);
      z-index: 95;
      animation: ui-fade-in 160ms var(--ease);
    }

    .mob-drawer {
      position: fixed;
      top: 0;
      left: 0;
      bottom: 0;
      width: min(290px, 84vw);
      background: var(--glass-bg-strong);
      border-right: var(--glass-border);
      box-shadow: var(--shadow-lg);
      backdrop-filter: var(--glass-blur-sm);
      -webkit-backdrop-filter: var(--glass-blur-sm);
      padding: 14px 12px calc(14px + env(safe-area-inset-bottom, 0px));
      display: flex;
      flex-direction: column;
      gap: 12px;
      overflow-y: auto;
      z-index: 96;
      animation: ui-slide-in-left 220ms var(--ease);
    }

    .mob-drawer-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding-bottom: 10px;
      border-bottom: 1px solid var(--ln);
    }

    .mh-brand {
      display: flex;
      align-items: center;
      gap: 8px;

      small {
        display: block;
        color: var(--mu);
        font-size: 11px;
        line-height: 1.1;
      }
    }

    .mh-actions {
      display: flex;
      align-items: center;
      gap: 4px;
    }

    @media (max-width: 1024px) and (min-width: 761px) {
      .sidebar {
        width: 200px;
      }
    }

    .topbar {
      position: relative;
      flex: none;
      height: var(--topbar-h);
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 0 clamp(14px, 2vw, 24px);
      background: var(--surface-chrome);
      border-bottom: var(--chrome-border);
      box-shadow: 0 2px 10px -6px rgba(13, 32, 22, 0.08);
      z-index: 12;

      &::before {
        content: '';
        position: absolute;
        left: 0;
        top: 50%;
        transform: translateY(-50%);
        width: 2px;
        height: 58%;
        border-radius: 999px;
        background: linear-gradient(
          to bottom,
          transparent,
          color-mix(in srgb, var(--ac) 58%, var(--ln)) 24%,
          color-mix(in srgb, var(--ac) 58%, var(--ln)) 76%,
          transparent
        );
        pointer-events: none;
      }
    }

    .topbar-left,
    .topbar-right {
      display: flex;
      align-items: center;
      gap: 10px;
      min-width: 0;
    }

    .topbar-left {
      flex: 1 1 auto;
    }

    .topbar-right {
      flex: none;
    }

    .topbar-toggle,
    .topbar-icon-btn {
      width: 32px;
      height: 32px;
      padding: 0;
      border-radius: 9px;
      border: 1px solid color-mix(in srgb, var(--ln) 55%, transparent);
      background: var(--surface-chrome);
      color: var(--mu);
      box-shadow: var(--neu-shadow-sm);
      display: grid;
      place-items: center;
      cursor: pointer;
      flex: none;
      text-decoration: none;
      transition:
        color 160ms var(--ease),
        border-color 160ms var(--ease),
        background-color 160ms var(--ease),
        box-shadow 160ms var(--ease),
        transform 120ms var(--ease);

      @media (hover: hover) {
        &:hover {
          color: var(--ac);
          border-color: color-mix(in srgb, var(--ac) 42%, transparent);
        }
      }

      &:active {
        transform: scale(0.96);
        box-shadow: var(--neu-shadow-inset);
      }
    }

    .topbar-pill {
      display: inline-flex;
      align-items: center;
      gap: 7px;
      height: 30px;
      padding: 0 11px;
      border-radius: var(--r-full);
      text-decoration: none;
      font-size: 12px;
      font-weight: 500;
      color: var(--ink);
      background: var(--surface-chrome);
      border: 1px solid color-mix(in srgb, var(--ln) 62%, transparent);
      box-shadow: var(--neu-shadow-sm);
      white-space: nowrap;
      max-width: 240px;
      transition: border-color 150ms var(--ease), color 150ms var(--ease), box-shadow 150ms var(--ease);

      @media (hover: hover) {
        &:hover {
          border-color: color-mix(in srgb, var(--ac) 48%, transparent);
          color: var(--ac);
        }
      }

      &:active {
        box-shadow: var(--neu-shadow-inset);
      }
    }

    .class-pill.is-live {
      border-color: color-mix(in srgb, var(--ok) 48%, var(--ln));
      color: var(--ok);
    }

    .pill-dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      flex: none;
    }

    .pill-text {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      min-width: 0;
      overflow: hidden;
    }

    .pill-sep {
      color: var(--mu);
    }

    .pill-name {
      overflow: hidden;
      text-overflow: ellipsis;
      color: var(--mu);
    }

    .alert-pill {
      color: var(--bad);
      border-color: color-mix(in srgb, var(--bad) 42%, var(--ln));
      background: color-mix(in srgb, var(--bad) 8%, var(--surface-chrome));
      font-weight: 600;
    }

    .topbar-date {
      font-size: 12px;
      font-weight: 600;
      color: var(--mu);
      text-transform: capitalize;
      white-space: nowrap;
      font-variant-numeric: tabular-nums;
    }

    @media (max-width: 1080px) {
      .topbar-date,
      .topbar-date-sep {
        display: none;
      }
    }

    @media (max-width: 920px) {
      .class-pill {
        display: none;
      }
    }

    .topbar-divider {
      width: 1px;
      height: 18px;
      background: color-mix(in srgb, var(--ln) 65%, transparent);
      flex: none;
    }

    .topbar-title {
      font-size: 13.5px;
      font-weight: 600;
      color: var(--mu);
      letter-spacing: -0.005em;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    @media (max-width: 760px) {
      .topbar {
        display: none;
      }

      .sidebar {
        display: none;
      }

      .mobile-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 8px 14px;
        background: var(--glass-bg);
        border-bottom: 1px solid color-mix(in srgb, var(--ln) 75%, transparent);
        backdrop-filter: var(--glass-blur-sm);
        -webkit-backdrop-filter: var(--glass-blur-sm);
        flex: none;
        z-index: 20;
      }

      .main-content {
        padding: 12px 12px calc(76px + env(safe-area-inset-bottom, 0px));
      }

      .mobile-bar {
        position: fixed;
        left: 0;
        right: 0;
        bottom: 0;
        height: calc(62px + env(safe-area-inset-bottom, 0px));
        background: var(--glass-bg);
        border-top: 1px solid color-mix(in srgb, var(--ln) 75%, transparent);
        backdrop-filter: var(--glass-blur-sm);
        -webkit-backdrop-filter: var(--glass-blur-sm);
        display: grid;
        grid-template-columns: repeat(5, 1fr);
        align-items: center;
        padding: 0 4px env(safe-area-inset-bottom, 0px);
        z-index: 80;
        box-shadow: 0 -4px 18px -6px rgba(15, 27, 36, 0.12);
      }

      .mobile-link {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 2px;
        text-decoration: none;
        color: var(--mu);
        font-size: 11px;
        font-weight: 500;
        padding: 6px 2px;
        min-width: 0;
        border: 0;
        background: transparent;
        cursor: pointer;

        span {
          max-width: 100%;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        &.active {
          color: var(--ac);
          font-weight: 600;
        }
      }
    }
  `,
})
export class Shell {
  private readonly router = inject(Router);
  private readonly clasesStore = inject(ClasesStore);
  private readonly planesStore = inject(PlanesStore);
  private readonly tareasStore = inject(TareasStore);
  protected readonly tema = inject(TemaService);
  protected readonly collapsed = signal(false);
  protected readonly mobileMenuOpen = signal(false);

  private readonly currentUrl = toSignal(
    this.router.events.pipe(
      filter((e): e is NavigationEnd => e instanceof NavigationEnd),
      map((e) => e.urlAfterRedirects),
      startWith(this.router.url),
    ),
    { initialValue: this.router.url },
  );

  protected readonly currentTitle = computed(() => {
    const url = this.currentUrl().split('?')[0];
    if (url === '/ajustes' || url.startsWith('/ajustes/')) return 'Ajustes';
    for (const g of this.groups) {
      const match = g.items.find((item) => url === item.route || url.startsWith(`${item.route}/`));
      if (match) return match.label;
    }
    return 'Cátedra';
  });

  protected readonly isProyector = computed(() =>
    this.currentUrl().split('?')[0].startsWith('/proyector'),
  );

  protected readonly fechaCorta = computed(() =>
    new Date().toLocaleDateString('es-NI', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
    }),
  );

  protected readonly urgentesCount = computed(() => {
    const planesUrgentes = this.planesStore
      .pendientesEntrega()
      .filter((p) => this.planesStore.semaforoPlazo(p) === 'bad').length;
    return planesUrgentes + this.tareasStore.vencidas().length;
  });

  protected readonly claseRelevante = computed(() => {
    const day = new Date().getDay();
    if (day < 1 || day > 6) return null;
    const hoy = this.clasesStore
      .activas()
      .filter((c) => c.dia === (day as DiaSemana))
      .sort((a, b) => a.horario.localeCompare(b.horario));
    if (hoy.length === 0) return null;

    const now = new Date();
    const cur = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

    for (const c of hoy) {
      const [ini, fin] = c.horario.split('–').map((p) => p.trim());
      if (ini && fin && cur >= ini && cur <= fin) {
        return { clase: c, enCurso: true, horaInicio: ini };
      }
    }
    for (const c of hoy) {
      const [ini] = c.horario.split('–').map((p) => p.trim());
      if (ini && cur < ini) {
        return { clase: c, enCurso: false, horaInicio: ini };
      }
    }
    return null;
  });

  protected readonly groups: NavGroup[] = [
    {
      title: 'Principal',
      items: [
        { label: 'Inicio', route: '/inicio', icon: 'home' },
        { label: 'Mis clases', route: '/clases', icon: 'book' },
        { label: 'Horario', route: '/horario', icon: 'calendar' },
        { label: 'Tareas', route: '/tareas', icon: 'check-square' },
        { label: 'Estudiantes', route: '/estudiantes', icon: 'users' },
        { label: 'Notas', route: '/notas', icon: 'table' },
      ],
    },
    {
      title: 'Planificación',
      items: [
        { label: 'Planes', route: '/planificacion/planes', icon: 'clipboard' },
        { label: 'Sílabus', route: '/planificacion/syllabus', icon: 'compass' },
        { label: 'Repertorio', route: '/planificacion/repertorio', icon: 'library' },
      ],
    },
    {
      title: 'Aula y Lab',
      items: [
        { label: 'Proyector', route: '/proyector', icon: 'presentation' },
        { label: 'Laboratorio', route: '/laboratorio', icon: 'flask' },
      ],
    },
    {
      title: 'Sistema',
      items: [{ label: 'Ajustes', route: '/ajustes', icon: 'settings' }],
    },
  ];

  protected readonly mobileItems: NavItem[] = [
    { label: 'Inicio', route: '/inicio', icon: 'home' },
    { label: 'Clases', route: '/clases', icon: 'book' },
    { label: 'Planes', route: '/planificacion/planes', icon: 'clipboard' },
    { label: 'Proyector', route: '/proyector', icon: 'presentation' },
  ];

  protected themeIcon(): IconName {
    switch (this.tema.theme()) {
      case 'light':
        return 'sun';
      case 'dark':
        return 'moon';
      default:
        return 'sun-moon';
    }
  }

  protected temaLabel(): string {
    switch (this.tema.theme()) {
      case 'light':
        return 'Claro';
      case 'dark':
        return 'Oscuro';
      default:
        return 'Auto';
    }
  }
}
