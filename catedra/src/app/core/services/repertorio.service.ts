import { computed, Injectable, signal } from '@angular/core';
import repertorioData from '../../../../public/assets/data/repertorio.v4.json';
import { ActividadCierreB, RepertorioV4, TecnicaRepertorioA } from '../models';

@Injectable({ providedIn: 'root' })
export class RepertorioService {
  private readonly data = signal<RepertorioV4>(repertorioData as RepertorioV4);

  readonly meta = computed(() => this.data().meta);
  readonly reglasUso = computed(() => this.data().reglasUso);
  readonly tecnicasComplementariasInicio = computed(
    () => this.data().tecnicasComplementariasInicio,
  );
  readonly catalogoA = computed(() => this.data().catalogoA);
  readonly catalogoB = computed(() => this.data().catalogoB);

  readonly totalFasesA = computed(() =>
    this.catalogoA().reduce((sum, t) => sum + t.fases.length, 0),
  );

  buscarTecnicaA(codigo: string): TecnicaRepertorioA | undefined {
    return this.catalogoA().find((t) => t.codigo === codigo);
  }

  buscarCierreB(codigo: string): ActividadCierreB | undefined {
    return this.catalogoB().find((b) => b.codigo === codigo);
  }
}
