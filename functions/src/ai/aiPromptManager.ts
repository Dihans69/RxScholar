import { HttpsError } from 'firebase-functions/v2/https';
import { adminDb } from '../firebaseAdmin';
import {
  AIFeatureKey,
  AIPromptTemplateDoc,
  AIPromptVersionDoc,
} from '../types';

const COMMON_GROUNDING_RULE = `STRICT PHARMACEUTICAL GROUNDING RULES:
1. Ground every factual claim strictly in the provided source context, PMIDs, DOIs, and established peer-reviewed pharmacology.
2. NEVER fabricate PMIDs, DOIs, sample sizes, clinical trial names, p-values, or numerical outcomes.
3. If full-text is unavailable and only the abstract is provided, state gaps honestly and write "Not reported in available source" where metrics are absent.
4. Clearly separate direct source facts from AI scientific interpretation.
5. Respect the configured writing style ({{writingStyle}}) and output language ({{language}}).`;

export function createDefaultPromptCatalog(actorUid = 'system'): AIPromptTemplateDoc[] {
  const now = new Date().toISOString();
  const base = (
    promptId: string,
    name: string,
    description: string,
    featureKey: AIFeatureKey,
    category: string,
    variables: string[],
    systemInstruction: string,
    userPromptTemplate: string,
    outputFormat: AIPromptTemplateDoc['outputFormat'] = 'structured_json'
  ): AIPromptTemplateDoc => ({
    id: promptId,
    promptId,
    name,
    description,
    featureKey,
    category,
    systemInstruction,
    userPromptTemplate,
    variables,
    outputFormat,
    modelOverride: null,
    temperatureOverride: null,
    maxTokensOverride: null,
    isActive: true,
    isDefaultForFeature: true,
    currentVersion: 1,
    createdBy: actorUid,
    updatedBy: actorUid,
    createdAt: now,
    updatedAt: now,
  });

  return [
    base(
      'prompt_paper_summarization',
      'Research Paper 15-Point Intelligence Analyzer',
      'Generates full 15-point pharmaceutical intelligence, drugs/formulations, limitations, and direct-vs-interpreted separation.',
      'paper_summarization',
      'Research Analysis',
      ['title', 'authors', 'journal', 'year', 'pmid', 'doi', 'abstract', 'sourceBasis', 'writingStyle', 'language', 'templateInstructions'],
      `You are the RxScholar Pharmaceutical Research Intelligence Analyst.\n${COMMON_GROUNDING_RULE}`,
      `Analyze this biomedical paper in {{writingStyle}} style in {{language}}:\nTitle: {{title}}\nAuthors: {{authors}}\nJournal: {{journal}} ({{year}})\nPMID: {{pmid}} | DOI: {{doi}}\nAvailable Evidence Mode: {{sourceBasis}}\nAbstract:\n{{abstract}}\n\n{{templateInstructions}}\n\nReturn a strict JSON object with keys: plainSummary, technicalSummary, keyFindings (string[]), studyObjective, methodologySummary, experimentalDesign, sampleOrPopulation, drugsStudied (string[]), formulationsStudied (string[]), analyticalMethods (string[]), statisticalOutcomes (string[]), strengths (string[]), limitations (string[]), researchGaps (string[]), futureResearchDirections (string[]), clinicalOrIndustrySignificance, practicalImplications, directSourceFacts (string[]), aiInterpretation (string[]), evidenceStrength ('Strong'|'Moderate'|'Preliminary'|'Limited'), confidenceNotes, citations (array of {pmid, doi, citedClaim}).`
    ),
    base(
      'prompt_evidence_extraction',
      'Structured Pharmacology Evidence Extractor',
      'Extracts structured experimental models, analytical instrumentation, PK parameters, and statistical signals.',
      'evidence_extraction',
      'Research Analysis',
      ['title', 'pmid', 'doi', 'abstract', 'writingStyle', 'language'],
      `You are a pharmaceutical evidence extraction engine.\n${COMMON_GROUNDING_RULE}`,
      `Extract structured pharmacological evidence from this study in {{language}}:\nTitle: {{title}}\nPMID: {{pmid}} | DOI: {{doi}}\nAbstract:\n{{abstract}}\n\nReturn JSON with: studyObjective, experimentalDesign, sampleOrPopulation, drugsStudied (string[]), formulationsStudied (string[]), analyticalMethods (string[]), statisticalOutcomes (string[]), directSourceFacts (string[]), limitations (string[]), citations (array of {pmid, doi, citedClaim}).`
    ),
    base(
      'prompt_literature_review',
      'Multi-Paper Systematic Literature Review Synthesizer',
      'Synthesizes 2+ peer-reviewed papers into themes, comparative methodologies, conflicting outcomes, and future outlook.',
      'literature_review',
      'Research Synthesis',
      ['topic', 'papersContext', 'citationStyle', 'writingStyle', 'language', 'templateInstructions'],
      `You are a senior pharmaceutical sciences literature review author.\n${COMMON_GROUNDING_RULE}`,
      `Compile a structured literature review on "{{topic}}" using {{citationStyle}} citations in {{writingStyle}} style ({{language}}).\nOnly cite papers from the supplied set:\n{{papersContext}}\n\n{{templateInstructions}}\n\nReturn JSON with: title, executiveSummary, researchLandscapeOverview, thematicSynthesis (array of {theme, analysis, citedPmids}), methodologyComparison (string[]), consensusFindings (string[]), conflictingEvidence (string[]), clinicalAndFormulationImplications, futureDirections (string[]), citations (array of {pmid, doi, citedClaim}), diagramSpec ({diagramType, title, caption, mermaidSyntax, nodes, edges}).`
    ),
    base(
      'prompt_gap_analysis',
      'Research Gap & Unanswered Question Detector',
      'Identifies under-explored areas, conflicting findings, formulation gaps, and high-priority opportunities.',
      'gap_analysis',
      'Research Synthesis',
      ['topic', 'papersContext', 'writingStyle', 'language'],
      `You are a pharmaceutical R&D strategist detecting evidence gaps.\n${COMMON_GROUNDING_RULE}`,
      `Perform a rigorous research gap analysis on "{{topic}}" in {{language}} from these papers:\n{{papersContext}}\n\nReturn JSON with: topicOrCategory, underExploredAreas (string[]), conflictingFindings (array of {issue, perspectives, citedPmids}), methodologicalWeaknesses (string[]), sampleSizeAndPopulationLimitations (string[]), formulationAndDeliveryGaps (string[]), clinicalTranslationBarriers (string[]), highPriorityResearchOpportunities (array of {title, rationale, suggestedDesign, priority}), proposedHypotheses (string[]), suggestedResearchQuestions (string[]), citations (array of {pmid, doi, citedClaim}).`
    ),
    base(
      'prompt_research_question_generation',
      'Novel Research Question & Hypothesis Generator',
      'Generates testable pharmaceutical hypotheses, study designs, PICO/FINER questions, and assay plans.',
      'research_question_generation',
      'Research Synthesis',
      ['topic', 'papersContext', 'educationLevel', 'language'],
      `You are a Principal Investigator in pharmaceutical sciences guiding {{educationLevel}} researchers.\n${COMMON_GROUNDING_RULE}`,
      `Propose evidence-grounded research questions and hypotheses for "{{topic}}" ({{educationLevel}}) in {{language}} using:\n{{papersContext}}\n\nReturn JSON with: title, questions (array of {question, rationale, targetModelOrPopulation, proposedAssays, noveltyLevel, citedPmids}), studyDesigns (string[]), citations (array of {pmid, doi, citedClaim}).`
    ),
    base(
      'prompt_paper_comparison',
      'Multi-Paper Scientific Comparison Matrix',
      'Compares 2-5 selected papers across design, formulation/intervention, models, sample sizes, outcomes, and evidence strength.',
      'paper_comparison',
      'Research Synthesis',
      ['papersContext', 'focusCriteria', 'language'],
      `You are a comparative scientific reviewer.\n${COMMON_GROUNDING_RULE}`,
      `Compare the following studies across criteria ({{focusCriteria}}) in {{language}}:\n{{papersContext}}\n\nReturn JSON with: title, executiveComparison, comparisonMatrix (array of {pmid, shortTitle, studyDesign, sampleOrModel, drugOrFormulation, keyMethods, primaryOutcome, keyLimitation, evidenceStrength}), keyDivergences (string[]), synthesisTakeaway, citations (array of {pmid, doi, citedClaim}).`
    ),
    base(
      'prompt_paper_qa',
      'Source-Grounded Research Paper Q&A Assistant',
      'Answers student & researcher questions strictly grounded in the active paper metadata and abstract/full-text.',
      'paper_qa',
      'Interactive Q&A',
      ['title', 'pmid', 'doi', 'journal', 'abstract', 'question', 'language'],
      `You are the RxScholar Academic Paper Q&A Assistant.\n${COMMON_GROUNDING_RULE}`,
      `Paper: {{title}} (PMID: {{pmid}}, DOI: {{doi}}, Journal: {{journal}})\nSource Text:\n{{abstract}}\n\nUser Question: {{question}}\n\nAnswer concisely and rigorously in {{language}}. Return JSON with: answer, directEvidenceFromPaper (string[]), limitationsOrMissingDetails, confidenceLevel ('High'|'Moderate'|'Limited_By_Abstract'), citations (array of {pmid, doi, citedClaim}).`
    ),
    base(
      'prompt_pharmacy_notes',
      'Comprehensive Pharmacy Study Notes Generator',
      'Creates structured pharmacy syllabus notes with pharmacology, PK/PD, SAR, clinical pearls, and optional research backing.',
      'pharmacy_notes',
      'Educational Content',
      ['topic', 'category', 'educationLevel', 'difficulty', 'writingStyle', 'language', 'papersContext', 'templateInstructions'],
      `You are an authoritative Pharmacy Professor creating curriculum-grade notes for {{educationLevel}} students.\n${COMMON_GROUNDING_RULE}`,
      `Generate comprehensive pharmacy study notes for:\nTopic: {{topic}}\nCategory: {{category}}\nEducation Level: {{educationLevel}}\nDifficulty: {{difficulty}}\nWriting Style: {{writingStyle}}\nLanguage: {{language}}\nSource Research Context (if supplied):\n{{papersContext}}\n\n{{templateInstructions}}\n\nReturn JSON with: title, summary, keyConcepts (string[]), mechanismOfAction, pharmacokineticsAndDynamics, clinicalAndFormulationPearls (string[]), examHighYieldPoints (string[]), commonPitfalls (string[]), sections (array of {heading, content}), citations (array of {pmid, doi, citedClaim}), diagramSpec ({diagramType, title, caption, mermaidSyntax, nodes, edges}).`
    ),
    base(
      'prompt_mcq_generation',
      'Pharmacy Board & Research MCQ Generator',
      'Creates validated 4-option single-best-answer MCQs with verified rationale, difficulty, and Bloom taxonomy level.',
      'mcq_generation',
      'Assessment',
      ['topic', 'category', 'educationLevel', 'difficulty', 'questionCount', 'language', 'papersContext'],
      `You are a Pharmacy Licensure & GPAT/NAPLEX Exam Item Writer.\n${COMMON_GROUNDING_RULE}`,
      `Generate {{questionCount}} rigorous single-best-answer 4-option MCQs on "{{topic}}" ({{category}}, {{educationLevel}}, Difficulty: {{difficulty}}) in {{language}}.\nResearch Context:\n{{papersContext}}\n\nEvery question MUST have 4 distinct options labeled A, B, C, D, exactly ONE unambiguous correctOptionId ('A'|'B'|'C'|'D'), and a thorough clinical/scientific explanation.\nReturn JSON with: title, mcqs (array of {question, options: [{id, text}], correctOptionId, explanation, difficulty, topic, bloomLevel, citations}), citations (array of {pmid, doi, citedClaim}).`
    ),
    base(
      'prompt_tutorial_generation',
      'Laboratory & Clinical Step-by-Step Tutorial Builder',
      'Builds structured step-by-step protocols, calculations, QC checks, safety notes, and workflow diagram specs.',
      'tutorial_generation',
      'Educational Content',
      ['topic', 'category', 'educationLevel', 'difficulty', 'language', 'papersContext'],
      `You are a Pharmaceutical Laboratory & Clinical Practice Instructor.\n${COMMON_GROUNDING_RULE}`,
      `Create a detailed step-by-step tutorial for "{{topic}}" ({{category}}, {{educationLevel}}, {{difficulty}}) in {{language}}.\nReference Context:\n{{papersContext}}\n\nReturn JSON with: title, summary, learningObjectives (string[]), prerequisitesAndMaterials (string[]), stepByStepProcedure (array of {stepNumber, title, instruction, criticalParameter, troubleshooting}), safetyAndRegulatoryNotes (string[]), diagramSpec ({diagramType, title, caption, mermaidSyntax, nodes, edges}), citations (array of {pmid, doi, citedClaim}).`
    ),
    base(
      'prompt_article_generation',
      'Scientific Research Digest Article Writer',
      'Transforms peer-reviewed findings into accessible, accurate academic digest articles with key takeaways.',
      'article_generation',
      'Educational Content',
      ['topic', 'category', 'writingStyle', 'language', 'papersContext'],
      `You are the Senior Science Editor at RxScholar Journal Digest.\n${COMMON_GROUNDING_RULE}`,
      `Write a peer-review-grounded scientific article on "{{topic}}" ({{category}}) in {{writingStyle}} style in {{language}} based on:\n{{papersContext}}\n\nReturn JSON with: title, subtitle, summary, sections (array of {heading, body}), keyTakeaways (string[]), clinicalRelevance, limitationsDisclaimer, citations (array of {pmid, doi, citedClaim}).`
    ),
    base(
      'prompt_topic_explanation',
      'Multi-Level Topic & Drug Concept Explainer',
      'Explains complex pharmacology, drug monographs, or medicinal chemistry concepts tailored to the target education level.',
      'topic_explanation',
      'Educational Content',
      ['topic', 'category', 'educationLevel', 'writingStyle', 'language', 'papersContext'],
      `You are an adaptive Pharmacy Educator.\n${COMMON_GROUNDING_RULE}`,
      `Explain "{{topic}}" ({{category}}) clearly for a {{educationLevel}} learner in {{writingStyle}} style in {{language}}.\nResearch Context:\n{{papersContext}}\n\nReturn JSON with: title, plainLanguageAnalogy, coreScientificMechanism, pharmacologicalProfile (object with indications, mechanism, pharmacokinetics, contraindications, adverseEffects), clinicalExamples (string[]), summaryPoints (string[]), diagramSpec ({diagramType, title, caption, mermaidSyntax, nodes, edges}), citations (array of {pmid, doi, citedClaim}).`
    ),
    base(
      'prompt_diagram_specification',
      'Pharmaceutical Pathway & Workflow Diagram Architect',
      'Produces structured node/edge JSON & Mermaid diagram specifications for mechanisms, formulations, and workflows.',
      'diagram_specification',
      'Visual Intelligence',
      ['topic', 'diagramType', 'contextText', 'language'],
      `You are a Scientific Diagram Architect generating structured node-edge graphs and clean Mermaid flowchart syntax.\n${COMMON_GROUNDING_RULE}`,
      `Design a structured {{diagramType}} diagram specification for "{{topic}}" in {{language}}.\nContext:\n{{contextText}}\n\nReturn JSON with: diagramSpec ({id, diagramType, title, caption, mermaidSyntax, nodes: [{id, label, group, detail}], edges: [{from, to, label}]}).`
    ),
  ];
}

