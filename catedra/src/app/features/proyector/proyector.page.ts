import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {
  formatAnioCarrera,
  formatPeriodoCorto,
  MaterialItem,
} from '../../core/models';
import { ClasesStore } from '../../core/services/clases.store';
import { LabLogicService, UnitCategory } from '../../core/services/lab-logic.service';
import { MathEngineService } from '../../core/services/math-engine.service';
import { PlanesStore } from '../../core/services/planes.store';
import { GeogebraGrapher } from '../../shared/components/geogebra-grapher/geogebra-grapher';
import { IconName, UiChip, UiDrawer, UiIcon } from '../../shared/ui';

type BoardTool = 'none' | 'dot' | 'trail' | 'pen' | 'erase';
type OpenMenu = 'none' | 'files' | 'tools' | 'video' | 'calc' | 'view';
type CalcMode = 's' | 'c' | 'b' | 'h' | 'u' | 'g';

const TOOL_META: Record<BoardTool, { label: string; icon: IconName }> = {
  none: { label: 'Cursor', icon: 'cursor' },
  dot: { label: 'Láser', icon: 'laser' },
  trail: { label: 'Rastro', icon: 'trail' },
  pen: { label: 'Pluma', icon: 'pen' },
  erase: { label: 'Borrar', icon: 'eraser' },
};

const CALC_MODES: readonly { id: CalcMode; label: string; icon: IconName }[] = [
  { id: 's', label: 'Sencilla', icon: 'calculator' },
  { id: 'c', label: 'Científica', icon: 'flask' },
  { id: 'b', label: 'Binaria', icon: 'binary' },
  { id: 'h', label: 'Hexadecimal', icon: 'hash' },
  { id: 'u', label: 'Conversión de unidades', icon: 'ruler' },
  { id: 'g', label: 'Gráfica 1D / 2D / 3D', icon: 'chart-line' },
];

