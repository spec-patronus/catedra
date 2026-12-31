import Dexie, { Table } from 'dexie';
import {
  ActividadEvaluada,
  AjustesApp,
  Bloque,
  Calificacion,
  Clase,
  Curso,
  Estudiante,
  Inscripcion,
  PlanClase,
  separarClasesEnCursosYBloques,
  Syllabus,
  Tarea,
} from '../models';

export class CatedraDatabase extends Dexie {
  clases!: Table<Clase, string>;
  cursos!: Table<Curso, string>;
  bloques!: Table<Bloque, string>;
  estudiantes!: Table<Estudiante, string>;
  inscripciones!: Table<Inscripcion, string>;
  actividadesEvaluadas!: Table<ActividadEvaluada, string>;
  calificaciones!: Table<Calificacion, string>;
  tareas!: Table<Tarea, string>;
  syllabi!: Table<Syllabus, string>;
  planes!: Table<PlanClase, string>;
  ajustes!: Table<AjustesApp, string>;

  constructor(name = 'CatedraDB') {
    super(name);
    this.version(1).stores({
      clases: 'id, dia, asignatura, grupo, archivada, favorita',
      tareas: 'id, claseId, fechaEntrega, completada, tipo',
      syllabi: 'id, asignatura',
      planes: 'id, claseId, syllabusId, estado, fechaPrimerEncuentro',
      ajustes: 'id',
    });

    this.version(2)
      .stores({
        clases: 'id, dia, asignatura, grupo, archivada, favorita',
        cursos: 'id, asignatura, grupo, anioAcademico, regimen, archivada, favorita, classroomId',
        bloques: 'id, cursoId, dia, aula',
        estudiantes: 'id, carnet, apellidos, correo, activo',
        inscripciones: 'id, cursoId, estudianteId, [cursoId+estudianteId], estado',
        actividadesEvaluadas: 'id, cursoId, corteId, tareaId',
        calificaciones: 'id, actividadId, estudianteId, cursoId, [actividadId+estudianteId]',
        tareas: 'id, claseId, fechaEntrega, completada, tipo',
        syllabi: 'id, asignatura',
        planes: 'id, claseId, syllabusId, estado, fechaPrimerEncuentro',
        ajustes: 'id',
      })
      .upgrade(async (tx) => {
        const legacyClases = (await tx.table('clases').toArray()) as Clase[];
        if (legacyClases.length === 0) return;

        const { cursos, bloques } = separarClasesEnCursosYBloques(legacyClases);
        const cursosTable = tx.table('cursos');
        const bloquesTable = tx.table('bloques');

        if ((await cursosTable.count()) === 0 && cursos.length > 0) {
          await cursosTable.bulkPut(cursos);
        }
        if ((await bloquesTable.count()) === 0 && bloques.length > 0) {
          await bloquesTable.bulkPut(bloques);
        }
      });
  }
}

export const db = new CatedraDatabase();