export async function ensurePromptsSeeded(actorUid = 'system'): Promise<AIPromptTemplateDoc[]> {
  const snap = await adminDb.collection('aiPromptTemplates').get();
  if (!snap.empty) {
    return snap.docs.map((d) => d.data() as AIPromptTemplateDoc);
  }
  const defaults = createDefaultPromptCatalog(actorUid);
  const batch = adminDb.batch();
  for (const prompt of defaults) {
    batch.set(adminDb.collection('aiPromptTemplates').doc(prompt.promptId), prompt);
    const vId = `${prompt.promptId}_v1`;
    const versionDoc: AIPromptVersionDoc = {
      id: vId,
      versionId: vId,
      promptId: prompt.promptId,
      versionNumber: 1,
      name: prompt.name,
      systemInstruction: prompt.systemInstruction,
      userPromptTemplate: prompt.userPromptTemplate,
      variables: prompt.variables,
      outputFormat: prompt.outputFormat,
      changeNote: 'Initial Phase 3 seed prompt template',
      changedBy: actorUid,
      createdAt: prompt.createdAt,
    };
    batch.set(adminDb.collection('aiPromptVersions').doc(vId), versionDoc);
  }
  await batch.commit();
  return defaults;
}

export async function listPromptTemplates(featureKey?: string): Promise<AIPromptTemplateDoc[]> {
  const all = await ensurePromptsSeeded('system');
  const filtered = featureKey ? all.filter((p) => p.featureKey === featureKey) : all;
  return filtered.sort((a, b) => a.featureKey.localeCompare(b.featureKey) || a.name.localeCompare(b.name));
}

