import { TestBed } from '@angular/core/testing';
import { RepertorioService } from './repertorio.service';

describe('RepertorioService', () => {
  let service: RepertorioService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(RepertorioService);
  });

  it('carga exactamente 27 técnicas A, 113 fases y 14 actividades de cierre B', () => {
    expect(service.catalogoA().length).toBe(27);
    expect(service.totalFasesA()).toBe(113);
    expect(service.catalogoB().length).toBe(14);
  });

  it('conserva advertencias en A24 (acciones vacías a propósito) y A26', () => {
    const a24 = service.buscarTecnicaA('A24');
    expect(a24).toBeDefined();
    expect(a24!.advertencias.length).toBeGreaterThan(0);
    expect(a24!.fases.every((f) => f.accionDocente === '' && f.participacionEstudiantes === '')).toBe(
      true,
    );

    const a26 = service.buscarTecnicaA('A26');
    expect(a26).toBeDefined();
    expect(a26!.advertencias.length).toBeGreaterThan(0);
    expect(a26!.fases.map((f) => f.orden)).toEqual([1, 2, 3, 4]);
  });
});
