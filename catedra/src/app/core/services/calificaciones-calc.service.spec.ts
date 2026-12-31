import { describe, expect, it } from 'vitest';
import {
  ActividadEvaluada,
  Calificacion,
  ConfiguracionNotas,
  Estudiante,
} from '../models';
import { CalificacionesCalcService } from './calificaciones-calc.service';

const baseConfigCurso: ConfiguracionNotas = {
  notaMaxima: 100,
  notaMinimaAprobacion: 60,
  decimales: 1,
  modoPonderacion: 'curso',
  politicaSinCalificar: 'excluir',
  cortes: [
    { id: 'c1', nombre: 'Corte 1', pesoPorcentaje: 40 },
    { id: 'c2', nombre: 'Corte 2', pesoPorcentaje: 60 },
  ],
};

const actividades: ActividadEvaluada[] = [
  {
    id: 'a1',
    cursoId: 'cur-1',
    corteId: 'c1',
    titulo: 'Taller 1',
    puntajeMaximo: 100,
    ponderacion: 40,
    updatedAt: '',
  },
  {
    id: 'a2',
    cursoId: 'cur-1',
    corteId: 'c2',
    titulo: 'Examen',
    puntajeMaximo: 50,
    ponderacion: 60,
    updatedAt: '',
  },
];

describe('CalificacionesCalcService', () => {
  const svc = new CalificacionesCalcService();

  it('calcula acumulado y nota final ponderada sobre el curso', () => {
    const cals: Calificacion[] = [
      { id: '1', cursoId: 'cur-1', actividadId: 'a1', estudianteId: 'e1', puntaje: 80, estado: 'calificada', updatedAt: '' },
      { id: '2', cursoId: 'cur-1', actividadId: 'a2', estudianteId: 'e1', puntaje: 45, estado: 'calificada', updatedAt: '' },
    ];
    const res = svc.calcularEstudiante('e1', actividades, cals, baseConfigCurso);
    // 80 * 0.4 + (45/50)*100 * 0.6 = 32 + 54 = 86
    expect(res.notaAcumulada).toBe(86);
    expect(res.notaFinal).toBe(86);
    expect(res.porcentajeEvaluado).toBe(100);
    expect(res.estado).toBe('aprobado');
  });

  it('excluye celdas sin calificar cuando la política es "excluir"', () => {
    const cals: Calificacion[] = [
      { id: '1', cursoId: 'cur-1', actividadId: 'a1', estudianteId: 'e1', puntaje: 80, estado: 'calificada', updatedAt: '' },
    ];
    const res = svc.calcularEstudiante('e1', actividades, cals, baseConfigCurso);
    expect(res.notaAcumulada).toBe(32);
    expect(res.notaFinal).toBe(80);
    expect(res.porcentajeEvaluado).toBe(40);
    expect(res.estado).toBe('aprobado');
  });

  it('cuenta celdas sin calificar como 0 cuando la política es "cero"', () => {
    const cfg: ConfiguracionNotas = { ...baseConfigCurso, politicaSinCalificar: 'cero' };
    const cals: Calificacion[] = [
      { id: '1', cursoId: 'cur-1', actividadId: 'a1', estudianteId: 'e1', puntaje: 80, estado: 'calificada', updatedAt: '' },
    ];
    const res = svc.calcularEstudiante('e1', actividades, cals, cfg);
    expect(res.notaAcumulada).toBe(32);
    expect(res.notaFinal).toBe(32);
    expect(res.porcentajeEvaluado).toBe(100);
    expect(res.estado).toBe('reprobado');
  });

  it('trata ausente como 0 y excluye exenta', () => {
    const cals: Calificacion[] = [
      { id: '1', cursoId: 'cur-1', actividadId: 'a1', estudianteId: 'e1', puntaje: null, estado: 'ausente', updatedAt: '' },
      { id: '2', cursoId: 'cur-1', actividadId: 'a2', estudianteId: 'e1', puntaje: null, estado: 'exenta', updatedAt: '' },
    ];
    const res = svc.calcularEstudiante('e1', actividades, cals, baseConfigCurso);
    expect(res.notaFinal).toBe(0);
    expect(res.porcentajeEvaluado).toBe(40);
    expect(res.estado).toBe('reprobado');
  });

  it('calcula correctamente en modo "corte"', () => {
    const cfg: ConfiguracionNotas = {
      ...baseConfigCurso,
      modoPonderacion: 'corte',
    };
    const actsCorte: ActividadEvaluada[] = [
      { id: 'a1', cursoId: 'cur-1', corteId: 'c1', titulo: 'T1', puntajeMaximo: 100, ponderacion: 50, updatedAt: '' },
      { id: 'a2', cursoId: 'cur-1', corteId: 'c1', titulo: 'T2', puntajeMaximo: 100, ponderacion: 50, updatedAt: '' },
      { id: 'a3', cursoId: 'cur-1', corteId: 'c2', titulo: 'EF', puntajeMaximo: 100, ponderacion: 100, updatedAt: '' },
    ];
    const cals: Calificacion[] = [
      { id: '1', cursoId: 'cur-1', actividadId: 'a1', estudianteId: 'e1', puntaje: 80, estado: 'calificada', updatedAt: '' },
      { id: '2', cursoId: 'cur-1', actividadId: 'a2', estudianteId: 'e1', puntaje: 100, estado: 'calificada', updatedAt: '' },
      { id: '3', cursoId: 'cur-1', actividadId: 'a3', estudianteId: 'e1', puntaje: 70, estado: 'calificada', updatedAt: '' },
    ];
    const res = svc.calcularEstudiante('e1', actsCorte, cals, cfg);
    // C1 = 90 * 0.4 = 36; C2 = 70 * 0.6 = 42 => total 78
    expect(res.notaAcumulada).toBe(78);
    expect(res.notaFinal).toBe(78);
    expect(res.cortes[0].nota).toBe(90);
    expect(res.cortes[1].nota).toBe(70);
  });

  it('parsea CSV con coma o punto y coma y reporta errores', () => {
    const csv = [
      'carnet;nombres;apellidos;correo',
      '2026-01;Ana;Pérez;ana@ejemplo.edu',
      '2026-02;;;mal-correo',
    ].join('\n');
    const rows = svc.parsearCsvEstudiantes(csv);
    expect(rows).toHaveLength(2);
    expect(rows[0].error).toBeUndefined();
    expect(rows[0].nombres).toBe('Ana');
    expect(rows[1].error).toBeTruthy();
  });

  it('genera CSV de notas con encabezados y estado', () => {
    const est: Estudiante[] = [
      {
        id: 'e1',
        carnet: '2026-01',
        nombres: 'Lucía',
        apellidos: 'Alvarado',
        activo: true,
        createdAt: '',
        updatedAt: '',
      },
    ];
    const cals: Calificacion[] = [
      { id: '1', cursoId: 'cur-1', actividadId: 'a1', estudianteId: 'e1', puntaje: 90, estado: 'calificada', updatedAt: '' },
    ];
    const csv = svc.generarCsvNotas(est, actividades, cals, baseConfigCurso);
    expect(csv).toContain('Carnet,Estudiante');
    expect(csv).toContain('Alvarado, Lucía');
    expect(csv).toContain('aprobado');
  });
});
