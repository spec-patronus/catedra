import { PlanClase } from '../models';
import {
  contieneIdentificacionIndividual,
  normalizarObservacionesExport,
  validarObjetivoInfinitivo,
  validarPlanNormativa,
  validarPlazoEntrega,
} from './normativa.validators';

describe('normativa.validators', () => {
  it('normaliza observaciones vacías a "Ninguna" (Art. 21)', () => {
    expect(normalizarObservacionesExport('')).toBe('Ninguna');
    expect(normalizarObservacionesExport('   ')).toBe('Ninguna');
    expect(normalizarObservacionesExport('Ajuste de tiempo')).toBe('Ajuste de tiempo');
  });

  it('valida el plazo de 24 horas antes del primer encuentro (Art. 20)', () => {
    const now = new Date('2026-05-10T08:00:00');
    const en10h = '2026-05-10T18:00:00';
    const en30h = '2026-05-11T14:00:00';

    expect(validarPlazoEntrega(en10h, 'borrador', now).valido).toBe(false);
    expect(validarPlazoEntrega(en30h, 'borrador', now).valido).toBe(true);
    expect(validarPlazoEntrega(en10h, 'entregado', now).valido).toBe(true);
  });

  it('detecta identificación de estudiantes en observaciones o ajustes (Art. 21 / 76)', () => {
    expect(contieneIdentificacionIndividual('El estudiante Carlos faltó')).toBe(true);
    expect(contieneIdentificacionIndividual('Se ajustó el ritmo grupal por tiempo')).toBe(false);
  });

  it('valida verbo en infinitivo al inicio del objetivo', () => {
    expect(validarObjetivoInfinitivo('Calcular derivadas aplicando la regla de la cadena')).toBe(
      true,
    );
    expect(validarObjetivoInfinitivo('Derivadas de funciones')).toBe(false);
  });

  it('reporta avisos normativos en un plan incompleto', () => {
    const planVacio: PlanClase = {
      id: 'p1',
      claseId: '',
      estado: 'borrador',
      fechaPrimerEncuentro: '',
      asignatura: 'Cálculo I',
      unidadIndex: 0,
      unidadTitulo: 'U1',
      facilitador: '',
      carreras: '',
      regimen: 'IC',
      modalidad: 'Presencial',
      fechaDesde: '',
      fechaHasta: '',
      frecuenciaSemanal: '',
      contenidos: [],
      objetivos: [],
      recursosDidacticos: '',
      inicio5Retroalimentacion: '',
      inicio6SaberesPrevios: '',
      inicio8Transversalizacion: '',
      tecnicasComplementariasInicio: [],
      tecnicasDesarrollo: [],
      encuentrosDiferenciados: [],
      evaluacion: {
        funcion: '',
        modalidad: '',
        participacion: '',
        agente: '',
        enfoque: '',
        ponderacion: 'N/A',
      },
      cierreCodigo: 'B01',
      cierreDescripcion: '',
      autoestudio: [],
      postclase: [],
      ajustesMetodologicos: '',
      observaciones: '',
      bibliografia: '',
      updatedAt: '',
    };

    const avisos = validarPlanNormativa(planVacio);
    expect(avisos.some((a) => a.articulo === 'Art. 19')).toBe(true);
    expect(avisos.some((a) => a.articulo === 'Art. 20')).toBe(true);
  });
});
