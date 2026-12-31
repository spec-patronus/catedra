import { Injectable } from '@angular/core';
import katex from 'katex';
import { compile, EvalFunction } from 'mathjs';

@Injectable({ providedIn: 'root' })
export class MathEngineService {
  /**
   * Compila una expresión matemática segura usando mathjs (sin new Function / with(Math)).
   */
  compileFn(expr: string): ((scope: Record<string, number>) => number) | null {
    const cleaned = expr.trim();
    if (!cleaned) return null;
    try {
      const compiled: EvalFunction = compile(cleaned);
      return (scope: Record<string, number>) => {
        try {
          const val = compiled.evaluate({
            pi: Math.PI,
            e: Math.E,
            ...scope,
          });
          return typeof val === 'number' && Number.isFinite(val) ? val : NaN;
        } catch {
          return NaN;
        }
      };
    } catch {
      return null;
    }
  }

  evaluate(expr: string, scope: Record<string, number> = {}): number | null {
    const fn = this.compileFn(expr);
    if (!fn) return null;
    const res = fn(scope);
    return Number.isFinite(res) ? res : null;
  }

  renderKatexHtml(latex: string, displayMode = false): string {
    try {
      return katex.renderToString(latex, {
        displayMode,
        throwOnError: false,
        strict: false,
      });
    } catch {
      return latex;
    }
  }
}
