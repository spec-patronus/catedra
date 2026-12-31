import { TestBed } from '@angular/core/testing';
import { MathEngineService } from './math-engine.service';

describe('MathEngineService', () => {
  let service: MathEngineService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(MathEngineService);
  });

  it('evalúa expresiones matemáticas de forma segura sin new Function', () => {
    expect(service.evaluate('sin(pi / 2) + 2^3')).toBeCloseTo(9, 6);
    expect(service.evaluate('x^2 + 3*x - 1', { x: 2 })).toBeCloseTo(9, 6);
  });

  it('retorna null ante expresiones inválidas', () => {
    expect(service.evaluate('2 + * 3')).toBeNull();
  });

  it('renderiza KaTeX sin lanzar excepciones', () => {
    const html = service.renderKatexHtml('\\int_0^1 x^2\\,dx');
    expect(html).toContain('katex');
  });
});
