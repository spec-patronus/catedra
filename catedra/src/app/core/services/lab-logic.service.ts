import { Injectable } from '@angular/core';

export interface IntegralResult1D {
  riemann: number;
  simpson: number;
  errorAbs: number;
  bars: { x: number; w: number; h: number }[];
}

export interface CncSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  rapid: boolean;
  spindle: boolean;
  feed: number;
}

export interface CncParseResult {
  segments: CncSegment[];
  totalLength: number;
  cutLength: number;
  estimatedMinutes: number;
  bounds: { minX: number; maxX: number; minY: number; maxY: number };
}

export interface MaterialIng {
  nombre: string;
  densidadKgM3: number;
  moduloElasticidadGPa: number;
  limiteFluenciaMPa: number;
}

export const MATERIALES_INGENIERIA: readonly MaterialIng[] = [
  { nombre: 'Acero AISI 1020', densidadKgM3: 7870, moduloElasticidadGPa: 205, limiteFluenciaMPa: 350 },
  { nombre: 'Acero Inoxidable 304', densidadKgM3: 8000, moduloElasticidadGPa: 193, limiteFluenciaMPa: 215 },
  { nombre: 'Aluminio 6061-T6', densidadKgM3: 2700, moduloElasticidadGPa: 68.9, limiteFluenciaMPa: 276 },
  { nombre: 'Titanio Ti-6Al-4V', densidadKgM3: 4430, moduloElasticidadGPa: 113.8, limiteFluenciaMPa: 880 },
  { nombre: 'Cobre C11000', densidadKgM3: 8940, moduloElasticidadGPa: 117, limiteFluenciaMPa: 70 },
  { nombre: 'Latón C36000', densidadKgM3: 8500, moduloElasticidadGPa: 97, limiteFluenciaMPa: 310 },
  { nombre: 'Hierro fundido gris', densidadKgM3: 7150, moduloElasticidadGPa: 100, limiteFluenciaMPa: 150 },
  { nombre: 'ABS (Polímero)', densidadKgM3: 1040, moduloElasticidadGPa: 2.3, limiteFluenciaMPa: 42 },
  { nombre: 'Nylon 6/6', densidadKgM3: 1140, moduloElasticidadGPa: 2.8, limiteFluenciaMPa: 55 },
  { nombre: 'Fibra de carbono (compósito)', densidadKgM3: 1600, moduloElasticidadGPa: 140, limiteFluenciaMPa: 1200 },
];

export type UnitCategory = 'Longitud' | 'Presión' | 'Fuerza' | 'Energía' | 'Potencia' | 'Temperatura';

const LINEAR_FACTORS: Record<Exclude<UnitCategory, 'Temperatura'>, Record<string, number>> = {
  Longitud: { m: 1, cm: 0.01, mm: 0.001, km: 1000, in: 0.0254, ft: 0.3048 },
  Presión: { Pa: 1, kPa: 1000, MPa: 1e6, bar: 1e5, psi: 6894.757, atm: 101325 },
  Fuerza: { N: 1, kN: 1000, lbf: 4.448222, kgf: 9.80665 },
  Energía: { J: 1, kJ: 1000, cal: 4.184, kcal: 4184, kWh: 3.6e6, BTU: 1055.056 },
  Potencia: { W: 1, kW: 1000, hp: 745.6999, 'BTU/h': 0.293071 },
};

@Injectable({ providedIn: 'root' })
export class LabLogicService {
  riemannIntegral1D(
    fn: (x: number) => number,
    a: number,
    b: number,
    n: number,
  ): IntegralResult1D {
    const steps = Math.max(1, Math.min(200, Math.round(n)));
    const dx = (b - a) / steps;
    let riemann = 0;
    const bars: { x: number; w: number; h: number }[] = [];

    for (let i = 0; i < steps; i++) {
      const xLeft = a + i * dx;
      const xMid = xLeft + dx / 2;
      const y = fn(xMid);
      if (Number.isFinite(y)) {
        riemann += y * dx;
        bars.push({ x: xLeft, w: dx, h: y });
      }
    }

    // Simpson 1/3 con 100 subintervalos pares para referencia
    const m = 100;
    const h = (b - a) / m;
    let sum = (fn(a) || 0) + (fn(b) || 0);
    for (let i = 1; i < m; i++) {
      const y = fn(a + i * h);
      if (Number.isFinite(y)) {
        sum += (i % 2 === 0 ? 2 : 4) * y;
      }
    }
    const simpson = (sum * h) / 3;

    return {
      riemann,
      simpson,
      errorAbs: Math.abs(riemann - simpson),
      bars,
    };
  }

