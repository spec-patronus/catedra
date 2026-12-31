import { inject, Injectable, signal } from '@angular/core';
import {
  ActividadEvaluada,
  buildCalificacionId,
  Calificacion,
  EstadoCalificacion,
} from '../models';
import {
  ACTIVIDADES_EVALUADAS_REPOSITORY,
  CALIFICACIONES_REPOSITORY,
} from '../repositories/repository.tokens';

@Injectable({ providedIn: 'root' })
export class NotasStore {
  private readonly actRepo = inject(ACTIVIDADES_EVALUADAS_REPOSITORY);
  private readonly calRepo = inject(CALIFICACIONES_REPOSITORY);

  readonly actividades = signal<ActividadEvaluada[]>([]);
  readonly calificaciones = signal<Calificacion[]>([]);
  readonly loading = signal(false);

  async load(): Promise<void> {
    this.loading.set(true);
    try {
      const [actividades, calificaciones] = await Promise.all([
        this.actRepo.getAll(),
        this.calRepo.getAll(),
      ]);
      this.actividades.set(actividades);
      this.calificaciones.set(calificaciones);
    } finally {
      this.loading.set(false);
    }
  }

  actividadesDeCurso(cursoId: string): ActividadEvaluada[] {
    return this.actividades()
      .filter((a) => a.cursoId === cursoId)
      .sort((a, b) => (a.fecha ?? '').localeCompare(b.fecha ?? '') || a.titulo.localeCompare(b.titulo));
  }

  calificacionesDeCurso(cursoId: string): Calificacion[] {
    return this.calificaciones().filter((c) => c.cursoId === cursoId);
  }

  getCalificacion(actividadId: string, estudianteId: string): Calificacion | undefined {
    const id = buildCalificacionId(actividadId, estudianteId);
    return this.calificaciones().find((c) => c.id === id);
  }

  async saveActividad(actividad: ActividadEvaluada): Promise<void> {
    const updated: ActividadEvaluada = { ...actividad, updatedAt: new Date().toISOString() };
    await this.actRepo.save(updated);
    this.actividades.update((list) => {
      const idx = list.findIndex((x) => x.id === updated.id);
      if (idx === -1) return [...list, updated];
      const next = [...list];
      next[idx] = updated;
      return next;
    });
  }

  async deleteActividad(id: string): Promise<void> {
    await this.calRepo.deleteByActividad(id);
    await this.actRepo.delete(id);
    this.calificaciones.update((list) => list.filter((c) => c.actividadId !== id));
    this.actividades.update((list) => list.filter((a) => a.id !== id));
  }

  async setCalificacion(
    cursoId: string,
    actividadId: string,
    estudianteId: string,
    puntaje: number | null,
    estado?: EstadoCalificacion,
  ): Promise<void> {
    const id = buildCalificacionId(actividadId, estudianteId);
    const prev = this.calificaciones().find((c) => c.id === id);
    const nextEstado: EstadoCalificacion =
      estado ?? (puntaje === null ? 'pendiente' : 'calificada');

    const cal: Calificacion = {
      id,
      cursoId,
      actividadId,
      estudianteId,
      puntaje: nextEstado === 'calificada' ? puntaje : null,
      estado: nextEstado,
      comentario: prev?.comentario,
      updatedAt: new Date().toISOString(),
    };

    await this.calRepo.save(cal);
    this.calificaciones.update((list) => {
      const idx = list.findIndex((x) => x.id === cal.id);
      if (idx === -1) return [...list, cal];
      const next = [...list];
      next[idx] = cal;
      return next;
    });
  }
}
