import { Injectable } from '@angular/core';
import {
  ActividadEvaluada,
  Calificacion,
  ConfiguracionNotas,
  createDefaultConfiguracionNotas,
  Estudiante,
  formatNombreEstudiante,
} from '../models';

export interface ResultadoCorte {
  corteId: string;
  nombre: string;
  pesoPorcentaje: number;
  /** Nota calculada en escala `0..notaMaxima` (null si no hay actividades calificadas/evaluables). */
  nota: number | null;
  /** Puntos aportados al total del curso (en escala `0..notaMaxima`). */
  aporte: number;
  /** Porcentaje de ponderación ya evaluado en este corte (0..100). */
  pesoEvaluado: number;
  /** Total de ponderación configurada en las actividades de este corte. */
  pesoTotal: number;
}

export interface ResultadoEstudiante {
  estudianteId: string;
  cortes: ResultadoCorte[];
  /** Suma de aportes ya calificados en escala `0..notaMaxima` (acumulado actual). */
  notaAcumulada: number;
  /** Nota proyectada / proporcional al peso evaluado (null si nada evaluado aún). */
  notaFinal: number | null;
  /** Porcentaje total de la ponderación del curso que ya tiene nota o cuenta como 0. */
  porcentajeEvaluado: number;
  /** Estado respecto a `config.notaMinimaAprobacion`. */
  estado: 'aprobado' | 'reprobado' | 'pendiente';
}

export interface ResumenActividad {
  actividadId: string;
  calificadas: number;
  ausentes: number;
  exentas: number;
  pendientes: number;
  promedio: number | null;
  maximo: number | null;
  minimo: number | null;
}

export interface ResumenCurso {
  totalEstudiantes: number;
  evaluados: number;
  aprobados: number;
  reprobados: number;
  pendientes: number;
  promedioGeneral: number | null;
}

export interface FilaCsvEstudiante {
  fila: number;
  carnet: string;
  nombres: string;
  apellidos: string;
  correo: string;
  error?: string;
}

