import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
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

interface AnnouncementAttachment {
  kind: 'drive' | 'youtube' | 'link' | 'form';
  title: string;
  url: string;
}

interface ClassroomAnnouncement {
  id: string;
  text: string;
  state: 'DRAFT' | 'PUBLISHED' | string;
  alternateLink: string;
  creationTime: string;
  updateTime: string;
  materials: AnnouncementAttachment[];
  associatedWithDeveloper: boolean;
}

@Component({
  selector: 'app-clase-novedades-tab',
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
          <h2>Novedades</h2>
          <p class="sec-sub">
            Anuncios del curso en Google Classroom (por defecto se guardan como borrador).
          </p>
        </div>
        @if (linked()) {
          <div class="row-actions">
            <button type="button" class="btn sm primary" (click)="abrirCrear()">
              <ui-icon name="plus" [size]="14" />
              <span>Nuevo anuncio</span>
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
          message="Vincula este curso desde Mis clases → Importar de Classroom para gestionar sus anuncios."
        />
      } @else if (cargando()) {
        <ui-state-banner
          kind="loading"
          title="Cargando novedades..."
          message="Consultando anuncios en Google Classroom."
        />
      } @else if (errorMsg()) {
        <ui-state-banner
          kind="error"
          title="No se pudieron cargar las novedades"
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
      } @else if (announcements().length === 0) {
        <ui-state-banner
          kind="empty"
          title="Sin anuncios publicados"
          message="Publica un aviso o guarda un borrador para compartirlo con el grupo."
        />
      } @else {
        <div class="cards-col">
          @for (ann of announcements(); track ann.id) {
            <ui-card>
              <div class="ann-head">
                <div class="ann-badges">
                  <ui-chip [tone]="ann.state === 'DRAFT' ? 'warn' : 'ok'">
                    {{ ann.state === 'DRAFT' ? 'Borrador' : 'Publicado' }}
                  </ui-chip>
                  @if (!ann.associatedWithDeveloper) {
                    <ui-chip tone="neutral">Solo lectura</ui-chip>
                  }
                </div>
                <small class="mu-text">{{ formatTimestamp(ann.updateTime || ann.creationTime) }}</small>
              </div>

              <p class="ann-text">{{ ann.text }}</p>

              @if (ann.materials.length > 0) {
                <div class="att-list">
                  @for (att of ann.materials; track att.url + att.title) {
                    <a
                      class="att-card"
                      [href]="att.url"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <ui-chip tone="accent">{{ att.kind }}</ui-chip>
                      <span class="att-title">{{ att.title }}</span>
                      <ui-icon name="chevron-right" tone="muted" [size]="14" />
                    </a>
                  }
                </div>
              }

              @if (!ann.associatedWithDeveloper) {
                <p class="ro-hint">
                  Creado fuera de Cátedra: Google Classroom API solo permite editar o borrar anuncios creados por la misma app.
                </p>
              }

              <div class="ann-actions">
                @if (ann.associatedWithDeveloper) {
                  <button
                    type="button"
                    class="btn ghost sm danger"
                    [disabled]="operando()"
                    (click)="eliminarAnuncio(ann)"
                  >
                    Eliminar
                  </button>
                  <button
                    type="button"
                    class="btn sm"
                    [disabled]="operando()"
                    (click)="abrirEditar(ann)"
                  >
                    Editar
                  </button>
                  @if (ann.state === 'DRAFT') {
                    <button
                      type="button"
                      class="btn sm primary"
                      [disabled]="operando()"
                      (click)="publicarAnuncio(ann)"
                    >
                      Publicar
                    </button>
                  }
                }
                @if (ann.alternateLink) {
                  <a
                    class="btn sm"
                    [href]="ann.alternateLink"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Abrir en Classroom
                  </a>
                }
              </div>
            </ui-card>
          }
        </div>
      }
    </section>

    <ui-dialog
      [open]="formOpen()"
      [title]="editId() ? 'Editar anuncio' : 'Nuevo anuncio en Classroom'"
      maxWidth="560px"
      (closed)="formOpen.set(false)"
    >
      <form class="form-col" (ngSubmit)="guardarAnuncio()">
        <label class="field-lbl">
          <span>Mensaje del anuncio *</span>
          <textarea
            class="field-input"
            rows="4"
            required
            placeholder="Escribe el aviso para tu grupo..."
            [(ngModel)]="formText"
            name="formText"
          ></textarea>
        </label>
        <label class="field-lbl">
          <span>Estado</span>
          <select class="field-input" [(ngModel)]="formState" name="formState">
            <option value="DRAFT">Borrador (recomendado)</option>
            <option value="PUBLISHED">Publicar ahora</option>
          </select>
        </label>

        @if (formError()) {
          <p class="err-text">{{ formError() }}</p>
        }

        <div class="dialog-actions">
          <button type="button" class="btn ghost" (click)="formOpen.set(false)">Cancelar</button>
          <button type="submit" class="btn primary" [disabled]="operando() || !formText.trim()">
            {{ operando() ? 'Guardando…' : (editId() ? 'Guardar cambios' : 'Crear anuncio') }}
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
    .cards-col { display: flex; flex-direction: column; gap: 12px; }
    .ann-head { display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap; margin-bottom: 8px; }
    .ann-badges { display: flex; gap: 6px; flex-wrap: wrap; }
    .ann-text { margin: 0 0 10px; font-size: 14px; line-height: 1.5; white-space: pre-line; color: var(--ink); }
    .att-list { display: flex; flex-direction: column; gap: 6px; margin-bottom: 10px; }
    .att-card {
      display: flex; align-items: center; gap: 8px; padding: 7px 10px; border: 1px solid var(--ln); border-radius: var(--r);
      text-decoration: none; color: var(--ink); font-size: 13px;
      &:hover { border-color: var(--ac); background: color-mix(in srgb, var(--ac) 4%, transparent); }
      .att-title { flex: 1; }
    }
    .ro-hint { margin: 0 0 10px; font-size: 12px; color: var(--mu); }
    .ann-actions { display: flex; justify-content: flex-end; gap: 8px; flex-wrap: wrap; }
    .mu-text { color: var(--mu); font-size: 12px; }
    .form-col { display: flex; flex-direction: column; gap: 12px; }
    .field-lbl { display: flex; flex-direction: column; gap: 5px; font-size: 12px; font-weight: 600; color: var(--mu); }
    .err-text { margin: 0; font-size: 12.5px; color: var(--bad); }
    .danger:hover { color: var(--bad); }
    .dialog-actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 4px; }
  `,
})
export class ClaseNovedadesTab {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);

  readonly cursoId = input.required<string>();
  readonly linked = input(false);

  protected readonly cargando = signal(false);
  protected readonly operando = signal(false);
  protected readonly errorMsg = signal('');
  protected readonly needsReauth = signal(false);
  protected readonly announcements = signal<ClassroomAnnouncement[]>([]);

  protected readonly formOpen = signal(false);
  protected readonly editId = signal<string | null>(null);
  protected readonly formError = signal('');
  protected formText = '';
  protected formState: 'DRAFT' | 'PUBLISHED' = 'DRAFT';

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

  protected formatTimestamp(iso: string): string {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleString('es-NI', {
      timeZone: 'America/Managua',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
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
        this.http.get<{ announcements: ClassroomAnnouncement[] }>(
          `/api/integrations/classroom/courses/${encodeURIComponent(id)}/announcements/`,
          { withCredentials: true },
        ),
      );
      this.announcements.set(res.announcements ?? []);
    } catch (err) {
      const httpErr = err as HttpErrorResponse;
      this.errorMsg.set(httpErr.error?.detail || 'No se pudieron obtener los anuncios.');
      this.needsReauth.set(Boolean(httpErr.error?.needsReauth || httpErr.status === 403));
    } finally {
      this.cargando.set(false);
    }
  }

  protected abrirCrear(): void {
    this.editId.set(null);
    this.formText = '';
    this.formState = 'DRAFT';
    this.formError.set('');
    this.formOpen.set(true);
  }

  protected abrirEditar(ann: ClassroomAnnouncement): void {
    this.editId.set(ann.id);
    this.formText = ann.text;
    this.formState = ann.state === 'PUBLISHED' ? 'PUBLISHED' : 'DRAFT';
    this.formError.set('');
    this.formOpen.set(true);
  }

  protected async guardarAnuncio(): Promise<void> {
    const text = this.formText.trim();
    if (!text) return;
    if (this.formState === 'PUBLISHED') {
      const ok = await this.askConfirm({
        title: 'Publicar anuncio',
        message: '¿Confirmas que deseas publicar este anuncio en Google Classroom para todo el grupo?',
        confirmLabel: 'Publicar',
        tone: 'accent',
      });
      if (!ok) return;
    }

    this.operando.set(true);
    this.formError.set('');
    try {
      await this.auth.ensureCsrf();
      const body = { text, state: this.formState, confirmed: this.formState === 'PUBLISHED' };
      if (!this.editId()) {
        await firstValueFrom(
          this.http.post(
            `/api/integrations/classroom/courses/${encodeURIComponent(this.cursoId())}/announcements/create/`,
            body,
            { withCredentials: true },
          ),
        );
      } else {
        await firstValueFrom(
          this.http.patch(
            `/api/integrations/classroom/courses/${encodeURIComponent(this.cursoId())}/announcements/${encodeURIComponent(this.editId()!)}/`,
            body,
            { withCredentials: true },
          ),
        );
      }
      this.formOpen.set(false);
      await this.cargar();
    } catch (err) {
      const httpErr = err as HttpErrorResponse;
      this.formError.set(httpErr.error?.detail || 'No se pudo guardar el anuncio.');
    } finally {
      this.operando.set(false);
    }
  }

  protected async publicarAnuncio(ann: ClassroomAnnouncement): Promise<void> {
    const ok = await this.askConfirm({
      title: 'Publicar anuncio',
      message: '¿Confirmas que deseas publicar este borrador en Google Classroom?',
      confirmLabel: 'Publicar',
      tone: 'accent',
    });
    if (!ok) return;

    this.operando.set(true);
    try {
      await this.auth.ensureCsrf();
      await firstValueFrom(
        this.http.patch(
          `/api/integrations/classroom/courses/${encodeURIComponent(this.cursoId())}/announcements/${encodeURIComponent(ann.id)}/`,
          { state: 'PUBLISHED', confirmed: true },
          { withCredentials: true },
        ),
      );
      await this.cargar();
    } catch (err) {
      const httpErr = err as HttpErrorResponse;
      this.errorMsg.set(httpErr.error?.detail || 'No se pudo publicar el anuncio.');
    } finally {
      this.operando.set(false);
    }
  }

  protected async eliminarAnuncio(ann: ClassroomAnnouncement): Promise<void> {
    const ok = await this.askConfirm({
      title: 'Eliminar anuncio',
      message: '¿Confirmas que deseas eliminar este anuncio de Google Classroom? Esta acción no se puede deshacer.',
      confirmLabel: 'Eliminar',
      tone: 'bad',
    });
    if (!ok) return;

    this.operando.set(true);
    try {
      await this.auth.ensureCsrf();
      await firstValueFrom(
        this.http.delete(
          `/api/integrations/classroom/courses/${encodeURIComponent(this.cursoId())}/announcements/${encodeURIComponent(ann.id)}/?confirmed=true`,
          { withCredentials: true },
        ),
      );
      await this.cargar();
    } catch (err) {
      const httpErr = err as HttpErrorResponse;
      this.errorMsg.set(httpErr.error?.detail || 'No se pudo eliminar el anuncio.');
    } finally {
      this.operando.set(false);
    }
  }
}
