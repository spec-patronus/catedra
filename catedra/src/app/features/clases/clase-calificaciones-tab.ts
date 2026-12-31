import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';
import {
  ConfirmTone,
  UiCard,
  UiChip,
  UiConfirmDialog,
  UiIcon,
  UiStateBanner,
} from '../../shared/ui';

export interface ClassroomTaskRef {
  id: string;
  title: string;
  maxPoints: number | null;
  state: string;
  alternateLink: string;
  associatedWithDeveloper: boolean;
}

interface SubmissionAttachment {
  kind: 'drive' | 'youtube' | 'link' | 'form';
  title: string;
  url: string;
}

interface ClassroomSubmission {
  id: string;
  userId: string;
  studentName: string;
  studentEmail: string;
  state: string;
  draftGrade: number | null;
  assignedGrade: number | null;
  late: boolean;
  updateTime: string;
  alternateLink: string;
  attachments: SubmissionAttachment[];
  associatedWithDeveloper: boolean;
}

@Component({
  selector: 'app-clase-calificaciones-tab',
  imports: [FormsModule, UiCard, UiChip, UiConfirmDialog, UiIcon, UiStateBanner],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="sec">
      <div class="sec-head">
        <div>
          <h2>Calificaciones y entregas</h2>
          <p class="sec-sub">
            Revisa entregas de Google Classroom, asigna notas y devuelve trabajos calificados.
          </p>
        </div>
        @if (linked() && selectedTaskId()) {
          <button
            type="button"
            class="btn sm"
            [disabled]="cargando()"
            (click)="cargarEntregas()"
          >
            <ui-icon name="rotate-ccw" [size]="14" />
            <span>{{ cargando() ? 'Cargando…' : 'Recargar' }}</span>
          </button>
        }
      </div>

      @if (!linked()) {
        <ui-state-banner
          kind="empty"
          title="Curso no vinculado a Classroom"
          message="Vincula este curso desde Mis clases → Importar de Classroom para revisar entregas y notas."
        />
      } @else if (tasks().length === 0) {
        <ui-state-banner
          kind="empty"
          title="Sin tareas disponibles"
          message="Crea o recarga las tareas en la pestaña Trabajo en clase para ver sus entregas."
        />
      } @else {
        <div class="task-picker">
          <label class="field-lbl">
            <span>Tarea de Classroom</span>
            <select
              class="field-input"
              [ngModel]="selectedTaskId()"
              (ngModelChange)="selectedTaskId.set($event)"
            >
              @for (t of tasks(); track t.id) {
                <option [value]="t.id">
                  {{ t.title }} {{ t.maxPoints !== null ? '(' + t.maxPoints + ' pts)' : '' }}
                  {{ t.associatedWithDeveloper ? '' : '· Solo lectura' }}
                </option>
              }
            </select>
          </label>
          @if (selectedTask()?.alternateLink) {
            <a
              class="btn sm"
              [href]="selectedTask()!.alternateLink"
              target="_blank"
              rel="noopener noreferrer"
            >
              Abrir en Classroom
            </a>
          }
        </div>

        @if (selectedTask() && !selectedTask()!.associatedWithDeveloper) {
          <div class="ro-note">
            <ui-icon name="info" tone="muted" [size]="15" />
            <span>
              Esta tarea fue creada fuera de Cátedra. Google Classroom API permite ver entregas, pero solo permite calificar o devolver tareas creadas por la propia app. Usa <strong>Abrir en Classroom</strong> para calificarla.
            </span>
          </div>
        }

        @if (cargando()) {
          <ui-state-banner
            kind="loading"
            title="Cargando entregas..."
            message="Consultando entregas y calificaciones en Google Classroom."
          />
        } @else if (errorMsg()) {
          <ui-state-banner
            kind="error"
            title="No se pudieron cargar las entregas"
            [message]="errorMsg()"
          >
            @if (needsReauth()) {
              <button type="button" class="btn primary sm" (click)="reautorizar()">
                Reautorizar con Google
              </button>
            } @else {
              <button type="button" class="btn sm" (click)="cargarEntregas()">Reintentar</button>
            }
          </ui-state-banner>
        } @else if (submissions().length === 0) {
          <ui-state-banner
            kind="empty"
            title="Sin entregas registradas"
            message="Aún no hay entregas de estudiantes para esta tarea."
          />
        } @else {
          <ui-card [flush]="true">
            <div class="table-wrap">
              <table class="subs-table">
                <thead>
                  <tr>
                    <th>Estudiante</th>
                    <th>Estado</th>
                    <th>Adjuntos</th>
                    <th>Nota ({{ selectedTask()?.maxPoints ?? 'pts' }})</th>
                    <th class="col-actions">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  @for (s of submissions(); track s.id) {
                    <tr>
                      <td>
                        <div class="st-cell">
                          <strong>{{ s.studentName }}</strong>
                          <small class="mu-text">{{ s.studentEmail || 'Sin correo visible' }}</small>
                        </div>
                      </td>
                      <td>
                        <div class="badges-cell">
                          <ui-chip [tone]="stateTone(s.state)">
                            {{ stateLabel(s.state) }}
                          </ui-chip>
                          @if (s.late) {
                            <ui-chip tone="bad">Tardía</ui-chip>
                          }
                        </div>
                      </td>
                      <td>
                        @if (s.attachments.length === 0) {
                          <span class="mu-text">—</span>
                        } @else {
                          <div class="att-mini">
                            @for (att of s.attachments; track att.url) {
                              <a [href]="att.url" target="_blank" rel="noopener noreferrer">
                                {{ att.title }}
                              </a>
                            }
                          </div>
                        }
                      </td>
                      <td>
                        <input
                          type="number"
                          class="field-input grade-input"
                          min="0"
                          [attr.max]="selectedTask()?.maxPoints ?? null"
                          step="any"
                          [disabled]="!canEdit(s)"
                          [ngModel]="gradeDraft(s)"
                          (ngModelChange)="setGradeDraft(s.id, $event)"
                          placeholder="—"
                        />
                        @if (s.assignedGrade !== null && s.assignedGrade !== undefined) {
                          <small class="mu-text block">Asignada: {{ s.assignedGrade }}</small>
                        }
                      </td>
                      <td class="col-actions">
                        @if (canEdit(s)) {
                          <button
                            type="button"
                            class="btn sm"
                            [disabled]="operando()"
                            (click)="guardarNota(s)"
                          >
                            Guardar
                          </button>
                          <button
                            type="button"
                            class="btn sm primary"
                            [disabled]="operando()"
                            (click)="devolverEntrega(s)"
                          >
                            Devolver
                          </button>
                        }
                        @if (s.alternateLink) {
                          <a
                            class="btn ghost sm"
                            [href]="s.alternateLink"
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            Ver
                          </a>
                        }
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          </ui-card>
        }
      }

      @if (aviso()) {
        <div class="ok-banner" role="status">{{ aviso() }}</div>
      }
    </section>

    <ui-confirm-dialog
      [open]="confirmOpen()"
      [title]="confirmTitle()"
      [message]="confirmMessage()"
      [confirmLabel]="confirmOkLabel()"
      [tone]="confirmTone()"
      (confirmed)="resolverConfirm(true)"
      (cancelled)="resolverConfirm(false)"
    />
  `,
  styles: `
    .sec { display: flex; flex-direction: column; gap: 14px; }
    .sec-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; flex-wrap: wrap; h2 { margin: 0; font-size: 17px; } }
    .sec-sub { margin: 2px 0 0; font-size: 12.5px; color: var(--mu); }
    .task-picker { display: flex; align-items: flex-end; gap: 10px; flex-wrap: wrap; .field-lbl { flex: 1; min-width: 240px; } }
    .field-lbl { display: flex; flex-direction: column; gap: 5px; font-size: 12px; font-weight: 600; color: var(--mu); }
    .ro-note {
      display: flex; gap: 8px; align-items: flex-start; padding: 10px 12px; border-radius: var(--r);
      background: color-mix(in srgb, var(--ln) 40%, transparent); font-size: 12.5px; color: var(--mu);
    }
    .table-wrap { overflow-x: auto; }
    .subs-table {
      width: 100%; border-collapse: collapse; font-size: 13.5px;
      th, td { padding: 11px 14px; text-align: left; border-bottom: 1px solid var(--ln); vertical-align: middle; }
      th { font-size: 11.5px; text-transform: uppercase; letter-spacing: 0.04em; color: var(--mu); background: color-mix(in srgb, var(--surface-base) 55%, var(--pn)); }
      tbody tr:last-child td { border-bottom: 0; }
    }
    .st-cell { display: flex; flex-direction: column; gap: 1px; }
    .badges-cell { display: flex; gap: 4px; flex-wrap: wrap; }
    .att-mini { display: flex; flex-direction: column; gap: 3px; font-size: 12.5px; a { color: var(--ac); text-decoration: none; &:hover { text-decoration: underline; } } }
    .grade-input { width: 88px; text-align: center; font-family: var(--mono); }
    .col-actions { text-align: right; white-space: nowrap; }
    .mu-text { color: var(--mu); font-size: 12px; }
    .block { display: block; margin-top: 2px; }
    .ok-banner {
      padding: 9px 12px; border-radius: var(--r);
      background: color-mix(in srgb, var(--ok) 12%, transparent); color: var(--ok); font-size: 13px; font-weight: 500;
    }
  `,
})
export class ClaseCalificacionesTab {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);

  readonly cursoId = input.required<string>();
  readonly linked = input(false);
  readonly tasks = input<ClassroomTaskRef[]>([]);

  protected readonly selectedTaskId = signal('');
  protected readonly cargando = signal(false);
  protected readonly operando = signal(false);
  protected readonly errorMsg = signal('');
  protected readonly needsReauth = signal(false);
  protected readonly aviso = signal('');
  protected readonly submissions = signal<ClassroomSubmission[]>([]);
  protected readonly gradeEdits = signal<Record<string, string>>({});

  protected readonly confirmOpen = signal(false);
  protected readonly confirmTitle = signal('Confirmar acción');
  protected readonly confirmMessage = signal('');
  protected readonly confirmOkLabel = signal('Confirmar');
  protected readonly confirmTone = signal<ConfirmTone>('accent');
  private confirmResolver: ((ok: boolean) => void) | null = null;

  protected readonly selectedTask = computed(
    () => this.tasks().find((t) => t.id === this.selectedTaskId()) ?? null,
  );

  constructor() {
    effect(() => {
      const list = this.tasks();
      if (list.length > 0 && !list.some((t) => t.id === this.selectedTaskId())) {
        this.selectedTaskId.set(list[0].id);
      }
    });

    effect(() => {
      const cid = this.cursoId();
      const tid = this.selectedTaskId();
      if (cid && tid && this.linked()) {
        void this.cargarEntregas();
      }
    });
  }

  protected canEdit(s: ClassroomSubmission): boolean {
    return Boolean(this.selectedTask()?.associatedWithDeveloper || s.associatedWithDeveloper);
  }

  protected stateLabel(state: string): string {
    switch (state) {
      case 'TURNED_IN': return 'Entregada';
      case 'RETURNED': return 'Devuelta';
      case 'RECLAIMED_BY_STUDENT': return 'Retirada';
      case 'CREATED': return 'Asignada';
      default: return state || 'Pendiente';
    }
  }

  protected stateTone(state: string): 'ok' | 'accent' | 'warn' | 'neutral' {
    switch (state) {
      case 'TURNED_IN': return 'ok';
      case 'RETURNED': return 'accent';
      case 'RECLAIMED_BY_STUDENT': return 'warn';
      default: return 'neutral';
    }
  }

  protected gradeDraft(s: ClassroomSubmission): string {
    const map = this.gradeEdits();
    if (s.id in map) return map[s.id];
    const val = s.draftGrade ?? s.assignedGrade;
    return val === null || val === undefined ? '' : String(val);
  }

  protected setGradeDraft(subId: string, val: unknown): void {
    this.gradeEdits.update((m) => ({ ...m, [subId]: String(val ?? '') }));
  }

  protected reautorizar(): void {
    this.auth.iniciarLoginGoogle();
  }

  private askConfirm(opts: {
    title: string;
    message: string;
    confirmLabel: string;
    tone: ConfirmTone;
  }): Promise<boolean> {
    this.confirmTitle.set(opts.title);
    this.confirmMessage.set(opts.message);
    this.confirmOkLabel.set(opts.confirmLabel);
    this.confirmTone.set(opts.tone);
    this.confirmOpen.set(true);
    return new Promise((resolve) => {
      this.confirmResolver = resolve;
    });
  }

  protected resolverConfirm(ok: boolean): void {
    this.confirmOpen.set(false);
    const fn = this.confirmResolver;
    this.confirmResolver = null;
    if (fn) fn(ok);
  }

  protected async cargarEntregas(): Promise<void> {
    const cid = this.cursoId();
    const tid = this.selectedTaskId();
    if (!cid || !tid) return;
    this.cargando.set(true);
    this.errorMsg.set('');
    this.aviso.set('');
    this.needsReauth.set(false);
    try {
      const res = await firstValueFrom(
        this.http.get<{ submissions: ClassroomSubmission[] }>(
          `/api/integrations/classroom/courses/${encodeURIComponent(cid)}/submissions/${encodeURIComponent(tid)}/`,
          { withCredentials: true },
        ),
      );
      this.submissions.set(res.submissions ?? []);
      this.gradeEdits.set({});
    } catch (err) {
      const httpErr = err as HttpErrorResponse;
      this.errorMsg.set(httpErr.error?.detail || 'No se pudieron obtener las entregas.');
      this.needsReauth.set(Boolean(httpErr.error?.needsReauth || httpErr.status === 403));
    } finally {
      this.cargando.set(false);
    }
  }

  protected async guardarNota(s: ClassroomSubmission): Promise<void> {
    const raw = this.gradeDraft(s).trim();
    const num = Number(raw);
    if (!raw || Number.isNaN(num) || num < 0) {
      this.errorMsg.set('Ingresa una nota numérica válida.');
      return;
    }
    const ok = await this.askConfirm({
      title: 'Guardar nota en Classroom',
      message: `¿Confirmas guardar la nota ${num} para "${s.studentName}" en Google Classroom?`,
      confirmLabel: 'Guardar nota',
      tone: 'accent',
    });
    if (!ok) return;

    this.operando.set(true);
    this.errorMsg.set('');
    try {
      await this.auth.ensureCsrf();
      await firstValueFrom(
        this.http.patch(
          `/api/integrations/classroom/courses/${encodeURIComponent(this.cursoId())}/submissions/${encodeURIComponent(this.selectedTaskId())}/${encodeURIComponent(s.id)}/`,
          { draftGrade: num, assignedGrade: num, confirmed: true },
          { withCredentials: true },
        ),
      );
      this.aviso.set(`Nota ${num} guardada para ${s.studentName}.`);
      await this.cargarEntregas();
    } catch (err) {
      const httpErr = err as HttpErrorResponse;
      this.errorMsg.set(httpErr.error?.detail || 'No se pudo guardar la nota.');
    } finally {
      this.operando.set(false);
    }
  }

  protected async devolverEntrega(s: ClassroomSubmission): Promise<void> {
    const ok = await this.askConfirm({
      title: 'Devolver entrega al estudiante',
      message: `¿Confirmas devolver la entrega de "${s.studentName}" en Google Classroom? El estudiante podrá ver su calificación.`,
      confirmLabel: 'Devolver entrega',
      tone: 'warn',
    });
    if (!ok) return;

    this.operando.set(true);
    this.errorMsg.set('');
    try {
      await this.auth.ensureCsrf();
      await firstValueFrom(
        this.http.post(
          `/api/integrations/classroom/courses/${encodeURIComponent(this.cursoId())}/submissions/${encodeURIComponent(this.selectedTaskId())}/${encodeURIComponent(s.id)}/return/`,
          { confirmed: true },
          { withCredentials: true },
        ),
      );
      this.aviso.set(`Entrega devuelta a ${s.studentName}.`);
      await this.cargarEntregas();
    } catch (err) {
      const httpErr = err as HttpErrorResponse;
      this.errorMsg.set(httpErr.error?.detail || 'No se pudo devolver la entrega.');
    } finally {
      this.operando.set(false);
    }
  }
}
