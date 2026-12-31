import { InjectionToken, Provider } from '@angular/core';
import {
  HttpActividadesEvaluadasRepository,
  HttpAjustesRepository,
  HttpBloquesRepository,
  HttpCalificacionesRepository,
  HttpClasesRepository,
  HttpCursosRepository,
  HttpEstudiantesRepository,
  HttpInscripcionesRepository,
  HttpPlanesRepository,
  HttpSyllabusRepository,
  HttpTareasRepository,
} from './http.repositories';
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

export const CLASES_REPOSITORY = new InjectionToken<ClasesRepository>('CLASES_REPOSITORY');
export const CURSOS_REPOSITORY = new InjectionToken<CursosRepository>('CURSOS_REPOSITORY');
export const BLOQUES_REPOSITORY = new InjectionToken<BloquesRepository>('BLOQUES_REPOSITORY');
export const ESTUDIANTES_REPOSITORY = new InjectionToken<EstudiantesRepository>(
  'ESTUDIANTES_REPOSITORY',
);
export const INSCRIPCIONES_REPOSITORY = new InjectionToken<InscripcionesRepository>(
  'INSCRIPCIONES_REPOSITORY',
);
export const ACTIVIDADES_EVALUADAS_REPOSITORY = new InjectionToken<ActividadesEvaluadasRepository>(
  'ACTIVIDADES_EVALUADAS_REPOSITORY',
);
export const CALIFICACIONES_REPOSITORY = new InjectionToken<CalificacionesRepository>(
  'CALIFICACIONES_REPOSITORY',
);
export const TAREAS_REPOSITORY = new InjectionToken<TareasRepository>('TAREAS_REPOSITORY');
export const SYLLABUS_REPOSITORY = new InjectionToken<SyllabusRepository>('SYLLABUS_REPOSITORY');
export const PLANES_REPOSITORY = new InjectionToken<PlanesRepository>('PLANES_REPOSITORY');
export const AJUSTES_REPOSITORY = new InjectionToken<AjustesRepository>('AJUSTES_REPOSITORY');

/**
 * El servidor Django es la única fuente de verdad (Dexie se conserva intacto en disco).
 */
export function provideRepositories(): Provider[] {
  return [
    { provide: CLASES_REPOSITORY, useExisting: HttpClasesRepository },
    { provide: CURSOS_REPOSITORY, useExisting: HttpCursosRepository },
    { provide: BLOQUES_REPOSITORY, useExisting: HttpBloquesRepository },
    { provide: ESTUDIANTES_REPOSITORY, useExisting: HttpEstudiantesRepository },
    { provide: INSCRIPCIONES_REPOSITORY, useExisting: HttpInscripcionesRepository },
    {
      provide: ACTIVIDADES_EVALUADAS_REPOSITORY,
      useExisting: HttpActividadesEvaluadasRepository,
    },
    { provide: CALIFICACIONES_REPOSITORY, useExisting: HttpCalificacionesRepository },
    { provide: TAREAS_REPOSITORY, useExisting: HttpTareasRepository },
    { provide: SYLLABUS_REPOSITORY, useExisting: HttpSyllabusRepository },
    { provide: PLANES_REPOSITORY, useExisting: HttpPlanesRepository },
    { provide: AJUSTES_REPOSITORY, useExisting: HttpAjustesRepository },
  ];
}