@Component({
  selector: 'app-proyector',
  imports: [RouterLink, UiChip, UiDrawer, UiIcon, GeogebraGrapher],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './proyector.page.scss',
  host: {
    '(document:click)': 'onDocumentClick()',
    '(document:keydown.escape)': 'openMenu.set("none")',
  },
  template: `
    <div class="proj-page">
      <section class="proj-shell-head" aria-label="Contexto de la sesión">
        <div class="proj-top-row">
          <div class="proj-meta">
            <div class="proj-title-row">
              <h1>{{ claseActiva()?.asignatura ?? 'Proyector' }}</h1>
              @if (claseActiva(); as c) {
                <ui-chip tone="accent">{{ periodoCorto(c) }}</ui-chip>
                <ui-chip>{{ c.modalidad === 'Semipresencial' ? 'Sabatino' : 'Diurna' }}</ui-chip>
              }
              @if (planActivo(); as p) {
                <ui-chip tone="ok">Semana {{ p.semana ?? 1 }}</ui-chip>
              }
            </div>
            @if (claseActiva(); as c) {
              <p class="lead">
                {{ c.carrera || 'General' }} ({{ anioLabel(c.anioCarrera) }}) · Grupo {{ c.grupo }} · Aula {{ c.aula }} · {{ c.horario }}
              </p>
            }
          </div>

          <div class="proj-quick-actions">
            <button type="button" class="btn sm" (click)="guiaAbierta.set(true)">
              <ui-icon name="clipboard" [size]="14" />
              Guía
              @if (planActivo()) {
                <span class="btn-badge">{{ fasesHechasCount() }}/{{ totalFasesPlan() }}</span>
              }
            </button>
            @if (planActivo(); as p) {
              <a
                class="btn sm"
                [routerLink]="['/planificacion/planes']"
                [queryParams]="{ planId: p.id }"
              >
                <ui-icon name="file" [size]="14" />
                Editar plan
              </a>
            } @else if (claseActiva(); as c) {
              <a
                class="btn sm primary"
                [routerLink]="['/planificacion/planes']"
                [queryParams]="{ claseId: c.id }"
              >
                <ui-icon name="plus" [size]="14" />
                Crear plan
              </a>
            }
            <a class="btn sm ghost" routerLink="/clases">
              <ui-icon name="book" [size]="14" />
              Mis clases
            </a>
          </div>
        </div>

        <div class="proj-selectors">
          <label class="sel-lbl">
            <span>Asignatura / Clase</span>
            <select
              class="field-input"
              [value]="claseActiva()?.id ?? ''"
              (change)="onClaseChange($any($event.target).value)"
            >
              @for (c of clasesStore.activas(); track c.id) {
                <option [value]="c.id">
                  {{ c.asignatura }} ({{ c.grupo }}) · {{ periodoCorto(c) }}
                  @if (countPlanesClase(c.id) > 0) {
                    · {{ countPlanesClase(c.id) }} {{ countPlanesClase(c.id) === 1 ? 'plan' : 'planes' }}
                  }
                </option>
              }
            </select>
          </label>

          <label class="sel-lbl">
            <span>Plan semanal ({{ planesDeClase().length }})</span>
            <select
              class="field-input"
              [value]="planActivo()?.id ?? ''"
              (change)="onPlanChange($any($event.target).value)"
              [disabled]="planesDeClase().length === 0"
            >
              @if (planesDeClase().length === 0) {
                <option value="">Sin planes creados para esta clase</option>
              } @else {
                <option value="">Solo documentos base (sin semana)</option>
                @for (p of planesDeClase(); track p.id; let idx = $index) {
                  <option [value]="p.id">
                    Semana {{ p.semana ?? idx + 1 }} · {{ p.unidadTitulo }} ({{ p.materiales?.length ?? 0 }} rec.)
                  </option>
                }
              }
            </select>
          </label>

          <div class="sel-summary" aria-label="Recursos disponibles">
            <ui-icon name="folder" tone="accent" [size]="15" />
            <div>
              <strong>{{ materialesDisponibles().length - 1 }}</strong>
              <small>
                {{ planActivo() ? 'recursos (' + (planActivo()!.materiales?.length ?? 0) + ' de la semana)' : 'documentos base' }}
              </small>
            </div>
          </div>
        </div>
      </section>

      <div id="sbox" #stageBox [class.nobar]="barraOculta()">
        @if (barraArriba()) {
          <div class="pb-host top">
            <div class="pb top">
              <div class="pbr">
                <div class="mn" (click)="$event.stopPropagation()">
                  <button
                    type="button"
                    class="mb acc"
                    (click)="toggleMenu('files')"
                    title="Archivos proyectables"
                  >
                    <ui-icon name="folder" [size]="15" />
                    <span>{{ materialActivo().tipo }} · {{ materialActivo().nombre }}</span>
                  </button>
                  @if (openMenu() === 'files') {
                    <div class="md">
                      @for (m of materialesDisponibles(); track m.id) {
                        <button
                          type="button"
                          class="md-item"
                          [class.active]="materialIdx() === $index"
                          (click)="selectMaterial($index)"
                        >
                          <ui-chip [tone]="m.origen === 'plan' ? 'ok' : m.origen === 'clase' ? 'accent' : 'neutral'">
                            {{ m.tipo }}
                          </ui-chip>
                          <div class="md-mat-txt">
                            <span>{{ m.nombre }}</span>
                            @if (m.origenLabel) {
                              <small>{{ m.origenLabel }}</small>
                            }
                          </div>
                        </button>
                      }
                    </div>
                  }
                </div>

                <div class="mn" (click)="$event.stopPropagation()">
                  <button
                    type="button"
                    class="mb"
                    (click)="toggleMenu('tools')"
                    title="Herramientas de pizarra"
                  >
                    <ui-icon [name]="toolIcon()" [size]="15" />
                    <span>{{ toolLabel() }}</span>
                  </button>
                  @if (openMenu() === 'tools') {
                    <div class="md">
                      @for (t of toolsList; track t) {
                        <button
                          type="button"
                          class="md-item"
                          [class.active]="tool() === t"
                          (click)="selectTool(t)"
                        >
                          <ui-icon [name]="toolMeta[t].icon" [size]="15" />
                          <span>{{ toolMeta[t].label }}</span>
                        </button>
                      }
                      <div class="md-sep"></div>
                      <label class="md-row">
                        <span>Color de pluma</span>
                        <input
                          type="color"
                          [value]="penColor()"
                          (input)="penColor.set($any($event.target).value)"
                        />
                      </label>
                      <label class="md-row">
                        <span>Grosor ({{ penWidth() }} px)</span>
                        <input
                          type="range"
                          min="1"
                          max="12"
                          [value]="penWidth()"
                          (input)="penWidth.set(+$any($event.target).value)"
                        />
                      </label>
                      <button type="button" class="md-item danger-txt" (click)="limpiarPizarra()">
                        <ui-icon name="trash" [size]="15" />
                        <span>Limpiar pizarra</span>
                      </button>
                    </div>
                  }
                </div>

                <span class="pbs">
                  <button type="button" class="pb-icon-btn" (click)="prevPage()" title="Atrás">
                    <ui-icon name="chevron-left" [size]="16" />
                  </button>
                  <span class="pb-page">{{ navLabel() }}</span>
                  <button type="button" class="pb-icon-btn" (click)="nextPage()" title="Adelante">
                    <ui-icon name="chevron-right" [size]="16" />
                  </button>
                </span>

                @if (materialActivo().tipo === 'VID') {
                  <span class="pbs video-bar">
                    <button
                      type="button"
                      class="pb-icon-btn"
                      (click)="togglePlay()"
                      title="Reproducir / pausar"
                    >
                      <ui-icon [name]="vidPlaying() ? 'pause' : 'play'" [size]="15" />
                    </button>
                    <button
                      type="button"
                      class="pb-icon-btn"
                      (click)="stopVideo()"
                      title="Detener"
                    >
                      <ui-icon name="stop" [size]="15" />
                    </button>
                    <input
                      type="range"
                      min="0"
                      max="30"
                      step="0.5"
                      [value]="vidTime()"
                      (input)="vidTime.set(+$any($event.target).value)"
                      aria-label="Progreso de video"
                    />
                    <span class="pb-time">{{ formatTime(vidTime()) }} / 0:30</span>
                    <div class="mn inline" (click)="$event.stopPropagation()">
                      <button type="button" class="mb" (click)="toggleMenu('video')">
                        <ui-icon name="sliders" [size]="14" />
                        <span>Video</span>
                      </button>
                      @if (openMenu() === 'video') {
                        <div class="md">
                          <button
                            type="button"
                            class="md-item"
                            (click)="vidTime.set(Math.max(0, vidTime() - 10))"
                          >
                            <ui-icon name="rewind" [size]="15" />
                            <span>Atrás 10 s</span>
                          </button>
                          <button
                            type="button"
                            class="md-item"
                            (click)="vidTime.set(Math.min(30, vidTime() + 10))"
                          >
                            <ui-icon name="fast-forward" [size]="15" />
                            <span>Adelante 10 s</span>
                          </button>
                          <label class="md-row">
                            <span>Velocidad</span>
                            <select
                              class="field-input sm-sel"
                              [value]="vidRate()"
                              (change)="vidRate.set(+$any($event.target).value)"
                            >
                              <option [value]="0.5">0.5×</option>
                              <option [value]="1">1×</option>
                              <option [value]="1.5">1.5×</option>
                              <option [value]="2">2×</option>
                            </select>
                          </label>
                          <button type="button" class="md-item" (click)="vidMuted.set(!vidMuted())">
                            <ui-icon [name]="vidMuted() ? 'volume-x' : 'volume'" [size]="15" />
                            <span>{{ vidMuted() ? 'Activar audio' : 'Silencio' }}</span>
                          </button>
                          <label class="md-row">
                            <span>Volumen</span>
                            <input
                              type="range"
                              min="0"
                              max="1"
                              step="0.05"
                              [value]="vidVol()"
                              (input)="vidVol.set(+$any($event.target).value)"
                            />
                          </label>
                          <button type="button" class="md-item" (click)="vidLoop.set(!vidLoop())">
                            <ui-icon name="repeat" [size]="15" />
                            <span>{{ vidLoop() ? 'Repetir: Sí' : 'Repetir: No' }}</span>
                          </button>
                        </div>
                      }
                    </div>
                  </span>
                }

                <span class="pbs grow"></span>

                <div class="mn r" (click)="$event.stopPropagation()">
                  <button
                    type="button"
                    class="mb p"
                    (click)="toggleMenu('calc')"
                    title="Calculadora y graficadora GeoGebra"
                  >
                    <ui-icon name="calculator" [size]="15" />
                    <span>Calculadora</span>
                  </button>
                  @if (openMenu() === 'calc') {
                    <div class="md">
                      @for (cm of calcModes; track cm.id) {
                        <button
                          type="button"
                          class="md-item"
                          [class.active]="calcAbierta() && calcMode() === cm.id"
                          (click)="openCalc(cm.id)"
                        >
                          <ui-icon [name]="cm.icon" [size]="15" />
                          <span>{{ cm.label }}</span>
                        </button>
                      }
                    </div>
                  }
                </div>

                <div class="mn r" (click)="$event.stopPropagation()">
                  <button type="button" class="mb" (click)="toggleMenu('view')">
                    <ui-icon name="layout" [size]="15" />
                    <span>Ver</span>
                  </button>
                  @if (openMenu() === 'view') {
                    <div class="md">
                      @if (materialActivo().tipo === 'PDF') {
                        <button
                          type="button"
                          class="md-item"
                          (click)="docZoom.set(Math.max(0.7, +(docZoom() - 0.1).toFixed(2)))"
                        >
                          <ui-icon name="zoom-out" [size]="15" />
                          <span>Reducir texto</span>
                        </button>
                        <button
                          type="button"
                          class="md-item"
                          (click)="docZoom.set(Math.min(1.6, +(docZoom() + 0.1).toFixed(2)))"
                        >
                          <ui-icon name="zoom-in" [size]="15" />
                          <span>Aumentar texto</span>
                        </button>
                        <div class="md-sep"></div>
                      }
                      <button
                        type="button"
                        class="md-item"
                        (click)="barraArriba.set(!barraArriba()); openMenu.set('none')"
                      >
                        <ui-icon name="arrow-up-down" [size]="15" />
                        <span>Barra arriba / abajo</span>
                      </button>
                      <button
                        type="button"
                        class="md-item"
                        (click)="guiaAbierta.set(true); openMenu.set('none')"
                      >
                        <ui-icon name="clipboard" [size]="15" />
                        <span>Abrir guía de clase</span>
                      </button>
                      <button
                        type="button"
                        class="md-item"
                        (click)="barraOculta.set(true); openMenu.set('none')"
                      >
                        <ui-icon name="chevron-down" [size]="15" />
                        <span>Ocultar barra</span>
                      </button>
                    </div>
                  }
                </div>

                <span class="pbs no-border">
                  <button
                    type="button"
                    class="pb-icon-btn"
                    (click)="toggleFullscreen()"
                    title="Pantalla completa"
                  >
                    <ui-icon name="maximize" [size]="15" />
                    <span>Completa</span>
                  </button>
                </span>
              </div>
            </div>
          </div>
        }

        <div class="stage" id="stage">
          <span class="badge">
            <ui-icon name="laser" [size]="13" />
            Proyectando
          </span>

          <div class="slide" [style.font-size.em]="docZoom()">
            @if (materialActivo(); as mat) {
              @if (mat.tipo === 'PIZ') {
                <div class="blank-board">
                  <p class="piz-hint">Pizarra en blanco — elige Pluma, Láser o Rastro en la barra</p>
                </div>
              } @else if (mat.tipo === 'VID') {
                <div class="vid-screen">
                  <h3>{{ mat.nombre }}</h3>
                  <div class="vid-status">
                    {{ vidPlaying() ? 'Reproduciendo' : 'En pausa' }} · {{ formatTime(vidTime()) }} /
                    0:30 · {{ vidRate() }}×
                  </div>
                  <button type="button" class="btn primary" (click)="togglePlay()">
                    <ui-icon [name]="vidPlaying() ? 'pause' : 'play'" [size]="16" />
                    {{ vidPlaying() ? 'Pausar' : 'Reproducir' }}
                  </button>
                </div>
              } @else {
                <div class="slide-card">
                  <div class="slide-top">
                    <ui-chip tone="accent">{{ mat.tipo }}</ui-chip>
                    <strong>{{ mat.nombre }}</strong>
                    <span class="slide-page">Página {{ pagina() }} de {{ totalPaginas() }}</span>
                  </div>
                  <h4>{{ claseActiva()?.temaActual }}</h4>
                  <p>{{ claseActiva()?.descripcion }}</p>
                  <div class="fm">
                    @if (claseActiva()?.asignatura === 'Matemática I') {
                      A · x = b &nbsp;|&nbsp; d/dx [f(g(x))] = f′(g(x)) · g′(x)
                    } @else {
                      {{ claseActiva()?.asignatura }} — {{ claseActiva()?.grupo }}
                    }
                  </div>
                </div>
              }
            }
          </div>

          <canvas
            #penCanvas
            class="overlay-canvas"
            [style.pointer-events]="tool() === 'pen' || tool() === 'erase' ? 'auto' : 'none'"
            (pointerdown)="onPenDown($event)"
            (pointermove)="onPenMove($event)"
            (pointerup)="onPenUp()"
          ></canvas>
          <canvas
            #fxCanvas
            class="overlay-canvas"
            [style.pointer-events]="tool() === 'dot' || tool() === 'trail' ? 'auto' : 'none'"
            (pointermove)="onFxMove($event)"
            (pointerleave)="clearFx()"
          ></canvas>

          @if (calcAbierta()) {
            <div id="cxv">
              <div class="cx-head">
                <div class="cx-modes">
                  @for (cm of calcModes; track cm.id) {
                    <button
                      type="button"
                      class="btn sm"
                      [class.primary]="calcMode() === cm.id"
                      (click)="calcMode.set(cm.id)"
                    >
                      <ui-icon [name]="cm.icon" [size]="14" />
                      {{ cm.label }}
                    </button>
                  }
                </div>
                <span class="spacer"></span>
                <button
                  type="button"
                  class="btn sm danger"
                  (click)="calcAbierta.set(false)"
                  title="Cerrar calculadora / graficadora"
                >
                  <ui-icon name="x" [size]="15" />
                  Cerrar
                </button>
              </div>

              <div class="cx-body">
                @if (calcMode() === 'g') {
                  <app-geogebra-grapher [compact]="true" initialMode="2d" />
                } @else if (calcMode() === 'u') {
                  <div class="calc-card">
                    <strong>Conversión de unidades</strong>
                    <select
                      class="field-input"
                      [value]="unitCat()"
                      (change)="onCatChange($any($event.target).value)"
                    >
                      @for (cat of unitCats; track cat) {
                        <option [value]="cat">{{ cat }}</option>
                      }
                    </select>
                    <input
                      class="field-input"
                      type="number"
                      [value]="unitVal()"
                      (input)="unitVal.set(+$any($event.target).value)"
                    />
                    <div class="u-row">
                      <select
                        class="field-input"
                        [value]="unitFrom()"
                        (change)="unitFrom.set($any($event.target).value)"
                      >
                        @for (u of currentUnits(); track u) {
                          <option [value]="u">{{ u }}</option>
                        }
                      </select>
                      <span>→</span>
                      <select
                        class="field-input"
                        [value]="unitTo()"
                        (change)="unitTo.set($any($event.target).value)"
                      >
                        @for (u of currentUnits(); track u) {
                          <option [value]="u">{{ u }}</option>
                        }
                      </select>
                    </div>
                    <div class="cx-res">{{ convertedVal().toFixed(4) }} {{ unitTo() }}</div>
                  </div>
                } @else {
                  <div class="calc-card">
                    <strong>{{ calcModeLabel() }}</strong>
                    <input
                      class="field-input mono"
                      [value]="calcExpr()"
                      (input)="calcExpr.set($any($event.target).value)"
                      placeholder="Ej. sin(pi/4) + 2^3"
                    />
                    @if (calcMode() === 'b' || calcMode() === 'h') {
                      <div class="cx-res">{{ calcBaseResult() }}</div>
                    } @else {
                      <div class="cx-res">{{ calcResult() ?? '—' }}</div>
                    }
                    <div class="kg">
                      @for (k of calcKeys; track k) {
                        <button type="button" class="btn sm" (click)="appendKey(k)">{{ k }}</button>
                      }
                    </div>
                  </div>
                }
              </div>
            </div>
          }

          <button
            type="button"
            id="pbh"
            class="btn sm"
            (click)="barraOculta.set(false)"
          >
            <ui-icon name="chevron-up" [size]="15" />
            Barra
          </button>
        </div>

        @if (!barraArriba()) {
          <div class="pb-host">
            <div class="pb">
              <div class="pbr">
                <div class="mn" (click)="$event.stopPropagation()">
                  <button
                    type="button"
                    class="mb acc"
                    (click)="toggleMenu('files')"
                    title="Archivos proyectables"
                  >
                    <ui-icon name="folder" [size]="15" />
                    <span>{{ materialActivo().tipo }} · {{ materialActivo().nombre }}</span>
                  </button>
                  @if (openMenu() === 'files') {
                    <div class="md">
                      @for (m of materialesDisponibles(); track m.id) {
                        <button
                          type="button"
                          class="md-item"
                          [class.active]="materialIdx() === $index"
                          (click)="selectMaterial($index)"
                        >
                          <ui-chip [tone]="m.origen === 'plan' ? 'ok' : m.origen === 'clase' ? 'accent' : 'neutral'">
                            {{ m.tipo }}
                          </ui-chip>
                          <div class="md-mat-txt">
                            <span>{{ m.nombre }}</span>
                            @if (m.origenLabel) {
                              <small>{{ m.origenLabel }}</small>
                            }
                          </div>
                        </button>
                      }
                    </div>
                  }
                </div>

                <div class="mn" (click)="$event.stopPropagation()">
                  <button
                    type="button"
                    class="mb"
                    (click)="toggleMenu('tools')"
                    title="Herramientas de pizarra"
                  >
                    <ui-icon [name]="toolIcon()" [size]="15" />
                    <span>{{ toolLabel() }}</span>
                  </button>
                  @if (openMenu() === 'tools') {
                    <div class="md">
                      @for (t of toolsList; track t) {
                        <button
                          type="button"
                          class="md-item"
                          [class.active]="tool() === t"
                          (click)="selectTool(t)"
                        >
                          <ui-icon [name]="toolMeta[t].icon" [size]="15" />
                          <span>{{ toolMeta[t].label }}</span>
                        </button>
                      }
                      <div class="md-sep"></div>
                      <label class="md-row">
                        <span>Color de pluma</span>
                        <input
                          type="color"
                          [value]="penColor()"
                          (input)="penColor.set($any($event.target).value)"
                        />
                      </label>
                      <label class="md-row">
                        <span>Grosor ({{ penWidth() }} px)</span>
                        <input
                          type="range"
                          min="1"
                          max="12"
                          [value]="penWidth()"
                          (input)="penWidth.set(+$any($event.target).value)"
                        />
                      </label>
                      <button type="button" class="md-item danger-txt" (click)="limpiarPizarra()">
                        <ui-icon name="trash" [size]="15" />
                        <span>Limpiar pizarra</span>
                      </button>
                    </div>
                  }
                </div>

                <span class="pbs">
                  <button type="button" class="pb-icon-btn" (click)="prevPage()" title="Atrás">
                    <ui-icon name="chevron-left" [size]="16" />
                  </button>
                  <span class="pb-page">{{ navLabel() }}</span>
                  <button type="button" class="pb-icon-btn" (click)="nextPage()" title="Adelante">
                    <ui-icon name="chevron-right" [size]="16" />
                  </button>
                </span>

                @if (materialActivo().tipo === 'VID') {
                  <span class="pbs video-bar">
                    <button
                      type="button"
                      class="pb-icon-btn"
                      (click)="togglePlay()"
                      title="Reproducir / pausar"
                    >
                      <ui-icon [name]="vidPlaying() ? 'pause' : 'play'" [size]="15" />
                    </button>
                    <button
                      type="button"
                      class="pb-icon-btn"
                      (click)="stopVideo()"
                      title="Detener"
                    >
                      <ui-icon name="stop" [size]="15" />
                    </button>
                    <input
                      type="range"
                      min="0"
                      max="30"
                      step="0.5"
                      [value]="vidTime()"
                      (input)="vidTime.set(+$any($event.target).value)"
                      aria-label="Progreso de video"
                    />
                    <span class="pb-time">{{ formatTime(vidTime()) }} / 0:30</span>
                    <div class="mn inline" (click)="$event.stopPropagation()">
                      <button type="button" class="mb" (click)="toggleMenu('video')">
                        <ui-icon name="sliders" [size]="14" />
                        <span>Video</span>
                      </button>
                      @if (openMenu() === 'video') {
                        <div class="md">
                          <button
                            type="button"
                            class="md-item"
                            (click)="vidTime.set(Math.max(0, vidTime() - 10))"
                          >
                            <ui-icon name="rewind" [size]="15" />
                            <span>Atrás 10 s</span>
                          </button>
                          <button
                            type="button"
                            class="md-item"
                            (click)="vidTime.set(Math.min(30, vidTime() + 10))"
                          >
                            <ui-icon name="fast-forward" [size]="15" />
                            <span>Adelante 10 s</span>
                          </button>
                          <label class="md-row">
                            <span>Velocidad</span>
                            <select
                              class="field-input sm-sel"
                              [value]="vidRate()"
                              (change)="vidRate.set(+$any($event.target).value)"
                            >
                              <option [value]="0.5">0.5×</option>
                              <option [value]="1">1×</option>
                              <option [value]="1.5">1.5×</option>
                              <option [value]="2">2×</option>
                            </select>
                          </label>
                          <button type="button" class="md-item" (click)="vidMuted.set(!vidMuted())">
                            <ui-icon [name]="vidMuted() ? 'volume-x' : 'volume'" [size]="15" />
                            <span>{{ vidMuted() ? 'Activar audio' : 'Silencio' }}</span>
                          </button>
                          <label class="md-row">
                            <span>Volumen</span>
                            <input
                              type="range"
                              min="0"
                              max="1"
                              step="0.05"
                              [value]="vidVol()"
                              (input)="vidVol.set(+$any($event.target).value)"
                            />
                          </label>
                          <button type="button" class="md-item" (click)="vidLoop.set(!vidLoop())">
                            <ui-icon name="repeat" [size]="15" />
                            <span>{{ vidLoop() ? 'Repetir: Sí' : 'Repetir: No' }}</span>
                          </button>
                        </div>
                      }
                    </div>
                  </span>
                }

                <span class="pbs grow"></span>

                <div class="mn r" (click)="$event.stopPropagation()">
                  <button
                    type="button"
                    class="mb p"
                    (click)="toggleMenu('calc')"
                    title="Calculadora y graficadora GeoGebra"
                  >
                    <ui-icon name="calculator" [size]="15" />
                    <span>Calculadora</span>
                  </button>
                  @if (openMenu() === 'calc') {
                    <div class="md">
                      @for (cm of calcModes; track cm.id) {
                        <button
                          type="button"
                          class="md-item"
                          [class.active]="calcAbierta() && calcMode() === cm.id"
                          (click)="openCalc(cm.id)"
                        >
                          <ui-icon [name]="cm.icon" [size]="15" />
                          <span>{{ cm.label }}</span>
                        </button>
                      }
                    </div>
                  }
                </div>

                <div class="mn r" (click)="$event.stopPropagation()">
                  <button type="button" class="mb" (click)="toggleMenu('view')">
                    <ui-icon name="layout" [size]="15" />
                    <span>Ver</span>
                  </button>
                  @if (openMenu() === 'view') {
                    <div class="md">
                      @if (materialActivo().tipo === 'PDF') {
                        <button
                          type="button"
                          class="md-item"
                          (click)="docZoom.set(Math.max(0.7, +(docZoom() - 0.1).toFixed(2)))"
                        >
                          <ui-icon name="zoom-out" [size]="15" />
                          <span>Reducir texto</span>
                        </button>
                        <button
                          type="button"
                          class="md-item"
                          (click)="docZoom.set(Math.min(1.6, +(docZoom() + 0.1).toFixed(2)))"
                        >
                          <ui-icon name="zoom-in" [size]="15" />
                          <span>Aumentar texto</span>
                        </button>
                        <div class="md-sep"></div>
                      }
                      <button
                        type="button"
                        class="md-item"
                        (click)="barraArriba.set(!barraArriba()); openMenu.set('none')"
                      >
                        <ui-icon name="arrow-up-down" [size]="15" />
                        <span>Barra arriba / abajo</span>
                      </button>
                      <button
                        type="button"
                        class="md-item"
                        (click)="guiaAbierta.set(true); openMenu.set('none')"
                      >
                        <ui-icon name="clipboard" [size]="15" />
                        <span>Abrir guía de clase</span>
                      </button>
                      <button
                        type="button"
                        class="md-item"
                        (click)="barraOculta.set(true); openMenu.set('none')"
                      >
                        <ui-icon name="chevron-down" [size]="15" />
                        <span>Ocultar barra</span>
                      </button>
                    </div>
                  }
                </div>

                <span class="pbs no-border">
                  <button
                    type="button"
                    class="pb-icon-btn"
                    (click)="toggleFullscreen()"
                    title="Pantalla completa"
                  >
                    <ui-icon name="maximize" [size]="15" />
                    <span>Completa</span>
                  </button>
                </span>
              </div>
            </div>
          </div>
        }
      </div>

      <ui-drawer
        [open]="guiaAbierta()"
        [title]="planActivo() ? 'Semana ' + (planActivo()!.semana ?? 1) + ' · Guía de clase' : 'Dar esta clase'"
        [subtitle]="planActivo() ? planActivo()!.asignatura + ' — ' + planActivo()!.unidadTitulo : 'Sin plan vinculado'"
        (closed)="guiaAbierta.set(false)"
      >
        @if (planActivo(); as p) {
          <div class="guide-top">
            <ui-chip tone="ok">{{ fasesHechasCount() }} / {{ totalFasesPlan() }} fases completadas</ui-chip>
            <ui-chip tone="accent">{{ p.materiales?.length ?? 0 }} recursos semanales</ui-chip>
            <a
              class="btn sm"
              [routerLink]="['/planificacion/planes']"
              [queryParams]="{ planId: p.id }"
              (click)="guiaAbierta.set(false)"
            >
              Editar plan
            </a>
          </div>
          @if ((p.materiales?.length ?? 0) > 0) {
            <div class="guide-tec">
              <strong>Recursos de esta semana</strong>
              @for (m of p.materiales; track m.id) {
                <div class="fase-chk" (click)="proyectarRecursoPorId(m.id)">
                  <ui-chip tone="accent">{{ m.tipo }}</ui-chip>
                  <div>
                    <strong>{{ m.nombre }}</strong>
                    <small>Toca para proyectar</small>
                  </div>
                </div>
              }
            </div>
          }
          @for (tec of p.tecnicasDesarrollo; track tec.codigo; let ti = $index) {
            <div class="guide-tec">
              <strong>{{ tec.codigo }} · {{ tec.nombre }}</strong>
              @for (f of tec.fases; track f.orden) {
                <label class="fase-chk" [class.done]="isFaseHecha(ti, f.orden)">
                  <input
                    type="checkbox"
                    [checked]="isFaseHecha(ti, f.orden)"
                    (change)="toggleFaseHecha(ti, f.orden)"
                  />
                  <div>
                    <strong>{{ f.orden }}. {{ f.nombre }}</strong>
                    <small>{{ f.accionDocente }}</small>
                  </div>
                </label>
              }
            </div>
          }
        } @else {
          <p class="mu">
            Selecciona un plan semanal en el selector superior o crea uno en
            <a routerLink="/planificacion/planes">Planes semanales</a>.
          </p>
        }
      </ui-drawer>
    </div>
  `,
})
export class ProyectorPage implements AfterViewInit {
  protected readonly clasesStore = inject(ClasesStore);
  protected readonly planesStore = inject(PlanesStore);
  private readonly mathEngine = inject(MathEngineService);
  private readonly labLogic = inject(LabLogicService);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly Math = Math;
  protected readonly toolsList: BoardTool[] = ['none', 'dot', 'trail', 'pen', 'erase'];
  protected readonly toolMeta = TOOL_META;
  protected readonly calcModes = CALC_MODES;
  protected readonly calcKeys = [
    '7', '8', '9', '/',
    '4', '5', '6', '*',
    '1', '2', '3', '-',
    '0', '.', '(', ')',
    '+', '^', 'sin(', 'cos(',
  ];
  protected readonly unitCats: UnitCategory[] = [
    'Longitud',
    'Presión',
    'Fuerza',
    'Energía',
    'Potencia',
    'Temperatura',
  ];

