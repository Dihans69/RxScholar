import fs from 'node:fs';
import path from 'node:path';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import { IntegrationConfigService } from './integrationConfigService';
import { PubMedPhase2Service } from './pubmedPhase2Service';
import type {
  AIConfigurationDoc,
  AIFeatureKey,
  AIGeneratedContentDoc,
  AIGenerationJobDoc,
  AIGroundingCitation,
  AIModelConfig,
  AIPromptTemplateDoc,
  AIPromptVersionDoc,
  AIReviewStatus,
  AIUsageLogDoc,
  AIUsageSummaryMetrics,
  DiagramSpecification,
  OutputTemplateDoc,
  ResearchAnalysisDoc,
  ResearchGapReportDoc,
  ThinkingLevelOption,
} from '../types/firebasePhase1';

const STORE_FILE = path.join(process.cwd(), '.data', 'ai-phase3-db.json');

export interface SourcePaperInput {
  id?: string;
  paperId?: string;
  pmid?: string;
  doi?: string;
  title: string;
  abstract?: string;
  authors?: string[];
  journal?: string;
  publicationDate?: string;
  publicationYear?: number;
  sourceURL?: string;
  fullTextAvailability?: string;
  fullTextUrl?: string;
  verificationStatus?: string;
  keywords?: string[];
  meshTerms?: string[];
}

interface PersistedPhase3State {
  config: AIConfigurationDoc;
  prompts: Record<string, AIPromptTemplateDoc>;
  promptVersions: AIPromptVersionDoc[];
  outputTemplates: Record<string, OutputTemplateDoc>;
  analyses: Record<string, ResearchAnalysisDoc>;
  gapReports: Record<string, ResearchGapReportDoc>;
  generatedContent: Record<string, AIGeneratedContentDoc>;
  jobs: Record<string, AIGenerationJobDoc>;
  usageLogs: AIUsageLogDoc[];
}

const DEFAULT_AI_MODELS: AIModelConfig[] = [
  {
    modelId: 'gemini-4-hydrogen',
    displayName: 'Gemini 4 Hydrogen (Default)',
    provider: 'google-gemini',
    description:
      'Default frontier model for pharmaceutical summarization, pharmacy study notes, MCQs, Q&A, and structured JSON generation.',
    role: 'default',
    isEnabled: true,
    isDefault: true,
    isFallback: false,
    priorityOrder: 1,
    supportsTemperature: false,
    supportsTopP: false,
    supportsTopK: false,
    supportsThinkingLevel: true,
    allowedThinkingLevels: ['MINIMAL', 'LOW', 'MEDIUM', 'HIGH'],
    supportsStructuredJson: true,
    maxContextTokens: 1_048_576,
    maxOutputTokensCap: 65_536,
    recommendedFeatures: [
      'paper_summarization',
      'evidence_extraction',
      'paper_qa',
      'pharmacy_notes',
      'mcq_generation',
      'tutorial_generation',
      'article_generation',
      'topic_explanation',
      'diagram_specification',
    ],
    inputCostPerMillionUsd: 0.15,
    outputCostPerMillionUsd: 0.6,
  },
  {
    modelId: 'gemini-3.1-flash-lite',
    displayName: 'Gemini 3.1 Flash Lite (Fast)',
    provider: 'google-gemini',
    description: 'Low-latency model for rapid classification, Q&A, and resilient fallback.',
    role: 'fast',
    isEnabled: true,
    isDefault: false,
    isFallback: true,
    priorityOrder: 2,
    supportsTemperature: true,
    supportsTopP: true,
    supportsTopK: true,
    supportsThinkingLevel: false,
    supportsStructuredJson: true,
    maxContextTokens: 1_048_576,
    maxOutputTokensCap: 32_768,
    recommendedFeatures: ['paper_qa', 'topic_explanation', 'evidence_extraction'],
    inputCostPerMillionUsd: 0.075,
    outputCostPerMillionUsd: 0.3,
  },
  {
    modelId: 'gemini-4-neon',
    displayName: 'Gemini 4 Neon (Deep Synthesis)',
    provider: 'google-gemini',
    description:
      'High-capability reasoning model for multi-paper literature reviews, research gap detection, hypotheses, and cross-study comparison.',
    role: 'reasoning',
    isEnabled: true,
    isDefault: false,
    isFallback: false,
    priorityOrder: 3,
    supportsTemperature: false,
    supportsTopP: false,
    supportsTopK: false,
    supportsThinkingLevel: true,
    allowedThinkingLevels: ['LOW', 'MEDIUM', 'HIGH'],
    supportsStructuredJson: true,
    maxContextTokens: 1_048_576,
    maxOutputTokensCap: 65_536,
    recommendedFeatures: [
      'literature_review',
      'gap_analysis',
      'research_question_generation',
      'paper_comparison',
    ],
    inputCostPerMillionUsd: 1.25,
    outputCostPerMillionUsd: 5.0,
  },
  {
    modelId: 'gemini-4-carbon',
    displayName: 'Gemini 4 Carbon (Scientific Audit)',
    provider: 'google-gemini',
    description: 'Deep scientific precision model for pharmacology audits and evidence synthesis.',
    role: 'deep_analysis',
    isEnabled: true,
    isDefault: false,
    isFallback: false,
    priorityOrder: 4,
    supportsTemperature: false,
    supportsTopP: false,
    supportsTopK: false,
    supportsThinkingLevel: true,
    allowedThinkingLevels: ['LOW', 'MEDIUM', 'HIGH'],
    supportsStructuredJson: true,
    maxContextTokens: 1_048_576,
    maxOutputTokensCap: 65_536,
    recommendedFeatures: ['gap_analysis', 'literature_review', 'paper_comparison'],
    inputCostPerMillionUsd: 2.0,
    outputCostPerMillionUsd: 8.0,
  },
  {
    modelId: 'gemini-4-argon',
    displayName: 'Gemini 4 Argon (Balanced Reasoning)',
    provider: 'google-gemini',
    description: 'Balanced reasoning model for mechanism diagrams, tutorials, and advanced digests.',
    role: 'reasoning',
    isEnabled: true,
    isDefault: false,
    isFallback: false,
    priorityOrder: 5,
    supportsTemperature: false,
    supportsTopP: false,
    supportsTopK: false,
    supportsThinkingLevel: true,
    allowedThinkingLevels: ['MINIMAL', 'LOW', 'MEDIUM', 'HIGH'],
    supportsStructuredJson: true,
    maxContextTokens: 1_048_576,
    maxOutputTokensCap: 65_536,
    recommendedFeatures: ['diagram_specification', 'tutorial_generation', 'article_generation'],
    inputCostPerMillionUsd: 0.6,
    outputCostPerMillionUsd: 2.4,
  },
];

function createDefaultConfig(): AIConfigurationDoc {
  const now = new Date().toISOString();
  return {
    id: 'global',
    configId: 'global',
    aiEnabled: true,
    activeModel: 'gemini-4-hydrogen',
    fallbackModel: 'gemini-3.1-flash-lite',
    fallbackChain: ['gemini-3.1-flash-lite', 'gemini-4-argon', 'gemini-4-neon'],
    models: DEFAULT_AI_MODELS.map((m) => ({ ...m })),
    featureModels: {
      paper_summarization: 'gemini-4-hydrogen',
      evidence_extraction: 'gemini-4-hydrogen',
      literature_review: 'gemini-4-neon',
      gap_analysis: 'gemini-4-neon',
      research_question_generation: 'gemini-4-neon',
      paper_comparison: 'gemini-4-neon',
      paper_qa: 'gemini-4-hydrogen',
      pharmacy_notes: 'gemini-4-hydrogen',
      mcq_generation: 'gemini-4-hydrogen',
      tutorial_generation: 'gemini-4-hydrogen',
      article_generation: 'gemini-4-hydrogen',
      topic_explanation: 'gemini-4-hydrogen',
      diagram_specification: 'gemini-4-argon',
    },
    enabledFeatures: {
      paper_summarization: true,
      evidence_extraction: true,
      literature_review: true,
      gap_analysis: true,
      research_question_generation: true,
      paper_comparison: true,
      paper_qa: true,
      pharmacy_notes: true,
      mcq_generation: true,
      tutorial_generation: true,
      article_generation: true,
      topic_explanation: true,
      diagram_specification: true,
    },
    parameters: {
      temperature: 0.3,
      maxOutputTokens: 4096,
      topP: 0.9,
      topK: 40,
      thinkingLevel: 'LOW',
      requestTimeoutMs: 60_000,
      maxRetries: 2,
    },
    contentDefaults: {
      defaultOutputFormat: 'structured_json',
      defaultWritingStyle: 'academic',
      defaultLanguage: 'English',
      supportedLanguages: ['English', 'Spanish', 'Hindi', 'French', 'German', 'Arabic'],
      educationLevels: ['D.Pharm', 'B.Pharm', 'M.Pharm', 'Pharm.D', 'PhD', 'Competitive'],
      researchCategories: [
        'Pharmacology',
        'Pharmaceutics',
        'Medicinal Chemistry',
        'Pharmacognosy',
        'Clinical Pharmacy',
        'Pharmaceutical Analysis',
        'Regulatory Affairs',
        'Biopharmaceutics & PK',
        'Nanomedicine & Drug Delivery',
        'Pharmaceutical Biotechnology',
      ],
      difficultyLevels: ['Beginner', 'Intermediate', 'Advanced', 'Research / PG'],
      defaultCitationStyle: 'Vancouver',
      minPapersForLiteratureReview: 2,
      maxPapersPerBatch: 10,
      maxPapersForComparison: 5,
      requireSourceGrounding: true,
      allowAbstractOnlyAnalysis: true,
      enableDiagramSpecification: true,
    },
    policies: {
      requireManualReviewBeforePublish: true,
      autoPublishGeneratedNotes: false,
      autoPublishMcqs: false,
      autoPublishResearchSummaries: false,
      autoApproveVerifiedOnly: false,
      enableDailyAutoGeneration: false,
      enableWeeklyResearchDigest: false,
      enableWeeklyGapDetection: false,
      enableAutoExpansionOnImport: false,
      maxItemsPerScheduledRun: 5,
    },
    quotas: {
      dailyRequestLimit: 500,
      monthlyRequestLimit: 10_000,
      dailyTokenBudget: 2_000_000,
      monthlyTokenBudget: 40_000_000,
      perUserDailyLimit: 40,
      blockOnBudgetExceeded: true,
    },
    schedules: {
      dailyContentCron: '0 4 * * *',
      weeklyDigestCron: '0 5 * * 1',
      weeklyGapCron: '0 6 * * 3',
    },
    version: 1,
    updatedBy: 'system',
    createdAt: now,
    updatedAt: now,
  };
}

const COMMON_GROUNDING = `STRICT PHARMACEUTICAL GROUNDING RULES:
1. Ground every claim strictly in supplied PMIDs, DOIs, abstracts, and verified pharmacology.
2. NEVER fabricate PMIDs, DOIs, clinical trials, sample sizes, or statistics.
3. If full-text is unavailable, explicitly report missing parameters rather than inferring them.
4. Separate direct source facts from AI scientific interpretation.
5. Respect style ({{writingStyle}}) and language ({{language}}).`;

