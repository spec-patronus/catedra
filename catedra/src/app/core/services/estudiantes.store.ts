import { computed, inject, Injectable, signal } from '@angular/core';
import {
  buildInscripcionId,
  EstadoInscripcion,
  Estudiante,
  formatNombreEstudiante,
  Inscripcion,
} from '../models';
import {
  ESTUDIANTES_REPOSITORY,
  INSCRIPCIONES_REPOSITORY,
} from '../repositories/repository.tokens';

@Injectable({ providedIn: 'root' })
export class EstudiantesStore {
  private readonly estRepo = inject(ESTUDIANTES_REPOSITORY);
  private readonly insRepo = inject(INSCRIPCIONES_REPOSITORY);

  readonly estudiantes = signal<Estudiante[]>([]);
  readonly inscripciones = signal<Inscripcion[]>([]);
  readonly loading = signal(false);

  readonly ordenados = computed(() =>
    [...this.estudiantes()].sort((a, b) =>
      formatNombreEstudiante(a).localeCompare(formatNombreEstudiante(b), 'es'),
    ),
  );

  async load(): Promise<void> {
    this.loading.set(true);
    try {
      const [est, ins] = await Promise.all([
        this.estRepo.getAll(),
        this.insRepo.getAll(),
      ]);
      this.estudiantes.set(est);
      this.inscripciones.set(ins);
    } finally {
      this.loading.set(false);
    }
  }

  inscripcionesDeCurso(cursoId: string): Inscripcion[] {
    return this.inscripciones().filter((i) => i.cursoId === cursoId);
  }

  estudiantesDeCurso(
    cursoId: string,
    incluirRetirados = false,
  ): Array<{ estudiante: Estudiante; inscripcion: Inscripcion }> {
    const insMap = new Map<string, Inscripcion>();
    for (const i of this.inscripciones()) {
      if (i.cursoId === cursoId && (incluirRetirados || i.estado === 'activo')) {
        insMap.set(i.estudianteId, i);
      }
    }
    const result: Array<{ estudiante: Estudiante; inscripcion: Inscripcion }> = [];
    for (const est of this.ordenados()) {
      const ins = insMap.get(est.id);
      if (ins) result.push({ estudiante: est, inscripcion: ins });
    }
    return result;
  }

  async saveEstudiante(est: Estudiante): Promise<void> {
    const updated: Estudiante = { ...est, updatedAt: new Date().toISOString() };
    await this.estRepo.save(updated);
    this.estudiantes.update((list) => {
      const idx = list.findIndex((x) => x.id === updated.id);
      if (idx === -1) return [...list, updated];
      const next = [...list];
      next[idx] = updated;
      return next;
    });
  }

  async deleteEstudiante(id: string): Promise<void> {
    await this.insRepo.deleteByEstudiante(id);
    await this.estRepo.delete(id);
    this.inscripciones.update((list) => list.filter((i) => i.estudianteId !== id));
    this.estudiantes.update((list) => list.filter((e) => e.id !== id));
  }

  async inscribirEnCurso(
    cursoId: string,
    estudianteId: string,
    estado: EstadoInscripcion = 'activo',
  ): Promise<void> {
    const id = buildInscripcionId(cursoId, estudianteId);
    const existing = this.inscripciones().find((i) => i.id === id);
    const inscripcion: Inscripcion = existing
      ? { ...existing, estado }
      : {
          id,
          cursoId,
          estudianteId,
          estado,
          fechaInscripcion: new Date().toISOString().slice(0, 10),
        };
    await this.insRepo.save(inscripcion);
    this.inscripciones.update((list) => {
      const idx = list.findIndex((x) => x.id === inscripcion.id);
      if (idx === -1) return [...list, inscripcion];
      const next = [...list];
      next[idx] = inscripcion;
      return next;
    });
  }

  async desinscribir(cursoId: string, estudianteId: string): Promise<void> {
    const id = buildInscripcionId(cursoId, estudianteId);
    await this.insRepo.delete(id);
    this.inscripciones.update((list) => list.filter((i) => i.id !== id));
  }

  /**
   * Importa o actualiza estudiantes y los inscribe en un curso evitando duplicados por carnet o correo.
   */
  async importarYInscribir(
    cursoId: string,
    filas: Array<{ carnet: string; nombres: string; apellidos: string; correo: string }>,
  ): Promise<{ creados: number; actualizados: number; inscritos: number }> {
    let creados = 0;
    let actualizados = 0;
    let inscritos = 0;

    const now = new Date().toISOString();
    const byCarnet = new Map<string, Estudiante>();
    const byCorreo = new Map<string, Estudiante>();
    for (const e of this.estudiantes()) {
      if (e.carnet) byCarnet.set(e.carnet.trim().toLowerCase(), e);
      if (e.correo) byCorreo.set(e.correo.trim().toLowerCase(), e);
    }

    const toSaveEst: Estudiante[] = [];
    const toSaveIns: Inscripcion[] = [];
    const existingInsIds = new Set(this.inscripciones().map((i) => i.id));

    for (let i = 0; i < filas.length; i++) {
      const f = filas[i];
      const carnetNorm = f.carnet.trim();
      const correoNorm = f.correo.trim();
      const match =
        (carnetNorm ? byCarnet.get(carnetNorm.toLowerCase()) : undefined) ??
        (correoNorm ? byCorreo.get(correoNorm.toLowerCase()) : undefined);

      let est: Estudiante;
      if (match) {
        est = {
          ...match,
          nombres: f.nombres.trim() || match.nombres,
          apellidos: f.apellidos.trim() || match.apellidos,
          carnet: carnetNorm || match.carnet,
          correo: correoNorm || match.correo,
          updatedAt: now,
        };
        actualizados++;
      } else {
        est = {
          id: `est-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
          carnet: carnetNorm || undefined,
          nombres: f.nombres.trim(),
          apellidos: f.apellidos.trim(),
          correo: correoNorm || undefined,
          activo: true,
          createdAt: now,
          updatedAt: now,
        };
        creados++;
      }

      if (est.carnet) byCarnet.set(est.carnet.toLowerCase(), est);
      if (est.correo) byCorreo.set(est.correo.toLowerCase(), est);
      toSaveEst.push(est);

      const insId = buildInscripcionId(cursoId, est.id);
      if (!existingInsIds.has(insId)) {
        toSaveIns.push({
          id: insId,
          cursoId,
          estudianteId: est.id,
          estado: 'activo',
          fechaInscripcion: now.slice(0, 10),
        });
        existingInsIds.add(insId);
        inscritos++;
      }
    }

    if (toSaveEst.length > 0) await this.estRepo.saveMany(toSaveEst);
    if (toSaveIns.length > 0) await this.insRepo.saveMany(toSaveIns);
    await this.load();

    return { creados, actualizados, inscritos };
  }
}
