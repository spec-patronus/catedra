import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import {
  AnioCarrera,
  CARRERAS_SUGERIDAS,
  Clase,
  cursoCoincideId,
  DIAS_LABEL,
  DiaSemana,
  EstadoPlan,
  formatAnioCarrera,
  formatPeriodoCorto,
  formatPeriodoLargo,
  ModalidadClase,
  PlanClase,
  REGIMEN_LABEL,
  REGIMENES_POR_MODALIDAD,
  RegimenClase,
  TipoMaterial,
} from '../../core/models';
import { ClasesStore } from '../../core/services/clases.store';
import { CursosStore } from '../../core/services/cursos.store';
import { PlanesStore } from '../../core/services/planes.store';
import { TareasStore } from '../../core/services/tareas.store';
import { ClassroomImportDialog } from './classroom-import-dialog';
import { ClassroomSyncBar } from './classroom-sync-bar';
import { CLASS_PALETTE } from '../../layout/tema.service';
import {
  UiCard,
  UiChip,
  UiDialog,
  UiDrawer,
  UiIcon,
  UiProgressRing,
  UiSegmented,
  UiStateBanner,
} from '../../shared/ui';

type FiltroClases = 'activas' | 'hoy' | 'favoritas' | 'pendientes' | 'historial';
type TabDetalle = 'plan' | 'tem' | 'tar' | 'res';
type AgruparPor = 'ninguno' | 'carrera' | 'periodo' | 'modalidad';

interface GrupoClases {
  key: string;
  title: string;
  subtitle: string;
  items: Clase[];
}

