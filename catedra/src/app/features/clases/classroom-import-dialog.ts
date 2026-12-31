import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import {
  AnioCarrera,
  CARRERAS_SUGERIDAS,
  DIAS_LABEL,
  DiaSemana,
  ModalidadClase,
  REGIMEN_LABEL,
  REGIMENES_POR_MODALIDAD,
  RegimenClase,
} from '../../core/models';
import { AuthService } from '../../core/services/auth.service';
import { ClassroomSyncService } from '../../core/services/classroom-sync.service';
import { CursosStore } from '../../core/services/cursos.store';
import { EstudiantesStore } from '../../core/services/estudiantes.store';
import { NotasStore } from '../../core/services/notas.store';
import { TareasStore } from '../../core/services/tareas.store';
import { utcDueToManaguaDisplay } from '../../core/utils/classroom-date.util';
import { UiChip, UiDialog, UiIcon, UiStateBanner } from '../../shared/ui';

interface ClassroomStudentPreview {
  classroomUserId: string;
  nombres: string;
  apellidos: string;
  correo: string;
  yaImportado?: boolean;
}

interface ClassroomTaskPreview {
  classroomCourseWorkId: string;
  titulo: string;
  estado: string;
  puntajeMaximo: number;
  fechaEntrega: string;
  dueDate?: string;
  dueTime?: string;
  tipo?: string;
  alternateLink?: string;
  yaImportado?: boolean;
}

interface ClassroomCoursePreview {
  classroomId: string;
  asignatura: string;
  grupo: string;
  room?: string;
  descriptionHeading?: string;
  description?: string;
  descripcion?: string;
  courseState?: string;
  alternateLink?: string;
  updateTime?: string;
  yaImportado?: boolean;
  linkedCursoId?: string;
  estudiantes: ClassroomStudentPreview[];
  tareas: ClassroomTaskPreview[];
  advertencias?: string[];
}

interface CourseDraftMeta {
  existingCursoId: string;
  carrera: string;
  anioCarrera: AnioCarrera;
  anioAcademico: number;
  modalidad: ModalidadClase;
  regimen: RegimenClase;
  dia: DiaSemana | '';
  horario: string;
  aula: string;
}

interface ClassroomImportResponse {
  cursosCreados: number;
  cursosVinculados: number;
  estudiantesCreados: number;
  inscripcionesCreadas: number;
  tareasCreadas: number;
  actividadesCreadas: number;
  ultimaSincronizacion?: string;
}