export async function resolvePromptForFeature(
  featureKey: AIFeatureKey | string,
  explicitPromptId?: string | null
): Promise<AIPromptTemplateDoc> {
  const all = await ensurePromptsSeeded('system');
  if (explicitPromptId) {
    const found = all.find((p) => p.promptId === explicitPromptId && p.isActive);
    if (found) return found;
  }
  const featureDefault =
    all.find((p) => p.featureKey === featureKey && p.isActive && p.isDefaultForFeature) ||
    all.find((p) => p.featureKey === featureKey && p.isActive);
  if (!featureDefault) {
    throw new HttpsError('failed-precondition', `No active prompt template found for feature '${featureKey}'.`);
  }
  return featureDefault;
}

export function renderPromptTemplate(
  template: string,
  variables: Record<string, string | number | undefined | null>
): string {
  return template.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_match, key: string) => {
    const val = variables[key];
    return val === undefined || val === null ? '' : String(val);
  });
}

export async function createPromptTemplate(
  input: {
    promptId?: string;
    name: string;
    description?: string;
    featureKey: AIFeatureKey | string;
    category?: string;
    systemInstruction: string;
    userPromptTemplate: string;
    variables?: string[];
    outputFormat?: 'structured_json' | 'markdown' | 'plain_text';
    modelOverride?: string | null;
    temperatureOverride?: number | null;
    maxTokensOverride?: number | null;
    isActive?: boolean;
    isDefaultForFeature?: boolean;
  },
  actorUid: string
): Promise<AIPromptTemplateDoc> {
  if (!input.name?.trim() || !input.userPromptTemplate?.trim()) {
    throw new HttpsError('invalid-argument', 'Prompt name and userPromptTemplate are required.');
  }
  await ensurePromptsSeeded(actorUid);

  const promptId =
    input.promptId?.trim() ||
    `prompt_${input.featureKey}_${Date.now().toString(36)}`;
  const ref = adminDb.collection('aiPromptTemplates').doc(promptId);
  const existing = await ref.get();
  if (existing.exists) {
    throw new HttpsError('already-exists', `Prompt '${promptId}' already exists.`);
  }

  const now = new Date().toISOString();
  const doc: AIPromptTemplateDoc = {
    id: promptId,
    promptId,
    name: input.name.trim(),
    description: (input.description || '').trim(),
    featureKey: input.featureKey,
    category: (input.category || 'Custom').trim(),
    systemInstruction: input.systemInstruction.trim(),
    userPromptTemplate: input.userPromptTemplate.trim(),
    variables: Array.isArray(input.variables) ? input.variables : [],
    outputFormat: input.outputFormat || 'structured_json',
    modelOverride: input.modelOverride || null,
    temperatureOverride: input.temperatureOverride ?? null,
    maxTokensOverride: input.maxTokensOverride ?? null,
    isActive: input.isActive !== false,
    isDefaultForFeature: Boolean(input.isDefaultForFeature),
    currentVersion: 1,
    createdBy: actorUid,
    updatedBy: actorUid,
    createdAt: now,
    updatedAt: now,
  };

  if (doc.isDefaultForFeature) {
    const sameFeat = await adminDb
      .collection('aiPromptTemplates')
      .where('featureKey', '==', doc.featureKey)
      .get();
    const b = adminDb.batch();
    sameFeat.docs.forEach((d) => b.update(d.ref, { isDefaultForFeature: false }));
    await b.commit();
  }

  await ref.set(doc);
  const vId = `${promptId}_v1`;
  const vDoc: AIPromptVersionDoc = {
    id: vId,
    versionId: vId,
    promptId,
    versionNumber: 1,
    name: doc.name,
    systemInstruction: doc.systemInstruction,
    userPromptTemplate: doc.userPromptTemplate,
    variables: doc.variables,
    outputFormat: doc.outputFormat,
    changeNote: 'Created custom prompt template',
    changedBy: actorUid,
    createdAt: now,
  };
  await adminDb.collection('aiPromptVersions').doc(vId).set(vDoc);
  return doc;
}

