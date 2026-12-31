import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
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

class HttpBaseCrud<T extends { id: string }> {
  protected readonly http = inject(HttpClient);
  constructor(protected readonly baseUrl: string) {}

  getAll(): Promise<T[]> {
    return firstValueFrom(this.http.get<T[]>(this.baseUrl));
  }

  getById(id: string): Promise<T | undefined> {
    return firstValueFrom(
      this.http.get<T>(`${this.baseUrl}${encodeURIComponent(id)}/`),
    ).catch(() => undefined);
  }

  async save(item: T): Promise<void> {
    await firstValueFrom(this.http.post(this.baseUrl, item));
  }

  async saveMany(items: T[]): Promise<void> {
    await Promise.all(items.map((item) => this.save(item)));
  }

  async delete(id: string): Promise<void> {
    await firstValueFrom(this.http.delete(`${this.baseUrl}${encodeURIComponent(id)}/`));
  }

  async clear(): Promise<void> {
    const all = await this.getAll();
    await Promise.all(all.map((item) => this.delete(item.id)));
  }
}

@Injectable({ providedIn: 'root' })
export class HttpCursosRepository extends HttpBaseCrud<Curso> implements CursosRepository {
  constructor() {
    super('/api/cursos/');
  }
}

@Injectable({ providedIn: 'root' })
export class HttpBloquesRepository extends HttpBaseCrud<Bloque> implements BloquesRepository {
  constructor() {
    super('/api/bloques/');
  }

  async getByCurso(cursoId: string): Promise<Bloque[]> {
    const all = await this.getAll();
    return all.filter((b) => b.cursoId === cursoId);
  }

  async deleteByCurso(cursoId: string): Promise<void> {
    const list = await this.getByCurso(cursoId);
    await Promise.all(list.map((b) => this.delete(b.id)));
  }
}

@Injectable({ providedIn: 'root' })
export class HttpClasesRepository extends HttpBaseCrud<Clase> implements ClasesRepository {
  constructor() {
    super('/api/clases/');
  }
}

@Injectable({ providedIn: 'root' })
export class HttpEstudiantesRepository
  extends HttpBaseCrud<Estudiante>
  implements EstudiantesRepository
{
  constructor() {
    super('/api/estudiantes/');
  }
}

@Injectable({ providedIn: 'root' })
export class HttpInscripcionesRepository
  extends HttpBaseCrud<Inscripcion>
  implements InscripcionesRepository
{
  constructor() {
    super('/api/inscripciones/');
  }

  async getByCurso(cursoId: string): Promise<Inscripcion[]> {
    const all = await this.getAll();
    return all.filter((i) => i.cursoId === cursoId);
  }

  async deleteByCurso(cursoId: string): Promise<void> {
    const list = await this.getByCurso(cursoId);
    await Promise.all(list.map((i) => this.delete(i.id)));
  }

  async deleteByEstudiante(estudianteId: string): Promise<void> {
    const all = await this.getAll();
    const list = all.filter((i) => i.estudianteId === estudianteId);
    await Promise.all(list.map((i) => this.delete(i.id)));
  }
}

@Injectable({ providedIn: 'root' })
export class HttpActividadesEvaluadasRepository
  extends HttpBaseCrud<ActividadEvaluada>
  implements ActividadesEvaluadasRepository
{
  constructor() {
    super('/api/actividades-evaluadas/');
  }

  async getByCurso(cursoId: string): Promise<ActividadEvaluada[]> {
    const all = await this.getAll();
    return all.filter((a) => a.cursoId === cursoId);
  }
}

@Injectable({ providedIn: 'root' })
export class HttpCalificacionesRepository
  extends HttpBaseCrud<Calificacion>
  implements CalificacionesRepository
{
  constructor() {
    super('/api/calificaciones/');
  }

  async getByCurso(cursoId: string): Promise<Calificacion[]> {
    const all = await this.getAll();
    return all.filter((c) => c.cursoId === cursoId);
  }

  async deleteByActividad(actividadId: string): Promise<void> {
    const all = await this.getAll();
    const list = all.filter((c) => c.actividadId === actividadId);
    await Promise.all(list.map((c) => this.delete(c.id)));
  }
}

@Injectable({ providedIn: 'root' })
export class HttpTareasRepository extends HttpBaseCrud<Tarea> implements TareasRepository {
  constructor() {
    super('/api/tareas/');
  }

  async deleteByClase(claseId: string): Promise<void> {
    const all = await this.getAll();
    const list = all.filter((t) => t.claseId === claseId);
    await Promise.all(list.map((t) => this.delete(t.id)));
  }
}

@Injectable({ providedIn: 'root' })
export class HttpSyllabusRepository extends HttpBaseCrud<Syllabus> implements SyllabusRepository {
  constructor() {
    super('/api/syllabi/');
  }
}

@Injectable({ providedIn: 'root' })
export class HttpPlanesRepository extends HttpBaseCrud<PlanClase> implements PlanesRepository {
  constructor() {
    super('/api/planes/');
  }
}

@Injectable({ providedIn: 'root' })
export class HttpAjustesRepository implements AjustesRepository {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = '/api/ajustes/';

  async get(): Promise<AjustesApp | undefined> {
    return firstValueFrom(this.http.get<AjustesApp>(`${this.baseUrl}app/`)).catch(() => undefined);
  }

  async save(ajustes: AjustesApp): Promise<void> {
    await firstValueFrom(this.http.post(this.baseUrl, { ...ajustes, id: 'app' }));
  }
}
