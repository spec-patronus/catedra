import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { LabLogicService } from '../../../core/services/lab-logic.service';
import { MathEngineService } from '../../../core/services/math-engine.service';
import { UiIcon } from '../../ui';

export type GraphMode = '1d' | '2d' | '3d';

export interface GraphExpr {
  id: string;
  expr: string;
  color: string;
  visible: boolean;
}

const COLORS = ['#1F4FD8', '#0E9F6E', '#D6336C', '#C47A00', '#7048E8', '#0CA5B0'];

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(2)})`;
}

@Component({
  selector: 'app-geogebra-grapher',
  imports: [UiIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './geogebra-grapher.scss',
  template: `
    <div class="ggb" [class.compact]="compact()" [class.no-panel]="!showAlgebra()">
      @if (showAlgebra()) {
        <aside class="ggb-algebra" aria-label="Panel de álgebra">
          <div class="alg-head">
            <span class="alg-title">
              <ui-icon name="layers" [size]="15" />
              Álgebra ({{ mode().toUpperCase() }})
            </span>
            <button
              type="button"
              class="icon-btn"
              title="Agregar expresión"
              (click)="addExpr()"
            >
              <ui-icon name="plus" [size]="16" />
            </button>
          </div>

          <div class="expr-list">
            @for (item of activeExprs(); track item.id; let i = $index) {
              <div class="expr-row">
                <button
                  type="button"
                  class="vis-btn"
                  [style.background]="item.visible ? item.color : 'transparent'"
                  [style.border-color]="item.color"
                  (click)="toggleVisible(item.id)"
                  [title]="item.visible ? 'Ocultar' : 'Mostrar'"
                >
                  @if (item.visible) {
                    <ui-icon name="eye" [size]="12" />
                  } @else {
                    <ui-icon name="eye-off" [size]="12" />
                  }
                </button>
                <span class="expr-tag">
                  @if (mode() === '3d') {
                    z{{ i + 1 }} =
                  } @else {
                    f{{ i + 1 }} =
                  }
                </span>
                <input
                  class="expr-input"
                  [value]="item.expr"
                  (input)="updateExpr(item.id, $any($event.target).value)"
                  [placeholder]="mode() === '3d' ? 'sin(sqrt(x^2+y^2))' : 'sin(x)*2'"
                />
                @if (activeExprs().length > 1) {
                  <button
                    type="button"
                    class="icon-btn del"
                    (click)="removeExpr(item.id)"
                    title="Eliminar"
                  >
                    <ui-icon name="x" [size]="14" />
                  </button>
                }
              </div>
            }
          </div>

          <div class="alg-sec">
            <div class="sec-head">
              <ui-icon name="sliders" [size]="14" />
              <span>
                @if (mode() === '1d') {
                  Intervalo sombreado
                } @else if (mode() === '2d') {
                  Área transparentizada
                } @else {
                  Volumen y transparencia
                }
              </span>
            </div>

            <label class="chk-line">
              <input
                type="checkbox"
                [checked]="shadeRegion()"
                (change)="shadeRegion.set($any($event.target).checked)"
              />
              <span>
                @if (mode() === '1d') {
                  Sombrear [a, b] en la recta
                } @else if (mode() === '2d') {
                  Mostrar área bajo / entre curvas
                } @else {
                  Mostrar volumen y paredes laterales
                }
              </span>
            </label>

            <div class="range-ab">
              <label>
                a
                <input
                  type="number"
                  step="0.5"
                  [value]="regionA()"
                  (input)="regionA.set(+$any($event.target).value)"
                />
              </label>
              <label>
                b
                <input
                  type="number"
                  step="0.5"
                  [value]="regionB()"
                  (input)="regionB.set(+$any($event.target).value)"
                />
              </label>
            </div>

            <label class="slider-lbl">
              <span>Opacidad: {{ (opacity() * 100).toFixed(0) }}%</span>
              <input
                type="range"
                min="0.1"
                max="0.95"
                step="0.05"
                [value]="opacity()"
                (input)="opacity.set(+$any($event.target).value)"
              />
            </label>

            @if (mode() === '2d' && shadeRegion()) {
              <label class="chk-line">
                <input
                  type="checkbox"
                  [checked]="betweenCurves()"
                  (change)="betweenCurves.set($any($event.target).checked)"
                />
                <span>Entre f₁(x) y f₂(x)</span>
              </label>
              <div class="calc-badge">
                Área ≈ <strong>{{ area2d().toFixed(4) }}</strong> u²
              </div>
            }

            @if (mode() === '3d' && shadeRegion()) {
              <div class="calc-badge">
                Volumen ≈ <strong>{{ volume3d().toFixed(3) }}</strong> u³
              </div>
            }
          </div>
        </aside>
      }

      <div class="ggb-canvas-wrap">
        <div class="ggb-toolbar">
          <div class="mode-pills" role="tablist" aria-label="Dimensión de la gráfica">
            <button
              type="button"
              class="m-btn"
              [class.active]="mode() === '1d'"
              (click)="mode.set('1d')"
            >
              <ui-icon name="ruler" [size]="14" />
              1D
            </button>
            <button
              type="button"
              class="m-btn"
              [class.active]="mode() === '2d'"
              (click)="mode.set('2d')"
            >
              <ui-icon name="chart-line" [size]="14" />
              2D
            </button>
            <button
              type="button"
              class="m-btn"
              [class.active]="mode() === '3d'"
              (click)="mode.set('3d')"
            >
              <ui-icon name="cube" [size]="14" />
              3D
            </button>
          </div>

          <span class="sp"></span>

          <button
            type="button"
            class="icon-btn"
            (click)="zoomBy(0.8)"
            title="Acercar"
          >
            <ui-icon name="zoom-in" [size]="16" />
          </button>
          <button
            type="button"
            class="icon-btn"
            (click)="zoomBy(1.25)"
            title="Alejar"
          >
            <ui-icon name="zoom-out" [size]="16" />
          </button>
          <button
            type="button"
            class="icon-btn"
            (click)="resetView()"
            title="Restablecer vista"
          >
            <ui-icon name="rotate-ccw" [size]="16" />
          </button>
          <button
            type="button"
            class="icon-btn panel-btn"
            [class.active]="showAlgebra()"
            (click)="showAlgebra.set(!showAlgebra())"
            title="Mostrar / ocultar panel de álgebra"
          >
            <ui-icon [name]="showAlgebra() ? 'panel-close' : 'panel-open'" [size]="15" />
            <span>{{ showAlgebra() ? 'Ocultar panel' : 'Álgebra' }}</span>
          </button>
        </div>

        <canvas
          #canvas
          class="ggb-canvas"
          (pointerdown)="onDown($event)"
          (pointermove)="onMove($event)"
          (pointerup)="onUp()"
          (pointerleave)="onUp()"
          (wheel)="onWheel($event)"
        ></canvas>

        <div class="ggb-hint">
          @if (mode() === '3d') {
            Arrastra para rotar · Rueda para zoom
          } @else {
            Arrastra para mover · Rueda para zoom
          }
        </div>
      </div>
    </div>
  `,
})
export class GeogebraGrapher implements AfterViewInit {
  private readonly math = inject(MathEngineService);
  private readonly lab = inject(LabLogicService);
  private readonly destroyRef = inject(DestroyRef);

  readonly initialMode = input<GraphMode>('2d');
  readonly compact = input<boolean>(false);

  private readonly canvasRef = viewChild<ElementRef<HTMLCanvasElement>>('canvas');

  protected readonly mode = signal<GraphMode>('2d');
  protected readonly showAlgebra = signal(true);
  protected readonly shadeRegion = signal(true);
  protected readonly betweenCurves = signal(false);
  protected readonly regionA = signal(-2);
  protected readonly regionB = signal(2);
  protected readonly opacity = signal(0.38);

  protected readonly exprs1d = signal<GraphExpr[]>([
    { id: 'e1-1', expr: 'x^2 - 4', color: COLORS[0], visible: true },
  ]);
  protected readonly exprs2d = signal<GraphExpr[]>([
    { id: 'e2-1', expr: 'sin(x) * 2 + 1', color: COLORS[0], visible: true },
    { id: 'e2-2', expr: '0.25 * x^2 - 1', color: COLORS[1], visible: true },
  ]);
  protected readonly exprs3d = signal<GraphExpr[]>([
    { id: 'e3-1', expr: 'sin(sqrt(x^2 + y^2)) * 1.4 + 1.5', color: COLORS[0], visible: true },
    { id: 'e3-2', expr: '0.12 * (x^2 + y^2)', color: COLORS[2], visible: false },
  ]);

  protected readonly activeExprs = computed(() => {
    if (this.mode() === '1d') return this.exprs1d();
    if (this.mode() === '3d') return this.exprs3d();
    return this.exprs2d();
  });

  // View state
  private readonly range = signal(6);
  private readonly panX = signal(0);
  private readonly panY = signal(0);
  private readonly yaw = signal(0.68);
  private readonly pitch = signal(0.46);
  private dragging = false;
  private lastX = 0;
  private lastY = 0;

  protected readonly area2d = computed(() => {
    const list = this.exprs2d().filter((e) => e.visible);
    const fn1 = list[0] ? this.math.compileFn(list[0].expr) : null;
    if (!fn1) return 0;
    const fn2 =
      this.betweenCurves() && list[1] ? this.math.compileFn(list[1].expr) : () => 0;
    const a = Math.min(this.regionA(), this.regionB());
    const b = Math.max(this.regionA(), this.regionB());
    const res = this.lab.riemannIntegral1D(
      (x) => Math.abs(fn1({ x }) - (fn2 ? fn2({ x }) : 0)),
      a,
      b,
      80,
    );
    return Number.isFinite(res.simpson) ? res.simpson : 0;
  });

  protected readonly volume3d = computed(() => {
    const list = this.exprs3d().filter((e) => e.visible);
    const fn1 = list[0] ? this.math.compileFn(list[0].expr) : null;
    if (!fn1) return 0;
    const a = Math.min(this.regionA(), this.regionB());
    const b = Math.max(this.regionA(), this.regionB());
    return this.lab.midpointIntegral2D((x, y) => Math.max(0, fn1({ x, y })), a, b, a, b, 20, 20);
  });

  constructor() {
    effect(() => {
      this.mode.set(this.initialMode());
    });

    effect(() => {
      this.mode();
      this.exprs1d();
      this.exprs2d();
      this.exprs3d();
      this.shadeRegion();
      this.betweenCurves();
      this.regionA();
      this.regionB();
      this.opacity();
      this.range();
      this.panX();
      this.panY();
      this.yaw();
      this.pitch();
      this.showAlgebra();
      requestAnimationFrame(() => this.draw());
    });
  }

  ngAfterViewInit(): void {
    const canvas = this.canvasRef()?.nativeElement;
    if (!canvas || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => this.draw());
    ro.observe(canvas);
    this.destroyRef.onDestroy(() => ro.disconnect());
  }

  protected addExpr(): void {
    const target =
      this.mode() === '1d' ? this.exprs1d : this.mode() === '3d' ? this.exprs3d : this.exprs2d;
    const list = target();
    const color = COLORS[list.length % COLORS.length];
    const defaultExpr = this.mode() === '3d' ? 'cos(x) * cos(y) + 1' : 'cos(x)';
    target.set([
      ...list,
      { id: `e-${Date.now()}`, expr: defaultExpr, color, visible: true },
    ]);
  }

  protected updateExpr(id: string, expr: string): void {
    const target =
      this.mode() === '1d' ? this.exprs1d : this.mode() === '3d' ? this.exprs3d : this.exprs2d;
    target.update((list) => list.map((x) => (x.id === id ? { ...x, expr } : x)));
  }

  protected toggleVisible(id: string): void {
    const target =
      this.mode() === '1d' ? this.exprs1d : this.mode() === '3d' ? this.exprs3d : this.exprs2d;
    target.update((list) =>
      list.map((x) => (x.id === id ? { ...x, visible: !x.visible } : x)),
    );
  }

  protected removeExpr(id: string): void {
    const target =
      this.mode() === '1d' ? this.exprs1d : this.mode() === '3d' ? this.exprs3d : this.exprs2d;
    target.update((list) => list.filter((x) => x.id !== id));
  }

  protected zoomBy(factor: number): void {
    this.range.update((r) => Math.max(1.5, Math.min(30, r * factor)));
  }

  protected resetView(): void {
    this.range.set(6);
    this.panX.set(0);
    this.panY.set(0);
    this.yaw.set(0.68);
    this.pitch.set(0.46);
  }

  protected onDown(e: PointerEvent): void {
    this.dragging = true;
    this.lastX = e.clientX;
    this.lastY = e.clientY;
    (e.target as HTMLElement)?.setPointerCapture?.(e.pointerId);
  }

  protected onMove(e: PointerEvent): void {
    if (!this.dragging) return;
    const dx = e.clientX - this.lastX;
    const dy = e.clientY - this.lastY;
    this.lastX = e.clientX;
    this.lastY = e.clientY;

    if (this.mode() === '3d') {
      this.yaw.update((y) => y + dx * 0.01);
      this.pitch.update((p) => Math.max(-1.2, Math.min(1.4, p + dy * 0.01)));
    } else {
      const canvas = this.canvasRef()?.nativeElement;
      if (!canvas) return;
      const unitsPerPx = (this.range() * 2) / Math.max(1, canvas.clientWidth);
      this.panX.update((px) => px - dx * unitsPerPx);
      if (this.mode() === '2d') {
        this.panY.update((py) => py + dy * unitsPerPx);
      }
    }
  }

  protected onUp(): void {
    this.dragging = false;
  }

  protected onWheel(e: WheelEvent): void {
    e.preventDefault();
    this.zoomBy(e.deltaY > 0 ? 1.12 : 0.89);
  }

  private draw(): void {
    const el = this.canvasRef()?.nativeElement;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const dpr = window.devicePixelRatio || 1;
    el.width = Math.round(rect.width * dpr);
    el.height = Math.round(rect.height * dpr);
    const ctx = el.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const w = rect.width;
    const h = rect.height;
    ctx.clearRect(0, 0, w, h);

    if (this.mode() === '1d') {
      this.draw1D(ctx, w, h);
    } else if (this.mode() === '2d') {
      this.draw2D(ctx, w, h);
    } else {
      this.draw3D(ctx, w, h);
    }
  }

  private gridStep(span: number): number {
    if (span <= 5) return 0.5;
    if (span <= 14) return 1;
    if (span <= 30) return 2;
    return 5;
  }

  private draw1D(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const r = this.range();
    const cx = this.panX();
    const minX = cx - r;
    const maxX = cx + r;
    const cy = h / 2;
    const toPx = (x: number) => ((x - minX) / (maxX - minX)) * w;
    const step = this.gridStep(maxX - minX);

    // Subtle vertical ticks
    ctx.strokeStyle = 'rgba(130, 145, 165, 0.25)';
    ctx.lineWidth = 1;
    ctx.font = '11px ui-monospace, monospace';
    ctx.fillStyle = '#5A6B78';
    ctx.textAlign = 'center';

    for (let x = Math.ceil(minX / step) * step; x <= maxX; x += step) {
      const px = toPx(x);
      ctx.beginPath();
      ctx.moveTo(px, cy - 8);
      ctx.lineTo(px, cy + 8);
      ctx.stroke();
      ctx.fillText(Number(x.toFixed(1)).toString(), px, cy + 24);
    }

    // Translucent interval [a, b]
    if (this.shadeRegion()) {
      const a = Math.min(this.regionA(), this.regionB());
      const b = Math.max(this.regionA(), this.regionB());
      const x1 = toPx(a);
      const x2 = toPx(b);
      ctx.fillStyle = hexToRgba('#1F4FD8', this.opacity());
      ctx.fillRect(x1, cy - 22, x2 - x1, 44);
      ctx.strokeStyle = '#1F4FD8';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(x1, cy - 22);
      ctx.lineTo(x1, cy + 22);
      ctx.moveTo(x2, cy - 22);
      ctx.lineTo(x2, cy + 22);
      ctx.stroke();
    }

    // Main real number line
    ctx.strokeStyle = '#0F1B24';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, cy);
    ctx.lineTo(w, cy);
    ctx.stroke();

    // Roots of visible expressions plotted on the axis
    for (const item of this.exprs1d()) {
      if (!item.visible) continue;
      const fn = this.math.compileFn(item.expr);
      if (!fn) continue;
      const samples = 240;
      const dx = (maxX - minX) / samples;
      let prevX = minX;
      let prevY = fn({ x: prevX });
      ctx.fillStyle = item.color;
      for (let i = 1; i <= samples; i++) {
        const x = minX + i * dx;
        const y = fn({ x });
        if (Number.isFinite(prevY) && Number.isFinite(y) && prevY * y <= 0) {
          const root = prevX - (prevY * (x - prevX)) / (y - prevY || 1);
          const px = toPx(root);
          ctx.beginPath();
          ctx.arc(px, cy, 6, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = item.color;
          ctx.fillText(root.toFixed(2), px, cy - 30);
        }
        prevX = x;
        prevY = y;
      }
    }
  }

  private draw2D(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const r = this.range();
    const aspect = h / Math.max(1, w);
    const minX = this.panX() - r;
    const maxX = this.panX() + r;
    const minY = this.panY() - r * aspect;
    const maxY = this.panY() + r * aspect;
    const toPx = (x: number) => ((x - minX) / (maxX - minX)) * w;
    const toPy = (y: number) => h - ((y - minY) / (maxY - minY)) * h;
    const step = this.gridStep(maxX - minX);

    // GeoGebra-style grid
    ctx.strokeStyle = 'rgba(128, 145, 165, 0.2)';
    ctx.lineWidth = 1;
    ctx.font = '11px ui-monospace, monospace';
    ctx.fillStyle = '#5A6B78';

    for (let x = Math.ceil(minX / step) * step; x <= maxX; x += step) {
      const px = toPx(x);
      ctx.beginPath();
      ctx.moveTo(px, 0);
      ctx.lineTo(px, h);
      ctx.stroke();
      if (Math.abs(x) > 1e-6) {
        ctx.textAlign = 'center';
        ctx.fillText(Number(x.toFixed(1)).toString(), px, Math.min(h - 6, Math.max(14, toPy(0) + 14)));
      }
    }
    for (let y = Math.ceil(minY / step) * step; y <= maxY; y += step) {
      const py = toPy(y);
      ctx.beginPath();
      ctx.moveTo(0, py);
      ctx.lineTo(w, py);
      ctx.stroke();
      if (Math.abs(y) > 1e-6) {
        ctx.textAlign = 'right';
        ctx.fillText(Number(y.toFixed(1)).toString(), Math.max(28, Math.min(w - 6, toPx(0) - 6)), py + 4);
      }
    }

    // Axes
    ctx.strokeStyle = 'rgba(15, 27, 36, 0.72)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, toPy(0));
    ctx.lineTo(w, toPy(0));
    ctx.moveTo(toPx(0), 0);
    ctx.lineTo(toPx(0), h);
    ctx.stroke();

    const visible = this.exprs2d().filter((e) => e.visible);

    // Translucent area shading
    if (this.shadeRegion() && visible.length > 0) {
      const fn1 = this.math.compileFn(visible[0].expr);
      const fn2 =
        this.betweenCurves() && visible[1] ? this.math.compileFn(visible[1].expr) : () => 0;
      if (fn1 && fn2) {
        const a = Math.min(this.regionA(), this.regionB());
        const b = Math.max(this.regionA(), this.regionB());
        const n = 120;
        ctx.fillStyle = hexToRgba(visible[0].color, this.opacity());
        ctx.beginPath();
        for (let i = 0; i <= n; i++) {
          const x = a + ((b - a) * i) / n;
          const y = fn1({ x });
          if (i === 0) ctx.moveTo(toPx(x), toPy(Number.isFinite(y) ? y : 0));
          else ctx.lineTo(toPx(x), toPy(Number.isFinite(y) ? y : 0));
        }
        for (let i = n; i >= 0; i--) {
          const x = a + ((b - a) * i) / n;
          const y = fn2({ x });
          ctx.lineTo(toPx(x), toPy(Number.isFinite(y) ? y : 0));
        }
        ctx.closePath();
        ctx.fill();
      }
    }

    // Curves
    for (const item of visible) {
      const fn = this.math.compileFn(item.expr);
      if (!fn) continue;
      ctx.strokeStyle = item.color;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      let started = false;
      for (let px = 0; px <= w; px += 2) {
        const x = minX + (px / w) * (maxX - minX);
        const y = fn({ x });
        if (!Number.isFinite(y) || Math.abs(y) > r * 10) {
          started = false;
          continue;
        }
        const py = toPy(y);
        if (!started) {
          ctx.moveTo(px, py);
          started = true;
        } else {
          ctx.lineTo(px, py);
        }
      }
      ctx.stroke();
    }
  }

  private draw3D(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const scale = Math.min(w, h) / (this.range() * 2.1);
    const yaw = this.yaw();
    const pitch = this.pitch();
    const cy = Math.cos(yaw);
    const sy = Math.sin(yaw);
    const cp = Math.cos(pitch);
    const sp = Math.sin(pitch);

    const project = (x: number, y: number, z: number): { px: number; py: number; depth: number } => {
      const x1 = x * cy - y * sy;
      const y1 = x * sy + y * cy;
      const y2 = y1 * cp - z * sp;
      const z2 = y1 * sp + z * cp;
      return { px: w / 2 + x1 * scale, py: h / 2 - z2 * scale + 18, depth: y2 };
    };

    const lim = 3.5;

    // Base grid z = 0
    ctx.strokeStyle = 'rgba(128, 145, 165, 0.28)';
    ctx.lineWidth = 1;
    for (let i = -3; i <= 3; i++) {
      const a = project(i, -lim, 0);
      const b = project(i, lim, 0);
      ctx.beginPath();
      ctx.moveTo(a.px, a.py);
      ctx.lineTo(b.px, b.py);
      ctx.stroke();
      const c = project(-lim, i, 0);
      const d = project(lim, i, 0);
      ctx.beginPath();
      ctx.moveTo(c.px, c.py);
      ctx.lineTo(d.px, d.py);
      ctx.stroke();
    }

    // RGB 3D axes (GeoGebra convention: X red, Y green, Z blue)
    const drawAxis = (x: number, y: number, z: number, color: string, label: string) => {
      const o = project(0, 0, 0);
      const t = project(x, y, z);
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(o.px, o.py);
      ctx.lineTo(t.px, t.py);
      ctx.stroke();
      ctx.fillStyle = color;
      ctx.font = 'bold 12px sans-serif';
      ctx.fillText(label, t.px + 6, t.py - 4);
    };
    drawAxis(lim + 0.6, 0, 0, '#E5484D', 'X');
    drawAxis(0, lim + 0.6, 0, '#2FA84F', 'Y');
    drawAxis(0, 0, 3.8, '#1F4FD8', 'Z');

    // Collect translucent surface quads sorted back-to-front (painter's algorithm)
    interface Quad {
      pts: { px: number; py: number; depth: number }[];
      depth: number;
      fill: string;
      stroke: string;
    }

    const quads: Quad[] = [];
    const n = 16;
    const a = Math.min(this.regionA(), this.regionB());
    const b = Math.max(this.regionA(), this.regionB());
    const span = Math.max(0.5, b - a);

    for (const item of this.exprs3d()) {
      if (!item.visible) continue;
      const fn = this.math.compileFn(item.expr);
      if (!fn) continue;

      const fill = hexToRgba(item.color, this.opacity());
      const wallFill = hexToRgba(item.color, Math.max(0.1, this.opacity() * 0.55));
      const stroke = hexToRgba(item.color, Math.min(0.85, this.opacity() + 0.25));

      for (let i = 0; i < n; i++) {
        const x0 = a + (span * i) / n;
        const x1 = a + (span * (i + 1)) / n;
        for (let j = 0; j < n; j++) {
          const y0 = a + (span * j) / n;
          const y1 = a + (span * (j + 1)) / n;
          const z00 = fn({ x: x0, y: y0 });
          const z10 = fn({ x: x1, y: y0 });
          const z11 = fn({ x: x1, y: y1 });
          const z01 = fn({ x: x0, y: y1 });
          if (
            !Number.isFinite(z00) ||
            !Number.isFinite(z10) ||
            !Number.isFinite(z11) ||
            !Number.isFinite(z01)
          ) {
            continue;
          }
          const pts = [
            project(x0, y0, z00),
            project(x1, y0, z10),
            project(x1, y1, z11),
            project(x0, y1, z01),
          ];
          const depth = (pts[0].depth + pts[1].depth + pts[2].depth + pts[3].depth) / 4;
          quads.push({ pts, depth, fill, stroke });

          // Translucent vertical volume walls along outer edges down to z = 0
          if (this.shadeRegion()) {
            const addWall = (xa: number, ya: number, za: number, xb: number, yb: number, zb: number) => {
              const wpts = [
                project(xa, ya, 0),
                project(xb, yb, 0),
                project(xb, yb, zb),
                project(xa, ya, za),
              ];
              const wdepth = (wpts[0].depth + wpts[1].depth + wpts[2].depth + wpts[3].depth) / 4;
              quads.push({ pts: wpts, depth: wdepth, fill: wallFill, stroke });
            };
            if (i === 0) addWall(x0, y0, z00, x0, y1, z01);
            if (i === n - 1) addWall(x1, y0, z10, x1, y1, z11);
            if (j === 0) addWall(x0, y0, z00, x1, y0, z10);
            if (j === n - 1) addWall(x0, y1, z01, x1, y1, z11);
          }
        }
      }
    }

    quads.sort((q1, q2) => q2.depth - q1.depth);
    ctx.lineWidth = 0.7;
    for (const q of quads) {
      ctx.fillStyle = q.fill;
      ctx.strokeStyle = q.stroke;
      ctx.beginPath();
      ctx.moveTo(q.pts[0].px, q.pts[0].py);
      ctx.lineTo(q.pts[1].px, q.pts[1].py);
      ctx.lineTo(q.pts[2].px, q.pts[2].py);
      ctx.lineTo(q.pts[3].px, q.pts[3].py);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }
}