  private readonly stageBox = viewChild<ElementRef<HTMLDivElement>>('stageBox');
  private readonly penCanvas = viewChild<ElementRef<HTMLCanvasElement>>('penCanvas');
  private readonly fxCanvas = viewChild<ElementRef<HTMLCanvasElement>>('fxCanvas');

  protected readonly claseId = signal('');
  protected readonly planId = signal('');
  protected readonly openMenu = signal<OpenMenu>('none');
  protected readonly barraArriba = signal(false);
  protected readonly barraOculta = signal(false);
  protected readonly guiaAbierta = signal(false);

  protected readonly tool = signal<BoardTool>('none');
  protected readonly penColor = signal('#e5484d');
  protected readonly penWidth = signal(3);
  protected readonly materialIdx = signal(0);
  protected readonly pagina = signal(1);
  protected readonly docZoom = signal(1);

  protected readonly vidPlaying = signal(false);
  protected readonly vidTime = signal(0);
  protected readonly vidRate = signal(1);
  protected readonly vidMuted = signal(false);
  protected readonly vidVol = signal(0.8);
  protected readonly vidLoop = signal(false);
  private vidTimer: ReturnType<typeof setInterval> | null = null;

  protected readonly calcAbierta = signal(false);
  protected readonly calcMode = signal<CalcMode>('g');
  protected readonly calcExpr = signal('sin(pi / 4) + 2^3');

