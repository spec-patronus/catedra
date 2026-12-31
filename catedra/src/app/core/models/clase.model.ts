export type DiaSemana = 1 | 2 | 3 | 4 | 5 | 6;

export type ModalidadClase = 'Presencial' | 'Semipresencial';
export type RegimenClase = 'IC' | 'IIC' | 'IIIC' | 'IT' | 'IIT' | 'IIIT' | 'IVT';
export type AnioCarrera = 1 | 2 | 3 | 4 | 5;

export type TipoMaterial =
  | 'PDF'
  | 'PPT'
  | 'DOC'
  | 'IMG'
  | 'LINK'
  | '3D'
  | 'STL'
  | 'STEP'
  | 'VID'
  | 'XLS'
  | 'PIZ';

export interface MaterialItem {
  id: string;
  tipo: TipoMaterial;
  nombre: string;
  url?: string;
}

export interface TemaItem {
  id: string;
  titulo: string;
  descripcion?: string;
  hecho: boolean;
  actual?: boolean;
  unidadNumero?: number;
}

export interface Clase {
  id: string;
  dia: DiaSemana;
  horario: string;
  asignatura: string;
  grupo: string;
  aula: string;
  temaActual: string;
  descripcion: string;
  color: string;
  favorita: boolean;
  archivada: boolean;
  nota: string;
  custom?: boolean;
  temario: TemaItem[];
  materiales: MaterialItem[];
  syllabusId?: string;
  /** Organización académica transversal */
  anioAcademico?: number;
  modalidad?: ModalidadClase;
  regimen?: RegimenClase;
  carrera?: string;
  anioCarrera?: AnioCarrera;
}

export const DIAS_LABEL: Record<DiaSemana, string> = {
  1: 'Lunes',
  2: 'Martes',
  3: 'Miércoles',
  4: 'Jueves',
  5: 'Viernes',
  6: 'Sábado',
};

export const REGIMENES_POR_MODALIDAD: Record<ModalidadClase, readonly RegimenClase[]> = {
  Presencial: ['IC', 'IIC', 'IIIC'],
  Semipresencial: ['IT', 'IIT', 'IIIT', 'IVT'],
};

export const REGIMEN_LABEL: Record<RegimenClase, string> = {
  IC: 'I Cuatrimestre',
  IIC: 'II Cuatrimestre',
  IIIC: 'III Cuatrimestre',
  IT: 'I Trimestre',
  IIT: 'II Trimestre',
  IIIT: 'III Trimestre',
  IVT: 'IV Trimestre',
};

export const REGIMEN_CORTO: Record<RegimenClase, string> = {
  IC: 'IC',
  IIC: 'IIC',
  IIIC: 'IIIC',
  IT: 'IT',
  IIT: 'IIT',
  IIIT: 'IIIT',
  IVT: 'IVT',
};

export const CARRERAS_SUGERIDAS: readonly string[] = [
  'Ing. Mecatrónica y Sistemas de Control',
  'Ing. Mecánica',
  'Ing. Industrial',
  'Ing. Eléctrica',
  'Ing. en Sistemas',
];

export function formatAnioCarrera(anio?: AnioCarrera | number): string {
  if (!anio) return 'Sin año';
  return `${anio}.º año`;
}

export function formatRegimenLabel(regimen?: RegimenClase): string {
  return regimen ? REGIMEN_LABEL[regimen] : 'I Cuatrimestre';
}

export function formatPeriodoCorto(c: Clase): string {
  const anio = c.anioAcademico ?? new Date().getFullYear();
  const reg = c.regimen ?? (c.modalidad === 'Semipresencial' ? 'IT' : 'IC');
  return `${anio} · ${reg}`;
}

export function formatPeriodoLargo(c: Clase): string {
  const anio = c.anioAcademico ?? new Date().getFullYear();
  const reg = c.regimen ?? (c.modalidad === 'Semipresencial' ? 'IT' : 'IC');
  return `${REGIMEN_LABEL[reg]} ${anio}`;
}

/**
 * Normaliza una clase existente en IndexedDB (retrocompatibilidad)
 * infiriendo modalidad, régimen, carrera, año de carrera y año académico
 * cuando dichos campos aún no están presentes.
 */
export function normalizeClase(c: Clase): Clase {
  const modalidad: ModalidadClase =
    c.modalidad ?? (c.dia === 6 ? 'Semipresencial' : 'Presencial');

  const regimen: RegimenClase =
    c.regimen ?? (modalidad === 'Semipresencial' ? 'IT' : 'IC');

  const grupoUpper = (c.grupo || '').toUpperCase();
  let carrera = c.carrera?.trim() || '';
  if (!carrera) {
    if (grupoUpper.startsWith('IMS')) carrera = 'Ing. Mecatrónica y Sistemas de Control';
    else if (grupoUpper.startsWith('IND')) carrera = 'Ing. Industrial';
    else if (grupoUpper.startsWith('ELE')) carrera = 'Ing. Eléctrica';
    else if (grupoUpper.startsWith('IM')) carrera = 'Ing. Mecánica';
    else if (grupoUpper.startsWith('SIS') || grupoUpper.startsWith('ISC')) {
      carrera = 'Ing. en Sistemas';
    } else {
      carrera = 'General';
    }
  }

  let anioCarrera: AnioCarrera | undefined = c.anioCarrera;
  if (!anioCarrera) {
    const match = grupoUpper.match(/(\d)/);
    const num = match ? Number(match[1]) : 1;
    anioCarrera = (num >= 1 && num <= 5 ? num : 1) as AnioCarrera;
  }

  const anioAcademico = c.anioAcademico ?? new Date().getFullYear();

  return {
    ...c,
    modalidad,
    regimen,
    carrera,
    anioCarrera,
    anioAcademico,
  };
}
