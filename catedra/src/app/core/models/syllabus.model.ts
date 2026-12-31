import { ModalidadPlan, RegimenAcademico } from './plan-clase.model';

export interface UnidadSyllabus {
  numero: number;
  titulo: string;
  horasPresenciales: number;
  horasIndependientes: number;
  contenidos: string[];
  objetivos: string[];
  semanas: MicroplanSemana[];
}

export interface MicroplanSemana {
  semana: number;
  unidadNumero: number;
  contenidos: string[];
  objetivos: string[];
  tecnicaSugerida?: string;
  evaluacionSugerida?: string;
}

export interface Syllabus {
  id: string;
  asignatura: string;
  codigo?: string;
  carreras: string;
  regimen: RegimenAcademico;
  modalidad: ModalidadPlan;
  bibliografiaBasica: string[];
  unidades: UnidadSyllabus[];
  updatedAt: string;
}