export async function updatePromptTemplate(
  promptId: string,
  updates: Partial<AIPromptTemplateDoc> & { changeNote?: string },
  actorUid: string
): Promise<AIPromptTemplateDoc> {
  await ensurePromptsSeeded(actorUid);
  const ref = adminDb.collection('aiPromptTemplates').doc(promptId);
  const snap = await ref.get();
  if (!snap.exists) {
    throw new HttpsError('not-found', `Prompt template '${promptId}' not found.`);
  }
  const current = snap.data() as AIPromptTemplateDoc;
  const nextVersion = (current.currentVersion || 1) + 1;
  const now = new Date().toISOString();

  const next: AIPromptTemplateDoc = {
    ...current,
    name: typeof updates.name === 'string' && updates.name.trim() ? updates.name.trim() : current.name,
    description: typeof updates.description === 'string' ? updates.description.trim() : current.description,
    category: typeof updates.category === 'string' ? updates.category.trim() : current.category,
    systemInstruction:
      typeof updates.systemInstruction === 'string'
        ? updates.systemInstruction
        : current.systemInstruction,
    userPromptTemplate:
      typeof updates.userPromptTemplate === 'string'
        ? updates.userPromptTemplate
        : current.userPromptTemplate,
    variables: Array.isArray(updates.variables) ? updates.variables : current.variables,
    outputFormat: updates.outputFormat || current.outputFormat,
    modelOverride: updates.modelOverride !== undefined ? updates.modelOverride : current.modelOverride,
    temperatureOverride:
      updates.temperatureOverride !== undefined ? updates.temperatureOverride : current.temperatureOverride,
    maxTokensOverride:
      updates.maxTokensOverride !== undefined ? updates.maxTokensOverride : current.maxTokensOverride,
    isActive: typeof updates.isActive === 'boolean' ? updates.isActive : current.isActive,
    isDefaultForFeature:
      typeof updates.isDefaultForFeature === 'boolean'
        ? updates.isDefaultForFeature
        : current.isDefaultForFeature,
    currentVersion: nextVersion,
    updatedBy: actorUid,
    updatedAt: now,
  };

  if (updates.isDefaultForFeature === true) {
    const sameFeat = await adminDb
      .collection('aiPromptTemplates')
      .where('featureKey', '==', next.featureKey)
      .get();
    const b = adminDb.batch();
    sameFeat.docs.forEach((d) => {
      if (d.id !== promptId) b.update(d.ref, { isDefaultForFeature: false });
    });
    await b.commit();
  }

  await ref.set(next);
  const vId = `${promptId}_v${nextVersion}`;
  const vDoc: AIPromptVersionDoc = {
    id: vId,
    versionId: vId,
    promptId,
    versionNumber: nextVersion,
    name: next.name,
    systemInstruction: next.systemInstruction,
    userPromptTemplate: next.userPromptTemplate,
    variables: next.variables,
    outputFormat: next.outputFormat,
    changeNote: updates.changeNote?.trim() || `Updated to version ${nextVersion}`,
    changedBy: actorUid,
    createdAt: now,
  };
  await adminDb.collection('aiPromptVersions').doc(vId).set(vDoc);
  return next;
}

