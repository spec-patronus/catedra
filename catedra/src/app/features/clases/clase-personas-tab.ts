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
  UiDialog,
  UiIcon,
  UiStateBanner,
} from '../../shared/ui';

interface ClassroomPerson {
  userId: string;
  nombres?: string;
  apellidos?: string;
  nombreCompleto: string;
  correo: string;
  photoUrl?: string;
  estado?: string;
}

interface ClassroomInvitation {
  id: string;
  userId: string;
  role: 'STUDENT' | 'TEACHER';
  estado: string;
}

interface ClassroomPeopleResponse {
  linked: boolean;
  alternateLink?: string;
  teachers: ClassroomPerson[];
  students: ClassroomPerson[];
  invitations: ClassroomInvitation[];
  advertencias: string[];
}

@Component({
  selector: 'app-clase-personas-tab',
  imports: [
    FormsModule,
    UiCard,
    UiChip,
    UiConfirmDialog,
    UiDialog,
    UiIcon,
    UiStateBanner,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="sec">
      <div class="sec-head">
        <div>
          <h2>Personas</h2>
          <p class="sec-sub">
            Docentes, estudiantes inscritos e invitaciones pendientes en Google Classroom.
          </p>
        </div>
        @if (linked()) {
          <div class="row-actions">
            <button type="button" class="btn sm primary" (click)="abrirInvitar()">
              <ui-icon name="plus" [size]="14" />
              <span>Invitar persona</span>
            </button>
            <button
              type="button"
              class="btn sm"
              [disabled]="cargando()"
              (click)="cargar()"
            >
              <ui-icon name="rotate-ccw" [size]="14" />
              <span>{{ cargando() ? 'Cargando…' : 'Recargar' }}</span>
            </button>
          </div>
        }
      </div>

      @if (!linked()) {
        <ui-state-banner
          kind="empty"
          title="Curso no vinculado a Classroom"
          message="Vincula este curso desde Mis clases → Importar de Classroom para gestionar personas e invitaciones."
        />
      } @else if (cargando()) {
        <ui-state-banner
          kind="loading"
          title="Cargando personas..."
          message="Consultando docentes, estudiantes e invitaciones en Google Classroom."
        />
      } @else if (errorMsg()) {
        <ui-state-banner
          kind="error"
          title="No se pudo cargar la lista de personas"
          [message]="errorMsg()"
        >
          @if (needsReauth()) {
            <button type="button" class="btn primary sm" (click)="reautorizar()">
              Reautorizar con Google
            </button>
          } @else {
            <button type="button" class="btn sm" (click)="cargar()">Reintentar</button>
          }
        </ui-state-banner>
      } @else {
        @if (advertencias().length > 0) {
          <div class="warn-box" role="status">
            <ui-icon name="alert" tone="warn" [size]="15" />
            <div>
              @for (a of advertencias(); track a) {
                <div>{{ a }}</div>
              }
            </div>
          </div>
        }

        <div class="search-bar">
          <input
            type="search"
            class="field-input"
            placeholder="Filtrar por nombre o correo..."
            [ngModel]="busqueda()"
            (ngModelChange)="busqueda.set($event)"
          />
        </div>

        <ui-card [flush]="true">
          <div class="card-head">
            <h3>Docentes</h3>
            <ui-chip tone="neutral">{{ teachersFiltrados().length }}</ui-chip>
          </div>
          <div class="list">
            @for (t of teachersFiltrados(); track t.userId) {
              <div class="person-row">
                <div class="avatar">{{ initials(t.nombreCompleto || t.correo) }}</div>
                <div class="person-main">
                  <strong>{{ t.nombreCompleto || 'Docente' }}</strong>
                  <small class="mu-text">{{ t.correo || 'Correo no disponible' }}</small>
                </div>
                <ui-chip tone="accent">Docente</ui-chip>
              </div>
            } @empty {
              <p class="empty-row">Sin docentes visibles.</p>
            }
          </div>
        </ui-card>

        <ui-card [flush]="true">
          <div class="card-head">
            <h3>Estudiantes inscritos</h3>
            <ui-chip tone="ok">{{ studentsFiltrados().length }}</ui-chip>
          </div>
          <div class="list">
            @for (s of studentsFiltrados(); track s.userId) {
              <div class="person-row">
                <div class="avatar">{{ initials(s.nombreCompleto || s.correo) }}</div>
                <div class="person-main">
                  <strong>{{ s.nombreCompleto || 'Estudiante' }}</strong>
                  <small class="mu-text">{{ s.correo || 'Sin correo visible' }}</small>
                </div>
                <ui-chip tone="ok">Inscrito</ui-chip>
                <button
                  type="button"
                  class="btn ghost sm danger"
                  [disabled]="operando()"
                  (click)="retirarEstudiante(s)"
                >
                  Retirar
                </button>
              </div>
            } @empty {
              <p class="empty-row">Aún no hay estudiantes inscritos.</p>
            }
          </div>
        </ui-card>

        <ui-card [flush]="true">
          <div class="card-head">
            <h3>Invitaciones pendientes</h3>
            <ui-chip tone="warn">{{ invitationsFiltradas().length }}</ui-chip>
          </div>
          <div class="list">
            @for (inv of invitationsFiltradas(); track inv.id) {
              <div class="person-row">
                <div class="avatar warn">{{ initials(inv.userId) }}</div>
                <div class="person-main">
                  <strong>{{ inv.userId }}</strong>
                  <small class="mu-text">
                    Rol: {{ inv.role === 'TEACHER' ? 'Docente' : 'Estudiante' }}
                  </small>
                </div>
                <ui-chip tone="warn">Pendiente</ui-chip>
                <button
                  type="button"
                  class="btn ghost sm danger"
                  [disabled]="operando()"
                  (click)="cancelarInvitacion(inv)"
                >
                  Cancelar
                </button>
              </div>
            } @empty {
              <p class="empty-row">No hay invitaciones pendientes.</p>
            }
          </div>
        </ui-card>
      }
    </section>

    <ui-dialog
      [open]="inviteOpen()"
      title="Invitar persona al curso"
      maxWidth="480px"
      (closed)="inviteOpen.set(false)"
    >
      <form class="form-col" (ngSubmit)="confirmarInvitacion()">
        <label class="field-lbl">
          <span>Correo electrónico *</span>
          <input
            type="email"
            class="field-input"
            required
            placeholder="nombre@ejemplo.com"
            [(ngModel)]="inviteEmail"
            name="inviteEmail"
          />
        </label>
        <label class="field-lbl">
          <span>Rol en Classroom</span>
          <select class="field-input" [(ngModel)]="inviteRole" name="inviteRole">
            <option value="STUDENT">Estudiante</option>
            <option value="TEACHER">Docente colaborador</option>
          </select>
        </label>

        @if (inviteError()) {
          <p class="err-text">{{ inviteError() }}</p>
        }

        <div class="dialog-actions">
          <button type="button" class="btn ghost" (click)="inviteOpen.set(false)">Cancelar</button>
          <button type="submit" class="btn primary" [disabled]="operando() || !inviteEmail.trim()">
            Enviar invitación
          </button>
        </div>
      </form>
    </ui-dialog>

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
    .row-actions { display: flex; gap: 8px; flex-wrap: wrap; }
    .warn-box {
      display: flex; gap: 10px; align-items: flex-start; padding: 10px 12px; border-radius: var(--r);
      background: color-mix(in srgb, var(--warn) 10%, var(--pn)); border: 1px solid color-mix(in srgb, var(--warn) 35%, var(--ln));
      font-size: 12.5px;
    }
    .search-bar { max-width: 360px; }
    .card-head { display: flex; justify-content: space-between; align-items: center; padding: 12px 16px; border-bottom: 1px solid var(--ln); h3 { margin: 0; font-size: 14.5px; } }
    .list { display: flex; flex-direction: column; }
    .person-row {
      display: flex; align-items: center; gap: 12px; padding: 11px 16px; border-bottom: 1px solid var(--ln);
      &:last-child { border-bottom: 0; }
    }
    .avatar {
      width: 34px; height: 34px; border-radius: 50%; flex: none; display: grid; place-items: center;
      font-size: 12px; font-weight: 700; color: var(--ac); background: color-mix(in srgb, var(--ac) 12%, var(--surface-base));
      &.warn { color: var(--warn); background: color-mix(in srgb, var(--warn) 14%, var(--surface-base)); }
    }
    .person-main { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 1px; strong { font-size: 13.5px; } }
    .mu-text { color: var(--mu); font-size: 12px; }
    .empty-row { margin: 0; padding: 14px 16px; font-size: 13px; color: var(--mu); }
    .danger:hover { color: var(--bad); }
    .form-col { display: flex; flex-direction: column; gap: 12px; }
    .field-lbl { display: flex; flex-direction: column; gap: 5px; font-size: 12px; font-weight: 600; color: var(--mu); }
    .err-text { margin: 0; font-size: 12.5px; color: var(--bad); }
    .dialog-actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 4px; }
  `,
})
export class ClasePersonasTab {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);

  readonly cursoId = input.required<string>();
  readonly linked = input(false);

  protected readonly cargando = signal(false);
  protected readonly operando = signal(false);
  protected readonly errorMsg = signal('');
  protected readonly needsReauth = signal(false);
  protected readonly advertencias = signal<string[]>([]);
  protected readonly busqueda = signal('');

  protected readonly teachers = signal<ClassroomPerson[]>([]);
  protected readonly students = signal<ClassroomPerson[]>([]);
  protected readonly invitations = signal<ClassroomInvitation[]>([]);

  protected readonly inviteOpen = signal(false);
  protected readonly inviteError = signal('');
  protected inviteEmail = '';
  protected inviteRole: 'STUDENT' | 'TEACHER' = 'STUDENT';

  protected readonly confirmOpen = signal(false);
  protected readonly confirmTitle = signal('Confirmar acción');
  protected readonly confirmMessage = signal('');
  protected readonly confirmOkLabel = signal('Confirmar');
  protected readonly confirmTone = signal<ConfirmTone>('accent');
  private confirmResolver: ((ok: boolean) => void) | null = null;

  constructor() {
    effect(() => {
      const id = this.cursoId();
      if (id && this.linked()) {
        void this.cargar();
      }
    });
  }

  protected readonly teachersFiltrados = computed(() => {
    const q = this.busqueda().trim().toLowerCase();
    return this.teachers().filter(
      (p) => !q || `${p.nombreCompleto} ${p.correo}`.toLowerCase().includes(q),
    );
  });

  protected readonly studentsFiltrados = computed(() => {
    const q = this.busqueda().trim().toLowerCase();
    return this.students().filter(
      (p) => !q || `${p.nombreCompleto} ${p.correo}`.toLowerCase().includes(q),
    );
  });

  protected readonly invitationsFiltradas = computed(() => {
    const q = this.busqueda().trim().toLowerCase();
    return this.invitations().filter(
      (i) => !q || `${i.userId} ${i.role}`.toLowerCase().includes(q),
    );
  });

  protected initials(label: string): string {
    const clean = (label || '').trim();
    if (!clean) return '?';
    const parts = clean.split(/[\s.@]+/).filter(Boolean);
    if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    return clean.slice(0, 2).toUpperCase();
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

  protected async cargar(): Promise<void> {
    const id = this.cursoId();
    if (!id || !this.linked()) return;
    this.cargando.set(true);
    this.errorMsg.set('');
    this.needsReauth.set(false);
    try {
      const res = await firstValueFrom(
        this.http.get<ClassroomPeopleResponse>(
          `/api/integrations/classroom/courses/${encodeURIComponent(id)}/people/`,
          { withCredentials: true },
        ),
      );
      this.teachers.set(res.teachers ?? []);
      this.students.set(res.students ?? []);
      this.invitations.set(res.invitations ?? []);
      this.advertencias.set(res.advertencias ?? []);
    } catch (err) {
      const httpErr = err as HttpErrorResponse;
      this.errorMsg.set(
        httpErr.error?.detail || 'No se pudo obtener la lista de personas de Classroom.',
      );
      this.needsReauth.set(Boolean(httpErr.error?.needsReauth || httpErr.status === 403));
    } finally {
      this.cargando.set(false);
    }
  }

  protected abrirInvitar(): void {
    this.inviteEmail = '';
    this.inviteRole = 'STUDENT';
    this.inviteError.set('');
    this.inviteOpen.set(true);
  }

  protected async confirmarInvitacion(): Promise<void> {
    const email = this.inviteEmail.trim().toLowerCase();
    if (!email) return;
    const roleLabel = this.inviteRole === 'TEACHER' ? 'docente' : 'estudiante';
    const ok = await this.askConfirm({
      title: 'Enviar invitación',
      message: `¿Confirmas que deseas invitar a ${email} como ${roleLabel} en Google Classroom?`,
      confirmLabel: 'Enviar invitación',
      tone: 'accent',
    });
    if (!ok) return;

    this.operando.set(true);
    this.inviteError.set('');
    try {
      await this.auth.ensureCsrf();
      await firstValueFrom(
        this.http.post(
          `/api/integrations/classroom/courses/${encodeURIComponent(this.cursoId())}/people/invite/`,
          { email, role: this.inviteRole, confirmed: true },
          { withCredentials: true },
        ),
      );
      this.inviteOpen.set(false);
      await this.cargar();
    } catch (err) {
      const httpErr = err as HttpErrorResponse;
      this.inviteError.set(
        httpErr.error?.detail || 'No se pudo enviar la invitación.',
      );
    } finally {
      this.operando.set(false);
    }
  }

  protected async retirarEstudiante(s: ClassroomPerson): Promise<void> {
    const ok = await this.askConfirm({
      title: 'Retirar estudiante',
      message: `¿Confirmas que deseas retirar a "${s.nombreCompleto || s.correo}" de este curso en Google Classroom?`,
      confirmLabel: 'Retirar',
      tone: 'bad',
    });
    if (!ok) return;

    this.operando.set(true);
    try {
      await this.auth.ensureCsrf();
      await firstValueFrom(
        this.http.delete(
          `/api/integrations/classroom/courses/${encodeURIComponent(this.cursoId())}/people/student/${encodeURIComponent(s.userId)}/?confirmed=true`,
          { withCredentials: true },
        ),
      );
      await this.cargar();
    } catch (err) {
      const httpErr = err as HttpErrorResponse;
      this.errorMsg.set(httpErr.error?.detail || 'No se pudo retirar al estudiante.');
    } finally {
      this.operando.set(false);
    }
  }

  protected async cancelarInvitacion(inv: ClassroomInvitation): Promise<void> {
    const ok = await this.askConfirm({
      title: 'Cancelar invitación',
      message: `¿Confirmas que deseas cancelar la invitación pendiente para "${inv.userId}"?`,
      confirmLabel: 'Cancelar invitación',
      tone: 'bad',
    });
    if (!ok) return;

    this.operando.set(true);
    try {
      await this.auth.ensureCsrf();
      await firstValueFrom(
        this.http.delete(
          `/api/integrations/classroom/courses/${encodeURIComponent(this.cursoId())}/people/invitation/${encodeURIComponent(inv.id)}/?confirmed=true`,
          { withCredentials: true },
        ),
      );
      await this.cargar();
    } catch (err) {
      const httpErr = err as HttpErrorResponse;
      this.errorMsg.set(httpErr.error?.detail || 'No se pudo cancelar la invitación.');
    } finally {
      this.operando.set(false);
    }
  }
}
