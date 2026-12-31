import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  Clase,
  DiaSemana,
  formatAnioCarrera,
  formatPeriodoCorto,
  ModalidadClase,
} from '../../core/models';
import { ClasesStore } from '../../core/services/clases.store';
import { TareasStore } from '../../core/services/tareas.store';
import { SegmentedOption, UiCard, UiChip, UiIcon, UiSegmented } from '../../shared/ui';

type VistaHorario = 'todas' | ModalidadClase;

interface DiaCol {
  num: DiaSemana;
  nombre: string;
  corto: string;
  isHoy: boolean;
  isSabado: boolean;
  clases: Clase[];
}

const DIAS_META: { num: DiaSemana; nombre: string; corto: string }[] = [
  { num: 1, nombre: 'Lunes', corto: 'Lun' },
  { num: 2, nombre: 'Martes', corto: 'Mar' },
  { num: 3, nombre: 'Miércoles', corto: 'Mié' },
  { num: 4, nombre: 'Jueves', corto: 'Jue' },
  { num: 5, nombre: 'Viernes', corto: 'Vie' },
  { num: 6, nombre: 'Sábado', corto: 'Sáb' },
];

@Component({
  selector: 'app-horario',
  imports: [RouterLink, UiCard, UiChip, UiIcon, UiSegmented],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="page-head">
      <div>
        <h1>Mi semana académica</h1>
        <p class="sub">
          Distribución semanal por modalidad (diurna · cuatrimestre y sabatino · trimestre)
        </p>
      </div>
      <div class="head-actions">
        <a class="btn" routerLink="/clases">
          <ui-icon name="book" [size]="15" />
          Gestionar clases
        </a>
        <a class="btn primary" routerLink="/planificacion/planes">
          <ui-icon name="clipboard" [size]="15" />
          Planificador
        </a>
      </div>
    </header>

    <section class="stats-strip" aria-label="Resumen del horario">
      <div class="stat-pill">
        <ui-icon name="calendar" tone="accent" [size]="15" />
        <strong>{{ filtradas().length }}</strong>
        <span>{{ filtradas().length === 1 ? 'encuentro' : 'encuentros' }}</span>
      </div>
      <div class="stat-pill">
        <ui-icon name="play" tone="ok" [size]="15" />
        <strong>{{ clasesHoyCount() }}</strong>
        <span>hoy</span>
      </div>
      <div class="stat-pill">
        <ui-icon name="library" tone="accent2" [size]="15" />
        <strong>{{ totalGrupos() }}</strong>
        <span>{{ totalGrupos() === 1 ? 'grupo' : 'grupos' }}</span>
      </div>
      <div class="stat-pill">
        <ui-icon name="compass" tone="muted" [size]="15" />
        <strong>{{ totalAulas() }}</strong>
        <span>{{ totalAulas() === 1 ? 'aula' : 'aulas' }}</span>
      </div>
    </section>

    <div class="controls-bar">
      <ui-segmented
        [options]="vistasOpciones"
        [value]="vista()"
        ariaLabel="Filtrar horario por modalidad"
        (changed)="vista.set($any($event))"
      />

      <div class="extra-filters">
        <select
          class="field-input"
          [value]="anioFiltro()"
          (change)="anioFiltro.set($any($event.target).value)"
          aria-label="Filtrar por año académico"
        >
          <option value="todos">Año: Todos</option>
          @for (a of clasesStore.aniosAcademicos(); track a) {
            <option [value]="a">{{ a }}</option>
          }
        </select>

        <select
          class="field-input"
          [value]="carreraFiltro()"
          (change)="carreraFiltro.set($any($event.target).value)"
          aria-label="Filtrar por carrera"
        >
          <option value="todas">Carrera: Todas</option>
          @for (car of clasesStore.carreras(); track car) {
            <option [value]="car">{{ car }}</option>
          }
        </select>
      </div>
    </div>

    <section
      class="week-grid"
      [class.cols-5]="vista() === 'Presencial'"
      [class.cols-1]="vista() === 'Semipresencial'"
      aria-label="Calendario semanal de clases"
    >
      @for (d of columnas(); track d.num) {
        <div class="day-col" [class.is-today]="d.isHoy" [class.is-sat]="d.isSabado">
          <div class="day-head">
            <div class="day-head-title">
              <h2>{{ d.nombre }}</h2>
              @if (d.isHoy) {
                <span class="today-tag">Hoy</span>
              } @else if (d.isSabado) {
                <span class="sat-tag">Sabatino</span>
              }
            </div>
            <span class="day-count">{{ d.clases.length }}</span>
          </div>

          <div class="day-body">
            @for (c of d.clases; track c.id) {
              <ui-card [flush]="true" [interactive]="true">
                <div class="slot">
                  <div class="slot-accent" [style.background]="c.color"></div>
                  <div class="slot-content">
                    <div class="slot-top">
                      <span class="slot-time">
                        <span class="time-dot" [style.background]="c.color"></span>
                        {{ c.horario }}
                      </span>
                      <ui-chip [tone]="pendientes(c.id) > 0 ? 'warn' : 'neutral'">
                        {{ pendientes(c.id) > 0 ? pendientes(c.id) + ' pend.' : periodoCorto(c) }}
                      </ui-chip>
                    </div>

                    <strong class="slot-title">{{ c.asignatura }}</strong>

                    <div class="slot-meta">
                      <span class="meta-chip">{{ c.grupo }}</span>
                      <span class="meta-sep">·</span>
                      <span>Aula {{ c.aula }}</span>
                    </div>

                    <small class="slot-career">
                      {{ c.carrera || 'General' }} · {{ anioLabel(c.anioCarrera) }}
                    </small>

                    @if (c.temaActual) {
                      <p class="slot-topic">{{ c.temaActual }}</p>
                    }

                    <div class="slot-actions">
                      <a
                        class="btn sm primary"
                        [routerLink]="['/proyector']"
                        [queryParams]="{ claseId: c.id }"
                      >
                        <ui-icon name="play" [size]="12" />
                        Dar clase
                      </a>
                      <a
                        class="btn sm"
                        [routerLink]="['/planificacion/planes']"
                        [queryParams]="{ claseId: c.id }"
                      >
                        Planificar
                      </a>
                    </div>
                  </div>
                </div>
              </ui-card>
            } @empty {
              <div class="empty-day">
                <ui-icon name="calendar" tone="muted" [size]="18" />
                <span>Sin clases</span>
              </div>
            }
          </div>
        </div>
      }
    </section>
  `,
  styles: `
    .page-head {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      margin-bottom: 14px;
      h1 { margin: 0; font-size: clamp(22px, 2.3vw, 26px); font-weight: 700; }
      .sub { margin: 2px 0 0; color: var(--mu); font-size: 13px; }
    }
    .head-actions { display: flex; gap: 8px; flex-wrap: wrap; }
    .stats-strip { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 14px; }
    .stat-pill {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 6px 12px;
      border-radius: var(--r-full);
      background: var(--pn);
      border: 1px solid var(--ln);
      box-shadow: var(--neu-shadow-sm);
      font-size: 12.5px;
      color: var(--mu);
      strong { color: var(--ink); font-variant-numeric: tabular-nums; }
    }
    .controls-bar {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      margin-bottom: 16px;
    }
    .extra-filters {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
      select { width: auto; min-width: 150px; }
    }
    .week-grid {
      display: grid;
      grid-template-columns: repeat(6, minmax(200px, 1fr));
      gap: 12px;
      overflow-x: auto;
      padding: 2px 2px 10px;
      scroll-snap-type: x proximity;
      align-items: start;
      &.cols-5 { grid-template-columns: repeat(5, minmax(210px, 1fr)); }
      &.cols-1 { grid-template-columns: minmax(260px, 440px); }
    }
    .day-col {
      display: flex;
      flex-direction: column;
      gap: 10px;
      min-width: 200px;
      padding: 10px;
      border-radius: var(--r-lg);
      background: color-mix(in srgb, var(--pn) 52%, var(--surface-base));
      border: 1px solid color-mix(in srgb, var(--ln) 75%, transparent);
      scroll-snap-align: start;
      &.is-today {
        border-color: color-mix(in srgb, var(--ac) 50%, var(--ln));
        background: color-mix(in srgb, var(--ac) 5%, var(--pn));
      }
      &.is-sat {
        border-color: color-mix(in srgb, var(--ac2) 42%, var(--ln));
        background: color-mix(in srgb, var(--ac2) 4%, var(--pn));
      }
    }
    .day-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
      padding: 2px 2px 8px;
      border-bottom: 1px solid var(--ln);
    }
    .day-head-title {
      display: flex;
      align-items: center;
      gap: 6px;
      min-width: 0;
      h2 { margin: 0; font-size: 14px; font-weight: 700; }
    }
    .today-tag, .sat-tag {
      font-size: 10.5px;
      font-weight: 700;
      padding: 2px 7px;
      border-radius: var(--r-full);
      letter-spacing: 0.02em;
    }
    .today-tag { background: var(--ac); color: #fff; }
    .sat-tag { background: color-mix(in srgb, var(--ac2) 18%, var(--pn)); color: var(--ac2); }
    .day-count {
      min-width: 22px;
      height: 22px;
      padding: 0 6px;
      border-radius: var(--r-full);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-size: 11.5px;
      font-weight: 700;
      font-variant-numeric: tabular-nums;
      background: var(--gr);
      color: var(--mu);
    }
    .day-body { display: flex; flex-direction: column; gap: 10px; }
    .slot { display: flex; flex-direction: column; height: 100%; }
    .slot-accent { height: 4px; width: 100%; }
    .slot-content { display: flex; flex-direction: column; gap: 6px; padding: 11px 12px 12px; }
    .slot-top { display: flex; align-items: center; justify-content: space-between; gap: 6px; }
    .slot-time {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-size: 11.5px;
      font-weight: 700;
      color: var(--ink);
      font-variant-numeric: tabular-nums;
    }
    .time-dot { width: 8px; height: 8px; border-radius: 50%; flex: none; }
    .slot-title { font-size: 14px; line-height: 1.25; }
    .slot-meta {
      display: flex;
      align-items: center;
      gap: 5px;
      font-size: 11.5px;
      color: var(--mu);
    }
    .meta-chip {
      font-weight: 600;
      color: var(--ink);
      background: var(--gr);
      padding: 1px 6px;
      border-radius: 6px;
    }
    .meta-sep { opacity: 0.6; }
    .slot-career {
      font-size: 11px;
      color: var(--mu);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .slot-topic {
      margin: 0;
      font-size: 12px;
      color: var(--ink);
      padding-top: 4px;
      border-top: 1px dashed var(--ln);
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }
    .slot-actions { display: flex; gap: 6px; flex-wrap: wrap; margin-top: 4px; }
    .empty-day {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 6px;
      min-height: 110px;
      color: var(--mu);
      font-size: 12.5px;
      border: 1px dashed var(--ln);
      border-radius: var(--r);
      background: transparent;
    }
    @media (max-width: 600px) {
      .extra-filters { width: 100%; select { flex: 1 1 140px; } }
      .day-col { min-width: 82vw; }
    }
  `,
})
export class HorarioPage {
  protected readonly clasesStore = inject(ClasesStore);
  private readonly tareasStore = inject(TareasStore);

  protected readonly vista = signal<VistaHorario>('todas');
  protected readonly anioFiltro = signal<string>('todos');
  protected readonly carreraFiltro = signal<string>('todas');

  protected readonly vistasOpciones: readonly SegmentedOption[] = [
    { id: 'todas', label: 'Lun–Sáb (Todas)' },
    { id: 'Presencial', label: 'Diurna · Cuatrimestre' },
    { id: 'Semipresencial', label: 'Semipresencial · Sabatino' },
  ];

  protected readonly filtradas = computed(() => {
    const v = this.vista();
    const anio = this.anioFiltro();
    const car = this.carreraFiltro();
    return this.clasesStore.activas().filter((c) => {
      if (v !== 'todas' && c.modalidad !== v) return false;
      if (anio !== 'todos' && String(c.anioAcademico) !== anio) return false;
      if (car !== 'todas' && c.carrera !== car) return false;
      return true;
    });
  });

  protected readonly columnas = computed<DiaCol[]>(() => {
    const v = this.vista();
    const today = new Date().getDay();
    const list = this.filtradas();
    const dias =
      v === 'Presencial'
        ? DIAS_META.filter((d) => d.num <= 5)
        : v === 'Semipresencial'
          ? DIAS_META.filter((d) => d.num === 6)
          : DIAS_META;

    return dias.map((d) => ({
      ...d,
      isHoy: today === d.num,
      isSabado: d.num === 6,
      clases: list
        .filter((c) => c.dia === d.num)
        .sort((a, b) => a.horario.localeCompare(b.horario)),
    }));
  });

  protected readonly clasesHoyCount = computed(() => {
    const today = new Date().getDay();
    return this.filtradas().filter((c) => c.dia === today).length;
  });

  protected readonly totalGrupos = computed(
    () => new Set(this.filtradas().map((c) => c.grupo)).size,
  );
  protected readonly totalAulas = computed(
    () => new Set(this.filtradas().map((c) => c.aula)).size,
  );

  protected pendientes(claseId: string): number {
    return this.tareasStore.pendientes().filter((t) => t.claseId === claseId).length;
  }

  protected periodoCorto = formatPeriodoCorto;
  protected anioLabel = formatAnioCarrera;
}