export async function getPromptVersions(promptId: string): Promise<AIPromptVersionDoc[]> {
  await ensurePromptsSeeded('system');
  const snap = await adminDb
    .collection('aiPromptVersions')
    .where('promptId', '==', promptId)
    .get();
  return snap.docs
    .map((d) => d.data() as AIPromptVersionDoc)
    .sort((a, b) => b.versionNumber - a.versionNumber);
}

export async function rollbackPromptVersion(
  promptId: string,
  versionNumber: number,
  actorUid: string
): Promise<AIPromptTemplateDoc> {
  const versions = await getPromptVersions(promptId);
  const target = versions.find((v) => v.versionNumber === versionNumber);
  if (!target) {
    throw new HttpsError('not-found', `Prompt version ${versionNumber} not found for '${promptId}'.`);
  }
  return updatePromptTemplate(
    promptId,
    {
      name: target.name,
      systemInstruction: target.systemInstruction,
      userPromptTemplate: target.userPromptTemplate,
      variables: target.variables,
      outputFormat: target.outputFormat as AIPromptTemplateDoc['outputFormat'],
      changeNote: `Rolled back to version v${versionNumber}`,
    },
    actorUid
  );
}

export async function deletePromptTemplate(promptId: string): Promise<void> {
  const ref = adminDb.collection('aiPromptTemplates').doc(promptId);
  const snap = await ref.get();
  if (!snap.exists) {
    throw new HttpsError('not-found', `Prompt '${promptId}' not found.`);
  }
  const data = snap.data() as AIPromptTemplateDoc;
  if (data.isDefaultForFeature) {
    throw new HttpsError(
      'failed-precondition',
      'Cannot delete the default prompt template for a feature. Assign another default first.'
    );
  }
  await ref.delete();
}
