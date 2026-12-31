import { TestBed } from '@angular/core/testing';
import { LabLogicService } from './lab-logic.service';

describe('LabLogicService', () => {
  let service: LabLogicService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(LabLogicService);
  });

  it('calcula integral de Riemann 1D para x^2 en [0, 1] ≈ 1/3', () => {
    const res = service.riemannIntegral1D((x) => x * x, 0, 1, 50);
    expect(res.riemann).toBeCloseTo(1 / 3, 3);
    expect(res.simpson).toBeCloseTo(1 / 3, 5);
    expect(res.bars.length).toBe(50);
  });

  it('interpreta código G/M básico con G0, G1, G2 y calcula longitud', () => {
    const gcode = `
      G90 M3
      G0 X0 Y0
      G1 X30 Y0 F300
      G1 X30 Y40
    `;
    const res = service.parseCncGcode(gcode);
    expect(res.segments.length).toBe(3);
    expect(res.cutLength).toBeCloseTo(70, 5);
  });

  it('convierte unidades de temperatura y presión', () => {
    expect(service.convertUnit('Temperatura', '°C', '°F', 100)).toBeCloseTo(212, 4);
    expect(service.convertUnit('Presión', 'atm', 'kPa', 1)).toBeCloseTo(101.325, 3);
  });
});