export function roundTo(value: number, decimals: number): number {
  const factor = 10 ** Math.max(0, Math.min(4, decimals));
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

function resolveRatio(
  cal: Calificacion | undefined,
  actividad: ActividadEvaluada,
  politicaSinCalificar: ConfiguracionNotas['politicaSinCalificar'],
): { ratio: number; cuenta: boolean } {
  if (!cal || cal.estado === 'pendiente' || (cal.estado === 'calificada' && cal.puntaje === null)) {
    if (politicaSinCalificar === 'cero') return { ratio: 0, cuenta: true };
    return { ratio: 0, cuenta: false };
  }
  if (cal.estado === 'exenta') {
    return { ratio: 0, cuenta: false };
  }
  if (cal.estado === 'ausente') {
    return { ratio: 0, cuenta: true };
  }
  const max = actividad.puntajeMaximo > 0 ? actividad.puntajeMaximo : 1;
  const score = Math.max(0, Math.min(max, cal.puntaje ?? 0));
  return { ratio: score / max, cuenta: true };
}

/**
 * Servicio puro para cálculo de notas, estadísticas e importación/exportación CSV.
 * No fija reglas institucionales: todo depende de `ConfiguracionNotas`.
 */
@Injectable({ providedIn: 'root' })
export class CalificacionesCalcService {
  calcularEstudiante(
    estudianteId: string,
    actividades: ActividadEvaluada[],
    calificaciones: Calificacion[],
    configInput?: ConfiguracionNotas,
  ): ResultadoEstudiante {
    const config = configInput ?? createDefaultConfiguracionNotas();
    const calMap = new Map<string, Calificacion>();
    for (const c of calificaciones) {
      if (c.estudianteId === estudianteId) calMap.set(c.actividadId, c);
    }

    const cortesResultados: ResultadoCorte[] = [];
    let notaAcumuladaRaw = 0;
    let pesoEvaluadoGlobal = 0;
    let pesoTotalGlobal = 0;

    for (const corte of config.cortes) {
      const acts = actividades.filter((a) => a.corteId === corte.id);
      let weightedSum = 0;
      let pesoEvaluadoCorte = 0;
      let pesoTotalCorte = 0;

      for (const act of acts) {
        const peso = Math.max(0, act.ponderacion || 0);
        pesoTotalCorte += peso;
        const cal = calMap.get(act.id);
        const { ratio, cuenta } = resolveRatio(cal, act, config.politicaSinCalificar);
        if (cuenta && peso > 0) {
          weightedSum += ratio * peso;
          pesoEvaluadoCorte += peso;
        }
      }

      if (config.modoPonderacion === 'corte') {
        const notaCorte =
          pesoEvaluadoCorte > 0
            ? (weightedSum / pesoEvaluadoCorte) * config.notaMaxima
            : null;
        const fraccionEvaluada =
          pesoTotalCorte > 0 ? Math.min(1, pesoEvaluadoCorte / pesoTotalCorte) : 0;
        const aporte =
          notaCorte !== null
            ? (notaCorte * (corte.pesoPorcentaje / 100)) * fraccionEvaluada
            : 0;
        const aporteProyectado =
          notaCorte !== null ? notaCorte * (corte.pesoPorcentaje / 100) : 0;

        notaAcumuladaRaw += aporte;
        pesoEvaluadoGlobal += corte.pesoPorcentaje * fraccionEvaluada;
        pesoTotalGlobal += corte.pesoPorcentaje;

        cortesResultados.push({
          corteId: corte.id,
          nombre: corte.nombre,
          pesoPorcentaje: corte.pesoPorcentaje,
          nota: notaCorte !== null ? roundTo(notaCorte, config.decimales) : null,
          aporte: roundTo(aporteProyectado, config.decimales),
          pesoEvaluado: roundTo(pesoEvaluadoCorte, 1),
          pesoTotal: roundTo(pesoTotalCorte, 1),
        });
      } else {
        // modoPonderacion === 'curso': ponderación de actividades suma sobre 100% del curso
        const aporte = (weightedSum / 100) * config.notaMaxima;
        const notaCorte =
          pesoEvaluadoCorte > 0
            ? (weightedSum / pesoEvaluadoCorte) * config.notaMaxima
            : null;

        notaAcumuladaRaw += aporte;
        pesoEvaluadoGlobal += pesoEvaluadoCorte;
        pesoTotalGlobal += pesoTotalCorte;

        cortesResultados.push({
          corteId: corte.id,
          nombre: corte.nombre,
          pesoPorcentaje: roundTo(pesoTotalCorte, 1),
          nota: notaCorte !== null ? roundTo(notaCorte, config.decimales) : null,
          aporte: roundTo(aporte, config.decimales),
          pesoEvaluado: roundTo(pesoEvaluadoCorte, 1),
          pesoTotal: roundTo(pesoTotalCorte, 1),
        });
      }
    }

    const notaAcumulada = roundTo(notaAcumuladaRaw, config.decimales);
    const porcentajeEvaluado = roundTo(pesoEvaluadoGlobal, 1);

    let notaFinal: number | null = null;
    if (pesoEvaluadoGlobal > 0) {
      if (config.modoPonderacion === 'curso') {
        const denom = Math.max(pesoEvaluadoGlobal, 0.0001);
        notaFinal = roundTo((notaAcumuladaRaw / denom) * 100, config.decimales);
      } else {
        const sumAporte = cortesResultados.reduce((acc, c) => acc + c.aporte, 0);
        const sumPesoConNota = cortesResultados
          .filter((c) => c.nota !== null)
          .reduce((acc, c) => acc + c.pesoPorcentaje, 0);
        notaFinal =
          sumPesoConNota > 0
            ? roundTo((sumAporte / sumPesoConNota) * 100, config.decimales)
            : null;
      }
    }

    // Clamp notaFinal to [0, notaMaxima]
    if (notaFinal !== null) {
      notaFinal = roundTo(Math.max(0, Math.min(config.notaMaxima, notaFinal)), config.decimales);
    }

    let estado: ResultadoEstudiante['estado'] = 'pendiente';
    if (notaFinal !== null && (pesoEvaluadoGlobal > 0 || pesoTotalGlobal > 0)) {
      estado = notaFinal >= config.notaMinimaAprobacion ? 'aprobado' : 'reprobado';
    }

    return {
      estudianteId,
      cortes: cortesResultados,
      notaAcumulada,
      notaFinal,
      porcentajeEvaluado,
      estado,
    };
  }

  resumirActividad(
    actividad: ActividadEvaluada,
    estudianteIds: string[],
    calificaciones: Calificacion[],
    decimales = 1,
  ): ResumenActividad {
    const map = new Map<string, Calificacion>();
    for (const c of calificaciones) {
      if (c.actividadId === actividad.id) map.set(c.estudianteId, c);
    }
    let calificadas = 0;
    let ausentes = 0;
    let exentas = 0;
    let pendientes = 0;
    const puntajes: number[] = [];

    for (const eid of estudianteIds) {
      const cal = map.get(eid);
      if (!cal || cal.estado === 'pendiente' || (cal.estado === 'calificada' && cal.puntaje === null)) {
        pendientes++;
      } else if (cal.estado === 'exenta') {
        exentas++;
      } else if (cal.estado === 'ausente') {
        ausentes++;
        puntajes.push(0);
      } else {
        calificadas++;
        puntajes.push(cal.puntaje ?? 0);
      }
    }

    if (puntajes.length === 0) {
      return {
        actividadId: actividad.id,
        calificadas,
        ausentes,
        exentas,
        pendientes,
        promedio: null,
        maximo: null,
        minimo: null,
      };
    }

    const sum = puntajes.reduce((a, b) => a + b, 0);
    return {
      actividadId: actividad.id,
      calificadas,
      ausentes,
      exentas,
      pendientes,
      promedio: roundTo(sum / puntajes.length, decimales),
      maximo: roundTo(Math.max(...puntajes), decimales),
      minimo: roundTo(Math.min(...puntajes), decimales),
    };
  }

  resumirCurso(resultados: ResultadoEstudiante[], decimales = 1): ResumenCurso {
    const aprobados = resultados.filter((r) => r.estado === 'aprobado').length;
    const reprobados = resultados.filter((r) => r.estado === 'reprobado').length;
    const pendientes = resultados.filter((r) => r.estado === 'pendiente').length;
    const conNota = resultados.filter((r) => r.notaFinal !== null).map((r) => r.notaFinal as number);
    const promedioGeneral =
      conNota.length > 0
        ? roundTo(conNota.reduce((a, b) => a + b, 0) / conNota.length, decimales)
        : null;

    return {
      totalEstudiantes: resultados.length,
      evaluados: conNota.length,
      aprobados,
      reprobados,
      pendientes,
      promedioGeneral,
    };
  }

  /**
   * Parsea un CSV de estudiantes con encabezados flexibles (`carnet`, `nombres`, `apellidos`, `correo`).
   * Soporta separador coma o punto y coma y comillas dobles.
   */
  parsearCsvEstudiantes(texto: string): FilaCsvEstudiante[] {
    const clean = texto.replace(/^\uFEFF/, '').trim();
    if (!clean) return [];

    const lines = clean.split(/\r?\n/).filter((l) => l.trim().length > 0);
    if (lines.length === 0) return [];

    const first = lines[0];
    const delim = (first.match(/;/g)?.length ?? 0) > (first.match(/,/g)?.length ?? 0) ? ';' : ',';
    const parseLine = (line: string): string[] => {
      const cells: string[] = [];
      let cur = '';
      let inQuotes = false;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === '"') {
          if (inQuotes && line[i + 1] === '"') {
            cur += '"';
            i++;
          } else {
            inQuotes = !inQuotes;
          }
        } else if (ch === delim && !inQuotes) {
          cells.push(cur.trim());
          cur = '';
        } else {
          cur += ch;
        }
      }
      cells.push(cur.trim());
      return cells;
    };

    const headerRaw = parseLine(lines[0]).map((h) =>
      h
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .trim(),
    );

    const hasHeader = headerRaw.some((h) =>
      ['carnet', 'nombre', 'nombres', 'apellido', 'apellidos', 'correo', 'email'].includes(h),
    );

    const idx = {
      carnet: headerRaw.findIndex((h) => h.includes('carnet') || h.includes('codigo') || h === 'id'),
      nombres: headerRaw.findIndex((h) => h === 'nombres' || h === 'nombre' || h === 'first_name'),
      apellidos: headerRaw.findIndex(
        (h) => h === 'apellidos' || h === 'apellido' || h === 'last_name',
      ),
      correo: headerRaw.findIndex((h) => h.includes('correo') || h.includes('email') || h.includes('mail')),
    };

    const startRow = hasHeader ? 1 : 0;
    const rows: FilaCsvEstudiante[] = [];

    for (let i = startRow; i < lines.length; i++) {
      const cols = parseLine(lines[i]);
      const carnet = hasHeader ? (idx.carnet >= 0 ? cols[idx.carnet] ?? '' : '') : cols[0] ?? '';
      const nombres = hasHeader ? (idx.nombres >= 0 ? cols[idx.nombres] ?? '' : '') : cols[1] ?? '';
      const apellidos = hasHeader
        ? idx.apellidos >= 0
          ? cols[idx.apellidos] ?? ''
          : ''
        : cols[2] ?? '';
      const correo = hasHeader ? (idx.correo >= 0 ? cols[idx.correo] ?? '' : '') : cols[3] ?? '';

      let error: string | undefined;
      if (!nombres && !apellidos) {
        error = 'Faltan nombres y apellidos';
      } else if (correo && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) {
        error = 'Correo inválido';
      }

      rows.push({
        fila: i + 1,
        carnet,
        nombres,
        apellidos,
        correo,
        error,
      });
    }

    return rows;
  }

  /** Exporta la sábana de notas del curso en formato CSV compatible con Excel (UTF-8). */
  generarCsvNotas(
    estudiantes: Estudiante[],
    actividades: ActividadEvaluada[],
    calificaciones: Calificacion[],
    config?: ConfiguracionNotas,
  ): string {
    const cfg = config ?? createDefaultConfiguracionNotas();
    const esc = (v: string | number | null | undefined): string => {
      const s = v === null || v === undefined ? '' : String(v);
      return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };

    const header = [
      'Carnet',
      'Estudiante',
      ...actividades.map((a) => `${a.titulo} (/${a.puntajeMaximo})`),
      ...cfg.cortes.map((c) => `${c.nombre}`),
      'Acumulado',
      'Nota Final',
      '% Evaluado',
      'Estado',
    ];

    const calMap = new Map<string, Calificacion>();
    for (const c of calificaciones) {
      calMap.set(`${c.actividadId}|${c.estudianteId}`, c);
    }

    const lines = [header.map(esc).join(',')];

    for (const est of estudiantes) {
      const res = this.calcularEstudiante(est.id, actividades, calificaciones, cfg);
      const notasAct = actividades.map((a) => {
        const cal = calMap.get(`${a.id}|${est.id}`);
        if (!cal || cal.estado === 'pendiente') return '';
        if (cal.estado === 'ausente') return 'AUS';
        if (cal.estado === 'exenta') return 'EX';
        return cal.puntaje ?? '';
      });
      const notasCortes = cfg.cortes.map(
        (c) => res.cortes.find((rc) => rc.corteId === c.id)?.nota ?? '',
      );
      lines.push(
        [
          est.carnet ?? '',
          formatNombreEstudiante(est),
          ...notasAct,
          ...notasCortes,
          res.notaAcumulada,
          res.notaFinal ?? '',
          `${res.porcentajeEvaluado}%`,
          res.estado,
        ]
          .map(esc)
          .join(','),
      );
    }

    return '\uFEFF' + lines.join('\r\n');
  }
}
