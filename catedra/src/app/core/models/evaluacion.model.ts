export type ModoPonderacion = 'curso' | 'corte';
export type PoliticaSinCalificar = 'excluir' | 'cero';
export type EstadoCalificacion = 'pendiente' | 'calificada' | 'ausente' | 'exenta';

export interface CorteEvaluativo {
  id: string;
  nombre: string;
  /** Peso porcentual del corte (0..100) cuando `modoPonderacion === 'corte'`. */
  pesoPorcentaje: number;
}

/**
 * Configuración totalmente editable por curso.
 * No impone reglas institucionales fijas: los valores por defecto son solo un punto de partida.
 */
export interface ConfiguracionNotas {
  notaMaxima: number;
  notaMinimaAprobacion: number;
  decimales: number;
  modoPonderacion: ModoPonderacion;
  politicaSinCalificar: PoliticaSinCalificar;
  cortes: CorteEvaluativo[];
}

export interface ActividadEvaluada {
  id: string;
  cursoId: string;
  corteId: string;
  titulo: string;
  puntajeMaximo: number;
  /** Ponderación porcentual (0..100). Según `modoPonderacion`: sobre el curso o sobre el corte. */
  ponderacion: number;
  fecha?: string; // ISO YYYY-MM-DD
  tareaId?: string;
  classroomCourseWorkId?: string;
  creadaPorApp?: boolean;
  updatedAt: string;
}

export interface Calificacion {
  id: string;
  actividadId: string;
  estudianteId: string;
  cursoId: string;
  puntaje: number | null;
  estado: EstadoCalificacion;
  comentario?: string;
  updatedAt: string;
}

export function createDefaultConfiguracionNotas(): ConfiguracionNotas {
  return {
    notaMaxima: 100,
    notaMinimaAprobacion: 60,
    decimales: 1,
    modoPonderacion: 'curso',
    politicaSinCalificar: 'excluir',
    cortes: [
      { id: 'corte-1', nombre: 'Corte 1', pesoPorcentaje: 50 },
      { id: 'corte-2', nombre: 'Corte 2', pesoPorcentaje: 50 },
    ],
  };
}

export function buildCalificacionId(actividadId: string, estudianteId: string): string {
  return `cal-${actividadId}-${estudianteId}`;
}