function createDefaultPrompts(): { prompts: Record<string, AIPromptTemplateDoc>; versions: AIPromptVersionDoc[] } {
  const now = new Date().toISOString();
  const defs: Array<[string, string, string, AIFeatureKey, string, string[], string, string]> = [
    [
      'prompt_paper_summarization',
      'Research Paper 15-Point Intelligence Analyzer',
      'Extracts all 15 scientific intelligence sections, drug profiles, and direct-vs-interpreted separation.',
      'paper_summarization',
      'Research Analysis',
      ['title', 'authors', 'journal', 'year', 'pmid', 'doi', 'abstract', 'sourceBasis', 'writingStyle', 'language', 'templateInstructions'],
      `You are the RxScholar Pharmaceutical Research Intelligence Analyst.\n${COMMON_GROUNDING}`,
      `Analyze this study in {{writingStyle}} style in {{language}}:\nTitle: {{title}}\nAuthors: {{authors}}\nJournal: {{journal}} ({{year}})\nPMID: {{pmid}} | DOI: {{doi}}\nEvidence Basis: {{sourceBasis}}\nAbstract:\n{{abstract}}\n\n{{templateInstructions}}\n\nReturn JSON with: plainSummary, technicalSummary, keyFindings (string[]), studyObjective, methodologySummary, experimentalDesign, sampleOrPopulation, drugsStudied (string[]), formulationsStudied (string[]), analyticalMethods (string[]), statisticalOutcomes (string[]), strengths (string[]), limitations (string[]), researchGaps (string[]), futureResearchDirections (string[]), clinicalOrIndustrySignificance, practicalImplications, directSourceFacts (string[]), aiInterpretation (string[]), evidenceStrength ('Strong'|'Moderate'|'Preliminary'|'Limited'), confidenceNotes, citations (array of {pmid, doi, citedClaim}).`,
    ],
    [
      'prompt_evidence_extraction',
      'Structured Pharmacology Evidence Extractor',
      'Extracts drug targets, formulations, analytical methods, and outcomes.',
      'evidence_extraction',
      'Research Analysis',
      ['title', 'pmid', 'doi', 'abstract', 'language', 'writingStyle'],
      `You are a pharmaceutical evidence extractor.\n${COMMON_GROUNDING}`,
      `Extract structured pharmacological evidence in {{language}}:\nTitle: {{title}}\nPMID: {{pmid}} | DOI: {{doi}}\nAbstract:\n{{abstract}}\n\nReturn JSON with: studyObjective, experimentalDesign, sampleOrPopulation, drugsStudied (string[]), formulationsStudied (string[]), analyticalMethods (string[]), statisticalOutcomes (string[]), directSourceFacts (string[]), limitations (string[]), citations (array of {pmid, doi, citedClaim}).`,
    ],
    [
      'prompt_literature_review',
      'Multi-Paper Literature Review Synthesizer',
      'Compiles multi-paper synthesis with comparative methodology and future outlook.',
      'literature_review',
      'Research Synthesis',
      ['topic', 'papersContext', 'citationStyle', 'writingStyle', 'language', 'templateInstructions'],
      `You are a senior pharmaceutical sciences review author.\n${COMMON_GROUNDING}`,
      `Synthesize a literature review on "{{topic}}" ({{citationStyle}}, {{writingStyle}}, {{language}}) using ONLY these sources:\n{{papersContext}}\n\n{{templateInstructions}}\n\nReturn JSON with: title, executiveSummary, researchLandscapeOverview, thematicSynthesis (array of {theme, analysis, citedPmids}), methodologyComparison (string[]), consensusFindings (string[]), conflictingEvidence (string[]), clinicalAndFormulationImplications, futureDirections (string[]), citations (array of {pmid, doi, citedClaim}), diagramSpec ({diagramType, title, caption, mermaidSyntax, nodes, edges}).`,
    ],
    [
      'prompt_gap_analysis',
      'Research Gap & Opportunity Detector',
      'Identifies under-explored areas, conflicting findings, and translational barriers.',
      'gap_analysis',
      'Research Synthesis',
      ['topic', 'papersContext', 'writingStyle', 'language'],
      `You are a pharmaceutical R&D gap analyst.\n${COMMON_GROUNDING}`,
      `Perform a gap analysis on "{{topic}}" in {{language}} across:\n{{papersContext}}\n\nReturn JSON with: topicOrCategory, underExploredAreas (string[]), conflictingFindings (array of {issue, perspectives, citedPmids}), methodologicalWeaknesses (string[]), sampleSizeAndPopulationLimitations (string[]), formulationAndDeliveryGaps (string[]), clinicalTranslationBarriers (string[]), highPriorityResearchOpportunities (array of {title, rationale, suggestedDesign, priority}), proposedHypotheses (string[]), suggestedResearchQuestions (string[]), citations (array of {pmid, doi, citedClaim}).`,
    ],
    [
      'prompt_research_question_generation',
      'Novel Research Question & Hypothesis Generator',
      'Produces testable hypotheses, assay plans, and study designs.',
      'research_question_generation',
      'Research Synthesis',
      ['topic', 'papersContext', 'educationLevel', 'language'],
      `You are a Pharmaceutical Principal Investigator guiding {{educationLevel}} researchers.\n${COMMON_GROUNDING}`,
      `Generate research questions and hypotheses for "{{topic}}" ({{educationLevel}}) in {{language}}:\n{{papersContext}}\n\nReturn JSON with: title, questions (array of {question, rationale, targetModelOrPopulation, proposedAssays, noveltyLevel, citedPmids}), studyDesigns (string[]), citations (array of {pmid, doi, citedClaim}).`,
    ],
    [
      'prompt_paper_comparison',
      'Multi-Paper Comparison Matrix',
      'Compares 2-5 papers across design, methods, drugs, and evidence strength.',
      'paper_comparison',
      'Research Synthesis',
      ['papersContext', 'focusCriteria', 'language'],
      `You are a comparative scientific reviewer.\n${COMMON_GROUNDING}`,
      `Compare these papers across ({{focusCriteria}}) in {{language}}:\n{{papersContext}}\n\nReturn JSON with: title, executiveComparison, comparisonMatrix (array of {pmid, shortTitle, studyDesign, sampleOrModel, drugOrFormulation, keyMethods, primaryOutcome, keyLimitation, evidenceStrength}), keyDivergences (string[]), synthesisTakeaway, citations (array of {pmid, doi, citedClaim}).`,
    ],
    [
      'prompt_paper_qa',
      'Source-Grounded Research Paper Q&A Assistant',
      'Answers questions strictly from the active study source.',
      'paper_qa',
      'Interactive Q&A',
      ['title', 'pmid', 'doi', 'journal', 'abstract', 'question', 'language'],
      `You are the RxScholar Academic Paper Q&A Assistant.\n${COMMON_GROUNDING}`,
      `Paper: {{title}} (PMID: {{pmid}}, DOI: {{doi}}, Journal: {{journal}})\nSource Text:\n{{abstract}}\n\nUser Question: {{question}}\n\nAnswer in {{language}}. Return JSON with: answer, directEvidenceFromPaper (string[]), limitationsOrMissingDetails, confidenceLevel ('High'|'Moderate'|'Limited_By_Abstract'), citations (array of {pmid, doi, citedClaim}).`,
    ],
    [
      'prompt_pharmacy_notes',
      'Comprehensive Pharmacy Study Notes Generator',
      'Creates curriculum-aligned study notes with MOA, PK/PD, and exam pearls.',
      'pharmacy_notes',
      'Educational Content',
      ['topic', 'category', 'educationLevel', 'difficulty', 'writingStyle', 'language', 'papersContext', 'templateInstructions'],
      `You are an authoritative Pharmacy Professor.\n${COMMON_GROUNDING}`,
      `Generate pharmacy study notes on "{{topic}}" ({{category}}, {{educationLevel}}, {{difficulty}}, {{writingStyle}}) in {{language}}.\nResearch Context:\n{{papersContext}}\n\n{{templateInstructions}}\n\nReturn JSON with: title, summary, keyConcepts (string[]), mechanismOfAction, pharmacokineticsAndDynamics, clinicalAndFormulationPearls (string[]), examHighYieldPoints (string[]), commonPitfalls (string[]), sections (array of {heading, content}), citations (array of {pmid, doi, citedClaim}), diagramSpec ({diagramType, title, caption, mermaidSyntax, nodes, edges}).`,
    ],
    [
      'prompt_mcq_generation',
      'Validated 4-Option Pharmacy MCQ Generator',
      'Generates rigorous 4-option single-best-answer MCQs with full rationale.',
      'mcq_generation',
      'Assessment',
      ['topic', 'category', 'educationLevel', 'difficulty', 'questionCount', 'language', 'papersContext'],
      `You are a Pharmacy Licensure & GPAT Exam Item Writer.\n${COMMON_GROUNDING}`,
      `Generate {{questionCount}} 4-option single-best-answer MCQs on "{{topic}}" ({{category}}, {{educationLevel}}, {{difficulty}}) in {{language}}.\nContext:\n{{papersContext}}\n\nEvery item MUST have 4 distinct options A/B/C/D, single correctOptionId, and explanation.\nReturn JSON with: title, mcqs (array of {question, options: [{id, text}], correctOptionId, explanation, difficulty, topic, bloomLevel, citations}), citations (array of {pmid, doi, citedClaim}).`,
    ],
    [
      'prompt_tutorial_generation',
      'Step-by-Step Laboratory & Clinical Tutorial Builder',
      'Builds SOP-style instructional tutorials with critical parameters and workflow diagrams.',
      'tutorial_generation',
      'Educational Content',
      ['topic', 'category', 'educationLevel', 'difficulty', 'language', 'papersContext'],
      `You are a Pharmaceutical Lab & Practice Instructor.\n${COMMON_GROUNDING}`,
      `Create a step-by-step tutorial on "{{topic}}" ({{category}}, {{educationLevel}}, {{difficulty}}) in {{language}}.\nContext:\n{{papersContext}}\n\nReturn JSON with: title, summary, learningObjectives (string[]), prerequisitesAndMaterials (string[]), stepByStepProcedure (array of {stepNumber, title, instruction, criticalParameter, troubleshooting}), safetyAndRegulatoryNotes (string[]), diagramSpec ({diagramType, title, caption, mermaidSyntax, nodes, edges}), citations (array of {pmid, doi, citedClaim}).`,
    ],
    [
      'prompt_article_generation',
      'Scientific Research Digest Article Writer',
      'Produces accessible academic digest articles from peer-reviewed sources.',
      'article_generation',
      'Educational Content',
      ['topic', 'category', 'writingStyle', 'language', 'papersContext'],
      `You are the RxScholar Science Editor.\n${COMMON_GROUNDING}`,
      `Write a research digest article on "{{topic}}" ({{category}}) in {{writingStyle}} style in {{language}}:\n{{papersContext}}\n\nReturn JSON with: title, subtitle, summary, sections (array of {heading, body}), keyTakeaways (string[]), clinicalRelevance, limitationsDisclaimer, citations (array of {pmid, doi, citedClaim}).`,
    ],
    [
      'prompt_topic_explanation',
      'Multi-Level Topic & Drug Monograph Explainer',
      'Explains topics or drug profiles tailored to learner level.',
      'topic_explanation',
      'Educational Content',
      ['topic', 'category', 'educationLevel', 'writingStyle', 'language', 'papersContext'],
      `You are an adaptive Pharmacy Educator.\n${COMMON_GROUNDING}`,
      `Explain "{{topic}}" ({{category}}) for {{educationLevel}} in {{writingStyle}} style in {{language}}:\n{{papersContext}}\n\nReturn JSON with: title, plainLanguageAnalogy, coreScientificMechanism, pharmacologicalProfile (object), clinicalExamples (string[]), summaryPoints (string[]), diagramSpec ({diagramType, title, caption, mermaidSyntax, nodes, edges}), citations (array of {pmid, doi, citedClaim}).`,
    ],
    [
      'prompt_diagram_specification',
      'Pathway & Workflow Diagram Specification Architect',
      'Produces node/edge JSON & Mermaid diagram specs.',
      'diagram_specification',
      'Visual Intelligence',
      ['topic', 'diagramType', 'contextText', 'language'],
      `You are a Scientific Diagram Architect.\n${COMMON_GROUNDING}`,
      `Create a structured {{diagramType}} diagram specification for "{{topic}}" in {{language}}:\n{{contextText}}\n\nReturn JSON with: diagramSpec ({id, diagramType, title, caption, mermaidSyntax, nodes: [{id, label, group, detail}], edges: [{from, to, label}]}).`,
    ],
  ];

  const prompts: Record<string, AIPromptTemplateDoc> = {};
  const versions: AIPromptVersionDoc[] = [];

  for (const [id, name, description, featureKey, category, variables, systemInstruction, userPromptTemplate] of defs) {
    prompts[id] = {
      id,
      promptId: id,
      name,
      description,
      featureKey,
      category,
      systemInstruction,
      userPromptTemplate,
      variables,
      outputFormat: 'structured_json',
      modelOverride: null,
      temperatureOverride: null,
      maxTokensOverride: null,
      isActive: true,
      isDefaultForFeature: true,
      currentVersion: 1,
      createdBy: 'system',
      updatedBy: 'system',
      createdAt: now,
      updatedAt: now,
    };
    versions.push({
      id: `${id}_v1`,
      versionId: `${id}_v1`,
      promptId: id,
      versionNumber: 1,
      name,
      systemInstruction,
      userPromptTemplate,
      variables,
      outputFormat: 'structured_json',
      changeNote: 'Initial Phase 3 seed prompt template',
      changedBy: 'system',
      createdAt: now,
    });
  }

  return { prompts, versions };
}

