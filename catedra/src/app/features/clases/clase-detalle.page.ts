import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { firstValueFrom, map } from 'rxjs';
import {
  Clase,
  Curso,
  DIAS_LABEL,
  PlanClase,
  TipoMaterial,
} from '../../core/models';
import { AuthService } from '../../core/services/auth.service';
import { ClasesStore } from '../../core/services/clases.store';
import { CursosStore } from '../../core/services/cursos.store';
import { PlanesStore } from '../../core/services/planes.store';
import {
  managuaInputsToUtc,
  utcDueToManaguaDisplay,
  utcDueToManaguaInputs,
} from '../../core/utils/classroom-date.util';
import {
  ConfirmTone,
  SegmentedOption,
  UiCard,
  UiChip,
  UiConfirmDialog,
  UiDialog,
  UiIcon,
  UiProgressRing,
  UiSegmented,
  UiStateBanner,
} from '../../shared/ui';

import { ClaseCalificacionesTab, ClassroomTaskRef } from './clase-calificaciones-tab';
import { ClaseNovedadesTab } from './clase-novedades-tab';
import { ClasePersonasTab } from './clase-personas-tab';

type DetalleTab = 'trabajo' | 'novedades' | 'personas' | 'calificaciones' | 'planes' | 'temario' | 'resumen';

interface WorkAttachment {
  kind: 'drive' | 'youtube' | 'link' | 'form';
  id?: string;
  title: string;
  url: string;
  thumbnailUrl?: string;
  shareMode?: string;
}

interface ClassroomWorkItem {
  id: string;
  itemType: 'courseWork' | 'material';
  workType: string;
  title: string;
  description: string;
  state: string;
  topicId: string;
  dueDate: string;
  dueTime: string;
  maxPoints: number | null;
  alternateLink: string;
  materials: WorkAttachment[];
  associatedWithDeveloper: boolean;
  updateTime: string;
}

interface ClassroomTopicGroup {
  id: string;
  nombre: string;
  items: ClassroomWorkItem[];
}

interface ClassroomWorkResponse {
  linked: boolean;
  classroomId?: string;
  alternateLink?: string;
  temas: ClassroomTopicGroup[];
  totalItems: number;
  advertencias: string[];
  missingScopes: string[];
}

