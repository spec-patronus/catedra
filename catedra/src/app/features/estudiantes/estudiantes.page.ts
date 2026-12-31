import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import {
  EstadoInscripcion,
  Estudiante,
  formatNombreEstudiante,
} from '../../core/models';
import {
  CalificacionesCalcService,
  FilaCsvEstudiante,
} from '../../core/services/calificaciones-calc.service';
import { CursosStore } from '../../core/services/cursos.store';
import { EstudiantesStore } from '../../core/services/estudiantes.store';
import {
  UiCard,
  UiChip,
  UiDialog,
  UiIcon,
  UiSegmented,
  UiStateBanner,
} from '../../shared/ui';

type FiltroEstado = 'activos' | 'retirados' | 'todos';

@Component({
  selector: 'app-estudiantes-page',
  imports: [
    FormsModule,
    RouterLink,
    UiCard,
    UiChip,
    UiDialog,
    UiIcon,
    UiSegmented,
    UiStateBanner,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <header class="page-head">
        <div>
          <h1>Estudiantes</h1>
          <p class="subtitle">
            Gestiona la nómina por curso, edita datos básicos e importa listas desde CSV.
          </p>
        </div>
        <div class="head-actions">
          <button
            type="button"
            class="btn"
            [disabled]="!cursoSeleccionadoId()"
            (click)="abrirImportarCsv()"
          >
            <ui-icon name="upload" [size]="16" />
            <span>Importar CSV</span>
          </button>
          <button
            type="button"
            class="btn primary"
            [disabled]="!cursoSeleccionadoId()"
            (click)="abrirNuevo()"
          >
            <ui-icon name="plus" [size]="16" />
            <span>Nuevo estudiante</span>
          </button>
        </div>
      </header>

      <div class="toolbar">
        <div class="field course-picker">
          <label for="curso-sel" class="field-label">Curso</label>
          <select
            id="curso-sel"
            class="field-input"
            [ngModel]="cursoSeleccionadoId()"
            (ngModelChange)="cursoSeleccionadoId.set($event)"
          >
            @for (c of cursosActivos(); track c.id) {
              <option [value]="c.id">
                {{ c.asignatura }} · {{ c.grupo }} ({{ c.anioAcademico }} {{ c.regimen }})
              </option>
            }
          </select>
        </div>

        <div class="field search-box">
          <label for="est-search" class="field-label">Buscar</label>
          <input
            id="est-search"
            type="search"
            class="field-input"
            placeholder="Nombre, apellido, carnet o correo..."
            [ngModel]="busqueda()"
            (ngModelChange)="busqueda.set($event)"
          />
        </div>

        <div class="toolbar-seg">
          <ui-segmented
            [options]="filtroOpciones()"
            [value]="filtroEstado()"
            (changed)="setFiltroEstado($event)"
          />
        </div>
      </div>

      <section class="kpis" aria-label="Resumen de estudiantes">
        <ui-card>
          <div class="kpi">
            <span class="kpi-label">Inscritos activos</span>
            <strong class="kpi-value">{{ conteoActivos() }}</strong>
          </div>
        </ui-card>
        <ui-card>
          <div class="kpi">
            <span class="kpi-label">Retirados</span>
            <strong class="kpi-value muted">{{ conteoRetirados() }}</strong>
          </div>
        </ui-card>
        <ui-card>
          <div class="kpi">
            <span class="kpi-label">Bloques de horario</span>
            <strong class="kpi-value">{{ bloquesCurso().length }}</strong>
          </div>
        </ui-card>
        <ui-card [interactive]="true">
          <a
            class="kpi-link"
            routerLink="/notas"
            [queryParams]="{ cursoId: cursoSeleccionadoId() }"
          >
            <div>
              <span class="kpi-label">Libro de notas</span>
              <strong class="kpi-cta">Ir a calificaciones →</strong>
            </div>
            <ui-icon name="table" tone="accent" [size]="20" />
          </a>
        </ui-card>
      </section>

      @if (cursosActivos().length === 0) {
        <ui-state-banner
          kind="empty"
          title="No hay cursos activos"
          message="Crea una clase en Mis clases para comenzar a inscribir estudiantes."
        />
      } @else if (listaFiltrada().length === 0) {
        <ui-state-banner
          kind="empty"
          title="Sin estudiantes en esta vista"
          message="Agrega estudiantes manualmente o importa un archivo CSV con columnas carnet, nombres, apellidos y correo."
        />
      } @else {
        <ui-card [flush]="true">
          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Carnet</th>
                  <th>Estudiante</th>
                  <th>Correo</th>
                  <th>Estado</th>
                  <th class="col-actions">Acciones</th>
                </tr>
              </thead>
              <tbody>
                @for (item of listaFiltrada(); track item.estudiante.id) {
                  <tr>
                    <td class="mono">{{ item.estudiante.carnet || '—' }}</td>
                    <td class="est-name">{{ nombreCompleto(item.estudiante) }}</td>
                    <td class="muted">{{ item.estudiante.correo || '—' }}</td>
                    <td>
                      <ui-chip [tone]="item.inscripcion.estado === 'activo' ? 'ok' : 'neutral'">
                        {{ item.inscripcion.estado === 'activo' ? 'Activo' : 'Retirado' }}
                      </ui-chip>
                    </td>
                    <td class="col-actions">
                      <button
                        type="button"
                        class="btn ghost sm"
                        (click)="abrirEditar(item.estudiante, item.inscripcion.estado)"
                      >
                        Editar
                      </button>
                      <button
                        type="button"
                        class="btn ghost sm"
                        (click)="alternarEstadoInscripcion(item.estudiante.id, item.inscripcion.estado)"
                      >
                        {{ item.inscripcion.estado === 'activo' ? 'Retirar' : 'Reactivar' }}
                      </button>
                      <button
                        type="button"
                        class="btn ghost sm danger"
                        title="Quitar del curso"
                        (click)="quitarDelCurso(item.estudiante)"
                      >
                        <ui-icon name="trash" [size]="15" />
                      </button>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </ui-card>
      }

      @if (aviso()) {
        <div class="toast" role="status">{{ aviso() }}</div>
      }
    </div>

    <ui-dialog
      [open]="dialogOpen()"
      [title]="editId() ? 'Editar estudiante' : 'Nuevo estudiante'"
      (closed)="dialogOpen.set(false)"
    >
      <form class="form-grid" (ngSubmit)="guardarEstudiante()">
        <div class="field">
          <label class="field-label" for="f-carnet">Carnet</label>
          <input
            id="f-carnet"
            name="carnet"
            class="field-input"
            placeholder="Ej. 2026-0106"
            [(ngModel)]="formCarnet"
          />
        </div>
        <div class="field">
          <label class="field-label" for="f-estado">Estado en curso</label>
          <select
            id="f-estado"
            name="estado"
            class="field-input"
            [(ngModel)]="formEstado"
          >
            <option value="activo">Activo</option>
            <option value="retirado">Retirado</option>
          </select>
        </div>
        <div class="field">
          <label class="field-label" for="f-nombres">Nombres *</label>
          <input
            id="f-nombres"
            name="nombres"
            class="field-input"
            required
            [(ngModel)]="formNombres"
          />
        </div>
        <div class="field">
          <label class="field-label" for="f-apellidos">Apellidos *</label>
          <input
            id="f-apellidos"
            name="apellidos"
            class="field-input"
            required
            [(ngModel)]="formApellidos"
          />
        </div>
        <div class="field span-2">
          <label class="field-label" for="f-correo">Correo electrónico</label>
          <input
            id="f-correo"
            name="correo"
            type="email"
            class="field-input"
            placeholder="estudiante@ejemplo.edu"
            [(ngModel)]="formCorreo"
          />
        </div>
        <div class="dialog-actions span-2">
          <button type="button" class="btn ghost" (click)="dialogOpen.set(false)">Cancelar</button>
          <button type="submit" class="btn primary" [disabled]="!formNombres.trim() && !formApellidos.trim()">
            Guardar
          </button>
        </div>
      </form>
    </ui-dialog>

    <ui-dialog
      [open]="csvDialogOpen()"
      title="Importar estudiantes desde CSV"
      maxWidth="680px"
      (closed)="csvDialogOpen.set(false)"
    >
      <div class="csv-body">
        <p class="csv-help">
          Sube un archivo <code>.csv</code> o pega filas con columnas
          <code>carnet, nombres, apellidos, correo</code>. Los estudiantes existentes se actualizan sin duplicar.
        </p>

        <div class="csv-file-row">
          <input type="file" accept=".csv,text/csv" (change)="onCsvFile($event)" />
          <button type="button" class="btn ghost sm" (click)="cargarEjemploCsv()">
            Cargar ejemplo ficticio
          </button>
        </div>

        <textarea
          class="field-input csv-text"
          rows="5"
          placeholder="carnet,nombres,apellidos,correo&#10;2026-0201,Ana,López Ruiz,ana.lopez@ejemplo.edu"
          [ngModel]="csvTexto()"
          (ngModelChange)="csvTexto.set($event)"
        ></textarea>

        @if (csvPreview().length > 0) {
          <div class="csv-summary">
            <ui-chip tone="ok">{{ csvValidas().length }} válidas</ui-chip>
            @if (csvErroresCount() > 0) {
              <ui-chip tone="bad">{{ csvErroresCount() }} con error</ui-chip>
            }
          </div>
          <div class="table-wrap preview-wrap">
            <table class="data-table compact">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Carnet</th>
                  <th>Nombres</th>
                  <th>Apellidos</th>
                  <th>Correo</th>
                  <th>Estado</th>
                </tr>
              </thead>
              <tbody>
                @for (row of csvPreview().slice(0, 12); track row.fila) {
                  <tr [class.row-err]="!!row.error">
                    <td class="mono">{{ row.fila }}</td>
                    <td class="mono">{{ row.carnet || '—' }}</td>
                    <td>{{ row.nombres }}</td>
                    <td>{{ row.apellidos }}</td>
                    <td class="muted">{{ row.correo || '—' }}</td>
                    <td>
                      @if (row.error) {
                        <ui-chip tone="bad">{{ row.error }}</ui-chip>
                      } @else {
                        <ui-chip tone="ok">Lista</ui-chip>
                      }
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }

        <div class="dialog-actions">
          <button type="button" class="btn ghost" (click)="csvDialogOpen.set(false)">
            Cancelar
          </button>
          <button
            type="button"
            class="btn primary"
            [disabled]="csvValidas().length === 0"
            (click)="confirmarImportarCsv()"
          >
            Importar {{ csvValidas().length }} estudiantes
          </button>
        </div>
      </div>
    </ui-dialog>
  `,
  styles: `
    .page {
      padding: 20px 24px 40px;
      max-width: 1200px;
      margin: 0 auto;
      display: flex;
      flex-direction: column;
      gap: 18px;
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
        font-size: 14px;
      }
    }

    .head-actions {
      display: flex;
      gap: 10px;
      flex-wrap: wrap;
    }

    .toolbar {
      display: grid;
      grid-template-columns: minmax(220px, 1.3fr) minmax(200px, 1fr) auto;
      gap: 12px;
      align-items: end;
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
      grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
      gap: 14px;
    }

    .kpi {
      display: flex;
      flex-direction: column;
      gap: 4px;
    }

    .kpi-label {
      font-size: 12px;
      color: var(--mu);
      font-weight: 500;
    }

    .kpi-value {
      font-size: 26px;
      line-height: 1.1;
      font-weight: 700;
      &.muted {
        color: var(--mu);
      }
    }

    .kpi-link {
      display: flex;
      align-items: center;
      justify-content: space-between;
      text-decoration: none;
      color: inherit;
    }

    .kpi-cta {
      display: block;
      margin-top: 4px;
      font-size: 15px;
      color: var(--ac);
    }

    .table-wrap {
      overflow-x: auto;
    }

    .data-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 14px;

      th,
      td {
        padding: 12px 16px;
        text-align: left;
        border-bottom: 1px solid var(--ln);
      }

      th {
        font-size: 12px;
        text-transform: uppercase;
        letter-spacing: 0.04em;
        color: var(--mu);
        font-weight: 600;
        background: color-mix(in srgb, var(--surface-base) 55%, var(--pn));
      }

      tbody tr:last-child td {
        border-bottom: 0;
      }

      tbody tr:hover {
        background: color-mix(in srgb, var(--ac) 4%, transparent);
      }

      &.compact th,
      &.compact td {
        padding: 8px 10px;
        font-size: 13px;
      }
    }

    .row-err {
      background: color-mix(in srgb, var(--bad) 8%, transparent);
    }

    .mono {
      font-family: var(--mono);
      font-size: 13px;
    }

    .est-name {
      font-weight: 600;
    }

    .muted {
      color: var(--mu);
    }

    .col-actions {
      text-align: right;
      white-space: nowrap;
      display: flex;
      justify-content: flex-end;
      gap: 4px;
    }

    .danger:hover {
      color: var(--bad);
    }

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
      margin-top: 8px;
    }

    .csv-body {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }

    .csv-help {
      margin: 0;
      font-size: 13px;
      color: var(--mu);
    }

    .csv-file-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
    }

    .csv-text {
      font-family: var(--mono);
      font-size: 12px;
      resize: vertical;
    }

    .csv-summary {
      display: flex;
      gap: 8px;
    }

    .preview-wrap {
      max-height: 220px;
      border: 1px solid var(--ln);
      border-radius: var(--r);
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
export class EstudiantesPage {
  private readonly cursosStore = inject(CursosStore);
  private readonly estStore = inject(EstudiantesStore);
  private readonly calc = inject(CalificacionesCalcService);

  protected readonly cursosActivos = this.cursosStore.activos;
  protected readonly cursoSeleccionadoId = signal<string>('');
  protected readonly busqueda = signal('');
  protected readonly filtroEstado = signal<FiltroEstado>('activos');
  protected readonly aviso = signal('');

  protected readonly dialogOpen = signal(false);
  protected readonly editId = signal<string | null>(null);
  protected formCarnet = '';
  protected formNombres = '';
  protected formApellidos = '';
  protected formCorreo = '';
  protected formEstado: EstadoInscripcion = 'activo';

  protected readonly csvDialogOpen = signal(false);
  protected readonly csvTexto = signal('');

  constructor() {
    const first = this.cursosActivos()[0];
    if (first) this.cursoSeleccionadoId.set(first.id);
  }

  protected readonly bloquesCurso = computed(() =>
    this.cursoSeleccionadoId()
      ? this.cursosStore.bloquesDeCurso(this.cursoSeleccionadoId())
      : [],
  );

  private readonly todosCurso = computed(() => {
    const id = this.cursoSeleccionadoId();
    return id ? this.estStore.estudiantesDeCurso(id, true) : [];
  });

  protected readonly conteoActivos = computed(
    () => this.todosCurso().filter((x) => x.inscripcion.estado === 'activo').length,
  );
  protected readonly conteoRetirados = computed(
    () => this.todosCurso().filter((x) => x.inscripcion.estado === 'retirado').length,
  );

  protected readonly filtroOpciones = computed(() => [
    { id: 'activos', label: 'Activos', count: this.conteoActivos() },
    { id: 'retirados', label: 'Retirados', count: this.conteoRetirados() },
    { id: 'todos', label: 'Todos', count: this.todosCurso().length },
  ]);

  protected readonly listaFiltrada = computed(() => {
    const f = this.filtroEstado();
    const q = this.busqueda().trim().toLowerCase();
    return this.todosCurso().filter(({ estudiante, inscripcion }) => {
      if (f === 'activos' && inscripcion.estado !== 'activo') return false;
      if (f === 'retirados' && inscripcion.estado !== 'retirado') return false;
      if (!q) return true;
      const hay = `${estudiante.carnet ?? ''} ${estudiante.nombres} ${estudiante.apellidos} ${estudiante.correo ?? ''}`.toLowerCase();
      return hay.includes(q);
    });
  });

  protected readonly csvPreview = computed<FilaCsvEstudiante[]>(() =>
    this.calc.parsearCsvEstudiantes(this.csvTexto()),
  );
  protected readonly csvValidas = computed(() =>
    this.csvPreview().filter((r) => !r.error),
  );
  protected readonly csvErroresCount = computed(
    () => this.csvPreview().filter((r) => !!r.error).length,
  );

  protected nombreCompleto(e: Estudiante): string {
    return formatNombreEstudiante(e);
  }

  protected setFiltroEstado(val: string): void {
    if (val === 'activos' || val === 'retirados' || val === 'todos') {
      this.filtroEstado.set(val);
    }
  }

  protected abrirNuevo(): void {
    this.editId.set(null);
    this.formCarnet = '';
    this.formNombres = '';
    this.formApellidos = '';
    this.formCorreo = '';
    this.formEstado = 'activo';
    this.dialogOpen.set(true);
  }

  protected abrirEditar(e: Estudiante, estado: EstadoInscripcion): void {
    this.editId.set(e.id);
    this.formCarnet = e.carnet ?? '';
    this.formNombres = e.nombres;
    this.formApellidos = e.apellidos;
    this.formCorreo = e.correo ?? '';
    this.formEstado = estado;
    this.dialogOpen.set(true);
  }

  protected async guardarEstudiante(): Promise<void> {
    const cursoId = this.cursoSeleccionadoId();
    if (!cursoId || (!this.formNombres.trim() && !this.formApellidos.trim())) return;

    const now = new Date().toISOString();
    const id =
      this.editId() ??
      `est-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const prev = this.estStore.estudiantes().find((e) => e.id === id);

    const est: Estudiante = {
      id,
      carnet: this.formCarnet.trim() || undefined,
      nombres: this.formNombres.trim(),
      apellidos: this.formApellidos.trim(),
      correo: this.formCorreo.trim() || undefined,
      activo: true,
      classroomUserId: prev?.classroomUserId,
      createdAt: prev?.createdAt ?? now,
      updatedAt: now,
    };

    await this.estStore.saveEstudiante(est);
    await this.estStore.inscribirEnCurso(cursoId, id, this.formEstado);
    this.dialogOpen.set(false);
    this.mostrarAviso(this.editId() ? 'Estudiante actualizado.' : 'Estudiante agregado al curso.');
  }

  protected async alternarEstadoInscripcion(
    estudianteId: string,
    actual: EstadoInscripcion,
  ): Promise<void> {
    const cursoId = this.cursoSeleccionadoId();
    if (!cursoId) return;
    const next: EstadoInscripcion = actual === 'activo' ? 'retirado' : 'activo';
    await this.estStore.inscribirEnCurso(cursoId, estudianteId, next);
    this.mostrarAviso(next === 'activo' ? 'Estudiante reactivado.' : 'Estudiante marcado como retirado.');
  }

  protected async quitarDelCurso(est: Estudiante): Promise<void> {
    const cursoId = this.cursoSeleccionadoId();
    if (!cursoId) return;
    await this.estStore.desinscribir(cursoId, est.id);
    this.mostrarAviso(`${formatNombreEstudiante(est)} quitado del curso.`);
  }

  protected abrirImportarCsv(): void {
    this.csvTexto.set('');
    this.csvDialogOpen.set(true);
  }

  protected onCsvFile(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      this.csvTexto.set(String(reader.result ?? ''));
    };
    reader.readAsText(file, 'utf-8');
    input.value = '';
  }

  protected cargarEjemploCsv(): void {
    this.csvTexto.set(
      [
        'carnet,nombres,apellidos,correo',
        '2026-0201,Ana,López Ruiz,ana.lopez@ejemplo.edu',
        '2026-0202,Carlos,Navarro Solís,carlos.navarro@ejemplo.edu',
        '2026-0203,Elena,Morales Díaz,elena.morales@ejemplo.edu',
      ].join('\n'),
    );
  }

  protected async confirmarImportarCsv(): Promise<void> {
    const cursoId = this.cursoSeleccionadoId();
    const validas = this.csvValidas();
    if (!cursoId || validas.length === 0) return;

    const res = await this.estStore.importarYInscribir(cursoId, validas);
    this.csvDialogOpen.set(false);
    this.mostrarAviso(
      `Importación lista: ${res.creados} nuevos, ${res.actualizados} actualizados, ${res.inscritos} inscritos.`,
    );
  }

  private mostrarAviso(msg: string): void {
    this.aviso.set(msg);
    setTimeout(() => {
      if (this.aviso() === msg) this.aviso.set('');
    }, 3500);
  }
}
