import { Clase, EstadoPlan, PlanClase, Syllabus } from '../models';

export interface AvisoNormativa {
  articulo: string;
  nivel: 'error' | 'warn' | 'info';
  mensaje: string;
}

export const INICIO_ITEMS_INSTITUCIONALES: readonly {
  numero: number;
  titulo: string;
  fijo: boolean;
  textoFijo?: string;
}[] = [
  {
    numero: 1,
    titulo: 'Bienvenida y disposición para el aprendizaje',
    fijo: true,
    textoFijo: 'Saludo cordial y verificación de condiciones para el inicio de la sesión.',
  },
  {
    numero: 2,
    titulo: 'Registro de asistencia en SIGA',
    fijo: true,
    textoFijo: 'Toma de asistencia institucional en plataforma SIGA Docente.',
  },
  {
    numero: 3,
    titulo: 'Presentación del propósito de aprendizaje',
    fijo: true,
    textoFijo: 'Socialización del objetivo y resultados esperados de la sesión.',
  },
  {
    numero: 4,
    titulo: 'Recuperación y enlace',
    fijo: true,
    textoFijo: 'Breve recapitulación de la sesión anterior y su vínculo con el tema actual.',
  },
  { numero: 5, titulo: 'Retroalimentación y orientación para la mejora', fijo: false },
  { numero: 6, titulo: 'Activación de saberes previos', fijo: false },
  {
    numero: 7,
    titulo: 'Encuadre didáctico',
    fijo: true,
    textoFijo: 'Explicación de la secuencia, tiempos, normas de trabajo y criterios de evaluación.',
  },
  { numero: 8, titulo: 'Transversalización de contenidos socioafectivos', fijo: false },
];

export const OPCIONES_EVALUACION = {
  funciones: ['Diagnóstica', 'Formativa', 'Sumativa'] as const,
  modalidades: [
    'Prueba escrita',
    'Práctica / Taller',
    'Exposición oral',
    'Debate / Estudio de caso',
    'Portafolio de evidencias',
    'Lista de cotejo / Rúbrica',
  ] as const,
  participaciones: ['Individual', 'En pareja', 'Grupal'] as const,
  agentes: ['Autoevaluación', 'Coevaluación', 'Heteroevaluación', 'Combinada'] as const,
  enfoques: ['Cualitativo', 'Cuantitativo', 'Mixto'] as const,
  ponderaciones: ['N/A', '5 %', '10 %', '15 %', '20 %', '30 %'] as const,
};

export const OPCIONES_AUTOESTUDIO: readonly string[] = [
  'Resolución de ejercicios aplicados',
  'Desarrollo de proyecto',
  'Elaboración de organizadores gráficos',
  'Lectura complementaria',
  'Creación de contenido',
  'Estudios de caso',
  'Investigaciones',
];

export const OPCIONES_POSTCLASE: readonly string[] = [
  'Compartir material de estudio en Classroom',
  'Brindar atención a estudiantes',
  'Asignar actividades extraclases',
  'Revisar evaluaciones y registrarlas en el SIGA',
  'Entrega de recursos didácticos utilizados',
];

/** Art. 20: entrega al menos 24 horas antes del primer encuentro. */
export function validarPlazoEntrega(
  fechaPrimerEncuentro: string,
  estado: EstadoPlan,
  now = new Date(),
): { valido: boolean; horasRestantes: number | null; mensaje: string } {
  if (estado === 'entregado') {
    return { valido: true, horasRestantes: null, mensaje: 'Plan marcado como entregado.' };
  }
  if (!fechaPrimerEncuentro) {
    return {
      valido: false,
      horasRestantes: null,
      mensaje: 'Define la fecha y hora del primer encuentro para verificar el plazo de 24 h (Art. 20).',
    };
  }
  const encuentro = new Date(fechaPrimerEncuentro);
  if (Number.isNaN(encuentro.getTime())) {
    return { valido: false, horasRestantes: null, mensaje: 'Fecha de primer encuentro inválida.' };
  }
  const horas = (encuentro.getTime() - now.getTime()) / 3_600_000;
  if (horas < 24) {
    return {
      valido: false,
      horasRestantes: Math.round(horas),
      mensaje: `Faltan menos de 24 h (${Math.max(0, Math.round(horas))} h) para el primer encuentro (Art. 20).`,
    };
  }
  return {
    valido: true,
    horasRestantes: Math.round(horas),
    mensaje: `En plazo: faltan ${Math.round(horas)} h para el primer encuentro.`,
  };
}

