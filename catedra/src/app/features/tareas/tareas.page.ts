import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { PrioridadTarea, Tarea, TipoTarea } from '../../core/models';
import { ClasesStore } from '../../core/services/clases.store';
import { TareasStore } from '../../core/services/tareas.store';
import {
  SegmentedOption,
  UiCard,
  UiChip,
  UiIcon,
  UiSegmented,
  UiStateBanner,
} from '../../shared/ui';

type FiltroTareas = 'pendientes' | 'vencidas' | 'hoy' | 'semana' | 'hechas' | 'todas';
type AgruparTareas = 'urgencia' | 'clase' | 'ninguno';
type OrdenTareas = 'fecha' | 'prioridad' | 'clase';

interface GrupoTareas {
  key: string;
  title: string;
  tone: 'bad' | 'warn' | 'accent' | 'ok' | 'neutral';
  items: Tarea[];
}

const PRIO_WEIGHT: Record<PrioridadTarea, number> = { alta: 0, media: 1, baja: 2 };
const PRIO_NEXT: Record<PrioridadTarea, PrioridadTarea> = {
  alta: 'media',
  media: 'baja',
  baja: 'alta',
};

@Component({
  selector: 'app-tareas',
  imports: [ReactiveFormsModule, RouterLink, UiCard, UiChip, UiIcon, UiSegmented, UiStateBanner],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="page-head">
      <div>
        <h1>Tareas y entregas</h1>
        <p class="sub">
          Organización conectada con tus clases, fechas de entrega y prioridades
        </p>
      </div>
      @if (tareasStore.completadas().length > 0) {
        <button type="button" class="btn sm" (click)="limpiarCompletadas()">
          <ui-icon name="trash" [size]="14" />
          Limpiar completadas ({{ tareasStore.completadas().length }})
        </button>
      }
    </header>

    <section class="kpis" aria-label="Resumen de tareas">
      <ui-card>
        <div class="kpi">
          <div class="kpi-head">
            <span>Pendientes</span>
            <ui-icon name="check-square" tone="accent" variant="badge" [size]="15" />
          </div>
          <strong>{{ tareasStore.pendientes().length }}</strong>
          <small>{{ tareasStore.tareas().length }} en total</small>
        </div>
      </ui-card>
      <ui-card>
        <div class="kpi">
          <div class="kpi-head">
            <span>Vencidas</span>
            <ui-icon
              name="alert"
              [tone]="tareasStore.vencidas().length > 0 ? 'bad' : 'ok'"
              variant="badge"
              [size]="15"
            />
          </div>
          <strong [class.bad]="tareasStore.vencidas().length > 0">
            {{ tareasStore.vencidas().length }}
          </strong>
          <small>Requieren atención</small>
        </div>
      </ui-card>
      <ui-card>
        <div class="kpi">
          <div class="kpi-head">
            <span>Para hoy</span>
            <ui-icon name="calendar" tone="warn" variant="badge" [size]="15" />
          </div>
          <strong [class.warn]="tareasStore.paraHoy().length > 0">
            {{ tareasStore.paraHoy().length }}
          </strong>
          <small>{{ tareasStore.proximas3Dias().length }} en próximos 3 días</small>
        </div>
      </ui-card>
      <ui-card>
        <div class="kpi">
          <div class="kpi-head">
            <span>Completadas</span>
            <ui-icon name="check-circle" tone="ok" variant="badge" [size]="15" />
          </div>
          <strong class="ok">{{ tasaCompletadas() }}%</strong>
          <div class="mini-bar" aria-hidden="true">
            <span [style.width.%]="tasaCompletadas()"></span>
          </div>
        </div>
      </ui-card>
    </section>

    <ui-card class="mb">
      <div class="card-title-row">
        <h2>Agregar nueva tarea</h2>
        <span class="meta-hint">Se vincula automáticamente con la clase seleccionada</span>
      </div>
      <form class="quick-form" [formGroup]="form" (ngSubmit)="agregar()">
        <input
          class="field-input col-title"
          formControlName="titulo"
          placeholder="Ej. Revisar guía de ejercicios Unidad II..."
          aria-label="Título de la tarea"
        />
        <select class="field-input" formControlName="claseId" aria-label="Clase">
          <option value="">Auto (primera clase activa)</option>
          @for (c of clasesStore.activas(); track c.id) {
            <option [value]="c.id">{{ c.asignatura }} ({{ c.grupo }})</option>
          }
        </select>
        <input
          class="field-input"
          type="date"
          formControlName="fechaEntrega"
          aria-label="Fecha de entrega"
        />
        <select class="field-input" formControlName="tipo" aria-label="Tipo">
          @for (tp of tipos; track tp) {
            <option [value]="tp">{{ tp }}</option>
          }
        </select>
        <select class="field-input" formControlName="prioridad" aria-label="Prioridad">
          <option value="alta">Alta</option>
          <option value="media">Media</option>
          <option value="baja">Baja</option>
        </select>
        <button type="submit" class="btn primary" [disabled]="form.invalid">
          <ui-icon name="plus" [size]="16" />
          Agregar
        </button>
      </form>
    </ui-card>

    <section class="nav-toolbar" aria-label="Filtros y organización de tareas">
      <ui-segmented
        [options]="filtrosOpciones()"
        [value]="filtro()"
        ariaLabel="Filtrar tareas por estado"
        (changed)="filtro.set($any($event))"
      />

      <div class="filters-row">
        <div class="search-box">
          <ui-icon name="search" tone="muted" [size]="14" />
          <input
            class="search-input"
            [value]="busqueda()"
            (input)="busqueda.set($any($event.target).value)"
            placeholder="Buscar por título o clase..."
            aria-label="Buscar tarea"
          />
        </div>

        <select
          class="field-input"
          [value]="claseFiltro()"
          (change)="claseFiltro.set($any($event.target).value)"
          aria-label="Filtrar por clase"
        >
          <option value="todas">Clase: Todas</option>
          @for (c of clasesStore.activas(); track c.id) {
            <option [value]="c.id">{{ c.asignatura }} ({{ c.grupo }})</option>
          }
        </select>

        <select
          class="field-input"
          [value]="prioridadFiltro()"
          (change)="prioridadFiltro.set($any($event.target).value)"
          aria-label="Filtrar por prioridad"
        >
          <option value="todas">Prioridad: Todas</option>
          <option value="alta">Alta</option>
          <option value="media">Media</option>
          <option value="baja">Baja</option>
        </select>

        <select
          class="field-input"
          [value]="agruparPor()"
          (change)="agruparPor.set($any($event.target).value)"
          aria-label="Agrupar tareas"
        >
          <option value="urgencia">Agrupar: Urgencia</option>
          <option value="clase">Agrupar: Clase</option>
          <option value="ninguno">Sin agrupar</option>
        </select>

        <select
          class="field-input"
          [value]="orden()"
          (change)="orden.set($any($event.target).value)"
          aria-label="Ordenar tareas"
        >
          <option value="fecha">Orden: Fecha</option>
          <option value="prioridad">Orden: Prioridad</option>
          <option value="clase">Orden: Clase</option>
        </select>
      </div>
    </section>

    <div class="tasks-groups">
      @if (tareasStore.loading()) {
        <ui-state-banner
          kind="loading"
          title="Cargando tareas"
          message="Sincronizando entregas y pendientes desde IndexedDB…"
        />
      } @else if (grupos().length === 0) {
        <ui-state-banner
          kind="empty"
          icon="check-square"
          title="Sin tareas en este filtro"
          message="No hay tareas que coincidan con los criterios actuales."
        >
          @if (claseFiltro() !== 'todas' || prioridadFiltro() !== 'todas' || busqueda()) {
            <button type="button" class="btn sm" (click)="limpiarFiltros()">Limpiar filtros</button>
          }
        </ui-state-banner>
      } @else {
        @for (g of grupos(); track g.key) {
          <section class="group-sec">
            @if (agruparPor() !== 'ninguno') {
              <div class="group-head">
                <div class="group-title">
                  <span class="g-dot" [attr.data-tone]="g.tone"></span>
                  <h2>{{ g.title }}</h2>
                </div>
                <ui-chip [tone]="g.tone">{{ g.items.length }}</ui-chip>
              </div>
            }

            <div class="tasks-list">
              @for (t of g.items; track t.id) {
                <article
                  class="task-row"
                  [class.done]="t.completada"
                  [class.overdue]="esVencida(t)"
                  [class.today]="esHoy(t)"
                >
                  <input
                    type="checkbox"
                    class="task-chk"
                    [checked]="t.completada"
                    (change)="tareasStore.toggleCompletada(t.id)"
                    [attr.aria-label]="'Completar ' + t.titulo"
                  />

                  <span class="class-dot" [style.background]="colorClase(t.claseId)" aria-hidden="true"></span>

                  <div class="task-info">
                    <strong>{{ t.titulo }}</strong>
                    <small>{{ nombreClase(t.claseId) }} · {{ t.tipo }}</small>
                  </div>

                  <button
                    type="button"
                    class="prio-btn"
                    [attr.data-prio]="t.prioridad"
                    (click)="ciclarPrioridad(t)"
                    title="Clic para cambiar prioridad"
                    [attr.aria-label]="'Cambiar prioridad de ' + t.titulo"
                  >
                    {{ t.prioridad }}
                  </button>

                  <span
                    class="due-pill"
                    [class.is-overdue]="esVencida(t)"
                    [class.is-today]="esHoy(t)"
                  >
                    {{ etiquetaFecha(t) }}
                  </span>

                  <div class="row-actions">
                    @if (t.claseId) {
                      <a
                        class="btn ghost sm"
                        [routerLink]="['/proyector']"
                        [queryParams]="{ claseId: t.claseId }"
                        title="Abrir clase en proyector"
                        aria-label="Abrir clase en proyector"
                      >
                        <ui-icon name="presentation" [size]="15" />
                      </a>
                    }
                    <button
                      type="button"
                      class="btn ghost sm"
                      (click)="tareasStore.deleteTarea(t.id)"
                      aria-label="Eliminar tarea"
                      title="Eliminar tarea"
                    >
                      <ui-icon name="trash" [size]="15" />
                    </button>
                  </div>
                </article>
              }
            </div>
          </section>
        }
      }
    </div>
  `,
  styles: `
    .page-head {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      margin-bottom: 16px;
      h1 { margin: 0; font-size: clamp(22px, 2.3vw, 26px); font-weight: 700; }
      .sub { margin: 2px 0 0; color: var(--mu); font-size: 13px; }
    }
    .kpis {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 165px), 1fr));
      gap: 12px;
      margin-bottom: 16px;
    }
    .kpi {
      display: flex;
      flex-direction: column;
      gap: 2px;
      strong {
        font-size: 26px;
        line-height: 1.1;
        font-variant-numeric: tabular-nums;
        &.bad { color: var(--bad); }
        &.warn { color: var(--warn); }
        &.ok { color: var(--ok); }
      }
      small { font-size: 11.5px; color: var(--mu); }
    }
    .kpi-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      span { font-size: 12px; font-weight: 500; color: var(--mu); }
    }
    .mini-bar {
      height: 5px;
      border-radius: var(--r-full);
      background: var(--gr);
      overflow: hidden;
      margin-top: 5px;
      span { display: block; height: 100%; background: var(--ok); border-radius: inherit; transition: width 350ms var(--ease); }
    }
    .mb { margin-bottom: 14px; }
    .card-title-row {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      margin-bottom: 10px;
      h2 { margin: 0; font-size: 15px; font-weight: 700; }
    }
    .meta-hint { font-size: 12px; color: var(--mu); }
    .quick-form {
      display: grid;
      grid-template-columns: 2fr 1.3fr 1fr 0.9fr 0.8fr auto;
      gap: 8px;
      align-items: center;
    }
    @media (max-width: 960px) {
      .quick-form { grid-template-columns: 1fr 1fr; }
      .col-title { grid-column: 1 / -1; }
    }
    @media (max-width: 560px) {
      .quick-form { grid-template-columns: 1fr; }
    }
    .nav-toolbar { display: flex; flex-direction: column; gap: 10px; margin-bottom: 16px; }
    .filters-row {
      display: grid;
      grid-template-columns: minmax(180px, 1.5fr) repeat(4, minmax(130px, 1fr));
      gap: 8px;
      align-items: center;
    }
    @media (max-width: 960px) {
      .filters-row { grid-template-columns: 1fr 1fr; }
    }
    @media (max-width: 560px) {
      .filters-row { grid-template-columns: 1fr; }
    }
    .search-box {
      display: flex;
      align-items: center;
      gap: 7px;
      padding: 0 10px;
      height: 36px;
      border-radius: 9px;
      background: var(--surface-input);
      border: 1.5px solid color-mix(in srgb, var(--ac) 26%, var(--ln));
      box-shadow: var(--neu-shadow-inset);
      &:focus-within { border-color: var(--ac); background: var(--pn); }
    }
    .search-input {
      border: 0;
      background: transparent;
      outline: none;
      font-size: 13px;
      width: 100%;
      min-width: 0;
      color: var(--ink);
    }
    .tasks-groups { display: flex; flex-direction: column; gap: 18px; }
    .group-sec { display: flex; flex-direction: column; gap: 8px; }
    .group-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding-bottom: 6px;
      border-bottom: 1px solid var(--ln);
    }
    .group-title {
      display: flex;
      align-items: center;
      gap: 8px;
      h2 { margin: 0; font-size: 14.5px; font-weight: 700; }
    }
    .g-dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: var(--mu);
      &[data-tone='bad'] { background: var(--bad); }
      &[data-tone='warn'] { background: var(--warn); }
      &[data-tone='accent'] { background: var(--ac); }
      &[data-tone='ok'] { background: var(--ok); }
    }
    .tasks-list { display: flex; flex-direction: column; gap: 8px; }
    .task-row {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 10px 14px;
      background: var(--pn);
      border: 1px solid var(--ln);
      border-radius: var(--r);
      box-shadow: var(--neu-shadow-sm);
      transition: border-color 150ms var(--ease), background-color 150ms var(--ease);

      &.overdue {
        border-color: color-mix(in srgb, var(--bad) 40%, var(--ln));
        background: color-mix(in srgb, var(--bad) 4%, var(--pn));
      }

      &.today {
        border-color: color-mix(in srgb, var(--warn) 42%, var(--ln));
        background: color-mix(in srgb, var(--warn) 4%, var(--pn));
      }

      &.done {
        opacity: 0.72;
        .task-info strong {
          text-decoration: line-through;
          color: var(--mu);
        }
      }
    }
    .task-chk { width: 17px; height: 17px; accent-color: var(--ac); cursor: pointer; flex: none; }
    .class-dot { width: 9px; height: 9px; border-radius: 50%; flex: none; }
    .task-info {
      flex: 1;
      min-width: 0;
      display: flex;
      flex-direction: column;
      strong { font-size: 13.5px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      small { color: var(--mu); font-size: 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    }
    .prio-btn {
      flex: none;
      text-transform: capitalize;
      font-size: 11.5px;
      font-weight: 600;
      padding: 3px 9px;
      border-radius: var(--r-full);
      border: 1px solid var(--ln);
      background: var(--gr);
      color: var(--mu);
      cursor: pointer;
      transition: border-color 140ms var(--ease), transform 120ms var(--ease);
      &[data-prio='alta'] {
        background: color-mix(in srgb, var(--bad) 14%, var(--pn));
        border-color: color-mix(in srgb, var(--bad) 45%, var(--ln));
        color: var(--bad);
      }
      &[data-prio='media'] {
        background: color-mix(in srgb, var(--warn) 14%, var(--pn));
        border-color: color-mix(in srgb, var(--warn) 45%, var(--ln));
        color: var(--warn);
      }
      &[data-prio='baja'] {
        background: color-mix(in srgb, var(--ok) 12%, var(--pn));
        border-color: color-mix(in srgb, var(--ok) 40%, var(--ln));
        color: var(--ok);
      }
      &:active { transform: scale(0.96); }
    }
    .due-pill {
      font-size: 12px;
      font-weight: 500;
      color: var(--mu);
      white-space: nowrap;
      font-variant-numeric: tabular-nums;
      &.is-overdue { color: var(--bad); font-weight: 600; }
      &.is-today { color: var(--warn); font-weight: 600; }
    }
    .row-actions { display: flex; align-items: center; gap: 2px; flex: none; }
    @media (max-width: 640px) {
      .task-row { flex-wrap: wrap; }
      .task-info { flex: 1 1 calc(100% - 48px); }
    }
  `,
})
export class TareasPage {
  protected readonly tareasStore = inject(TareasStore);
  protected readonly clasesStore = inject(ClasesStore);
  private readonly fb = inject(FormBuilder);

  protected readonly filtro = signal<FiltroTareas>('pendientes');
  protected readonly claseFiltro = signal<string>('todas');
  protected readonly prioridadFiltro = signal<string>('todas');
  protected readonly agruparPor = signal<AgruparTareas>('urgencia');
  protected readonly orden = signal<OrdenTareas>('fecha');
  protected readonly busqueda = signal('');
  protected readonly tipos: TipoTarea[] = ['Tarea', 'Examen', 'Proyecto', 'Lectura', 'Laboratorio'];

  protected readonly form = this.fb.nonNullable.group({
    titulo: ['', Validators.required],
    claseId: [''],
    fechaEntrega: [''],
    tipo: ['Tarea' as TipoTarea],
    prioridad: ['media' as PrioridadTarea],
  });

  protected readonly tasaCompletadas = computed(() => {
    const total = this.tareasStore.tareas().length;
    if (!total) return 0;
    return Math.round((this.tareasStore.completadas().length / total) * 100);
  });

  protected readonly filtrosOpciones = computed<readonly SegmentedOption[]>(() => {
    const all = this.tareasStore.tareas();
    const hoy = this.hoyStr();
    const semana = this.offsetStr(7);
    return [
      { id: 'pendientes', label: 'Pendientes', count: all.filter((t) => !t.completada).length },
      {
        id: 'vencidas',
        label: 'Vencidas',
        count: all.filter((t) => !t.completada && !!t.fechaEntrega && t.fechaEntrega < hoy).length,
      },
      {
        id: 'hoy',
        label: 'Hoy',
        count: all.filter((t) => !t.completada && t.fechaEntrega === hoy).length,
      },
      {
        id: 'semana',
        label: 'Esta semana',
        count: all.filter(
          (t) =>
            !t.completada && !!t.fechaEntrega && t.fechaEntrega >= hoy && t.fechaEntrega <= semana,
        ).length,
      },
      { id: 'hechas', label: 'Completadas', count: all.filter((t) => t.completada).length },
      { id: 'todas', label: 'Todas', count: all.length },
    ];
  });

  protected readonly filtradas = computed(() => {
    const q = this.busqueda().trim().toLowerCase();
    const hoy = this.hoyStr();
    const semana = this.offsetStr(7);
    const f = this.filtro();
    const cf = this.claseFiltro();
    const pf = this.prioridadFiltro();
    const ord = this.orden();

    const list = this.tareasStore.tareas().filter((t) => {
      if (f === 'pendientes' && t.completada) return false;
      if (f === 'hechas' && !t.completada) return false;
      if (f === 'vencidas' && (t.completada || !t.fechaEntrega || t.fechaEntrega >= hoy))
        return false;
      if (f === 'hoy' && (t.completada || t.fechaEntrega !== hoy)) return false;
      if (
        f === 'semana' &&
        (t.completada || !t.fechaEntrega || t.fechaEntrega < hoy || t.fechaEntrega > semana)
      )
        return false;
      if (cf !== 'todas' && t.claseId !== cf) return false;
      if (pf !== 'todas' && t.prioridad !== pf) return false;
      if (q) {
        const claseTxt = this.nombreClase(t.claseId).toLowerCase();
        if (!t.titulo.toLowerCase().includes(q) && !claseTxt.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (ord === 'prioridad') {
        return (
          PRIO_WEIGHT[a.prioridad] - PRIO_WEIGHT[b.prioridad] ||
          (a.fechaEntrega || '9999').localeCompare(b.fechaEntrega || '9999')
        );
      }
      if (ord === 'clase') {
        return (
          this.nombreClase(a.claseId).localeCompare(this.nombreClase(b.claseId)) ||
          (a.fechaEntrega || '9999').localeCompare(b.fechaEntrega || '9999')
        );
      }
      return (a.fechaEntrega || '9999').localeCompare(b.fechaEntrega || '9999');
    });
  });

  protected readonly grupos = computed<GrupoTareas[]>(() => {
    const items = this.filtradas();
    if (!items.length) return [];
    const mode = this.agruparPor();
    if (mode === 'ninguno') {
      return [{ key: 'all', title: '', tone: 'neutral', items }];
    }

    if (mode === 'clase') {
      const map = new Map<string, Tarea[]>();
      for (const t of items) {
        const key = this.nombreClase(t.claseId);
        const bucket = map.get(key) ?? [];
        bucket.push(t);
        map.set(key, bucket);
      }
      return [...map.entries()]
        .sort((a, b) => a[0].localeCompare(b[0]))
        .map(([title, list]) => ({ key: title, title, tone: 'accent', items: list }));
    }

    const hoy = this.hoyStr();
    const en3 = this.offsetStr(3);
    const buckets: GrupoTareas[] = [
      { key: 'vencidas', title: 'Vencidas', tone: 'bad', items: [] },
      { key: 'hoy', title: 'Para hoy', tone: 'warn', items: [] },
      { key: 'prox', title: 'Próximos 3 días', tone: 'accent', items: [] },
      { key: 'despues', title: 'Más adelante / sin fecha', tone: 'neutral', items: [] },
      { key: 'hechas', title: 'Completadas', tone: 'ok', items: [] },
    ];

    for (const t of items) {
      if (t.completada) buckets[4].items.push(t);
      else if (t.fechaEntrega && t.fechaEntrega < hoy) buckets[0].items.push(t);
      else if (t.fechaEntrega === hoy) buckets[1].items.push(t);
      else if (t.fechaEntrega && t.fechaEntrega <= en3) buckets[2].items.push(t);
      else buckets[3].items.push(t);
    }

    return buckets.filter((b) => b.items.length > 0);
  });

  protected async agregar(): Promise<void> {
    if (this.form.invalid) return;
    const v = this.form.getRawValue();
    const claseId = v.claseId || this.clasesStore.activas()[0]?.id || '';
    const nueva: Tarea = {
      id: `tar-${Date.now()}`,
      claseId,
      titulo: v.titulo.trim(),
      fechaEntrega: v.fechaEntrega,
      tipo: v.tipo,
      prioridad: v.prioridad,
      completada: false,
    };
    await this.tareasStore.saveTarea(nueva);
    this.form.patchValue({ titulo: '' });
  }

  protected async ciclarPrioridad(t: Tarea): Promise<void> {
    await this.tareasStore.saveTarea({ ...t, prioridad: PRIO_NEXT[t.prioridad] });
  }

  protected async limpiarCompletadas(): Promise<void> {
    const ids = this.tareasStore.completadas().map((t) => t.id);
    await Promise.all(ids.map((id) => this.tareasStore.deleteTarea(id)));
  }

  protected limpiarFiltros(): void {
    this.claseFiltro.set('todas');
    this.prioridadFiltro.set('todas');
    this.busqueda.set('');
  }

  protected esVencida(t: Tarea): boolean {
    return !t.completada && !!t.fechaEntrega && t.fechaEntrega < this.hoyStr();
  }

  protected esHoy(t: Tarea): boolean {
    return !t.completada && t.fechaEntrega === this.hoyStr();
  }

  protected etiquetaFecha(t: Tarea): string {
    if (!t.fechaEntrega) return 'Sin fecha';
    if (t.completada) return t.fechaEntrega;
    const hoy = this.hoyStr();
    if (t.fechaEntrega < hoy) return `Vencida · ${t.fechaEntrega}`;
    if (t.fechaEntrega === hoy) return 'Hoy';
    return t.fechaEntrega;
  }

  protected nombreClase(claseId: string): string {
    const c = this.clasesStore.clases().find((x) => x.id === claseId);
    return c ? `${c.asignatura} · ${c.grupo}` : 'General';
  }

  protected colorClase(claseId: string): string {
    return this.clasesStore.clases().find((x) => x.id === claseId)?.color ?? 'var(--mu)';
  }

  private hoyStr(): string {
    return new Date().toISOString().slice(0, 10);
  }

  private offsetStr(days: number): string {
    return new Date(Date.now() + days * 86400_000).toISOString().slice(0, 10);
  }
}
