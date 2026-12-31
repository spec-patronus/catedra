import { computed, inject, Injectable, signal } from '@angular/core';
import {
  Bloque,
  ConfiguracionNotas,
  Curso,
  cursoCoincideId,
} from '../models';
import { BLOQUES_REPOSITORY, CURSOS_REPOSITORY } from '../repositories/repository.tokens';

@Injectable({ providedIn: 'root' })
export class CursosStore {
  private readonly cursosRepo = inject(CURSOS_REPOSITORY);
  private readonly bloquesRepo = inject(BLOQUES_REPOSITORY);

  readonly cursos = signal<Curso[]>([]);
  readonly bloques = signal<Bloque[]>([]);
  readonly loading = signal(false);

  readonly activos = computed(() => this.cursos().filter((c) => !c.archivada));
  readonly historial = computed(() => this.cursos().filter((c) => c.archivada));

  async load(): Promise<void> {
    this.loading.set(true);
    try {
      const [cursos, bloques] = await Promise.all([
        this.cursosRepo.getAll(),
        this.bloquesRepo.getAll(),
      ]);
      this.cursos.set(cursos);
      this.bloques.set(bloques);
    } finally {
      this.loading.set(false);
    }
  }

  /** Resuelve un ID de curso o un legacy `claseId` a su `Curso` correspondiente. */
  findByIdOrLegacy(id: string | null | undefined): Curso | undefined {
    if (!id) return undefined;
    return this.cursos().find((c) => cursoCoincideId(c, id));
  }

  bloquesDeCurso(cursoId: string): Bloque[] {
    return this.bloques().filter((b) => b.cursoId === cursoId);
  }

  async saveCurso(curso: Curso): Promise<void> {
    await this.cursosRepo.save(curso);
    this.cursos.update((list) => {
      const idx = list.findIndex((x) => x.id === curso.id);
      if (idx === -1) return [curso, ...list];
      const next = [...list];
      next[idx] = curso;
      return next;
    });
  }

  async updateConfiguracionNotas(cursoId: string, config: ConfiguracionNotas): Promise<void> {
    const curso = this.cursos().find((c) => c.id === cursoId);
    if (!curso) return;
    await this.saveCurso({ ...curso, configuracionNotas: config });
  }

  async saveBloque(bloque: Bloque): Promise<void> {
    await this.bloquesRepo.save(bloque);
    this.bloques.update((list) => {
      const idx = list.findIndex((x) => x.id === bloque.id);
      if (idx === -1) return [...list, bloque];
      const next = [...list];
      next[idx] = bloque;
      return next;
    });
  }

  async deleteBloque(id: string): Promise<void> {
    await this.bloquesRepo.delete(id);
    this.bloques.update((list) => list.filter((b) => b.id !== id));
  }

  async deleteCurso(id: string): Promise<void> {
    await this.bloquesRepo.deleteByCurso(id);
    await this.cursosRepo.delete(id);
    this.bloques.update((list) => list.filter((b) => b.cursoId !== id));
    this.cursos.update((list) => list.filter((c) => c.id !== id));
  }
}
