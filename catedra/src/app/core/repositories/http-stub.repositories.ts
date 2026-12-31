import { Injectable } from '@angular/core';
import { AjustesApp, Clase, PlanClase, Syllabus, Tarea } from '../models';
import {
  AjustesRepository,
  ClasesRepository,
  PlanesRepository,
  SyllabusRepository,
  TareasRepository,
} from './repository.interfaces';

const NOT_CONFIGURED =
  'Backend FastAPI aún no conectado. Usa DexieRepository mientras se habilita la API REST.';

/** Stubs preparados para conectar con FastAPI en fase posterior. */
@Injectable()
export class HttpClasesRepository implements ClasesRepository {
  getAll(): Promise<Clase[]> {
    return Promise.reject(new Error(NOT_CONFIGURED));
  }
  getById(): Promise<Clase | undefined> {
    return Promise.reject(new Error(NOT_CONFIGURED));
  }
  save(): Promise<void> {
    return Promise.reject(new Error(NOT_CONFIGURED));
  }
  saveMany(): Promise<void> {
    return Promise.reject(new Error(NOT_CONFIGURED));
  }
  delete(): Promise<void> {
    return Promise.reject(new Error(NOT_CONFIGURED));
  }
  clear(): Promise<void> {
    return Promise.reject(new Error(NOT_CONFIGURED));
  }
}

@Injectable()
export class HttpTareasRepository implements TareasRepository {
  getAll(): Promise<Tarea[]> {
    return Promise.reject(new Error(NOT_CONFIGURED));
  }
  save(): Promise<void> {
    return Promise.reject(new Error(NOT_CONFIGURED));
  }
  saveMany(): Promise<void> {
    return Promise.reject(new Error(NOT_CONFIGURED));
  }
  delete(): Promise<void> {
    return Promise.reject(new Error(NOT_CONFIGURED));
  }
  deleteByClase(): Promise<void> {
    return Promise.reject(new Error(NOT_CONFIGURED));
  }
  clear(): Promise<void> {
    return Promise.reject(new Error(NOT_CONFIGURED));
  }
}

@Injectable()
export class HttpSyllabusRepository implements SyllabusRepository {
  getAll(): Promise<Syllabus[]> {
    return Promise.reject(new Error(NOT_CONFIGURED));
  }
  getById(): Promise<Syllabus | undefined> {
    return Promise.reject(new Error(NOT_CONFIGURED));
  }
  save(): Promise<void> {
    return Promise.reject(new Error(NOT_CONFIGURED));
  }
  saveMany(): Promise<void> {
    return Promise.reject(new Error(NOT_CONFIGURED));
  }
  delete(): Promise<void> {
    return Promise.reject(new Error(NOT_CONFIGURED));
  }
  clear(): Promise<void> {
    return Promise.reject(new Error(NOT_CONFIGURED));
  }
}

@Injectable()
export class HttpPlanesRepository implements PlanesRepository {
  getAll(): Promise<PlanClase[]> {
    return Promise.reject(new Error(NOT_CONFIGURED));
  }
  getById(): Promise<PlanClase | undefined> {
    return Promise.reject(new Error(NOT_CONFIGURED));
  }
  save(): Promise<void> {
    return Promise.reject(new Error(NOT_CONFIGURED));
  }
  saveMany(): Promise<void> {
    return Promise.reject(new Error(NOT_CONFIGURED));
  }
  delete(): Promise<void> {
    return Promise.reject(new Error(NOT_CONFIGURED));
  }
  clear(): Promise<void> {
    return Promise.reject(new Error(NOT_CONFIGURED));
  }
}

@Injectable()
export class HttpAjustesRepository implements AjustesRepository {
  get(): Promise<AjustesApp | undefined> {
    return Promise.reject(new Error(NOT_CONFIGURED));
  }
  save(): Promise<void> {
    return Promise.reject(new Error(NOT_CONFIGURED));
  }
}
