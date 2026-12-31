import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { ActividadCierreB, TecnicaRepertorioA } from '../../../core/models';
import { RepertorioService } from '../../../core/services/repertorio.service';
import { SegmentedOption, UiCard, UiChip, UiIcon, UiSegmented } from '../../../shared/ui';

@Component({
  selector: 'app-repertorio',
  imports: [UiCard, UiChip, UiIcon, UiSegmented],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="page-head">
      <div>
        <h1>Repertorio institucional {{ repertorio.meta().version }}</h1>
        <p class="sub">
          {{ repertorio.catalogoA().length }} técnicas principales ({{ repertorio.totalFasesA() }} fases) ·
          {{ repertorio.catalogoB().length }} actividades de cierre ·
          <ui-chip tone="warn">{{ repertorio.meta().estado }}</ui-chip>
        </p>
      </div>
    </header>

    <div class="toolbar">
      <ui-segmented
        [options]="catalogosOpciones()"
        [value]="catalogo()"
        ariaLabel="Seleccionar catálogo del repertorio"
        (changed)="catalogo.set($any($event))"
      />
      <input
        class="field-input search"
        [value]="busqueda()"
        (input)="busqueda.set($any($event.target).value)"
        placeholder="Buscar por código, nombre o proceso cognitivo..."
        aria-label="Buscar en repertorio"
      />
    </div>

    <div class="split">
      <div class="list-col">
        @if (catalogo() === 'A') {
          @for (t of listaA(); track t.codigo) {
            <button
              type="button"
              class="item-btn"
              [class.active]="seleccionA()?.codigo === t.codigo"
              (click)="selACodigo.set(t.codigo)"
            >
              <div class="item-top">
                <ui-chip tone="accent">{{ t.codigo }}</ui-chip>
                @if (t.advertencias.length > 0) {
                  <ui-chip tone="warn">Aviso</ui-chip>
                }
                <small class="mu">{{ t.fases.length }} fases</small>
              </div>
              <strong>{{ t.nombre }}</strong>
              <small class="mu">{{ t.categoria }}</small>
            </button>
          }
        } @else {
          @for (b of listaB(); track b.codigo) {
            <button
              type="button"
              class="item-btn"
              [class.active]="seleccionB()?.codigo === b.codigo"
              (click)="selBCodigo.set(b.codigo)"
            >
              <div class="item-top">
                <ui-chip tone="accent">{{ b.codigo }}</ui-chip>
                <small class="mu">{{ b.tiempo.minutos }} min</small>
              </div>
              <strong>{{ b.nombre }}</strong>
              <small class="mu">{{ b.bloomOrientativo }}</small>
            </button>
          }
        }
      </div>

      <div class="detail-col">
        @if (catalogo() === 'A' && seleccionA(); as t) {
          <ui-card>
            <div class="ficha-head">
              <ui-chip tone="accent">{{ t.codigo }}</ui-chip>
              <h2>{{ t.nombre }}</h2>
              <span class="mu">p. {{ t.pagina }}</span>
            </div>
            <p class="cat">{{ t.categoria }}</p>

            @if (t.advertencias.length > 0) {
              <div class="alert-warn" role="alert">
                <ui-icon name="alert" [size]="18" />
                <div>
                  <strong>Advertencia del repertorio:</strong>
                  @for (adv of t.advertencias; track adv) {
                    <p>{{ adv }}</p>
                  }
                </div>
              </div>
            }

            <div class="ficha-sec">
              <h3>Propósito y descripción</h3>
              <p>{{ t.descripcionProposito }}</p>
            </div>

            <div class="ficha-grid">
              <div class="ficha-box">
                <h4>Procesos cognitivos (orientativo)</h4>
                <p>{{ t.procesosCognitivos }}</p>
              </div>
              <div class="ficha-box">
                <h4>Condiciones de aplicación</h4>
                <p><strong>Grupo:</strong> {{ t.condiciones.organizacionGrupo }}</p>
                <p><strong>Tiempo / Modalidad:</strong> {{ t.condiciones.tiempoModalidad }}</p>
                <p><strong>Recursos:</strong> {{ t.condiciones.recursosEspacio }}</p>
              </div>
            </div>

            <div class="ficha-sec">
              <h3>Fases de aplicación ({{ t.fases.length }})</h3>
              <div class="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th style="width: 22%">Fase</th>
                      <th>Acción del docente</th>
                      <th>Participación del estudiantado</th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (f of t.fases; track f.orden) {
                      <tr>
                        <td class="fase-col">{{ f.orden }}. {{ f.nombre }}</td>
                        <td>{{ f.accionDocente || '— (completar en el plan)' }}</td>
                        <td>{{ f.participacionEstudiantes || '— (completar en el plan)' }}</td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            </div>

            <div class="ficha-grid">
              <div class="ficha-box">
                <h4>Evidencias y evaluación</h4>
                <p><strong>Posible evidencia:</strong> {{ t.evidencias.posible }}</p>
                <p>{{ t.evidencias.orientacionEvaluativa }}</p>
              </div>
              <div class="ficha-box">
                <h4>Adaptaciones</h4>
                <p>{{ t.adaptaciones }}</p>
              </div>
            </div>
          </ui-card>
        } @else if (catalogo() === 'B' && seleccionB(); as b) {
          <ui-card>
            <div class="ficha-head">
              <ui-chip tone="accent">{{ b.codigo }}</ui-chip>
              <h2>{{ b.nombre }}</h2>
              <ui-chip>{{ b.tiempo.minutos }} min</ui-chip>
            </div>
            <p class="cat">{{ b.bloomOrientativo }}</p>

            <div class="ficha-sec">
              <h3>Descripción</h3>
              <p>{{ b.descripcion }}</p>
            </div>
            <div class="ficha-sec">
              <h3>Propósito de cierre</h3>
              <p>{{ b.propositoCierre }}</p>
            </div>
            <div class="ficha-grid">
              <div class="ficha-box">
                <h4>Rol del docente</h4>
                <p>{{ b.rolDocente }}</p>
              </div>
              <div class="ficha-box">
                <h4>Rol del estudiantado</h4>
                <p>{{ b.rolEstudiantes }}</p>
              </div>
            </div>
            <div class="ficha-grid">
              <div class="ficha-box">
                <h4>Tiempo y recursos</h4>
                <p>{{ b.tiempo.detalle }}</p>
              </div>
              <div class="ficha-box">
                <h4>Evidencia y adaptaciones</h4>
                <p>{{ b.evidenciaRetroalimentacion }}</p>
                <p><strong>Adaptaciones:</strong> {{ b.adaptaciones }}</p>
              </div>
            </div>
          </ui-card>
        }
      </div>
    </div>
  `,
  styles: `
    .page-head {
      margin-bottom: 14px;
      h1 {
        margin: 0;
        font-size: 24px;
      }
      .sub {
        margin: 4px 0 0;
        color: var(--mu);
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px;
      }
    }

    .toolbar {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      margin-bottom: 14px;
    }

    .chips {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
    }

    .search {
      width: min(100%, 340px);
    }

    .split {
      display: grid;
      grid-template-columns: minmax(260px, 310px) minmax(0, 1fr);
      gap: 16px;
      align-items: start;
      width: 100%;
      max-width: 100%;
    }

    .detail-col,
    .split > * {
      min-width: 0;
      width: 100%;
    }

    .list-col {
      display: flex;
      flex-direction: column;
      gap: 8px;
      max-height: calc(100dvh - 230px);
      overflow-y: auto;
      padding: 2px 6px 24px 2px;
      min-width: 0;
      overscroll-behavior: contain;
    }

    @media (max-width: 860px) {
      .split {
        grid-template-columns: minmax(0, 1fr);
      }

      .list-col {
        position: static;
        max-height: 260px;
        padding-right: 0;
      }
    }

    .item-btn {
      flex: none;
      text-align: left;
      background: var(--pn);
      border: 1px solid var(--ln);
      border-radius: var(--r);
      padding: 10px 12px;
      box-shadow: var(--neu-shadow-sm);
      cursor: pointer;
      display: flex;
      flex-direction: column;
      gap: 4px;
      min-width: 0;
      transition: border-color 150ms var(--ease), background-color 150ms var(--ease);

      strong {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      @media (hover: hover) {
        &:hover {
          border-color: color-mix(in srgb, var(--ac) 60%, var(--ln));
        }
      }

      &.active {
        border-color: var(--ac);
        background: color-mix(in srgb, var(--ac) 12%, var(--pn));
      }
    }

    .item-top {
      display: flex;
      align-items: center;
      gap: 6px;
    }

    .mu {
      color: var(--mu);
      font-size: 12px;
      margin-left: auto;
    }

    .ficha-head {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;

      h2 {
        margin: 0;
        font-size: 20px;
      }
    }

    .cat {
      color: var(--mu);
      margin: 4px 0 12px;
    }

    .alert-warn {
      display: flex;
      gap: 10px;
      align-items: flex-start;
      padding: 10px 12px;
      border-radius: var(--r);
      background: color-mix(in srgb, var(--warn) 14%, var(--pn));
      border: 1px solid var(--warn);
      color: var(--ink);
      margin-bottom: 14px;

      p {
        margin: 4px 0 0;
        font-size: 13px;
      }
    }

    .ficha-sec {
      margin-bottom: 14px;
      h3 {
        margin: 0 0 6px;
        font-size: 14.5px;
        color: var(--ac);
      }
      p {
        margin: 0;
      }
    }

    .ficha-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 240px), 1fr));
      gap: 12px;
      margin-bottom: 14px;
    }

    .ficha-box {
      padding: 10px 12px;
      border-radius: var(--r);
      background: var(--bg);
      border: 1px solid var(--ln);

      h4 {
        margin: 0 0 6px;
        font-size: 13px;
        color: var(--ac);
      }
      p {
        margin: 0 0 4px;
        font-size: 13px;
      }
    }

    .table-wrap {
      width: 100%;
      max-width: 100%;
      overflow-x: auto;
      -webkit-overflow-scrolling: touch;
      border-radius: var(--r);
      border: 1px solid var(--ln);
    }

    table {
      width: 100%;
      min-width: 600px;
      border-collapse: collapse;
    }

    th,
    td {
      border: 1px solid var(--ln);
      padding: 8px;
      text-align: left;
      vertical-align: top;
      font-size: 13px;
    }

    th {
      background: var(--gr);
      font-size: 12px;
    }

    .fase-col {
      font-weight: 600;
      background: color-mix(in srgb, var(--ac) 6%, var(--pn));
    }
  `,
})
export class RepertorioPage {
  protected readonly repertorio = inject(RepertorioService);

  protected readonly catalogo = signal<'A' | 'B'>('A');
  protected readonly catalogosOpciones = computed<readonly SegmentedOption[]>(() => [
    { id: 'A', label: 'Catálogo A · Técnicas', count: this.repertorio.catalogoA().length },
    { id: 'B', label: 'Catálogo B · Cierre', count: this.repertorio.catalogoB().length },
  ]);
  protected readonly busqueda = signal('');
  protected readonly selACodigo = signal('A01');
  protected readonly selBCodigo = signal('B01');

  protected readonly listaA = computed<TecnicaRepertorioA[]>(() => {
    const q = this.busqueda().trim().toLowerCase();
    return this.repertorio.catalogoA().filter(
      (t) =>
        !q ||
        t.codigo.toLowerCase().includes(q) ||
        t.nombre.toLowerCase().includes(q) ||
        t.procesosCognitivos.toLowerCase().includes(q),
    );
  });

  protected readonly listaB = computed<ActividadCierreB[]>(() => {
    const q = this.busqueda().trim().toLowerCase();
    return this.repertorio.catalogoB().filter(
      (b) =>
        !q ||
        b.codigo.toLowerCase().includes(q) ||
        b.nombre.toLowerCase().includes(q) ||
        b.descripcion.toLowerCase().includes(q),
    );
  });

  protected readonly seleccionA = computed(
    () =>
      this.repertorio.buscarTecnicaA(this.selACodigo()) ??
      this.listaA()[0] ??
      this.repertorio.catalogoA()[0],
  );

  protected readonly seleccionB = computed(
    () =>
      this.repertorio.buscarCierreB(this.selBCodigo()) ??
      this.listaB()[0] ??
      this.repertorio.catalogoB()[0],
  );
}