@Component({
  selector: 'app-clase-detalle-page',
  imports: [
    FormsModule,
    RouterLink,
    UiCard,
    UiChip,
    UiConfirmDialog,
    UiDialog,
    UiIcon,
    UiProgressRing,
    UiSegmented,
    UiStateBanner,
    ClasePersonasTab,
    ClaseCalificacionesTab,
    ClaseNovedadesTab,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <a class="back-link" routerLink="/clases">
        <ui-icon name="chevron-left" [size]="15" />
        <span>Volver a Mis clases</span>
      </a>

      @if (!curso() && !clase()) {
        <ui-state-banner
          kind="empty"
          title="Clase no encontrada"
          message="No se encontró la clase solicitada en el servidor."
        >
          <a class="btn primary sm" routerLink="/clases">Ir a Mis clases</a>
        </ui-state-banner>
      } @else {
        <header class="hero" [style.--hero-col]="colorHero()">
          <div class="hero-main">
            <div class="hero-badges">
              @if (grupoLabel()) {
                <ui-chip tone="neutral">{{ grupoLabel() }}</ui-chip>
              }
              @if (classroomState()) {
                <ui-chip [tone]="classroomState() === 'ACTIVE' ? 'ok' : 'warn'">
                  Classroom: {{ classroomState() }}
                </ui-chip>
              }
              @if (carreraLabel()) {
                <ui-chip tone="accent">{{ carreraLabel() }}</ui-chip>
              }
            </div>
            <h1>{{ titulo() }}</h1>
            <p class="hero-meta">{{ subtituloUbicacion() }}</p>
            @if (descripcionHeader()) {
              <p class="hero-desc">{{ descripcionHeader() }}</p>
            }
          </div>

          <div class="hero-actions">
            <button type="button" class="btn" (click)="abrirEditar()">
              <ui-icon name="sliders" [size]="15" />
              <span>Editar clase</span>
            </button>
            @if (classroomLink()) {
              <a
                class="btn primary"
                [href]="classroomLink()"
                target="_blank"
                rel="noopener noreferrer"
              >
                <ui-icon name="presentation" [size]="15" />
                <span>Abrir en Classroom</span>
              </a>
            }
          </div>
        </header>

        <div class="tabs-bar">
          <ui-segmented
            [options]="tabs()"
            [value]="tab()"
            ariaLabel="Secciones de la clase"
            (changed)="tab.set($any($event))"
          />
        </div>

        @switch (tab()) {
          @case ('trabajo') {
            <section class="sec">
              <div class="sec-head">
                <div>
                  <h2>Trabajo en clase</h2>
                  <p class="sec-sub">
                    Vista de solo lectura agrupada por temas desde Google Classroom.
                  </p>
                </div>
                @if (isLinked()) {
                  <div class="row-actions">
                    <button
                      type="button"
                      class="btn sm"
                      (click)="abrirCrearWork('material')"
                    >
                      <ui-icon name="plus" [size]="14" />
                      <span>Nuevo material</span>
                    </button>
                    <button
                      type="button"
                      class="btn sm primary"
                      (click)="abrirCrearWork('courseWork')"
                    >
                      <ui-icon name="plus" [size]="14" />
                      <span>Nueva tarea</span>
                    </button>
                    <button
                      type="button"
                      class="btn sm"
                      [disabled]="cargandoWork()"
                      (click)="cargarTrabajo()"
                    >
                      <ui-icon name="rotate-ccw" [size]="14" />
                      <span>{{ cargandoWork() ? 'Cargando…' : 'Recargar' }}</span>
                    </button>
                  </div>
                }
              </div>

              @if (!isLinked()) {
                <ui-state-banner
                  kind="empty"
                  title="Curso no vinculado a Classroom"
                  message="Vincula este curso desde Mis clases → Importar de Classroom para ver su trabajo en clase."
                />
              } @else if (cargandoWork()) {
                <ui-state-banner
                  kind="loading"
                  title="Cargando trabajo en clase..."
                  message="Consultando temas, tareas y materiales en Google Classroom."
                />
              } @else if (workError()) {
                <ui-state-banner
                  kind="error"
                  title="No se pudo cargar el trabajo en clase"
                  [message]="workError()"
                >
                  @if (workNeedsReauth()) {
                    <button type="button" class="btn primary sm" (click)="reautorizar()">
                      Reautorizar con Google
                    </button>
                  } @else {
                    <button type="button" class="btn sm" (click)="cargarTrabajo()">
                      Reintentar
                    </button>
                  }
                </ui-state-banner>
              } @else {
                @if (workAdvertencias().length > 0) {
                  <div class="warn-box" role="status">
                    <ui-icon name="alert" tone="warn" [size]="15" />
                    <div>
                      @for (adv of workAdvertencias(); track adv) {
                        <div>{{ adv }}</div>
                      }
                      @if (workMissingScopes().length > 0) {
                        <button type="button" class="btn sm ghost" (click)="reautorizar()">
                          Volver a autorizar con Google
                        </button>
                      }
                    </div>
                  </div>
                }

                @if (temas().length === 0) {
                  <ui-state-banner
                    kind="empty"
                    title="Sin tareas ni materiales"
                    message="Este curso aún no tiene publicaciones en Google Classroom."
                  />
                } @else {
                  <div class="topics-list">
                    @for (tp of temas(); track tp.id) {
                      <ui-card [flush]="true">
                        <div class="topic-head">
                          <h3>{{ tp.nombre }}</h3>
                          <span class="mu-text">{{ tp.items.length }} {{ tp.items.length === 1 ? 'elemento' : 'elementos' }}</span>
                        </div>
                        <div class="items-list">
                          @for (it of tp.items; track it.id) {
                            <button
                              type="button"
                              class="work-row"
                              (click)="itemActivo.set(it)"
                            >
                              <ui-icon
                                [name]="it.itemType === 'material' ? 'file' : 'check-square'"
                                [tone]="it.itemType === 'material' ? 'muted' : 'accent'"
                                [size]="17"
                              />
                              <div class="work-main">
                                <strong>{{ it.title }}</strong>
                                <small class="mu-text">
                                  {{ it.itemType === 'material' ? 'Material' : tipoTrabajoLabel(it.workType) }}
                                  @if (it.dueDate) {
                                    · Entrega {{ formatDueManagua(it.dueDate, it.dueTime) }}
                                  }
                                  @if (it.maxPoints !== null && it.maxPoints !== undefined) {
                                    · {{ it.maxPoints }} pts
                                  }
                                  @if (it.materials.length > 0) {
                                    · {{ it.materials.length }} {{ it.materials.length === 1 ? 'adjunto' : 'adjuntos' }}
                                  }
                                </small>
                              </div>
                              <div class="work-badges">
                                <ui-chip [tone]="it.state === 'DRAFT' ? 'warn' : 'ok'">
                                  {{ it.state === 'DRAFT' ? 'Borrador' : 'Publicada' }}
                                </ui-chip>
                                @if (!it.associatedWithDeveloper) {
                                  <ui-chip tone="neutral">Solo lectura</ui-chip>
                                }
                              </div>
                            </button>
                          }
                        </div>
                      </ui-card>
                    }
                  </div>
                }
              }
            </section>
          }

          @case ('novedades') {
            <app-clase-novedades-tab
              [cursoId]="curso()?.id || routeId()"
              [linked]="isLinked()"
            />
          }

          @case ('personas') {
            <app-clase-personas-tab
              [cursoId]="curso()?.id || routeId()"
              [linked]="isLinked()"
            />
          }

          @case ('calificaciones') {
            <app-clase-calificaciones-tab
              [cursoId]="curso()?.id || routeId()"
              [linked]="isLinked()"
              [tasks]="tareasClassroom()"
            />
          }

          @case ('planes') {
            <section class="sec">
              <div class="sec-head">
                <h2>Planes semanales</h2>
                <a
                  class="btn sm primary"
                  [routerLink]="['/planificacion/planes']"
                  [queryParams]="{ claseId: routeId() }"
                >
                  <ui-icon name="plus" [size]="14" />
                  <span>Nuevo plan</span>
                </a>
              </div>
              @if (planesDeClase().length === 0) {
                <ui-state-banner
                  kind="empty"
                  title="Sin planes semanales"
                  message="Crea el primer plan semanal de esta clase para organizar semanas y recursos."
                />
              } @else {
                <div class="cards-col">
                  @for (pl of planesDeClase(); track pl.id) {
                    <ui-card>
                      <div class="plan-row">
                        <div>
                          <strong>Semana {{ pl.semana ?? '—' }} · {{ pl.unidadTitulo || pl.asignatura }}</strong>
                          <p class="mu-text">{{ pl.estado }} · {{ pl.fechaDesde || 'Sin fecha' }}</p>
                        </div>
                        <div class="row-actions">
                          <a
                            class="btn sm primary"
                            [routerLink]="['/proyector']"
                            [queryParams]="{ claseId: routeId(), planId: pl.id }"
                          >
                            Proyectar
                          </a>
                          <a
                            class="btn sm"
                            [routerLink]="['/planificacion/planes']"
                            [queryParams]="{ planId: pl.id }"
                          >
                            Editar plan
                          </a>
                        </div>
                      </div>
                    </ui-card>
                  }
                </div>
              }
            </section>
          }

          @case ('temario') {
            <section class="sec">
              <ui-card>
                <h2>Temario</h2>
                @if (!clase()) {
                  <p class="mu-text">
                    Este curso aún no tiene un registro de horario local. Cuando edites o agregues temas, se guardarán en el curso.
                  </p>
                }
                <div class="tem-list">
                  @for (t of temario(); track t.id) {
                    <div class="tem-row">
                      <label class="tem-check">
                        <input
                          type="checkbox"
                          [checked]="t.hecho"
                          (change)="toggleTema(t.id)"
                        />
                        <span [class.done]="t.hecho">{{ t.titulo }}</span>
                      </label>
                      <button
                        type="button"
                        class="btn ghost sm danger"
                        (click)="eliminarTema(t.id)"
                        aria-label="Eliminar tema"
                      >
                        <ui-icon name="trash" [size]="14" />
                      </button>
                    </div>
                  } @empty {
                    <p class="mu-text">Aún no hay temas registrados.</p>
                  }
                </div>
                <form class="add-row" (ngSubmit)="agregarTema()">
                  <input
                    class="field-input"
                    placeholder="Agregar nuevo tema..."
                    [(ngModel)]="nuevoTema"
                    name="nuevoTema"
                  />
                  <button type="submit" class="btn primary sm" [disabled]="!nuevoTema.trim()">
                    Agregar
                  </button>
                </form>
              </ui-card>
            </section>
          }

          @case ('resumen') {
            <section class="sec res-grid">
              <ui-card>
                <div class="res-top">
                  <ui-progress-ring [value]="progreso()" [color]="colorHero()" [size]="68" />
                  <div>
                    <h3>{{ titulo() }}</h3>
                    <p class="mu-text">{{ subtituloUbicacion() }}</p>
                    <p class="mu-text">{{ temarioHechos() }} / {{ temario().length }} temas completados</p>
                  </div>
                </div>
                @if (descripcionCompleta()) {
                  <p class="res-desc">{{ descripcionCompleta() }}</p>
                }
                <label class="field-lbl">
                  <span>Notas personales</span>
                  <textarea
                    class="field-input"
                    rows="3"
                    [(ngModel)]="notaEdit"
                    (blur)="guardarNota()"
                    placeholder="Apuntes internos de la clase..."
                  ></textarea>
                </label>
              </ui-card>

              <ui-card>
                <h3>Documentos base</h3>
                <div class="mat-list">
                  @for (m of materiales(); track m.id) {
                    <div class="mat-row">
                      <ui-chip tone="neutral">{{ m.tipo }}</ui-chip>
                      <span class="mat-name">{{ m.nombre }}</span>
                      <button
                        type="button"
                        class="btn ghost sm danger"
                        (click)="eliminarMaterial(m.id)"
                      >
                        <ui-icon name="trash" [size]="14" />
                      </button>
                    </div>
                  } @empty {
                    <p class="mu-text">Sin documentos base registrados.</p>
                  }
                </div>
                <form class="add-row" (ngSubmit)="agregarMaterial()">
                  <select class="field-input mat-tipo" [(ngModel)]="matTipo" name="matTipo">
                    @for (tp of tiposMaterial; track tp) {
                      <option [value]="tp">{{ tp }}</option>
                    }
                  </select>
                  <input
                    class="field-input"
                    placeholder="Nombre del documento..."
                    [(ngModel)]="matNombre"
                    name="matNombre"
                  />
                  <button type="submit" class="btn primary sm" [disabled]="!matNombre.trim()">
                    Agregar
                  </button>
                </form>
              </ui-card>
            </section>
          }
        }
      }
    </div>

    <!-- Modal de detalle de tarea/material (solo lectura) -->
    <ui-dialog
      [open]="!!itemActivo()"
      [title]="itemActivo()?.title || 'Detalle'"
      maxWidth="640px"
      (closed)="itemActivo.set(null)"
    >
      @if (itemActivo(); as it) {
        <div class="item-detail">
          <div class="item-meta-row">
            <ui-chip [tone]="it.state === 'DRAFT' ? 'warn' : 'ok'">
              {{ it.state === 'DRAFT' ? 'Borrador' : 'Publicada' }}
            </ui-chip>
            <ui-chip tone="neutral">
              {{ it.itemType === 'material' ? 'Material' : tipoTrabajoLabel(it.workType) }}
            </ui-chip>
            @if (it.maxPoints !== null && it.maxPoints !== undefined) {
              <ui-chip tone="accent">{{ it.maxPoints }} puntos</ui-chip>
            }
            @if (it.dueDate) {
              <ui-chip tone="neutral">
                Entrega: {{ formatDueManagua(it.dueDate, it.dueTime) }}
              </ui-chip>
            }
          </div>

          <div class="detail-block">
            <h4>Instrucciones</h4>
            @if (it.description) {
              <p class="detail-text">{{ it.description }}</p>
            } @else {
              <p class="mu-text">Sin instrucciones adicionales.</p>
            }
          </div>

          <div class="detail-block">
            <h4>Adjuntos ({{ it.materials.length }})</h4>
            @if (it.materials.length === 0) {
              <p class="mu-text">Sin archivos o enlaces adjuntos.</p>
            } @else {
              <div class="att-list">
                @for (att of it.materials; track att.url + att.title) {
                  <a
                    class="att-card"
                    [href]="att.url"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <ui-chip tone="accent">{{ attLabel(att.kind) }}</ui-chip>
                    <span class="att-title">{{ att.title }}</span>
                    <ui-icon name="chevron-right" tone="muted" [size]="15" />
                  </a>
                }
              </div>
            }
          </div>

          @if (!it.associatedWithDeveloper) {
            <div class="ro-note">
              <ui-icon name="info" tone="muted" [size]="15" />
              <span>
                Este elemento fue creado fuera de Cátedra. Google Classroom API no permite editar ni borrar desde apps de terceros lo que no fue creado por ellas; usa <strong>Abrir en Classroom</strong> para modificarlo.
              </span>
            </div>
          }

          <div class="dialog-actions">
            @if (it.associatedWithDeveloper) {
              <button
                type="button"
                class="btn ghost danger"
                [disabled]="guardandoWork()"
                (click)="eliminarWorkItem(it)"
              >
                Eliminar
              </button>
              <button
                type="button"
                class="btn"
                [disabled]="guardandoWork()"
                (click)="abrirEditarWork(it)"
              >
                Editar
              </button>
              @if (it.state === 'DRAFT') {
                <button
                  type="button"
                  class="btn primary"
                  [disabled]="guardandoWork()"
                  (click)="publicarWorkItem(it)"
                >
                  Publicar
                </button>
              }
            }
            <button type="button" class="btn ghost" (click)="itemActivo.set(null)">Cerrar</button>
            @if (it.alternateLink) {
              <a
                class="btn"
                [class.primary]="!it.associatedWithDeveloper || it.state !== 'DRAFT'"
                [href]="it.alternateLink"
                target="_blank"
                rel="noopener noreferrer"
              >
                Abrir en Classroom
              </a>
            }
          </div>
        </div>
      }
    </ui-dialog>

    <!-- Modal crear / editar tarea o material en Classroom -->
    <ui-dialog
      [open]="workFormOpen()"
      [title]="workEditId() ? 'Editar elemento' : (workFormType() === 'material' ? 'Nuevo material en Classroom' : 'Nueva tarea en Classroom')"
      maxWidth="620px"
      (closed)="workFormOpen.set(false)"
    >
      <form class="form-grid" (ngSubmit)="guardarWorkForm()">
        <label class="field-lbl span-2">
          <span>Título *</span>
          <input class="field-input" [(ngModel)]="wfTitle" name="wfTitle" required />
        </label>
        <label class="field-lbl span-2">
          <span>Instrucciones / descripción</span>
          <textarea class="field-input" rows="3" [(ngModel)]="wfDesc" name="wfDesc"></textarea>
        </label>
        <label class="field-lbl">
          <span>Tema</span>
          <select class="field-input" [(ngModel)]="wfTopicId" name="wfTopicId">
            <option value="">Sin tema</option>
            @for (tp of temas(); track tp.id) {
              @if (tp.id !== '__none__') {
                <option [value]="tp.id">{{ tp.nombre }}</option>
              }
            }
          </select>
        </label>
        <label class="field-lbl">
          <span>Estado</span>
          <select class="field-input" [(ngModel)]="wfState" name="wfState">
            <option value="DRAFT">Borrador (recomendado)</option>
            <option value="PUBLISHED">Publicar ahora</option>
          </select>
        </label>
        @if (workFormType() === 'courseWork') {
          <label class="field-lbl">
            <span>Puntos máximos</span>
            <input class="field-input" type="number" min="0" [(ngModel)]="wfMaxPoints" name="wfMaxPoints" />
          </label>
          <label class="field-lbl">
            <span>Fecha de entrega</span>
            <input class="field-input" type="date" [(ngModel)]="wfDueDate" name="wfDueDate" />
          </label>
          <label class="field-lbl">
            <span>Hora de entrega (America/Managua)</span>
            <input class="field-input" type="time" [(ngModel)]="wfDueTime" name="wfDueTime" />
          </label>
        }

        @if (!workEditId()) {
          <div class="field-lbl span-2">
            <span>Adjuntos (al crear)</span>
            <div class="mat-list">
              @for (att of wfAttachments; track $index) {
                <div class="mat-row">
                  <ui-chip tone="accent">{{ att.kind }}</ui-chip>
                  <span class="mat-name">{{ att.url }}</span>
                  <button type="button" class="btn ghost sm danger" (click)="wfAttachments.splice($index, 1)">
                    <ui-icon name="trash" [size]="14" />
                  </button>
                </div>
              }
            </div>
            <div class="add-row">
              <select class="field-input mat-tipo" [(ngModel)]="newAttKind" name="newAttKind">
                <option value="link">Enlace</option>
                <option value="drive">Drive</option>
                <option value="youtube">YouTube</option>
              </select>
              <input
                class="field-input"
                [(ngModel)]="newAttUrl"
                name="newAttUrl"
                placeholder="Pega la URL o ID del archivo/video..."
              />
              <button type="button" class="btn sm" (click)="agregarAdjuntoWf()" [disabled]="!newAttUrl.trim()">
                Añadir
              </button>
            </div>
          </div>
        }

        @if (workFormError()) {
          <p class="mu-text span-2" style="color: var(--bad)">{{ workFormError() }}</p>
        }

        <div class="dialog-actions span-2">
          <button type="button" class="btn ghost" (click)="workFormOpen.set(false)">Cancelar</button>
          <button type="submit" class="btn primary" [disabled]="guardandoWork() || !wfTitle.trim()">
            {{ guardandoWork() ? 'Guardando…' : (workEditId() ? 'Guardar cambios' : 'Crear en Classroom') }}
          </button>
        </div>
      </form>
    </ui-dialog>

    <!-- Modal Editar información del curso -->
    <ui-dialog
      [open]="editOpen()"
      title="Editar información del curso"
      maxWidth="640px"
      (closed)="editOpen.set(false)"
    >
      <form class="form-grid" (ngSubmit)="guardarEdicion()">
        <label class="field-lbl span-2">
          <span>Asignatura / Nombre *</span>
          <input class="field-input" [(ngModel)]="editNombre" name="editNombre" required />
        </label>
        <label class="field-lbl">
          <span>Sección / Grupo</span>
          <input class="field-input" [(ngModel)]="editGrupo" name="editGrupo" />
        </label>
        <label class="field-lbl">
          <span>Aula</span>
          <input class="field-input" [(ngModel)]="editAula" name="editAula" placeholder="Ej. B-204" />
        </label>
        <label class="field-lbl span-2">
          <span>Encabezado (se muestra en Classroom)</span>
          <input class="field-input" [(ngModel)]="editEncabezado" name="editEncabezado" />
        </label>
        <label class="field-lbl span-2">
          <span>Descripción</span>
          <textarea class="field-input" rows="3" [(ngModel)]="editDescripcion" name="editDescripcion"></textarea>
        </label>

        <label class="field-lbl">
          <span>Carrera (solo Cátedra)</span>
          <input class="field-input" [(ngModel)]="editCarrera" name="editCarrera" />
        </label>
        <label class="field-lbl">
          <span>Año académico (solo Cátedra)</span>
          <input class="field-input" type="number" min="2020" max="2035" [(ngModel)]="editAnioAcademico" name="editAnioAcademico" />
        </label>

        @if (isLinked()) {
          <label class="span-2 tem-check" style="padding: 8px 10px; border: 1px solid var(--ln); border-radius: var(--r);">
            <input type="checkbox" [(ngModel)]="editSyncClassroom" name="editSyncClassroom" />
            <span>Actualizar también estos cambios en Google Classroom (nombre, sección, aula, encabezado y descripción)</span>
          </label>
        }

        @if (editError()) {
          <div class="ro-note span-2" style="color: var(--bad);">
            <ui-icon name="alert" tone="bad" [size]="15" />
            <span>{{ editError() }}</span>
          </div>
        }

        <div class="dialog-actions span-2">
          <button type="button" class="btn ghost" (click)="editOpen.set(false)">Cancelar</button>
          <button type="submit" class="btn primary" [disabled]="guardandoEdit() || !editNombre.trim()">
            {{ guardandoEdit() ? 'Guardando…' : 'Guardar cambios' }}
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
    .page { padding: 18px 24px 48px; max-width: 1120px; margin: 0 auto; display: flex; flex-direction: column; gap: 16px; }
    .back-link { display: inline-flex; align-items: center; gap: 4px; color: var(--mu); text-decoration: none; font-size: 13px; width: fit-content; &:hover { color: var(--ac); } }
    .hero {
      display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; flex-wrap: wrap;
      padding: 18px 20px; border-radius: var(--r-lg); background: var(--pn); border: 1px solid var(--ln);
      border-top: 4px solid var(--hero-col, var(--ac)); box-shadow: var(--neu-shadow-sm);
    }
    .hero-main { flex: 1; min-width: 240px; h1 { margin: 8px 0 4px; font-size: 24px; letter-spacing: -0.02em; } }
    .hero-badges { display: flex; gap: 6px; flex-wrap: wrap; }
    .hero-meta { margin: 0; font-size: 13px; color: var(--mu); }
    .hero-desc { margin: 8px 0 0; font-size: 13.5px; color: var(--ink); opacity: 0.88; white-space: pre-line; }
    .hero-actions { display: flex; gap: 8px; flex-wrap: wrap; }
    .sec { display: flex; flex-direction: column; gap: 12px; }
    .sec-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; flex-wrap: wrap; h2 { margin: 0; font-size: 17px; } }
    .sec-sub { margin: 2px 0 0; font-size: 12.5px; color: var(--mu); }
    .warn-box {
      display: flex; gap: 10px; align-items: flex-start; padding: 10px 12px; border-radius: var(--r);
      background: color-mix(in srgb, var(--warn) 10%, var(--pn)); border: 1px solid color-mix(in srgb, var(--warn) 35%, var(--ln));
      font-size: 12.5px;
    }
    .topics-list, .cards-col { display: flex; flex-direction: column; gap: 12px; }
    .topic-head { display: flex; justify-content: space-between; align-items: center; padding: 12px 16px; border-bottom: 1px solid var(--ln); h3 { margin: 0; font-size: 15px; } }
    .items-list { display: flex; flex-direction: column; }
    .work-row {
      display: flex; align-items: center; gap: 12px; width: 100%; padding: 12px 16px; border: 0; border-bottom: 1px solid var(--ln);
      background: transparent; color: var(--ink); text-align: left; cursor: pointer;
      &:last-child { border-bottom: 0; }
      &:hover { background: color-mix(in srgb, var(--ac) 5%, transparent); }
    }
    .work-main { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; strong { font-size: 14px; } }
    .work-badges { display: flex; gap: 6px; flex-wrap: wrap; }
    .mu-text { color: var(--mu); font-size: 12.5px; margin: 0; }
    .plan-row { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; }
    .row-actions { display: flex; gap: 8px; }
    .tem-list, .mat-list { display: flex; flex-direction: column; gap: 8px; margin: 12px 0; }
    .tem-row, .mat-row { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 6px 0; border-bottom: 1px solid var(--ln); }
    .tem-check { display: flex; align-items: center; gap: 8px; flex: 1; cursor: pointer; .done { text-decoration: line-through; color: var(--mu); } }
    .mat-name { flex: 1; font-size: 13.5px; }
    .mat-tipo { width: 96px; flex: none; }
    .add-row { display: flex; gap: 8px; margin-top: 10px; }
    .res-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 300px), 1fr)); gap: 14px; }
    .res-top { display: flex; align-items: center; gap: 14px; margin-bottom: 12px; h3 { margin: 0 0 2px; } }
    .res-desc { font-size: 13px; color: var(--ink); white-space: pre-line; margin: 0 0 12px; }
    .field-lbl { display: flex; flex-direction: column; gap: 5px; font-size: 12px; font-weight: 600; color: var(--mu); }
    .item-detail { display: flex; flex-direction: column; gap: 14px; }
    .item-meta-row { display: flex; gap: 6px; flex-wrap: wrap; }
    .detail-block { h4 { margin: 0 0 6px; font-size: 13px; text-transform: uppercase; letter-spacing: 0.04em; color: var(--mu); } }
    .detail-text { margin: 0; font-size: 13.5px; white-space: pre-line; line-height: 1.45; }
    .att-list { display: flex; flex-direction: column; gap: 8px; }
    .att-card {
      display: flex; align-items: center; gap: 10px; padding: 9px 12px; border: 1px solid var(--ln); border-radius: var(--r);
      text-decoration: none; color: var(--ink);
      &:hover { border-color: var(--ac); background: color-mix(in srgb, var(--ac) 4%, transparent); }
      .att-title { flex: 1; font-size: 13.5px; font-weight: 500; }
    }
    .ro-note {
      display: flex; gap: 8px; align-items: flex-start; padding: 10px 12px; border-radius: var(--r);
      background: color-mix(in srgb, var(--ln) 40%, transparent); font-size: 12.5px; color: var(--mu);
    }
    .form-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
    .span-2 { grid-column: span 2; }
    .dialog-actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 6px; }
    .danger:hover { color: var(--bad); }
    @media (max-width: 760px) { .page { padding: 14px 14px 92px; } .form-grid { grid-template-columns: 1fr; } .span-2 { grid-column: span 1; } }
  `,
})
export class ClaseDetallePage {
  private readonly route = inject(ActivatedRoute);
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly clasesStore = inject(ClasesStore);
  private readonly cursosStore = inject(CursosStore);
  private readonly planesStore = inject(PlanesStore);

  protected readonly routeId = toSignal(
    this.route.paramMap.pipe(map((p) => p.get('id') ?? '')),
    { initialValue: '' },
  );

  protected readonly tab = signal<DetalleTab>('trabajo');
  protected readonly cargandoWork = signal(false);
  protected readonly workError = signal('');
  protected readonly workNeedsReauth = signal(false);
  protected readonly temas = signal<ClassroomTopicGroup[]>([]);
  protected readonly workAdvertencias = signal<string[]>([]);
  protected readonly workMissingScopes = signal<string[]>([]);
  protected readonly itemActivo = signal<ClassroomWorkItem | null>(null);

  protected readonly workFormOpen = signal(false);
  protected readonly workFormType = signal<'courseWork' | 'material'>('courseWork');
  protected readonly workEditId = signal<string | null>(null);
  protected readonly guardandoWork = signal(false);
  protected readonly workFormError = signal('');
  protected wfTitle = '';
  protected wfDesc = '';
  protected wfTopicId = '';
  protected wfState: 'DRAFT' | 'PUBLISHED' = 'DRAFT';
  protected wfMaxPoints = 100;
  protected wfDueDate = '';
  protected wfDueTime = '23:59';
  protected wfAttachments: Array<{ kind: 'link' | 'drive' | 'youtube'; url: string }> = [];
  protected newAttKind: 'link' | 'drive' | 'youtube' = 'link';
  protected newAttUrl = '';

  protected readonly editOpen = signal(false);
  protected readonly guardandoEdit = signal(false);
  protected readonly editError = signal('');
  protected editNombre = '';
  protected editGrupo = '';
  protected editAula = '';
  protected editEncabezado = '';
  protected editCarrera = '';
  protected editAnioAcademico = new Date().getFullYear();
  protected editDescripcion = '';
  protected editSyncClassroom = false;

  // Modal de confirmación moderno (reemplaza window.confirm)
  protected readonly confirmOpen = signal(false);
  protected readonly confirmTitle = signal('Confirmar acción');
  protected readonly confirmMessage = signal('');
  protected readonly confirmOkLabel = signal('Confirmar');
  protected readonly confirmTone = signal<ConfirmTone>('accent');
  private confirmResolver: ((ok: boolean) => void) | null = null;

  protected nuevoTema = '';
  protected notaEdit = '';
  protected matTipo: TipoMaterial = 'PDF';
  protected matNombre = '';
  protected readonly tiposMaterial: readonly TipoMaterial[] = [
    'PDF',
    'PPT',
    'DOC',
    'IMG',
    'LINK',
    'VID',
    'XLS',
  ];

  protected readonly clase = computed<Clase | null>(() => {
    const id = this.routeId();
    return this.clasesStore.clases().find((c) => c.id === id) ?? null;
  });

  protected readonly curso = computed<Curso | null>(() => {
    const id = this.routeId();
    return this.cursosStore.findByIdOrLegacy(id) ?? null;
  });

  protected readonly isLinked = computed(() => !!this.curso()?.classroomId);
  protected readonly titulo = computed(
    () => this.curso()?.asignatura || this.clase()?.asignatura || 'Clase',
  );
  protected readonly grupoLabel = computed(
    () => this.curso()?.grupo || this.clase()?.grupo || '',
  );
  protected readonly carreraLabel = computed(
    () => this.curso()?.carrera || this.clase()?.carrera || '',
  );
  protected readonly colorHero = computed(
    () => this.curso()?.color || this.clase()?.color || '#1B5E42',
  );
  protected readonly classroomState = computed(() => this.curso()?.classroomState || '');
  protected readonly classroomLink = computed(() => this.curso()?.classroomLink || '');
  protected readonly descripcionHeader = computed(
    () =>
      this.curso()?.encabezadoClassroom ||
      this.curso()?.descripcion ||
      this.clase()?.descripcion ||
      '',
  );
  protected readonly descripcionCompleta = computed(
    () =>
      this.curso()?.descripcionClassroom ||
      this.curso()?.descripcion ||
      this.clase()?.descripcion ||
      '',
  );

  protected readonly subtituloUbicacion = computed(() => {
    const parts: string[] = [];
    const cl = this.clase();
    const cur = this.curso();
    if (cl && cl.horario && cl.horario !== 'Sin horario') {
      parts.push(`${DIAS_LABEL[cl.dia]} · ${cl.horario}`);
    } else {
      parts.push('Sin horario');
    }
    const aula =
      (cl?.aula && cl.aula !== 'Sin aula' ? cl.aula : '') ||
      cur?.aulaClassroom ||
      '';
    if (aula) parts.push(`Aula ${aula}`);
    if (this.grupoLabel()) parts.push(`Grupo ${this.grupoLabel()}`);
    return parts.join(' · ');
  });

  protected readonly temario = computed(
    () => this.clase()?.temario ?? this.curso()?.temario ?? [],
  );
  protected readonly materiales = computed(
    () => this.clase()?.materiales ?? this.curso()?.materiales ?? [],
  );
  protected readonly temarioHechos = computed(
    () => this.temario().filter((t) => t.hecho).length,
  );
  protected readonly progreso = computed(() => {
    const total = this.temario().length;
    return total ? Math.round((this.temarioHechos() / total) * 100) : 0;
  });

  protected readonly planesDeClase = computed<PlanClase[]>(() => {
    const ids = new Set<string>([
      this.routeId(),
      ...(this.curso()?.legacyClaseIds ?? []),
    ]);
    return this.planesStore
      .planes()
      .filter((p) => ids.has(p.claseId))
      .sort((a, b) => (a.semana ?? 99) - (b.semana ?? 99));
  });

  protected readonly tareasClassroom = computed<ClassroomTaskRef[]>(() => {
    const out: ClassroomTaskRef[] = [];
    for (const tp of this.temas()) {
      for (const it of tp.items) {
        if (it.itemType === 'courseWork') {
          out.push({
            id: it.id,
            title: it.title,
            maxPoints: it.maxPoints,
            state: it.state,
            alternateLink: it.alternateLink,
            associatedWithDeveloper: it.associatedWithDeveloper,
          });
        }
      }
    }
    return out;
  });

  protected readonly tabs = computed<SegmentedOption[]>(() => [
    {
      id: 'trabajo',
      label: 'Trabajo en clase',
      icon: 'check-square',
    },
    {
      id: 'novedades',
      label: 'Novedades',
      icon: 'alert',
    },
    {
      id: 'personas',
      label: 'Personas',
      icon: 'users',
    },
    {
      id: 'calificaciones',
      label: 'Calificaciones',
      icon: 'table',
    },
    {
      id: 'planes',
      label: 'Planes',
      icon: 'clipboard',
      count: this.planesDeClase().length,
    },
    {
      id: 'temario',
      label: 'Temario',
      icon: 'book',
      count: this.temario().length,
    },
    {
      id: 'resumen',
      label: 'Resumen',
      icon: 'layout',
    },
  ]);

  constructor() {
    effect(() => {
      const cur = this.curso();
      this.notaEdit = cur?.nota || this.clase()?.nota || '';
      if (cur?.classroomId) {
        void this.cargarTrabajo();
      }
    });
  }

  protected async cargarTrabajo(): Promise<void> {
    const cur = this.curso();
    if (!cur?.id || !cur.classroomId) return;
    this.cargandoWork.set(true);
    this.workError.set('');
    this.workNeedsReauth.set(false);
    try {
      const res = await firstValueFrom(
        this.http.get<ClassroomWorkResponse>(
          `/api/integrations/classroom/courses/${encodeURIComponent(cur.id)}/work/`,
          { withCredentials: true },
        ),
      );
      this.temas.set(res.temas ?? []);
      this.workAdvertencias.set(res.advertencias ?? []);
      this.workMissingScopes.set(res.missingScopes ?? []);
    } catch (err) {
      const httpErr = err as HttpErrorResponse;
      this.workError.set(
        httpErr.error?.detail ||
          'No se pudo obtener el trabajo en clase de Google Classroom.',
      );
      this.workNeedsReauth.set(
        Boolean(httpErr.error?.needsReauth || httpErr.status === 403),
      );
    } finally {
      this.cargandoWork.set(false);
    }
  }

  protected tipoTrabajoLabel(wt: string): string {
    if (wt === 'SHORT_ANSWER_QUESTION') return 'Pregunta corta';
    if (wt === 'MULTIPLE_CHOICE_QUESTION') return 'Pregunta opción múltiple';
    if (wt === 'ASSIGNMENT') return 'Tarea';
    return wt || 'Tarea';
  }

  protected attLabel(kind: WorkAttachment['kind']): string {
    switch (kind) {
      case 'drive': return 'Drive';
      case 'youtube': return 'YouTube';
      case 'form': return 'Formulario';
      default: return 'Enlace';
    }
  }

  protected reautorizar(): void {
    this.auth.iniciarLoginGoogle();
  }

  protected formatDueManagua(dueDate: string, dueTime?: string): string {
    return utcDueToManaguaDisplay(dueDate, dueTime);
  }

  private askConfirm(opts: {
    title: string;
    message: string;
    confirmLabel?: string;
    tone?: ConfirmTone;
  }): Promise<boolean> {
    this.confirmTitle.set(opts.title);
    this.confirmMessage.set(opts.message);
    this.confirmOkLabel.set(opts.confirmLabel ?? 'Confirmar');
    this.confirmTone.set(opts.tone ?? 'accent');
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

  protected abrirCrearWork(tipo: 'courseWork' | 'material'): void {
    this.workFormType.set(tipo);
    this.workEditId.set(null);
    this.workFormError.set('');
    this.wfTitle = '';
    this.wfDesc = '';
    this.wfTopicId = '';
    this.wfState = 'DRAFT';
    this.wfMaxPoints = 100;
    this.wfDueDate = '';
    this.wfDueTime = '23:59';
    this.wfAttachments = [];
    this.newAttKind = 'link';
    this.newAttUrl = '';
    this.workFormOpen.set(true);
  }

  protected abrirEditarWork(it: ClassroomWorkItem): void {
    this.itemActivo.set(null);
    this.workFormType.set(it.itemType);
    this.workEditId.set(it.id);
    this.workFormError.set('');
    this.wfTitle = it.title;
    this.wfDesc = it.description;
    this.wfTopicId = it.topicId;
    this.wfState = it.state === 'PUBLISHED' ? 'PUBLISHED' : 'DRAFT';
    this.wfMaxPoints = it.maxPoints ?? 100;
    const localDue = utcDueToManaguaInputs(it.dueDate, it.dueTime);
    this.wfDueDate = localDue.dueDate;
    this.wfDueTime = localDue.dueTime || '23:59';
    this.wfAttachments = [];
    this.workFormOpen.set(true);
  }

  protected agregarAdjuntoWf(): void {
    const url = this.newAttUrl.trim();
    if (!url) return;
    this.wfAttachments.push({ kind: this.newAttKind, url });
    this.newAttUrl = '';
  }

  protected async guardarWorkForm(): Promise<void> {
    const cur = this.curso();
    if (!cur?.id || !this.wfTitle.trim()) return;

    if (this.wfState === 'PUBLISHED') {
      const ok = await this.askConfirm({
        title: 'Publicar en Google Classroom',
        message: '¿Confirmas que deseas publicar este elemento en Google Classroom para todos los estudiantes?',
        confirmLabel: 'Publicar',
        tone: 'accent',
      });
      if (!ok) return;
    }

    this.guardandoWork.set(true);
    this.workFormError.set('');
    try {
      await this.auth.ensureCsrf();
      const body: Record<string, unknown> = {
        itemType: this.workFormType(),
        title: this.wfTitle.trim(),
        description: this.wfDesc.trim(),
        topicId: this.wfTopicId,
        state: this.wfState,
        confirmed: this.wfState === 'PUBLISHED',
      };
      if (this.workFormType() === 'courseWork') {
        body['maxPoints'] = this.wfMaxPoints;
        const utcDue = managuaInputsToUtc(this.wfDueDate, this.wfDueTime);
        body['dueDate'] = utcDue.dueDate;
        body['dueTime'] = utcDue.dueTime;
      }
      if (!this.workEditId()) {
        body['materials'] = this.wfAttachments;
        await firstValueFrom(
          this.http.post(
            `/api/integrations/classroom/courses/${encodeURIComponent(cur.id)}/work/create/`,
            body,
            { withCredentials: true },
          ),
        );
      } else {
        await firstValueFrom(
          this.http.patch(
            `/api/integrations/classroom/courses/${encodeURIComponent(cur.id)}/work/${this.workFormType()}/${encodeURIComponent(this.workEditId()!)}/`,
            body,
            { withCredentials: true },
          ),
        );
      }
      this.workFormOpen.set(false);
      await this.cargarTrabajo();
    } catch (err) {
      const httpErr = err as HttpErrorResponse;
      this.workFormError.set(
        httpErr.error?.detail || 'No se pudo guardar en Google Classroom.',
      );
    } finally {
      this.guardandoWork.set(false);
    }
  }

  protected async publicarWorkItem(it: ClassroomWorkItem): Promise<void> {
    const cur = this.curso();
    if (!cur?.id) return;
    const ok = await this.askConfirm({
      title: 'Publicar en Google Classroom',
      message: `¿Confirmas que deseas publicar "${it.title}" para todos los estudiantes?`,
      confirmLabel: 'Publicar',
      tone: 'accent',
    });
    if (!ok) return;
    this.guardandoWork.set(true);
    try {
      await this.auth.ensureCsrf();
      await firstValueFrom(
        this.http.patch(
          `/api/integrations/classroom/courses/${encodeURIComponent(cur.id)}/work/${it.itemType}/${encodeURIComponent(it.id)}/`,
          { state: 'PUBLISHED', confirmed: true },
          { withCredentials: true },
        ),
      );
      this.itemActivo.set(null);
      await this.cargarTrabajo();
    } catch (err) {
      const httpErr = err as HttpErrorResponse;
      this.workError.set(httpErr.error?.detail || 'No se pudo publicar.');
    } finally {
      this.guardandoWork.set(false);
    }
  }

  protected async eliminarWorkItem(it: ClassroomWorkItem): Promise<void> {
    const cur = this.curso();
    if (!cur?.id) return;
    const ok = await this.askConfirm({
      title: 'Eliminar en Google Classroom',
      message: `¿Eliminar "${it.title}" de Google Classroom? Esta acción no se puede deshacer.`,
      confirmLabel: 'Eliminar',
      tone: 'bad',
    });
    if (!ok) return;
    this.guardandoWork.set(true);
    try {
      await this.auth.ensureCsrf();
      await firstValueFrom(
        this.http.delete(
          `/api/integrations/classroom/courses/${encodeURIComponent(cur.id)}/work/${it.itemType}/${encodeURIComponent(it.id)}/?confirmed=true`,
          { withCredentials: true },
        ),
      );
      this.itemActivo.set(null);
      await this.cargarTrabajo();
    } catch (err) {
      const httpErr = err as HttpErrorResponse;
      this.workError.set(httpErr.error?.detail || 'No se pudo eliminar.');
    } finally {
      this.guardandoWork.set(false);
    }
  }

  protected abrirEditar(): void {
    const cur = this.curso();
    const cl = this.clase();
    this.editError.set('');
    this.editNombre = this.titulo();
    this.editGrupo = this.grupoLabel();
    this.editAula =
      cur?.aulaClassroom || (cl?.aula && cl.aula !== 'Sin aula' ? cl.aula : '') || '';
    this.editEncabezado = cur?.encabezadoClassroom || '';
    this.editCarrera = this.carreraLabel();
    this.editAnioAcademico = cur?.anioAcademico || cl?.anioAcademico || new Date().getFullYear();
    this.editDescripcion = cur?.descripcionClassroom || cur?.descripcion || cl?.descripcion || '';
    this.editSyncClassroom = Boolean(cur?.classroomId);
    this.editOpen.set(true);
  }

  protected async guardarEdicion(): Promise<void> {
    const cur = this.curso();
    const cl = this.clase();
    if (!this.editNombre.trim()) return;

    const sync = Boolean(cur?.classroomId && this.editSyncClassroom);
    if (sync) {
      const ok = await this.askConfirm({
        title: 'Actualizar en Google Classroom',
        message: '¿Confirmas que deseas actualizar la información de este curso en Google Classroom?',
        confirmLabel: 'Actualizar curso',
        tone: 'warn',
      });
      if (!ok) return;
    }

    this.guardandoEdit.set(true);
    this.editError.set('');
    try {
      if (cur) {
        await this.auth.ensureCsrf();
        await firstValueFrom(
          this.http.patch(
            `/api/integrations/classroom/courses/${encodeURIComponent(cur.id)}/`,
            {
              asignatura: this.editNombre.trim(),
              grupo: this.editGrupo.trim(),
              aulaClassroom: this.editAula.trim(),
              encabezadoClassroom: this.editEncabezado.trim(),
              descripcionClassroom: this.editDescripcion.trim(),
              descripcion: this.editEncabezado.trim() || this.editDescripcion.trim(),
              carrera: this.editCarrera.trim() || cur.carrera,
              anioAcademico: this.editAnioAcademico,
              syncToClassroom: sync,
              confirmed: sync,
            },
            { withCredentials: true },
          ),
        );
        await this.cursosStore.load();
      }
      if (cl) {
        await this.clasesStore.saveClase({
          ...cl,
          asignatura: this.editNombre.trim(),
          grupo: this.editGrupo.trim(),
          aula: this.editAula.trim() || cl.aula,
          carrera: this.editCarrera.trim() || cl.carrera,
          anioAcademico: this.editAnioAcademico,
          descripcion: this.editEncabezado.trim() || this.editDescripcion.trim(),
        });
      }
      this.editOpen.set(false);
    } catch (err) {
      const httpErr = err as HttpErrorResponse;
      this.editError.set(
        httpErr.error?.detail || 'No se pudo actualizar la información del curso.',
      );
    } finally {
      this.guardandoEdit.set(false);
    }
  }

  protected async toggleTema(temaId: string): Promise<void> {
    const cl = this.clase();
    if (cl) {
      await this.clasesStore.toggleTemaHecho(cl.id, temaId);
      return;
    }
    const cur = this.curso();
    if (!cur) return;
    const temario = cur.temario.map((t) =>
      t.id === temaId ? { ...t, hecho: !t.hecho } : t,
    );
    await this.cursosStore.saveCurso({ ...cur, temario });
  }

  protected async agregarTema(): Promise<void> {
    const titulo = this.nuevoTema.trim();
    if (!titulo) return;
    const cl = this.clase();
    if (cl) {
      await this.clasesStore.addTema(cl.id, titulo);
    } else if (this.curso()) {
      const cur = this.curso()!;
      await this.cursosStore.saveCurso({
        ...cur,
        temario: [...cur.temario, { id: `tp-${Date.now()}`, titulo, hecho: false }],
      });
    }
    this.nuevoTema = '';
  }

  protected async eliminarTema(temaId: string): Promise<void> {
    const cl = this.clase();
    if (cl) {
      await this.clasesStore.deleteTema(cl.id, temaId);
    } else if (this.curso()) {
      const cur = this.curso()!;
      await this.cursosStore.saveCurso({
        ...cur,
        temario: cur.temario.filter((t) => t.id !== temaId),
      });
    }
  }

  protected async guardarNota(): Promise<void> {
    const cl = this.clase();
    const cur = this.curso();
    if (cl && cl.nota !== this.notaEdit) {
      await this.clasesStore.saveClase({ ...cl, nota: this.notaEdit });
    } else if (cur && cur.nota !== this.notaEdit) {
      await this.cursosStore.saveCurso({ ...cur, nota: this.notaEdit });
    }
  }

  protected async agregarMaterial(): Promise<void> {
    const nombre = this.matNombre.trim();
    if (!nombre) return;
    const cl = this.clase();
    if (cl) {
      await this.clasesStore.addMaterial(cl.id, { tipo: this.matTipo, nombre });
    } else if (this.curso()) {
      const cur = this.curso()!;
      await this.cursosStore.saveCurso({
        ...cur,
        materiales: [
          ...cur.materiales,
          { id: `mat-${Date.now()}`, tipo: this.matTipo, nombre },
        ],
      });
    }
    this.matNombre = '';
  }

  protected async eliminarMaterial(matId: string): Promise<void> {
    const cl = this.clase();
    if (cl) {
      await this.clasesStore.deleteMaterial(cl.id, matId);
    } else if (this.curso()) {
      const cur = this.curso()!;
      await this.cursosStore.saveCurso({
        ...cur,
        materiales: cur.materiales.filter((m) => m.id !== matId),
      });
    }
  }
}
