import { HttpsError } from 'firebase-functions/v2/https';
import { adminDb } from '../firebaseAdmin';
import { AIFeatureKey, OutputTemplateDoc } from '../types';

export function createDefaultOutputTemplates(actorUid = 'system'): OutputTemplateDoc[] {
  const now = new Date().toISOString();
  const build = (
    templateId: string,
    name: string,
    featureKey: AIFeatureKey,
    description: string,
    sections: OutputTemplateDoc['sections'],
    formattingInstructions: string
  ): OutputTemplateDoc => ({
    id: templateId,
    templateId,
    name,
    featureKey,
    description,
    format: 'structured_json',
    sections,
    formattingInstructions,
    isDefault: true,
    isActive: true,
    updatedBy: actorUid,
    createdAt: now,
    updatedAt: now,
  });

  return [
    build(
      'tpl_paper_summarization',
      'Standard 15-Section Research Intelligence Brief',
      'paper_summarization',
      'Structured biomedical brief separating empirical source facts, experimental methods, drug profiles, and AI interpretation.',
      [
        { key: 'plainSummary', label: 'Plain Summary', required: true, description: 'Accessible overview for students' },
        { key: 'technicalSummary', label: 'Technical Summary', required: true, description: 'Scientific abstract synthesis' },
        { key: 'methodologySummary', label: 'Methodology & Design', required: true, description: 'Experimental & statistical methods' },
        { key: 'limitations', label: 'Limitations & Gaps', required: true, description: 'Methodological & sample constraints' },
        { key: 'clinicalOrIndustrySignificance', label: 'Clinical & Industry Relevance', required: true, description: 'Translational value' },
      ],
      'Include explicit separation of Direct Source Facts vs AI Interpretation and attach verified citations.'
    ),
    build(
      'tpl_pharmacy_notes',
      'Curriculum Pharmacy Syllabus Study Note',
      'pharmacy_notes',
      'Exam-ready pharmacy note structure covering MOA, PK/PD, SAR/formulation pearls, and high-yield exam takeaways.',
      [
        { key: 'keyConcepts', label: 'Key Concepts', required: true, description: 'Foundational principles' },
        { key: 'mechanismOfAction', label: 'Mechanism of Action', required: true, description: 'Receptor / molecular pathways' },
        { key: 'pharmacokineticsAndDynamics', label: 'PK & PD Profile', required: true, description: 'ADME & therapeutic window' },
        { key: 'clinicalAndFormulationPearls', label: 'Clinical & Formulation Pearls', required: true, description: 'Practice & dosage insights' },
        { key: 'examHighYieldPoints', label: 'High-Yield Exam Takeaways', required: true, description: 'GPAT/NAPLEX board focus' },
      ],
      'Structure clearly with numbered headings, tabular PK metrics if available, and mechanism diagram spec.'
    ),
    build(
      'tpl_literature_review',
      'Comparative Multi-Paper Literature Review',
      'literature_review',
      'Synthesizes consensus, divergence, experimental designs, and future directions across multiple papers.',
      [
        { key: 'executiveSummary', label: 'Executive Summary', required: true, description: 'High-level thematic synthesis' },
        { key: 'thematicSynthesis', label: 'Thematic Breakdown', required: true, description: 'Grouped findings with PMIDs' },
        { key: 'conflictingEvidence', label: 'Conflicting Findings', required: true, description: 'Cross-study discrepancies' },
        { key: 'futureDirections', label: 'Future Research Roadmap', required: true, description: 'Next hypotheses' },
      ],
      'Cite every empirical assertion by PMID/DOI from the provided paper corpus.'
    ),
    build(
      'tpl_mcq_generation',
      'Validated 4-Option Pharmacy MCQ Set',
      'mcq_generation',
      'Board-style clinical/scientific MCQs with single best answer and full distractor rationale.',
      [
        { key: 'question', label: 'Clinical / Scientific Vignette', required: true, description: 'Unambiguous stem' },
        { key: 'options', label: 'Options A-D', required: true, description: '4 distinct plausible choices' },
        { key: 'correctOptionId', label: 'Verified Key', required: true, description: 'Single letter A/B/C/D' },
        { key: 'explanation', label: 'Academic Rationale', required: true, description: 'Why right & why distractors fail' },
      ],
      'Ensure strict 4-option structure with single unambiguous correct answer and Bloom level tag.'
    ),
    build(
      'tpl_tutorial_generation',
      'Step-by-Step Laboratory & Analytical Protocol',
      'tutorial_generation',
      'Practical SOP-grade educational tutorial with critical control parameters and workflow diagram.',
      [
        { key: 'learningObjectives', label: 'Learning Objectives', required: true, description: 'Competency outcomes' },
        { key: 'prerequisitesAndMaterials', label: 'Reagents & Apparatus', required: true, description: 'Materials list' },
        { key: 'stepByStepProcedure', label: 'Step-by-Step Procedure', required: true, description: 'Numbered protocol steps' },
        { key: 'safetyAndRegulatoryNotes', label: 'Safety & Pharmacopoeial Notes', required: true, description: 'GLP/GMP compliance' },
      ],
      'Number all steps sequentially and highlight critical analytical or safety parameters.'
    ),
  ];
}

