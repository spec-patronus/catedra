import { computed, inject, Injectable, signal } from '@angular/core';
import {
  buildCursoId,
  Clase,
  createDefaultConfiguracionNotas,
  MaterialItem,
  normalizeClase,
  TemaItem,
} from '../models';
import { CLASES_REPOSITORY } from '../repositories/repository.tokens';
import { CursosStore } from './cursos.store';

@Injectable({ providedIn: 'root' })
export class ClasesStore {
  private readonly repo = inject(CLASES_REPOSITORY);
  private readonly cursosStore = inject(CursosStore);

  readonly clases = signal<Clase[]>([]);
  readonly loading = signal(false);

  readonly activas = computed(() => this.clases().filter((c) => !c.archivada));
  readonly historial = computed(() => this.clases().filter((c) => c.archivada));

  readonly aniosAcademicos = computed(() => {
    const set = new Set<number>();
    for (const c of this.clases()) {
      if (c.anioAcademico) set.add(c.anioAcademico);
    }
    return [...set].sort((a, b) => b - a);
  });

  readonly carreras = computed(() => {
    const set = new Set<string>();
    for (const c of this.clases()) {
      if (c.carrera) set.add(c.carrera);
    }
    return [...set].sort((a, b) => a.localeCompare(b));
  });

  readonly progresoPromedio = computed(() => {
    const list = this.activas();
    if (!list.length) return 0;
    const sum = list.reduce((acc, c) => acc + this.progresoClase(c), 0);
    return Math.round(sum / list.length);
  });

  async load(): Promise<void> {
    this.loading.set(true);
    try {
      const raw = await this.repo.getAll();
      this.clases.set(raw.map((c) => normalizeClase(c)));
    } finally {
      this.loading.set(false);
    }
  }

  progresoClase(c: Clase): number {
    if (!c.temario.length) return 0;
    const done = c.temario.filter((t) => t.hecho).length;
    return Math.round((done / c.temario.length) * 100);
  }

  async saveClase(clase: Clase): Promise<void> {
    const normalized = normalizeClase(clase);
    await this.repo.save(normalized);
    this.clases.update((list) => {
      const idx = list.findIndex((x) => x.id === normalized.id);
      if (idx === -1) return [normalized, ...list];
      const next = [...list];
      next[idx] = normalized;
      return next;
    });

    // Mantener Curso / Bloque sincronizados en paralelo para las nuevas vistas
    const existingCurso = this.cursosStore.findByIdOrLegacy(normalized.id);
    const cursoId = existingCurso?.id ?? buildCursoId(normalized);
    await this.cursosStore.saveCurso({
      ...(existingCurso ?? {
        id: cursoId,
        configuracionNotas: createDefaultConfiguracionNotas(),
        legacyClaseIds: [normalized.id],
      }),
      asignatura: normalized.asignatura,
      grupo: normalized.grupo,
      anioAcademico: normalized.anioAcademico ?? new Date().getFullYear(),
      modalidad: normalized.modalidad ?? 'Presencial',
      regimen: normalized.regimen ?? 'IC',
      carrera: normalized.carrera ?? 'General',
      anioCarrera: normalized.anioCarrera,
      temaActual: normalized.temaActual,
      descripcion: normalized.descripcion,
      color: normalized.color,
      favorita: normalized.favorita,
      archivada: normalized.archivada,
      nota: normalized.nota,
      custom: normalized.custom,
      temario: normalized.temario,
      materiales: normalized.materiales,
      syllabusId: normalized.syllabusId,
      legacyClaseIds: Array.from(
        new Set([...(existingCurso?.legacyClaseIds ?? []), normalized.id]),
      ),
    });
    await this.cursosStore.saveBloque({
      id: `blq-${normalized.id}`,
      cursoId,
      dia: normalized.dia,
      horario: normalized.horario,
      aula: normalized.aula,
    });
  }

  async deleteClase(id: string): Promise<void> {
    await this.repo.delete(id);
    this.clases.update((list) => list.filter((c) => c.id !== id));
  }

  async toggleFavorita(id: string): Promise<void> {
    const c = this.clases().find((x) => x.id === id);
    if (!c) return;
    await this.saveClase({ ...c, favorita: !c.favorita });
  }

  async toggleArchivada(id: string): Promise<void> {
    const c = this.clases().find((x) => x.id === id);
    if (!c) return;
    await this.saveClase({ ...c, archivada: !c.archivada });
  }

  async toggleTemaHecho(claseId: string, temaId: string): Promise<void> {
    const c = this.clases().find((x) => x.id === claseId);
    if (!c) return;
    const temario = c.temario.map((t) => (t.id === temaId ? { ...t, hecho: !t.hecho } : t));
    await this.saveClase({ ...c, temario });
  }

  async setTemaActual(claseId: string, temaId: string): Promise<void> {
    const c = this.clases().find((x) => x.id === claseId);
    if (!c) return;
    const target = c.temario.find((t) => t.id === temaId);
    const temario = c.temario.map((t) => ({ ...t, actual: t.id === temaId }));
    await this.saveClase({
      ...c,
      temaActual: target?.titulo ?? c.temaActual,
      temario,
    });
  }

  async addTema(claseId: string, titulo: string): Promise<void> {
    const c = this.clases().find((x) => x.id === claseId);
    if (!c || !titulo.trim()) return;
    const nuevo: TemaItem = {
      id: `tp-${Date.now()}`,
      titulo: titulo.trim(),
      hecho: false,
    };
    await this.saveClase({ ...c, temario: [...c.temario, nuevo] });
  }

  async deleteTema(claseId: string, temaId: string): Promise<void> {
    const c = this.clases().find((x) => x.id === claseId);
    if (!c) return;
    await this.saveClase({ ...c, temario: c.temario.filter((t) => t.id !== temaId) });
  }

  async addMaterial(claseId: string, item: Omit<MaterialItem, 'id'>): Promise<void> {
    const c = this.clases().find((x) => x.id === claseId);
    if (!c) return;
    const nuevo: MaterialItem = { ...item, id: `mat-${Date.now()}` };
    await this.saveClase({ ...c, materiales: [...c.materiales, nuevo] });
  }

  async deleteMaterial(claseId: string, materialId: string): Promise<void> {
    const c = this.clases().find((x) => x.id === claseId);
    if (!c) return;
    await this.saveClase({
      ...c,
      materiales: c.materiales.filter((m) => m.id !== materialId),
    });
  }
}
