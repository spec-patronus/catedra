export type TipoTarea = 'Tarea' | 'Examen' | 'Proyecto' | 'Lectura' | 'Laboratorio';
export type PrioridadTarea = 'alta' | 'media' | 'baja';

export interface Tarea {
  id: string;
  claseId: string;
  titulo: string;
  fechaEntrega: string; // ISO YYYY-MM-DD o vacío
  tipo: TipoTarea;
  prioridad: PrioridadTarea;
  completada: boolean;
  origenPlanId?: string;
}
