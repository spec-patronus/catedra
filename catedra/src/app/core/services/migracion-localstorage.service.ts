import { inject, Injectable } from '@angular/core';
import {
  ActividadEvaluada,
  AjustesApp,
  Bloque,
  buildCalificacionId,
  buildInscripcionId,
  Calificacion,
  Clase,
  createDefaultConfiguracionNotas,
  Curso,
  DiaSemana,
  Estudiante,
  Inscripcion,
  PlanClase,
  separarClasesEnCursosYBloques,
  Syllabus,
  Tarea,
  TipoTarea,
} from '../models';
import {
  ACTIVIDADES_EVALUADAS_REPOSITORY,
  AJUSTES_REPOSITORY,
  BLOQUES_REPOSITORY,
  CALIFICACIONES_REPOSITORY,
  CLASES_REPOSITORY,
  CURSOS_REPOSITORY,
  ESTUDIANTES_REPOSITORY,
  INSCRIPCIONES_REPOSITORY,
  PLANES_REPOSITORY,
  SYLLABUS_REPOSITORY,
  TAREAS_REPOSITORY,
} from '../repositories/repository.tokens';
import {
  DEFAULT_AJUSTES,
  normalizeMaterialTipo,
  SEED_CLASES,
  SEED_PLANES,
  SEED_SYLLABI,
  SEED_TAREAS,
} from './seed-data';

export interface CatedraBackupJson {
  version: number;
  exportedAt: string;
  clases: Clase[];
  cursos?: Curso[];
  bloques?: Bloque[];
  estudiantes?: Estudiante[];
  inscripciones?: Inscripcion[];
  actividadesEvaluadas?: ActividadEvaluada[];
  calificaciones?: Calificacion[];
  tareas: Tarea[];
  syllabi: Syllabus[];
  planes: PlanClase[];
  ajustes?: AjustesApp;
}

@Injectable({ providedIn: 'root' })
export class MigracionLocalStorageService {
  private readonly clasesRepo = inject(CLASES_REPOSITORY);
  private readonly cursosRepo = inject(CURSOS_REPOSITORY);
  private readonly bloquesRepo = inject(BLOQUES_REPOSITORY);
  private readonly estudiantesRepo = inject(ESTUDIANTES_REPOSITORY);
  private readonly inscripcionesRepo = inject(INSCRIPCIONES_REPOSITORY);
  private readonly actividadesRepo = inject(ACTIVIDADES_EVALUADAS_REPOSITORY);
  private readonly calificacionesRepo = inject(CALIFICACIONES_REPOSITORY);
  private readonly tareasRepo = inject(TAREAS_REPOSITORY);
  private readonly syllabusRepo = inject(SYLLABUS_REPOSITORY);
  private readonly planesRepo = inject(PLANES_REPOSITORY);
  private readonly ajustesRepo = inject(AJUSTES_REPOSITORY);

  /**
   * Inicializa IndexedDB en el primer arranque:
   * 1. Si no hay datos en Dexie, carga las semillas.
   * 2. Si existen claves `catedra.*` del prototipo HTML en localStorage y aún no se migraron,
   *    las importa y las fusiona limpiamente.
   */
  async inicializarYMigrar(): Promise<void> {
    const ajustes = await this.ajustesRepo.get();
    const existingClases = await this.clasesRepo.getAll();

    if (existingClases.length === 0) {
      await this.clasesRepo.saveMany(SEED_CLASES);
      await this.tareasRepo.saveMany(SEED_TAREAS);
      await this.syllabusRepo.saveMany(SEED_SYLLABI);
      await this.planesRepo.saveMany(SEED_PLANES);
    } else {
      // Asegurar clases, sílabus y planes de demostración interconectados
      const existingIds = new Set(existingClases.map((c) => c.id));
      const missingClases = SEED_CLASES.filter((c) => !existingIds.has(c.id));
      if (missingClases.length > 0) {
        await this.clasesRepo.saveMany(missingClases);
      }
      const existingSyllabi = await this.syllabusRepo.getAll();
      const matSyl = SEED_SYLLABI.find((s) => s.id === 'syl-mat-1');
      if (matSyl && !existingSyllabi.some((s) => s.id === 'syl-mat-1' && s.unidades.length === 4)) {
        await this.syllabusRepo.save(matSyl);
      }
      const existingPlanes = await this.planesRepo.getAll();
      const existingPlanIds = new Set(existingPlanes.map((p) => p.id));
      const missingPlanes = SEED_PLANES.filter((p) => !existingPlanIds.has(p.id));
      if (missingPlanes.length > 0) {
        await this.planesRepo.saveMany(missingPlanes);
      }
      // Enriquecer planes semilla existentes con semana y materiales si aún no los tenían
      const seedPlanMap = new Map(SEED_PLANES.map((p) => [p.id, p]));
      const toBackfill: PlanClase[] = [];
      for (const ep of existingPlanes) {
        const sp = seedPlanMap.get(ep.id);
        if (!sp) continue;
        if (ep.semana !== undefined && ep.materiales && ep.materiales.length > 0) continue;
        toBackfill.push({
          ...ep,
          semana: ep.semana ?? sp.semana,
          materiales: ep.materiales?.length ? ep.materiales : sp.materiales,
        });
      }
      if (toBackfill.length > 0) {
        await this.planesRepo.saveMany(toBackfill);
      }
      const existingTareas = await this.tareasRepo.getAll();
      if (existingTareas.length <= 3) {
        await this.tareasRepo.saveMany(SEED_TAREAS);
      }
    }

    if (!ajustes) {
      await this.ajustesRepo.save(DEFAULT_AJUSTES);
    }

    if (!ajustes?.migradoLocalStorage && typeof localStorage !== 'undefined') {
      await this.migrarDesdeLocalStorage();
    }

    // Fase 1: asegurar separación Curso / Bloque y semillas ficticias de Estudiantes y Notas
    await this.asegurarCursosYBloques();
    await this.asegurarSemillasEstudiantesYNotas();
  }