export async function ensureOutputTemplatesSeeded(actorUid = 'system'): Promise<OutputTemplateDoc[]> {
  const snap = await adminDb.collection('outputTemplates').get();
  if (!snap.empty) {
    return snap.docs.map((d) => d.data() as OutputTemplateDoc);
  }
  const defaults = createDefaultOutputTemplates(actorUid);
  const batch = adminDb.batch();
  defaults.forEach((tpl) => batch.set(adminDb.collection('outputTemplates').doc(tpl.templateId), tpl));
  await batch.commit();
  return defaults;
}

export async function listOutputTemplates(featureKey?: string): Promise<OutputTemplateDoc[]> {
  const all = await ensureOutputTemplatesSeeded('system');
  return (featureKey ? all.filter((t) => t.featureKey === featureKey) : all).sort((a, b) =>
    a.name.localeCompare(b.name)
  );
}

export async function resolveOutputTemplateForFeature(
  featureKey: AIFeatureKey | string,
  explicitTemplateId?: string | null
): Promise<OutputTemplateDoc | null> {
  const all = await ensureOutputTemplatesSeeded('system');
  if (explicitTemplateId) {
    const exact = all.find((t) => t.templateId === explicitTemplateId && t.isActive);
    if (exact) return exact;
  }
  return (
    all.find((t) => t.featureKey === featureKey && t.isActive && t.isDefault) ||
    all.find((t) => t.featureKey === featureKey && t.isActive) ||
    null
  );
}

export async function upsertOutputTemplate(
  input: Partial<OutputTemplateDoc> & { name: string; featureKey: AIFeatureKey | string },
  actorUid: string
): Promise<OutputTemplateDoc> {
  if (!input.name?.trim() || !input.featureKey) {
    throw new HttpsError('invalid-argument', 'Output template name and featureKey are required.');
  }
  await ensureOutputTemplatesSeeded(actorUid);

  const templateId = input.templateId?.trim() || `tpl_${input.featureKey}_${Date.now().toString(36)}`;
  const ref = adminDb.collection('outputTemplates').doc(templateId);
  const existing = await ref.get();
  const prev = existing.exists ? (existing.data() as OutputTemplateDoc) : null;
  const now = new Date().toISOString();

  const doc: OutputTemplateDoc = {
    id: templateId,
    templateId,
    name: input.name.trim(),
    featureKey: input.featureKey,
    description: (input.description ?? prev?.description ?? '').trim(),
    format: input.format || prev?.format || 'structured_json',
    sections: Array.isArray(input.sections) ? input.sections : prev?.sections || [],
    formattingInstructions:
      typeof input.formattingInstructions === 'string'
        ? input.formattingInstructions
        : prev?.formattingInstructions || '',
    exampleOutput: input.exampleOutput ?? prev?.exampleOutput,
    isDefault: typeof input.isDefault === 'boolean' ? input.isDefault : Boolean(prev?.isDefault),
    isActive: typeof input.isActive === 'boolean' ? input.isActive : prev?.isActive ?? true,
    updatedBy: actorUid,
    createdAt: prev?.createdAt || now,
    updatedAt: now,
  };

  if (doc.isDefault) {
    const sameFeat = await adminDb
      .collection('outputTemplates')
      .where('featureKey', '==', doc.featureKey)
      .get();
    const b = adminDb.batch();
    sameFeat.docs.forEach((d) => {
      if (d.id !== templateId) b.update(d.ref, { isDefault: false });
    });
    await b.commit();
  }

  await ref.set(doc);
  return doc;
}

export async function deleteOutputTemplate(templateId: string): Promise<void> {
  const ref = adminDb.collection('outputTemplates').doc(templateId);
  const snap = await ref.get();
  if (!snap.exists) {
    throw new HttpsError('not-found', `Output template '${templateId}' not found.`);
  }
  await ref.delete();
}
