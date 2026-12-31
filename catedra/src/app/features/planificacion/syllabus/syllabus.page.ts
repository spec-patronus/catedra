import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import {
  ModalidadPlan,
  PlanClase,
  RegimenAcademico,
  Syllabus,
  UnidadSyllabus,
} from '../../../core/models';
import { PlanesStore } from '../../../core/services/planes.store';
import { RepertorioService } from '../../../core/services/repertorio.service';
import { SyllabusStore } from '../../../core/services/syllabus.store';
import { UiCard, UiChip, UiIcon } from '../../../shared/ui';

@Component({
  selector: 'app-syllabus',
  imports: [UiCard, UiChip, UiIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="page-head">
      <div>
        <h1>Sílabus (Microplanificación)</h1>
        <p class="sub">
          Estructura curricular por asignatura y unidad para prellenar los planes semanales (Art. 15 e)
        </p>
      </div>
      <button type="button" class="btn primary" (click)="crearSyllabus()">
        <ui-icon name="plus" [size]="16" />
        Nuevo sílabus
      </button>
    </header>

    <div class="split">
      <aside class="list-col" aria-label="Lista de sílabus guardados">
        <div class="list-head">
          <div>
            <h2>Sílabus guardados</h2>
            <small>Selecciona uno para editar</small>
          </div>
          <span class="list-count">{{ syllabusStore.syllabi().length }}</span>
        </div>

        <div class="list-items">
          @for (s of syllabusStore.syllabi(); track s.id) {
            <button
              type="button"
              class="item-btn"
              [class.active]="activo()?.id === s.id"
              [attr.aria-current]="activo()?.id === s.id ? 'true' : null"
              (click)="selId.set(s.id)"
            >
              <div class="item-top">
                <strong>{{ s.asignatura }}</strong>
                <span class="item-code">{{ s.codigo || 'S/C' }}</span>
              </div>
              <small>{{ s.unidades.length }} {{ s.unidades.length === 1 ? 'unidad' : 'unidades' }} · {{ s.modalidad }} · {{ s.regimen }}</small>
            </button>
          } @empty {
            <p class="list-empty">Aún no hay sílabus guardados. Crea el primero con «Nuevo sílabus».</p>
          }
        </div>
      </aside>

      <div class="detail-col">
        @if (activo(); as s) {
          <ui-card class="mb">
            <div class="card-head">
              <h2>Datos del sílabus</h2>
              <button type="button" class="btn sm danger" (click)="eliminarSyllabus(s.id)">
                Eliminar
              </button>
            </div>
            <div class="grid-form">
              <label class="lbl">
                Asignatura
                <input
                  class="field-input"
                  [value]="s.asignatura"
                  (change)="actualizar(s, { asignatura: $any($event.target).value })"
                />
              </label>
              <label class="lbl">
                Código
                <input
                  class="field-input"
                  [value]="s.codigo ?? ''"
                  (change)="actualizar(s, { codigo: $any($event.target).value })"
                />
              </label>
              <label class="lbl">
                Carreras
                <input
                  class="field-input"
                  [value]="s.carreras"
                  (change)="actualizar(s, { carreras: $any($event.target).value })"
                />
              </label>
              <label class="lbl">
                Régimen
                <select
                  class="field-input"
                  [value]="s.regimen"
                  (change)="actualizar(s, { regimen: $any($event.target).value })"
                >
                  @for (r of regimenes; track r) {
                    <option [value]="r">{{ r }}</option>
                  }
                </select>
              </label>
              <label class="lbl">
                Modalidad
                <select
                  class="field-input"
                  [value]="s.modalidad"
                  (change)="actualizar(s, { modalidad: $any($event.target).value })"
                >
                  <option value="Presencial">Presencial</option>
                  <option value="Semipresencial">Semipresencial</option>
                </select>
              </label>
            </div>
          </ui-card>

          <div class="units-head">
            <h3>Unidades de aprendizaje ({{ s.unidades.length }})</h3>
            <button type="button" class="btn sm" (click)="agregarUnidad(s)">+ Agregar unidad</button>
          </div>

          @for (u of s.unidades; track u.numero; let idx = $index) {
            <ui-card class="mb">
              <div class="unit-top">
                <div>
                  <strong>{{ u.titulo }}</strong>
                  <div class="unit-meta">
                    <ui-chip>{{ u.horasPresenciales }} h presenciales</ui-chip>
                    <ui-chip>{{ u.horasIndependientes }} h independientes</ui-chip>
                  </div>
                </div>
                <button
                  type="button"
                  class="btn sm primary"
                  (click)="generarPlanDesdeUnidad(s, idx)"
                >
                  Generar plan semanal
                </button>
              </div>

              <div class="unit-cols">
                <div>
                  <label class="lbl">
                    Título de la unidad
                    <input
                      class="field-input"
                      [value]="u.titulo"
                      (change)="actualizarUnidad(s, idx, { titulo: $any($event.target).value })"
                    />
                  </label>
                  <label class="lbl">
                    Contenidos (uno por línea)
                    <textarea
                      class="field-input"
                      rows="4"
                      [value]="u.contenidos.join('\n')"
                      (change)="
                        actualizarUnidad(s, idx, {
                          contenidos: splitLines($any($event.target).value),
                        })
                      "
                    ></textarea>
                  </label>
                </div>
                <div>
                  <label class="lbl">
                    Objetivos de aprendizaje (uno por línea)
                    <textarea
                      class="field-input"
                      rows="4"
                      [value]="u.objetivos.join('\n')"
                      (change)="
                        actualizarUnidad(s, idx, {
                          objetivos: splitLines($any($event.target).value),
                        })
                      "
                    ></textarea>
                  </label>
                </div>
              </div>
            </ui-card>
          }
        }
      </div>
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
      h1 {
        margin: 0;
        font-size: 24px;
      }
      .sub {
        margin: 2px 0 0;
        color: var(--mu);
      }
    }

    .split {
      display: grid;
      grid-template-columns: minmax(240px, 276px) minmax(0, 1fr);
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
      background: var(--pn);
      border: 1px solid var(--ln);
      border-radius: var(--r-lg);
      box-shadow: var(--neu-shadow-raised);
      padding: 14px;
      display: flex;
      flex-direction: column;
      gap: 12px;
      min-width: 0;
    }

    .list-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding-bottom: 10px;
      border-bottom: 1px solid var(--ln);

      h2 {
        margin: 0;
        font-size: 15px;
        font-weight: 700;
        color: var(--ink);
      }

      small {
        display: block;
        color: var(--mu);
        font-size: 12px;
      }
    }

    .list-count {
      min-width: 24px;
      height: 24px;
      padding: 0 7px;
      border-radius: var(--r-full);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-size: 12px;
      font-weight: 700;
      font-variant-numeric: tabular-nums;
      background: var(--gr);
      color: var(--ac);
      border: 1px solid color-mix(in srgb, var(--ac) 25%, var(--ln));
    }

    .list-items {
      display: flex;
      flex-direction: column;
      gap: 8px;
      max-height: calc(100dvh - 250px);
      overflow-y: auto;
      padding: 2px 2px 8px;
      overscroll-behavior: contain;
    }

    .list-empty {
      margin: 0;
      font-size: 12.5px;
      color: var(--mu);
      padding: 8px 2px;
    }

    @media (max-width: 860px) {
      .split {
        grid-template-columns: minmax(0, 1fr);
      }

      .list-items {
        max-height: 220px;
      }
    }

    .item-btn {
      flex: none;
      text-align: left;
      background: var(--surface-base);
      color: var(--ink);
      border: 1.5px solid var(--ln);
      border-radius: var(--r);
      padding: 10px 12px;
      cursor: pointer;
      display: flex;
      flex-direction: column;
      gap: 4px;
      min-width: 0;
      transition:
        border-color 150ms var(--ease),
        background-color 150ms var(--ease),
        color 150ms var(--ease),
        box-shadow 150ms var(--ease),
        transform 120ms var(--ease);

      strong,
      small {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      small {
        color: var(--mu);
        font-size: 12px;
      }

      @media (hover: hover) {
        &:hover:not(.active) {
          background: var(--pn);
          border-color: var(--ac);
          box-shadow: var(--neu-shadow-sm);
          transform: translateY(-1px);
        }
      }

      &.active {
        background: var(--ac);
        border-color: var(--ac);
        color: #ffffff;
        box-shadow: 0 6px 16px -6px color-mix(in srgb, var(--ac) 55%, transparent);

        small {
          color: rgba(255, 255, 255, 0.88);
        }

        .item-code {
          background: rgba(255, 255, 255, 0.22);
          color: #ffffff;
          border-color: transparent;
        }
      }
    }

    .item-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      min-width: 0;

      strong {
        font-size: 13.5px;
      }
    }

    .item-code {
      flex: none;
      font-size: 11px;
      font-weight: 600;
      padding: 1px 6px;
      border-radius: var(--r-full);
      background: var(--pn);
      color: var(--mu);
      border: 1px solid var(--ln);
    }

    .mb {
      margin-bottom: 14px;
    }

    .card-head {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
      margin-bottom: 12px;
      h2 {
        margin: 0;
        font-size: 17px;
      }
    }

    .grid-form {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 175px), 1fr));
      gap: 10px;
    }

    .lbl {
      display: flex;
      flex-direction: column;
      gap: 4px;
      font-size: 12.5px;
      color: var(--mu);
      margin-bottom: 8px;
    }

    .units-head {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      margin: 12px 0 10px;
      h3 {
        margin: 0;
        font-size: 15px;
      }
    }

    .unit-top {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: flex-start;
      gap: 10px;
      margin-bottom: 12px;
    }

    .unit-meta {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      margin-top: 6px;
    }

    .unit-cols {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 240px), 1fr));
      gap: 12px;

      textarea {
        min-height: 92px;
        resize: vertical;
      }
    }
  `,
})
export class SyllabusPage {
  protected readonly syllabusStore = inject(SyllabusStore);
  private readonly planesStore = inject(PlanesStore);
  private readonly repertorio = inject(RepertorioService);
  private readonly router = inject(Router);

  protected readonly selId = signal<string | null>(null);
  protected readonly regimenes: RegimenAcademico[] = ['IC', 'IIC', 'IIIC', 'IT', 'IIT', 'IIIT', 'IVT'];

  protected readonly activo = computed(() => {
    const id = this.selId();
    const list = this.syllabusStore.syllabi();
    return (id ? list.find((s) => s.id === id) : list[0]) ?? null;
  });

  protected async crearSyllabus(): Promise<void> {
    const nuevo: Syllabus = {
      id: `syl-${Date.now()}`,
      asignatura: 'Nueva asignatura',
      codigo: '',
      carreras: 'Ingeniería',
      regimen: 'IC',
      modalidad: 'Presencial',
      bibliografiaBasica: [],
      updatedAt: new Date().toISOString(),
      unidades: [
        {
          numero: 1,
          titulo: 'Unidad I: Fundamentos',
          horasPresenciales: 12,
          horasIndependientes: 10,
          contenidos: ['Tema 1.1'],
          objetivos: ['Identificar los conceptos fundamentales de la unidad para aplicarlos en clase.'],
          semanas: [],
        },
      ],
    };
    await this.syllabusStore.saveSyllabus(nuevo);
    this.selId.set(nuevo.id);
  }

  protected async actualizar(s: Syllabus, patch: Partial<Syllabus>): Promise<void> {
    await this.syllabusStore.saveSyllabus({
      ...s,
      ...patch,
      modalidad: (patch.modalidad ?? s.modalidad) as ModalidadPlan,
      regimen: (patch.regimen ?? s.regimen) as RegimenAcademico,
    });
  }

  protected async eliminarSyllabus(id: string): Promise<void> {
    await this.syllabusStore.deleteSyllabus(id);
    this.selId.set(null);
  }

  protected async agregarUnidad(s: Syllabus): Promise<void> {
    const num = s.unidades.length + 1;
    const nueva: UnidadSyllabus = {
      numero: num,
      titulo: `Unidad ${num}: Nuevo bloque`,
      horasPresenciales: 12,
      horasIndependientes: 10,
      contenidos: ['Contenido inicial'],
      objetivos: ['Aplicar los principios de la unidad en la resolución de problemas.'],
      semanas: [],
    };
    await this.syllabusStore.saveSyllabus({ ...s, unidades: [...s.unidades, nueva] });
  }

  protected async actualizarUnidad(
    s: Syllabus,
    idx: number,
    patch: Partial<UnidadSyllabus>,
  ): Promise<void> {
    const unidades = s.unidades.map((u, i) => (i === idx ? { ...u, ...patch } : u));
    await this.syllabusStore.saveSyllabus({ ...s, unidades });
  }

  protected splitLines(val: string): string[] {
    return val
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
  }

  protected async generarPlanDesdeUnidad(s: Syllabus, idx: number): Promise<void> {
    const u = s.unidades[idx];
    const tec = this.repertorio.buscarTecnicaA('A01') ?? this.repertorio.catalogoA()[0];
    const cierre = this.repertorio.buscarCierreB('B01') ?? this.repertorio.catalogoB()[0];

    const plan: PlanClase = {
      id: `plan-${Date.now()}`,
      claseId: '',
      syllabusId: s.id,
      estado: 'borrador',
      fechaPrimerEncuentro: '',
      asignatura: s.asignatura,
      unidadIndex: idx,
      unidadTitulo: u.titulo,
      facilitador: '',
      carreras: s.carreras,
      regimen: s.regimen,
      modalidad: s.modalidad,
      fechaDesde: '',
      fechaHasta: '',
      frecuenciaSemanal: '4 Horas Académicas',
      contenidos: [...u.contenidos],
      objetivos: [...u.objetivos],
      recursosDidacticos: '',
      inicio5Retroalimentacion: '',
      inicio6SaberesPrevios: '',
      inicio8Transversalizacion: '',
      tecnicasComplementariasInicio: [],
      tecnicasDesarrollo: tec
        ? [
            {
              codigo: tec.codigo,
              nombre: tec.nombre,
              fases: tec.fases.map((f) => ({
                orden: f.orden,
                nombre: f.nombre,
                accionDocente: f.accionDocente,
                participacionEstudiantes: f.participacionEstudiantes,
              })),
            },
          ]
        : [],
      encuentrosDiferenciados: [],
      evaluacion: {
        funcion: 'Formativa',
        modalidad: 'Práctica / Taller',
        participacion: 'Grupal',
        agente: 'Heteroevaluación',
        enfoque: 'Mixto',
        ponderacion: 'N/A',
      },
      cierreCodigo: cierre?.codigo ?? 'B01',
      cierreDescripcion: cierre?.descripcion ?? '',
      autoestudio: [],
      postclase: [],
      ajustesMetodologicos: '',
      observaciones: '',
      bibliografia: s.bibliografiaBasica.join('\n'),
      updatedAt: new Date().toISOString(),
    };

    await this.planesStore.savePlan(plan);
    await this.router.navigate(['/planificacion/planes'], { queryParams: { planId: plan.id } });
  }
}