function createDefaultOutputTemplates(): Record<string, OutputTemplateDoc> {
  const now = new Date().toISOString();
  const list: OutputTemplateDoc[] = [
    {
      id: 'tpl_paper_summarization',
      templateId: 'tpl_paper_summarization',
      name: 'Standard 15-Section Research Intelligence Brief',
      featureKey: 'paper_summarization',
      description: 'Separates direct source facts, drug/formulation extraction, limitations, and AI interpretation.',
      format: 'structured_json',
      sections: [
        { key: 'plainSummary', label: 'Plain Summary', required: true, description: 'Accessible summary' },
        { key: 'technicalSummary', label: 'Technical Summary', required: true, description: 'Scientific abstract digest' },
        { key: 'methodologySummary', label: 'Methodology & Design', required: true, description: 'Experimental setup' },
        { key: 'limitations', label: 'Limitations & Gaps', required: true, description: 'Source limitations' },
        { key: 'clinicalOrIndustrySignificance', label: 'Translational Relevance', required: true, description: 'Practical impact' },
      ],
      formattingInstructions: 'Label abstract-only vs full-text honestly and cite input PMID/DOI only.',
      isDefault: true,
      isActive: true,
      updatedBy: 'system',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'tpl_pharmacy_notes',
      templateId: 'tpl_pharmacy_notes',
      name: 'Curriculum Pharmacy Syllabus Study Note',
      featureKey: 'pharmacy_notes',
      description: 'Exam-oriented pharmacy notes with MOA, PK/PD, clinical pearls, and diagram spec.',
      format: 'structured_json',
      sections: [
        { key: 'keyConcepts', label: 'Key Concepts', required: true, description: 'Core foundations' },
        { key: 'mechanismOfAction', label: 'Mechanism of Action', required: true, description: 'Molecular targets' },
        { key: 'pharmacokineticsAndDynamics', label: 'PK / PD', required: true, description: 'ADME & dosing' },
        { key: 'examHighYieldPoints', label: 'Exam High-Yield', required: true, description: 'Board takeaways' },
      ],
      formattingInstructions: 'Provide crisp headings, bulleted takeaways, and verified citations.',
      isDefault: true,
      isActive: true,
      updatedBy: 'system',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'tpl_literature_review',
      templateId: 'tpl_literature_review',
      name: 'Comparative Multi-Paper Literature Review',
      featureKey: 'literature_review',
      description: 'Thematic cross-study synthesis with consensus, conflicts, and future roadmap.',
      format: 'structured_json',
      sections: [
        { key: 'executiveSummary', label: 'Executive Summary', required: true, description: 'Synthesis overview' },
        { key: 'thematicSynthesis', label: 'Thematic Synthesis', required: true, description: 'Grouped findings' },
        { key: 'conflictingEvidence', label: 'Conflicting Findings', required: true, description: 'Cross-study variance' },
      ],
      formattingInstructions: 'Anchor every claim to supplied PMIDs.',
      isDefault: true,
      isActive: true,
      updatedBy: 'system',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'tpl_mcq_generation',
      templateId: 'tpl_mcq_generation',
      name: 'Validated 4-Option Pharmacy MCQ Set',
      featureKey: 'mcq_generation',
      description: '4-option single-best-answer board MCQs with full distractor rationales.',
      format: 'structured_json',
      sections: [
        { key: 'question', label: 'Question Stem', required: true, description: 'Clinical/scientific stem' },
        { key: 'options', label: 'Options A-D', required: true, description: '4 distinct choices' },
        { key: 'correctOptionId', label: 'Correct Key', required: true, description: 'A/B/C/D' },
        { key: 'explanation', label: 'Rationale', required: true, description: 'Detailed explanation' },
      ],
      formattingInstructions: 'Enforce 4 options and unambiguous single correct answer.',
      isDefault: true,
      isActive: true,
      updatedBy: 'system',
      createdAt: now,
      updatedAt: now,
    },
  ];
  const out: Record<string, OutputTemplateDoc> = {};
  list.forEach((t) => {
    out[t.templateId] = t;
  });
  return out;
}

class AIPhase3ServiceImpl {
  private state: PersistedPhase3State;

  constructor() {
    this.state = this.load();
  }

  private load(): PersistedPhase3State {
    const defaultPrompts = createDefaultPrompts();
    const initial: PersistedPhase3State = {
      config: createDefaultConfig(),
      prompts: defaultPrompts.prompts,
      promptVersions: defaultPrompts.versions,
      outputTemplates: createDefaultOutputTemplates(),
      analyses: {},
      gapReports: {},
      generatedContent: {},
      jobs: {},
      usageLogs: [],
    };
    try {
      if (!fs.existsSync(STORE_FILE)) return initial;
      const raw = JSON.parse(fs.readFileSync(STORE_FILE, 'utf8')) as Partial<PersistedPhase3State>;
      return {
        config: raw.config
          ? {
              ...initial.config,
              ...raw.config,
              models: raw.config.models?.length ? raw.config.models : initial.config.models,
              featureModels: { ...initial.config.featureModels, ...(raw.config.featureModels || {}) },
              enabledFeatures: { ...initial.config.enabledFeatures, ...(raw.config.enabledFeatures || {}) },
              parameters: { ...initial.config.parameters, ...(raw.config.parameters || {}) },
              contentDefaults: { ...initial.config.contentDefaults, ...(raw.config.contentDefaults || {}) },
              policies: { ...initial.config.policies, ...(raw.config.policies || {}) },
              quotas: { ...initial.config.quotas, ...(raw.config.quotas || {}) },
              schedules: { ...initial.config.schedules, ...(raw.config.schedules || {}) },
            }
          : initial.config,
        prompts: raw.prompts && Object.keys(raw.prompts).length ? raw.prompts : initial.prompts,
        promptVersions: raw.promptVersions?.length ? raw.promptVersions : initial.promptVersions,
        outputTemplates:
          raw.outputTemplates && Object.keys(raw.outputTemplates).length
            ? raw.outputTemplates
            : initial.outputTemplates,
        analyses: raw.analyses || {},
        gapReports: raw.gapReports || {},
        generatedContent: raw.generatedContent || {},
        jobs: raw.jobs || {},
        usageLogs: raw.usageLogs || [],
      };
    } catch {
      return initial;
    }
  }

  private persist(): void {
    try {
      const dir = path.dirname(STORE_FILE);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(STORE_FILE, JSON.stringify(this.state, null, 2), 'utf8');
    } catch {
      // Non-fatal in ephemeral preview
    }
  }

  // ---------------- Config & Models ----------------

  public getConfiguration(): AIConfigurationDoc {
    return this.state.config;
  }

  public updateConfiguration(updates: Partial<AIConfigurationDoc>, actorUid: string): AIConfigurationDoc {
    const cur = this.state.config;
    const next: AIConfigurationDoc = {
      ...cur,
      aiEnabled: typeof updates.aiEnabled === 'boolean' ? updates.aiEnabled : cur.aiEnabled,
      activeModel: updates.activeModel?.trim() || cur.activeModel,
      fallbackModel: updates.fallbackModel?.trim() || cur.fallbackModel,
      fallbackChain: Array.isArray(updates.fallbackChain) ? updates.fallbackChain : cur.fallbackChain,
      models: Array.isArray(updates.models) && updates.models.length ? updates.models : cur.models,
      featureModels: updates.featureModels ? { ...cur.featureModels, ...updates.featureModels } : cur.featureModels,
      enabledFeatures: updates.enabledFeatures
        ? { ...cur.enabledFeatures, ...updates.enabledFeatures }
        : cur.enabledFeatures,
      parameters: updates.parameters ? { ...cur.parameters, ...updates.parameters } : cur.parameters,
      contentDefaults: updates.contentDefaults
        ? { ...cur.contentDefaults, ...updates.contentDefaults }
        : cur.contentDefaults,
      policies: updates.policies ? { ...cur.policies, ...updates.policies } : cur.policies,
      quotas: updates.quotas ? { ...cur.quotas, ...updates.quotas } : cur.quotas,
      schedules: updates.schedules ? { ...cur.schedules, ...updates.schedules } : cur.schedules,
      version: (cur.version || 1) + 1,
      updatedBy: actorUid,
      updatedAt: new Date().toISOString(),
    };
    this.state.config = next;
    this.persist();
    return next;
  }

  public listModels() {
    return {
      activeModel: this.state.config.activeModel,
      fallbackModel: this.state.config.fallbackModel,
      fallbackChain: this.state.config.fallbackChain,
      models: this.state.config.models,
      featureModels: this.state.config.featureModels,
    };
  }

  public upsertModel(modelInput: Partial<AIModelConfig> & { modelId: string }, actorUid: string): AIConfigurationDoc {
    const modelId = modelInput.modelId.trim();
    if (!modelId) throw new Error('modelId is required.');
    const cur = this.state.config;
    const isG4 = modelId.startsWith('gemini-4-');
    const idx = cur.models.findIndex((m) => m.modelId === modelId);
    const merged: AIModelConfig =
      idx >= 0
        ? { ...cur.models[idx], ...modelInput, modelId }
        : {
            modelId,
            displayName: modelInput.displayName || modelId,
            provider: modelInput.provider || 'google-gemini',
            description: modelInput.description || 'Custom Gemini model.',
            role: modelInput.role || 'custom',
            isEnabled: modelInput.isEnabled !== false,
            isDefault: Boolean(modelInput.isDefault),
            isFallback: Boolean(modelInput.isFallback),
            priorityOrder: modelInput.priorityOrder ?? cur.models.length + 1,
            supportsTemperature: modelInput.supportsTemperature ?? !isG4,
            supportsTopP: modelInput.supportsTopP ?? !isG4,
            supportsTopK: modelInput.supportsTopK ?? !isG4,
            supportsThinkingLevel: modelInput.supportsThinkingLevel ?? isG4,
            allowedThinkingLevels: modelInput.allowedThinkingLevels ?? (isG4 ? ['MINIMAL', 'LOW', 'MEDIUM', 'HIGH'] : undefined),
            supportsStructuredJson: modelInput.supportsStructuredJson ?? true,
            maxContextTokens: modelInput.maxContextTokens ?? 1_048_576,
            maxOutputTokensCap: modelInput.maxOutputTokensCap ?? 65_536,
            recommendedFeatures: modelInput.recommendedFeatures || [],
            inputCostPerMillionUsd: modelInput.inputCostPerMillionUsd ?? 0.25,
            outputCostPerMillionUsd: modelInput.outputCostPerMillionUsd ?? 1.0,
          };

    let models = idx >= 0 ? cur.models.map((m, i) => (i === idx ? merged : m)) : [...cur.models, merged];
    let activeModel = cur.activeModel;
    let fallbackModel = cur.fallbackModel;
    if (merged.isDefault) {
      activeModel = merged.modelId;
      models = models.map((m) => ({ ...m, isDefault: m.modelId === merged.modelId }));
    }
    if (merged.isFallback) {
      fallbackModel = merged.modelId;
      models = models.map((m) => ({ ...m, isFallback: m.modelId === merged.modelId }));
    }
    return this.updateConfiguration({ activeModel, fallbackModel, models }, actorUid);
  }

