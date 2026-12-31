import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { debounceTime } from 'rxjs';
import {
  EstadoPlan,
  FasePlan,
  ModalidadPlan,
  PlanClase,
  RegimenAcademico,
  TecnicaPlan,
  TipoMaterial,
} from '../../../core/models';
import { ClasesStore } from '../../../core/services/clases.store';
import { ExportDocxService } from '../../../core/services/export-docx.service';
import { PlanesStore } from '../../../core/services/planes.store';
import { RepertorioService } from '../../../core/services/repertorio.service';
import { SyllabusStore } from '../../../core/services/syllabus.store';
import { TareasStore } from '../../../core/services/tareas.store';
import {
  compararAvanceConSyllabus,
  INICIO_ITEMS_INSTITUCIONALES,
  OPCIONES_AUTOESTUDIO,
  OPCIONES_EVALUACION,
  OPCIONES_POSTCLASE,
  validarPlanNormativa,
} from '../../../core/validators/normativa.validators';
import {
  SegmentedOption,
  UiCard,
  UiChip,
  UiDrawer,
  UiIcon,
  UiSegmented,
} from '../../../shared/ui';

type SeccionPlan = 'general' | 'inicio' | 'desarrollo' | 'cierre';

@Component({
  selector: 'app-planes',
  imports: [ReactiveFormsModule, RouterLink, UiCard, UiChip, UiDrawer, UiIcon, UiSegmented],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="layout">
      <aside class="planes-sidebar">
        <div class="sb-head">
          <div>
            <h2>Planes por clase</h2>
            <small>Semanas y recursos vinculados</small>
          </div>
          <button type="button" class="btn sm primary" (click)="crearPlan()">
            <ui-icon name="plus" [size]="15" />
            Nuevo
          </button>
        </div>

        <label class="sb-filter">
          <span>Filtrar por clase</span>
          <select
            class="field-input"
            [value]="claseFiltroId()"
            (change)="claseFiltroId.set($any($event.target).value)"
            aria-label="Filtrar planes por clase"
          >
            <option value="todas">Todas las clases</option>
            @for (c of clasesStore.activas(); track c.id) {
              <option [value]="c.id">{{ c.asignatura }} ({{ c.grupo }})</option>
            }
            <option value="__sin_clase__">Sin clase asociada</option>
          </select>
        </label>

        <div class="planes-groups">
          @for (g of gruposPorClase(); track g.key) {
            <div class="clase-group">
              <div class="cg-head">
                <div class="cg-title">
                  <span class="cg-dot" [style.background]="g.color" aria-hidden="true"></span>
                  <div class="cg-meta">
                    <strong>{{ g.nombre }}</strong>
                    <small>{{ g.subtitulo }} · {{ g.planes.length }} {{ g.planes.length === 1 ? 'semana' : 'semanas' }}</small>
                  </div>
                </div>
                @if (g.claseId) {
                  <button
                    type="button"
                    class="cg-add"
                    (click)="crearPlanParaClase(g.claseId)"
                    title="Agregar semana para esta clase"
                    [attr.aria-label]="'Agregar plan semanal para ' + g.nombre"
                  >
                    <ui-icon name="plus" [size]="13" />
                  </button>
                }
              </div>

              <div class="planes-list">
                @for (p of g.planes; track p.id; let idx = $index) {
                  <button
                    type="button"
                    class="plan-item"
                    [class.active]="planActivo()?.id === p.id"
                    [attr.aria-current]="planActivo()?.id === p.id ? 'true' : null"
                    (click)="seleccionarPlan(p.id)"
                  >
                    <div class="pi-top">
                      <span class="pi-week">Semana {{ p.semana ?? idx + 1 }}</span>
                      <span class="pi-estado" [attr.data-estado]="p.estado">{{ p.estado }}</span>
                    </div>
                    <strong class="pi-unit">{{ p.unidadTitulo }}</strong>
                    <small>
                      {{ p.fechaDesde || 'Sin fecha' }}{{ p.fechaHasta ? ' – ' + p.fechaHasta : '' }} ·
                      {{ p.materiales?.length ?? 0 }} {{ (p.materiales?.length ?? 0) === 1 ? 'recurso' : 'recursos' }}
                    </small>
                  </button>
                }
              </div>
            </div>
          } @empty {
            <p class="mu">No hay planes para el filtro seleccionado.</p>
          }
        </div>
      </aside>

      <section class="editor-col">
        @if (planActivo(); as p) {
          <div class="editor-bar">
            <div>
              <div class="bar-title-row">
                <h1>Plan de clases semanal</h1>
                @if (p.semana) {
                  <ui-chip tone="accent">Semana {{ p.semana }}</ui-chip>
                }
              </div>
              <div class="bar-meta">
                <ui-chip tone="accent">{{ guardando() ? 'Guardando...' : 'Guardado automático' }}</ui-chip>
                <ui-chip>{{ p.materiales?.length ?? 0 }} {{ (p.materiales?.length ?? 0) === 1 ? 'recurso semanal' : 'recursos semanales' }}</ui-chip>
                @if (mensajeAccion()) {
                  <ui-chip tone="ok">{{ mensajeAccion() }}</ui-chip>
                }
              </div>
            </div>
            <div class="bar-actions">
              <button type="button" class="btn sm" (click)="duplicar(p)">
                <ui-icon name="copy" [size]="15" />
                Duplicar
              </button>
              <button type="button" class="btn sm" (click)="exportDocx.descargarPlan(p)">
                <ui-icon name="download" [size]="15" />
                Exportar .docx
              </button>
              <button type="button" class="btn sm primary" (click)="darEstaClase(p)">
                <ui-icon name="play" [size]="15" />
                Dar esta clase
              </button>
              <button type="button" class="btn sm danger" (click)="eliminar(p.id)">
                <ui-icon name="trash" [size]="15" />
              </button>
            </div>
          </div>

          @if (avisos().length > 0) {
            <ui-card class="mb warn-box">
              <div class="avisos-list">
                @for (av of avisos(); track av.articulo + av.mensaje) {
                  <div class="aviso-row">
                    <ui-chip [tone]="av.nivel === 'error' ? 'bad' : av.nivel === 'warn' ? 'warn' : 'accent'">
                      {{ av.articulo }}
                    </ui-chip>
                    <span>{{ av.mensaje }}</span>
                  </div>
                }
              </div>
            </ui-card>
          }

          <div class="section-nav">
            <ui-segmented
              [options]="seccionesOpts"
              [value]="seccion()"
              ariaLabel="Secciones del plan semanal"
              (changed)="seccion.set($any($event))"
            />
          </div>

          <form [formGroup]="form">
            <div [hidden]="seccion() !== 'general'">
              <ui-card class="mb">
                <h2>1 · Datos generales</h2>
              <div class="grid-3">
                <label class="lbl">
                  Clase asociada
                  <select class="field-input" formControlName="claseId">
                    <option value="">Sin clase asociada</option>
                    @for (c of clasesStore.activas(); track c.id) {
                      <option [value]="c.id">{{ c.asignatura }} ({{ c.grupo }})</option>
                    }
                  </select>
                </label>
                <label class="lbl">
                  Sílabus
                  <select class="field-input" formControlName="syllabusId">
                    <option value="">Propio / sin sílabus</option>
                    @for (s of syllabusStore.syllabi(); track s.id) {
                      <option [value]="s.id">{{ s.asignatura }}</option>
                    }
                  </select>
                </label>
                <label class="lbl">
                  Estado
                  <select class="field-input" formControlName="estado">
                    <option value="borrador">Borrador</option>
                    <option value="listo">Listo</option>
                    <option value="entregado">Entregado</option>
                  </select>
                </label>
                <label class="lbl">
                  Semana N.º
                  <input class="field-input" type="number" min="1" max="20" formControlName="semana" placeholder="Ej. 1" />
                </label>
                <label class="lbl">
                  Asignatura
                  <input class="field-input" formControlName="asignatura" />
                </label>
                <label class="lbl">
                  Unidad de aprendizaje
                  <input class="field-input" formControlName="unidadTitulo" />
                </label>
                <label class="lbl">
                  Facilitador (docente)
                  <input class="field-input" formControlName="facilitador" placeholder="Ej. Ing. ..." />
                </label>
                <label class="lbl">
                  Carreras
                  <input class="field-input" formControlName="carreras" />
                </label>
                <label class="lbl">
                  Régimen
                  <select class="field-input" formControlName="regimen">
                    @for (r of regimenes; track r) {
                      <option [value]="r">{{ r }}</option>
                    }
                  </select>
                </label>
                <label class="lbl">
                  Modalidad
                  <select class="field-input" formControlName="modalidad">
                    <option value="Presencial">Presencial</option>
                    <option value="Semipresencial">Semipresencial</option>
                  </select>
                </label>
                <label class="lbl">
                  Del
                  <input class="field-input" type="date" formControlName="fechaDesde" />
                </label>
                <label class="lbl">
                  Al
                  <input class="field-input" type="date" formControlName="fechaHasta" />
                </label>
                <label class="lbl">
                  1.er encuentro (plazo 24 h)
                  <input class="field-input" type="datetime-local" formControlName="fechaPrimerEncuentro" />
                </label>
                <label class="lbl">
                  Frecuencia semanal
                  <input class="field-input" formControlName="frecuenciaSemanal" placeholder="4 Horas Académicas" />
                </label>
              </div>
            </ui-card>

            <div class="grid-2 mb">
              <ui-card>
                <h2>2 · Contenidos a desarrollar</h2>
                <label class="lbl">
                  Uno por línea (derivados del sílabus)
                  <textarea class="field-input" rows="4" formControlName="contenidosText"></textarea>
                </label>
              </ui-card>
              <ui-card>
                <h2>3 · Objetivos de aprendizaje</h2>
                <label class="lbl">
                  Uno por línea (Verbo en infinitivo: ¿Qué? + ¿Cuál? + ¿Cómo? + ¿Para qué?)
                  <textarea class="field-input" rows="4" formControlName="objetivosText"></textarea>
                </label>
              </ui-card>
            </div>

            <ui-card class="mb">
              <div class="obs-head">
                <h2>Recursos de esta semana ({{ p.materiales?.length ?? 0 }})</h2>
                <div class="bar-actions" style="margin-top: 0">
                  <button type="button" class="btn sm primary" (click)="darEstaClase(p)">
                    <ui-icon name="play" [size]="13" />
                    Proyectar semana
                  </button>
                </div>
              </div>

              <div class="add-res-row">
                <select #planMatTipo class="field-input" style="max-width: 96px" aria-label="Tipo de recurso">
                  <option value="PDF">PDF</option>
                  <option value="PPT">PPT</option>
                  <option value="DOC">DOC</option>
                  <option value="XLS">XLS</option>
                  <option value="VID">VID</option>
                  <option value="IMG">IMG</option>
                  <option value="LINK">LINK</option>
                </select>
                <input
                  #planMatNombre
                  class="field-input"
                  placeholder="Agregar recurso específico de la Semana {{ p.semana ?? '' }}..."
                  (keydown.enter)="agregarMaterialPlan(p, planMatTipo.value, planMatNombre)"
                />
                <button
                  type="button"
                  class="btn sm primary"
                  (click)="agregarMaterialPlan(p, planMatTipo.value, planMatNombre)"
                >
                  <ui-icon name="plus" [size]="13" />
                  Agregar
                </button>
              </div>

              @if ((p.materiales?.length ?? 0) === 0) {
                <p class="mu">Esta semana aún no tiene recursos propios (PDF, PPT, DOC, IMG, VID o enlace).</p>
              } @else {
                <div class="res-chips">
                  @for (m of p.materiales; track m.id) {
                    <div class="res-item">
                      <ui-chip tone="accent">{{ m.tipo }}</ui-chip>
                      <span>{{ m.nombre }}</span>
                      <button
                        type="button"
                        class="btn sm ghost"
                        (click)="quitarMaterialPlan(p, m.id)"
                        aria-label="Quitar recurso de la semana"
                      >
                        <ui-icon name="x" [size]="13" />
                      </button>
                    </div>
                  }
                </div>
              }

              @if (claseAsociada(p); as cl) {
                <div class="res-general-note">
                  <small class="mu">
                    Recursos generales de <strong>{{ cl.asignatura }} ({{ cl.grupo }})</strong>: {{ cl.materiales.length }} disponibles.
                  </small>
                  <a class="link-inline" routerLink="/clases">Ir a Mis clases →</a>
                </div>
              }
            </ui-card>
            </div>

            <div [hidden]="seccion() !== 'inicio'">
            <ui-card class="mb">
              <h2>4 · Actividades de aprendizaje — Preparación e inicio</h2>

              <h3>4.1 Preparación</h3>
              <ul class="fixed-list">
                <li><strong>1. Elaboración del plan de clase y compartición en Drive</strong> (texto institucional fijo)</li>
                <li><strong>2. Diseño de material de apoyo</strong> (texto institucional fijo)</li>
              </ul>
              <label class="lbl">
                3. Recursos didácticos requeridos
                <input class="field-input" formControlName="recursosDidacticos" placeholder="Pizarra, proyector, guía..." />
              </label>

              <h3>4.2 Inicio (≈15–20 min)</h3>
              <div class="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th style="width: 34%">Actividad</th>
                      <th>Descripción</th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (it of inicioItems; track it.numero) {
                      <tr>
                        <td class="col-f">{{ it.numero }}. {{ it.titulo }}</td>
                        <td>
                          @if (it.fijo) {
                            <span class="mu">{{ it.textoFijo }}</span>
                          } @else if (it.numero === 5) {
                            <textarea class="field-input" rows="2" formControlName="inicio5Retroalimentacion"></textarea>
                          } @else if (it.numero === 6) {
                            <textarea class="field-input" rows="2" formControlName="inicio6SaberesPrevios"></textarea>
                          } @else {
                            <textarea class="field-input" rows="2" formControlName="inicio8Transversalizacion"></textarea>
                          }
                        </td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>

              <div class="sub-head">
                <h4>Técnicas complementarias de inicio (solo nombre y descripción breve)</h4>
                <button type="button" class="btn sm" (click)="agregarCompInicio(p)">+ Agregar</button>
              </div>
              @for (tc of p.tecnicasComplementariasInicio; track $index; let i = $index) {
                <div class="comp-row">
                  <select
                    class="field-input"
                    [value]="tc.nombre"
                    (change)="actualizarCompInicio(p, i, { nombre: $any($event.target).value })"
                  >
                    @for (opt of repertorio.tecnicasComplementariasInicio(); track opt) {
                      <option [value]="opt">{{ opt }}</option>
                    }
                  </select>
                  <input
                    class="field-input"
                    [value]="tc.descripcionBreve"
                    placeholder="Descripción breve (sin desglosar fases)..."
                    (change)="actualizarCompInicio(p, i, { descripcionBreve: $any($event.target).value })"
                  />
                  <button type="button" class="btn sm danger" (click)="quitarCompInicio(p, i)">✕</button>
                </div>
              }

            </ui-card>
            </div>

            <div [hidden]="seccion() !== 'desarrollo'">
            <ui-card class="mb">
              <h2>4.3 Desarrollo — Técnicas principales (máx. 2)</h2>
              @for (tec of p.tecnicasDesarrollo; track $index; let ti = $index) {
                <div class="tec-box">
                  <div class="tec-head">
                    <strong>Técnica {{ ti + 1 }}</strong>
                    <select
                      class="field-input"
                      [value]="tec.codigo"
                      (change)="cambiarTecnica(p, ti, $any($event.target).value)"
                    >
                      @for (opt of repertorio.catalogoA(); track opt.codigo) {
                        <option [value]="opt.codigo">{{ opt.codigo }} · {{ opt.nombre }}</option>
                      }
                    </select>
                    <button type="button" class="btn sm" (click)="fichaDrawerCodigo.set(tec.codigo)">
                      Ver ficha
                    </button>
                    @if (p.tecnicasDesarrollo.length > 1) {
                      <button type="button" class="btn sm danger" (click)="quitarTecnica(p, ti)">
                        Quitar
                      </button>
                    }
                  </div>

                  @if (advertenciasTecnica(tec.codigo).length > 0) {
                    <div class="alert-warn">
                      <ui-icon name="alert" [size]="16" />
                      <span>{{ advertenciasTecnica(tec.codigo).join(' ') }}</span>
                    </div>
                  }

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
                        @for (f of tec.fases; track f.orden; let fi = $index) {
                          <tr>
                            <td class="col-f">{{ f.orden }}. {{ f.nombre }}</td>
                            <td>
                              <textarea
                                class="field-input"
                                rows="2"
                                [value]="f.accionDocente"
                                (change)="actualizarFase(p, ti, fi, { accionDocente: $any($event.target).value })"
                              ></textarea>
                            </td>
                            <td>
                              <textarea
                                class="field-input"
                                rows="2"
                                [value]="f.participacionEstudiantes"
                                (change)="actualizarFase(p, ti, fi, { participacionEstudiantes: $any($event.target).value })"
                              ></textarea>
                            </td>
                          </tr>
                        }
                      </tbody>
                    </table>
                  </div>
                </div>
              }
              @if (p.tecnicasDesarrollo.length < 2) {
                <button type="button" class="btn sm" (click)="agregarSegundaTecnica(p)">
                  + Agregar segunda técnica
                </button>
              }

            </ui-card>
            </div>

            <div [hidden]="seccion() !== 'cierre'">
            <ui-card class="mb">
              <h2>4.4 Actividades finales</h2>
              <div class="grid-2">
                <div class="sub-card">
                  <strong>A. Aplicación y tipo de evaluación</strong>
                  <label class="lbl">
                    Función
                    <select class="field-input" formControlName="evalFuncion">
                      <option value="">—</option>
                      @for (o of evalOpts.funciones; track o) {
                        <option [value]="o">{{ o }}</option>
                      }
                    </select>
                  </label>
                  <label class="lbl">
                    Modalidad
                    <select class="field-input" formControlName="evalModalidad">
                      <option value="">—</option>
                      @for (o of evalOpts.modalidades; track o) {
                        <option [value]="o">{{ o }}</option>
                      }
                    </select>
                  </label>
                  <label class="lbl">
                    Participación
                    <select class="field-input" formControlName="evalParticipacion">
                      <option value="">—</option>
                      @for (o of evalOpts.participaciones; track o) {
                        <option [value]="o">{{ o }}</option>
                      }
                    </select>
                  </label>
                  <label class="lbl">
                    Agente evaluador
                    <select class="field-input" formControlName="evalAgente">
                      <option value="">—</option>
                      @for (o of evalOpts.agentes; track o) {
                        <option [value]="o">{{ o }}</option>
                      }
                    </select>
                  </label>
                  <label class="lbl">
                    Enfoque evaluativo
                    <select class="field-input" formControlName="evalEnfoque">
                      <option value="">—</option>
                      @for (o of evalOpts.enfoques; track o) {
                        <option [value]="o">{{ o }}</option>
                      }
                    </select>
                  </label>
                  <label class="lbl">
                    Ponderación
                    <select class="field-input" formControlName="evalPonderacion">
                      @for (o of evalOpts.ponderaciones; track o) {
                        <option [value]="o">{{ o }}</option>
                      }
                    </select>
                  </label>
                </div>

                <div class="sub-card">
                  <strong>B. Consolidación del aprendizaje (Catálogo B)</strong>
                  <label class="lbl">
                    Actividad
                    <select
                      class="field-input"
                      formControlName="cierreCodigo"
                      (change)="onCierreChange($any($event.target).value)"
                    >
                      @for (b of repertorio.catalogoB(); track b.codigo) {
                        <option [value]="b.codigo">{{ b.codigo }} · {{ b.nombre }}</option>
                      }
                    </select>
                  </label>
                  <label class="lbl">
                    Descripción breve
                    <textarea class="field-input" rows="5" formControlName="cierreDescripcion"></textarea>
                  </label>
                </div>

                <div class="sub-card">
                  <strong>C. Autoestudio</strong>
                  @for (opt of autoOpts; track opt) {
                    <div class="chk-row">
                      <label>
                        <input
                          type="checkbox"
                          [checked]="p.autoestudio.includes(opt)"
                          (change)="toggleCheck(p, 'autoestudio', opt)"
                        />
                        <span>{{ opt }}</span>
                      </label>
                      @if (p.autoestudio.includes(opt)) {
                        <button type="button" class="btn sm ghost" (click)="convertirEnTarea(p, opt)">
                          → Tarea
                        </button>
                      }
                    </div>
                  }
                </div>

                <div class="sub-card">
                  <strong>D. Posclase y acompañamiento</strong>
                  @for (opt of postOpts; track opt) {
                    <label class="chk-only">
                      <input
                        type="checkbox"
                        [checked]="p.postclase.includes(opt)"
                        (change)="toggleCheck(p, 'postclase', opt)"
                      />
                      <span>{{ opt }}</span>
                    </label>
                  }
                </div>
              </div>
            </ui-card>

            <ui-card>
              <div class="obs-head">
                <h2>5 · Observaciones, Art. 76 y Bibliografía</h2>
                <button type="button" class="btn sm" (click)="sugerirObservacionArt17(p)">
                  Comparar avance vs sílabus (Art. 17)
                </button>
              </div>
              <label class="lbl">
                Ajustes metodológicos y evaluativos (Art. 76 — sin identificar estudiantes)
                <textarea class="field-input" rows="2" formControlName="ajustesMetodologicos"></textarea>
              </label>
              <label class="lbl">
                Observaciones (Art. 21 — si está vacío se exportará como "Ninguna")
                <textarea class="field-input" rows="3" formControlName="observaciones"></textarea>
              </label>
              <label class="lbl">
                Bibliografía (APA 7.ª edición)
                <textarea class="field-input" rows="2" formControlName="bibliografia"></textarea>
              </label>
            </ui-card>
            </div>
          </form>

          <div class="step-nav">
            <button
              type="button"
              class="btn sm"
              [disabled]="seccionIndex() === 0"
              (click)="irSeccionAnterior()"
            >
              <ui-icon name="chevron-left" [size]="15" />
              Anterior
            </button>
            <span class="step-indicator">
              Paso {{ seccionIndex() + 1 }} de {{ seccionesOpts.length }}
            </span>
            <button
              type="button"
              class="btn sm primary"
              [disabled]="seccionIndex() === seccionesOpts.length - 1"
              (click)="irSeccionSiguiente()"
            >
              Siguiente
              <ui-icon name="chevron-right" [size]="15" />
            </button>
          </div>
        } @else {
          <ui-card>
            <p>Selecciona un plan o crea uno nuevo.</p>
          </ui-card>
        }
      </section>
    </div>

    <ui-drawer
      [open]="!!fichaDrawer()"
      [title]="fichaDrawer() ? fichaDrawer()!.codigo + ' · ' + fichaDrawer()!.nombre : ''"
      [subtitle]="fichaDrawer()?.categoria ?? ''"
      (closed)="fichaDrawerCodigo.set(null)"
    >
      @if (fichaDrawer(); as f) {
        <p><strong>Propósito:</strong> {{ f.descripcionProposito }}</p>
        <p><strong>Procesos cognitivos:</strong> {{ f.procesosCognitivos }}</p>
        <p><strong>Organización:</strong> {{ f.condiciones.organizacionGrupo }}</p>
        <p><strong>Evidencia posible:</strong> {{ f.evidencias.posible }}</p>
        <p><strong>Adaptaciones:</strong> {{ f.adaptaciones }}</p>
      }
    </ui-drawer>
  `,
  styles: `
    .layout {
      display: grid;
      grid-template-columns: minmax(250px, 280px) minmax(0, 1fr);
      gap: 16px;
      align-items: start;
      width: 100%;
      max-width: 100%;
    }

    .editor-col {
      min-width: 0;
      width: 100%;
    }

    .planes-sidebar {
      position: sticky;
      top: 0;
      max-height: calc(100dvh - 88px);
      overflow-y: auto;
      background: var(--pn);
      border: 1px solid var(--ln);
      border-radius: var(--r-lg);
      box-shadow: var(--neu-shadow-raised);
      padding: 14px 14px 20px;
      display: flex;
      flex-direction: column;
      gap: 12px;
      min-width: 0;
    }

    @media (max-width: 960px) {
      .layout {
        grid-template-columns: minmax(0, 1fr);
      }

      .planes-sidebar {
        position: static;
        max-height: 280px;
      }
    }

    .sb-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;

      h2 {
        margin: 0;
        font-size: 16px;
      }
      small {
        color: var(--mu);
        font-size: 12px;
      }
    }

    .sb-filter {
      display: flex;
      flex-direction: column;
      gap: 4px;
      font-size: 11.5px;
      font-weight: 600;
      color: var(--mu);
    }

    .planes-groups {
      display: flex;
      flex-direction: column;
      gap: 14px;
    }

    .clase-group {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }

    .cg-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
      padding-bottom: 5px;
      border-bottom: 1px solid var(--ln);
    }

    .cg-title {
      display: flex;
      align-items: center;
      gap: 8px;
      min-width: 0;
      flex: 1;
    }

    .cg-dot {
      width: 9px;
      height: 9px;
      border-radius: 50%;
      flex: none;
    }

    .cg-meta {
      min-width: 0;
      display: flex;
      flex-direction: column;
      line-height: 1.2;

      strong,
      small {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      strong {
        font-size: 13px;
        color: var(--ink);
      }

      small {
        font-size: 11px;
        color: var(--mu);
      }
    }

    .cg-add {
      flex: none;
      width: 24px;
      height: 24px;
      display: grid;
      place-items: center;
      border-radius: 7px;
      border: 1px solid var(--ln);
      background: var(--surface-base);
      color: var(--ac);
      cursor: pointer;
      transition: background-color 140ms var(--ease), border-color 140ms var(--ease);

      &:hover {
        background: var(--ac);
        border-color: var(--ac);
        color: #fff;
      }
    }

    .planes-list {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }

    .editor-bar {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding: 12px 14px;
      margin-bottom: 14px;
      border-radius: var(--r-lg);
      background: var(--pn);
      border: 1px solid var(--ln);
      box-shadow: var(--neu-shadow-sm);

      h1 {
        margin: 0;
        font-size: clamp(19px, 2vw, 22px);
        line-height: 1.2;
      }
    }

    .plan-item {
      flex: none;
      text-align: left;
      background: var(--surface-base);
      color: var(--ink);
      border: 1.5px solid var(--ln);
      border-radius: var(--r);
      padding: 8px 10px;
      cursor: pointer;
      display: flex;
      flex-direction: column;
      gap: 2px;
      min-width: 0;
      transition:
        border-color 150ms var(--ease),
        background-color 150ms var(--ease),
        color 150ms var(--ease),
        box-shadow 150ms var(--ease);

      .pi-unit,
      small {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .pi-unit {
        font-size: 12.5px;
        font-weight: 600;
      }

      small {
        color: var(--mu);
        font-size: 11.5px;
      }

      @media (hover: hover) {
        &:hover:not(.active) {
          background: var(--pn);
          border-color: var(--ac);
          box-shadow: var(--neu-shadow-sm);
        }
      }

      &.active {
        border-color: var(--ac);
        background: var(--ac);
        color: #ffffff;
        box-shadow: 0 6px 14px -6px color-mix(in srgb, var(--ac) 55%, transparent);

        small,
        .pi-week {
          color: rgba(255, 255, 255, 0.88);
        }

        .pi-estado {
          background: rgba(255, 255, 255, 0.22);
          color: #ffffff;
          border-color: transparent;
        }
      }
    }

    .pi-week {
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: var(--ac);
    }

    .pi-estado {
      font-size: 10.5px;
      font-weight: 600;
      padding: 1px 6px;
      border-radius: var(--r-full);
      border: 1px solid var(--ln);
      background: var(--pn);
      color: var(--mu);

      &[data-estado='entregado'] {
        color: var(--ok);
        border-color: color-mix(in srgb, var(--ok) 45%, var(--ln));
      }

      &[data-estado='listo'] {
        color: var(--ac);
        border-color: color-mix(in srgb, var(--ac) 45%, var(--ln));
      }
    }

    .bar-meta,
    .bar-actions {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
      align-items: center;
      margin-top: 4px;
    }

    .mb {
      margin-bottom: 14px;
    }

    .warn-box {
      border-color: var(--warn);
    }

    .avisos-list {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }

    .aviso-row {
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 13px;
    }

    h2 {
      margin: 0 0 10px;
      font-size: 16px;
      color: var(--ac);
    }

    h3 {
      margin: 14px 0 8px;
      font-size: 14px;
    }

    h4 {
      margin: 0;
      font-size: 13px;
    }

    .grid-3 {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 185px), 1fr));
      gap: 10px;
    }

    .grid-2 {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 260px), 1fr));
      gap: 12px;
    }

    .lbl {
      display: flex;
      flex-direction: column;
      gap: 4px;
      font-size: 12px;
      color: var(--mu);
      margin-bottom: 8px;
    }

    .fixed-list {
      margin: 0 0 10px;
      padding-left: 18px;
      color: var(--mu);
      font-size: 13px;
    }

    .pi-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
      min-width: 0;
    }

    .table-wrap {
      width: 100%;
      max-width: 100%;
      overflow-x: auto;
      -webkit-overflow-scrolling: touch;
      margin-bottom: 12px;
      border-radius: var(--r);
      border: 1px solid var(--ln);
    }

    table {
      width: 100%;
      min-width: 620px;
      border-collapse: collapse;
    }

    th,
    td {
      border: 1px solid var(--ln);
      padding: 7px 8px;
      vertical-align: top;
      text-align: left;
    }

    th {
      background: var(--gr);
      font-size: 12px;
      white-space: nowrap;
    }

    .col-f {
      font-weight: 600;
      font-size: 12.5px;
      background: color-mix(in srgb, var(--ac) 6%, var(--pn));
    }

    .mu {
      color: var(--mu);
      font-size: 12.5px;
    }

    .sub-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin: 10px 0 6px;
    }

    .comp-row {
      display: grid;
      grid-template-columns: 220px 1fr auto;
      gap: 8px;
      margin-bottom: 6px;
    }

    @media (max-width: 640px) {
      .comp-row {
        grid-template-columns: 1fr;
      }
    }

    .tec-box {
      border: 1px solid var(--ac);
      border-radius: var(--r);
      padding: 12px;
      margin-bottom: 12px;
    }

    .tec-head {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px;
      margin-bottom: 8px;

      select {
        flex: 1 1 200px;
        min-width: 0;
      }
    }

    @media (max-width: 640px) {
      .tec-head select {
        width: 100%;
        flex: 1 1 100%;
      }
    }

    .alert-warn {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 8px 10px;
      border-radius: 9px;
      background: color-mix(in srgb, var(--warn) 14%, var(--pn));
      border: 1px solid var(--warn);
      font-size: 12.5px;
      margin-bottom: 8px;
    }

    .sub-card {
      padding: 12px;
      border-radius: var(--r);
      background: var(--bg);
      border: 1px solid var(--ln);
      display: flex;
      flex-direction: column;
      gap: 6px;

      > strong {
        font-size: 13.5px;
        margin-bottom: 4px;
      }
    }

    .chk-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;

      label {
        display: flex;
        align-items: center;
        gap: 6px;
        font-size: 13px;
        cursor: pointer;
      }
    }

    .chk-only {
      display: flex;
      align-items: center;
      gap: 6px;
      font-size: 13px;
      cursor: pointer;
    }

    .obs-head {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      margin-bottom: 8px;

      h2 {
        margin: 0;
      }
    }

    .section-nav {
      margin-bottom: 14px;
      overflow-x: auto;
      padding-bottom: 2px;
    }

    .step-nav {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      margin-top: 14px;
      padding: 12px 14px;
      border-radius: var(--r-lg);
      background: var(--pn);
      border: 1px solid var(--ln);
      box-shadow: var(--neu-shadow-sm);
    }

    .step-indicator {
      font-size: 12.5px;
      font-weight: 600;
      color: var(--mu);
      font-variant-numeric: tabular-nums;
    }

    .bar-title-row {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }

    .add-res-row {
      display: flex;
      gap: 8px;
      margin-bottom: 10px;
      flex-wrap: wrap;

      input {
        flex: 1 1 200px;
        min-width: 0;
      }
    }

    .res-general-note {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      margin-top: 10px;
      padding-top: 8px;
      border-top: 1px dashed var(--ln);
    }

    .link-inline {
      font-size: 12px;
      font-weight: 600;
      color: var(--ac);
      text-decoration: none;
    }

    .res-chips {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(100%, 240px), 1fr));
      gap: 8px;
    }

    .res-item {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 6px 8px 6px 10px;
      border-radius: var(--r);
      background: var(--surface-elev);
      border: 1px solid var(--ln);
      font-size: 12.5px;
      min-width: 0;

      span {
        flex: 1;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
    }
  `,
})
export class PlanesPage {
  protected readonly planesStore = inject(PlanesStore);
  protected readonly clasesStore = inject(ClasesStore);
  protected readonly syllabusStore = inject(SyllabusStore);
  protected readonly tareasStore = inject(TareasStore);
  protected readonly repertorio = inject(RepertorioService);
  protected readonly exportDocx = inject(ExportDocxService);
  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly selId = signal<string | null>(null);
  protected readonly claseFiltroId = signal<string>('todas');
  protected readonly seccion = signal<SeccionPlan>('general');
  protected readonly guardando = signal(false);
  protected readonly mensajeAccion = signal('');
  protected readonly fichaDrawerCodigo = signal<string | null>(null);

  protected readonly seccionesOpts: readonly SegmentedOption[] = [
    { id: 'general', label: '1. Datos y objetivos', icon: 'file' },
    { id: 'inicio', label: '2. Inicio', icon: 'compass' },
    { id: 'desarrollo', label: '3. Desarrollo', icon: 'layers' },
    { id: 'cierre', label: '4. Cierre y obs.', icon: 'check-circle' },
  ];

  protected readonly seccionIndex = computed(() =>
    this.seccionesOpts.findIndex((s) => s.id === this.seccion()),
  );

  protected irSeccionAnterior(): void {
    const idx = this.seccionIndex();
    if (idx > 0) this.seccion.set(this.seccionesOpts[idx - 1].id as SeccionPlan);
  }

  protected irSeccionSiguiente(): void {
    const idx = this.seccionIndex();
    if (idx < this.seccionesOpts.length - 1) {
      this.seccion.set(this.seccionesOpts[idx + 1].id as SeccionPlan);
    }
  }

  protected readonly inicioItems = INICIO_ITEMS_INSTITUCIONALES;
  protected readonly evalOpts = OPCIONES_EVALUACION;
  protected readonly autoOpts = OPCIONES_AUTOESTUDIO;
  protected readonly postOpts = OPCIONES_POSTCLASE;
  protected readonly regimenes: RegimenAcademico[] = ['IC', 'IIC', 'IIIC', 'IT', 'IIT', 'IIIT', 'IVT'];

  protected readonly planActivo = computed(() => {
    const id = this.selId();
    const list = this.planesStore.planes();
    return (id ? list.find((p) => p.id === id) : list[0]) ?? null;
  });

  protected readonly gruposPorClase = computed(() => {
    const filtro = this.claseFiltroId();
    const clasesMap = new Map(this.clasesStore.clases().map((c) => [c.id, c]));
    const map = new Map<
      string,
      { key: string; claseId: string; nombre: string; subtitulo: string; color: string; planes: PlanClase[] }
    >();

    for (const p of this.planesStore.planes()) {
      const hasClase = !!p.claseId && clasesMap.has(p.claseId);
      const key = hasClase ? p.claseId : '__sin_clase__';
      if (filtro !== 'todas' && key !== filtro) continue;

      const existing = map.get(key);
      if (existing) {
        existing.planes.push(p);
      } else if (hasClase) {
        const c = clasesMap.get(p.claseId)!;
        map.set(key, {
          key,
          claseId: c.id,
          nombre: c.asignatura,
          subtitulo: `${c.grupo} · ${c.regimen ?? 'IC'}`,
          color: c.color,
          planes: [p],
        });
      } else {
        map.set(key, {
          key,
          claseId: '',
          nombre: 'Sin clase asociada',
          subtitulo: 'Planes generales',
          color: 'var(--mu)',
          planes: [p],
        });
      }
    }

    return [...map.values()].map((g) => ({
      ...g,
      planes: [...g.planes].sort((a, b) => {
        if (a.semana && b.semana) return a.semana - b.semana;
        return (a.fechaDesde || '9999').localeCompare(b.fechaDesde || '9999');
      }),
    }));
  });

  protected readonly avisos = computed(() => {
    const p = this.planActivo();
    return p ? validarPlanNormativa(p) : [];
  });

  protected readonly fichaDrawer = computed(() => {
    const code = this.fichaDrawerCodigo();
    return code ? (this.repertorio.buscarTecnicaA(code) ?? null) : null;
  });

  protected readonly form = this.fb.nonNullable.group({
    claseId: [''],
    syllabusId: [''],
    estado: ['borrador' as EstadoPlan],
    semana: [1],
    asignatura: [''],
    unidadTitulo: [''],
    facilitador: [''],
    carreras: [''],
    regimen: ['IC' as RegimenAcademico],
    modalidad: ['Presencial' as ModalidadPlan],
    fechaDesde: [''],
    fechaHasta: [''],
    fechaPrimerEncuentro: [''],
    frecuenciaSemanal: [''],
    contenidosText: [''],
    objetivosText: [''],
    recursosDidacticos: [''],
    inicio5Retroalimentacion: [''],
    inicio6SaberesPrevios: [''],
    inicio8Transversalizacion: [''],
    evalFuncion: [''],
    evalModalidad: [''],
    evalParticipacion: [''],
    evalAgente: [''],
    evalEnfoque: [''],
    evalPonderacion: ['N/A'],
    cierreCodigo: ['B01'],
    cierreDescripcion: [''],
    ajustesMetodologicos: [''],
    observaciones: [''],
    bibliografia: [''],
  });

  private syncingForm = false;

  constructor() {
    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      const planId = params.get('planId');
      const claseId = params.get('claseId');
      if (planId) {
        this.selId.set(planId);
      } else if (claseId) {
        this.claseFiltroId.set(claseId);
        const existing = this.planesStore.planes().find((p) => p.claseId === claseId);
        if (existing) {
          this.selId.set(existing.id);
        } else {
          void this.crearPlanParaClase(claseId);
        }
      }
    });

    effect(() => {
      const p = this.planActivo();
      if (!p) return;
      this.syncingForm = true;
      this.form.patchValue(
        {
          claseId: p.claseId,
          syllabusId: p.syllabusId ?? '',
          estado: p.estado,
          semana: p.semana ?? 1,
          asignatura: p.asignatura,
          unidadTitulo: p.unidadTitulo,
          facilitador: p.facilitador,
          carreras: p.carreras,
          regimen: p.regimen,
          modalidad: p.modalidad,
          fechaDesde: p.fechaDesde,
          fechaHasta: p.fechaHasta,
          fechaPrimerEncuentro: p.fechaPrimerEncuentro,
          frecuenciaSemanal: p.frecuenciaSemanal,
          contenidosText: p.contenidos.join('\n'),
          objetivosText: p.objetivos.join('\n'),
          recursosDidacticos: p.recursosDidacticos,
          inicio5Retroalimentacion: p.inicio5Retroalimentacion,
          inicio6SaberesPrevios: p.inicio6SaberesPrevios,
          inicio8Transversalizacion: p.inicio8Transversalizacion,
          evalFuncion: p.evaluacion.funcion,
          evalModalidad: p.evaluacion.modalidad,
          evalParticipacion: p.evaluacion.participacion,
          evalAgente: p.evaluacion.agente,
          evalEnfoque: p.evaluacion.enfoque,
          evalPonderacion: p.evaluacion.ponderacion,
          cierreCodigo: p.cierreCodigo,
          cierreDescripcion: p.cierreDescripcion,
          ajustesMetodologicos: p.ajustesMetodologicos,
          observaciones: p.observaciones,
          bibliografia: p.bibliografia,
        },
        { emitEvent: false },
      );
      this.syncingForm = false;
    });

    this.form.valueChanges
      .pipe(debounceTime(350), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        if (this.syncingForm) return;
        const p = this.planActivo();
        if (!p) return;
        void this.guardarDesdeForm(p);
      });
  }

  protected seleccionarPlan(id: string): void {
    this.selId.set(id);
  }

  protected async crearPlan(): Promise<void> {
    const firstClass = this.clasesStore.activas()[0];
    await this.crearPlanParaClase(firstClass?.id ?? '');
  }

  protected async crearPlanParaClase(claseId: string): Promise<void> {
    const c = this.clasesStore.clases().find((x) => x.id === claseId);
    const syl = c?.syllabusId
      ? this.syllabusStore.syllabi().find((s) => s.id === c.syllabusId)
      : this.syllabusStore.syllabi()[0];
    const u = syl?.unidades[0];
    const tec = this.repertorio.buscarTecnicaA('A01') ?? this.repertorio.catalogoA()[0];
    const cierre = this.repertorio.buscarCierreB('B01') ?? this.repertorio.catalogoB()[0];

    const existingCount = this.planesStore
      .planes()
      .filter((p) => p.claseId === claseId).length;
    const nuevo: PlanClase = {
      id: `plan-${Date.now()}`,
      claseId,
      syllabusId: syl?.id,
      estado: 'borrador',
      semana: existingCount + 1,
      materiales: [],
      fechaPrimerEncuentro: '',
      asignatura: c?.asignatura ?? syl?.asignatura ?? 'Nueva asignatura',
      unidadIndex: 0,
      unidadTitulo: u?.titulo ?? c?.temaActual ?? 'Unidad I',
      facilitador: '',
      carreras: syl?.carreras ?? '',
      regimen: syl?.regimen ?? 'IC',
      modalidad: syl?.modalidad ?? 'Presencial',
      fechaDesde: '',
      fechaHasta: '',
      frecuenciaSemanal: '4 Horas Académicas',
      contenidos: u ? [...u.contenidos] : c?.temario.map((t) => t.titulo) ?? [],
      objetivos: u ? [...u.objetivos] : [],
      recursosDidacticos: '',
      inicio5Retroalimentacion: '',
      inicio6SaberesPrevios: '',
      inicio8Transversalizacion: '',
      tecnicasComplementariasInicio: [],
      tecnicasDesarrollo: tec ? [this.buildTecnicaPlan(tec.codigo)] : [],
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
      bibliografia: syl?.bibliografiaBasica.join('\n') ?? '',
      updatedAt: new Date().toISOString(),
    };

    await this.planesStore.savePlan(nuevo);
    this.selId.set(nuevo.id);
  }

  private buildTecnicaPlan(codigo: string): TecnicaPlan {
    const t = this.repertorio.buscarTecnicaA(codigo);
    return {
      codigo,
      nombre: t?.nombre ?? codigo,
      fases: (t?.fases ?? []).map((f) => ({
        orden: f.orden,
        nombre: f.nombre,
        accionDocente: f.accionDocente,
        participacionEstudiantes: f.participacionEstudiantes,
      })),
    };
  }

  private async guardarDesdeForm(p: PlanClase): Promise<void> {
    this.guardando.set(true);
    try {
      const v = this.form.getRawValue();
      const split = (txt: string) =>
        txt
          .split(/\r?\n/)
          .map((l) => l.trim())
          .filter(Boolean);

      await this.planesStore.savePlan({
        ...p,
        claseId: v.claseId,
        syllabusId: v.syllabusId || undefined,
        estado: v.estado,
        semana: Math.max(1, Number(v.semana) || 1),
        asignatura: v.asignatura,
        unidadTitulo: v.unidadTitulo,
        facilitador: v.facilitador,
        carreras: v.carreras,
        regimen: v.regimen,
        modalidad: v.modalidad,
        fechaDesde: v.fechaDesde,
        fechaHasta: v.fechaHasta,
        fechaPrimerEncuentro: v.fechaPrimerEncuentro,
        frecuenciaSemanal: v.frecuenciaSemanal,
        contenidos: split(v.contenidosText),
        objetivos: split(v.objetivosText),
        recursosDidacticos: v.recursosDidacticos,
        inicio5Retroalimentacion: v.inicio5Retroalimentacion,
        inicio6SaberesPrevios: v.inicio6SaberesPrevios,
        inicio8Transversalizacion: v.inicio8Transversalizacion,
        evaluacion: {
          funcion: v.evalFuncion as PlanClase['evaluacion']['funcion'],
          modalidad: v.evalModalidad,
          participacion: v.evalParticipacion as PlanClase['evaluacion']['participacion'],
          agente: v.evalAgente as PlanClase['evaluacion']['agente'],
          enfoque: v.evalEnfoque as PlanClase['evaluacion']['enfoque'],
          ponderacion: v.evalPonderacion,
        },
        cierreCodigo: v.cierreCodigo,
        cierreDescripcion: v.cierreDescripcion,
        ajustesMetodologicos: v.ajustesMetodologicos,
        observaciones: v.observaciones,
        bibliografia: v.bibliografia,
      });
    } finally {
      this.guardando.set(false);
    }
  }

  protected async duplicar(p: PlanClase): Promise<void> {
    const copia: PlanClase = {
      ...structuredClone(p),
      id: `plan-${Date.now()}`,
      estado: 'borrador',
      updatedAt: new Date().toISOString(),
    };
    await this.planesStore.savePlan(copia);
    this.selId.set(copia.id);
  }

  protected async eliminar(id: string): Promise<void> {
    await this.planesStore.deletePlan(id);
    this.selId.set(null);
  }

  protected claseAsociada(p: PlanClase) {
    return p.claseId ? (this.clasesStore.clases().find((c) => c.id === p.claseId) ?? null) : null;
  }

  protected async agregarMaterialPlan(
    p: PlanClase,
    tipo: string,
    input: HTMLInputElement,
  ): Promise<void> {
    const nombre = input.value.trim();
    if (!nombre) return;
    const nuevo = {
      id: `pm-${Date.now()}`,
      tipo: tipo as TipoMaterial,
      nombre,
    };
    await this.planesStore.savePlan({
      ...p,
      materiales: [...(p.materiales ?? []), nuevo],
      updatedAt: new Date().toISOString(),
    });
    input.value = '';
  }

  protected async quitarMaterialPlan(p: PlanClase, matId: string): Promise<void> {
    await this.planesStore.savePlan({
      ...p,
      materiales: (p.materiales ?? []).filter((m) => m.id !== matId),
      updatedAt: new Date().toISOString(),
    });
  }

  protected async darEstaClase(p: PlanClase): Promise<void> {
    await this.router.navigate(['/proyector'], {
      queryParams: { planId: p.id, claseId: p.claseId || undefined },
    });
  }

  protected async cambiarTecnica(p: PlanClase, idx: number, nuevoCodigo: string): Promise<void> {
    const actual = p.tecnicasDesarrollo[idx];
    const tieneTexto = actual?.fases.some(
      (f) => f.accionDocente.trim() || f.participacionEstudiantes.trim(),
    );
    if (
      tieneTexto &&
      typeof window !== 'undefined' &&
      !window.confirm('¿Reemplazar las fases actuales con las de la nueva técnica?')
    ) {
      return;
    }
    const next = [...p.tecnicasDesarrollo];
    next[idx] = this.buildTecnicaPlan(nuevoCodigo);
    await this.planesStore.savePlan({ ...p, tecnicasDesarrollo: next });
  }

  protected async agregarSegundaTecnica(p: PlanClase): Promise<void> {
    if (p.tecnicasDesarrollo.length >= 2) return;
    await this.planesStore.savePlan({
      ...p,
      tecnicasDesarrollo: [...p.tecnicasDesarrollo, this.buildTecnicaPlan('A27')],
    });
  }

  protected async quitarTecnica(p: PlanClase, idx: number): Promise<void> {
    const next = p.tecnicasDesarrollo.filter((_, i) => i !== idx);
    await this.planesStore.savePlan({ ...p, tecnicasDesarrollo: next });
  }

  protected async actualizarFase(
    p: PlanClase,
    ti: number,
    fi: number,
    patch: Partial<FasePlan>,
  ): Promise<void> {
    const next = p.tecnicasDesarrollo.map((t, idx) =>
      idx === ti
        ? {
            ...t,
            fases: t.fases.map((f, j) => (j === fi ? { ...f, ...patch } : f)),
          }
        : t,
    );
    await this.planesStore.savePlan({ ...p, tecnicasDesarrollo: next });
  }

  protected advertenciasTecnica(codigo: string): string[] {
    return this.repertorio.buscarTecnicaA(codigo)?.advertencias ?? [];
  }

  protected async agregarCompInicio(p: PlanClase): Promise<void> {
    const nombre = this.repertorio.tecnicasComplementariasInicio()[0] ?? 'Lluvia de ideas';
    await this.planesStore.savePlan({
      ...p,
      tecnicasComplementariasInicio: [
        ...p.tecnicasComplementariasInicio,
        { nombre, descripcionBreve: '' },
      ],
    });
  }

  protected async actualizarCompInicio(
    p: PlanClase,
    idx: number,
    patch: { nombre?: string; descripcionBreve?: string },
  ): Promise<void> {
    const next = p.tecnicasComplementariasInicio.map((x, i) =>
      i === idx ? { ...x, ...patch } : x,
    );
    await this.planesStore.savePlan({ ...p, tecnicasComplementariasInicio: next });
  }

  protected async quitarCompInicio(p: PlanClase, idx: number): Promise<void> {
    await this.planesStore.savePlan({
      ...p,
      tecnicasComplementariasInicio: p.tecnicasComplementariasInicio.filter((_, i) => i !== idx),
    });
  }

  protected onCierreChange(codigo: string): void {
    const b = this.repertorio.buscarCierreB(codigo);
    if (b) {
      this.form.patchValue({ cierreDescripcion: b.descripcion });
    }
  }

  protected async toggleCheck(
    p: PlanClase,
    field: 'autoestudio' | 'postclase',
    val: string,
  ): Promise<void> {
    const current = p[field];
    const next = current.includes(val)
      ? current.filter((x) => x !== val)
      : [...current, val];
    await this.planesStore.savePlan({ ...p, [field]: next });
  }

  protected async convertirEnTarea(p: PlanClase, titulo: string): Promise<void> {
    const fecha = p.fechaHasta || new Date(Date.now() + 5 * 86400_000).toISOString().slice(0, 10);
    await this.tareasStore.saveTarea({
      id: `tar-${Date.now()}`,
      claseId: p.claseId || this.clasesStore.activas()[0]?.id || '',
      titulo: `${p.asignatura}: ${titulo}`,
      fechaEntrega: fecha,
      tipo: 'Tarea',
      prioridad: 'media',
      completada: false,
      origenPlanId: p.id,
    });
    this.flashMensaje('Tarea creada desde autoestudio');
  }

  protected sugerirObservacionArt17(p: PlanClase): void {
    const clase = this.clasesStore.clases().find((c) => c.id === p.claseId);
    const syl = this.syllabusStore.syllabi().find((s) => s.id === p.syllabusId);
    const nota = compararAvanceConSyllabus(clase, syl);
    const prev = this.form.controls.observaciones.value.trim();
    this.form.patchValue({
      observaciones: prev ? `${prev}\n${nota}` : nota,
    });
  }

  protected estadoTone(e: EstadoPlan) {
    if (e === 'entregado') return 'ok';
    if (e === 'listo') return 'accent';
    return 'neutral';
  }

  private flashMensaje(msg: string): void {
    this.mensajeAccion.set(msg);
    setTimeout(() => this.mensajeAccion.set(''), 3000);
  }
}
