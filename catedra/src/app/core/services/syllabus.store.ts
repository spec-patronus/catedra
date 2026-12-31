import { inject, Injectable, signal } from '@angular/core';
import { Syllabus } from '../models';
import { SYLLABUS_REPOSITORY } from '../repositories/repository.tokens';

@Injectable({ providedIn: 'root' })
export class SyllabusStore {
  private readonly repo = inject(SYLLABUS_REPOSITORY);

  readonly syllabi = signal<Syllabus[]>([]);
  readonly loading = signal(false);

  async load(): Promise<void> {
    this.loading.set(true);
    try {
      this.syllabi.set(await this.repo.getAll());
    } finally {
      this.loading.set(false);
    }
  }

  async saveSyllabus(syllabus: Syllabus): Promise<void> {
    const updated = { ...syllabus, updatedAt: new Date().toISOString() };
    await this.repo.save(updated);
    this.syllabi.update((list) => {
      const idx = list.findIndex((x) => x.id === updated.id);
      if (idx === -1) return [updated, ...list];
      const next = [...list];
      next[idx] = updated;
      return next;
    });
  }

  async deleteSyllabus(id: string): Promise<void> {
    await this.repo.delete(id);
    this.syllabi.update((list) => list.filter((s) => s.id !== id));
  }
}
