import {
  ActividadEvaluada,
  AjustesApp,
  Bloque,
  Calificacion,
  Clase,
  Curso,
  Estudiante,
  Inscripcion,
  PlanClase,
  Syllabus,
  Tarea,
} from '../models';

export interface ClasesRepository {
  getAll(): Promise<Clase[]>;
  getById(id: string): Promise<Clase | undefined>;
  save(clase: Clase): Promise<void>;
  saveMany(clases: Clase[]): Promise<void>;
  delete(id: string): Promise<void>;
  clear(): Promise<void>;
}

export interface CursosRepository {
  getAll(): Promise<Curso[]>;
  getById(id: string): Promise<Curso | undefined>;
  save(curso: Curso): Promise<void>;
  saveMany(cursos: Curso[]): Promise<void>;
  delete(id: string): Promise<void>;
  clear(): Promise<void>;
}

export interface BloquesRepository {
  getAll(): Promise<Bloque[]>;
  getByCurso(cursoId: string): Promise<Bloque[]>;
  save(bloque: Bloque): Promise<void>;
  saveMany(bloques: Bloque[]): Promise<void>;
  delete(id: string): Promise<void>;
  deleteByCurso(cursoId: string): Promise<void>;
  clear(): Promise<void>;
}

export interface EstudiantesRepository {
  getAll(): Promise<Estudiante[]>;
  getById(id: string): Promise<Estudiante | undefined>;
  save(estudiante: Estudiante): Promise<void>;
  saveMany(estudiantes: Estudiante[]): Promise<void>;
  delete(id: string): Promise<void>;
  clear(): Promise<void>;
}

export interface InscripcionesRepository {
  getAll(): Promise<Inscripcion[]>;
  getByCurso(cursoId: string): Promise<Inscripcion[]>;
  save(inscripcion: Inscripcion): Promise<void>;
  saveMany(inscripciones: Inscripcion[]): Promise<void>;
  delete(id: string): Promise<void>;
  deleteByCurso(cursoId: string): Promise<void>;
  deleteByEstudiante(estudianteId: string): Promise<void>;
  clear(): Promise<void>;
}

export interface ActividadesEvaluadasRepository {
  getAll(): Promise<ActividadEvaluada[]>;
  getByCurso(cursoId: string): Promise<ActividadEvaluada[]>;
  save(actividad: ActividadEvaluada): Promise<void>;
  saveMany(actividades: ActividadEvaluada[]): Promise<void>;
  delete(id: string): Promise<void>;
  clear(): Promise<void>;
}

export interface CalificacionesRepository {
  getAll(): Promise<Calificacion[]>;
  getByCurso(cursoId: string): Promise<Calificacion[]>;
  save(calificacion: Calificacion): Promise<void>;
  saveMany(calificaciones: Calificacion[]): Promise<void>;
  delete(id: string): Promise<void>;
  deleteByActividad(actividadId: string): Promise<void>;
  clear(): Promise<void>;
}

export interface TareasRepository {
  getAll(): Promise<Tarea[]>;
  save(tarea: Tarea): Promise<void>;
  saveMany(tareas: Tarea[]): Promise<void>;
  delete(id: string): Promise<void>;
  deleteByClase(claseId: string): Promise<void>;
  clear(): Promise<void>;
}

export interface SyllabusRepository {
  getAll(): Promise<Syllabus[]>;
  getById(id: string): Promise<Syllabus | undefined>;
  save(syllabus: Syllabus): Promise<void>;
  saveMany(syllabi: Syllabus[]): Promise<void>;
  delete(id: string): Promise<void>;
  clear(): Promise<void>;
}

export interface PlanesRepository {
  getAll(): Promise<PlanClase[]>;
  getById(id: string): Promise<PlanClase | undefined>;
  save(plan: PlanClase): Promise<void>;
  saveMany(planes: PlanClase[]): Promise<void>;
  delete(id: string): Promise<void>;
  clear(): Promise<void>;
}

export interface AjustesRepository {
  get(): Promise<AjustesApp | undefined>;
  save(ajustes: AjustesApp): Promise<void>;
}