  private async asegurarCursosYBloques(): Promise<void> {
    const existingCursos = await this.cursosRepo.getAll();
    if (existingCursos.length > 0) return;

    const clases = await this.clasesRepo.getAll();
    if (clases.length === 0) return;

    const { cursos, bloques } = separarClasesEnCursosYBloques(clases);
    for (const c of cursos) {
      if (!c.configuracionNotas) {
        c.configuracionNotas = createDefaultConfiguracionNotas();
      }
    }
    await this.cursosRepo.saveMany(cursos);
    await this.bloquesRepo.saveMany(bloques);
  }

  private async asegurarSemillasEstudiantesYNotas(): Promise<void> {
    const existingEst = await this.estudiantesRepo.getAll();
    if (existingEst.length > 0) return;

    const cursos = await this.cursosRepo.getAll();
    const cursoPrincipal =
      cursos.find((c) => c.asignatura === 'Matemática I' && !c.archivada) ??
      cursos.find((c) => !c.archivada);
    if (!cursoPrincipal) return;

    const now = new Date().toISOString();
    const today = now.slice(0, 10);

    // Estudiantes estrictamente ficticios para demostración inicial
    const estudiantes: Estudiante[] = [
      {
        id: 'est-fic-1',
        carnet: '2026-0101',
        nombres: 'Lucía',
        apellidos: 'Alvarado Mora',
        correo: 'lucia.alvarado@ejemplo.edu',
        activo: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'est-fic-2',
        carnet: '2026-0102',
        nombres: 'Mateo',
        apellidos: 'Castillo Reyes',
        correo: 'mateo.castillo@ejemplo.edu',
        activo: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'est-fic-3',
        carnet: '2026-0103',
        nombres: 'Sofía',
        apellidos: 'Herrera Vega',
        correo: 'sofia.herrera@ejemplo.edu',
        activo: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'est-fic-4',
        carnet: '2026-0104',
        nombres: 'Diego',
        apellidos: 'Mendoza Cruz',
        correo: 'diego.mendoza@ejemplo.edu',
        activo: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'est-fic-5',
        carnet: '2026-0105',
        nombres: 'Valeria',
        apellidos: 'Pineda Ortiz',
        correo: 'valeria.pineda@ejemplo.edu',
        activo: true,
        createdAt: now,
        updatedAt: now,
      },
    ];

    const inscripciones: Inscripcion[] = estudiantes.map((e) => ({
      id: buildInscripcionId(cursoPrincipal.id, e.id),
      cursoId: cursoPrincipal.id,
      estudianteId: e.id,
      estado: 'activo',
      fechaInscripcion: today,
    }));

    const cursoSecundario = cursos.find(
      (c) => c.id !== cursoPrincipal.id && !c.archivada,
    );
    if (cursoSecundario) {
      for (const e of estudiantes.slice(0, 3)) {
        inscripciones.push({
          id: buildInscripcionId(cursoSecundario.id, e.id),
          cursoId: cursoSecundario.id,
          estudianteId: e.id,
          estado: 'activo',
          fechaInscripcion: today,
        });
      }
    }

    const actividades: ActividadEvaluada[] = [
      {
        id: `act-fic-1-${cursoPrincipal.id}`,
        cursoId: cursoPrincipal.id,
        corteId: 'corte-1',
        titulo: 'Taller 1',
        puntajeMaximo: 100,
        ponderacion: 25,
        fecha: today,
        creadaPorApp: true,
        updatedAt: now,
      },
      {
        id: `act-fic-2-${cursoPrincipal.id}`,
        cursoId: cursoPrincipal.id,
        corteId: 'corte-1',
        titulo: 'Prueba corta 1',
        puntajeMaximo: 100,
        ponderacion: 25,
        fecha: today,
        creadaPorApp: true,
        updatedAt: now,
      },
      {
        id: `act-fic-3-${cursoPrincipal.id}`,
        cursoId: cursoPrincipal.id,
        corteId: 'corte-2',
        titulo: 'Evaluación parcial',
        puntajeMaximo: 100,
        ponderacion: 50,
        creadaPorApp: true,
        updatedAt: now,
      },
    ];

    const notasTaller = [88, 72, 95, 58, 84];
    const notasPrueba = [90, 65, 92, 54, null];
    const calificaciones: Calificacion[] = [];

    estudiantes.forEach((e, i) => {
      calificaciones.push({
        id: buildCalificacionId(actividades[0].id, e.id),
        cursoId: cursoPrincipal.id,
        actividadId: actividades[0].id,
        estudianteId: e.id,
        puntaje: notasTaller[i],
        estado: 'calificada',
        updatedAt: now,
      });
      if (notasPrueba[i] !== null) {
        calificaciones.push({
          id: buildCalificacionId(actividades[1].id, e.id),
          cursoId: cursoPrincipal.id,
          actividadId: actividades[1].id,
          estudianteId: e.id,
          puntaje: notasPrueba[i],
          estado: 'calificada',
          updatedAt: now,
        });
      }
    });

    await this.estudiantesRepo.saveMany(estudiantes);
    await this.inscripcionesRepo.saveMany(inscripciones);
    await this.actividadesRepo.saveMany(actividades);
    await this.calificacionesRepo.saveMany(calificaciones);
  }

