import { Injectable } from '@angular/core';
import Docxtemplater from 'docxtemplater';
import PizZip from 'pizzip';
import { PlanClase } from '../models';
import {
  INICIO_ITEMS_INSTITUCIONALES,
  normalizarObservacionesExport,
} from '../validators/normativa.validators';

/**
 * Genera el documento .docx del Plan de Clase Semanal usando PizZip + Docxtemplater.
 * Nota: cuando `Formato_Plan_de_Clases_2027.docx` se agregue a `public/assets/templates/`,
 * solo se reemplaza `buildBaseDocxTemplate()` por el fetch del binario oficial etiquetado.
 */
@Injectable({ providedIn: 'root' })
export class ExportDocxService {
  exportarPlan(plan: PlanClase): Blob {
    const zip = this.buildBaseTemplateZip();
    const doc = new Docxtemplater(zip, {
      paragraphLoop: true,
      linebreaks: true,
    });

    const inicioRows = INICIO_ITEMS_INSTITUCIONALES.map((item) => ({
      numero: item.numero,
      titulo: item.titulo,
      descripcion: item.fijo
        ? item.textoFijo ?? ''
        : item.numero === 5
          ? plan.inicio5Retroalimentacion || '—'
          : item.numero === 6
            ? plan.inicio6SaberesPrevios || '—'
            : plan.inicio8Transversalizacion || '—',
    }));

    const tecnicas = plan.tecnicasDesarrollo.map((t, idx) => {
      // Regla Guía V4: si una técnica tiene < 5 fases, las filas sobrantes quedan vacías
      const fasesNormalizadas = Array.from({ length: 5 }, (_, i) => {
        const f = t.fases[i];
        return {
          orden: f ? `${f.orden}.` : '',
          nombre: f ? f.nombre : '',
          accionDocente: f ? f.accionDocente : '',
          participacionEstudiantes: f ? f.participacionEstudiantes : '',
        };
      });
      return {
        indice: idx + 1,
        codigo: t.codigo,
        nombre: t.nombre,
        fases: fasesNormalizadas,
      };
    });

    doc.render({
      asignatura: plan.asignatura,
      unidadTitulo: plan.unidadTitulo,
      facilitador: plan.facilitador || '—',
      carreras: plan.carreras || '—',
      regimen: plan.regimen,
      modalidad: plan.modalidad,
      fechaDesde: plan.fechaDesde || '—',
      fechaHasta: plan.fechaHasta || '—',
      frecuenciaSemanal: plan.frecuenciaSemanal || '—',
      contenidos: plan.contenidos.map((c, i) => ({ texto: `${i + 1}. ${c}` })),
      objetivos: plan.objetivos.map((o, i) => ({ texto: `${i + 1}. ${o}` })),
      recursosDidacticos: plan.recursosDidacticos || '—',
      inicioRows,
      tecnicas,
      evalFuncion: plan.evaluacion.funcion || '—',
      evalModalidad: plan.evaluacion.modalidad || '—',
      evalParticipacion: plan.evaluacion.participacion || '—',
      evalAgente: plan.evaluacion.agente || '—',
      evalEnfoque: plan.evaluacion.enfoque || '—',
      evalPonderacion: plan.evaluacion.ponderacion || 'N/A',
      cierreCodigo: plan.cierreCodigo,
      cierreDescripcion: plan.cierreDescripcion || '—',
      autoestudio: plan.autoestudio.join(', ') || '—',
      postclase: plan.postclase.join(', ') || '—',
      ajustesMetodologicos: plan.ajustesMetodologicos || 'Ninguno',
      observaciones: normalizarObservacionesExport(plan.observaciones),
      bibliografia: plan.bibliografia || '—',
    });

    return doc.getZip().generate({
      type: 'blob',
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    });
  }

  descargarPlan(plan: PlanClase): void {
    const blob = this.exportarPlan(plan);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const safeName = (plan.asignatura || 'Plan_Clase').replace(/[^a-zA-Z0-9_-]+/g, '_');
    a.download = `Plan_Clase_${safeName}.docx`;
    a.click();
    URL.revokeObjectURL(url);
  }

  private buildBaseTemplateZip(): PizZip {
    const zip = new PizZip();

    zip.file(
      '[Content_Types].xml',
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`,
    );

    zip.file(
      '_rels/.rels',
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`,
    );

    const p = (text: string, bold = false) =>
      `<w:p><w:r>${bold ? '<w:rPr><w:b/></w:rPr>' : ''}<w:t xml:space="preserve">${text}</w:t></w:r></w:p>`;

    const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    ${p('UNIVERSIDAD TECNOLÓGICA LA SALLE (ULSA) — PLAN DE CLASE SEMANAL', true)}
    ${p('I. DATOS GENERALES', true)}
    ${p('Asignatura: {asignatura} | Unidad: {unidadTitulo}')}
    ${p('Facilitador: {facilitador} | Carreras: {carreras}')}
    ${p('Régimen: {regimen} | Modalidad: {modalidad} | Frecuencia: {frecuenciaSemanal}')}
    ${p('Del: {fechaDesde} Al: {fechaHasta}')}
    ${p('II. CONTENIDOS A DESARROLLAR', true)}
    ${p('{#contenidos}')}
    ${p('{texto}')}
    ${p('{/contenidos}')}
    ${p('III. OBJETIVOS DE APRENDIZAJE', true)}
    ${p('{#objetivos}')}
    ${p('{texto}')}
    ${p('{/objetivos}')}
    ${p('IV. ACTIVIDADES DE APRENDIZAJE', true)}
    ${p('4.1 Preparación — Recursos didácticos: {recursosDidacticos}')}
    ${p('4.2 Inicio', true)}
    ${p('{#inicioRows}')}
    ${p('{numero}. {titulo}: {descripcion}')}
    ${p('{/inicioRows}')}
    ${p('4.3 Desarrollo', true)}
    ${p('{#tecnicas}')}
    ${p('Técnica {indice}: {codigo} {nombre}', true)}
    ${p('{#fases}')}
    ${p('{orden} {nombre} | Docente: {accionDocente} | Estudiantado: {participacionEstudiantes}')}
    ${p('{/fases}')}
    ${p('{/tecnicas}')}
    ${p('4.4 Actividades Finales', true)}
    ${p('A. Evaluación: {evalFuncion} | {evalModalidad} | {evalParticipacion} | {evalAgente} | {evalEnfoque} | Ponderación: {evalPonderacion}')}
    ${p('B. Consolidación ({cierreCodigo}): {cierreDescripcion}')}
    ${p('C. Autoestudio: {autoestudio}')}
    ${p('D. Posclase y acompañamiento: {postclase}')}
    ${p('Ajustes metodológicos (Art. 76): {ajustesMetodologicos}')}
    ${p('V. OBSERVACIONES', true)}
    ${p('{observaciones}')}
    ${p('BIBLIOGRAFÍA (APA 7.ª ed.)', true)}
    ${p('{bibliografia}')}
    <w:sectPr><w:pgSz w:w="12240" w:h="15840"/></w:sectPr>
  </w:body>
</w:document>`;

    zip.file('word/document.xml', documentXml);
    return zip;
  }
}
