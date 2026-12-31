import { Injectable } from '@angular/core';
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
import { CatedraDatabase, db } from './dexie.db';
import {
  ActividadesEvaluadasRepository,
  AjustesRepository,
  BloquesRepository,
  CalificacionesRepository,
  ClasesRepository,
  CursosRepository,
  EstudiantesRepository,
  InscripcionesRepository,
  PlanesRepository,
  SyllabusRepository,
  TareasRepository,
} from './repository.interfaces';

@Injectable({ providedIn: 'root' })
export class DexieClasesRepository implements ClasesRepository {
  private readonly database: CatedraDatabase = db;

  getAll(): Promise<Clase[]> {
    return this.database.clases.toArray();
  }

  getById(id: string): Promise<Clase | undefined> {
    return this.database.clases.get(id);
  }

  async save(clase: Clase): Promise<void> {
    await this.database.clases.put(clase);
  }

  async saveMany(clases: Clase[]): Promise<void> {
    await this.database.clases.bulkPut(clases);
  }

  async delete(id: string): Promise<void> {
    await this.database.clases.delete(id);
  }

  async clear(): Promise<void> {
    await this.database.clases.clear();
  }
}

@Injectable({ providedIn: 'root' })
export class DexieCursosRepository implements CursosRepository {
  private readonly database: CatedraDatabase = db;

  getAll(): Promise<Curso[]> {
    return this.database.cursos.toArray();
  }

  getById(id: string): Promise<Curso | undefined> {
    return this.database.cursos.get(id);
  }

  async save(curso: Curso): Promise<void> {
    await this.database.cursos.put(curso);
  }

  async saveMany(cursos: Curso[]): Promise<void> {
    await this.database.cursos.bulkPut(cursos);
  }

  async delete(id: string): Promise<void> {
    await this.database.cursos.delete(id);
  }

  async clear(): Promise<void> {
    await this.database.cursos.clear();
  }
}

@Injectable({ providedIn: 'root' })
export class DexieBloquesRepository implements BloquesRepository {
  private readonly database: CatedraDatabase = db;

  getAll(): Promise<Bloque[]> {
    return this.database.bloques.toArray();
  }

  getByCurso(cursoId: string): Promise<Bloque[]> {
    return this.database.bloques.where('cursoId').equals(cursoId).toArray();
  }

  async save(bloque: Bloque): Promise<void> {
    await this.database.bloques.put(bloque);
  }

  async saveMany(bloques: Bloque[]): Promise<void> {
    await this.database.bloques.bulkPut(bloques);
  }

  async delete(id: string): Promise<void> {
    await this.database.bloques.delete(id);
  }

  async deleteByCurso(cursoId: string): Promise<void> {
    await this.database.bloques.where('cursoId').equals(cursoId).delete();
  }

  async clear(): Promise<void> {
    await this.database.bloques.clear();
  }
}

@Injectable({ providedIn: 'root' })
export class DexieEstudiantesRepository implements EstudiantesRepository {
  private readonly database: CatedraDatabase = db;

  getAll(): Promise<Estudiante[]> {
    return this.database.estudiantes.toArray();
  }

  getById(id: string): Promise<Estudiante | undefined> {
    return this.database.estudiantes.get(id);
  }

  async save(estudiante: Estudiante): Promise<void> {
    await this.database.estudiantes.put(estudiante);
  }

  async saveMany(estudiantes: Estudiante[]): Promise<void> {
    await this.database.estudiantes.bulkPut(estudiantes);
  }

  async delete(id: string): Promise<void> {
    await this.database.estudiantes.delete(id);
  }

  async clear(): Promise<void> {
    await this.database.estudiantes.clear();
  }
}

@Injectable({ providedIn: 'root' })
export class DexieInscripcionesRepository implements InscripcionesRepository {
  private readonly database: CatedraDatabase = db;

  getAll(): Promise<Inscripcion[]> {
    return this.database.inscripciones.toArray();
  }

  getByCurso(cursoId: string): Promise<Inscripcion[]> {
    return this.database.inscripciones.where('cursoId').equals(cursoId).toArray();
  }

  async save(inscripcion: Inscripcion): Promise<void> {
    await this.database.inscripciones.put(inscripcion);
  }

  async saveMany(inscripciones: Inscripcion[]): Promise<void> {
    await this.database.inscripciones.bulkPut(inscripciones);
  }

  async delete(id: string): Promise<void> {
    await this.database.inscripciones.delete(id);
  }

  async deleteByCurso(cursoId: string): Promise<void> {
    await this.database.inscripciones.where('cursoId').equals(cursoId).delete();
  }

  async deleteByEstudiante(estudianteId: string): Promise<void> {
    await this.database.inscripciones.where('estudianteId').equals(estudianteId).delete();
  }