  async migrarDesdeLocalStorage(): Promise<{
    clasesImportadas: number;
    tareasImportadas: number;
    planesImportados: number;
  }> {
    let clasesImportadas = 0;
    let tareasImportadas = 0;
    let planesImportados = 0;

    const currentClases = await this.clasesRepo.getAll();
    const claseMap = new Map(currentClases.map((c) => [c.id, c]));

    // 1. Clases personalizadas: catedra.cl
    const rawCl = this.safeParse<any[]>(localStorage.getItem('catedra.cl'));
    if (Array.isArray(rawCl)) {
      for (const item of rawCl) {
        const id = item.id || `${item.s}|${item.g}|${item.d}|${item.t}`;
        if (!claseMap.has(id)) {
          claseMap.set(id, {
            id,
            dia: ([1, 2, 3, 4, 5].includes(item.d) ? item.d : 1) as DiaSemana,
            horario: item.t || '08:00–09:40',
            asignatura: item.s || 'Asignatura',
            grupo: item.g || 'G1',
            aula: item.a || 'Aula',
            temaActual: item.u || '',
            descripcion: item.x || '',
            color: '#1F4FD8',
            favorita: false,
            archivada: false,
            nota: '',
            custom: true,
            temario: [],
            materiales: Array.isArray(item.f)
              ? item.f.map((f: [string, string], idx: number) => ({
                  id: `m-mig-${idx}`,
                  tipo: normalizeMaterialTipo(f[0] || 'DOC'),
                  nombre: f[1] || 'Recurso',
                }))
              : [],
          });
          clasesImportadas++;
        }
      }
    }

    // 2. Estado extendido por clase (colores, temario, tareas, notas): catedra.x
    const rawX = this.safeParse<Record<string, any>>(localStorage.getItem('catedra.x'));
    const tareasMig: Tarea[] = [];
    if (rawX && typeof rawX === 'object') {
      for (const [id, ext] of Object.entries(rawX)) {
        const target = claseMap.get(id);
        if (target && ext && typeof ext === 'object') {
          if (ext.col) target.color = ext.col;
          if (typeof ext.fav === 'boolean') target.favorita = ext.fav;
          if (typeof ext.arch === 'boolean') target.archivada = ext.arch;
          if (typeof ext.note === 'string') target.nota = ext.note;
          if (Array.isArray(ext.topics) && ext.topics.length) {
            target.temario = ext.topics.map((tp: any, idx: number) => ({
              id: `tp-mig-${idx}`,
              titulo: tp.t || `Tema ${idx + 1}`,
              descripcion: tp.d || '',
              hecho: !!tp.d,
              actual: !!tp.cur,
            }));
          }
          if (Array.isArray(ext.addf)) {
            for (let i = 0; i < ext.addf.length; i++) {
              const f = ext.addf[i];
              target.materiales.push({
                id: `m-add-${i}`,
                tipo: normalizeMaterialTipo(f[0] || 'DOC'),
                nombre: f[1] || 'Archivo',
              });
            }
          }
          if (Array.isArray(ext.tasks)) {
            for (const tk of ext.tasks) {
              tareasMig.push({
                id: String(tk.id || `tk-${Date.now()}-${Math.random()}`),
                claseId: id,
                titulo: tk.t || 'Tarea',
                fechaEntrega: tk.due || '',
                tipo: (tk.ty as TipoTarea) || 'Tarea',
                prioridad: tk.p === 'alta' || tk.p === 'baja' ? tk.p : 'media',
                completada: !!tk.done,
              });
              tareasImportadas++;
            }
          }
        }
      }
    }

    if (claseMap.size > 0) {
      await this.clasesRepo.saveMany(Array.from(claseMap.values()));
    }
    if (tareasMig.length > 0) {
      await this.tareasRepo.saveMany(tareasMig);
    }

    // 3. Planes del prototipo: catedra.planes
    const rawPlanes = this.safeParse<any[]>(localStorage.getItem('catedra.planes'));
    if (Array.isArray(rawPlanes) && rawPlanes.length > 0) {
      const planesMig: PlanClase[] = rawPlanes.map((p) => ({
        id: String(p.id || `plan-${Date.now()}`),
        claseId: '',
        estado: 'borrador',
        fechaPrimerEncuentro: p.desde ? `${p.desde}T08:00` : '',
        asignatura: p.asig || 'Asignatura',
        unidadIndex: Number(p.u) || 0,
        unidadTitulo: `Unidad ${(Number(p.u) || 0) + 1}`,
        facilitador: p.doc || '',
        carreras: p.carreras || '',
        regimen: 'IC',
        modalidad: p.modal === 'Semipresencial' ? 'Semipresencial' : 'Presencial',
        fechaDesde: p.desde || '',
        fechaHasta: p.hasta || '',
        frecuenciaSemanal: p.freq || '',
        contenidos: Array.isArray(p.cont) ? p.cont : [],
        objetivos: Array.isArray(p.obj) ? p.obj : [],
        recursosDidacticos: p.recursos || '',
        inicio5Retroalimentacion: p.i5 || '',
        inicio6SaberesPrevios: p.i6 || '',
        inicio8Transversalizacion: p.i8 || '',
        tecnicasComplementariasInicio: [],
        tecnicasDesarrollo: Array.isArray(p.tec)
          ? p.tec.map((t: any) => ({
              codigo: t.c || 'A01',
              nombre: t.c || 'Técnica',
              fases: Array.isArray(t.f)
                ? t.f.map((f: any, idx: number) => ({
                    orden: idx + 1,
                    nombre: f.n || '',
                    accionDocente: f.d || '',
                    participacionEstudiantes: f.e || '',
                  }))
                : [],
            }))
          : [],
        encuentrosDiferenciados: [],
        evaluacion: {
          funcion: '',
          modalidad: '',
          participacion: '',
          agente: '',
          enfoque: '',
          ponderacion: 'N/A',
        },
        cierreCodigo: p.cierre || 'B01',
        cierreDescripcion: p.cdesc || '',
        autoestudio: Array.isArray(p.auto) ? p.auto : [],
        postclase: Array.isArray(p.post) ? p.post : [],
        ajustesMetodologicos: '',
        observaciones: p.obs || '',
        bibliografia: '',
        updatedAt: new Date().toISOString(),
      }));
      await this.planesRepo.saveMany(planesMig);
      planesImportados = planesMig.length;
    }

    // 4. Ajustes: catedra.st
    const rawSt = this.safeParse<any>(localStorage.getItem('catedra.st'));
    const currentAjustes = (await this.ajustesRepo.get()) ?? { ...DEFAULT_AJUSTES };
    await this.ajustesRepo.save({
      ...currentAjustes,
      theme: rawSt?.th === 'light' || rawSt?.th === 'dark' ? rawSt.th : currentAjustes.theme,
      accent: typeof rawSt?.acc === 'string' ? rawSt.acc : currentAjustes.accent,
      density: rawSt?.dens === 'compact' ? 'compact' : currentAjustes.density,
      animations: rawSt?.anim === 0 ? false : currentAjustes.animations,
      migradoLocalStorage: true,
    });

    return { clasesImportadas, tareasImportadas, planesImportados };
  }

