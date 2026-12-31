import {
  AnioCarrera,
  Clase,
  DiaSemana,
  MaterialItem,
  ModalidadClase,
  normalizeClase,
  RegimenClase,
  TemaItem,
} from './clase.model';
import { ConfiguracionNotas } from './evaluacion.model';

/**
 * Curso: entidad académica (asignatura + grupo + período).
 * Separada de Bloque (horario: día, hora, aula).
 */
export interface Curso {
  id: string;
  asignatura: string;
  grupo: string;
  anioAcademico: number;
  modalidad: ModalidadClase;
  regimen: RegimenClase;
  carrera: string;
  anioCarrera?: AnioCarrera;
  temaActual: string;
  descripcion: string;
  color: string;
  favorita: boolean;
  archivada: boolean;
  nota: string;
  custom?: boolean;
  temario: TemaItem[];
  materiales: MaterialItem[];
  syllabusId?: string;
  classroomId?: string;
  aulaClassroom?: string;
  encabezadoClassroom?: string;
  descripcionClassroom?: string;
  classroomState?: string;
  classroomLink?: string;
  classroomUpdatedAt?: string;
  classroomLastSyncAt?: string;
  classroomSnapshot?: Record<string, string>;
  /** IDs de registros legacy `Clase` migrados a este curso (compatibilidad `?claseId=`). */
  legacyClaseIds?: string[];
  /** Configuración de notas y cortes editable por curso (sin reglas institucionales fijas). */
  configuracionNotas?: ConfiguracionNotas;
}

/**
 * Bloque: encuentro semanal dentro del horario de un Curso.
 */
export interface Bloque {
  id: string;
  cursoId: string;
  dia: DiaSemana;
  horario: string;
  aula: string;
}

/** Genera una clave estable para agrupar registros `Clase` de la misma asignatura/grupo/período. */
export function buildCursoKey(c: Pick<Clase, 'asignatura' | 'grupo' | 'anioAcademico' | 'regimen'>): string {
  const norm = (v?: string | number) => String(v ?? '').trim().toLowerCase();
  return `${norm(c.asignatura)}|${norm(c.grupo)}|${norm(c.anioAcademico)}|${norm(c.regimen)}`;
}

/** Genera un ID determinista y limpio compatible con texto/backend Django. */
export function buildCursoId(c: Pick<Clase, 'asignatura' | 'grupo' | 'anioAcademico' | 'regimen'>): string {
  const slug = (v?: string | number) =>
    String(v ?? '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
  const parts = [slug(c.asignatura), slug(c.grupo), slug(c.anioAcademico), slug(c.regimen)].filter(Boolean);
  return `cur-${parts.join('-')}`;
}

function mergeById<T extends { id: string }>(base: T[], extra: T[]): T[] {
  const seen = new Set(base.map((x) => x.id));
  const out = [...base];
  for (const item of extra) {
    if (!seen.has(item.id)) {
      seen.add(item.id);
      out.push(item);
    }
  }
  return out;
}

function mergeTemario(base: TemaItem[], extra: TemaItem[]): TemaItem[] {
  const seen = new Set(base.map((x) => x.titulo.trim().toLowerCase()));
  const out = [...base];
  for (const item of extra) {
    const key = item.titulo.trim().toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      out.push(item);
    }
  }
  return out;
}

function mergeMateriales(base: MaterialItem[], extra: MaterialItem[]): MaterialItem[] {
  const seen = new Set(base.map((x) => `${x.tipo}|${x.nombre.trim().toLowerCase()}`));
  const out = [...base];
  for (const item of extra) {
    const key = `${item.tipo}|${item.nombre.trim().toLowerCase()}`;
    if (!seen.has(key)) {
      seen.add(key);
      out.push(item);
    }
  }
  return out;
}

/**
 * Función pura que transforma registros legacy `Clase[]` (mezcla curso + bloque)
 * en colecciones normalizadas `Curso[]` y `Bloque[]` sin pérdida de datos.
 */
export function separarClasesEnCursosYBloques(clases: Clase[]): {
  cursos: Curso[];
  bloques: Bloque[];
} {
  const cursoByKey = new Map<string, Curso>();
  const bloques: Bloque[] = [];

  for (const raw of clases) {
    const c = normalizeClase(raw);
    const key = buildCursoKey(c);
    const existing = cursoByKey.get(key);

    if (!existing) {
      const cursoId = buildCursoId(c);
      cursoByKey.set(key, {
        id: cursoId,
        asignatura: c.asignatura,
        grupo: c.grupo,
        anioAcademico: c.anioAcademico ?? new Date().getFullYear(),
        modalidad: c.modalidad ?? 'Presencial',
        regimen: c.regimen ?? 'IC',
        carrera: c.carrera ?? 'General',
        anioCarrera: c.anioCarrera,
        temaActual: c.temaActual,
        descripcion: c.descripcion,
        color: c.color,
        favorita: c.favorita,
        archivada: c.archivada,
        nota: c.nota,
        custom: c.custom,
        temario: [...c.temario],
        materiales: [...c.materiales],
        syllabusId: c.syllabusId,
        legacyClaseIds: [c.id],
      });
    } else {
      existing.favorita = existing.favorita || c.favorita;
      existing.archivada = existing.archivada && c.archivada;
      existing.temario = mergeTemario(existing.temario, c.temario);
      existing.materiales = mergeMateriales(existing.materiales, c.materiales);
      existing.legacyClaseIds = mergeById(
        (existing.legacyClaseIds ?? []).map((id) => ({ id })),
        [{ id: c.id }],
      ).map((x) => x.id);
      if (!existing.syllabusId && c.syllabusId) existing.syllabusId = c.syllabusId;
      if (!existing.nota && c.nota) existing.nota = c.nota;
      if (!existing.temaActual && c.temaActual) existing.temaActual = c.temaActual;
      if (!existing.descripcion && c.descripcion) existing.descripcion = c.descripcion;
    }

    const target = cursoByKey.get(key)!;
    bloques.push({
      id: `blq-${c.id}`,
      cursoId: target.id,
      dia: c.dia,
      horario: c.horario,
      aula: c.aula,
    });
  }

  return {
    cursos: Array.from(cursoByKey.values()),
    bloques,
  };
}

/** Verifica si un Curso coincide con un ID directo o con cualquiera de sus IDs legacy `claseId`. */
export function cursoCoincideId(curso: Curso, idOrLegacy: string | null | undefined): boolean {
  if (!idOrLegacy) return false;
  if (curso.id === idOrLegacy) return true;
  return curso.legacyClaseIds?.includes(idOrLegacy) ?? false;
}
