import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AjustesStore } from '../../core/services/ajustes.store';
import { AuthService } from '../../core/services/auth.service';
import { ClasesStore } from '../../core/services/clases.store';
import { CursosStore } from '../../core/services/cursos.store';
import { EstudiantesStore } from '../../core/services/estudiantes.store';
import {
  CatedraBackupJson,
  MigracionLocalStorageService,
} from '../../core/services/migracion-localstorage.service';
import { NotasStore } from '../../core/services/notas.store';
import { PlanesStore } from '../../core/services/planes.store';
import { SyllabusStore } from '../../core/services/syllabus.store';
import { TareasStore } from '../../core/services/tareas.store';
import {
  ACCENT_SWATCHES,
  DensityMode,
  PatternMode,
  TemaService,
  ThemeMode,
} from '../../layout/tema.service';
import { UiCard, UiIcon } from '../../shared/ui';

@Component({
  selector: 'app-ajustes',
  imports: [UiCard, UiIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="page-head">
      <div>
        <h1>Ajustes</h1>
        <p class="sub">Apariencia, densidad y respaldo de datos en IndexedDB</p>
      </div>
    </header>

    <div class="settings-grid">
      <ui-card>
        <h2>Apariencia</h2>

        <div class="setting-block">
          <span class="setting-label">Tema</span>
          <div class="btn-group">
            @for (opt of themeOpts; track opt.value) {
              <button
                type="button"
                class="btn sm"
                [class.primary]="tema.theme() === opt.value"
                (click)="ajustes.setTheme(opt.value)"
              >
                {{ opt.label }}
              </button>
            }
          </div>
        </div>

        <div class="setting-block">
          <span class="setting-label">Color de acento</span>
          <div class="swatches">
            @for (sw of swatches; track sw.label) {
              <button
                type="button"
                class="swatch"
                [class.active]="tema.accent() === sw.value"
                [style.background]="sw.value || 'linear-gradient(135deg, #1B5E42, #8FD4B0)'"
                [attr.title]="sw.label"
                [attr.aria-label]="sw.label"
                (click)="ajustes.setAccent(sw.value)"
              ></button>
            }
          </div>
        </div>

        <div class="setting-block">
          <span class="setting-label">Densidad</span>
          <div class="btn-group">
            @for (d of densityOpts; track d.value) {
              <button
                type="button"
                class="btn sm"
                [class.primary]="tema.density() === d.value"
                (click)="ajustes.setDensity(d.value)"
              >
                {{ d.label }}
              </button>
            }
          </div>
        </div>

        <div class="setting-block">
          <span class="setting-label">Patrón de fondo (se adapta a tu paleta)</span>
          <div class="pattern-grid" role="radiogroup" aria-label="Patrón de fondo">
            @for (p of patternOpts; track p.value) {
              <button
                type="button"
                class="pattern-card"
                role="radio"
                [attr.aria-checked]="tema.pattern() === p.value"
                [class.active]="tema.pattern() === p.value"
                (click)="ajustes.setPattern(p.value)"
              >
                <span class="pattern-preview" [attr.data-preview]="p.value"></span>
                <span class="pattern-name">{{ p.label }}</span>
              </button>
            }
          </div>
          <label class="toggle-row pattern-motion-toggle">
            <input
              type="checkbox"
              [checked]="tema.patternMotion()"
              (change)="ajustes.setPatternMotion($any($event.target).checked)"
            />
            <span>Movimiento suave en el patrón de fondo</span>
          </label>
        </div>

        <label class="toggle-row">
          <input
            type="checkbox"
            [checked]="tema.animations()"
            (change)="ajustes.setAnimations($any($event.target).checked)"
          />
          <span>Activar animaciones y transiciones</span>
        </label>
      </ui-card>

      <ui-card>
        <h2>Datos y respaldo</h2>
        <p class="hint">
          Tus clases, sílabus, planes semanales y tareas se guardan localmente en IndexedDB. Puedes
          exportar un respaldo JSON o importar datos del prototipo.
        </p>

        <div class="actions-col">
          <button type="button" class="btn primary" (click)="exportar()">
            <ui-icon name="download" [size]="16" />
            Exportar respaldo JSON
          </button>

          <button
            type="button"
            class="btn"
            [disabled]="subiendo()"
            (click)="subirAlServidor()"
          >
            <ui-icon name="upload" [size]="16" />
            {{ subiendo() ? 'Subiendo al servidor...' : 'Subir respaldo al servidor' }}
          </button>

          <label class="btn file-btn">
            <ui-icon name="upload" [size]="16" />
            Importar respaldo JSON
            <input type="file" accept="application/json" hidden (change)="importar($event)" />
          </label>

          <button type="button" class="btn" (click)="migrarLocal()">
            Reimportar claves catedra.* de localStorage
          </button>

          <button type="button" class="btn danger" (click)="restablecer()">
            <ui-icon name="trash" [size]="16" />
            Restablecer datos de fábrica
          </button>
        </div>

        @if (mensaje()) {
          <p class="status-msg" [class.is-error]="esError()">{{ mensaje() }}</p>
        }
      </ui-card>
    </div>
  `,
  styles: `
    .page-head {
      margin-bottom: 18px;
      h1 {
        margin: 0;
        font-size: 24px;
      }
      .sub {
        margin: 2px 0 0;
        color: var(--mu);
      }
    }

    .settings-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 300px), 1fr));
      gap: 16px;
    }

    h2 {
      margin: 0 0 14px;
      font-size: 16px;
    }

    .setting-block {
      margin-bottom: 16px;
    }

    .setting-label {
      display: block;
      font-size: 12.5px;
      color: var(--mu);
      margin-bottom: 6px;
    }

    .btn-group {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
    }

    .swatches {
      display: flex;
      gap: 10px;
      flex-wrap: wrap;
    }

    .swatch {
      width: 30px;
      height: 30px;
      border-radius: 50%;
      border: 2px solid transparent;
      cursor: pointer;

      &.active {
        outline: 2px solid var(--ink);
        outline-offset: 2px;
      }
    }

    .toggle-row {
      display: flex;
      align-items: center;
      gap: 8px;
      cursor: pointer;
    }

    .pattern-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(112px, 1fr));
      gap: 10px;
    }

    .pattern-card {
      display: flex;
      flex-direction: column;
      gap: 6px;
      padding: 6px;
      border-radius: var(--r);
      border: 1.5px solid var(--ln);
      background: var(--surface-base);
      cursor: pointer;
      text-align: center;
      transition: border-color 150ms var(--ease), box-shadow 150ms var(--ease);

      &:hover {
        border-color: color-mix(in srgb, var(--ac) 60%, var(--ln));
      }

      &.active {
        border-color: var(--ac);
        box-shadow: 0 0 0 2px color-mix(in srgb, var(--ac) 20%, transparent);
      }
    }

    .pattern-motion-toggle {
      margin-top: 10px;
      font-size: 13px;
      color: var(--ink);
    }

    .pattern-preview {
      height: 46px;
      border-radius: 8px;
      background-color: var(--surface-base);
      border: 1px solid color-mix(in srgb, var(--ln) 70%, transparent);

      &[data-preview='dots'] {
        background-image:
          radial-gradient(color-mix(in srgb, var(--ac) 50%, transparent) 1.4px, transparent 1.4px),
          radial-gradient(color-mix(in srgb, var(--ac2) 34%, transparent) 1.1px, transparent 1.1px);
        background-size: 16px 16px, 16px 16px;
        background-position: 0 0, 8px 8px;
        animation: preview-pan 22s linear infinite;
      }

      &[data-preview='grid'] {
        background-image:
          linear-gradient(to right, color-mix(in srgb, var(--ac) 28%, transparent) 1px, transparent 1px),
          linear-gradient(to bottom, color-mix(in srgb, var(--ac) 28%, transparent) 1px, transparent 1px);
        background-size: 14px 14px;
        animation: preview-pan-sm 24s linear infinite;
      }

      &[data-preview='diagonal'] {
        background-image:
          repeating-linear-gradient(-45deg, color-mix(in srgb, var(--ac) 26%, transparent) 0, color-mix(in srgb, var(--ac) 26%, transparent) 1.2px, transparent 1.2px, transparent 9px),
          repeating-linear-gradient(45deg, color-mix(in srgb, var(--ac2) 20%, transparent) 0, color-mix(in srgb, var(--ac2) 20%, transparent) 1px, transparent 1px, transparent 13px);
        background-size: 28px 28px, 28px 28px;
        animation: preview-pan-x 20s linear infinite;
      }

      &[data-preview='hex'] {
        background-image:
          linear-gradient(30deg, color-mix(in srgb, var(--ac) 24%, transparent) 12%, transparent 12.5%, transparent 87%, color-mix(in srgb, var(--ac) 24%, transparent) 87.5%, color-mix(in srgb, var(--ac) 24%, transparent)),
          linear-gradient(150deg, color-mix(in srgb, var(--ac) 24%, transparent) 12%, transparent 12.5%, transparent 87%, color-mix(in srgb, var(--ac) 24%, transparent) 87.5%, color-mix(in srgb, var(--ac) 24%, transparent));
        background-size: 20px 35px;
        animation: preview-pan-sm 28s linear infinite;
      }

      &[data-preview='waves'] {
        background-image:
          repeating-radial-gradient(circle at 0 0, transparent 0, transparent 7px, color-mix(in srgb, var(--ac) 26%, transparent) 7px, color-mix(in srgb, var(--ac) 26%, transparent) 8.5px),
          repeating-radial-gradient(circle at 100% 100%, transparent 0, transparent 9px, color-mix(in srgb, var(--ac2) 20%, transparent) 9px, color-mix(in srgb, var(--ac2) 20%, transparent) 10.5px);
        background-size: 32px 32px, 32px 32px;
        animation: preview-pan 26s ease-in-out infinite alternate;
      }

      &[data-preview='clean'] {
        background-image: none;
      }
    }

    :host-context(:root[data-pattern-motion='off']) .pattern-preview {
      animation: none !important;
    }

    @keyframes preview-pan {
      from { background-position: 0 0, 8px 8px; }
      to { background-position: 16px 16px, 24px 24px; }
    }

    @keyframes preview-pan-sm {
      from { background-position: 0 0; }
      to { background-position: 14px 14px; }
    }

    @keyframes preview-pan-x {
      from { background-position: 0 0, 0 0; }
      to { background-position: 28px 0, -28px 0; }
    }

    .pattern-name {
      font-size: 12px;
      font-weight: 600;
      color: var(--ink);
    }

    .hint {
      color: var(--mu);
      font-size: 13px;
      margin: 0 0 14px;
    }

    .actions-col {
      display: flex;
      flex-direction: column;
      gap: 10px;
      align-items: flex-start;
    }

    .status-msg {
      margin: 12px 0 0;
      font-size: 13px;
      color: var(--ok);
      font-weight: 500;
      &.is-error {
        color: var(--bad);
      }
    }
  `,
})
export class AjustesPage {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  protected readonly tema = inject(TemaService);
  protected readonly ajustes = inject(AjustesStore);
  private readonly migracion = inject(MigracionLocalStorageService);
  private readonly clasesStore = inject(ClasesStore);
  private readonly cursosStore = inject(CursosStore);
  private readonly estudiantesStore = inject(EstudiantesStore);
  private readonly notasStore = inject(NotasStore);
  private readonly tareasStore = inject(TareasStore);
  private readonly syllabusStore = inject(SyllabusStore);
  private readonly planesStore = inject(PlanesStore);

  protected readonly mensaje = signal('');
  protected readonly esError = signal(false);
  protected readonly subiendo = signal(false);
  protected readonly swatches = ACCENT_SWATCHES;

  protected readonly themeOpts: { label: string; value: ThemeMode }[] = [
    { label: 'Automático', value: 'auto' },
    { label: 'Claro', value: 'light' },
    { label: 'Oscuro', value: 'dark' },
  ];

  protected readonly densityOpts: { label: string; value: DensityMode }[] = [
    { label: 'Cómoda', value: 'comfortable' },
    { label: 'Compacta', value: 'compact' },
  ];

  protected readonly patternOpts: { label: string; value: PatternMode }[] = [
    { label: 'Puntos', value: 'dots' },
    { label: 'Cuadrícula', value: 'grid' },
    { label: 'Diagonal', value: 'diagonal' },
    { label: 'Isométrico', value: 'hex' },
    { label: 'Ondas', value: 'waves' },
    { label: 'Aurora', value: 'clean' },
  ];

  protected async subirAlServidor(): Promise<void> {
    this.esError.set(false);
    this.subiendo.set(true);
    try {
      await this.auth.ensureCsrf();
      const perfil = this.auth.user() ?? (await this.auth.loadSession());
      if (!perfil) {
        this.esError.set(true);
        this.mensaje.set('Inicia sesión con Google primero para subir tus datos al servidor.');
        return;
      }
      const backup = await this.migracion.exportarJson();
      const res = await firstValueFrom(
        this.http.post<{ imported: Record<string, number> }>('/api/backup/import/', backup, {
          withCredentials: true,
        }),
      );
      const total = Object.values(res.imported ?? {}).reduce((a, b) => a + b, 0);
      const detalle = Object.entries(res.imported ?? {})
        .filter(([, n]) => n > 0)
        .map(([k, n]) => `${k}: ${n}`)
        .join(', ');
      this.mensaje.set(
        `Respaldo subido sin duplicados (${total} registros${detalle ? ' — ' + detalle : ''}).`,
      );
    } catch (err) {
      this.esError.set(true);
      this.mensaje.set(
        err instanceof Error ? err.message : 'No se pudo subir el respaldo al servidor.',
      );
    } finally {
      this.subiendo.set(false);
    }
  }

  protected async exportar(): Promise<void> {
    this.esError.set(false);
    const data = await this.migracion.exportarJson();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'catedra-datos.json';
    a.click();
    URL.revokeObjectURL(url);
    this.mensaje.set('Respaldo catedra-datos.json descargado.');
  }

  protected async importar(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    try {
      this.esError.set(false);
      const text = await file.text();
      const json = JSON.parse(text) as CatedraBackupJson;
      await this.migracion.importarJson(json);
      await this.recargarTodo();
      this.mensaje.set('Respaldo importado correctamente.');
    } catch (err) {
      this.esError.set(true);
      this.mensaje.set(err instanceof Error ? err.message : 'Error al importar JSON.');
    } finally {
      input.value = '';
    }
  }

  protected async migrarLocal(): Promise<void> {
    this.esError.set(false);
    const res = await this.migracion.migrarDesdeLocalStorage();
    await this.recargarTodo();
    this.mensaje.set(
      `Migración completada: ${res.clasesImportadas} clases, ${res.tareasImportadas} tareas, ${res.planesImportados} planes.`,
    );
  }

  protected async restablecer(): Promise<void> {
    this.esError.set(false);
    await this.migracion.restablecerDatos();
    await this.recargarTodo();
    this.mensaje.set('Datos restablecidos a la configuración inicial.');
  }

  private async recargarTodo(): Promise<void> {
    await Promise.all([
      this.ajustes.load(),
      this.clasesStore.load(),
      this.cursosStore.load(),
      this.estudiantesStore.load(),
      this.notasStore.load(),
      this.tareasStore.load(),
      this.syllabusStore.load(),
      this.planesStore.load(),
    ]);
  }
}
