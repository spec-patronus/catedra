import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import {
  LabLogicService,
  MATERIALES_INGENIERIA,
  UnitCategory,
} from '../../core/services/lab-logic.service';
import { MathEngineService } from '../../core/services/math-engine.service';
import { GeogebraGrapher } from '../../shared/components/geogebra-grapher/geogebra-grapher';
import { IconName, UiCard, UiChip, UiSegmented } from '../../shared/ui';

type LabTab = 'graf' | 'integ' | 'sim' | 'cnc' | 'ing';

@Component({
  selector: 'app-laboratorio',
  imports: [UiCard, UiChip, UiSegmented, GeogebraGrapher],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="page-head">
      <div>
        <h1>Laboratorio científico e ingeniería</h1>
        <p class="sub">Graficadora GeoGebra 1D/2D/3D (áreas y volúmenes transparentes), mathjs + KaTeX</p>
      </div>
      <ui-segmented
        [options]="tabs"
        [value]="tab()"
        ariaLabel="Herramientas del laboratorio"
        (changed)="tab.set($any($event))"
      />
    </header>

    @switch (tab()) {
      @case ('graf') {
        <div class="ggb-host">
          <app-geogebra-grapher initialMode="2d" />
        </div>
      }

      @case ('integ') {
        <ui-card>
          <h2>Integración numérica (Riemann vs Simpson)</h2>
          <div class="ctrl-row">
            <label class="lbl" style="flex: 2">
              f(x)
              <input
                class="field-input"
                [value]="intExpr()"
                (input)="intExpr.set($any($event.target).value)"
              />
            </label>
            <label class="lbl">
              a
              <input
                class="field-input"
                type="number"
                [value]="intA()"
                (input)="intA.set(+$any($event.target).value)"
              />
            </label>
            <label class="lbl">
              b
              <input
                class="field-input"
                type="number"
                [value]="intB()"
                (input)="intB.set(+$any($event.target).value)"
              />
            </label>
            <label class="lbl">
              Rectángulos (n = {{ intN() }})
              <input
                type="range"
                min="2"
                max="100"
                [value]="intN()"
                (input)="intN.set(+$any($event.target).value)"
              />
            </label>
          </div>
          @if (integralRes(); as r) {
            <div class="stats-row">
              <ui-chip tone="accent">Riemann: {{ r.riemann.toFixed(5) }}</ui-chip>
              <ui-chip tone="ok">Simpson (ref): {{ r.simpson.toFixed(5) }}</ui-chip>
              <ui-chip tone="warn">Error |Δ|: {{ r.errorAbs.toExponential(2) }}</ui-chip>
            </div>
          }
          <canvas #canvasInt class="lab-canvas"></canvas>
        </ui-card>
      }

      @case ('sim') {
        <ui-card>
          <h2>Simulación de difusión de calor 2D</h2>
          <p class="mu">Haz clic o arrastra sobre la placa para aplicar una fuente de calor.</p>
          <div class="ctrl-row">
            <button type="button" class="btn sm primary" (click)="simStep()">Avanzar difusión</button>
            <button type="button" class="btn sm" (click)="resetHeat()">Reiniciar placa</button>
          </div>
          <canvas
            #canvasHeat
            class="lab-canvas"
            (pointerdown)="heatPointer($event)"
            (pointermove)="heatMove($event)"
            (pointerup)="heating = false"
            (pointerleave)="heating = false"
          ></canvas>
        </ui-card>
      }

      @case ('cnc') {
        <div class="grid-2">
          <ui-card>
            <h2>Código G / M</h2>
            <textarea
              class="field-input mono"
              rows="12"
              [value]="gcode()"
              (input)="gcode.set($any($event.target).value)"
            ></textarea>
            <div class="stats-row" style="margin-top: 10px">
              <ui-chip tone="accent">Longitud corte: {{ cncRes().cutLength.toFixed(1) }} mm</ui-chip>
              <ui-chip>Total: {{ cncRes().totalLength.toFixed(1) }} mm</ui-chip>
              <ui-chip tone="ok">Tiempo est.: {{ (cncRes().estimatedMinutes * 60).toFixed(1) }} s</ui-chip>
            </div>
            <label class="lbl" style="margin-top: 8px">
              Progreso de trayectoria ({{ cncProgress() }}%)
              <input
                type="range"
                min="0"
                max="100"
                [value]="cncProgress()"
                (input)="cncProgress.set(+$any($event.target).value)"
              />
            </label>
          </ui-card>
          <ui-card>
            <h2>Trayectoria XY</h2>
            <canvas #canvasCnc class="lab-canvas"></canvas>
          </ui-card>
        </div>
      }

      @case ('ing') {
        <div class="grid-2">
          <ui-card>
            <h2>Conversor de unidades</h2>
            <div class="ctrl-row">
              <label class="lbl">
                Magnitud
                <select
                  class="field-input"
                  [value]="unitCat()"
                  (change)="onCatChange($any($event.target).value)"
                >
                  @for (c of categories; track c) {
                    <option [value]="c">{{ c }}</option>
                  }
                </select>
              </label>
              <label class="lbl">
                Valor
                <input
                  class="field-input"
                  type="number"
                  [value]="unitVal()"
                  (input)="unitVal.set(+$any($event.target).value)"
                />
              </label>
              <label class="lbl">
                De
                <select
                  class="field-input"
                  [value]="unitFrom()"
                  (change)="unitFrom.set($any($event.target).value)"
                >
                  @for (u of currentUnits(); track u) {
                    <option [value]="u">{{ u }}</option>
                  }
                </select>
              </label>
              <label class="lbl">
                A
                <select
                  class="field-input"
                  [value]="unitTo()"
                  (change)="unitTo.set($any($event.target).value)"
                >
                  @for (u of currentUnits(); track u) {
                    <option [value]="u">{{ u }}</option>
                  }
                </select>
              </label>
            </div>
            <div class="conv-res">
              {{ unitVal() }} {{ unitFrom() }} = <strong>{{ convertedVal().toFixed(4) }} {{ unitTo() }}</strong>
            </div>
          </ui-card>

          <ui-card>
            <h2>Catálogo de materiales</h2>
            <input
              class="field-input"
              style="margin-bottom: 10px"
              [value]="matQuery()"
              (input)="matQuery.set($any($event.target).value)"
              placeholder="Filtrar material..."
            />
            <div class="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Material</th>
                    <th>ρ (kg/m³)</th>
                    <th>E (GPa)</th>
                    <th>Sy (MPa)</th>
                  </tr>
                </thead>
                <tbody>
                  @for (m of materialesFiltrados(); track m.nombre) {
                    <tr>
                      <td><strong>{{ m.nombre }}</strong></td>
                      <td>{{ m.densidadKgM3 }}</td>
                      <td>{{ m.moduloElasticidadGPa }}</td>
                      <td>{{ m.limiteFluenciaMPa }}</td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          </ui-card>
        </div>
      }
    }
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

    .tabs {
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
    }

    .grid-2 {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 310px), 1fr));
      gap: 16px;
    }

    h2 {
      margin: 0 0 10px;
      font-size: 16px;
      color: var(--ac);
    }

    .ctrl-row {
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
      margin-bottom: 10px;
      align-items: flex-end;
    }

    .lbl {
      display: flex;
      flex-direction: column;
      gap: 4px;
      font-size: 12px;
      color: var(--mu);
    }

    .katex-box {
      padding: 6px 10px;
      background: var(--bg);
      border-radius: 9px;
      margin-bottom: 10px;
      font-size: 14px;
    }

    .lab-canvas {
      width: 100%;
      height: 300px;
      background: var(--bg);
      border: 1px solid var(--ln);
      border-radius: var(--r);
      display: block;
    }

    .stats-row {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
      margin-bottom: 10px;
    }

    .mono {
      font-family: var(--mono);
      font-size: 12.5px;
    }

    .conv-res {
      padding: 14px;
      background: var(--bg);
      border: 1px solid var(--ln);
      border-radius: var(--r);
      font-size: 18px;
    }

    .table-wrap {
      overflow-x: auto;
    }

    table {
      width: 100%;
      border-collapse: collapse;
    }

    th,
    td {
      border: 1px solid var(--ln);
      padding: 7px 8px;
      text-align: left;
      font-size: 13px;
    }

    th {
      background: var(--gr);
      font-size: 12px;
    }

    .ggb-host {
      height: 580px;
      width: 100%;
    }

    .mu {
      color: var(--mu);
      font-size: 13px;
      margin: 0 0 8px;
    }
  `,
})
export class LaboratorioPage {
  private readonly math = inject(MathEngineService);
  private readonly lab = inject(LabLogicService);

  protected readonly tab = signal<LabTab>('graf');
  protected readonly tabs: { id: LabTab; label: string; icon: IconName }[] = [
    { id: 'graf', label: 'Graficadora 1D/2D/3D', icon: 'chart-line' },
    { id: 'integ', label: 'Integrales', icon: 'layers' },
    { id: 'sim', label: 'Simulaciones', icon: 'flask' },
    { id: 'cnc', label: 'CNC G/M', icon: 'settings' },
    { id: 'ing', label: 'Ingeniería', icon: 'ruler' },
  ];

  private readonly canvas2d = viewChild<ElementRef<HTMLCanvasElement>>('canvas2d');
  private readonly canvas3d = viewChild<ElementRef<HTMLCanvasElement>>('canvas3d');
  private readonly canvasInt = viewChild<ElementRef<HTMLCanvasElement>>('canvasInt');
  private readonly canvasHeat = viewChild<ElementRef<HTMLCanvasElement>>('canvasHeat');
  private readonly canvasCnc = viewChild<ElementRef<HTMLCanvasElement>>('canvasCnc');

  // 2D/3D
  protected readonly expr2d1 = signal('sin(x) * 2');
  protected readonly expr2d2 = signal('0.2 * x^2 - 2');
  protected readonly range2d = signal(8);
  protected readonly expr3d = signal('sin(sqrt(x^2 + y^2))');
  protected readonly rot3d = signal(0.6);

  protected readonly katex2d = computed(() =>
    this.math.renderKatexHtml(`f(x) = ${this.expr2d1()} \\quad | \\quad g(x) = ${this.expr2d2()}`),
  );

  // Integrales
  protected readonly intExpr = signal('x^2 + 1');
  protected readonly intA = signal(0);
  protected readonly intB = signal(3);
  protected readonly intN = signal(16);

  protected readonly integralRes = computed(() => {
    const fn = this.math.compileFn(this.intExpr());
    if (!fn) return null;
    return this.lab.riemannIntegral1D((x) => fn({ x }), this.intA(), this.intB(), this.intN());
  });

  // Calor 2D
  protected heating = false;
  private readonly cols = 48;
  private readonly rows = 30;
  private heatGrid = new Float32Array(48 * 30);

  // CNC
  protected readonly gcode = signal(
    'G90 M3\nG0 X10 Y10\nG1 X90 Y10 F400\nG1 X90 Y60\nG2 X60 Y90 I-30 J0\nG1 X10 Y90\nG1 X10 Y10\nM5',
  );
  protected readonly cncProgress = signal(100);
  protected readonly cncRes = computed(() => this.lab.parseCncGcode(this.gcode()));

  // Ingeniería
  protected readonly categories: UnitCategory[] = [
    'Longitud',
    'Presión',
    'Fuerza',
    'Energía',
    'Potencia',
    'Temperatura',
  ];
  protected readonly unitCat = signal<UnitCategory>('Presión');
  protected readonly unitVal = signal(1);
  protected readonly unitFrom = signal('atm');
  protected readonly unitTo = signal('psi');
  protected readonly matQuery = signal('');

  protected readonly currentUnits = computed(() => this.lab.getUnitsForCategory(this.unitCat()));
  protected readonly convertedVal = computed(() =>
    this.lab.convertUnit(this.unitCat(), this.unitFrom(), this.unitTo(), this.unitVal()),
  );
  protected readonly materialesFiltrados = computed(() => {
    const q = this.matQuery().trim().toLowerCase();
    return MATERIALES_INGENIERIA.filter((m) => !q || m.nombre.toLowerCase().includes(q));
  });

  constructor() {
    this.resetHeat();

    effect(() => {
      if (this.tab() !== 'graf') return;
      this.draw2D();
      this.draw3D();
    });

    effect(() => {
      if (this.tab() !== 'integ') return;
      this.drawIntegral();
    });

    effect(() => {
      if (this.tab() !== 'sim') return;
      this.drawHeat();
    });

    effect(() => {
      if (this.tab() !== 'cnc') return;
      this.drawCnc();
    });
  }

  private sizeCanvas(el?: HTMLCanvasElement): CanvasRenderingContext2D | null {
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      el.width = rect.width;
      el.height = rect.height;
    }
    return el.getContext('2d');
  }

  private draw2D(): void {
    const el = this.canvas2d()?.nativeElement;
    const ctx = this.sizeCanvas(el);
    if (!el || !ctx) return;

    const w = el.width;
    const h = el.height;
    const r = Math.max(1, this.range2d());
    ctx.clearRect(0, 0, w, h);

    const toPx = (x: number) => ((x + r) / (2 * r)) * w;
    const toPy = (y: number) => h / 2 - (y / (2 * r)) * h;

    ctx.strokeStyle = 'rgba(128,140,160,0.35)';
    ctx.beginPath();
    ctx.moveTo(0, h / 2);
    ctx.lineTo(w, h / 2);
    ctx.moveTo(w / 2, 0);
    ctx.lineTo(w / 2, h);
    ctx.stroke();

    const plot = (expr: string, color: string) => {
      const fn = this.math.compileFn(expr);
      if (!fn) return;
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      let started = false;
      for (let px = 0; px <= w; px += 2) {
        const x = -r + (px / w) * 2 * r;
        const y = fn({ x });
        if (!Number.isFinite(y)) {
          started = false;
          continue;
        }
        const py = toPy(y);
        if (!started) {
          ctx.moveTo(toPx(x), py);
          started = true;
        } else {
          ctx.lineTo(toPx(x), py);
        }
      }
      ctx.stroke();
    };

    plot(this.expr2d1(), '#1F4FD8');
    plot(this.expr2d2(), '#C47A00');
  }

  private draw3D(): void {
    const el = this.canvas3d()?.nativeElement;
    const ctx = this.sizeCanvas(el);
    if (!el || !ctx) return;
    const fn = this.math.compileFn(this.expr3d());
    if (!fn) return;

    const w = el.width;
    const h = el.height;
    ctx.clearRect(0, 0, w, h);

    const ang = this.rot3d();
    const cos = Math.cos(ang);
    const sin = Math.sin(ang);
    const proj = (x: number, y: number, z: number): [number, number] => {
      const rx = x * cos - y * sin;
      const ry = x * sin + y * cos;
      return [w / 2 + rx * 28, h / 2 + ry * 14 - z * 28];
    };

    ctx.strokeStyle = '#1F4FD8';
    ctx.lineWidth = 1;
    const n = 16;
    const lim = 3.5;
    for (let i = 0; i <= n; i++) {
      ctx.beginPath();
      for (let j = 0; j <= n; j++) {
        const x = -lim + (2 * lim * i) / n;
        const y = -lim + (2 * lim * j) / n;
        const z = fn({ x, y });
        const [px, py] = proj(x, y, Number.isFinite(z) ? z : 0);
        if (j === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
  }

  private drawIntegral(): void {
    const el = this.canvasInt()?.nativeElement;
    const ctx = this.sizeCanvas(el);
    const res = this.integralRes();
    const fn = this.math.compileFn(this.intExpr());
    if (!el || !ctx || !res || !fn) return;

    const w = el.width;
    const h = el.height;
    const a = this.intA();
    const b = this.intB();
    const span = Math.max(0.1, b - a);
    const maxY = Math.max(1, ...res.bars.map((bar) => Math.abs(bar.h) * 1.2));

    const toPx = (x: number) => 30 + ((x - a) / span) * (w - 60);
    const toPy = (y: number) => h - 30 - (y / maxY) * (h - 60);

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(31, 79, 216, 0.22)';
    ctx.strokeStyle = '#1F4FD8';
    for (const bar of res.bars) {
      const x1 = toPx(bar.x);
      const x2 = toPx(bar.x + bar.w);
      const y0 = toPy(0);
      const y1 = toPy(bar.h);
      ctx.fillRect(x1, Math.min(y0, y1), x2 - x1, Math.abs(y0 - y1));
      ctx.strokeRect(x1, Math.min(y0, y1), x2 - x1, Math.abs(y0 - y1));
    }

    ctx.strokeStyle = '#C47A00';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let i = 0; i <= 120; i++) {
      const x = a + (span * i) / 120;
      const y = fn({ x });
      if (i === 0) ctx.moveTo(toPx(x), toPy(y));
      else ctx.lineTo(toPx(x), toPy(y));
    }
    ctx.stroke();
  }

  protected resetHeat(): void {
    this.heatGrid.fill(0);
    for (let x = 20; x < 28; x++) {
      for (let y = 12; y < 18; y++) {
        this.heatGrid[y * this.cols + x] = 1;
      }
    }
    this.drawHeat();
  }

  protected simStep(): void {
    const next = new Float32Array(this.heatGrid.length);
    for (let y = 1; y < this.rows - 1; y++) {
      for (let x = 1; x < this.cols - 1; x++) {
        const idx = y * this.cols + x;
        next[idx] =
          this.heatGrid[idx] +
          0.2 *
            (this.heatGrid[idx - 1] +
              this.heatGrid[idx + 1] +
              this.heatGrid[idx - this.cols] +
              this.heatGrid[idx + this.cols] -
              4 * this.heatGrid[idx]);
      }
    }
    this.heatGrid = next;
    this.drawHeat();
  }

  protected heatPointer(e: PointerEvent): void {
    this.heating = true;
    this.heatMove(e);
  }

  protected heatMove(e: PointerEvent): void {
    if (!this.heating) return;
    const el = this.canvasHeat()?.nativeElement;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const gx = Math.floor(((e.clientX - rect.left) / rect.width) * this.cols);
    const gy = Math.floor(((e.clientY - rect.top) / rect.height) * this.rows);
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const x = gx + dx;
        const y = gy + dy;
        if (x > 0 && x < this.cols - 1 && y > 0 && y < this.rows - 1) {
          this.heatGrid[y * this.cols + x] = 1;
        }
      }
    }
    this.drawHeat();
  }

  private drawHeat(): void {
    const el = this.canvasHeat()?.nativeElement;
    const ctx = this.sizeCanvas(el);
    if (!el || !ctx) return;
    const cw = el.width / this.cols;
    const ch = el.height / this.rows;
    for (let y = 0; y < this.rows; y++) {
      for (let x = 0; x < this.cols; x++) {
        const t = Math.min(1, Math.max(0, this.heatGrid[y * this.cols + x]));
        ctx.fillStyle = `rgb(${Math.round(30 + t * 225)}, ${Math.round(50 + t * 90)}, ${Math.round(220 - t * 180)})`;
        ctx.fillRect(x * cw, y * ch, cw + 1, ch + 1);
      }
    }
  }

  private drawCnc(): void {
    const el = this.canvasCnc()?.nativeElement;
    const ctx = this.sizeCanvas(el);
    const res = this.cncRes();
    if (!el || !ctx) return;

    ctx.clearRect(0, 0, el.width, el.height);
    const { minX, maxX, minY, maxY } = res.bounds;
    const span = Math.max(10, maxX - minX, maxY - minY);
    const pad = 24;
    const scale = (Math.min(el.width, el.height) - pad * 2) / span;
    const tx = (x: number) => pad + (x - minX) * scale;
    const ty = (y: number) => el.height - pad - (y - minY) * scale;

    const limit = Math.ceil((res.segments.length * this.cncProgress()) / 100);
    for (let i = 0; i < limit; i++) {
      const s = res.segments[i];
      ctx.strokeStyle = s.rapid ? '#8FA3B5' : '#1F4FD8';
      ctx.setLineDash(s.rapid ? [4, 4] : []);
      ctx.lineWidth = s.rapid ? 1.5 : 2.5;
      ctx.beginPath();
      ctx.moveTo(tx(s.x1), ty(s.y1));
      ctx.lineTo(tx(s.x2), ty(s.y2));
      ctx.stroke();
    }
    ctx.setLineDash([]);
  }

  protected onCatChange(cat: UnitCategory): void {
    this.unitCat.set(cat);
    const units = this.lab.getUnitsForCategory(cat);
    this.unitFrom.set(units[0]);
    this.unitTo.set(units[1] ?? units[0]);
  }
}
