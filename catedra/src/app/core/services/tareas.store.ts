import { computed, inject, Injectable, signal } from '@angular/core';
import { Tarea } from '../models';
import { TAREAS_REPOSITORY } from '../repositories/repository.tokens';

@Injectable({ providedIn: 'root' })
export class TareasStore {
  private readonly repo = inject(TAREAS_REPOSITORY);

  readonly tareas = signal<Tarea[]>([]);
  readonly loading = signal(false);

  readonly pendientes = computed(() => this.tareas().filter((t) => !t.completada));
  readonly completadas = computed(() => this.tareas().filter((t) => t.completada));

  readonly vencidas = computed(() => {
    const hoy = new Date().toISOString().slice(0, 10);
    return this.pendientes().filter((t) => t.fechaEntrega && t.fechaEntrega < hoy);
  });

  readonly paraHoy = computed(() => {
    const hoy = new Date().toISOString().slice(0, 10);
    return this.pendientes().filter((t) => t.fechaEntrega === hoy);
  });

  readonly proximas3Dias = computed(() => {
    const now = new Date();
    const hoy = now.toISOString().slice(0, 10);
    const lim = new Date(now.getTime() + 3 * 86400_000).toISOString().slice(0, 10);
    return this.pendientes().filter(
      (t) => t.fechaEntrega && t.fechaEntrega >= hoy && t.fechaEntrega <= lim,
    );
  });

  async load(): Promise<void> {
    this.loading.set(true);
    try {
      this.tareas.set(await this.repo.getAll());
    } finally {
      this.loading.set(false);
    }
  }

  async saveTarea(tarea: Tarea): Promise<void> {
    await this.repo.save(tarea);
    this.tareas.update((list) => {
      const idx = list.findIndex((x) => x.id === tarea.id);
      if (idx === -1) return [tarea, ...list];
      const next = [...list];
      next[idx] = tarea;
      return next;
    });
  }

  async toggleCompletada(id: string): Promise<void> {
    const t = this.tareas().find((x) => x.id === id);
    if (!t) return;
    await this.saveTarea({ ...t, completada: !t.completada });
  }

  async deleteTarea(id: string): Promise<void> {
    await this.repo.delete(id);
    this.tareas.update((list) => list.filter((t) => t.id !== id));
  }
}