  protected readonly unitCat = signal<UnitCategory>('Presión');
  protected readonly unitVal = signal(1);
  protected readonly unitFrom = signal('atm');
  protected readonly unitTo = signal('psi');

  protected readonly fasesHechas = signal<Record<string, boolean>>({});
  private drawing = false;
  private trailPts: { x: number; y: number }[] = [];

  protected readonly claseActiva = computed(() => {
    const id = this.claseId();
    const list = this.clasesStore.activas();
    if (id) return list.find((c) => c.id === id) ?? list[0] ?? null;
    // Priorizar una clase que ya tenga planes semanales vinculados
    const planes = this.planesStore.planes();
    const withPlan = list.find((c) => planes.some((p) => p.claseId === c.id));
    return withPlan ?? list[0] ?? null;
  });

  protected countPlanesClase(claseId: string): number {
    return this.planesStore.planes().filter((p) => p.claseId === claseId).length;
  }

  protected readonly planesDeClase = computed(() => {
    const cid = this.claseActiva()?.id;
    if (!cid) return [];
    return this.planesStore
      .planes()
      .filter((p) => p.claseId === cid)
      .sort((a, b) => (a.semana ?? 99) - (b.semana ?? 99));
  });

  protected readonly planActivo = computed(() => {
    const pid = this.planId();
    const list = this.planesDeClase();
    if (pid === '__none__') return null;
    if (pid) {
      const exact = this.planesStore.planes().find((p) => p.id === pid);
      if (exact) return exact;
    }
    return list[0] ?? null;
  });

