import { MaterialItem } from './clase.model';

export type EstadoPlan = 'borrador' | 'listo' | 'entregado';
export type RegimenAcademico = 'IC' | 'IIC' | 'IIIC' | 'IT' | 'IIT' | 'IIIT' | 'IVT';
export type ModalidadPlan = 'Presencial' | 'Semipresencial';

export interface FasePlan {
  orden: number;
  nombre: string;
  accionDocente: string;
  participacionEstudiantes: string;
  tiempoMin?: number;
  recursos?: string;
  evidencia?: string;
}

export interface TecnicaPlan {
  codigo: string; // A01..A27
  nombre: string;
  fases: FasePlan[];
}

export interface EvaluacionPlan {
  funcion: '' | 'Diagnóstica' | 'Formativa' | 'Sumativa';
  modalidad: string;
  participacion: '' | 'Individual' | 'En pareja' | 'Grupal';
  agente: '' | 'Autoevaluación' | 'Coevaluación' | 'Heteroevaluación' | 'Combinada';
  enfoque: '' | 'Cualitativo' | 'Cuantitativo' | 'Mixto';
  ponderacion: string; // ej. '10 %' o 'N/A'
}

export interface TecnicaComplementariaInicio {
  nombre: string;
  descripcionBreve: string;
}

export interface EncuentroDiferenciado {
  numero: number;
  secuencia: string;
  tiempoMin: number;
  recursos: string;
}

export interface PlanClase {
  id: string;
  claseId: string;
  syllabusId?: string;
  estado: EstadoPlan;
  fechaPrimerEncuentro: string; // YYYY-MM-DDTHH:mm para semáforo 24 h
  asignatura: string;
  unidadIndex: number;
  unidadTitulo: string;
  /** Número de semana del período académico (ej. 1, 2, 3...) */
  semana?: number;
  /** Recursos específicos de esta semana (PDF, PPT, DOC, IMG, VID, LINK, etc.) */
  materiales?: MaterialItem[];
  facilitador: string;
  carreras: string;
  regimen: RegimenAcademico;
  modalidad: ModalidadPlan;
  fechaDesde: string;
  fechaHasta: string;
  frecuenciaSemanal: string;
  contenidos: string[];
  objetivos: string[];
  recursosDidacticos: string;
  inicio5Retroalimentacion: string;
  inicio6SaberesPrevios: string;
  inicio8Transversalizacion: string;
  tecnicasComplementariasInicio: TecnicaComplementariaInicio[];
  tecnicasDesarrollo: TecnicaPlan[];
  encuentrosDiferenciados: EncuentroDiferenciado[];
  evaluacion: EvaluacionPlan;
  cierreCodigo: string; // B01..B14
  cierreDescripcion: string;
  autoestudio: string[];
  postclase: string[];
  ajustesMetodologicos: string; // Art. 76 sin identificar estudiantes
  observaciones: string; // Art. 21 o "Ninguna"
  bibliografia: string;
  updatedAt: string;
}
