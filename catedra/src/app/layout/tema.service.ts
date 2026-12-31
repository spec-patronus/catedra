import { DOCUMENT } from '@angular/common';
import { Injectable, effect, inject, signal } from '@angular/core';

export type ThemeMode = 'auto' | 'light' | 'dark';
export type DensityMode = 'comfortable' | 'compact';
export type PatternMode = 'dots' | 'grid' | 'diagonal' | 'hex' | 'waves' | 'clean';

export const ACCENT_SWATCHES: readonly { label: string; value: string }[] = [
  { label: 'Verde Bosque (Predeterminado)', value: '' },
  { label: 'Pino Oscuro', value: '#144530' },
  { label: 'Esmeralda', value: '#1F7A52' },
  { label: 'Salvia', value: '#3F8267' },
  { label: 'Jade', value: '#2B8F6F' },
  { label: 'Oliva Botánico', value: '#4D7C52' },
];

export const CLASS_PALETTE: readonly string[] = [
  '#1B5E42',
  '#236B4B',
  '#2E7D57',
  '#3A8C66',
  '#4A9674',
  '#568E68',
  '#327462',
  '#4F6F60',
];

@Injectable({ providedIn: 'root' })
export class TemaService {
  private readonly doc = inject(DOCUMENT);

  readonly theme = signal<ThemeMode>('auto');
  readonly accent = signal<string>('');
  readonly density = signal<DensityMode>('comfortable');
  readonly animations = signal<boolean>(true);
  readonly pattern = signal<PatternMode>('dots');
  readonly patternMotion = signal<boolean>(false);

  constructor() {
    effect(() => {
      const root = this.doc.documentElement;
      const mode = this.theme();
      if (mode === 'auto') {
        root.removeAttribute('data-theme');
      } else {
        root.setAttribute('data-theme', mode);
      }
    });

    effect(() => {
      const root = this.doc.documentElement;
      const acc = this.accent();
      if (acc) {
        root.style.setProperty('--ac', acc);
      } else {
        root.style.removeProperty('--ac');
      }
    });

    effect(() => {
      const body = this.doc.body;
      body.classList.toggle('compact', this.density() === 'compact');
      body.classList.toggle('no-anim', !this.animations());
    });

    effect(() => {
      this.doc.documentElement.setAttribute('data-pattern', this.pattern());
      this.doc.documentElement.setAttribute(
        'data-pattern-motion',
        this.patternMotion() ? 'on' : 'off',
      );
    });
  }

  cycleTheme(): void {
    const order: ThemeMode[] = ['auto', 'light', 'dark'];
    const next = order[(order.indexOf(this.theme()) + 1) % order.length];
    this.theme.set(next);
  }
}