  async exportarJson(): Promise<CatedraBackupJson> {
    const [
      clases,
      cursos,
      bloques,
      estudiantes,
      inscripciones,
      actividadesEvaluadas,
      calificaciones,
      tareas,
      syllabi,
      planes,
      ajustes,
    ] = await Promise.all([
      this.clasesRepo.getAll(),
      this.cursosRepo.getAll(),
      this.bloquesRepo.getAll(),
      this.estudiantesRepo.getAll(),
      this.inscripcionesRepo.getAll(),
      this.actividadesRepo.getAll(),
      this.calificacionesRepo.getAll(),
      this.tareasRepo.getAll(),
      this.syllabusRepo.getAll(),
      this.planesRepo.getAll(),
      this.ajustesRepo.get(),
    ]);
    return {
      version: 2,
      exportedAt: new Date().toISOString(),
      clases,
      cursos,
      bloques,
      estudiantes,
      inscripciones,
      actividadesEvaluadas,
      calificaciones,
      tareas,
      syllabi,
      planes,
      ajustes,
    };
  }

  async importarJson(backup: CatedraBackupJson): Promise<void> {
    if (!backup || !Array.isArray(backup.clases)) {
      throw new Error('El archivo JSON no tiene un formato válido de respaldo Cátedra.');
    }
    await Promise.all([
      this.clasesRepo.clear(),
      this.cursosRepo.clear(),
      this.bloquesRepo.clear(),
      this.estudiantesRepo.clear(),
      this.inscripcionesRepo.clear(),
      this.actividadesRepo.clear(),
      this.calificacionesRepo.clear(),
      this.tareasRepo.clear(),
      this.syllabusRepo.clear(),
      this.planesRepo.clear(),
    ]);
    await this.clasesRepo.saveMany(backup.clases);
    if (Array.isArray(backup.cursos) && backup.cursos.length > 0) {
      await this.cursosRepo.saveMany(backup.cursos);
      if (Array.isArray(backup.bloques)) await this.bloquesRepo.saveMany(backup.bloques);
    } else {
      await this.asegurarCursosYBloques();
    }
    if (Array.isArray(backup.estudiantes)) await this.estudiantesRepo.saveMany(backup.estudiantes);
    if (Array.isArray(backup.inscripciones)) {
      await this.inscripcionesRepo.saveMany(backup.inscripciones);
    }
    if (Array.isArray(backup.actividadesEvaluadas)) {
      await this.actividadesRepo.saveMany(backup.actividadesEvaluadas);
    }
    if (Array.isArray(backup.calificaciones)) {
      await this.calificacionesRepo.saveMany(backup.calificaciones);
    }
    if (Array.isArray(backup.tareas)) await this.tareasRepo.saveMany(backup.tareas);
    if (Array.isArray(backup.syllabi)) await this.syllabusRepo.saveMany(backup.syllabi);
    if (Array.isArray(backup.planes)) await this.planesRepo.saveMany(backup.planes);
    if (backup.ajustes) await this.ajustesRepo.save(backup.ajustes);
  }

  async restablecerDatos(): Promise<void> {
    await Promise.all([
      this.clasesRepo.clear(),
      this.cursosRepo.clear(),
      this.bloquesRepo.clear(),
      this.estudiantesRepo.clear(),
      this.inscripcionesRepo.clear(),
      this.actividadesRepo.clear(),
      this.calificacionesRepo.clear(),
      this.tareasRepo.clear(),
      this.syllabusRepo.clear(),
      this.planesRepo.clear(),
    ]);
    await this.clasesRepo.saveMany(SEED_CLASES);
    await this.tareasRepo.saveMany(SEED_TAREAS);
    await this.syllabusRepo.saveMany(SEED_SYLLABI);
    await this.planesRepo.saveMany(SEED_PLANES);
    await this.ajustesRepo.save({ ...DEFAULT_AJUSTES, migradoLocalStorage: true });
    await this.asegurarCursosYBloques();
    await this.asegurarSemillasEstudiantesYNotas();
  }

  private safeParse<T>(raw: string | null): T | null {
    if (!raw) return null;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return null;
    }
  }
}
