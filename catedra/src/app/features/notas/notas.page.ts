import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import {
  ActividadEvaluada,
  Calificacion,
  ConfiguracionNotas,
  CorteEvaluativo,
  createDefaultConfiguracionNotas,
  Estudiante,
  formatNombreEstudiante,
} from '../../core/models';
import {
  CalificacionesCalcService,
  ResultadoEstudiante,
} from '../../core/services/calificaciones-calc.service';
import { CursosStore } from '../../core/services/cursos.store';
import { EstudiantesStore } from '../../core/services/estudiantes.store';
import { NotasStore } from '../../core/services/notas.store';
import { TareasStore } from '../../core/services/tareas.store';
import {
  UiCard,
  UiChip,
  UiDialog,
  UiIcon,
  UiStateBanner,
} from '../../shared/ui';

@Component({
  selector: 'app-notas-page',
  imports: [
    FormsModule,
    RouterLink,
    UiCard,
    UiChip,
    UiDialog,
    UiIcon,
    UiStateBanner,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <header class="page-head">
        <div>
          <h1>Notas</h1>
          <p class="subtitle">
            Tabla rápida con teclado (Enter, Tab y flechas ↑↓←→). Escala, cortes y ponderaciones configurables por curso.
          </p>
        </div>
        <div class="head-actions">
          <button
            type="button"
            class="btn"
            [disabled]="!cursoActual()"
            (click)="abrirConfig()"
          >
            <ui-icon name="sliders" [size]="16" />
            <span>Configurar escala</span>
          </button>
          <button
            type="button"
            class="btn"
            [disabled]="!cursoActual() || filasEstudiantes().length === 0"
            (click)="exportarCsv()"
          >
            <ui-icon name="download" [size]="16" />
            <span>Exportar CSV</span>
          </button>
          <button
            type="button"
            class="btn primary"
            [disabled]="!cursoActual()"
            (click)="abrirNuevaActividad()"
          >
            <ui-icon name="plus" [size]="16" />
            <span>Nueva actividad</span>
          </button>
        </div>
      </header>

      <div class="toolbar">
        <div class="field course-picker">
          <label for="notas-curso" class="field-label">Curso</label>
          <select
            id="notas-curso"
            class="field-input"
            [ngModel]="cursoSeleccionadoId()"
            (ngModelChange)="cursoSeleccionadoId.set($event); filtroCorteId.set('todos')"
          >
            @for (c of cursosActivos(); track c.id) {
              <option [value]="c.id">
                {{ c.asignatura }} · {{ c.grupo }} ({{ c.anioAcademico }} {{ c.regimen }})
              </option>
            }
          </select>
        </div>

        <div class="field">
          <label for="notas-corte" class="field-label">Filtrar corte</label>
          <select
            id="notas-corte"
            class="field-input"
            [ngModel]="filtroCorteId()"
            (ngModelChange)="filtroCorteId.set($event)"
          >
            <option value="todos">Todos los cortes</option>
            @for (co of configActual().cortes; track co.id) {
              <option [value]="co.id">{{ co.nombre }}</option>
            }
          </select>
        </div>

        <div class="rule-badge">
          <ui-chip tone="accent">
            Escala 0–{{ configActual().notaMaxima }} · Aprobación ≥ {{ configActual().notaMinimaAprobacion }}
          </ui-chip>
          <ui-chip [tone]="sumaPonderacion() === 100 || configActual().modoPonderacion === 'corte' ? 'ok' : 'warn'">
            @if (configActual().modoPonderacion === 'curso') {
              Ponderado: {{ sumaPonderacion() }}%
            } @else {
              Modo por corte
            }
          </ui-chip>
        </div>
      </div>

      <section class="kpis" aria-label="Resumen de calificaciones">
        <ui-card>
          <div class="kpi">
            <span class="kpi-label">Promedio general</span>
            <strong class="kpi-value">{{ resumenCurso().promedioGeneral ?? '—' }}</strong>
          </div>
        </ui-card>
        <ui-card>
          <div class="kpi">
            <span class="kpi-label">Aprobados</span>
            <strong class="kpi-value ok">{{ resumenCurso().aprobados }}</strong>
          </div>
        </ui-card>
        <ui-card>
          <div class="kpi">
            <span class="kpi-label">Reprobados</span>
            <strong class="kpi-value bad">{{ resumenCurso().reprobados }}</strong>
          </div>
        </ui-card>
        <ui-card>
          <div class="kpi">
            <span class="kpi-label">Pendientes</span>
            <strong class="kpi-value muted">{{ resumenCurso().pendientes }}</strong>
          </div>
        </ui-card>
      </section>

      @if (!cursoActual()) {
        <ui-state-banner
          kind="empty"
          title="No hay cursos activos"
          message="Crea una clase en Mis clases para empezar a registrar calificaciones."
        />
      } @else if (filasEstudiantes().length === 0) {
        <ui-state-banner
          kind="empty"
          title="Sin estudiantes inscritos"
          message="Ve a Estudiantes para agregar o importar la nómina de este curso."
        />
        <div class="empty-cta">
          <a class="btn primary" routerLink="/estudiantes">Ir a Estudiantes</a>
        </div>
      } @else {
        <ui-card [flush]="true">
          <div class="table-wrap">
            <table class="grade-table">
              <thead>
                <tr>
                  <th class="sticky-col">Estudiante</th>
                  @for (act of actividadesVisibles(); track act.id) {
                    <th class="act-th">
                      <button
                        type="button"
                        class="act-header-btn"
                        (click)="abrirEditarActividad(act)"
                        title="Editar actividad"
                      >
                        <span class="act-title">{{ act.titulo }}</span>
                        <span class="act-meta">
                          {{ nombreCorte(act.corteId) }} · /{{ act.puntajeMaximo }} · {{ act.ponderacion }}%
                        </span>
                      </button>
                    </th>
                  }
                  @for (co of configActual().cortes; track co.id) {
                    <th class="calc-th">{{ co.nombre }}</th>
                  }
                  <th class="calc-th">Acum.</th>
                  <th class="calc-th final-th">Final</th>
                  <th class="calc-th">Estado</th>
                </tr>
              </thead>
              <tbody>
                @for (row of filasEstudiantes(); track row.estudiante.id; let r = $index) {
                  <tr>
                    <td class="sticky-col est-cell">
                      <strong>{{ nombreEst(row.estudiante) }}</strong>
                      <small>{{ row.estudiante.carnet || 'Sin carnet' }}</small>
                    </td>

                    @for (act of actividadesVisibles(); track act.id; let c = $index) {
                      @let cal = getCal(act.id, row.estudiante.id);
                      <td
                        class="score-cell"
                        [class.is-absent]="cal?.estado === 'ausente'"
                        [class.is-exempt]="cal?.estado === 'exenta'"
                        [class.is-invalid]="isInvalidScore(act, row.estudiante.id)"
                      >
                        <div class="cell-inner">
                          <input
                            type="text"
                            inputmode="decimal"
                            class="score-input"
                            [attr.data-r]="r"
                            [attr.data-c]="c"
                            [attr.aria-label]="nombreEst(row.estudiante) + ' - ' + act.titulo"
                            [value]="displayCell(cal)"
                            placeholder="—"
                            (change)="onScoreChange(act, row.estudiante.id, $event)"
                            (keydown)="onCellKeydown($event, r, c)"
                          />
                        </div>
                      </td>
                    }

                    @for (co of row.resultado.cortes; track co.corteId) {
                      <td class="calc-cell">{{ co.nota ?? '—' }}</td>
                    }
                    <td class="calc-cell mono">{{ row.resultado.notaAcumulada }}</td>
                    <td class="calc-cell final-cell">
                      <strong>{{ row.resultado.notaFinal ?? '—' }}</strong>
                      <small>{{ row.resultado.porcentajeEvaluado }}%</small>
                    </td>
                    <td class="calc-cell">
                      @if (row.resultado.estado === 'aprobado') {
                        <ui-chip tone="ok">Aprobado</ui-chip>
                      } @else if (row.resultado.estado === 'reprobado') {
                        <ui-chip tone="bad">Reprobado</ui-chip>
                      } @else {
                        <ui-chip tone="neutral">Pendiente</ui-chip>
                      }
                    </td>
                  </tr>
                }
              </tbody>
              @if (actividadesVisibles().length > 0) {
                <tfoot>
                  <tr>
                    <td class="sticky-col foot-label">Promedio actividad</td>
                    @for (act of actividadesVisibles(); track act.id) {
                      <td class="foot-val">{{ promedioActividad(act) }}</td>
                    }
                    <td [attr.colspan]="configActual().cortes.length + 3"></td>
                  </tr>
                </tfoot>
              }
            </table>
          </div>
          <div class="table-hint">
            Tip: escribe un número entre 0 y el puntaje máximo, o <code>AUS</code> (ausente) / <code>EX</code> (exenta). Vacío = pendiente.
          </div>
        </ui-card>
      }

      @if (aviso()) {
        <div class="toast" role="status">{{ aviso() }}</div>
      }
    </div>

    <!-- Modal Actividad Evaluada -->
    <ui-dialog
      [open]="actDialogOpen()"
      [title]="editActId() ? 'Editar actividad' : 'Nueva actividad evaluada'"
      (closed)="actDialogOpen.set(false)"
    >
      <form class="form-grid" (ngSubmit)="guardarActividad()">
        <div class="field span-2">
          <label class="field-label" for="act-titulo">Título *</label>
          <input
            id="act-titulo"
            name="titulo"
            class="field-input"
            required
            placeholder="Ej. Taller 2, Examen parcial..."
            [(ngModel)]="actTitulo"
          />
        </div>
        <div class="field">
          <label class="field-label" for="act-corte">Corte</label>
          <select id="act-corte" name="corte" class="field-input" [(ngModel)]="actCorteId">
            @for (co of configActual().cortes; track co.id) {
              <option [value]="co.id">{{ co.nombre }}</option>
            }
          </select>
        </div>
        <div class="field">
          <label class="field-label" for="act-fecha">Fecha</label>
          <input id="act-fecha" name="fecha" type="date" class="field-input" [(ngModel)]="actFecha" />
        </div>
        <div class="field">
          <label class="field-label" for="act-max">Puntaje máximo</label>
          <input
            id="act-max"
            name="puntajeMax"
            type="number"
            min="1"
            step="any"
            class="field-input"
            [(ngModel)]="actPuntajeMax"
          />
        </div>
        <div class="field">
          <label class="field-label" for="act-pond">Ponderación (%)</label>
          <input
            id="act-pond"
            name="ponderacion"
            type="number"
            min="0"
            max="100"
            step="any"
            class="field-input"
            [(ngModel)]="actPonderacion"
          />
        </div>
        <div class="field span-2">
          <label class="field-label" for="act-tarea">Vincular a tarea (opcional)</label>
          <select id="act-tarea" name="tareaId" class="field-input" [(ngModel)]="actTareaId">
            <option value="">Sin vincular</option>
            @for (t of tareasDisponibles(); track t.id) {
              <option [value]="t.id">{{ t.titulo }} ({{ t.tipo }})</option>
            }
          </select>
        </div>

        <div class="dialog-actions span-2 space-between">
          @if (editActId()) {
            <button type="button" class="btn ghost danger" (click)="eliminarActividadActual()">
              <ui-icon name="trash" [size]="15" />
              <span>Eliminar</span>
            </button>
          } @else {
            <span></span>
          }
          <div class="row-gap">
            <button type="button" class="btn ghost" (click)="actDialogOpen.set(false)">
              Cancelar
            </button>
            <button type="submit" class="btn primary" [disabled]="!actTitulo.trim()">
              Guardar
            </button>
          </div>
        </div>
      </form>
    </ui-dialog>

    <!-- Modal Configuración de escala y cortes -->
    <ui-dialog
      [open]="cfgDialogOpen()"
      title="Configurar escala y cortes del curso"
      maxWidth="620px"
      (closed)="cfgDialogOpen.set(false)"
    >
      <div class="form-grid">
        <div class="field">
          <label class="field-label" for="cfg-max">Nota máxima</label>
          <input id="cfg-max" type="number" min="1" class="field-input" [(ngModel)]="cfgNotaMax" />
        </div>
        <div class="field">
          <label class="field-label" for="cfg-min">Mínima aprobación</label>
          <input id="cfg-min" type="number" min="0" class="field-input" [(ngModel)]="cfgNotaMin" />
        </div>
        <div class="field">
          <label class="field-label" for="cfg-dec">Decimales</label>
          <input id="cfg-dec" type="number" min="0" max="3" class="field-input" [(ngModel)]="cfgDecimales" />
        </div>
        <div class="field">
          <label class="field-label" for="cfg-modo">Modo ponderación</label>
          <select id="cfg-modo" class="field-input" [(ngModel)]="cfgModo">
            <option value="curso">Actividades suman 100% del curso</option>
            <option value="corte">Cada corte tiene su peso (%)</option>
          </select>
        </div>
        <div class="field span-2">
          <label class="field-label" for="cfg-pol">Celdas vacías (sin calificar)</label>
          <select id="cfg-pol" class="field-input" [(ngModel)]="cfgPolitica">
            <option value="excluir">Excluir hasta calificar (muestra % evaluado)</option>
            <option value="cero">Contar como 0</option>
          </select>
        </div>

        <div class="span-2 cortes-box">
          <div class="cortes-head">
            <span class="field-label">Cortes evaluativos</span>
            <button type="button" class="btn ghost sm" (click)="agregarCorteCfg()">
              <ui-icon name="plus" [size]="14" />
              <span>Agregar corte</span>
            </button>
          </div>
          @for (co of cfgCortes; track co.id; let i = $index) {
            <div class="corte-row">
              <input
                type="text"
                class="field-input"
                placeholder="Nombre del corte"
                [(ngModel)]="co.nombre"
              />
              <input
                type="number"
                class="field-input corte-peso"
                min="0"
                max="100"
                aria-label="Peso porcentual"
                [(ngModel)]="co.pesoPorcentaje"
              />
              <span class="muted">%</span>
              <button
                type="button"
                class="btn ghost sm danger"
                [disabled]="cfgCortes.length <= 1"
                (click)="quitarCorteCfg(i)"
              >
                <ui-icon name="trash" [size]="14" />
              </button>
            </div>
          }
        </div>

        <div class="dialog-actions span-2">
          <button type="button" class="btn ghost" (click)="cfgDialogOpen.set(false)">
            Cancelar
          </button>
          <button type="button" class="btn primary" (click)="guardarConfig()">
            Guardar configuración
          </button>
        </div>
      </div>
    </ui-dialog>
  `,
  styles: `
    .page {
      padding: 20px 24px 40px;
      max-width: 1320px;
      margin: 0 auto;
      display: flex;
      flex-direction: column;
      gap: 16px;
    }

    .page-head {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 16px;
      flex-wrap: wrap;

      h1 {
        margin: 0;
        font-size: 24px;
        letter-spacing: -0.02em;
      }

      .subtitle {
        margin: 4px 0 0;
        color: var(--mu);
        font-size: 13.5px;
      }
    }

    .head-actions {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
    }

    .toolbar {
      display: grid;
      grid-template-columns: minmax(220px, 1.3fr) minmax(180px, 0.8fr) auto;
      gap: 12px;
      align-items: end;
    }

    .rule-badge {
      display: flex;
      gap: 8px;
      align-items: center;
      flex-wrap: wrap;
      padding-bottom: 4px;
    }

    .field {
      display: flex;
      flex-direction: column;
      gap: 5px;
    }

    .field-label {
      font-size: 12px;
      font-weight: 600;
      color: var(--mu);
    }

    .kpis {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
      gap: 12px;
    }

    .kpi {
      display: flex;
      flex-direction: column;
      gap: 3px;
    }

    .kpi-label {
      font-size: 12px;
      color: var(--mu);
      font-weight: 500;
    }

    .kpi-value {
      font-size: 24px;
      font-weight: 700;
      &.ok { color: var(--ok); }
      &.bad { color: var(--bad); }
      &.muted { color: var(--mu); }
    }

    .empty-cta {
      display: flex;
      justify-content: center;
    }

    .table-wrap {
      overflow-x: auto;
    }

    .grade-table {
      width: 100%;
      border-collapse: separate;
      border-spacing: 0;
      font-size: 13.5px;

      th,
      td {
        padding: 8px 10px;
        border-bottom: 1px solid var(--ln);
        border-right: 1px solid color-mix(in srgb, var(--ln) 65%, transparent);
        vertical-align: middle;
      }

      th:last-child,
      td:last-child {
        border-right: 0;
      }

      thead th {
        background: color-mix(in srgb, var(--surface-base) 70%, var(--pn));
        font-size: 12px;
        font-weight: 600;
        color: var(--mu);
        text-align: center;
        position: sticky;
        top: 0;
        z-index: 2;
      }
    }

    .sticky-col {
      position: sticky;
      left: 0;
      z-index: 3;
      background: var(--pn);
      min-width: 210px;
      text-align: left !important;
      border-right: 1px solid var(--ln) !important;
    }

    thead th.sticky-col {
      z-index: 4;
      background: color-mix(in srgb, var(--surface-base) 70%, var(--pn));
    }

    .est-cell {
      display: flex;
      flex-direction: column;
      line-height: 1.25;
      small {
        font-size: 11px;
        color: var(--mu);
        font-family: var(--mono);
      }
    }

    .act-th {
      min-width: 126px;
      padding: 6px 8px !important;
    }

    .act-header-btn {
      width: 100%;
      border: 0;
      background: transparent;
      cursor: pointer;
      color: inherit;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 2px;
      padding: 4px;
      border-radius: 8px;

      &:hover {
        background: color-mix(in srgb, var(--ac) 10%, transparent);
        color: var(--ac);
      }
    }

    .act-title {
      font-weight: 700;
      color: var(--ink);
      font-size: 12.5px;
    }

    .act-meta {
      font-size: 10.5px;
      color: var(--mu);
    }

    .score-cell {
      padding: 2px 4px !important;
      text-align: center;
      &.is-absent {
        background: color-mix(in srgb, var(--bad) 10%, transparent);
      }
      &.is-exempt {
        background: color-mix(in srgb, var(--warn) 12%, transparent);
      }
      &.is-invalid {
        box-shadow: inset 0 0 0 2px var(--bad);
      }
    }

    .cell-inner {
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .score-input {
      width: 82px;
      height: 32px;
      text-align: center;
      border: 1px solid transparent;
      border-radius: 8px;
      background: transparent;
      color: var(--ink);
      font-family: var(--mono);
      font-size: 13px;

      &:hover {
        border-color: var(--ln);
      }

      &:focus {
        outline: 2px solid var(--ac);
        background: var(--pn);
        border-color: var(--ac);
      }
    }

    .calc-th,
    .calc-cell {
      text-align: center;
      min-width: 78px;
      white-space: nowrap;
    }

    .final-th,
    .final-cell {
      background: color-mix(in srgb, var(--ac) 6%, transparent);
    }

    .final-cell {
      display: table-cell;
      small {
        display: block;
        font-size: 10px;
        color: var(--mu);
      }
    }

    tfoot td {
      background: color-mix(in srgb, var(--surface-base) 65%, var(--pn));
      font-weight: 600;
      font-size: 12px;
      border-bottom: 0;
    }

    .foot-val {
      text-align: center;
      font-family: var(--mono);
    }

    .table-hint {
      padding: 10px 14px;
      font-size: 12px;
      color: var(--mu);
      border-top: 1px solid var(--ln);
    }

    .mono { font-family: var(--mono); }
    .muted { color: var(--mu); }
    .danger:hover { color: var(--bad); }

    .form-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 12px;
    }

    .span-2 {
      grid-column: span 2;
    }

    .dialog-actions {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
      margin-top: 6px;
      &.space-between {
        justify-content: space-between;
      }
    }

    .row-gap {
      display: flex;
      gap: 8px;
    }

    .cortes-box {
      display: flex;
      flex-direction: column;
      gap: 8px;
      padding: 12px;
      border: 1px solid var(--ln);
      border-radius: var(--r);
    }

    .cortes-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
    }

    .corte-row {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .corte-peso {
      width: 82px;
      text-align: right;
    }

    .toast {
      position: fixed;
      bottom: 24px;
      right: 24px;
      background: var(--ink);
      color: var(--pn);
      padding: 10px 16px;
      border-radius: var(--r);
      font-size: 13px;
      box-shadow: var(--shadow-lg);
      z-index: 200;
    }

    @media (max-width: 760px) {
      .page {
        padding: 14px 14px 92px;
      }
      .toolbar {
        grid-template-columns: 1fr;
      }
      .form-grid {
        grid-template-columns: 1fr;
      }
      .span-2 {
        grid-column: span 1;
      }
    }
  `,
})
export class NotasPage {
  private readonly route = inject(ActivatedRoute);
  private readonly cursosStore = inject(CursosStore);
  private readonly estStore = inject(EstudiantesStore);
  private readonly notasStore = inject(NotasStore);
  private readonly tareasStore = inject(TareasStore);
  private readonly calc = inject(CalificacionesCalcService);

  private readonly qCursoId = toSignal(
    this.route.queryParamMap.pipe(map((p) => p.get('cursoId') ?? p.get('claseId') ?? '')),
    { initialValue: '' },
  );

  protected readonly cursosActivos = this.cursosStore.activos;
  protected readonly cursoSeleccionadoId = signal('');
  protected readonly filtroCorteId = signal('todos');
  protected readonly invalidCells = signal<Set<string>>(new Set());
  protected readonly aviso = signal('');

  // Modal actividad
  protected readonly actDialogOpen = signal(false);
  protected readonly editActId = signal<string | null>(null);
  protected actTitulo = '';
  protected actCorteId = '';
  protected actFecha = '';
  protected actPuntajeMax = 100;
  protected actPonderacion = 10;
  protected actTareaId = '';

  // Modal configuración
  protected readonly cfgDialogOpen = signal(false);
  protected cfgNotaMax = 100;
  protected cfgNotaMin = 60;
  protected cfgDecimales = 1;
  protected cfgModo: ConfiguracionNotas['modoPonderacion'] = 'curso';
  protected cfgPolitica: ConfiguracionNotas['politicaSinCalificar'] = 'excluir';
  protected cfgCortes: CorteEvaluativo[] = [];

  constructor() {
    const fromQuery = this.qCursoId();
    const resolved = fromQuery
      ? this.cursosStore.findByIdOrLegacy(fromQuery)
      : this.cursosActivos()[0];
    if (resolved) this.cursoSeleccionadoId.set(resolved.id);
  }

  protected readonly cursoActual = computed(() =>
    this.cursosStore.cursos().find((c) => c.id === this.cursoSeleccionadoId()),
  );

  protected readonly configActual = computed<ConfiguracionNotas>(
    () => this.cursoActual()?.configuracionNotas ?? createDefaultConfiguracionNotas(),
  );

  protected readonly actividadesCurso = computed(() =>
    this.cursoActual() ? this.notasStore.actividadesDeCurso(this.cursoActual()!.id) : [],
  );

  protected readonly actividadesVisibles = computed(() => {
    const f = this.filtroCorteId();
    const list = this.actividadesCurso();
    return f === 'todos' ? list : list.filter((a) => a.corteId === f);
  });

  protected readonly sumaPonderacion = computed(() =>
    this.actividadesCurso().reduce((acc, a) => acc + (a.ponderacion || 0), 0),
  );

  protected readonly calificacionesCurso = computed(() =>
    this.cursoActual() ? this.notasStore.calificacionesDeCurso(this.cursoActual()!.id) : [],
  );

  protected readonly filasEstudiantes = computed<
    Array<{ estudiante: Estudiante; resultado: ResultadoEstudiante }>
  >(() => {
    const curso = this.cursoActual();
    if (!curso) return [];
    const inscritos = this.estStore.estudiantesDeCurso(curso.id, false);
    const acts = this.actividadesCurso();
    const cals = this.calificacionesCurso();
    const cfg = this.configActual();
    return inscritos.map(({ estudiante }) => ({
      estudiante,
      resultado: this.calc.calcularEstudiante(estudiante.id, acts, cals, cfg),
    }));
  });

  protected readonly resumenCurso = computed(() =>
    this.calc.resumirCurso(
      this.filasEstudiantes().map((f) => f.resultado),
      this.configActual().decimales,
    ),
  );

  protected readonly tareasDisponibles = computed(() => {
    const curso = this.cursoActual();
    if (!curso) return [];
    const ids = new Set([curso.id, ...(curso.legacyClaseIds ?? [])]);
    return this.tareasStore.tareas().filter((t) => ids.has(t.claseId));
  });

  protected nombreEst(e: Estudiante): string {
    return formatNombreEstudiante(e);
  }

  protected nombreCorte(corteId: string): string {
    return this.configActual().cortes.find((c) => c.id === corteId)?.nombre ?? corteId;
  }

  protected getCal(actividadId: string, estudianteId: string): Calificacion | undefined {
    return this.notasStore.getCalificacion(actividadId, estudianteId);
  }

  protected displayCell(cal: Calificacion | undefined): string {
    if (!cal || cal.estado === 'pendiente') return '';
    if (cal.estado === 'ausente') return 'AUS';
    if (cal.estado === 'exenta') return 'EX';
    return cal.puntaje === null ? '' : String(cal.puntaje);
  }

  protected isInvalidScore(act: ActividadEvaluada, estudianteId: string): boolean {
    return this.invalidCells().has(`${act.id}|${estudianteId}`);
  }

  protected promedioActividad(act: ActividadEvaluada): string {
    const ids = this.filasEstudiantes().map((f) => f.estudiante.id);
    const res = this.calc.resumirActividad(
      act,
      ids,
      this.calificacionesCurso(),
      this.configActual().decimales,
    );
    return res.promedio === null ? '—' : String(res.promedio);
  }

  protected async onScoreChange(
    act: ActividadEvaluada,
    estudianteId: string,
    event: Event,
  ): Promise<void> {
    const curso = this.cursoActual();
    if (!curso) return;
    const input = event.target as HTMLInputElement;
    const raw = input.value.trim();
    const key = `${act.id}|${estudianteId}`;

    const clearInvalid = () => {
      this.invalidCells.update((s) => {
        const next = new Set(s);
        next.delete(key);
        return next;
      });
    };

    if (!raw) {
      clearInvalid();
      await this.notasStore.setCalificacion(curso.id, act.id, estudianteId, null, 'pendiente');
      return;
    }

    const upper = raw.toUpperCase();
    if (upper === 'AUS' || upper === 'A') {
      clearInvalid();
      await this.notasStore.setCalificacion(curso.id, act.id, estudianteId, null, 'ausente');
      return;
    }
    if (upper === 'EX' || upper === 'E') {
      clearInvalid();
      await this.notasStore.setCalificacion(curso.id, act.id, estudianteId, null, 'exenta');
      return;
    }

    const num = Number(raw.replace(',', '.'));
    if (Number.isNaN(num) || num < 0 || num > act.puntajeMaximo) {
      this.invalidCells.update((s) => new Set(s).add(key));
      this.mostrarAviso(`Ingresa un valor entre 0 y ${act.puntajeMaximo}, AUS o EX.`);
      return;
    }

    clearInvalid();
    await this.notasStore.setCalificacion(curso.id, act.id, estudianteId, num, 'calificada');
  }

  protected onCellKeydown(event: KeyboardEvent, row: number, col: number): void {
    let nextR = row;
    let nextC = col;
    if (event.key === 'Enter' || event.key === 'ArrowDown') {
      event.preventDefault();
      nextR = row + 1;
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      nextR = row - 1;
    } else if (event.key === 'ArrowRight') {
      nextC = col + 1;
    } else if (event.key === 'ArrowLeft') {
      nextC = col - 1;
    } else {
      return;
    }

    const target = document.querySelector<HTMLInputElement>(
      `input.score-input[data-r="${nextR}"][data-c="${nextC}"]`,
    );
    if (target) {
      if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
        event.preventDefault();
      }
      target.focus();
      target.select();
    }
  }

  protected abrirNuevaActividad(): void {
    const cfg = this.configActual();
    this.editActId.set(null);
    this.actTitulo = '';
    this.actCorteId = cfg.cortes[0]?.id ?? 'corte-1';
    this.actFecha = new Date().toISOString().slice(0, 10);
    this.actPuntajeMax = cfg.notaMaxima;
    this.actPonderacion = 10;
    this.actTareaId = '';
    this.actDialogOpen.set(true);
  }

  protected abrirEditarActividad(act: ActividadEvaluada): void {
    this.editActId.set(act.id);
    this.actTitulo = act.titulo;
    this.actCorteId = act.corteId;
    this.actFecha = act.fecha ?? '';
    this.actPuntajeMax = act.puntajeMaximo;
    this.actPonderacion = act.ponderacion;
    this.actTareaId = act.tareaId ?? '';
    this.actDialogOpen.set(true);
  }

  protected async guardarActividad(): Promise<void> {
    const curso = this.cursoActual();
    if (!curso || !this.actTitulo.trim()) return;

    const id =
      this.editActId() ??
      `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const prev = this.notasStore.actividades().find((a) => a.id === id);

    await this.notasStore.saveActividad({
      id,
      cursoId: curso.id,
      corteId: this.actCorteId || this.configActual().cortes[0]?.id || 'corte-1',
      titulo: this.actTitulo.trim(),
      puntajeMaximo: Math.max(1, Number(this.actPuntajeMax) || 100),
      ponderacion: Math.max(0, Number(this.actPonderacion) || 0),
      fecha: this.actFecha || undefined,
      tareaId: this.actTareaId || undefined,
      creadaPorApp: prev?.creadaPorApp ?? true,
      classroomCourseWorkId: prev?.classroomCourseWorkId,
      updatedAt: new Date().toISOString(),
    });

    this.actDialogOpen.set(false);
    this.mostrarAviso(this.editActId() ? 'Actividad actualizada.' : 'Actividad creada.');
  }

  protected async eliminarActividadActual(): Promise<void> {
    const id = this.editActId();
    if (!id) return;
    await this.notasStore.deleteActividad(id);
    this.actDialogOpen.set(false);
    this.mostrarAviso('Actividad eliminada.');
  }

  protected abrirConfig(): void {
    const cfg = this.configActual();
    this.cfgNotaMax = cfg.notaMaxima;
    this.cfgNotaMin = cfg.notaMinimaAprobacion;
    this.cfgDecimales = cfg.decimales;
    this.cfgModo = cfg.modoPonderacion;
    this.cfgPolitica = cfg.politicaSinCalificar;
    this.cfgCortes = cfg.cortes.map((c) => ({ ...c }));
    this.cfgDialogOpen.set(true);
  }

  protected agregarCorteCfg(): void {
    this.cfgCortes.push({
      id: `corte-${Date.now()}`,
      nombre: `Corte ${this.cfgCortes.length + 1}`,
      pesoPorcentaje: 0,
    });
  }

  protected quitarCorteCfg(index: number): void {
    if (this.cfgCortes.length <= 1) return;
    this.cfgCortes.splice(index, 1);
  }

  protected async guardarConfig(): Promise<void> {
    const curso = this.cursoActual();
    if (!curso) return;
    const cortes = this.cfgCortes
      .filter((c) => c.nombre.trim().length > 0)
      .map((c) => ({ ...c, nombre: c.nombre.trim(), pesoPorcentaje: Number(c.pesoPorcentaje) || 0 }));
    if (cortes.length === 0) return;

    await this.cursosStore.updateConfiguracionNotas(curso.id, {
      notaMaxima: Math.max(1, Number(this.cfgNotaMax) || 100),
      notaMinimaAprobacion: Math.max(0, Number(this.cfgNotaMin) || 60),
      decimales: Math.max(0, Math.min(3, Number(this.cfgDecimales) || 0)),
      modoPonderacion: this.cfgModo,
      politicaSinCalificar: this.cfgPolitica,
      cortes,
    });
    this.cfgDialogOpen.set(false);
    this.mostrarAviso('Configuración de notas guardada.');
  }

  protected exportarCsv(): void {
    const curso = this.cursoActual();
    if (!curso) return;
    const csv = this.calc.generarCsvNotas(
      this.filasEstudiantes().map((f) => f.estudiante),
      this.actividadesCurso(),
      this.calificacionesCurso(),
      this.configActual(),
    );
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const safeName = `${curso.asignatura}_${curso.grupo}`.replace(/[^a-zA-Z0-9_-]+/g, '_');
    a.download = `Notas_${safeName}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    this.mostrarAviso('CSV exportado.');
  }

  private mostrarAviso(msg: string): void {
    this.aviso.set(msg);
    setTimeout(() => {
      if (this.aviso() === msg) this.aviso.set('');
    }, 3500);
  }
}