  async clear(): Promise<void> {
    await this.database.inscripciones.clear();
  }
}

@Injectable({ providedIn: 'root' })
export class DexieActividadesEvaluadasRepository implements ActividadesEvaluadasRepository {
  private readonly database: CatedraDatabase = db;

  getAll(): Promise<ActividadEvaluada[]> {
    return this.database.actividadesEvaluadas.toArray();
  }

  getByCurso(cursoId: string): Promise<ActividadEvaluada[]> {
    return this.database.actividadesEvaluadas.where('cursoId').equals(cursoId).toArray();
  }

  async save(actividad: ActividadEvaluada): Promise<void> {
    await this.database.actividadesEvaluadas.put(actividad);
  }

  async saveMany(actividades: ActividadEvaluada[]): Promise<void> {
    await this.database.actividadesEvaluadas.bulkPut(actividades);
  }

  async delete(id: string): Promise<void> {
    await this.database.actividadesEvaluadas.delete(id);
  }

  async clear(): Promise<void> {
    await this.database.actividadesEvaluadas.clear();
  }
}

@Injectable({ providedIn: 'root' })
export class DexieCalificacionesRepository implements CalificacionesRepository {
  private readonly database: CatedraDatabase = db;

  getAll(): Promise<Calificacion[]> {
    return this.database.calificaciones.toArray();
  }

  getByCurso(cursoId: string): Promise<Calificacion[]> {
    return this.database.calificaciones.where('cursoId').equals(cursoId).toArray();
  }

  async save(calificacion: Calificacion): Promise<void> {
    await this.database.calificaciones.put(calificacion);
  }

  async saveMany(calificaciones: Calificacion[]): Promise<void> {
    await this.database.calificaciones.bulkPut(calificaciones);
  }

  async delete(id: string): Promise<void> {
    await this.database.calificaciones.delete(id);
  }

  async deleteByActividad(actividadId: string): Promise<void> {
    await this.database.calificaciones.where('actividadId').equals(actividadId).delete();
  }

  async clear(): Promise<void> {
    await this.database.calificaciones.clear();
  }
}

@Injectable({ providedIn: 'root' })
export class DexieTareasRepository implements TareasRepository {
  private readonly database: CatedraDatabase = db;

  getAll(): Promise<Tarea[]> {
    return this.database.tareas.toArray();
  }

  async save(tarea: Tarea): Promise<void> {
    await this.database.tareas.put(tarea);
  }

  async saveMany(tareas: Tarea[]): Promise<void> {
    await this.database.tareas.bulkPut(tareas);
  }

  async delete(id: string): Promise<void> {
    await this.database.tareas.delete(id);
  }

  async deleteByClase(claseId: string): Promise<void> {
    await this.database.tareas.where('claseId').equals(claseId).delete();
  }

  async clear(): Promise<void> {
    await this.database.tareas.clear();
  }
}

@Injectable({ providedIn: 'root' })
export class DexieSyllabusRepository implements SyllabusRepository {
  private readonly database: CatedraDatabase = db;

  getAll(): Promise<Syllabus[]> {
    return this.database.syllabi.toArray();
  }

  getById(id: string): Promise<Syllabus | undefined> {
    return this.database.syllabi.get(id);
  }

  async save(syllabus: Syllabus): Promise<void> {
    await this.database.syllabi.put(syllabus);
  }

  async saveMany(syllabi: Syllabus[]): Promise<void> {
    await this.database.syllabi.bulkPut(syllabi);
  }

  async delete(id: string): Promise<void> {
    await this.database.syllabi.delete(id);
  }

  async clear(): Promise<void> {
    await this.database.syllabi.clear();
  }
}

@Injectable({ providedIn: 'root' })
export class DexiePlanesRepository implements PlanesRepository {
  private readonly database: CatedraDatabase = db;

  getAll(): Promise<PlanClase[]> {
    return this.database.planes.toArray();
  }

  getById(id: string): Promise<PlanClase | undefined> {
    return this.database.planes.get(id);
  }

  async save(plan: PlanClase): Promise<void> {
    await this.database.planes.put(plan);
  }

  async saveMany(planes: PlanClase[]): Promise<void> {
    await this.database.planes.bulkPut(planes);
  }

  async delete(id: string): Promise<void> {
    await this.database.planes.delete(id);
  }

  async clear(): Promise<void> {
    await this.database.planes.clear();
  }
}

@Injectable({ providedIn: 'root' })
export class DexieAjustesRepository implements AjustesRepository {
  private readonly database: CatedraDatabase = db;

  get(): Promise<AjustesApp | undefined> {
    return this.database.ajustes.get('app');
  }

  async save(ajustes: AjustesApp): Promise<void> {
    await this.database.ajustes.put({ ...ajustes, id: 'app' });
  }
}