  midpointIntegral2D(
    fn: (x: number, y: number) => number,
    ax: number,
    bx: number,
    ay: number,
    by: number,
    nx = 24,
    ny = 24,
  ): number {
    const dx = (bx - ax) / nx;
    const dy = (by - ay) / ny;
    let total = 0;
    for (let i = 0; i < nx; i++) {
      const x = ax + (i + 0.5) * dx;
      for (let j = 0; j < ny; j++) {
        const y = ay + (j + 0.5) * dy;
        const val = fn(x, y);
        if (Number.isFinite(val)) {
          total += val * dx * dy;
        }
      }
    }
    return total;
  }

  parseCncGcode(gcode: string): CncParseResult {
    const lines = gcode.split(/\r?\n/);
    let x = 0;
    let y = 0;
    let abs = true;
    let feed = 300;
    let spindle = false;
    let motion: 0 | 1 | 2 | 3 = 0;

    const segments: CncSegment[] = [];
    let totalLength = 0;
    let cutLength = 0;
    let minX = 0;
    let maxX = 0;
    let minY = 0;
    let maxY = 0;

    const updateBounds = (px: number, py: number) => {
      minX = Math.min(minX, px);
      maxX = Math.max(maxX, px);
      minY = Math.min(minY, py);
      maxY = Math.max(maxY, py);
    };

    for (const rawLine of lines) {
      const line = rawLine.replace(/\(.*?\)|;.*/g, '').trim().toUpperCase();
      if (!line) continue;

      const tokens = line.match(/[A-Z]-?\d+(\.\d+)?/g) ?? [];
      let nx = x;
      let ny = y;
      let iOff = 0;
      let jOff = 0;
      let hasMove = false;

      for (const tk of tokens) {
        const code = tk[0];
        const val = Number(tk.slice(1));
        if (Number.isNaN(val)) continue;
        if (code === 'G') {
          if (val === 0) motion = 0;
          else if (val === 1) motion = 1;
          else if (val === 2) motion = 2;
          else if (val === 3) motion = 3;
          else if (val === 90) abs = true;
          else if (val === 91) abs = false;
        } else if (code === 'M') {
          if (val === 3 || val === 4) spindle = true;
          else if (val === 5) spindle = false;
        } else if (code === 'F') {
          feed = Math.max(1, val);
        } else if (code === 'X') {
          nx = abs ? val : x + val;
          hasMove = true;
        } else if (code === 'Y') {
          ny = abs ? val : y + val;
          hasMove = true;
        } else if (code === 'I') {
          iOff = val;
        } else if (code === 'J') {
          jOff = val;
        }
      }

      if (!hasMove) continue;

      if (motion === 2 || motion === 3) {
        const cx = x + iOff;
        const cy = y + jOff;
        const r = Math.hypot(x - cx, y - cy);
        const startA = Math.atan2(y - cy, x - cx);
        let endA = Math.atan2(ny - cy, nx - cx);
        if (motion === 2) {
          if (endA >= startA) endA -= Math.PI * 2;
        } else {
          if (endA <= startA) endA += Math.PI * 2;
        }
        const steps = 16;
        let px = x;
        let py = y;
        for (let s = 1; s <= steps; s++) {
          const a = startA + ((endA - startA) * s) / steps;
          const sx = cx + r * Math.cos(a);
          const sy = cy + r * Math.sin(a);
          const len = Math.hypot(sx - px, sy - py);
          segments.push({ x1: px, y1: py, x2: sx, y2: sy, rapid: false, spindle, feed });
          totalLength += len;
          cutLength += len;
          updateBounds(sx, sy);
          px = sx;
          py = sy;
        }
      } else {
        const len = Math.hypot(nx - x, ny - y);
        const rapid = motion === 0;
        segments.push({ x1: x, y1: y, x2: nx, y2: ny, rapid, spindle, feed });
        totalLength += len;
        if (!rapid) cutLength += len;
        updateBounds(nx, ny);
      }

      x = nx;
      y = ny;
    }

    const estimatedMinutes = segments.reduce((acc, s) => {
      const len = Math.hypot(s.x2 - s.x1, s.y2 - s.y1);
      return acc + len / (s.rapid ? 2500 : s.feed);
    }, 0);

    return {
      segments,
      totalLength,
      cutLength,
      estimatedMinutes,
      bounds: { minX, maxX, minY, maxY },
    };
  }

  getUnitsForCategory(cat: UnitCategory): string[] {
    if (cat === 'Temperatura') return ['°C', '°F', 'K'];
    return Object.keys(LINEAR_FACTORS[cat]);
  }

  convertUnit(cat: UnitCategory, from: string, to: string, value: number): number {
    if (cat === 'Temperatura') {
      let celsius = value;
      if (from === '°F') celsius = ((value - 32) * 5) / 9;
      else if (from === 'K') celsius = value - 273.15;

      if (to === '°F') return (celsius * 9) / 5 + 32;
      if (to === 'K') return celsius + 273.15;
      return celsius;
    }
    const table = LINEAR_FACTORS[cat];
    const base = value * (table[from] ?? 1);
    return base / (table[to] ?? 1);
  }
}