  protected readonly materialesDisponibles = computed(() => {
    const plan = this.planActivo();
    const semanaLabel = plan ? `Semana ${plan.semana ?? 1}` : '';
    const planMats = (plan?.materiales ?? []).map((m: MaterialItem) => ({
      ...m,
      origen: 'plan' as const,
      origenLabel: semanaLabel,
    }));
    const claseMats = (this.claseActiva()?.materiales ?? []).map((m: MaterialItem) => ({
      ...m,
      origen: 'clase' as const,
      origenLabel: 'Base de la clase',
    }));
    return [
      { id: 'piz', tipo: 'PIZ' as const, nombre: 'Pizarra en blanco', origen: 'piz' as const, origenLabel: '' },
      ...planMats,
      ...claseMats,
    ];
  });

  protected readonly periodoCorto = formatPeriodoCorto;
  protected readonly anioLabel = formatAnioCarrera;

  protected readonly materialActivo = computed(
    () => this.materialesDisponibles()[this.materialIdx()] ?? this.materialesDisponibles()[0],
  );

  protected readonly totalPaginas = computed(() => {
    const t = this.materialActivo().tipo;
    if (t === 'PDF') return 8;
    if (t === 'PPT') return 6;
    return 1;
  });

  protected readonly navLabel = computed(() =>
    this.totalPaginas() > 1
      ? `${this.pagina()} / ${this.totalPaginas()}`
      : `${this.materialIdx() + 1} / ${this.materialesDisponibles().length}`,
  );