/** Art. 21: si Observaciones está vacío al exportar, usar "Ninguna". */
export function normalizarObservacionesExport(obs: string): string {
  const trimmed = (obs ?? '').trim();
  return trimmed.length > 0 ? trimmed : 'Ninguna';
}

/** Art. 21 y Art. 76: evitar identificar estudiantes o condiciones individuales. */
export function contieneIdentificacionIndividual(texto: string): boolean {
  if (!texto.trim()) return false;
  const patrones = [
    /\b(?:[Ee]l|[Ll]a)\s+(?:[Ee]studiante|[Aa]lumno|[Aa]lumna)\s+[A-ZÁÉÍÓÚÑ][a-záéíóúñ]+/,
    /\bcarnet\s*[:#]?\s*\d+/i,
    /\b(?:tdah|autismo|dislexia|discapacidad\s+de\s+[A-ZÁÉÍÓÚÑ][a-záéíóúñ]+)/i,
  ];
  return patrones.some((rx) => rx.test(texto));
}

/** Guía V4: verbo en infinitivo al inicio del objetivo. */
export function validarObjetivoInfinitivo(objetivo: string): boolean {
  const firstWord = objetivo.trim().split(/\s+/)[0]?.toLowerCase() ?? '';
  return /(ar|er|ir)$/.test(firstWord) && firstWord.length >= 4;
}

/** Art. 17: comparar avance real del temario con la dosificación del sílabus. */
export function compararAvanceConSyllabus(clase?: Clase, syllabus?: Syllabus): string {
  if (!clase || !syllabus) {
    return 'Asocia una clase y un sílabus para calcular la comparación de avance (Art. 17).';
  }
  const totalTemas = clase.temario.length;
  const hechos = clase.temario.filter((t) => t.hecho).length;
  const pct = totalTemas ? Math.round((hechos / totalTemas) * 100) : 0;
  const totalSemanas = syllabus.unidades.reduce((s, u) => s + u.semanas.length, 0);
  if (pct < 50 && totalSemanas > 0) {
    return `Avance actual del ${pct}% (${hechos}/${totalTemas} temas) frente a ${totalSemanas} semanas dosificadas en el sílabus. Medida sugerida: reforzar con ejercicios guiados o ajustar dosificación.`;
  }
  return `Avance acorde a la dosificación del sílabus: ${pct}% (${hechos}/${totalTemas} temas completados).`;
}

export function validarPlanNormativa(plan: PlanClase, now = new Date()): AvisoNormativa[] {
  const avisos: AvisoNormativa[] = [];

  const plazo = validarPlazoEntrega(plan.fechaPrimerEncuentro, plan.estado, now);
  if (!plazo.valido) {
    avisos.push({ articulo: 'Art. 20', nivel: 'warn', mensaje: plazo.mensaje });
  }

  if (plan.contenidos.length === 0 || plan.objetivos.length === 0) {
    avisos.push({
      articulo: 'Art. 18',
      nivel: 'warn',
      mensaje: 'Incluye al menos un contenido y un objetivo de aprendizaje.',
    });
  }

  const objSinInfinitivo = plan.objetivos.filter((o) => !validarObjetivoInfinitivo(o));
  if (objSinInfinitivo.length > 0) {
    avisos.push({
      articulo: 'Guía V4 (III)',
      nivel: 'info',
      mensaje: 'Algunos objetivos no inician con un verbo en infinitivo (¿Qué? + ¿Cuál? + ¿Cómo? + ¿Para qué?).',
    });
  }

  if (plan.tecnicasDesarrollo.length === 0) {
    avisos.push({
      articulo: 'Art. 19',
      nivel: 'error',
      mensaje: 'Selecciona al menos una técnica principal del Catálogo A en 4.3.',
    });
  }

  if (
    contieneIdentificacionIndividual(plan.observaciones) ||
    contieneIdentificacionIndividual(plan.ajustesMetodologicos)
  ) {
    avisos.push({
      articulo: 'Art. 21 / 76',
      nivel: 'error',
      mensaje: 'No identifiques estudiantes por nombre, carnet ni condiciones individuales.',
    });
  }

  return avisos;
}
