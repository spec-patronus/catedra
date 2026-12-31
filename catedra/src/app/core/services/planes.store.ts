import { computed, inject, Injectable, signal } from '@angular/core';
import { PlanClase } from '../models';
import { PLANES_REPOSITORY } from '../repositories/repository.tokens';

export type SemaforoPlazo = 'ok' | 'warn' | 'bad' | 'none';

@Injectable({ providedIn: 'root' })
export class PlanesStore {
  private readonly repo = inject(PLANES_REPOSITORY);

  readonly planes = signal<PlanClase[]>([]);
  readonly loading = signal(false);

  readonly pendientesEntrega = computed(() =>
    this.planes().filter((p) => p.estado !== 'entregado'),
  );

  async load(): Promise<void> {
    this.loading.set(true);
    try {
      this.planes.set(await this.repo.getAll());
    } finally {
      this.loading.set(false);
    }
  }

  async savePlan(plan: PlanClase): Promise<void> {
    const updated = { ...plan, updatedAt: new Date().toISOString() };
    await this.repo.save(updated);
    this.planes.update((list) => {
      const idx = list.findIndex((x) => x.id === updated.id);
      if (idx === -1) return [updated, ...list];
      const next = [...list];
      next[idx] = updated;
      return next;
    });
  }

  async deletePlan(id: string): Promise<void> {
    await this.repo.delete(id);
    this.planes.update((list) => list.filter((p) => p.id !== id));
  }

  /**
   * Art. 20: entrega al menos 24 horas antes del primer encuentro.
   */
  semaforoPlazo(plan: PlanClase, now = new Date()): SemaforoPlazo {
    if (plan.estado === 'entregado') return 'ok';
    if (!plan.fechaPrimerEncuentro) return 'none';
    const encuentro = new Date(plan.fechaPrimerEncuentro);
    if (Number.isNaN(encuentro.getTime())) return 'none';
    const horasRestantes = (encuentro.getTime() - now.getTime()) / 3_600_000;
    if (horasRestantes < 24) return 'bad';
    if (horasRestantes < 48) return 'warn';
    return 'ok';
  }
}