@Component({
  selector: 'app-clases',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    UiCard,
    UiChip,
    UiDialog,
    UiDrawer,
    UiIcon,
    UiProgressRing,
    UiSegmented,
    UiStateBanner,
    ClassroomImportDialog,
    ClassroomSyncBar,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="page-head">
      <div>
        <h1>Mis clases</h1>
        <p class="sub">
          Organizadas por año, cuatrimestre (diurna), trimestre (sabatino), carrera e historial
        </p>
      </div>
      <div class="head-actions">
        <button type="button" class="btn" (click)="importarClassroomAbierto.set(true)">
          <ui-icon name="download" [size]="16" />
          Importar de Classroom
        </button>
        <button type="button" class="btn primary" (click)="abrirNueva()">
          <ui-icon name="plus" [size]="16" />
          Nueva clase
        </button>
      </div>
    </header>

    <section class="summary-strip" aria-label="Resumen académico">
      <div class="sum-pill">
        <ui-icon name="book" tone="accent" [size]="15" />
        <strong>{{ activasCount() }}</strong>
        <span>activas</span>
      </div>
      <div class="sum-pill">
        <ui-icon name="calendar" tone="accent" [size]="15" />
        <strong>{{ countModalidad('Presencial') }}</strong>
        <span>diurna · cuatrimestre</span>
      </div>
      <div class="sum-pill">
        <ui-icon name="compass" tone="accent2" [size]="15" />
        <strong>{{ countModalidad('Semipresencial') }}</strong>
        <span>sabatino · trimestre</span>
      </div>
      <div class="sum-pill">
        <ui-icon name="library" tone="muted" [size]="15" />
        <strong>{{ clasesStore.historial().length }}</strong>
        <span>en historial</span>
      </div>
    </section>

    <app-classroom-sync-bar (openImport)="importarClassroomAbierto.set(true)" />

    <!-- Primary navigation bar -->
    <section class="nav-toolbar" aria-label="Navegación y filtros de clases">
      <div class="nav-top">
        <ui-segmented
          [options]="filtros"
          [value]="filtro()"
          ariaLabel="Filtrar clases"
          (changed)="filtro.set($any($event))"
        />

        <div class="nav-right">
          <div class="search-box">
            <ui-icon name="search" tone="muted" [size]="14" />
            <input
              class="search-input"
              [value]="busqueda()"
              (input)="busqueda.set($any($event.target).value)"
              placeholder="Buscar clase, grupo, carrera…"
              aria-label="Buscar clases"
            />
          </div>

          <button
            type="button"
            class="btn sm"
            [class.primary]="filtrosAbiertos()"
            (click)="filtrosAbiertos.set(!filtrosAbiertos())"
            [attr.aria-expanded]="filtrosAbiertos()"
          >
            <ui-icon name="sliders" [size]="14" />
            Filtros
            @if (activeFiltersCount() > 0) {
              <span class="filter-badge">{{ activeFiltersCount() }}</span>
            }
          </button>

          <button
            type="button"
            class="btn sm"
            (click)="vista.set(vista() === 'grid' ? 'list' : 'grid')"
            [attr.title]="vista() === 'grid' ? 'Cambiar a vista lista' : 'Cambiar a vista tarjetas'"
          >
            <ui-icon [name]="vista() === 'grid' ? 'layout' : 'grid'" [size]="14" />
            {{ vista() === 'grid' ? 'Lista' : 'Tarjetas' }}
          </button>
        </div>
      </div>

      @if (filtrosAbiertos()) {
        <div class="filters-drawer">
          <label class="flt-lbl">
            Modalidad
            <select
              class="field-input"
              [value]="modalidadFiltro()"
              (change)="onModalidadFiltroChange($any($event.target).value)"
            >
              <option value="todas">Todas</option>
              <option value="Presencial">Diurna (Cuatrimestre)</option>
              <option value="Semipresencial">Semipresencial (Sabatino)</option>
            </select>
          </label>
          <label class="flt-lbl">
            Año académico
            <select
              class="field-input"
              [value]="anioFiltro()"
              (change)="anioFiltro.set($any($event.target).value)"
            >
              <option value="todos">Todos</option>
              @for (a of clasesStore.aniosAcademicos(); track a) {
                <option [value]="a">{{ a }}</option>
              }
            </select>
          </label>
          <label class="flt-lbl">
            Período
            <select
              class="field-input"
              [value]="regimenFiltro()"
              (change)="regimenFiltro.set($any($event.target).value)"
            >
              <option value="todos">Todos</option>
              @for (r of regimenesFiltroOpciones(); track r) {
                <option [value]="r">{{ regimenLabel(r) }}</option>
              }
            </select>
          </label>
          <label class="flt-lbl">
            Carrera
            <select
              class="field-input"
              [value]="carreraFiltro()"
              (change)="carreraFiltro.set($any($event.target).value)"
            >
              <option value="todas">Todas</option>
              @for (car of clasesStore.carreras(); track car) {
                <option [value]="car">{{ car }}</option>
              }
            </select>
          </label>
          <label class="flt-lbl">
            Año carrera
            <select
              class="field-input"
              [value]="anioCarreraFiltro()"
              (change)="anioCarreraFiltro.set($any($event.target).value)"
            >
              <option value="todos">Todos</option>
              @for (ac of aniosCarrera; track ac) {
                <option [value]="ac">{{ ac }}.º año</option>
              }
            </select>
          </label>
          <label class="flt-lbl">
            Agrupar por
            <select
              class="field-input"
              [value]="agruparPor()"
              (change)="agruparPor.set($any($event.target).value)"
            >
              <option value="carrera">Carrera y año</option>
              <option value="periodo">Período académico</option>
              <option value="modalidad">Modalidad</option>
              <option value="ninguno">Sin agrupar</option>
            </select>
          </label>
          <label class="flt-lbl">
            Ordenar por
            <select
              class="field-input"
              [value]="orden()"
              (change)="orden.set($any($event.target).value)"
            >
              <option value="horario">Día y horario</option>
              <option value="nombre">Nombre (A–Z)</option>
              <option value="progreso">Mayor avance</option>
              <option value="anio">Año más reciente</option>
            </select>
          </label>
          @if (activeFiltersCount() > 0) {
            <div class="flt-actions">
              <button type="button" class="btn sm ghost" (click)="limpiarFiltros()">
                <ui-icon name="rotate-ccw" [size]="13" />
                Limpiar
              </button>
            </div>
          }
        </div>
      }
    </section>

    @if (clasesStore.loading()) {
      <ui-state-banner
        kind="loading"
        title="Cargando clases"
        message="Obteniendo asignaturas y temarios desde IndexedDB…"
      />
    } @else if (grupos().length === 0) {
      <ui-state-banner
        kind="empty"
        icon="book"
        title="Sin resultados"
        message="No se encontraron clases con los filtros actuales."
      >
        <button type="button" class="btn sm" (click)="limpiarFiltros()">Limpiar filtros</button>
      </ui-state-banner>
    } @else {
      @for (g of grupos(); track g.key) {
        <section class="grupo-sec">
          @if (agruparPor() !== 'ninguno') {
            <div class="grupo-head">
              <div class="grupo-title-wrap">
                <span class="grupo-dot" aria-hidden="true"></span>
                <h2>{{ g.title }}</h2>
              </div>
              <span class="grupo-meta">{{ g.subtitle }}</span>
            </div>
          }

          <div [class]="vista() === 'grid' ? 'clases-grid' : 'clases-list'">
            @for (c of g.items; track c.id) {
              @if (vista() === 'grid') {
                <ui-card [accentColor]="c.color" [interactive]="true">
                  <div card-header class="card-head">
                    <div class="card-head-main">
                      <div class="card-badges">
                        <span class="hc-pill">{{ periodoCorto(c) }}</span>
                        <span class="hc-pill soft">
                          {{ c.modalidad === 'Semipresencial' ? 'Sabatino' : 'Diurna' }}
                        </span>
                        @if (c.archivada) {
                          <span class="hc-pill hist">Historial</span>
                        }
                      </div>
                      <h3>{{ c.asignatura }}</h3>
                      <div class="head-meta">
                        <ui-icon name="calendar" [size]="12" />
                        <span>{{ ubicacionCorta(c) }}</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      class="star-btn"
                      [class.fav]="c.favorita"
                      (click)="clasesStore.toggleFavorita(c.id)"
                      [attr.aria-label]="c.favorita ? 'Quitar de favoritas' : 'Marcar favorita'"
                      [attr.title]="c.favorita ? 'Favorita' : 'Marcar favorita'"
                    >
                      <ui-icon name="star" [size]="15" [filled]="c.favorita" />
                    </button>
                  </div>

                  <div class="career-strip">
                    <ui-icon name="compass" tone="accent" [size]="13" />
                    <span>{{ c.carrera || 'General' }}</span>
                    <span class="sep">·</span>
                    <strong>{{ anioCarreraLabel(c.anioCarrera) }}</strong>
                  </div>

                  <div class="progress-block">
                    <ui-progress-ring [value]="clasesStore.progresoClase(c)" [color]="c.color" [size]="50" />
                    <div class="progress-info">
                      <span class="topic-kicker">Tema actual</span>
                      <strong class="topic">{{ c.temaActual || 'Sin tema actual' }}</strong>
                      <p class="desc">{{ c.descripcion || 'Sin descripción registrada.' }}</p>
                    </div>
                  </div>

                  <div class="metrics-row">
                    <div class="metric">
                      <strong>{{ temasHechos(c) }}/{{ c.temario.length }}</strong>
                      <span>Temas</span>
                    </div>
                    <div class="metric">
                      <strong>{{ c.materiales.length }}</strong>
                      <span>{{ c.materiales.length === 1 ? 'Material' : 'Materiales' }}</span>
                    </div>
                    <div class="metric" [class.has-warn]="pendientesClase(c.id) > 0">
                      <strong>{{ pendientesClase(c.id) }}</strong>
                      <span>{{ pendientesClase(c.id) === 1 ? 'Pendiente' : 'Pendientes' }}</span>
                    </div>
                  </div>

                  <div class="card-actions">
                    <a class="btn sm primary" [routerLink]="['/proyector']" [queryParams]="{ claseId: c.id }">
                      <ui-icon name="play" [size]="13" />
                      Dar clase
                    </a>
                    <a class="btn sm" [routerLink]="['/planificacion/planes']" [queryParams]="{ claseId: c.id }">
                      Planificar
                    </a>
                    <a class="btn sm ghost" [routerLink]="['/clases', c.id]">
                      Gestionar →
                    </a>
                  </div>
                </ui-card>
              } @else {
                <ui-card [flush]="true" [interactive]="true">
                  <div class="list-row">
                    <div class="list-accent" [style.background]="c.color"></div>
                    <div class="list-main">
                      <div class="list-top">
                        <strong>{{ c.asignatura }}</strong>
                        <ui-chip tone="accent">{{ periodoCorto(c) }}</ui-chip>
                        <ui-chip>{{ c.modalidad === 'Semipresencial' ? 'Sabatino' : 'Diurna' }}</ui-chip>
                        @if (pendientesClase(c.id) > 0) {
                          <ui-chip tone="warn">{{ pendientesClase(c.id) }} pend.</ui-chip>
                        }
                      </div>
                      <small>
                        {{ ubicacionCorta(c) }} · {{ c.carrera || 'General' }} ({{ anioCarreraLabel(c.anioCarrera) }})
                      </small>
                    </div>
                    <div class="list-prog">
                      <span class="tabular">{{ clasesStore.progresoClase(c) }}%</span>
                      <div class="h-track"><span [style.width.%]="clasesStore.progresoClase(c)" [style.background]="c.color"></span></div>
                    </div>
                    <div class="list-actions">
                      <a class="btn sm primary" [routerLink]="['/proyector']" [queryParams]="{ claseId: c.id }">Dar clase</a>
                      <a class="btn sm" [routerLink]="['/planificacion/planes']" [queryParams]="{ claseId: c.id }">Planificar</a>
                      <a class="btn sm ghost" [routerLink]="['/clases', c.id]">Gestionar</a>
                    </div>
                  </div>
                </ui-card>
              }
            }
          </div>
        </section>
      }
    }

    <ui-drawer
      [open]="!!claseDetalle()"
      [title]="claseDetalle()?.asignatura ?? ''"
      [subtitle]="
        claseDetalle()
          ? periodoLargo(claseDetalle()!) + ' · ' + (claseDetalle()!.carrera || 'General') + ' · ' + anioCarreraLabel(claseDetalle()!.anioCarrera)
          : ''
      "
      (closed)="claseDetalleId.set(null)"
    >
      @if (claseDetalle(); as c) {
        <div class="drawer-nav">
          <ui-segmented
            [options]="tabs"
            [value]="tabDetalle()"
            ariaLabel="Secciones de la clase"
            (changed)="tabDetalle.set($any($event))"
          />
        </div>

        @switch (tabDetalle()) {
          @case ('plan') {
            <div class="drawer-sec">
              <div class="drawer-actions" style="justify-content: space-between; align-items: center;">
                <span class="mu-text" style="margin: 0">Cada semana tiene su plan y sus propios recursos</span>
                <a class="btn sm primary" [routerLink]="['/planificacion/planes']" [queryParams]="{ claseId: c.id }">
                  <ui-icon name="plus" [size]="13" />
                  Nuevo plan
                </a>
              </div>

              <div class="items-col">
                @for (pl of planesDeClase(c.id); track pl.id; let idx = $index) {
                  <div class="plan-link-card">
                    <div class="plc-head">
                      <div class="plc-title">
                        <ui-chip tone="accent">Semana {{ pl.semana ?? idx + 1 }}</ui-chip>
                        <strong>{{ pl.unidadTitulo }}</strong>
                      </div>
                      <div class="plc-badges">
                        <ui-chip [tone]="estadoPlanTone(pl.estado)">{{ pl.estado }}</ui-chip>
                        <ui-chip [tone]="semaforoTone(planesStore.semaforoPlazo(pl))">
                          {{ semaforoLabel(planesStore.semaforoPlazo(pl)) }}
                        </ui-chip>
                      </div>
                    </div>

                    <small class="mu-text">
                      {{ pl.fechaDesde || 'Sin fecha inicio' }} – {{ pl.fechaHasta || 'Sin fecha fin' }} · {{ pl.modalidad }} · {{ pl.regimen }}
                    </small>

                    <div class="plc-res-box">
                      <div class="plc-res-head">
                        <span>Recursos de la Semana {{ pl.semana ?? idx + 1 }}</span>
                        <strong>{{ pl.materiales?.length ?? 0 }}</strong>
                      </div>

                      @if ((pl.materiales?.length ?? 0) > 0) {
                        <div class="plc-res-list">
                          @for (m of pl.materiales; track m.id) {
                            <div class="plc-res-item">
                              <ui-chip tone="accent">{{ m.tipo }}</ui-chip>
                              <span class="item-title">{{ m.nombre }}</span>
                              <button
                                type="button"
                                class="btn sm ghost"
                                (click)="quitarMaterialPlan(pl, m.id)"
                                aria-label="Quitar recurso de la semana"
                              >
                                <ui-icon name="x" [size]="13" />
                              </button>
                            </div>
                          }
                        </div>
                      } @else {
                        <small class="mu-text">Sin recursos asignados aún a esta semana.</small>
                      }

                      <div class="add-row">
                        <select #pmTipo class="field-input" style="max-width: 82px" aria-label="Tipo de recurso">
                          <option value="PDF">PDF</option>
                          <option value="PPT">PPT</option>
                          <option value="DOC">DOC</option>
                          <option value="XLS">XLS</option>
                          <option value="VID">VID</option>
                          <option value="IMG">IMG</option>
                          <option value="LINK">LINK</option>
                        </select>
                        <input
                          #pmInput
                          class="field-input"
                          placeholder="Agregar recurso a esta semana..."
                          (keydown.enter)="agregarMaterialPlan(pl, pmTipo.value, pmInput)"
                        />
                        <button
                          type="button"
                          class="btn sm"
                          (click)="agregarMaterialPlan(pl, pmTipo.value, pmInput)"
                          aria-label="Agregar recurso"
                        >
                          <ui-icon name="plus" [size]="14" />
                        </button>
                      </div>
                    </div>

                    <div class="plc-actions">
                      <a
                        class="btn sm primary"
                        [routerLink]="['/proyector']"
                        [queryParams]="{ claseId: c.id, planId: pl.id }"
                      >
                        <ui-icon name="play" [size]="13" />
                        Impartir / Proyectar
                      </a>
                      <a
                        class="btn sm"
                        [routerLink]="['/planificacion/planes']"
                        [queryParams]="{ planId: pl.id }"
                      >
                        <ui-icon name="clipboard" [size]="13" />
                        Editar plan
                      </a>
                    </div>
                  </div>
                } @empty {
                  <ui-state-banner
                    kind="empty"
                    icon="clipboard"
                    title="Sin planes semanales"
                    message="Crea el primer plan semanal de esta clase para organizar sus semanas y recursos."
                  >
                    <a class="btn sm primary" [routerLink]="['/planificacion/planes']" [queryParams]="{ claseId: c.id }">
                      Crear plan semanal
                    </a>
                  </ui-state-banner>
                }
              </div>
            </div>
          }
          @case ('res') {
            <div class="drawer-sec">
              <div class="res-top">
                <ui-progress-ring [value]="clasesStore.progresoClase(c)" [color]="c.color" [size]="64" />
                <div>
                  <strong>{{ c.temaActual || '—' }}</strong>
                  <p class="mu-text">{{ ubicacionCorta(c) }}</p>
                  <p class="mu-text">{{ c.descripcion }}</p>
                </div>
              </div>

              <label class="field-lbl">
                Notas rápidas de la clase
                <textarea class="field-input" rows="3" [value]="c.nota" (input)="guardarNota(c, $any($event.target).value)" placeholder="Anotaciones, acuerdos o recordatorios..."></textarea>
              </label>

              <div class="base-docs">
                <div class="plc-res-head">
                  <span>Documentos base de toda la asignatura</span>
                  <strong>{{ c.materiales.length }}</strong>
                </div>
                <div class="add-row">
                  <select #matTipo class="field-input" style="max-width: 82px">
                    <option value="PDF">PDF</option><option value="PPT">PPT</option><option value="DOC">DOC</option>
                    <option value="XLS">XLS</option><option value="VID">VID</option><option value="LINK">LINK</option><option value="IMG">IMG</option>
                  </select>
                  <input #matInput class="field-input" placeholder="Sílabus, libro guía o enlace general..." (keydown.enter)="agregarMaterial(c.id, matTipo.value, matInput)" />
                  <button type="button" class="btn primary sm" (click)="agregarMaterial(c.id, matTipo.value, matInput)">+</button>
                </div>
                <div class="items-col">
                  @for (m of c.materiales; track m.id) {
                    <div class="item-row">
                      <ui-chip tone="accent">{{ m.tipo }}</ui-chip>
                      <span class="item-title">{{ m.nombre }}</span>
                      <a
                        class="btn sm"
                        [routerLink]="['/proyector']"
                        [queryParams]="{ claseId: c.id }"
                        title="Abrir en proyector"
                      >
                        <ui-icon name="presentation" [size]="13" />
                      </a>
                      <button type="button" class="btn sm ghost" (click)="clasesStore.deleteMaterial(c.id, m.id)" aria-label="Eliminar material"><ui-icon name="x" [size]="14" /></button>
                    </div>
                  }
                </div>
              </div>
            </div>
          }
          @case ('tem') {
            <div class="drawer-sec">
              <div class="add-row">
                <input #temaInput class="field-input" placeholder="Nuevo tema..." (keydown.enter)="agregarTema(c.id, temaInput)" />
                <button type="button" class="btn primary sm" (click)="agregarTema(c.id, temaInput)">Agregar</button>
              </div>
              <div class="items-col">
                @for (t of c.temario; track t.id) {
                  <div class="item-row" [class.is-cur]="t.actual">
                    <input type="checkbox" [checked]="t.hecho" (change)="clasesStore.toggleTemaHecho(c.id, t.id)" />
                    <span class="item-title" [class.done]="t.hecho">{{ t.titulo }}</span>
                    <button type="button" class="btn sm ghost" (click)="clasesStore.setTemaActual(c.id, t.id)">Actual</button>
                    <button type="button" class="btn sm ghost" (click)="clasesStore.deleteTema(c.id, t.id)" aria-label="Eliminar tema"><ui-icon name="x" [size]="14" /></button>
                  </div>
                }
              </div>
            </div>
          }
          @case ('tar') {
            <div class="drawer-sec">
              <div class="add-row">
                <input #tarInput class="field-input" placeholder="Nueva tarea rápida..." (keydown.enter)="agregarTareaRapida(c.id, tarInput)" />
                <button type="button" class="btn primary sm" (click)="agregarTareaRapida(c.id, tarInput)">Agregar</button>
              </div>
              <div class="items-col">
                @for (t of tareasDeClase(c.id); track t.id) {
                  <div class="item-row">
                    <input type="checkbox" [checked]="t.completada" (change)="tareasStore.toggleCompletada(t.id)" />
                    <span class="item-title" [class.done]="t.completada">{{ t.titulo }}</span>
                    <ui-chip [tone]="t.prioridad === 'alta' ? 'bad' : 'neutral'">{{ t.fechaEntrega || 'Sin fecha' }}</ui-chip>
                  </div>
                } @empty {
                  <p class="empty">Sin tareas asociadas a esta clase.</p>
                }
              </div>
            </div>
          }
        }
      }
    </ui-drawer>

    <ui-dialog [open]="nuevaAbierta()" title="Nueva clase" (closed)="nuevaAbierta.set(false)">
      <form class="dialog-form" [formGroup]="nuevaForm" (ngSubmit)="crearClase()">
        <label class="field-lbl">Asignatura<input class="field-input" formControlName="asignatura" placeholder="Ej. Termodinámica" /></label>
        <div class="row-2">
          <label class="field-lbl">Carrera
            <input class="field-input" formControlName="carrera" list="carreras-ulsa" placeholder="Ej. Ing. Mecánica" />
            <datalist id="carreras-ulsa">@for (car of carrerasSugeridas; track car) { <option [value]="car"></option> }</datalist>
          </label>
          <label class="field-lbl">Año de la carrera
            <select class="field-input" formControlName="anioCarrera">@for (ac of aniosCarrera; track ac) { <option [value]="ac">{{ ac }}.º año</option> }</select>
          </label>
        </div>
        <div class="row-2">
          <label class="field-lbl">Modalidad
            <select class="field-input" formControlName="modalidad" (change)="onNuevaModalidadChange()">
              <option value="Presencial">Diurna (Lun–Vie · Cuatrimestre)</option>
              <option value="Semipresencial">Semipresencial (Sabatino · Trimestre)</option>
            </select>
          </label>
          <label class="field-lbl">{{ nuevaForm.controls.modalidad.value === 'Semipresencial' ? 'Trimestre' : 'Cuatrimestre' }}
            <select class="field-input" formControlName="regimen">@for (r of regimenesFormOpciones(); track r) { <option [value]="r">{{ regimenLabel(r) }}</option> }</select>
          </label>
        </div>
        <div class="row-2">
          <label class="field-lbl">Año académico<input class="field-input" type="number" formControlName="anioAcademico" min="2020" max="2035" /></label>
          <label class="field-lbl">Grupo<input class="field-input" formControlName="grupo" placeholder="Ej. IM-2B" /></label>
        </div>
        <div class="row-2">
          <label class="field-lbl">Día
            <select class="field-input" formControlName="dia">@for (d of diasFormOpciones(); track d) { <option [value]="d">{{ diaNombre(d) }}</option> }</select>
          </label>
          <label class="field-lbl">Horario<input class="field-input" formControlName="horario" placeholder="08:00–09:40" /></label>
        </div>
        <div class="row-2">
          <label class="field-lbl">Aula<input class="field-input" formControlName="aula" placeholder="Ej. B-102" /></label>
          <label class="field-lbl">Tema inicial<input class="field-input" formControlName="temaActual" placeholder="Ej. Primera ley" /></label>
        </div>
        <div class="dialog-foot">
          <button type="button" class="btn" (click)="nuevaAbierta.set(false)">Cancelar</button>
          <button type="submit" class="btn primary" [disabled]="nuevaForm.invalid">Guardar clase</button>
        </div>
      </form>
    </ui-dialog>

    <app-classroom-import-dialog
      [open]="importarClassroomAbierto()"
      (closed)="importarClassroomAbierto.set(false)"
    />
  `,
  styles: `
    .page-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 14px;
      h1 { margin: 0; font-size: clamp(22px, 2.3vw, 26px); font-weight: 700; }
      .sub { margin: 2px 0 0; color: var(--mu); font-size: 13px; }
    }
    .head-actions { display: flex; gap: 8px; }
    .summary-strip { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 14px; }
    .sum-pill {
      display: inline-flex; align-items: center; gap: 6px; padding: 6px 12px; border-radius: var(--r-full);
      background: var(--pn); border: 1px solid var(--ln); box-shadow: var(--neu-shadow-sm); font-size: 12.5px; color: var(--mu);
      strong { color: var(--ink); font-variant-numeric: tabular-nums; }
    }
    .nav-toolbar { display: flex; flex-direction: column; gap: 10px; margin-bottom: 18px; }
    .nav-top { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; }
    .nav-right { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
    .search-box {
      display: flex; align-items: center; gap: 7px; padding: 0 10px; height: 34px; border-radius: 9px;
      background: var(--surface-input); border: 1.5px solid color-mix(in srgb, var(--ac) 26%, var(--ln)); box-shadow: var(--neu-shadow-inset);
      &:focus-within { border-color: var(--ac); background: var(--pn); }
    }
    .search-input { border: 0; background: transparent; outline: none; font-size: 12.5px; width: min(210px, 52vw); color: var(--ink); }
    .filter-badge {
      display: inline-flex; align-items: center; justify-content: center; min-width: 17px; height: 17px; padding: 0 5px;
      border-radius: var(--r-full); background: rgba(255, 255, 255, 0.25); font-size: 11px; font-weight: 700;
    }
    .filters-drawer {
      display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 155px), 1fr)); gap: 10px;
      padding: 12px; border-radius: var(--r); background: var(--pn); border: 1px solid var(--ln); box-shadow: var(--neu-shadow-sm);
    }
    .flt-lbl { display: flex; flex-direction: column; gap: 4px; font-size: 11.5px; font-weight: 600; color: var(--mu); }
    .flt-actions { display: flex; align-items: flex-end; }
    .grupo-sec { margin-bottom: 24px; }
    .grupo-head {
      display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap;
      margin-bottom: 12px; padding-bottom: 7px; border-bottom: 1px solid var(--ln);
      h2 { margin: 0; font-size: 15.5px; font-weight: 700; }
    }
    .grupo-title-wrap { display: flex; align-items: center; gap: 8px; }
    .grupo-dot { width: 8px; height: 8px; border-radius: 50%; background: var(--ac); }
    .grupo-meta { font-size: 12px; color: var(--mu); }
    .clases-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 305px), 1fr)); gap: var(--grid-gap); align-items: stretch; }
    .clases-list { display: flex; flex-direction: column; gap: 10px; }
    .card-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 8px; min-height: 76px; }
    .card-head-main { min-width: 0; flex: 1;
      h3 { margin: 6px 0 3px; font-size: 17.5px; line-height: 1.2; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    }
    .head-meta { display: flex; align-items: center; gap: 5px; font-size: 11.5px; opacity: 0.92;
      span { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    }
    .card-badges { display: flex; flex-wrap: wrap; gap: 4px; }
    .hc-pill {
      display: inline-flex; align-items: center; padding: 2px 8px; border-radius: var(--r-full);
      background: rgba(255, 255, 255, 0.22); font-size: 11px; font-weight: 600; color: #fff;
      &.soft { background: rgba(15, 27, 36, 0.28); }
      &.hist { background: #1f2937; color: #f8fafc; }
    }
    .star-btn {
      display: grid; place-items: center; flex: none; background: rgba(255, 255, 255, 0.2);
      border: 0; color: #fff; width: 30px; height: 30px; border-radius: 50%; cursor: pointer;
      &.fav { background: #ffd166; color: #0f1b24; }
    }
    .career-strip {
      display: flex; align-items: center; gap: 6px; padding: 6px 9px; margin-bottom: 12px;
      border-radius: 8px; background: var(--surface-base); border: 1px solid var(--ln);
      font-size: 11.5px; color: var(--mu); white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
      strong { color: var(--ink); font-weight: 600; }
      .sep { opacity: 0.55; }
    }
    .progress-block { display: flex; align-items: center; gap: 12px; margin-bottom: 12px; }
    .progress-info { min-width: 0; flex: 1; }
    .topic-kicker { display: block; font-size: 10.5px; text-transform: uppercase; letter-spacing: 0.05em; color: var(--mu); font-weight: 600; }
    .topic { display: block; font-size: 13.5px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .desc { margin: 2px 0 0; font-size: 12px; color: var(--mu); min-height: 2.8em; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
    .metrics-row {
      display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; padding: 8px 0;
      margin-bottom: 12px; border-top: 1px solid var(--ln); border-bottom: 1px solid var(--ln);
    }
    .metric {
      display: flex; flex-direction: column; align-items: center; line-height: 1.15;
      strong { font-size: 14px; font-variant-numeric: tabular-nums; color: var(--ink); }
      span { font-size: 11px; color: var(--mu); }
      &.has-warn strong { color: var(--warn); }
    }
    .card-actions { display: flex; gap: 6px; flex-wrap: wrap; align-items: center; margin-top: auto;
      .ghost { margin-left: auto; }
    }
    .list-row { display: flex; align-items: center; gap: 14px; padding: 12px 14px 12px 0; overflow: hidden; flex-wrap: wrap; }
    .list-accent { width: 5px; align-self: stretch; min-height: 44px; flex: none; }
    .list-main { flex: 1; min-width: 200px; small { display: block; font-size: 12px; color: var(--mu); margin-top: 2px; } }
    .list-top { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
    .list-prog { display: flex; align-items: center; gap: 8px; min-width: 110px; }
    .h-track { flex: 1; height: 6px; border-radius: var(--r-full); background: var(--gr); overflow: hidden; span { display: block; height: 100%; border-radius: inherit; } }
    .tabular { font-size: 12px; font-weight: 700; font-variant-numeric: tabular-nums; color: var(--mu); }
    .list-actions { display: flex; gap: 6px; flex-wrap: wrap; }
    .drawer-tabs { display: flex; gap: 4px; border-bottom: 1px solid var(--ln); margin-bottom: 14px; overflow-x: auto; }
    .tab-btn { border: 0; background: transparent; color: var(--mu); padding: 8px 12px; cursor: pointer; font-weight: 500; border-bottom: 2px solid transparent; white-space: nowrap;
      &.active { color: var(--ac); border-bottom-color: var(--ac); font-weight: 600; }
    }
    .drawer-sec { display: flex; flex-direction: column; gap: 12px; }
    .res-top { display: flex; gap: 12px; align-items: center; }
    .mu-text { color: var(--mu); font-size: 12.5px; margin: 2px 0 0; }
    .field-lbl { display: flex; flex-direction: column; gap: 4px; font-size: 12.5px; color: var(--mu); }
    .drawer-actions, .add-row, .swatches { display: flex; gap: 8px; flex-wrap: wrap; }
    .items-col { display: flex; flex-direction: column; gap: 6px; }
    .item-row { display: flex; align-items: center; gap: 8px; padding: 7px 10px; border-radius: 9px; background: var(--surface-elev); border: 1px solid var(--ln); &.is-cur { border-color: var(--ac); background: color-mix(in srgb, var(--ac) 10%, var(--surface-elev)); } }
    .item-title { flex: 1; font-size: 13.5px; &.done { text-decoration: line-through; color: var(--mu); } }
    .drawer-nav { margin-bottom: 14px; }
    .base-docs { display: flex; flex-direction: column; gap: 8px; padding-top: 10px; border-top: 1px solid var(--ln); }
    .plc-res-box { display: flex; flex-direction: column; gap: 7px; padding: 10px; border-radius: 10px; background: var(--pn); border: 1px solid var(--ln); }
    .plc-res-head { display: flex; align-items: center; justify-content: space-between; font-size: 11.5px; font-weight: 700; color: var(--mu); text-transform: uppercase; letter-spacing: 0.04em; }
    .plc-res-list { display: flex; flex-direction: column; gap: 5px; }
    .plc-res-item { display: flex; align-items: center; gap: 7px; padding: 5px 7px; border-radius: 8px; background: var(--surface-elev); border: 1px solid var(--ln); }
    .linked-box { display: flex; flex-direction: column; gap: 8px; padding-top: 6px; border-top: 1px solid var(--ln); }
    .linked-row { display: flex; align-items: center; gap: 10px; padding: 9px 10px; border-radius: var(--r); background: var(--surface-elev); border: 1px solid var(--ln); }
    .linked-text { flex: 1; min-width: 0; display: flex; flex-direction: column; strong { font-size: 13px; } small { font-size: 11.5px; color: var(--mu); } }
    .plan-link-card { display: flex; flex-direction: column; gap: 8px; padding: 12px; border-radius: var(--r); background: var(--surface-elev); border: 1.5px solid var(--ln); box-shadow: var(--neu-shadow-sm); }
    .plc-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 6px; strong { font-size: 13.5px; } }
    .plc-title { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; min-width: 0; }
    .plc-res { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 2px; }
    .plc-badges { display: flex; flex-wrap: wrap; gap: 4px; }
    .plc-actions { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 4px; }
    .swatch { width: 28px; height: 28px; border-radius: 50%; border: 2px solid transparent; cursor: pointer; &.active { outline: 2px solid var(--ink); outline-offset: 2px; } }
    .dialog-form { display: flex; flex-direction: column; gap: 10px; }
    .row-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
    @media (max-width: 640px) { .row-2 { grid-template-columns: 1fr; } .search-input { width: 140px; } }
    .dialog-foot { display: flex; justify-content: flex-end; gap: 8px; margin-top: 6px; }
    .empty { margin: 0; color: var(--mu); font-size: 13px; }
  `,
})
export class ClasesPage {
  protected readonly clasesStore = inject(ClasesStore);
  protected readonly cursosStore = inject(CursosStore);
  protected readonly planesStore = inject(PlanesStore);
  protected readonly tareasStore = inject(TareasStore);
  private readonly fb = inject(FormBuilder);

  protected readonly filtro = signal<FiltroClases>('activas');
  protected readonly filtrosAbiertos = signal(false);
  protected readonly modalidadFiltro = signal<'todas' | ModalidadClase>('todas');
  protected readonly anioFiltro = signal<string>('todos');
  protected readonly regimenFiltro = signal<string>('todos');
  protected readonly carreraFiltro = signal<string>('todas');
  protected readonly anioCarreraFiltro = signal<string>('todos');
  protected readonly agruparPor = signal<AgruparPor>('carrera');
  protected readonly orden = signal<'horario' | 'nombre' | 'progreso' | 'anio'>('horario');
  protected readonly vista = signal<'grid' | 'list'>('grid');
  protected readonly busqueda = signal('');
  protected readonly claseDetalleId = signal<string | null>(null);
  protected readonly tabDetalle = signal<TabDetalle>('plan');
  protected readonly nuevaAbierta = signal(false);
  protected readonly importarClassroomAbierto = signal(false);

  protected readonly palette = CLASS_PALETTE;
  protected readonly carrerasSugeridas = CARRERAS_SUGERIDAS;
  protected readonly aniosCarrera: readonly AnioCarrera[] = [1, 2, 3, 4, 5];

  protected readonly filtros: { id: FiltroClases; label: string }[] = [
    { id: 'activas', label: 'Activas' },
    { id: 'hoy', label: 'Hoy' },
    { id: 'favoritas', label: 'Favoritas' },
    { id: 'pendientes', label: 'Con pendientes' },
    { id: 'historial', label: 'Historial' },
  ];

  protected readonly tabs: { id: TabDetalle; label: string }[] = [
    { id: 'plan', label: 'Planes' },
    { id: 'tem', label: 'Temario' },
    { id: 'tar', label: 'Tareas' },
    { id: 'res', label: 'Resumen' },
  ];

  protected readonly activeFiltersCount = computed(() => {
    let n = 0;
    if (this.modalidadFiltro() !== 'todas') n++;
    if (this.anioFiltro() !== 'todos') n++;
    if (this.regimenFiltro() !== 'todos') n++;
    if (this.carreraFiltro() !== 'todas') n++;
    if (this.anioCarreraFiltro() !== 'todos') n++;
    return n;
  });

  protected readonly nuevaForm = this.fb.nonNullable.group({
    asignatura: ['', Validators.required],
    carrera: ['Ing. Mecánica', Validators.required],
    anioCarrera: [1 as AnioCarrera],
    modalidad: ['Presencial' as ModalidadClase],
    regimen: ['IC' as RegimenClase],
    anioAcademico: [new Date().getFullYear(), Validators.required],
    grupo: ['', Validators.required],
    aula: ['', Validators.required],
    dia: [1 as DiaSemana],
    horario: ['08:00–09:40', Validators.required],
    temaActual: [''],
  });

  protected readonly regimenesFiltroOpciones = computed<readonly RegimenClase[]>(() => {
    const mod = this.modalidadFiltro();
    if (mod === 'Presencial') return REGIMENES_POR_MODALIDAD.Presencial;
    if (mod === 'Semipresencial') return REGIMENES_POR_MODALIDAD.Semipresencial;
    return [...REGIMENES_POR_MODALIDAD.Presencial, ...REGIMENES_POR_MODALIDAD.Semipresencial];
  });

  protected readonly regimenesFormOpciones = computed<readonly RegimenClase[]>(() =>
    REGIMENES_POR_MODALIDAD[this.nuevaForm.controls.modalidad.value],
  );

  protected readonly diasFormOpciones = computed<readonly DiaSemana[]>(() =>
    this.nuevaForm.controls.modalidad.value === 'Semipresencial' ? [6] : [1, 2, 3, 4, 5],
  );

  /** Combina Clases con horario + Cursos sin bloque horario (ej. importados de Classroom). */
  protected readonly todasClases = computed<Clase[]>(() => {
    const clases = this.clasesStore.clases();
    const cursos = this.cursosStore.cursos();
    const sinClase = cursos.filter((cur) => !clases.some((cl) => cursoCoincideId(cur, cl.id)));
      const adaptadas: Clase[] = sinClase.map((cur) => ({
      id: cur.id,
      dia: 1,
      horario: 'Sin horario',
      asignatura: cur.asignatura,
      grupo: cur.grupo || '',
      aula: cur.aulaClassroom || 'Sin aula',
      temaActual: cur.temaActual || '',
      descripcion: cur.descripcion || cur.encabezadoClassroom || cur.descripcionClassroom || '',
      color: cur.color || '#1B5E42',
      favorita: cur.favorita,
      archivada: cur.archivada,
      nota: cur.nota || '',
      custom: cur.custom,
      temario: cur.temario ?? [],
      materiales: cur.materiales ?? [],
      syllabusId: cur.syllabusId,
      anioAcademico: cur.anioAcademico,
      modalidad: cur.modalidad,
      regimen: cur.regimen,
      carrera: cur.carrera,
      anioCarrera: cur.anioCarrera,
    }));
    return [...clases, ...adaptadas];
  });

  protected readonly activasCount = computed(
    () => this.todasClases().filter((c) => !c.archivada).length,
  );

  protected readonly claseDetalle = computed(() => {
    const id = this.claseDetalleId();
    return id ? (this.todasClases().find((c) => c.id === id) ?? null) : null;
  });

  protected readonly filtradas = computed(() => {
    const f = this.filtro();
    const mod = this.modalidadFiltro();
    const anio = this.anioFiltro();
    const reg = this.regimenFiltro();
    const car = this.carreraFiltro();
    const ac = this.anioCarreraFiltro();
    const q = this.busqueda().trim().toLowerCase();
    const ord = this.orden();
    const hoy = new Date().getDay();

    const list = this.todasClases().filter((c) => {
      if (f === 'historial') {
        if (!c.archivada) return false;
      } else if (c.archivada) {
        return false;
      }
      if (f === 'hoy' && c.dia !== hoy) return false;
      if (f === 'favoritas' && !c.favorita) return false;
      if (f === 'pendientes' && this.pendientesClase(c.id) === 0) return false;
      if (mod !== 'todas' && c.modalidad !== mod) return false;
      if (anio !== 'todos' && String(c.anioAcademico) !== anio) return false;
      if (reg !== 'todos' && c.regimen !== reg) return false;
      if (car !== 'todas' && c.carrera !== car) return false;
      if (ac !== 'todos' && String(c.anioCarrera) !== ac) return false;
      if (
        q &&
        !c.asignatura.toLowerCase().includes(q) &&
        !c.grupo.toLowerCase().includes(q) &&
        !c.aula.toLowerCase().includes(q) &&
        !(c.carrera ?? '').toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (ord === 'nombre') return a.asignatura.localeCompare(b.asignatura);
      if (ord === 'progreso')
        return this.clasesStore.progresoClase(b) - this.clasesStore.progresoClase(a);
      if (ord === 'anio') return (b.anioAcademico ?? 0) - (a.anioAcademico ?? 0);
      return a.dia - b.dia || a.horario.localeCompare(b.horario);
    });
  });

  protected readonly grupos = computed<GrupoClases[]>(() => {
    const items = this.filtradas();
    if (!items.length) return [];
    const mode = this.agruparPor();
    if (mode === 'ninguno') return [{ key: 'all', title: '', subtitle: '', items }];

    const map = new Map<string, { title: string; subtitle: string; items: Clase[] }>();
    for (const c of items) {
      let key = '';
      let title = '';
      let subtitle = '';
      if (mode === 'carrera') {
        const car = c.carrera || 'General';
        key = `${car}|${c.anioCarrera ?? 0}`;
        title = `${car} · ${formatAnioCarrera(c.anioCarrera)}`;
        subtitle = c.modalidad === 'Semipresencial' ? 'Sabatino / Trimestre' : 'Diurna / Cuatrimestre';
      } else if (mode === 'periodo') {
        key = `${c.anioAcademico ?? 0}|${c.regimen ?? 'IC'}`;
        title = formatPeriodoLargo(c);
        subtitle = c.modalidad === 'Semipresencial' ? 'Semipresencial (Sábado)' : 'Diurna (Lun–Vie)';
      } else {
        key = c.modalidad ?? 'Presencial';
        title = key === 'Semipresencial' ? 'Semipresencial (Sabatino · Trimestre)' : 'Diurna (Lun–Vie · Cuatrimestre)';
        subtitle = 'Régimen ULSA';
      }
      const existing = map.get(key);
      if (existing) existing.items.push(c);
      else map.set(key, { title, subtitle, items: [c] });
    }

    return [...map.entries()]
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([key, val]) => ({
        key,
        title: val.title,
        subtitle: `${val.items.length} ${val.items.length === 1 ? 'clase' : 'clases'} · ${val.subtitle}`,
        items: val.items,
      }));
  });

  protected temasHechos(c: Clase): number {
    return c.temario.filter((t) => t.hecho).length;
  }
  protected countModalidad(mod: ModalidadClase): number {
    return this.todasClases().filter((c) => !c.archivada && c.modalidad === mod).length;
  }
  protected diaNombre(d: DiaSemana): string { return DIAS_LABEL[d]; }
  protected ubicacionCorta(c: Clase): string {
    const parts: string[] = [];
    if (c.horario && c.horario !== 'Sin horario') {
      parts.push(`${DIAS_LABEL[c.dia]} · ${c.horario}`);
    } else {
      parts.push('Sin horario');
    }
    if (c.grupo) parts.push(c.grupo);
    if (c.aula && c.aula !== 'Sin aula') parts.push(`Aula ${c.aula}`);
    return parts.join(' · ');
  }
  protected regimenLabel(r: RegimenClase): string { return REGIMEN_LABEL[r]; }
  protected anioCarreraLabel(a?: AnioCarrera): string { return formatAnioCarrera(a); }
  protected periodoCorto(c: Clase): string { return formatPeriodoCorto(c); }
  protected periodoLargo(c: Clase): string { return formatPeriodoLargo(c); }
  protected onModalidadFiltroChange(val: string): void {
    this.modalidadFiltro.set(val as 'todas' | ModalidadClase);
    this.regimenFiltro.set('todos');
  }
  protected limpiarFiltros(): void {
    this.modalidadFiltro.set('todas');
    this.anioFiltro.set('todos');
    this.regimenFiltro.set('todos');
    this.carreraFiltro.set('todas');
    this.anioCarreraFiltro.set('todos');
    this.busqueda.set('');
  }
  protected abrirNueva(): void { this.nuevaAbierta.set(true); }
  protected onNuevaModalidadChange(): void {
    const mod = this.nuevaForm.controls.modalidad.value;
    if (mod === 'Semipresencial') {
      this.nuevaForm.controls.regimen.setValue('IT');
      this.nuevaForm.controls.dia.setValue(6);
    } else {
      this.nuevaForm.controls.regimen.setValue('IC');
      this.nuevaForm.controls.dia.setValue(1);
    }
  }
  protected pendientesClase(claseId: string): number {
    return this.tareasStore.pendientes().filter((t) => t.claseId === claseId).length;
  }
  protected tareasDeClase(claseId: string) {
    return this.tareasStore.tareas().filter((t) => t.claseId === claseId);
  }
  protected planesDeClase(claseId: string): PlanClase[] {
    return this.planesStore
      .planes()
      .filter((p) => p.claseId === claseId)
      .sort((a, b) => (a.semana ?? 99) - (b.semana ?? 99));
  }
  protected estadoPlanTone(estado: EstadoPlan): 'ok' | 'accent' | 'neutral' {
    if (estado === 'entregado') return 'ok';
    if (estado === 'listo') return 'accent';
    return 'neutral';
  }
  protected semaforoTone(s: 'ok' | 'warn' | 'bad' | 'none'): 'ok' | 'warn' | 'bad' | 'neutral' {
    return s === 'none' ? 'neutral' : s;
  }
  protected semaforoLabel(s: 'ok' | 'warn' | 'bad' | 'none'): string {
    if (s === 'bad') return '< 24 h';
    if (s === 'warn') return '< 48 h';
    if (s === 'ok') return 'En plazo';
    return 'Sin fecha';
  }
  protected abrirDetalle(c: Clase): void {
    this.claseDetalleId.set(c.id);
    this.tabDetalle.set('plan');
  }
  protected async agregarMaterialPlan(
    p: PlanClase,
    tipo: string,
    input: HTMLInputElement,
  ): Promise<void> {
    const nombre = input.value.trim();
    if (!nombre) return;
    await this.planesStore.savePlan({
      ...p,
      materiales: [...(p.materiales ?? []), { id: `pm-${Date.now()}`, tipo: tipo as TipoMaterial, nombre }],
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
  protected async guardarNota(c: Clase, nota: string): Promise<void> {
    await this.clasesStore.saveClase({ ...c, nota });
  }
  protected async agregarTema(claseId: string, input: HTMLInputElement): Promise<void> {
    if (!input.value.trim()) return;
    await this.clasesStore.addTema(claseId, input.value);
    input.value = '';
  }
  protected async agregarTareaRapida(claseId: string, input: HTMLInputElement): Promise<void> {
    if (!input.value.trim()) return;
    await this.tareasStore.saveTarea({
      id: `tar-${Date.now()}`,
      claseId,
      titulo: input.value.trim(),
      fechaEntrega: '',
      tipo: 'Tarea',
      prioridad: 'media',
      completada: false,
    });
    input.value = '';
  }
  protected async agregarMaterial(claseId: string, tipo: string, input: HTMLInputElement): Promise<void> {
    if (!input.value.trim()) return;
    await this.clasesStore.addMaterial(claseId, { tipo: tipo as TipoMaterial, nombre: input.value.trim() });
    input.value = '';
  }
  protected async cambiarColor(c: Clase, color: string): Promise<void> {
    await this.clasesStore.saveClase({ ...c, color });
  }
  protected async eliminarClase(id: string): Promise<void> {
    await this.clasesStore.deleteClase(id);
    this.claseDetalleId.set(null);
  }
  protected async crearClase(): Promise<void> {
    if (this.nuevaForm.invalid) return;
    const v = this.nuevaForm.getRawValue();
    const dia = Number(v.dia) as DiaSemana;
    const anioCarrera = Number(v.anioCarrera) as AnioCarrera;
    const anioAcademico = Number(v.anioAcademico) || new Date().getFullYear();
    const nueva: Clase = {
      id: `${v.asignatura}|${v.grupo}|${dia}|${v.horario}|${Date.now()}`,
      dia,
      horario: v.horario.trim(),
      asignatura: v.asignatura.trim(),
      grupo: v.grupo.trim(),
      aula: v.aula.trim(),
      carrera: v.carrera.trim(),
      anioCarrera,
      anioAcademico,
      modalidad: v.modalidad,
      regimen: v.regimen,
      temaActual: v.temaActual.trim() || 'Introducción',
      descripcion: '',
      color: CLASS_PALETTE[this.clasesStore.clases().length % CLASS_PALETTE.length],
      favorita: false,
      archivada: false,
      nota: '',
      custom: true,
      temario: v.temaActual.trim()
        ? [{ id: 'tp-1', titulo: v.temaActual.trim(), hecho: false, actual: true }]
        : [],
      materiales: [],
    };
    await this.clasesStore.saveClase(nueva);
    this.nuevaAbierta.set(false);
    this.nuevaForm.reset({
      asignatura: '',
      carrera: v.carrera,
      anioCarrera,
      modalidad: v.modalidad,
      regimen: v.regimen,
      anioAcademico,
      grupo: '',
      aula: '',
      dia,
      horario: '08:00–09:40',
      temaActual: '',
    });
  }
}
