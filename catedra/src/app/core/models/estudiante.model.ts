export type EstadoInscripcion = 'activo' | 'retirado';

export interface Estudiante {
  id: string;
  carnet?: string;
  nombres: string;
  apellidos: string;
  correo?: string;
  activo: boolean;
  classroomUserId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Inscripcion {
  id: string;
  cursoId: string;
  estudianteId: string;
  estado: EstadoInscripcion;
  fechaInscripcion: string; // ISO YYYY-MM-DD
}

export function formatNombreEstudiante(e: Pick<Estudiante, 'nombres' | 'apellidos'>): string {
  const ape = e.apellidos.trim();
  const nom = e.nombres.trim();
  if (ape && nom) return `${ape}, ${nom}`;
  return ape || nom || 'Sin nombre';
}

export function buildInscripcionId(cursoId: string, estudianteId: string): string {
  return `ins-${cursoId}-${estudianteId}`;
}