  protected readonly toolLabel = computed(() => TOOL_META[this.tool()].label);
  protected readonly toolIcon = computed(() => TOOL_META[this.tool()].icon);
  protected readonly calcModeLabel = computed(
    () => CALC_MODES.find((m) => m.id === this.calcMode())?.label ?? 'Calculadora',
  );
  protected readonly calcResult = computed(() => this.mathEngine.evaluate(this.calcExpr()));
  protected readonly calcBaseResult = computed(() => {
    const n = Math.trunc(this.calcResult() ?? 0);
    return this.calcMode() === 'b'
      ? `0b${(n >>> 0).toString(2)}`
      : `0x${(n >>> 0).toString(16).toUpperCase()}`;
  });

  protected readonly currentUnits = computed(() => this.labLogic.getUnitsForCategory(this.unitCat()));
  protected readonly convertedVal = computed(() =>
    this.labLogic.convertUnit(this.unitCat(), this.unitFrom(), this.unitTo(), this.unitVal()),
  );

  protected readonly totalFasesPlan = computed(
    () => this.planActivo()?.tecnicasDesarrollo.reduce((s, t) => s + t.fases.length, 0) ?? 0,
  );
  protected readonly fasesHechasCount = computed(
    () => Object.values(this.fasesHechas()).filter(Boolean).length,
  );

