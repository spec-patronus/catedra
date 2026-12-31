import { DensityMode, PatternMode, ThemeMode } from '../../layout/tema.service';

export interface AjustesApp {
  id: 'app';
  theme: ThemeMode;
  accent: string;
  density: DensityMode;
  animations: boolean;
  pattern?: PatternMode;
  patternMotion?: boolean;
  migradoLocalStorage: boolean;
}

export interface UiState {
  clasesFiltro: 'todas' | 'hoy' | 'favoritas' | 'pendientes' | 'archivadas';
  clasesVista: 'grid' | 'list';
  clasesOrden: 'horario' | 'nombre' | 'progreso' | 'entrega';
  tareasFiltro: 'pendientes' | 'vencidas' | 'hoy' | 'semana' | 'hechas' | 'todas';
  tareasAgrupar: 'fecha' | 'clase';
}