  public setDefaultAndFallbackModel(
    activeModel: string,
    fallbackModel: string,
    fallbackChain: string[] | undefined,
    featureModels: Partial<Record<AIFeatureKey, string>> | undefined,
    actorUid: string
  ): AIConfigurationDoc {
    const models = this.state.config.models.map((m) => ({
      ...m,
      isDefault: m.modelId === activeModel,
      isFallback: m.modelId === fallbackModel,
      isEnabled: m.modelId === activeModel || m.modelId === fallbackModel ? true : m.isEnabled,
    }));
    return this.updateConfiguration(
      {
        activeModel,
        fallbackModel,
        fallbackChain: fallbackChain ?? this.state.config.fallbackChain,
        featureModels: featureModels ?? this.state.config.featureModels,
        models,
      },
      actorUid
    );
  }

  // ---------------- Prompts ----------------

  public listPrompts(featureKey?: string): AIPromptTemplateDoc[] {
    const list = Object.values(this.state.prompts);
    return (featureKey ? list.filter((p) => p.featureKey === featureKey) : list).sort(
      (a, b) => a.featureKey.localeCompare(b.featureKey) || a.name.localeCompare(b.name)
    );
  }

  public createPrompt(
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
      isActive?: boolean;
      isDefaultForFeature?: boolean;
    },
    actorUid: string
  ): AIPromptTemplateDoc {
    if (!input.name?.trim() || !input.userPromptTemplate?.trim()) {
      throw new Error('Prompt name and template are required.');
    }
    const promptId = input.promptId?.trim() || `prompt_${input.featureKey}_${Date.now().toString(36)}`;
    if (this.state.prompts[promptId]) throw new Error(`Prompt '${promptId}' already exists.`);
    const now = new Date().toISOString();
    if (input.isDefaultForFeature) {
      for (const p of Object.values(this.state.prompts)) {
        if (p.featureKey === input.featureKey) p.isDefaultForFeature = false;
      }
    }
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
      temperatureOverride: null,
      maxTokensOverride: null,
      isActive: input.isActive !== false,
      isDefaultForFeature: Boolean(input.isDefaultForFeature),
      currentVersion: 1,
      createdBy: actorUid,
      updatedBy: actorUid,
      createdAt: now,
      updatedAt: now,
    };
    this.state.prompts[promptId] = doc;
    this.state.promptVersions.unshift({
      id: `${promptId}_v1`,
      versionId: `${promptId}_v1`,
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
    });
    this.persist();
    return doc;
  }

  public updatePrompt(
    promptId: string,
    updates: Partial<AIPromptTemplateDoc> & { changeNote?: string },
    actorUid: string
  ): AIPromptTemplateDoc {
    const cur = this.state.prompts[promptId];
    if (!cur) throw new Error(`Prompt '${promptId}' not found.`);
    const nextVer = (cur.currentVersion || 1) + 1;
    const now = new Date().toISOString();

    if (updates.isDefaultForFeature === true) {
      for (const p of Object.values(this.state.prompts)) {
        if (p.featureKey === cur.featureKey && p.promptId !== promptId) p.isDefaultForFeature = false;
      }
    }

    const next: AIPromptTemplateDoc = {
      ...cur,
      name: typeof updates.name === 'string' && updates.name.trim() ? updates.name.trim() : cur.name,
      description: typeof updates.description === 'string' ? updates.description.trim() : cur.description,
      category: typeof updates.category === 'string' ? updates.category.trim() : cur.category,
      systemInstruction: typeof updates.systemInstruction === 'string' ? updates.systemInstruction : cur.systemInstruction,
      userPromptTemplate: typeof updates.userPromptTemplate === 'string' ? updates.userPromptTemplate : cur.userPromptTemplate,
      variables: Array.isArray(updates.variables) ? updates.variables : cur.variables,
      outputFormat: updates.outputFormat || cur.outputFormat,
      modelOverride: updates.modelOverride !== undefined ? updates.modelOverride : cur.modelOverride,
      isActive: typeof updates.isActive === 'boolean' ? updates.isActive : cur.isActive,
      isDefaultForFeature:
        typeof updates.isDefaultForFeature === 'boolean' ? updates.isDefaultForFeature : cur.isDefaultForFeature,
      currentVersion: nextVer,
      updatedBy: actorUid,
      updatedAt: now,
    };

    this.state.prompts[promptId] = next;
    this.state.promptVersions.unshift({
      id: `${promptId}_v${nextVer}`,
      versionId: `${promptId}_v${nextVer}`,
      promptId,
      versionNumber: nextVer,
      name: next.name,
      systemInstruction: next.systemInstruction,
      userPromptTemplate: next.userPromptTemplate,
      variables: next.variables,
      outputFormat: next.outputFormat,
      changeNote: updates.changeNote || `Updated to v${nextVer}`,
      changedBy: actorUid,
      createdAt: now,
    });
    this.persist();
    return next;
  }

  public getPromptVersions(promptId: string): AIPromptVersionDoc[] {
    return this.state.promptVersions
      .filter((v) => v.promptId === promptId)
      .sort((a, b) => b.versionNumber - a.versionNumber);
  }

  public rollbackPromptVersion(promptId: string, versionNumber: number, actorUid: string): AIPromptTemplateDoc {
    const target = this.getPromptVersions(promptId).find((v) => v.versionNumber === versionNumber);
    if (!target) throw new Error(`Prompt version v${versionNumber} not found.`);
    return this.updatePrompt(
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

  public deletePrompt(promptId: string): void {
    const cur = this.state.prompts[promptId];
    if (!cur) throw new Error(`Prompt '${promptId}' not found.`);
    if (cur.isDefaultForFeature) {
      throw new Error('Cannot delete the active default prompt for a feature.');
    }
    delete this.state.prompts[promptId];
    this.persist();
  }

  // ---------------- Output Templates ----------------

  public listOutputTemplates(featureKey?: string): OutputTemplateDoc[] {
    const all = Object.values(this.state.outputTemplates);
    return (featureKey ? all.filter((t) => t.featureKey === featureKey) : all).sort((a, b) =>
      a.name.localeCompare(b.name)
    );
  }

  public upsertOutputTemplate(
    input: Partial<OutputTemplateDoc> & { name: string; featureKey: AIFeatureKey | string },
    actorUid: string
  ): OutputTemplateDoc {
    const templateId = input.templateId?.trim() || `tpl_${input.featureKey}_${Date.now().toString(36)}`;
    const prev = this.state.outputTemplates[templateId];
    const now = new Date().toISOString();
    if (input.isDefault) {
      for (const t of Object.values(this.state.outputTemplates)) {
        if (t.featureKey === input.featureKey && t.templateId !== templateId) t.isDefault = false;
      }
    }
    const doc: OutputTemplateDoc = {
      id: templateId,
      templateId,
      name: input.name.trim(),
      featureKey: input.featureKey,
      description: (input.description ?? prev?.description ?? '').trim(),
      format: input.format || prev?.format || 'structured_json',
      sections: Array.isArray(input.sections) ? input.sections : prev?.sections || [],
      formattingInstructions: input.formattingInstructions ?? prev?.formattingInstructions ?? '',
      exampleOutput: input.exampleOutput ?? prev?.exampleOutput,
      isDefault: typeof input.isDefault === 'boolean' ? input.isDefault : Boolean(prev?.isDefault),
      isActive: typeof input.isActive === 'boolean' ? input.isActive : prev?.isActive ?? true,
      updatedBy: actorUid,
      createdAt: prev?.createdAt || now,
      updatedAt: now,
    };
    this.state.outputTemplates[templateId] = doc;
    this.persist();
    return doc;
  }

  public deleteOutputTemplate(templateId: string): void {
    if (!this.state.outputTemplates[templateId]) throw new Error('Output template not found.');
    delete this.state.outputTemplates[templateId];
    this.persist();
  }

  // ---------------- Core Execution, Quotas & Citations ----------------

  private renderTemplate(tpl: string, vars: Record<string, string | number | undefined | null>): string {
    return tpl.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_m, k: string) => {
      const v = vars[k];
      return v === undefined || v === null ? '' : String(v);
    });
  }

  private checkQuota(actorUid: string): { allowed: boolean; reason?: string } {
    const cfg = this.state.config;
    if (!cfg.quotas.blockOnBudgetExceeded) return { allowed: true };

    const now = new Date();
    const dayStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())).toISOString();
    const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();

    let dailyReq = 0;
    let monthlyReq = 0;
    let dailyTok = 0;
    let monthlyTok = 0;
    let userDailyReq = 0;

    for (const log of this.state.usageLogs) {
      if (!log.success) continue;
      if (log.timestamp >= monthStart) {
        monthlyReq += 1;
        monthlyTok += log.totalTokens || 0;
      }
      if (log.timestamp >= dayStart) {
        dailyReq += 1;
        dailyTok += log.totalTokens || 0;
        if (log.actorUid === actorUid) userDailyReq += 1;
      }
    }

    if (dailyReq >= cfg.quotas.dailyRequestLimit) {
      return { allowed: false, reason: `Daily AI request limit reached (${dailyReq}/${cfg.quotas.dailyRequestLimit}).` };
    }
    if (monthlyReq >= cfg.quotas.monthlyRequestLimit) {
      return { allowed: false, reason: `Monthly AI request limit reached (${monthlyReq}/${cfg.quotas.monthlyRequestLimit}).` };
    }
    if (dailyTok >= cfg.quotas.dailyTokenBudget) {
      return { allowed: false, reason: `Daily AI token budget exhausted (${dailyTok.toLocaleString()} tokens).` };
    }
    if (monthlyTok >= cfg.quotas.monthlyTokenBudget) {
      return { allowed: false, reason: `Monthly AI token budget exhausted.` };
    }
    if (actorUid !== 'system_scheduler' && userDailyReq >= cfg.quotas.perUserDailyLimit) {
      return { allowed: false, reason: `Per-user daily limit reached (${userDailyReq}/${cfg.quotas.perUserDailyLimit}).` };
    }
    return { allowed: true };
  }

  private async runPipeline<T = Record<string, unknown>>(input: {
    featureKey: AIFeatureKey;
    actorUid: string;
    actorEmail?: string;
    variables: Record<string, string | number | undefined | null>;
    sourcePapers?: SourcePaperInput[];
    promptId?: string | null;
    outputTemplateId?: string | null;
    modelOverride?: string | null;
    writingStyle?: string;
    language?: string;
    expectJson?: boolean;
  }) {
    const cfg = this.state.config;
    if (!cfg.aiEnabled) throw new Error('AI Engine is globally disabled by administrator.');
    if (cfg.enabledFeatures?.[input.featureKey] === false) {
      throw new Error(`AI feature '${input.featureKey}' is disabled by administrator.`);
    }

    const quota = this.checkQuota(input.actorUid);
    if (!quota.allowed) {
      this.logUsage({
        featureKey: input.featureKey,
        actorUid: input.actorUid,
        actorEmail: input.actorEmail,
        requestedModel: cfg.activeModel,
        executedModel: cfg.activeModel,
        fallbackUsed: false,
        inputTokens: 0,
        outputTokens: 0,
        totalTokens: 0,
        estimatedCostUsd: 0,
        latencyMs: 0,
        success: false,
        errorCode: 'QUOTA_EXCEEDED',
        errorMessage: quota.reason || 'Quota exceeded',
      });
      throw new Error(quota.reason || 'AI usage quota exceeded.');
    }

    const allPrompts = Object.values(this.state.prompts);
    const promptTpl =
      (input.promptId && allPrompts.find((p) => p.promptId === input.promptId && p.isActive)) ||
      allPrompts.find((p) => p.featureKey === input.featureKey && p.isActive && p.isDefaultForFeature) ||
      allPrompts.find((p) => p.featureKey === input.featureKey && p.isActive);
    if (!promptTpl) throw new Error(`No active prompt template for '${input.featureKey}'.`);

    const allOut = Object.values(this.state.outputTemplates);
    const outTpl =
      (input.outputTemplateId && allOut.find((t) => t.templateId === input.outputTemplateId && t.isActive)) ||
      allOut.find((t) => t.featureKey === input.featureKey && t.isActive && t.isDefault) ||
      null;

    const templateInstructions = outTpl
      ? `Output Template (${outTpl.name}): Sections [${outTpl.sections.map((s) => s.label).join(', ')}]. ${outTpl.formattingInstructions}`
      : '';

    const vars = {
      writingStyle: input.writingStyle || cfg.contentDefaults.defaultWritingStyle || 'academic',
      language: input.language || cfg.contentDefaults.defaultLanguage || 'English',
      citationStyle: cfg.contentDefaults.defaultCitationStyle || 'Vancouver',
      templateInstructions,
      ...input.variables,
    };

    const systemInstruction = this.renderTemplate(promptTpl.systemInstruction, vars);
    const promptText = this.renderTemplate(promptTpl.userPromptTemplate, vars);
    const expectJson = input.expectJson !== false && promptTpl.outputFormat !== 'plain_text';

    // Model resolution & fallback chain
    const modelMap = new Map(cfg.models.map((m) => [m.modelId, m]));
    const candidateOrder: string[] = [];
    const addCand = (id?: string | null) => {
      if (!id) return;
      const m = modelMap.get(id);
      if (m && m.isEnabled && !candidateOrder.includes(id)) candidateOrder.push(id);
    };
    addCand(input.modelOverride);
    addCand(promptTpl.modelOverride);
    addCand(cfg.featureModels?.[input.featureKey]);
    addCand(cfg.activeModel);
    addCand(cfg.fallbackModel);
    for (const fb of cfg.fallbackChain || []) addCand(fb);
    for (const m of cfg.models) addCand(m.modelId);

    if (candidateOrder.length === 0) throw new Error('No enabled Gemini models available.');
    const requestedModel = candidateOrder[0];

    const gemini = await IntegrationConfigService.getGeminiClient();
    if (!gemini) {
      throw new Error(
        'Gemini API key is not configured or integration is disabled. Configure it in Admin → Settings → API & Integrations.'
      );
    }

    const startedAt = Date.now();
    let lastError: Error | null = null;

    for (const modelId of candidateOrder) {
      const mCfg = modelMap.get(modelId);
      const isG4 = modelId.startsWith('gemini-4-') || mCfg?.supportsTemperature === false;
      const sdkConfig: Record<string, unknown> = {
        systemInstruction,
        maxOutputTokens: Math.min(mCfg?.maxOutputTokensCap || 32_768, cfg.parameters.maxOutputTokens || 4096),
      };
      if (!isG4 && mCfg?.supportsTemperature) {
        sdkConfig.temperature = cfg.parameters.temperature ?? 0.3;
        if (mCfg.supportsTopP) sdkConfig.topP = cfg.parameters.topP ?? 0.9;
        if (mCfg.supportsTopK) sdkConfig.topK = cfg.parameters.topK ?? 40;
      }
      if (mCfg?.supportsThinkingLevel) {
        const lvl = (cfg.parameters.thinkingLevel || 'LOW') as ThinkingLevelOption;
        sdkConfig.thinkingConfig = { thinkingLevel: ThinkingLevel[lvl] || ThinkingLevel.LOW };
      }
      if (expectJson) sdkConfig.responseMimeType = 'application/json';

      const retries = Math.max(0, Math.min(2, cfg.parameters.maxRetries ?? 1));
      for (let attempt = 1; attempt <= retries + 1; attempt++) {
        try {
          const response = await gemini.models.generateContent({
            model: modelId,
            contents: promptText,
            config: sdkConfig,
          });
          const text = response.text || '';
          if (!text.trim()) throw new Error(`Model '${modelId}' returned empty completion.`);

          const inputTokens = Number(response.usageMetadata?.promptTokenCount || 0);
          const outputTokens = Number(response.usageMetadata?.candidatesTokenCount || 0);
          const totalTokens = Number(response.usageMetadata?.totalTokenCount || inputTokens + outputTokens);
          const cost = Number(
            (
              (inputTokens / 1_000_000) * (mCfg?.inputCostPerMillionUsd ?? 0.15) +
              (outputTokens / 1_000_000) * (mCfg?.outputCostPerMillionUsd ?? 0.6)
            ).toFixed(6)
          );

          const parsed = expectJson ? this.extractJson<T>(text) : ({ text } as unknown as T);
          const rawCits = parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>).citations : undefined;
          const grounding = this.verifyCitations(rawCits, input.sourcePapers || []);

          this.logUsage({
            featureKey: input.featureKey,
            actorUid: input.actorUid,
            actorEmail: input.actorEmail,
            requestedModel,
            executedModel: modelId,
            fallbackUsed: modelId !== requestedModel,
            promptId: promptTpl.promptId,
            promptVersion: promptTpl.currentVersion,
            inputTokens,
            outputTokens,
            totalTokens,
            estimatedCostUsd: cost,
            latencyMs: Date.now() - startedAt,
            success: true,
          });

          return {
            parsed,
            rawText: text,
            requestedModel,
            executedModel: modelId,
            fallbackUsed: modelId !== requestedModel,
            promptId: promptTpl.promptId,
            promptVersion: promptTpl.currentVersion,
            outputTemplateId: outTpl?.templateId || null,
            inputTokens,
            outputTokens,
            totalTokens,
            estimatedCostUsd: cost,
            latencyMs: Date.now() - startedAt,
            verifiedCitations: grounding.verifiedCitations,
            sourceBasis: grounding.sourceBasis,
            citationWarnings: grounding.warnings,
          };
        } catch (err) {
          lastError = err instanceof Error ? err : new Error(String(err));
          if (attempt <= retries) {
            await new Promise((r) => setTimeout(r, 300 * attempt));
          }
        }
      }
    }

    const errMsg = lastError?.message || 'Gemini generation failed.';
    this.logUsage({
      featureKey: input.featureKey,
      actorUid: input.actorUid,
      actorEmail: input.actorEmail,
      requestedModel,
      executedModel: requestedModel,
      fallbackUsed: false,
      promptId: promptTpl.promptId,
      promptVersion: promptTpl.currentVersion,
      inputTokens: 0,
      outputTokens: 0,
      totalTokens: 0,
      estimatedCostUsd: 0,
      latencyMs: Date.now() - startedAt,
      success: false,
      errorCode: 'GENERATION_FAILED',
      errorMessage: errMsg.slice(0, 400),
    });
    throw new Error(errMsg);
  }

  private extractJson<T>(raw: string): T {
    const trimmed = raw.trim();
    const fence = trimmed.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
    const candidate = fence ? fence[1].trim() : trimmed;
    try {
      return JSON.parse(candidate) as T;
    } catch {
      const start = Math.min(
        candidate.indexOf('{') === -1 ? Infinity : candidate.indexOf('{'),
        candidate.indexOf('[') === -1 ? Infinity : candidate.indexOf('[')
      );
      const end = Math.max(candidate.lastIndexOf('}'), candidate.lastIndexOf(']'));
      if (Number.isFinite(start) && end > start) {
        return JSON.parse(candidate.slice(start, end + 1)) as T;
      }
      throw new Error('AI response could not be parsed as JSON.');
    }
  }

  private verifyCitations(rawCitations: unknown, papers: SourcePaperInput[]): {
    verifiedCitations: AIGroundingCitation[];
    sourceBasis: 'abstract_only_backed' | 'paper_backed' | 'educational_synthesis';
    warnings: string[];
  } {
    if (papers.length === 0) {
      return {
        verifiedCitations: [],
        sourceBasis: 'educational_synthesis',
        warnings: ['Educational synthesis without external primary paper attachments.'],
      };
    }
    const byPmid = new Map<string, SourcePaperInput>();
    const byDoi = new Map<string, SourcePaperInput>();
    for (const p of papers) {
      if (p.pmid) byPmid.set(String(p.pmid).trim(), p);
      if (p.doi) byDoi.set(String(p.doi).trim().toLowerCase(), p);
    }

    const map = new Map<string, AIGroundingCitation>();
    const warnings: string[] = [];

    if (Array.isArray(rawCitations)) {
      for (const c of rawCitations) {
        if (!c || typeof c !== 'object') continue;
        const r = c as Record<string, unknown>;
        const pmid = typeof r.pmid === 'string' ? r.pmid.trim() : '';
        const doi = typeof r.doi === 'string' ? r.doi.trim().toLowerCase() : '';
        const m = (pmid && byPmid.get(pmid)) || (doi && byDoi.get(doi));
        if (!m) {
          warnings.push(`Excluded ungrounded citation (pmid=${pmid || 'none'}).`);
          continue;
        }
        const key = m.paperId || m.id || m.pmid || m.title;
        map.set(key, {
          paperId: m.paperId || m.id,
          pmid: m.pmid,
          doi: m.doi,
          title: m.title,
          journal: m.journal,
          publicationYear: m.publicationYear,
          sourceUrl: m.sourceURL || (m.pmid ? `https://pubmed.ncbi.nlm.nih.gov/${m.pmid}/` : undefined),
          verificationStatus: m.verificationStatus || 'Unverified',
          evidenceType: m.fullTextAvailability === 'available' ? 'full_text' : 'abstract_only',
          citedClaim: typeof r.citedClaim === 'string' ? r.citedClaim : undefined,
        });
      }
    }

    if (map.size === 0) {
      for (const m of papers) {
        const key = m.paperId || m.id || m.pmid || m.title;
        map.set(key, {
          paperId: m.paperId || m.id,
          pmid: m.pmid,
          doi: m.doi,
          title: m.title,
          journal: m.journal,
          publicationYear: m.publicationYear,
          sourceUrl: m.sourceURL || (m.pmid ? `https://pubmed.ncbi.nlm.nih.gov/${m.pmid}/` : undefined),
          verificationStatus: m.verificationStatus || 'Unverified',
          evidenceType: m.fullTextAvailability === 'available' ? 'full_text' : 'abstract_only',
        });
      }
    }

    const allFull = papers.every((p) => p.fullTextAvailability === 'available' && Boolean(p.fullTextUrl));
    return {
      verifiedCitations: Array.from(map.values()),
      sourceBasis: allFull ? 'paper_backed' : 'abstract_only_backed',
      warnings,
    };
  }

  private normalizeDiagrams(raw: unknown): DiagramSpecification[] {
    if (!Array.isArray(raw)) return [];
    return raw
      .filter((d): d is Record<string, unknown> => Boolean(d && typeof d === 'object'))
      .slice(0, 4)
      .map((d, idx) => {
        const nodes = Array.isArray(d.nodes)
          ? (d.nodes as Array<Record<string, unknown>>).map((n, i) => ({
              id: String(n.id || `n${i + 1}`),
              label: String(n.label || `Step ${i + 1}`),
              group: typeof n.group === 'string' ? n.group : undefined,
              detail: typeof n.detail === 'string' ? n.detail : undefined,
            }))
          : [];
        const edges = Array.isArray(d.edges)
          ? (d.edges as Array<Record<string, unknown>>)
              .map((e) => ({
                from: String(e.from || ''),
                to: String(e.to || ''),
                label: typeof e.label === 'string' ? e.label : undefined,
              }))
              .filter((e) => e.from && e.to)
          : [];
        return {
          id: String(d.id || `diag_${idx + 1}`),
          diagramType: (['pathway', 'workflow', 'flowchart', 'mechanism', 'comparison_matrix'].includes(
            String(d.diagramType)
          )
            ? String(d.diagramType)
            : 'workflow') as DiagramSpecification['diagramType'],
          title: String(d.title || 'Pharmaceutical Workflow & Mechanism'),
          caption: String(d.caption || 'Structured scientific diagram specification'),
          mermaidSyntax:
            typeof d.mermaidSyntax === 'string' && d.mermaidSyntax.trim()
              ? d.mermaidSyntax
              : `flowchart TD\n${edges.map((e) => `  ${e.from}-->${e.label ? `|${e.label}|` : ''}${e.to}`).join('\n')}`,
          nodes,
          edges,
        };
      });
  }

  private resolvePapers(paperIds?: string[], inlinePapers?: SourcePaperInput[]): SourcePaperInput[] {
    const out: SourcePaperInput[] = [];
    const repoPapers = PubMedPhase2Service.listPapers({ limitCount: 500 }).items;
    const byId = new Map(repoPapers.map((p) => [p.id || p.paperId || '', p]));
    const byPmid = new Map(repoPapers.filter((p) => p.pmid).map((p) => [p.pmid, p]));

    for (const id of paperIds || []) {
      const hit = byId.get(id) || byPmid.get(id.replace(/^pubmed_/, ''));
      if (hit) {
        out.push({
          id: hit.id,
          paperId: hit.paperId || hit.id,
          pmid: hit.pmid,
          doi: hit.doi,
          title: hit.title,
          abstract: hit.abstract,
          authors: hit.authors,
          journal: hit.journal,
          publicationDate: hit.publicationDate,
          publicationYear: hit.publicationYear,
          sourceURL: hit.sourceURL,
          fullTextAvailability: hit.fullTextAvailability,
          fullTextUrl: hit.fullTextUrl,
          verificationStatus: hit.verificationStatus,
        });
      }
    }
    if (Array.isArray(inlinePapers)) {
      for (const ip of inlinePapers) {
        if (ip?.title && !out.some((x) => (x.pmid && x.pmid === ip.pmid) || x.title === ip.title)) {
          out.push(ip);
        }
      }
    }
    return out;
  }

  // ---------------- Feature Actions ----------------

  public async testPrompt(input: {
    featureKey?: AIFeatureKey;
    systemInstruction: string;
    userPromptTemplate: string;
    variables?: Record<string, string>;
    modelOverride?: string;
    expectJson?: boolean;
    actorUid: string;
  }) {
    const cfg = this.state.config;
    const gemini = await IntegrationConfigService.getGeminiClient();
    if (!gemini) throw new Error('Gemini API key is not configured.');
    const modelId = input.modelOverride || cfg.activeModel;
    const mCfg = cfg.models.find((m) => m.modelId === modelId);
    const isG4 = modelId.startsWith('gemini-4-') || mCfg?.supportsTemperature === false;
    const started = Date.now();
    const sys = this.renderTemplate(input.systemInstruction || '', input.variables || {});
    const usr = this.renderTemplate(input.userPromptTemplate || '', input.variables || {});
    const sdkConfig: Record<string, unknown> = {
      systemInstruction: sys,
      maxOutputTokens: cfg.parameters.maxOutputTokens || 2048,
    };
    if (!isG4 && mCfg?.supportsTemperature) sdkConfig.temperature = cfg.parameters.temperature;
    if (input.expectJson) sdkConfig.responseMimeType = 'application/json';
    const res = await gemini.models.generateContent({ model: modelId, contents: usr, config: sdkConfig });
    const inTok = Number(res.usageMetadata?.promptTokenCount || 0);
    const outTok = Number(res.usageMetadata?.candidatesTokenCount || 0);
    return {
      output: res.text || '',
      executedModel: modelId,
      requestedModel: modelId,
      fallbackUsed: false,
      tokenUsage: {
        inputTokens: inTok,
        outputTokens: outTok,
        totalTokens: inTok + outTok,
        estimatedCostUsd: 0,
      },
      latencyMs: Date.now() - started,
    };
  }

  public async analyzeResearchPaper(input: {
    paperId: string;
    inlinePaper?: SourcePaperInput;
    actorUid: string;
    actorEmail?: string;
    language?: string;
    writingStyle?: string;
    promptId?: string;
    outputTemplateId?: string;
    modelOverride?: string;
  }): Promise<ResearchAnalysisDoc> {
    const papers = this.resolvePapers(input.paperId ? [input.paperId] : [], input.inlinePaper ? [input.inlinePaper] : []);
    if (papers.length === 0) throw new Error('Research paper not found.');
    const paper = papers[0];
    const cfg = this.state.config;
    if (!cfg.contentDefaults.allowAbstractOnlyAnalysis && paper.fullTextAvailability !== 'available') {
      throw new Error('Admin policy prohibits abstract-only AI analysis.');
    }

    const sourceBasis: ResearchAnalysisDoc['sourceBasis'] =
      paper.fullTextAvailability === 'available' && paper.fullTextUrl
        ? 'full_text_verified'
        : paper.abstract
        ? 'abstract_only'
        : 'metadata_only';
    const depthNote =
      sourceBasis === 'full_text_verified'
        ? 'Analysis grounded in available PubMed metadata, abstract, and PMC full-text reference.'
        : 'Abstract-only analysis: Full-text article is restricted/unavailable; missing metrics are reported honestly.';

    const res = await this.runPipeline<Record<string, unknown>>({
      featureKey: 'paper_summarization',
      actorUid: input.actorUid,
      actorEmail: input.actorEmail,
      sourcePapers: [paper],
      language: input.language,
      writingStyle: input.writingStyle,
      promptId: input.promptId,
      outputTemplateId: input.outputTemplateId,
      modelOverride: input.modelOverride,
      variables: {
        title: paper.title,
        authors: (paper.authors || []).slice(0, 12).join(', ') || 'Not listed',
        journal: paper.journal || 'Peer-Reviewed Journal',
        year: paper.publicationYear || paper.publicationDate || 'Unknown',
        pmid: paper.pmid || 'Not reported',
        doi: paper.doi || 'Not reported',
        sourceBasis,
        abstract: paper.abstract || 'No abstract text available.',
      },
    });

    const p = res.parsed || {};
    const resolvedPid = paper.paperId || paper.id || input.paperId || `paper_${Date.now()}`;
    const analysisId = `ana_${resolvedPid.replace(/[^a-zA-Z0-9_-]/g, '_')}`;
    const now = new Date().toISOString();

    const doc: ResearchAnalysisDoc = {
      id: analysisId,
      analysisId,
      paperId: resolvedPid,
      pmid: paper.pmid || '',
      doi: paper.doi || '',
      title: paper.title,
      sourceBasis,
      analysisDepthNote: depthNote,
      plainSummary: String(p.plainSummary || 'Not reported in available source.'),
      technicalSummary: String(p.technicalSummary || 'Not reported in available source.'),
      keyFindings: Array.isArray(p.keyFindings) ? p.keyFindings.map(String) : [],
      studyObjective: String(p.studyObjective || 'Not reported in available source.'),
      methodologySummary: String(p.methodologySummary || 'Not reported in available source.'),
      experimentalDesign: String(p.experimentalDesign || 'Not reported in available source.'),
      sampleOrPopulation: String(p.sampleOrPopulation || 'Not reported in available source.'),
      drugsStudied: Array.isArray(p.drugsStudied) ? p.drugsStudied.map(String) : [],
      formulationsStudied: Array.isArray(p.formulationsStudied) ? p.formulationsStudied.map(String) : [],
      analyticalMethods: Array.isArray(p.analyticalMethods) ? p.analyticalMethods.map(String) : [],
      statisticalOutcomes: Array.isArray(p.statisticalOutcomes) ? p.statisticalOutcomes.map(String) : [],
      strengths: Array.isArray(p.strengths) ? p.strengths.map(String) : [],
      limitations: Array.isArray(p.limitations) ? p.limitations.map(String) : [],
      researchGaps: Array.isArray(p.researchGaps) ? p.researchGaps.map(String) : [],
      futureResearchDirections: Array.isArray(p.futureResearchDirections)
        ? p.futureResearchDirections.map(String)
        : [],
      clinicalOrIndustrySignificance: String(p.clinicalOrIndustrySignificance || 'Not reported in available source.'),
      practicalImplications: String(p.practicalImplications || 'Not reported in available source.'),
      directSourceFacts: Array.isArray(p.directSourceFacts) ? p.directSourceFacts.map(String) : [],
      aiInterpretation: Array.isArray(p.aiInterpretation) ? p.aiInterpretation.map(String) : [],
      evidenceStrength: (['Strong', 'Moderate', 'Preliminary', 'Limited'].includes(String(p.evidenceStrength))
        ? String(p.evidenceStrength)
        : 'Moderate') as ResearchAnalysisDoc['evidenceStrength'],
      confidenceNotes: String(p.confidenceNotes || depthNote),
      citations: res.verifiedCitations,
      publicationStatus:
        !cfg.policies.requireManualReviewBeforePublish && cfg.policies.autoPublishResearchSummaries
          ? 'published'
          : 'draft',
      modelUsed: res.executedModel,
      requestedModel: res.requestedModel,
      fallbackUsed: res.fallbackUsed,
      promptId: res.promptId,
      promptVersion: res.promptVersion,
      language: input.language || cfg.contentDefaults.defaultLanguage,
      writingStyle: input.writingStyle || cfg.contentDefaults.defaultWritingStyle,
      createdBy: input.actorUid,
      createdAt: now,
      updatedAt: now,
    };
    this.state.analyses[analysisId] = doc;
    this.persist();
    return doc;
  }

  public async askPaperQuestion(input: {
    paperId: string;
    inlinePaper?: SourcePaperInput;
    question: string;
    actorUid: string;
    language?: string;
  }) {
    const papers = this.resolvePapers(input.paperId ? [input.paperId] : [], input.inlinePaper ? [input.inlinePaper] : []);
    if (papers.length === 0) throw new Error('Research paper context is required.');
    const paper = papers[0];
    const res = await this.runPipeline<Record<string, unknown>>({
      featureKey: 'paper_qa',
      actorUid: input.actorUid,
      sourcePapers: [paper],
      language: input.language,
      variables: {
        title: paper.title,
        pmid: paper.pmid || 'N/A',
        doi: paper.doi || 'N/A',
        journal: paper.journal || 'Peer-Reviewed Journal',
        abstract: paper.abstract || 'No abstract text available.',
        question: input.question,
      },
    });
    return {
      answer: String(res.parsed?.answer || ''),
      directEvidenceFromPaper: Array.isArray(res.parsed?.directEvidenceFromPaper)
        ? res.parsed.directEvidenceFromPaper
        : [],
      limitationsOrMissingDetails: String(res.parsed?.limitationsOrMissingDetails || ''),
      confidenceLevel: String(res.parsed?.confidenceLevel || 'Moderate'),
      citations: res.verifiedCitations,
      modelUsed: res.executedModel,
      fallbackUsed: res.fallbackUsed,
    };
  }

  public async generateLiteratureReview(input: {
    topic: string;
    paperIds: string[];
    inlinePapers?: SourcePaperInput[];
    writingStyle?: string;
    language?: string;
    category?: string;
    educationLevel?: string;
    actorUid: string;
  }): Promise<AIGeneratedContentDoc> {
    const papers = this.resolvePapers(input.paperIds, input.inlinePapers);
    const minReq = Math.max(1, this.state.config.contentDefaults.minPapersForLiteratureReview || 2);
    if (papers.length < minReq) {
      throw new Error(`Literature review requires at least ${minReq} papers (found ${papers.length}).`);
    }
    const bounded = papers.slice(0, this.state.config.contentDefaults.maxPapersPerBatch || 10);
    const res = await this.runPipeline<Record<string, unknown>>({
      featureKey: 'literature_review',
      actorUid: input.actorUid,
      sourcePapers: bounded,
      writingStyle: input.writingStyle,
      language: input.language,
      variables: {
        topic: input.topic,
        papersContext: bounded
          .map((p, i) => `[${i + 1}] ${p.title}\nPMID: ${p.pmid || 'N/A'} | DOI: ${p.doi || 'N/A'}\n${p.abstract || ''}`)
          .join('\n\n'),
      },
    });
    const p = res.parsed || {};
    const title = String(p.title || `Literature Review: ${input.topic}`);
    return this.saveDraft({
      contentType: 'literature_review',
      featureKey: 'literature_review',
      title,
      category: input.category || 'Pharmacology',
      educationLevel: input.educationLevel || 'M.Pharm',
      difficulty: 'Advanced',
      writingStyle: input.writingStyle || this.state.config.contentDefaults.defaultWritingStyle,
      language: input.language || this.state.config.contentDefaults.defaultLanguage,
      summary: String(p.executiveSummary || ''),
      structuredBody: p,
      markdownBody: `# ${title}\n\n${String(p.executiveSummary || '')}\n\n## Research Landscape\n${String(p.researchLandscapeOverview || '')}`,
      diagramSpecs: this.normalizeDiagrams(p.diagramSpec ? [p.diagramSpec] : p.diagramSpecs),
      sourcePaperIds: bounded.map((x) => x.paperId || x.id || x.pmid || '').filter(Boolean),
      citations: res.verifiedCitations,
      sourceBasis: res.sourceBasis,
      verificationNotes: res.citationWarnings.join(' '),
      res,
      actorUid: input.actorUid,
    });
  }

  public async analyzeResearchGaps(input: {
    topicOrCategory: string;
    paperIds: string[];
    inlinePapers?: SourcePaperInput[];
    language?: string;
    writingStyle?: string;
    isPublic?: boolean;
    actorUid: string;
  }): Promise<ResearchGapReportDoc> {
    const papers = this.resolvePapers(input.paperIds, input.inlinePapers);
    if (papers.length === 0) throw new Error('At least 1 source paper is required for gap analysis.');
    const bounded = papers.slice(0, 10);
    const res = await this.runPipeline<Record<string, unknown>>({
      featureKey: 'gap_analysis',
      actorUid: input.actorUid,
      sourcePapers: bounded,
      language: input.language,
      writingStyle: input.writingStyle,
      variables: {
        topic: input.topicOrCategory,
        papersContext: bounded.map((p, i) => `[${i + 1}] ${p.title} (PMID: ${p.pmid || 'N/A'})\n${p.abstract || ''}`).join('\n\n'),
      },
    });
    const p = res.parsed || {};
    const reportId = `gap_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const report: ResearchGapReportDoc = {
      id: reportId,
      reportId,
      topicOrCategory: String(p.topicOrCategory || input.topicOrCategory),
      paperIds: bounded.map((x) => x.paperId || x.id || x.pmid || '').filter(Boolean),
      underExploredAreas: Array.isArray(p.underExploredAreas) ? p.underExploredAreas.map(String) : [],
      conflictingFindings: Array.isArray(p.conflictingFindings)
        ? (p.conflictingFindings as ResearchGapReportDoc['conflictingFindings'])
        : [],
      methodologicalWeaknesses: Array.isArray(p.methodologicalWeaknesses)
        ? p.methodologicalWeaknesses.map(String)
        : [],
      sampleSizeAndPopulationLimitations: Array.isArray(p.sampleSizeAndPopulationLimitations)
        ? p.sampleSizeAndPopulationLimitations.map(String)
        : [],
      formulationAndDeliveryGaps: Array.isArray(p.formulationAndDeliveryGaps)
        ? p.formulationAndDeliveryGaps.map(String)
        : [],
      clinicalTranslationBarriers: Array.isArray(p.clinicalTranslationBarriers)
        ? p.clinicalTranslationBarriers.map(String)
        : [],
      highPriorityResearchOpportunities: Array.isArray(p.highPriorityResearchOpportunities)
        ? (p.highPriorityResearchOpportunities as ResearchGapReportDoc['highPriorityResearchOpportunities'])
        : [],
      proposedHypotheses: Array.isArray(p.proposedHypotheses) ? p.proposedHypotheses.map(String) : [],
      suggestedResearchQuestions: Array.isArray(p.suggestedResearchQuestions)
        ? p.suggestedResearchQuestions.map(String)
        : [],
      citations: res.verifiedCitations,
      isPublic: Boolean(input.isPublic),
      modelUsed: res.executedModel,
      createdBy: input.actorUid,
      createdAt: new Date().toISOString(),
    };
    this.state.gapReports[reportId] = report;
    this.persist();
    return report;
  }

  public async generateResearchQuestions(input: {
    topic: string;
    paperIds?: string[];
    inlinePapers?: SourcePaperInput[];
    educationLevel?: string;
    language?: string;
    actorUid: string;
  }) {
    const papers = this.resolvePapers(input.paperIds, input.inlinePapers);
    const res = await this.runPipeline<Record<string, unknown>>({
      featureKey: 'research_question_generation',
      actorUid: input.actorUid,
      sourcePapers: papers,
      language: input.language,
      variables: {
        topic: input.topic,
        educationLevel: input.educationLevel || 'M.Pharm / PhD',
        papersContext:
          papers.length > 0
            ? papers.map((p, i) => `[${i + 1}] ${p.title} (PMID: ${p.pmid || 'N/A'}) — ${p.abstract || ''}`).join('\n\n')
            : 'Focus on current pharmaceutical domain literature.',
      },
    });
    return {
      ...(res.parsed || {}),
      citations: res.verifiedCitations,
      sourceBasis: res.sourceBasis,
      modelUsed: res.executedModel,
    };
  }

  public async compareResearchPapers(input: {
    paperIds: string[];
    inlinePapers?: SourcePaperInput[];
    focusCriteria?: string;
    language?: string;
    actorUid: string;
  }) {
    const papers = this.resolvePapers(input.paperIds, input.inlinePapers);
    if (papers.length < 2) throw new Error('At least 2 papers are required for comparison.');
    const bounded = papers.slice(0, this.state.config.contentDefaults.maxPapersForComparison || 5);
    const res = await this.runPipeline<Record<string, unknown>>({
      featureKey: 'paper_comparison',
      actorUid: input.actorUid,
      sourcePapers: bounded,
      language: input.language,
      variables: {
        focusCriteria: input.focusCriteria || 'Design, Drug/Formulation, Analytical Method, Outcomes, Limitations',
        papersContext: bounded
          .map((p, i) => `Paper ${i + 1}: ${p.title} (PMID: ${p.pmid || 'N/A'})\n${p.abstract || ''}`)
          .join('\n\n'),
      },
    });
    return {
      ...(res.parsed || {}),
      citations: res.verifiedCitations,
      sourceBasis: res.sourceBasis,
      modelUsed: res.executedModel,
      comparedCount: bounded.length,
    };
  }

  public async generateStudyContent(input: {
    mode: 'pharmacy_note' | 'mcq_set' | 'tutorial' | 'research_article' | 'topic_explanation' | 'drug_explanation';
    topic: string;
    category?: string;
    educationLevel?: string;
    difficulty?: string;
    writingStyle?: string;
    language?: string;
    questionCount?: number;
    paperIds?: string[];
    inlinePapers?: SourcePaperInput[];
    promptId?: string;
    outputTemplateId?: string;
    actorUid: string;
  }): Promise<AIGeneratedContentDoc> {
    const cfg = this.state.config;
    const papers = this.resolvePapers(input.paperIds, input.inlinePapers);
    const featureMap: Record<typeof input.mode, AIFeatureKey> = {
      pharmacy_note: 'pharmacy_notes',
      mcq_set: 'mcq_generation',
      tutorial: 'tutorial_generation',
      research_article: 'article_generation',
      topic_explanation: 'topic_explanation',
      drug_explanation: 'topic_explanation',
    };
    const featureKey = featureMap[input.mode];
    const papersContext =
      papers.length > 0
        ? papers.map((p, i) => `[${i + 1}] ${p.title} (PMID: ${p.pmid || 'N/A'})\n${p.abstract || ''}`).join('\n\n')
        : 'Use authoritative pharmaceutical sciences & pharmacopoeial reference standards.';

    const res = await this.runPipeline<Record<string, unknown>>({
      featureKey,
      actorUid: input.actorUid,
      sourcePapers: papers,
      writingStyle: input.writingStyle,
      language: input.language,
      promptId: input.promptId,
      outputTemplateId: input.outputTemplateId,
      variables: {
        topic: input.topic,
        category: input.category || cfg.contentDefaults.researchCategories[0] || 'Pharmacology',
        educationLevel: input.educationLevel || cfg.contentDefaults.educationLevels[1] || 'B.Pharm',
        difficulty: input.difficulty || cfg.contentDefaults.difficultyLevels[1] || 'Intermediate',
        questionCount: input.questionCount || 5,
        papersContext,
      },
    });

    const p = res.parsed || {};
    const title = String(p.title || `${input.topic} (${input.educationLevel || 'B.Pharm'})`);
    let markdownBody = `# ${title}\n\n${String(p.summary || p.plainLanguageAnalogy || '')}`;
    if (input.mode === 'mcq_set' && Array.isArray(p.mcqs)) {
      markdownBody = (p.mcqs as Array<Record<string, unknown>>)
        .map((q, idx) => {
          const opts = Array.isArray(q.options)
            ? (q.options as Array<Record<string, unknown>>)
                .map((o) => `- **${o.id}.** ${o.text}`)
                .join('\n')
            : '';
          return `### Q${idx + 1}. ${q.question}\n${opts}\n\n**Answer:** ${q.correctOptionId}\n**Explanation:** ${q.explanation}`;
        })
        .join('\n\n---\n\n');
    }

    return this.saveDraft({
      contentType: input.mode,
      featureKey,
      title,
      category: input.category || 'Pharmacology',
      educationLevel: input.educationLevel || 'B.Pharm',
      difficulty: input.difficulty || 'Intermediate',
      writingStyle: input.writingStyle || cfg.contentDefaults.defaultWritingStyle,
      language: input.language || cfg.contentDefaults.defaultLanguage,
      summary: String(p.summary || p.plainLanguageAnalogy || ''),
      structuredBody: p,
      markdownBody,
      diagramSpecs: this.normalizeDiagrams(p.diagramSpec ? [p.diagramSpec] : p.diagramSpecs),
      sourcePaperIds: papers.map((x) => x.paperId || x.id || x.pmid || '').filter(Boolean),
      citations: res.verifiedCitations,
      sourceBasis: res.sourceBasis,
      verificationNotes: res.citationWarnings.join(' '),
      res,
      actorUid: input.actorUid,
    });
  }

  public async generateDiagramSpec(input: {
    topic: string;
    diagramType?: DiagramSpecification['diagramType'];
    contextText?: string;
    language?: string;
    actorUid: string;
  }) {
    const res = await this.runPipeline<Record<string, unknown>>({
      featureKey: 'diagram_specification',
      actorUid: input.actorUid,
      language: input.language,
      variables: {
        topic: input.topic,
        diagramType: input.diagramType || 'mechanism',
        contextText: input.contextText || `Mechanism / workflow for ${input.topic}`,
      },
    });
    const normalized = this.normalizeDiagrams(res.parsed?.diagramSpec ? [res.parsed.diagramSpec] : [res.parsed]);
    return {
      diagramSpec: normalized[0] || {
        id: `diag_${Date.now()}`,
        diagramType: input.diagramType || 'mechanism',
        title: input.topic,
        caption: 'Generated pathway specification',
        mermaidSyntax: `flowchart TD\n  A[${input.topic}] --> B[Pharmacological Effect]`,
        nodes: [
          { id: 'A', label: input.topic },
          { id: 'B', label: 'Pharmacological Effect' },
        ],
        edges: [{ from: 'A', to: 'B', label: 'produces' }],
      },
      modelUsed: res.executedModel,
    };
  }

  private saveDraft(input: {
    contentType: AIGeneratedContentDoc['contentType'];
    featureKey: AIFeatureKey;
    title: string;
    category: string;
    educationLevel: string;
    difficulty: string;
    writingStyle: string;
    language: string;
    summary: string;
    structuredBody: Record<string, unknown>;
    markdownBody: string;
    diagramSpecs: DiagramSpecification[];
    sourcePaperIds: string[];
    citations: AIGroundingCitation[];
    sourceBasis: AIGeneratedContentDoc['sourceBasis'];
    verificationNotes: string;
    res: {
      requestedModel: string;
      executedModel: string;
      fallbackUsed: boolean;
      promptId: string;
      promptVersion: number;
      outputTemplateId: string | null;
      inputTokens: number;
      outputTokens: number;
      totalTokens: number;
      estimatedCostUsd: number;
    };
    actorUid: string;
  }): AIGeneratedContentDoc {
    const cfg = this.state.config;
    let initialStatus: AIReviewStatus = 'draft';
    if (!cfg.policies.requireManualReviewBeforePublish) {
      if (input.contentType === 'pharmacy_note' && cfg.policies.autoPublishGeneratedNotes) initialStatus = 'published';
      if (input.contentType === 'mcq_set' && cfg.policies.autoPublishMcqs) initialStatus = 'published';
    }
    const contentId = `aic_${input.contentType}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const now = new Date().toISOString();
    const doc: AIGeneratedContentDoc = {
      id: contentId,
      contentId,
      contentType: input.contentType,
      featureKey: input.featureKey,
      title: input.title,
      slug: input.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 110),
      category: input.category,
      educationLevel: input.educationLevel,
      difficulty: input.difficulty,
      writingStyle: input.writingStyle,
      language: input.language,
      summary: input.summary,
      structuredBody: input.structuredBody,
      markdownBody: input.markdownBody,
      diagramSpecs: input.diagramSpecs,
      sourcePaperIds: input.sourcePaperIds,
      citations: input.citations,
      sourceBasis: input.sourceBasis,
      verificationNotes: input.verificationNotes,
      publicationStatus: initialStatus,
      publishedAt: initialStatus === 'published' ? now : null,
      version: 1,
      previousVersions: [],
      modelUsed: input.res.executedModel,
      requestedModel: input.res.requestedModel,
      fallbackUsed: input.res.fallbackUsed,
      promptId: input.res.promptId,
      promptVersion: input.res.promptVersion,
      outputTemplateId: input.res.outputTemplateId,
      tokenUsage: {
        inputTokens: input.res.inputTokens,
        outputTokens: input.res.outputTokens,
        totalTokens: input.res.totalTokens,
        estimatedCostUsd: input.res.estimatedCostUsd,
      },
      createdBy: input.actorUid,
      updatedBy: input.actorUid,
      createdAt: now,
      updatedAt: now,
    };
    this.state.generatedContent[contentId] = doc;
    this.persist();
    return doc;
  }

  public listGeneratedContent(filters?: { contentType?: string; publicationStatus?: string; category?: string }) {
    let list = Object.values(this.state.generatedContent);
    if (filters?.contentType && filters.contentType !== 'all') {
      list = list.filter((i) => i.contentType === filters.contentType);
    }
    if (filters?.publicationStatus && filters.publicationStatus !== 'all') {
      list = list.filter((i) => i.publicationStatus === filters.publicationStatus);
    }
    if (filters?.category && filters.category !== 'all') {
      list = list.filter((i) => i.category.toLowerCase() === filters.category!.toLowerCase());
    }
    return list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  public reviewGeneratedContent(input: {
    contentId: string;
    action: 'submit_review' | 'approve' | 'reject' | 'request_revision' | 'publish' | 'edit';
    reviewComments?: string;
    title?: string;
    markdownBody?: string;
    structuredBody?: Record<string, unknown>;
    actorUid: string;
    canApprove: boolean;
    canPublish: boolean;
  }): AIGeneratedContentDoc {
    const cur = this.state.generatedContent[input.contentId];
    if (!cur) throw new Error('Generated content not found.');
    if ((input.action === 'approve' || input.action === 'reject' || input.action === 'request_revision') && !input.canApprove) {
      throw new Error('Permission approveAIContent is required.');
    }
    if (input.action === 'publish' && !input.canPublish) {
      throw new Error('Permission publishAIContent is required.');
    }

    let nextStatus = cur.publicationStatus;
    if (input.action === 'submit_review') nextStatus = 'pending_review';
    else if (input.action === 'approve') nextStatus = 'approved';
    else if (input.action === 'reject') nextStatus = 'rejected';
    else if (input.action === 'request_revision') nextStatus = 'revision_requested';
    else if (input.action === 'publish') {
      if (
        this.state.config.policies.requireManualReviewBeforePublish &&
        cur.publicationStatus !== 'approved' &&
        cur.publicationStatus !== 'published'
      ) {
        throw new Error('Manual approval is required before publishing under current Admin policy.');
      }
      nextStatus = 'published';
    }

    const now = new Date().toISOString();
    const prev = [...(cur.previousVersions || [])];
    let ver = cur.version || 1;
    if (input.title !== undefined || input.markdownBody !== undefined || input.structuredBody !== undefined) {
      prev.unshift({
        version: ver,
        title: cur.title,
        structuredBody: cur.structuredBody,
        markdownBody: cur.markdownBody,
        savedAt: now,
        savedBy: input.actorUid,
        note: input.reviewComments || 'Edited',
      });
      ver += 1;
    }

    const next: AIGeneratedContentDoc = {
      ...cur,
      title: input.title?.trim() || cur.title,
      markdownBody: input.markdownBody ?? cur.markdownBody,
      structuredBody: input.structuredBody ?? cur.structuredBody,
      publicationStatus: nextStatus,
      reviewComments: input.reviewComments ?? cur.reviewComments,
      reviewedBy: ['approve', 'reject', 'request_revision', 'publish'].includes(input.action)
        ? input.actorUid
        : cur.reviewedBy,
      reviewedAt: ['approve', 'reject', 'request_revision', 'publish'].includes(input.action)
        ? now
        : cur.reviewedAt,
      publishedAt: nextStatus === 'published' ? now : cur.publishedAt,
      version: ver,
      previousVersions: prev.slice(0, 15),
      updatedBy: input.actorUid,
      updatedAt: now,
    };
    this.state.generatedContent[input.contentId] = next;
    this.persist();
    return next;
  }

  public restoreContentVersion(contentId: string, targetVersion: number, actorUid: string): AIGeneratedContentDoc {
    const cur = this.state.generatedContent[contentId];
    if (!cur) throw new Error('Generated content not found.');
    const hit = (cur.previousVersions || []).find((v) => v.version === targetVersion);
    if (!hit) throw new Error(`Version v${targetVersion} not found.`);
    return this.reviewGeneratedContent({
      contentId,
      action: 'edit',
      title: hit.title,
      markdownBody: hit.markdownBody,
      structuredBody: hit.structuredBody,
      reviewComments: `Restored from v${targetVersion}`,
      actorUid,
      canApprove: true,
      canPublish: true,
    });
  }

  public listAnalyses(): ResearchAnalysisDoc[] {
    return Object.values(this.state.analyses).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }

  public listGapReports(): ResearchGapReportDoc[] {
    return Object.values(this.state.gapReports).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }

  public listJobs(): AIGenerationJobDoc[] {
    return Object.values(this.state.jobs).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }

  public async runBatchPapers(input: {
    paperIds: string[];
    operations: Array<'summarize' | 'notes' | 'mcqs' | 'article'>;
    educationLevel?: string;
    language?: string;
    writingStyle?: string;
    actorUid: string;
  }) {
    const targets = (input.paperIds || []).slice(0, 5);
    const jobId = `aijob_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const now = new Date().toISOString();
    const job: AIGenerationJobDoc = {
      id: jobId,
      jobId,
      featureKey: 'batch_pipeline',
      status: 'running',
      requestedBy: input.actorUid,
      inputSummary: `Batch [${input.operations.join(', ')}] on ${targets.length} papers`,
      paperIds: targets,
      totalItems: targets.length,
      processedItems: 0,
      failedItems: 0,
      resultIds: [],
      retryCount: 0,
      startedAt: now,
      completedAt: null,
      createdAt: now,
      updatedAt: now,
    };
    this.state.jobs[jobId] = job;
    this.persist();

    for (const pid of targets) {
      try {
        if (input.operations.includes('summarize')) {
          const ana = await this.analyzeResearchPaper({
            paperId: pid,
            actorUid: input.actorUid,
            language: input.language,
            writingStyle: input.writingStyle,
          });
          job.resultIds.push(ana.analysisId);
        }
        if (input.operations.includes('notes')) {
          const note = await this.generateStudyContent({
            mode: 'pharmacy_note',
            topic: `Study Note for Paper ${pid}`,
            paperIds: [pid],
            educationLevel: input.educationLevel,
            language: input.language,
            writingStyle: input.writingStyle,
            actorUid: input.actorUid,
          });
          job.resultIds.push(note.contentId);
        }
        if (input.operations.includes('mcqs')) {
          const mcq = await this.generateStudyContent({
            mode: 'mcq_set',
            topic: `Practice Quiz for Paper ${pid}`,
            paperIds: [pid],
            educationLevel: input.educationLevel,
            language: input.language,
            questionCount: 4,
            actorUid: input.actorUid,
          });
          job.resultIds.push(mcq.contentId);
        }
        if (input.operations.includes('article')) {
          const art = await this.generateStudyContent({
            mode: 'research_article',
            topic: `Scientific Digest: ${pid}`,
            paperIds: [pid],
            language: input.language,
            writingStyle: input.writingStyle,
            actorUid: input.actorUid,
          });
          job.resultIds.push(art.contentId);
        }
        job.processedItems += 1;
      } catch (err) {
        job.failedItems += 1;
        job.errorMessage = err instanceof Error ? err.message : String(err);
      }
    }

    job.status = job.processedItems === 0 && job.failedItems > 0 ? 'failed' : 'completed';
    job.completedAt = new Date().toISOString();
    job.updatedAt = job.completedAt;
    this.state.jobs[jobId] = job;
    this.persist();
    return job;
  }

  private logUsage(entry: Omit<AIUsageLogDoc, 'id' | 'logId' | 'timestamp'>): void {
    const logId = `aiu_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    this.state.usageLogs.unshift({
      id: logId,
      logId,
      ...entry,
      timestamp: new Date().toISOString(),
    });
    if (this.state.usageLogs.length > 500) {
      this.state.usageLogs = this.state.usageLogs.slice(0, 500);
    }
    this.persist();
  }

  public getUsageSummary(limitCount = 150): { summary: AIUsageSummaryMetrics; quotas: AIConfigurationDoc['quotas'] } {
    const now = new Date();
    const dayStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())).toISOString();
    const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();
    const logs = this.state.usageLogs.slice(0, limitCount);

    const byModelMap = new Map<string, { model: string; requests: number; tokens: number; costUsd: number }>();
    const byFeatureMap = new Map<string, { feature: string; requests: number; tokens: number; costUsd: number }>();

    let successfulRequests = 0;
    let failedRequests = 0;
    let fallbackRequests = 0;
    let dailyRequests = 0;
    let monthlyRequests = 0;
    let dailyTokens = 0;
    let monthlyTokens = 0;
    let totalTokens = 0;
    let totalEstimatedCostUsd = 0;
    let latencySum = 0;

    for (const log of logs) {
      if (log.success) successfulRequests += 1;
      else failedRequests += 1;
      if (log.fallbackUsed) fallbackRequests += 1;
      totalTokens += log.totalTokens || 0;
      totalEstimatedCostUsd += log.estimatedCostUsd || 0;
      latencySum += log.latencyMs || 0;
      if (log.timestamp >= monthStart && log.success) {
        monthlyRequests += 1;
        monthlyTokens += log.totalTokens || 0;
      }
      if (log.timestamp >= dayStart && log.success) {
        dailyRequests += 1;
        dailyTokens += log.totalTokens || 0;
      }
      const mKey = log.executedModel || log.requestedModel;
      const mAgg = byModelMap.get(mKey) || { model: mKey, requests: 0, tokens: 0, costUsd: 0 };
      mAgg.requests += 1;
      mAgg.tokens += log.totalTokens || 0;
      mAgg.costUsd = Number((mAgg.costUsd + (log.estimatedCostUsd || 0)).toFixed(6));
      byModelMap.set(mKey, mAgg);

      const fKey = String(log.featureKey);
      const fAgg = byFeatureMap.get(fKey) || { feature: fKey, requests: 0, tokens: 0, costUsd: 0 };
      fAgg.requests += 1;
      fAgg.tokens += log.totalTokens || 0;
      fAgg.costUsd = Number((fAgg.costUsd + (log.estimatedCostUsd || 0)).toFixed(6));
      byFeatureMap.set(fKey, fAgg);
    }

    return {
      summary: {
        totalRequests: logs.length,
        successfulRequests,
        failedRequests,
        fallbackRequests,
        dailyRequests,
        monthlyRequests,
        dailyTokens,
        monthlyTokens,
        totalTokens,
        totalEstimatedCostUsd: Number(totalEstimatedCostUsd.toFixed(6)),
        avgLatencyMs: logs.length ? Math.round(latencySum / logs.length) : 0,
        byModel: Array.from(byModelMap.values()),
        byFeature: Array.from(byFeatureMap.values()),
        recentLogs: logs.slice(0, 60),
      },
      quotas: this.state.config.quotas,
    };
  }
}

export const AIPhase3Service = new AIPhase3ServiceImpl();
