import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Clase, DiaSemana } from '../../core/models';
import { ClasesStore } from '../../core/services/clases.store';
import { PlanesStore } from '../../core/services/planes.store';
import { TareasStore } from '../../core/services/tareas.store';
import {
  ChipTone,
  IconName,
  UiCard,
  UiChip,
  UiIcon,
  UiProgressRing,
  UiStateBanner,
} from '../../shared/ui';

interface AlertaItem {
  id: string;
  severity: 'bad' | 'warn' | 'accent';
  icon: IconName;
  titulo: string;
  detalle: string;
  accionLabel: string;
  route: string;
  queryParams?: Record<string, string>;
}

interface DiaCarga {
  dia: DiaSemana;
  label: string;
  count: number;
  pct: number;
  isHoy: boolean;
}

interface DonutSegment {
  label: string;
  count: number;
  pct: number;
  color: string;
  dashArray: string;
  dashOffset: number;
}

const DIAS_CORTO: Record<DiaSemana, string> = {
  1: 'Lun',
  2: 'Mar',
  3: 'Mié',
  4: 'Jue',
  5: 'Vie',
  6: 'Sáb',
};

@Component({
  selector: 'app-inicio',
  imports: [RouterLink, UiCard, UiChip, UiProgressRing, UiIcon, UiStateBanner],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="page-head">
      <div>
        <h1>{{ saludo() }}</h1>
        <p class="sub">{{ fechaHoy() }}</p>
      </div>
      <div class="head-actions">
        <a class="btn" routerLink="/proyector">
          <ui-icon name="presentation" [size]="15" />
          Proyector
        </a>
        <a class="btn" routerLink="/clases">Mis clases</a>
        <a class="btn primary" routerLink="/planificacion/planes">
          <ui-icon name="plus" [size]="15" />
          Plan semanal
        </a>
      </div>
    </header>

    @if (clasesStore.loading() || tareasStore.loading() || planesStore.loading()) {
      <ui-state-banner
        kind="loading"
        title="Sincronizando tu espacio docente"
        message="Cargando clases, planes semanales y tareas desde IndexedDB…"
      />
    }

    <!-- KPI Strip -->
    <section class="kpis" aria-label="Indicadores principales">
      <ui-card>
        <div class="kpi">
          <div class="kpi-head">
            <span class="kpi-label">Clases hoy</span>
            <ui-icon name="book" tone="accent" variant="badge" [size]="15" />
          </div>
          <strong class="kpi-val">{{ clasesHoy().length }}</strong>
          <small class="kpi-sub">{{ clasesStore.activas().length }} activas / sem</small>
        </div>
      </ui-card>

      <ui-card>
        <div class="kpi">
          <div class="kpi-head">
            <span class="kpi-label">Tareas vencidas</span>
            <ui-icon
              name="alert"
              [tone]="tareasStore.vencidas().length > 0 ? 'bad' : 'ok'"
              variant="badge"
              [size]="15"
            />
          </div>
          <strong class="kpi-val" [class.bad]="tareasStore.vencidas().length > 0">
            {{ tareasStore.vencidas().length }}
          </strong>
          <small class="kpi-sub">{{ tareasStore.paraHoy().length }} para hoy</small>
        </div>
      </ui-card>

      <ui-card>
        <div class="kpi">
          <div class="kpi-head">
            <span class="kpi-label">Entregas ≤ 3 días</span>
            <ui-icon name="calendar" tone="warn" variant="badge" [size]="15" />
          </div>
          <strong class="kpi-val warn">{{ tareasStore.proximas3Dias().length }}</strong>
          <small class="kpi-sub">{{ tareasStore.pendientes().length }} pendientes</small>
        </div>
      </ui-card>

      <ui-card>
        <div class="kpi">
          <div class="kpi-head">
            <span class="kpi-label">Planes pendientes</span>
            <ui-icon
              name="clipboard"
              [tone]="planesUrgentesCount() > 0 ? 'bad' : 'accent2'"
              variant="badge"
              [size]="15"
            />
          </div>
          <strong class="kpi-val" [class.bad]="planesUrgentesCount() > 0">
            {{ planesStore.pendientesEntrega().length }}
          </strong>
          <small class="kpi-sub">{{ planesUrgentesCount() }} urgente (&lt;24 h)</small>
        </div>
      </ui-card>

      <ui-card>
        <div class="kpi">
          <div class="kpi-head">
            <span class="kpi-label">Avance promedio</span>
            <ui-icon name="check-circle" tone="ok" variant="badge" [size]="15" />
          </div>
          <strong class="kpi-val ok">{{ clasesStore.progresoPromedio() }}%</strong>
          <div class="mini-bar" aria-hidden="true">
            <span [style.width.%]="clasesStore.progresoPromedio()"></span>
          </div>
        </div>
      </ui-card>

      <ui-card>
        <div class="kpi">
          <div class="kpi-head">
            <span class="kpi-label">Completadas</span>
            <ui-icon name="chart-line" tone="accent" variant="badge" [size]="15" />
          </div>
          <strong class="kpi-val">{{ tasaCompletadas() }}%</strong>
          <small class="kpi-sub">
            {{ tareasStore.completadas().length }}/{{ tareasStore.tareas().length }} tareas
          </small>
        </div>
      </ui-card>
    </section>

    <!-- Row 1: Alerts + Task Status Donut -->
    <section class="dash-row dash-row-hero">
      <ui-card>
        <div class="card-title-row">
          <div class="title-with-badge">
            <h2>Alertas y notificaciones</h2>
            @if (alertas().length > 0) {
              <ui-chip [tone]="alertasCriticas() > 0 ? 'bad' : 'warn'">
                {{ alertas().length }} {{ alertas().length === 1 ? 'activa' : 'activas' }}
              </ui-chip>
            }
          </div>
          <span class="meta-hint">Normativa Art. 20 · Hoy</span>
        </div>

        @if (alertas().length === 0) {
          <div class="all-clear">
            <ui-icon name="check-circle" tone="ok" variant="badge" [size]="18" />
            <div>
              <strong>Todo al día</strong>
              <p>No tienes alertas urgentes, planes vencidos ni tareas atrasadas.</p>
            </div>
          </div>
        } @else {
          <div class="alerts-list">
            @for (a of alertas(); track a.id) {
              <div class="alert-item" [attr.data-sev]="a.severity">
                <ui-icon
                  [name]="a.icon"
                  [tone]="a.severity === 'bad' ? 'bad' : a.severity === 'warn' ? 'warn' : 'accent'"
                  variant="badge"
                  [size]="15"
                />
                <div class="row-main">
                  <strong>{{ a.titulo }}</strong>
                  <small>{{ a.detalle }}</small>
                </div>
                <a class="btn sm" [routerLink]="[a.route]" [queryParams]="a.queryParams">
                  {{ a.accionLabel }}
                </a>
              </div>
            }
          </div>
        }
      </ui-card>

      <ui-card>
        <div class="card-title-row">
          <h2>Distribución de tareas</h2>
          <a class="link-sm" routerLink="/tareas">Ver todas →</a>
        </div>

        <div class="donut-wrap">
          <div class="donut-box" role="img" [attr.aria-label]="'Total ' + tareasStore.tareas().length + ' tareas'">
            <svg width="144" height="144" viewBox="0 0 144 144">
              <circle class="donut-track" cx="72" cy="72" r="54" stroke-width="16" fill="none" />
              @for (seg of donutSegments(); track seg.label) {
                <circle
                  class="donut-seg"
                  cx="72"
                  cy="72"
                  r="54"
                  stroke-width="16"
                  fill="none"
                  [attr.stroke]="seg.color"
                  [attr.stroke-dasharray]="seg.dashArray"
                  [attr.stroke-dashoffset]="seg.dashOffset"
                />
              }
            </svg>
            <div class="donut-center">
              <strong>{{ tareasStore.tareas().length }}</strong>
              <small>tareas</small>
            </div>
          </div>

          <div class="legend-list">
            @for (seg of donutLegend(); track seg.label) {
              <div class="legend-row">
                <span class="dot" [style.background]="seg.color"></span>
                <span class="legend-label">{{ seg.label }}</span>
                <strong class="legend-val">{{ seg.count }}</strong>
                <small class="legend-pct">{{ seg.pct }}%</small>
              </div>
            }
          </div>
        </div>
      </ui-card>
    </section>

    <!-- Row 2: Weekly Load Chart + Class Progress Bars -->
    <section class="dash-row dash-row-even">
      <ui-card>
        <div class="card-title-row">
          <h2>Carga docente semanal</h2>
          <a class="link-sm" routerLink="/horario">Ver horario →</a>
        </div>

        <div class="bar-chart" role="img" aria-label="Clases programadas de lunes a viernes">
          @for (d of cargaSemanal(); track d.dia) {
            <div class="bar-col" [class.today]="d.isHoy">
              <span class="bar-count">{{ d.count }}</span>
              <div class="bar-track">
                <div class="bar-fill" [style.height.%]="d.pct"></div>
              </div>
              <span class="bar-label">{{ d.label }}</span>
            </div>
          }
        </div>
      </ui-card>

      <ui-card>
        <div class="card-title-row">
          <h2>Avance del temario por clase</h2>
          <a class="link-sm" routerLink="/clases">Detalle →</a>
        </div>

        @if (clasesStore.activas().length === 0) {
          <p class="empty">Aún no tienes clases activas registradas.</p>
        } @else {
          <div class="prog-bars">
            @for (c of clasesStore.activas().slice(0, 6); track c.id) {
              <div class="prog-bar-row">
                <ui-progress-ring
                  [value]="clasesStore.progresoClase(c)"
                  [color]="c.color"
                  [size]="38"
                  [stroke]="4"
                />
                <div class="prog-bar-body">
                  <div class="prog-bar-head">
                    <strong>{{ c.asignatura }} · {{ c.grupo }}</strong>
                    <span class="tabular">{{ clasesStore.progresoClase(c) }}%</span>
                  </div>
                  <div class="h-track">
                    <span
                      class="h-fill"
                      [style.width.%]="clasesStore.progresoClase(c)"
                      [style.background]="c.color"
                    ></span>
                  </div>
                </div>
              </div>
            }
          </div>
        }
      </ui-card>
    </section>

    <!-- Row 3: Today's Classes + Plans + Upcoming Tasks -->
    <section class="dash-row dash-row-even">
      <ui-card>
        <div class="card-title-row">
          <h2>Clases de hoy</h2>
          <a class="link-sm" routerLink="/horario">Horario →</a>
        </div>
        @if (clasesHoy().length === 0) {
          <p class="empty">No tienes clases programadas para hoy.</p>
        } @else {
          <div class="list list-scroll">
            @for (c of clasesHoy(); track c.id) {
              <div class="row-item">
                <span class="dot" [style.background]="c.color"></span>
                <div class="row-main">
                  <strong>{{ c.asignatura }} · {{ c.grupo }}</strong>
                  <small>{{ c.horario }} · Aula {{ c.aula }} · {{ c.temaActual }}</small>
                </div>
                <ui-chip [tone]="estadoClaseTone(c)">{{ estadoClaseLabel(c) }}</ui-chip>
                <a class="btn sm primary" [routerLink]="['/proyector']" [queryParams]="{ claseId: c.id }">
                  <ui-icon name="play" [size]="13" />
                  Dar clase
                </a>
              </div>
            }
          </div>
        }
      </ui-card>

      <ui-card>
        <div class="card-title-row">
          <h2>Planes por entregar (Art. 20)</h2>
          <a class="link-sm" routerLink="/planificacion/planes">Ir a planes →</a>
        </div>
        @if (planesStore.pendientesEntrega().length === 0) {
          <p class="empty">Todos tus planes semanales están entregados o aún no creas uno.</p>
        } @else {
          <div class="list list-scroll">
            @for (p of planesStore.pendientesEntrega(); track p.id) {
              <div class="row-item">
                <div class="row-main">
                  <strong>{{ p.asignatura }} — {{ p.unidadTitulo }}</strong>
                  <small>
                    1.er encuentro: {{ p.fechaPrimerEncuentro || 'Sin fecha' }} · {{ p.estado }}
                  </small>
                </div>
                <ui-chip [tone]="semaforoTone(planesStore.semaforoPlazo(p))">
                  {{ semaforoLabel(planesStore.semaforoPlazo(p)) }}
                </ui-chip>
                <a class="btn sm" [routerLink]="['/planificacion/planes']" [queryParams]="{ planId: p.id }">
                  Editar
                </a>
              </div>
            }
          </div>
        }
      </ui-card>
    </section>

    <section class="dash-row">
      <ui-card>
        <div class="card-title-row">
          <h2>Próximas entregas</h2>
          <a class="link-sm" routerLink="/tareas">Ver todas →</a>
        </div>
        @if (proximasTareas().length === 0) {
          <p class="empty">No hay tareas pendientes.</p>
        } @else {
          <div class="tasks-grid">
            @for (t of proximasTareas(); track t.id) {
              <div class="row-item">
                <input
                  type="checkbox"
                  [checked]="t.completada"
                  (change)="tareasStore.toggleCompletada(t.id)"
                  [attr.aria-label]="'Marcar ' + t.titulo"
                />
                <div class="row-main">
                  <strong>{{ t.titulo }}</strong>
                  <small>{{ nombreClase(t.claseId) }} · {{ t.tipo }}</small>
                </div>
                <ui-chip [tone]="t.prioridad === 'alta' ? 'bad' : t.prioridad === 'media' ? 'warn' : 'neutral'">
                  {{ t.fechaEntrega || 'Sin fecha' }}
                </ui-chip>
              </div>
            }
          </div>
        }
      </ui-card>
    </section>
  `,
  styles: `
    .page-head {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      margin-bottom: 16px;
      h1 { margin: 0; font-size: clamp(22px, 2.4vw, 28px); font-weight: 700; }
      .sub { margin: 2px 0 0; color: var(--mu); text-transform: capitalize; font-size: 13.5px; }
    }
    .head-actions { display: flex; gap: 8px; flex-wrap: wrap; }
    .kpis {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 168px), 1fr));
      gap: 12px;
      margin-bottom: 16px;
    }
    .kpi { display: flex; flex-direction: column; gap: 2px; }
    .kpi-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 2px; }
    .kpi-label { font-size: 12px; font-weight: 500; color: var(--mu); }
    .kpi-val {
      font-size: 26px;
      font-weight: 700;
      line-height: 1.1;
      font-variant-numeric: tabular-nums;
      &.warn { color: var(--warn); }
      &.ok { color: var(--ok); }
      &.bad { color: var(--bad); }
    }
    .kpi-sub { font-size: 11.5px; color: var(--mu); font-variant-numeric: tabular-nums; }
    .mini-bar {
      height: 5px;
      border-radius: var(--r-full);
      background: var(--gr);
      overflow: hidden;
      margin-top: 5px;
      span { display: block; height: 100%; background: var(--ok); border-radius: inherit; transition: width 350ms var(--ease); }
    }
    .dash-row { display: grid; gap: 16px; margin-bottom: 16px; }
    .dash-row-hero { grid-template-columns: minmax(0, 1.55fr) minmax(0, 1fr); }
    .dash-row-even { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    @media (max-width: 960px) {
      .dash-row-hero, .dash-row-even { grid-template-columns: 1fr; }
    }
    .card-title-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      flex-wrap: wrap;
      margin-bottom: 12px;
      h2 { margin: 0; font-size: 15.5px; font-weight: 700; }
    }
    .title-with-badge { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
    .meta-hint { font-size: 12px; color: var(--mu); }
    .link-sm { font-size: 12.5px; color: var(--ac); text-decoration: none; font-weight: 500; }
    .alerts-list, .list { display: flex; flex-direction: column; gap: 8px; }
    .alerts-list {
      max-height: 188px;
      overflow-y: auto;
      padding-right: 4px;
      overscroll-behavior: contain;
    }
    .list-scroll {
      max-height: 210px;
      overflow-y: auto;
      padding-right: 4px;
      overscroll-behavior: contain;
    }
    .alert-item, .row-item {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 8px 10px;
      border-radius: var(--r);
      background: var(--surface-base);
      border: 1px solid var(--ln);
    }
    .alert-item[data-sev='bad'] {
      background: color-mix(in srgb, var(--bad) 6%, var(--pn));
      border-color: color-mix(in srgb, var(--bad) 36%, var(--ln));
    }
    .alert-item[data-sev='warn'] {
      background: color-mix(in srgb, var(--warn) 6%, var(--pn));
      border-color: color-mix(in srgb, var(--warn) 36%, var(--ln));
    }
    .all-clear {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 14px;
      border-radius: var(--r);
      background: color-mix(in srgb, var(--ok) 7%, var(--pn));
      border: 1px solid color-mix(in srgb, var(--ok) 30%, var(--ln));
      strong { display: block; font-size: 14px; }
      p { margin: 2px 0 0; font-size: 12.5px; color: var(--mu); }
    }
    .donut-wrap {
      display: flex;
      align-items: center;
      gap: 18px;
      flex-wrap: wrap;
      justify-content: center;
    }
    .donut-box {
      position: relative;
      width: 144px;
      height: 144px;
      flex: none;
      svg { transform: rotate(-90deg); }
    }
    .donut-track { stroke: var(--gr); }
    .donut-seg { transition: stroke-dasharray 400ms var(--ease), stroke-dashoffset 400ms var(--ease); }
    .donut-center {
      position: absolute;
      inset: 0;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      line-height: 1.05;
      strong { font-size: 24px; font-weight: 700; font-variant-numeric: tabular-nums; }
      small { font-size: 11.5px; color: var(--mu); }
    }
    .legend-list { flex: 1; min-width: 150px; display: flex; flex-direction: column; gap: 7px; }
    .legend-row { display: grid; grid-template-columns: 10px 1fr auto auto; align-items: center; gap: 8px; font-size: 12.5px; }
    .legend-label { color: var(--ink); }
    .legend-val { font-variant-numeric: tabular-nums; }
    .legend-pct { color: var(--mu); min-width: 32px; text-align: right; font-variant-numeric: tabular-nums; }
    .bar-chart { display: grid; grid-template-columns: repeat(6, 1fr); gap: 8px; height: 154px; align-items: end; padding-top: 8px; }
    .bar-col {
      height: 100%;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 6px;
      &.today .bar-label { color: var(--ac); font-weight: 700; }
      &.today .bar-fill { background: var(--ac); }
    }
    .bar-count { font-size: 12px; font-weight: 600; color: var(--mu); font-variant-numeric: tabular-nums; }
    .bar-track {
      flex: 1;
      width: min(44px, 100%);
      border-radius: 10px;
      background: var(--gr);
      display: flex;
      align-items: flex-end;
      overflow: hidden;
    }
    .bar-fill {
      width: 100%;
      min-height: 4px;
      border-radius: 10px 10px 4px 4px;
      background: color-mix(in srgb, var(--ac) 48%, var(--pn));
      transition: height 350ms var(--ease);
    }
    .bar-label { font-size: 12px; color: var(--mu); }
    .prog-bars {
      display: flex;
      flex-direction: column;
      gap: 10px;
      max-height: 168px;
      overflow-y: auto;
      padding-right: 4px;
      overscroll-behavior: contain;
    }
    .prog-bar-row { display: flex; align-items: center; gap: 10px; }
    .prog-bar-body { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 4px; }
    .prog-bar-head {
      display: flex;
      justify-content: space-between;
      gap: 8px;
      font-size: 12.5px;
      strong { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    }
    .tabular { font-variant-numeric: tabular-nums; font-weight: 600; color: var(--mu); }
    .h-track { height: 7px; border-radius: var(--r-full); background: var(--gr); overflow: hidden; }
    .h-fill { display: block; height: 100%; border-radius: inherit; transition: width 350ms var(--ease); }
    .tasks-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 280px), 1fr)); gap: 10px; }
    .dot { width: 10px; height: 10px; border-radius: 50%; flex: none; }
    .row-main {
      flex: 1;
      min-width: 0;
      display: flex;
      flex-direction: column;
      strong { font-size: 13px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      small { font-size: 11.5px; color: var(--mu); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    }
    .empty { margin: 0; color: var(--mu); font-size: 13px; }
    @media (max-width: 560px) {
      .alert-item, .row-item { flex-wrap: wrap; }
      .kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    }
  `,
})
export class InicioPage {
  protected readonly clasesStore = inject(ClasesStore);
  protected readonly tareasStore = inject(TareasStore);
  protected readonly planesStore = inject(PlanesStore);

  private readonly donutCircumference = 2 * Math.PI * 54;

  protected readonly saludo = computed(() => {
    const h = new Date().getHours();
    if (h < 12) return 'Buenos días';
    if (h < 19) return 'Buenas tardes';
    return 'Buenas noches';
  });

  protected readonly fechaHoy = computed(() =>
    new Date().toLocaleDateString('es-NI', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }),
  );

  protected readonly clasesHoy = computed(() => {
    const day = new Date().getDay();
    if (day < 1 || day > 6) return [];
    return this.clasesStore
      .activas()
      .filter((c) => c.dia === (day as DiaSemana))
      .sort((a, b) => a.horario.localeCompare(b.horario));
  });

  protected readonly proximasTareas = computed(() =>
    [...this.tareasStore.pendientes()]
      .sort((a, b) => (a.fechaEntrega || '9999').localeCompare(b.fechaEntrega || '9999'))
      .slice(0, 6),
  );

  protected readonly planesUrgentesCount = computed(
    () =>
      this.planesStore
        .pendientesEntrega()
        .filter((p) => this.planesStore.semaforoPlazo(p) === 'bad').length,
  );

  protected readonly tasaCompletadas = computed(() => {
    const total = this.tareasStore.tareas().length;
    if (total === 0) return 0;
    return Math.round((this.tareasStore.completadas().length / total) * 100);
  });

  protected readonly alertas = computed<AlertaItem[]>(() => {
    const items: AlertaItem[] = [];

    for (const p of this.planesStore.pendientesEntrega()) {
      const sem = this.planesStore.semaforoPlazo(p);
      if (sem === 'bad') {
        items.push({
          id: `plan-bad-${p.id}`,
          severity: 'bad',
          icon: 'alert',
          titulo: `Plan urgente (<24 h): ${p.asignatura}`,
          detalle: `${p.unidadTitulo} · 1.er encuentro: ${p.fechaPrimerEncuentro || 'Sin fecha'}`,
          accionLabel: 'Revisar',
          route: '/planificacion/planes',
          queryParams: { planId: p.id },
        });
      } else if (sem === 'warn') {
        items.push({
          id: `plan-warn-${p.id}`,
          severity: 'warn',
          icon: 'clipboard',
          titulo: `Plan próximo (<48 h): ${p.asignatura}`,
          detalle: `${p.unidadTitulo} · Estado: ${p.estado}`,
          accionLabel: 'Editar',
          route: '/planificacion/planes',
          queryParams: { planId: p.id },
        });
      }
    }

    const vencidas = this.tareasStore.vencidas();
    if (vencidas.length > 0) {
      items.push({
        id: 'tareas-vencidas',
        severity: 'bad',
        icon: 'check-square',
        titulo: `${vencidas.length} ${vencidas.length === 1 ? 'tarea vencida' : 'tareas vencidas'}`,
        detalle: vencidas
          .slice(0, 2)
          .map((t) => t.titulo)
          .join(' · '),
        accionLabel: 'Resolver',
        route: '/tareas',
      });
    }

    const hoy = this.tareasStore.paraHoy();
    if (hoy.length > 0) {
      items.push({
        id: 'tareas-hoy',
        severity: 'warn',
        icon: 'calendar',
        titulo: `${hoy.length} ${hoy.length === 1 ? 'entrega vence hoy' : 'entregas vencen hoy'}`,
        detalle: hoy
          .slice(0, 2)
          .map((t) => t.titulo)
          .join(' · '),
        accionLabel: 'Ver tareas',
        route: '/tareas',
      });
    }

    const enCurso = this.clasesHoy().find((c) => this.estadoClaseLabel(c) === 'En curso');
    if (enCurso) {
      items.push({
        id: `clase-curso-${enCurso.id}`,
        severity: 'accent',
        icon: 'play',
        titulo: `Clase en curso: ${enCurso.asignatura} (${enCurso.grupo})`,
        detalle: `${enCurso.horario} · Aula ${enCurso.aula}`,
        accionLabel: 'Proyector',
        route: '/proyector',
        queryParams: { claseId: enCurso.id },
      });
    }

    return items.slice(0, 5);
  });

  protected readonly alertasCriticas = computed(
    () => this.alertas().filter((a) => a.severity === 'bad').length,
  );

  protected readonly cargaSemanal = computed<DiaCarga[]>(() => {
    const today = new Date().getDay();
    const activas = this.clasesStore.activas();
    const dias: DiaSemana[] = [1, 2, 3, 4, 5, 6];
    const counts = dias.map((d) => activas.filter((c) => c.dia === d).length);
    const max = Math.max(1, ...counts);
    return dias.map((dia, i) => ({
      dia,
      label: DIAS_CORTO[dia],
      count: counts[i],
      pct: counts[i] > 0 ? Math.max(16, Math.round((counts[i] / max) * 100)) : 4,
      isHoy: today === dia,
    }));
  });

  protected readonly donutLegend = computed<DonutSegment[]>(() => {
    const total = this.tareasStore.tareas().length;
    const vencidas = this.tareasStore.vencidas().length;
    const hoy = this.tareasStore.paraHoy().length;
    const otrasPend = Math.max(0, this.tareasStore.pendientes().length - vencidas - hoy);
    const comp = this.tareasStore.completadas().length;

    const raw = [
      { label: 'Vencidas', count: vencidas, color: 'var(--bad)' },
      { label: 'Para hoy', count: hoy, color: 'var(--warn)' },
      { label: 'Pendientes', count: otrasPend, color: 'var(--ac)' },
      { label: 'Completadas', count: comp, color: 'var(--ok)' },
    ];

    let offset = 0;
    return raw.map((item) => {
      const ratio = total > 0 ? item.count / total : 0;
      const len = ratio * this.donutCircumference;
      const seg: DonutSegment = {
        ...item,
        pct: total > 0 ? Math.round(ratio * 100) : 0,
        dashArray: `${len.toFixed(2)} ${this.donutCircumference.toFixed(2)}`,
        dashOffset: -offset,
      };
      offset += len;
      return seg;
    });
  });

  protected readonly donutSegments = computed(() =>
    this.donutLegend().filter((s) => s.count > 0),
  );

  protected nombreClase(claseId: string): string {
    const c = this.clasesStore.clases().find((x) => x.id === claseId);
    return c ? `${c.asignatura} (${c.grupo})` : 'General';
  }

  protected estadoClaseLabel(c: Clase): string {
    const [ini, fin] = c.horario.split('–').map((p) => p.trim());
    if (!ini || !fin) return 'Hoy';
    const now = new Date();
    const cur = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    if (cur >= ini && cur <= fin) return 'En curso';
    if (cur < ini) return 'Siguiente';
    return 'Finalizada';
  }

  protected estadoClaseTone(c: Clase): ChipTone {
    const label = this.estadoClaseLabel(c);
    if (label === 'En curso') return 'ok';
    if (label === 'Siguiente') return 'accent';
    return 'neutral';
  }

  protected semaforoTone(s: 'ok' | 'warn' | 'bad' | 'none'): ChipTone {
    if (s === 'bad') return 'bad';
    if (s === 'warn') return 'warn';
    if (s === 'ok') return 'ok';
    return 'neutral';
  }

  protected semaforoLabel(s: 'ok' | 'warn' | 'bad' | 'none'): string {
    if (s === 'bad') return '< 24 h (Urgente)';
    if (s === 'warn') return '< 48 h';
    if (s === 'ok') return 'En plazo';
    return 'Sin fecha';
  }
}
