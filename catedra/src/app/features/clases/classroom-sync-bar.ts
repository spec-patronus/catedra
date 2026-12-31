import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  output,
  signal,
} from '@angular/core';
import { AuthService } from '../../core/services/auth.service';
import {
  ClassroomDiffItem,
  ClassroomSyncService,
} from '../../core/services/classroom-sync.service';
import { CursosStore } from '../../core/services/cursos.store';
import { UiChip, UiDialog, UiIcon } from '../../shared/ui';

@Component({
  selector: 'app-classroom-sync-bar',
  imports: [UiChip, UiDialog, UiIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (hasLinkedCourses() || sync.errorMsg() || sync.newCourses().length > 0) {
      <section class="sync-bar" aria-label="Estado de sincronización con Google Classroom">
        <div class="sync-left">
          <ui-icon
            [name]="sync.syncing() ? 'loader' : 'rotate-ccw'"
            [tone]="sync.errorMsg() ? 'bad' : 'accent'"
            [size]="14"
          />
          <span class="sync-text">
            @if (sync.syncing()) {
              Actualizando cursos vinculados desde Google Classroom…
            } @else if (formattedLastSync()) {
              Última actualización: <strong>{{ formattedLastSync() }}</strong>
              @if (sync.lastSummary()) {
                <span class="sync-sep">·</span>
                <span class="muted">{{ sync.lastSummary() }}</span>
              }
            } @else {
              Cursos vinculados con Classroom listos para sincronizar.
            }
          </span>
        </div>

        <div class="sync-actions">
          @if (sync.newCourses().length > 0) {
            <button
              type="button"
              class="btn sm"
              (click)="openImport.emit()"
            >
              <ui-chip tone="accent">{{ sync.newCourses().length }}</ui-chip>
              <span>{{ sync.newCourses().length === 1 ? 'curso nuevo' : 'cursos nuevos' }}</span>
            </button>
          }

          @if (sync.differences().length > 0) {
            <button
              type="button"
              class="btn sm"
              (click)="diffOpen.set(true)"
            >
              <ui-chip tone="warn">{{ sync.differences().length }}</ui-chip>
              <span>Revisar diferencias</span>
            </button>
          }

          <button
            type="button"
            class="btn sm"
            [disabled]="sync.syncing()"
            (click)="actualizarAhora()"
          >
            {{ sync.syncing() ? 'Actualizando…' : 'Actualizar ahora' }}
          </button>
        </div>
      </section>

      @if (sync.errorMsg()) {
        <div class="sync-alert is-error" role="alert">
          <ui-icon name="alert" tone="bad" [size]="15" />
          <span class="alert-text">{{ sync.errorMsg() }}</span>
          @if (sync.needsReauth()) {
            <button type="button" class="btn sm primary" (click)="reautorizar()">
              Reautorizar con Google
            </button>
          }
        </div>
      }
    }

    <ui-dialog
      [open]="diffOpen()"
      title="Diferencias detectadas en Classroom"
      maxWidth="660px"
      (closed)="diffOpen.set(false)"
    >
      <div class="diff-body">
        <p class="diff-help">
          Estos campos cambiaron en Google Classroom, pero también fueron editados localmente en Cátedra.
          Elige cuáles deseas sobrescribir con el valor de Google.
        </p>

        <div class="diff-list">
          @for (d of sync.differences(); track d.cursoId + '|' + d.field) {
            <label class="diff-row">
              <input
                type="checkbox"
                [checked]="selectedKeys().has(diffKey(d))"
                (change)="toggleDiff(d)"
              />
              <div class="diff-content">
                <div class="diff-head">
                  <strong>{{ d.cursoNombre }}</strong>
                  <ui-chip tone="neutral">{{ d.label }}</ui-chip>
                </div>
                <div class="diff-vals">
                  <span class="val-local"><small>Local:</small> {{ d.localValue || '(vacío)' }}</span>
                  <span class="val-arrow">→</span>
                  <span class="val-remote"><small>Google:</small> {{ d.remoteValue || '(vacío)' }}</span>
                </div>
              </div>
            </label>
          }
        </div>

        <div class="diff-actions">
          <button type="button" class="btn ghost" (click)="mantenerLocales()">
            Conservar valores locales
          </button>
          <button
            type="button"
            class="btn primary"
            [disabled]="aplicando() || selectedKeys().size === 0"
            (click)="aplicarSeleccionadas()"
          >
            {{ aplicando() ? 'Aplicando…' : 'Aplicar seleccionados (' + selectedKeys().size + ')' }}
          </button>
        </div>
      </div>
    </ui-dialog>
  `,
  styles: `
    .sync-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
      padding: 9px 14px;
      margin-bottom: 12px;
      border-radius: var(--r);
      border: 1px solid var(--ln);
      background: var(--pn);
      font-size: 12.5px;
    }

    .sync-left,
    .sync-actions {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }

    .sync-sep {
      margin: 0 4px;
      opacity: 0.5;
    }

    .muted {
      color: var(--mu);
    }

    .sync-alert {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 9px 14px;
      margin-bottom: 12px;
      border-radius: var(--r);
      font-size: 12.5px;
      flex-wrap: wrap;

      &.is-error {
        background: color-mix(in srgb, var(--bad) 10%, var(--pn));
        border: 1px solid color-mix(in srgb, var(--bad) 35%, var(--ln));
        color: var(--ink);
      }

      .alert-text {
        flex: 1;
        min-width: 200px;
      }
    }

    .diff-body {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }

    .diff-help {
      margin: 0;
      font-size: 13px;
      color: var(--mu);
    }

    .diff-list {
      display: flex;
      flex-direction: column;
      gap: 8px;
      max-height: 320px;
      overflow-y: auto;
    }

    .diff-row {
      display: flex;
      align-items: flex-start;
      gap: 10px;
      padding: 10px;
      border: 1px solid var(--ln);
      border-radius: var(--r);
      cursor: pointer;
    }

    .diff-content {
      flex: 1;
      min-width: 0;
      display: flex;
      flex-direction: column;
      gap: 4px;
    }

    .diff-head {
      display: flex;
      align-items: center;
      gap: 6px;
      flex-wrap: wrap;
    }

    .diff-vals {
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 12.5px;
      flex-wrap: wrap;

      small {
        color: var(--mu);
        font-weight: 600;
      }
    }

    .val-remote {
      color: var(--ac);
      font-weight: 500;
    }

    .diff-actions {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
    }
  `,
})
export class ClassroomSyncBar {
  protected readonly sync = inject(ClassroomSyncService);
  private readonly auth = inject(AuthService);
  private readonly cursosStore = inject(CursosStore);

  readonly openImport = output<void>();

  protected readonly diffOpen = signal(false);
  protected readonly aplicando = signal(false);
  protected readonly selectedKeys = signal<Set<string>>(new Set());

  protected readonly hasLinkedCourses = computed(() =>
    this.cursosStore.cursos().some((c) => !!c.classroomId),
  );

  protected readonly formattedLastSync = computed(() => {
    const raw = this.sync.lastSyncAt();
    if (!raw) return '';
    const d = new Date(raw);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleString('es-NI', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  });

  constructor() {
    this.sync.hydrateLastSyncFromCourses();
  }

  protected diffKey(d: ClassroomDiffItem): string {
    return `${d.cursoId}|${d.field}`;
  }

  protected toggleDiff(d: ClassroomDiffItem): void {
    const key = this.diffKey(d);
    this.selectedKeys.update((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  protected async actualizarAhora(): Promise<void> {
    await this.sync.syncNow();
    if (this.sync.differences().length > 0) {
      this.selectedKeys.set(new Set());
    }
  }

  protected reautorizar(): void {
    this.auth.iniciarLoginGoogle();
  }

  protected mantenerLocales(): void {
    this.sync.dismissDifferences(this.sync.differences());
    this.selectedKeys.set(new Set());
    this.diffOpen.set(false);
  }

  protected async aplicarSeleccionadas(): Promise<void> {
    const keys = this.selectedKeys();
    const chosen = this.sync.differences().filter((d) => keys.has(this.diffKey(d)));
    if (chosen.length === 0) return;
    this.aplicando.set(true);
    try {
      await this.sync.applyDifferences(chosen);
      this.selectedKeys.set(new Set());
      if (this.sync.differences().length === 0) this.diffOpen.set(false);
    } finally {
      this.aplicando.set(false);
    }
  }
}
