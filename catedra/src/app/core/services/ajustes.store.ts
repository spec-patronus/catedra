import { inject, Injectable } from '@angular/core';
import { DensityMode, PatternMode, TemaService, ThemeMode } from '../../layout/tema.service';
import { AjustesApp } from '../models';
import { AJUSTES_REPOSITORY } from '../repositories/repository.tokens';
import { DEFAULT_AJUSTES } from './seed-data';

@Injectable({ providedIn: 'root' })
export class AjustesStore {
  private readonly repo = inject(AJUSTES_REPOSITORY);
  private readonly tema = inject(TemaService);

  async load(): Promise<void> {
    const saved = (await this.repo.get()) ?? DEFAULT_AJUSTES;
    this.tema.theme.set(saved.theme);
    this.tema.accent.set(saved.accent);
    this.tema.density.set(saved.density);
    this.tema.animations.set(saved.animations);
    this.tema.pattern.set(saved.pattern ?? 'dots');
    this.tema.patternMotion.set(saved.patternMotion ?? false);
  }

  async setTheme(theme: ThemeMode): Promise<void> {
    this.tema.theme.set(theme);
    await this.persist({ theme });
  }

  async setAccent(accent: string): Promise<void> {
    this.tema.accent.set(accent);
    await this.persist({ accent });
  }

  async setDensity(density: DensityMode): Promise<void> {
    this.tema.density.set(density);
    await this.persist({ density });
  }

  async setAnimations(animations: boolean): Promise<void> {
    this.tema.animations.set(animations);
    await this.persist({ animations });
  }

  async setPattern(pattern: PatternMode): Promise<void> {
    this.tema.pattern.set(pattern);
    await this.persist({ pattern });
  }

  async setPatternMotion(patternMotion: boolean): Promise<void> {
    this.tema.patternMotion.set(patternMotion);
    await this.persist({ patternMotion });
  }

  private async persist(patch: Partial<AjustesApp>): Promise<void> {
    const current = (await this.repo.get()) ?? DEFAULT_AJUSTES;
    await this.repo.save({ ...current, ...patch, id: 'app' });
  }
}