  constructor() {
    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      const cId = params.get('claseId');
      const pId = params.get('planId');
      if (cId) this.claseId.set(cId);
      if (pId) this.planId.set(pId);
    });

    this.destroyRef.onDestroy(() => {
      if (this.vidTimer) clearInterval(this.vidTimer);
    });
  }

  ngAfterViewInit(): void {
    const pen = this.penCanvas()?.nativeElement;
    const fx = this.fxCanvas()?.nativeElement;
    if (!pen || !fx || typeof ResizeObserver === 'undefined') return;

    const resize = () => {
      const rect = pen.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        pen.width = rect.width;
        pen.height = rect.height;
        fx.width = rect.width;
        fx.height = rect.height;
      }
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(pen);
    this.destroyRef.onDestroy(() => ro.disconnect());
  }

  protected onDocumentClick(): void {
    this.openMenu.set('none');
  }

  protected toggleMenu(menu: OpenMenu): void {
    this.openMenu.update((cur) => (cur === menu ? 'none' : menu));
  }

  protected onClaseChange(id: string): void {
    this.claseId.set(id);
    const firstPlan = this.planesStore
      .planes()
      .filter((p) => p.claseId === id)
      .sort((a, b) => (a.semana ?? 99) - (b.semana ?? 99))[0];
    this.planId.set(firstPlan?.id ?? '');
    this.fasesHechas.set({});
    this.materialIdx.set(0);
    this.pagina.set(1);
    this.stopVideo();
  }

  protected onPlanChange(id: string): void {
    this.planId.set(id || '__none__');
    this.fasesHechas.set({});
    this.materialIdx.set(0);
    this.pagina.set(1);
    this.stopVideo();
  }

  protected proyectarRecursoPorId(matId: string): void {
    const idx = this.materialesDisponibles().findIndex((m) => m.id === matId);
    if (idx >= 0) {
      this.selectMaterial(idx);
      this.guiaAbierta.set(false);
    }
  }

  protected selectMaterial(idx: number): void {
    this.materialIdx.set(idx);
    this.pagina.set(1);
    this.stopVideo();
    this.openMenu.set('none');
  }

  protected selectTool(t: BoardTool): void {
    this.tool.set(t);
    this.openMenu.set('none');
  }

  protected prevPage(): void {
    if (this.totalPaginas() > 1) {
      this.pagina.update((p) => Math.max(1, p - 1));
    } else {
      this.materialIdx.update((i) => Math.max(0, i - 1));
    }
  }

  protected nextPage(): void {
    if (this.totalPaginas() > 1) {
      this.pagina.update((p) => Math.min(this.totalPaginas(), p + 1));
    } else {
      this.materialIdx.update((i) => Math.min(this.materialesDisponibles().length - 1, i + 1));
    }
  }

  protected openCalc(mode: CalcMode): void {
    this.calcMode.set(mode);
    this.calcAbierta.set(true);
    this.openMenu.set('none');
  }

  protected appendKey(k: string): void {
    this.calcExpr.update((v) => v + k);
  }

  protected onCatChange(cat: UnitCategory): void {
    this.unitCat.set(cat);
    const units = this.labLogic.getUnitsForCategory(cat);
    this.unitFrom.set(units[0]);
    this.unitTo.set(units[1] ?? units[0]);
  }

  protected togglePlay(): void {
    if (this.vidPlaying()) {
      this.vidPlaying.set(false);
      if (this.vidTimer) {
        clearInterval(this.vidTimer);
        this.vidTimer = null;
      }
      return;
    }
    this.vidPlaying.set(true);
    this.vidTimer = setInterval(() => {
      const next = this.vidTime() + 0.5 * this.vidRate();
      if (next >= 30) {
        if (this.vidLoop()) {
          this.vidTime.set(0);
        } else {
          this.stopVideo();
        }
      } else {
        this.vidTime.set(+next.toFixed(1));
      }
    }, 500);
  }

  protected stopVideo(): void {
    this.vidPlaying.set(false);
    this.vidTime.set(0);
    if (this.vidTimer) {
      clearInterval(this.vidTimer);
      this.vidTimer = null;
    }
  }

  protected formatTime(sec: number): string {
    const s = Math.floor(sec);
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  }

  protected onPenDown(e: PointerEvent): void {
    const canvas = this.penCanvas()?.nativeElement;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    this.drawing = true;
    const rect = canvas.getBoundingClientRect();
    ctx.beginPath();
    ctx.moveTo(e.clientX - rect.left, e.clientY - rect.top);
  }

  protected onPenMove(e: PointerEvent): void {
    if (!this.drawing) return;
    const canvas = this.penCanvas()?.nativeElement;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    if (this.tool() === 'erase') {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.lineWidth = Math.max(18, this.penWidth() * 6);
    } else {
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = this.penColor();
      ctx.lineWidth = this.penWidth();
    }
    ctx.lineCap = 'round';
    ctx.lineTo(x, y);
    ctx.stroke();
  }

  protected onPenUp(): void {
    this.drawing = false;
  }

  protected onFxMove(e: PointerEvent): void {
    const canvas = this.fxCanvas()?.nativeElement;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (this.tool() === 'trail') {
      this.trailPts.push({ x, y });
      if (this.trailPts.length > 18) this.trailPts.shift();
      for (let i = 1; i < this.trailPts.length; i++) {
        const a = i / this.trailPts.length;
        ctx.strokeStyle = `rgba(229, 72, 77, ${a})`;
        ctx.lineWidth = 2 + a * 5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(this.trailPts[i - 1].x, this.trailPts[i - 1].y);
        ctx.lineTo(this.trailPts[i].x, this.trailPts[i].y);
        ctx.stroke();
      }
    } else {
      ctx.fillStyle = 'rgba(229, 72, 77, 0.92)';
      ctx.beginPath();
      ctx.arc(x, y, 7, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  protected clearFx(): void {
    this.trailPts = [];
    const canvas = this.fxCanvas()?.nativeElement;
    canvas?.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height);
  }

  protected limpiarPizarra(): void {
    const canvas = this.penCanvas()?.nativeElement;
    canvas?.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height);
    this.openMenu.set('none');
  }

  protected toggleFullscreen(): void {
    const el = this.stageBox()?.nativeElement;
    if (!el) return;
    if (document.fullscreenElement) {
      void document.exitFullscreen();
    } else {
      void el.requestFullscreen();
    }
  }

  protected isFaseHecha(ti: number, orden: number): boolean {
    return !!this.fasesHechas()[`${ti}-${orden}`];
  }

  protected toggleFaseHecha(ti: number, orden: number): void {
    const key = `${ti}-${orden}`;
    this.fasesHechas.update((m) => ({ ...m, [key]: !m[key] }));
  }
}
