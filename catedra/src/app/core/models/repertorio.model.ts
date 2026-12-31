export interface FaseRepertorio {
  orden: number;
  nombre: string;
  accionDocente: string;
  participacionEstudiantes: string;
}

export interface CondicionesTecnica {
  organizacionGrupo: string;
  tiempoModalidad: string;
  recursosEspacio: string;
  tipoActividad: string;
}

export interface EvidenciasTecnica {
  posible: string;
  orientacionEvaluativa: string;
}

export interface TecnicaRepertorioA {
  id: string;
  codigo: string;
  nombre: string;
  pagina: number;
  categoria: string;
  descripcionProposito: string;
  fuentes: string[];
  procesosCognitivos: string;
  condiciones: CondicionesTecnica;
  fases: FaseRepertorio[];
  evidencias: EvidenciasTecnica;
  adaptaciones: string;
  advertencias: string[];
}

export interface ActividadCierreB {
  id: string;
  codigo: string;
  nombre: string;
  descripcion: string;
  bloomOrientativo: string;
  propositoCierre: string;
  fuentes: string[];
  rolDocente: string;
  rolEstudiantes: string;
  tiempo: {
    minutos: string;
    detalle: string;
  };
  evidenciaRetroalimentacion: string;
  adaptaciones: string;
}

export interface RepertorioV4 {
  meta: {
    documento: string;
    version: string;
    estado: string;
    generadoDesde: string;
    notaBloom: string;
  };
  reglasUso: {
    tecnicaPrincipal: string;
    tecnicaComplementariaInicio: string;
    actividadCierre: string;
  };
  tecnicasComplementariasInicio: string[];
  catalogoA: TecnicaRepertorioA[];
  catalogoB: ActividadCierreB[];
}