@Component({
  selector: 'app-classroom-import-dialog',
  imports: [FormsModule, UiDialog, UiChip, UiIcon, UiStateBanner],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ui-dialog
      [open]="open()"
      title="Importar de Google Classroom"
      maxWidth="760px"
      (closed)="closed.emit()"
    >
      <div class="cr-body">
        <p class="cr-help">
          Elige los cursos a importar o vincúlalo con un curso existente de Cátedra.
          Los campos de <strong>carrera, año, período, turno y horario</strong> son opcionales y nunca se sobrescribirán desde Google.
        </p>

        @if (cargando()) {
          <ui-state-banner
            kind="loading"
            title="Consultando Google Classroom..."
            message="Obteniendo cursos, estudiantes y tareas."
          />
        } @else if (errorMsg()) {
          <ui-state-banner
            kind="error"
            title="No se pudo conectar con Classroom"
            [message]="errorMsg()"
          >
            @if (needsReauth()) {
              <button type="button" class="btn primary sm" (click)="reautorizar()">
                Reautorizar con Google
              </button>
            } @else {
              <button type="button" class="btn sm" (click)="cargarPreview()">
                Reintentar
              </button>
            }
          </ui-state-banner>
        } @else if (cursos().length === 0) {
          <ui-state-banner
            kind="empty"
            title="No se encontraron cursos en Classroom"
            message="Crea o acepta un curso como docente en Google Classroom y vuelve a intentar."
          />
        } @else {
          <div class="cr-list">
            @for (c of cursos(); track c.classroomId) {
              @let meta = draftFor(c);
              <div class="cr-card" [class.selected]="selectedIds().has(c.classroomId)">
                <label class="cr-card-head">
                  <input
                    type="checkbox"
                    [checked]="selectedIds().has(c.classroomId)"
                    (change)="toggle(c.classroomId)"
                  />
                  <div class="cr-info">
                    <div class="cr-title-row">
                      <strong>{{ c.asignatura }}</strong>
                      <ui-chip [tone]="c.yaImportado ? 'neutral' : 'ok'">
                        {{ c.yaImportado ? 'Vinculado' : 'Nuevo' }}
                      </ui-chip>
                      @if (c.courseState && c.courseState !== 'ACTIVE') {
                        <ui-chip tone="warn">{{ c.courseState }}</ui-chip>
                      }
                    </div>
                    <small class="cr-meta">
                      {{ c.grupo ? 'Sección ' + c.grupo : 'Sin sección' }}
                      @if (c.room) { · Aula {{ c.room }} }
                      · {{ c.estudiantes.length }} estudiantes
                      · {{ (c.tareas || []).length }} tareas
                    </small>
                    @if (c.descriptionHeading) {
                      <small class="cr-desc">{{ c.descriptionHeading }}</small>
                    }
                  </div>
                  @if (c.alternateLink) {
                    <a
                      class="btn ghost sm"
                      [href]="c.alternateLink"
                      target="_blank"
                      rel="noopener noreferrer"
                      (click)="$event.stopPropagation()"
                    >
                      Abrir
                    </a>
                  }
                </label>

                @if (selectedIds().has(c.classroomId)) {
                  <div class="cr-meta-grid">
                    <label class="cr-field span-2">
                      <span>Destino en Cátedra</span>
                      <select
                        class="field-input sm"
                        [ngModel]="meta.existingCursoId"
                        (ngModelChange)="patchDraft(c.classroomId, { existingCursoId: $event })"
                      >
                        <option value="">Crear curso nuevo</option>
                        @for (loc of cursosLocalesDisponibles(c); track loc.id) {
                          <option [value]="loc.id">
                            Vincular a: {{ loc.asignatura }} · {{ loc.grupo || 'Sin grupo' }}
                          </option>
                        }
                      </select>
                    </label>

                    @if (!meta.existingCursoId) {
                      <label class="cr-field">
                        <span>Carrera</span>
                        <input
                          class="field-input sm"
                          list="cr-carreras-list"
                          placeholder="Opcional"
                          [ngModel]="meta.carrera"
                          (ngModelChange)="patchDraft(c.classroomId, { carrera: $event })"
                        />
                      </label>
                      <label class="cr-field">
                        <span>Año carrera</span>
                        <select
                          class="field-input sm"
                          [ngModel]="meta.anioCarrera"
                          (ngModelChange)="setAnioCarrera(c.classroomId, $event)"
                        >
                          @for (ac of aniosCarrera; track ac) {
                            <option [value]="ac">{{ ac }}.º año</option>
                          }
                        </select>
                      </label>
                      <label class="cr-field">
                        <span>Turno / Modalidad</span>
                        <select
                          class="field-input sm"
                          [ngModel]="meta.modalidad"
                          (ngModelChange)="onModalidadChange(c.classroomId, $event)"
                        >
                          <option value="Presencial">Diurna (Cuatrimestre)</option>
                          <option value="Semipresencial">Sabatino (Trimestre)</option>
                        </select>
                      </label>
                      <label class="cr-field">
                        <span>Período</span>
                        <select
                          class="field-input sm"
                          [ngModel]="meta.regimen"
                          (ngModelChange)="patchDraft(c.classroomId, { regimen: $event })"
                        >
                          @for (r of regimenesPara(meta.modalidad); track r) {
                            <option [value]="r">{{ regimenLabel(r) }}</option>
                          }
                        </select>
                      </label>
                      <label class="cr-field">
                        <span>Año académico</span>
                        <input
                          type="number"
                          class="field-input sm"
                          min="2020"
                          max="2035"
                          [ngModel]="meta.anioAcademico"
                          (ngModelChange)="patchDraft(c.classroomId, { anioAcademico: +$event })"
                        />
                      </label>
                    }

                    <label class="cr-field">
                      <span>Día (opcional)</span>
                      <select
                        class="field-input sm"
                        [ngModel]="meta.dia"
                        (ngModelChange)="setDia(c.classroomId, $event)"
                      >
                        <option value="">Sin horario</option>
                        @for (d of diasLista; track d) {
                          <option [value]="d">{{ diaLabel(d) }}</option>
                        }
                      </select>
                    </label>
                    <label class="cr-field">
                      <span>Horario (opcional)</span>
                      <input
                        class="field-input sm"
                        placeholder="08:00–09:40"
                        [ngModel]="meta.horario"
                        (ngModelChange)="patchDraft(c.classroomId, { horario: $event })"
                      />
                    </label>
                    <label class="cr-field">
                      <span>Aula (opcional)</span>
                      <input
                        class="field-input sm"
                        placeholder="Ej. B-204"
                        [ngModel]="meta.aula"
                        (ngModelChange)="patchDraft(c.classroomId, { aula: $event })"
                      />
                    </label>
                  </div>
                }

                @if (c.advertencias?.length) {
                  <p class="cr-warn">{{ c.advertencias?.join(' · ') }}</p>
                }

                @if (c.estudiantes.length > 0 || (c.tareas || []).length > 0 || c.description) {
                  <details class="cr-details">
                    <summary>Ver vista previa</summary>
                    @if (c.description) {
                      <p class="cr-full-desc">{{ c.description }}</p>
                    }
                    @if (c.estudiantes.length > 0) {
                      <div class="cr-sub">
                        <span class="cr-sub-title">Estudiantes</span>
                        <ul>
                          @for (s of c.estudiantes; track s.classroomUserId) {
                            <li>
                              {{ s.apellidos }} {{ s.nombres }}
                              <span class="muted">{{ s.correo ? '— ' + s.correo : '(sin correo)' }}</span>
                            </li>
                          }
                        </ul>
                      </div>
                    }
                    @if ((c.tareas || []).length > 0) {
                      <div class="cr-sub">
                        <span class="cr-sub-title">Tareas</span>
                        <ul>
                          @for (t of c.tareas; track t.classroomCourseWorkId) {
                            <li>
                              {{ t.titulo }}
                              <span class="muted">
                                ({{ t.estado === 'DRAFT' ? 'Borrador' : 'Publicada' }} · {{ t.puntajeMaximo }} pts
                                @if (t.dueDate) { · {{ formatDueManagua(t.dueDate, t.dueTime) }} }
                                )
                              </span>
                            </li>
                          }
                        </ul>
                      </div>
                    }
                  </details>
                }
              </div>
            }
          </div>
          <datalist id="cr-carreras-list">
            @for (car of carrerasSugeridas; track car) {
              <option [value]="car"></option>
            }
          </datalist>
        }

        @if (resultadoMsg()) {
          <div class="cr-result" role="status">{{ resultadoMsg() }}</div>
        }

        <div class="cr-actions">
          <button type="button" class="btn ghost" (click)="closed.emit()">Cerrar</button>
          <button
            type="button"
            class="btn primary"
            [disabled]="importando() || cargando() || selectedIds().size === 0"
            (click)="importarSeleccionados()"
          >
            <ui-icon name="download" [size]="15" />
            <span>{{ importando() ? 'Importando...' : 'Importar seleccionados (' + selectedIds().size + ')' }}</span>
          </button>
        </div>
      </div>
    </ui-dialog>
  `,
  styles: `
    .cr-body { display: flex; flex-direction: column; gap: 12px; }
    .cr-help { margin: 0; font-size: 13px; color: var(--mu); line-height: 1.4; }
    .cr-list { display: flex; flex-direction: column; gap: 10px; max-height: 410px; overflow-y: auto; padding-right: 2px; }
    .cr-card {
      border: 1px solid var(--ln); border-radius: var(--r); padding: 10px 12px; background: var(--pn);
      transition: border-color 140ms var(--ease);
      &.selected { border-color: var(--ac); background: color-mix(in srgb, var(--ac) 3%, var(--pn)); }
    }
    .cr-card-head { display: flex; align-items: flex-start; gap: 10px; cursor: pointer; }
    .cr-info { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
    .cr-title-row { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
    .cr-meta { font-size: 12px; color: var(--mu); }
    .cr-desc { font-size: 12px; color: var(--ink); opacity: 0.8; }
    .cr-meta-grid {
      margin: 10px 0 0 24px; padding-top: 10px; border-top: 1px dashed var(--ln);
      display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 8px;
    }
    .cr-field { display: flex; flex-direction: column; gap: 3px; font-size: 11.5px; color: var(--mu); font-weight: 600; }
    .span-2 { grid-column: span 2; }
    .cr-warn { margin: 6px 0 0 24px; font-size: 12px; color: var(--warn); }
    .cr-details {
      margin: 8px 0 0 24px; font-size: 12.5px;
      summary { cursor: pointer; color: var(--ac); font-weight: 500; }
      ul { margin: 4px 0 0; padding-left: 18px; }
    }
    .cr-full-desc { margin: 6px 0 0; color: var(--mu); white-space: pre-line; }
    .cr-sub { margin-top: 6px; }
    .cr-sub-title { font-weight: 600; font-size: 11.5px; text-transform: uppercase; color: var(--mu); }
    .muted { color: var(--mu); }
    .cr-result {
      padding: 9px 12px; border-radius: var(--r);
      background: color-mix(in srgb, var(--ok) 12%, transparent);
      color: var(--ok); font-size: 13px; font-weight: 500;
    }
    .cr-actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 4px; }
    @media (max-width: 600px) { .span-2 { grid-column: span 1; } }
  `,
})
export class ClassroomImportDialog {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly cursosStore = inject(CursosStore);
  private readonly estudiantesStore = inject(EstudiantesStore);
  private readonly notasStore = inject(NotasStore);
  private readonly tareasStore = inject(TareasStore);
  private readonly syncService = inject(ClassroomSyncService);

  readonly open = input(false);
  readonly closed = output<void>();
  readonly imported = output<ClassroomImportResponse>();

  protected readonly carrerasSugeridas = CARRERAS_SUGERIDAS;
  protected readonly aniosCarrera: readonly AnioCarrera[] = [1, 2, 3, 4, 5];
  protected readonly diasLista: readonly DiaSemana[] = [1, 2, 3, 4, 5, 6];

  protected readonly cargando = signal(false);
  protected readonly importando = signal(false);
  protected readonly errorMsg = signal('');
  protected readonly needsReauth = signal(false);
  protected readonly resultadoMsg = signal('');
  protected readonly cursos = signal<ClassroomCoursePreview[]>([]);
  protected readonly selectedIds = signal<Set<string>>(new Set());
  protected readonly drafts = signal<Record<string, CourseDraftMeta>>({});

  constructor() {
    effect(() => {
      if (this.open()) {
        this.resultadoMsg.set('');
        void this.cargarPreview();
      }
    });
  }

  protected readonly selectedCourses = computed(() =>
    this.cursos().filter((c) => this.selectedIds().has(c.classroomId)),
  );

  protected regimenesPara(mod: ModalidadClase): readonly RegimenClase[] {
    return REGIMENES_POR_MODALIDAD[mod];
  }

  protected regimenLabel(r: RegimenClase): string {
    return REGIMEN_LABEL[r];
  }

  protected diaLabel(d: DiaSemana): string {
    return DIAS_LABEL[d];
  }

  protected formatDueManagua(dueDate: string, dueTime?: string): string {
    return utcDueToManaguaDisplay(dueDate, dueTime);
  }

  protected cursosLocalesDisponibles(c: ClassroomCoursePreview) {
    return this.cursosStore
      .cursos()
      .filter((loc) => !loc.classroomId || loc.classroomId === c.classroomId);
  }

  protected draftFor(c: ClassroomCoursePreview): CourseDraftMeta {
    return (
      this.drafts()[c.classroomId] ?? {
        existingCursoId: c.linkedCursoId || '',
        carrera: '',
        anioCarrera: 1,
        anioAcademico: new Date().getFullYear(),
        modalidad: 'Presencial',
        regimen: 'IC',
        dia: '',
        horario: '',
        aula: c.room || '',
      }
    );
  }

  protected patchDraft(classroomId: string, patch: Partial<CourseDraftMeta>): void {
    const course = this.cursos().find((c) => c.classroomId === classroomId);
    if (!course) return;
    const current = this.draftFor(course);
    this.drafts.update((all) => ({
      ...all,
      [classroomId]: { ...current, ...patch },
    }));
  }

  protected onModalidadChange(classroomId: string, mod: ModalidadClase): void {
    this.patchDraft(classroomId, {
      modalidad: mod,
      regimen: mod === 'Semipresencial' ? 'IT' : 'IC',
    });
  }

  protected setAnioCarrera(classroomId: string, val: unknown): void {
    const n = Number(val);
    if (n >= 1 && n <= 5) {
      this.patchDraft(classroomId, { anioCarrera: n as AnioCarrera });
    }
  }

  protected setDia(classroomId: string, val: unknown): void {
    const n = Number(val);
    if (n >= 1 && n <= 6) {
      this.patchDraft(classroomId, { dia: n as DiaSemana });
    } else {
      this.patchDraft(classroomId, { dia: '' });
    }
  }

  protected async cargarPreview(): Promise<void> {
    this.cargando.set(true);
    this.errorMsg.set('');
    this.needsReauth.set(false);
    try {
      const res = await firstValueFrom(
        this.http.get<{ courses: ClassroomCoursePreview[] }>(
          '/api/integrations/classroom/preview/',
          { withCredentials: true },
        ),
      );
      const list = res.courses ?? [];
      this.cursos.set(list);
      const nextDrafts: Record<string, CourseDraftMeta> = {};
      for (const c of list) {
        nextDrafts[c.classroomId] = {
          existingCursoId: c.linkedCursoId || '',
          carrera: '',
          anioCarrera: 1,
          anioAcademico: new Date().getFullYear(),
          modalidad: 'Presencial',
          regimen: 'IC',
          dia: '',
          horario: '',
          aula: c.room || '',
        };
      }
      this.drafts.set(nextDrafts);
      this.selectedIds.set(
        new Set<string>(list.filter((c) => !c.yaImportado).map((c) => c.classroomId)),
      );
    } catch (err) {
      const httpErr = err as HttpErrorResponse;
      this.errorMsg.set(
        httpErr.error?.detail ||
        'No se pudo obtener la lista de cursos de Google Classroom.',
      );
      this.needsReauth.set(Boolean(httpErr.error?.needsReauth || httpErr.status === 403));
    } finally {
      this.cargando.set(false);
    }
  }

  protected toggle(classroomId: string): void {
    this.selectedIds.update((prev) => {
      const next = new Set(prev);
      if (next.has(classroomId)) next.delete(classroomId);
      else next.add(classroomId);
      return next;
    });
  }

  protected reautorizar(): void {
    this.auth.iniciarLoginGoogle();
  }

  protected async importarSeleccionados(): Promise<void> {
    const selected = this.selectedCourses();
    if (selected.length === 0) return;

    const payload = selected.map((c) => {
      const meta = this.draftFor(c);
      return {
        ...c,
        existingCursoId: meta.existingCursoId || undefined,
        catedra: {
          carrera: meta.carrera.trim() || undefined,
          anioCarrera: meta.anioCarrera,
          anioAcademico: meta.anioAcademico,
          modalidad: meta.modalidad,
          regimen: meta.regimen,
          dia: meta.dia || undefined,
          horario: meta.horario.trim() || undefined,
          aula: meta.aula.trim() || undefined,
        },
      };
    });

    this.importando.set(true);
    this.errorMsg.set('');
    try {
      await this.auth.ensureCsrf();
      const res = await firstValueFrom(
        this.http.post<ClassroomImportResponse>(
          '/api/integrations/classroom/import/',
          { courses: payload },
          { withCredentials: true },
        ),
      );
      await Promise.all([
        this.cursosStore.load(),
        this.estudiantesStore.load(),
        this.notasStore.load(),
        this.tareasStore.load(),
      ]);
      if (res.ultimaSincronizacion) {
        this.syncService.lastSyncAt.set(res.ultimaSincronizacion);
      }
      this.syncService.newCourses.update((list) =>
        list.filter((n) => !selected.some((s) => s.classroomId === n.classroomId)),
      );
      this.resultadoMsg.set(
        `Listo: ${res.cursosCreados} nuevos, ${res.cursosVinculados} vinculados, ${res.estudiantesCreados} estudiantes, ${res.tareasCreadas} tareas (${res.actividadesCreadas} en Notas).`,
      );
      this.imported.emit(res);
      await this.cargarPreview();
    } catch (err) {
      const httpErr = err as HttpErrorResponse;
      this.errorMsg.set(
        httpErr.error?.detail || 'No se pudo completar la importación de Classroom.',
      );
    } finally {
      this.importando.set(false);
    }
  }
}
