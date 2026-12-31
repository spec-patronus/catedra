import { describe, expect, it } from 'vitest';
import { Clase } from './clase.model';
import { cursoCoincideId, separarClasesEnCursosYBloques } from './curso.model';

describe('separarClasesEnCursosYBloques', () => {
  it('agrupa bloques del mismo curso sin perder temario, materiales ni IDs legacy', () => {
    const legacy: Clase[] = [
      {
        id: 'Cálculo I|IM-1A|1|07:00–08:40',
        dia: 1,
        horario: '07:00–08:40',
        asignatura: 'Cálculo I',
        grupo: 'IM-1A',
        aula: 'B-204',
        temaActual: 'Límites',
        descripcion: 'Desc',
        color: '#1B5E42',
        favorita: true,
        archivada: false,
        nota: 'Nota 1',
        anioAcademico: 2026,
        modalidad: 'Presencial',
        regimen: 'IC',
        carrera: 'Ing. Mecánica',
        temario: [{ id: 't1', titulo: 'Límites', hecho: true }],
        materiales: [{ id: 'm1', tipo: 'PDF', nombre: 'U1.pdf' }],
      },
      {
        id: 'Cálculo I|IM-1A|3|07:00–08:40',
        dia: 3,
        horario: '07:00–08:40',
        asignatura: 'Cálculo I',
        grupo: 'IM-1A',
        aula: 'Lab 2',
        temaActual: 'Derivadas',
        descripcion: '',
        color: '#1B5E42',
        favorita: false,
        archivada: false,
        nota: '',
        anioAcademico: 2026,
        modalidad: 'Presencial',
        regimen: 'IC',
        carrera: 'Ing. Mecánica',
        temario: [
          { id: 't1b', titulo: 'Límites', hecho: false },
          { id: 't2', titulo: 'Derivadas', hecho: false },
        ],
        materiales: [
          { id: 'm1b', tipo: 'PDF', nombre: 'U1.pdf' },
          { id: 'm2', tipo: 'PPT', nombre: 'U2.pptx' },
        ],
      },
    ];

    const { cursos, bloques } = separarClasesEnCursosYBloques(legacy);
    expect(cursos).toHaveLength(1);
    expect(bloques).toHaveLength(2);
    expect(cursos[0].temario).toHaveLength(2);
    expect(cursos[0].materiales).toHaveLength(2);
    expect(cursos[0].favorita).toBe(true);
    expect(bloques[0].cursoId).toBe(cursos[0].id);
    expect(bloques[1].aula).toBe('Lab 2');
    expect(cursoCoincideId(cursos[0], legacy[0].id)).toBe(true);
    expect(cursoCoincideId(cursos[0], legacy[1].id)).toBe(true);
    expect(cursoCoincideId(cursos[0], cursos[0].id)).toBe(true);
  });
});
