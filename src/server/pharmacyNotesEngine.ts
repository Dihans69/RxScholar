import type {
  AcademicProgramLevel,
  AdaptiveTopicProfile,
  ChemicalMoleculeEmbed,
  ClaimSupportClassification,
  ExtractedSyllabusSubjectNode,
  GeneratedPharmacyNote,
  GeneratedPharmacyNoteSection,
  InformationSourceClaimAudit,
  InlineAIActionType,
  NoteGenerationRequest,
  NoteQualityAudit,
  PharmacyAIGenerationJob,
  PharmacyDiagramType,
  PharmacyFlashcard,
  PharmacyNoteDiagram,
  PharmacyNoteQuestion,
  PharmacyNoteTable,
  PharmacyNoteType,
  PharmacyPromptFeatureKey,
  PharmacyQuestionFormat,
  PharmacyQuizSet,
  PharmacyStudyToolType,
  PharmacyTrustedSourceConfig,
  VerifiedSourceReference,
} from '../types/pharmacyNotesTypes';
import type { RxDocument } from '../types/writingStudioTypes';
import { CrossrefOpenAlexService } from './crossrefOpenAlexService';
import { DocumentExportImportService } from './documentExportImportService';
import { IntegrationConfigService } from './integrationConfigService';
import { PharmacyNotesRepository, type PharmacyActor } from './pharmacyNotesRepository';
import { PubMedService } from './pubmedService';

export const EDUCATIONAL_DISCLAIMER_TEXT =
  'Educational Notice: These study notes and practice materials are generated to assist pharmacy education and exam preparation. Pharmacopoeial monographs (IP, BP, USP, Ph.Eur.), regulatory guidances, and clinical dosing decisions must always be verified against current official compendia and approved prescribing information before clinical or laboratory application.';

const KNOWN_PHARMACY_COMPOUNDS = [
  'Aspirin',
  'Paracetamol',
  'Acetaminophen',
  'Atropine',
  'Pilocarpine',
  'Physostigmine',
  'Neostigmine',
  'Pyridostigmine',
  'Pralidoxime',
  'Doxorubicin',
  'Paclitaxel',
  'Metformin',
  'Metoprolol',
  'Propranolol',
  'Adrenaline',
  'Epinephrine',
  'Noradrenaline',
  'Dopamine',
  'Digoxin',
  'Warfarin',
  'Heparin',
  'Amoxicillin',
  'Ciprofloxacin',
  'Rifampicin',
  'Isoniazid',
  'Omeprazole',
  'Ibuprofen',
  'Diclofenac',
  'Morphine',
  'Naloxone',
  'Diazepam',
  'Phenytoin',
  'Carbamazepine',
  'Valproic acid',
  'Fluoxetine',
  'Haloperidol',
  'Chloroquine',
  'Artemisinin',
  'Ketoconazole',
  'Fluconazole',
  'Acyclovir',
  'Insulin',
  'Glibenclamide',
  'Furosemide',
  'Hydrochlorothiazide',
  'Enalapril',
  'Losartan',
  'Atorvastatin',
  'Caffeine',
  'Theophylline',
  'Salbutamol',
  'Cholesterol',
];

function stripJsonFence(text: string): string {
  const trimmed = (text || '').trim();
  const match = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  return match ? match[1].trim() : trimmed;
}

function safeParseJson<T = any>(raw: string): T | null {
  try {
    return JSON.parse(stripJsonFence(raw)) as T;
  } catch {
    const start = raw.indexOf('{');
    const end = raw.lastIndexOf('}');
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(raw.slice(start, end + 1)) as T;
      } catch {
        return null;
      }
    }
    return null;
  }
}

function renderTemplate(tpl: string, vars: Record<string, string | number | undefined>): string {
  return tpl.replace(/\{\{(\w+)\}\}/g, (_, k) => String(vars[k] ?? ''));
}

export function detectAdaptiveTopicProfile(topicName: string, subjectName = ''): AdaptiveTopicProfile {
  const combined = `${topicName} ${subjectName}`.toLowerCase();
  if (/tablet|granulation|compression|coating|capsule|excipient|preformulation/.test(combined)) {
    return 'tablet-formulation';
  }
  if (/hplc|uplc|gc|lc-ms|nmr|ftir|uv|spectro|chromatograph|assay|validation|ich q2/.test(combined)) {
    return 'analytical-instrument';
  }
  if (/liposom|niosom|sln|nlc|nanoparticle|nano|microsphere|ndds|targeted.*delivery|qbd|pat/.test(combined)) {
    return 'pharmaceutics-research';
  }
  if (/sar|synthesis|structure-activity|medicinal chemistry|heterocycl|stereochem/.test(combined)) {
    return 'pharmaceutical-chemistry';
  }
  if (/alkaloid|glycoside|terpenoid|pharmacognosy|phytochem|crude drug|extraction/.test(combined)) {
    return 'pharmacognosy';
  }
  if (/receptor|agonist|antagonist|cholinergic|adrenergic|pharmacology|pharmacokinetic|clinical|adme/.test(combined)) {
    return 'pharmacology';
  }
  return 'general-pharmacy';
}

function buildSectionPlan(req: NoteGenerationRequest): Array<{ type: string; title: string; targetWords: number }> {
  const template = req.customTemplateId
    ? PharmacyNotesRepository.listTemplates(false).find((t) => t.id === req.customTemplateId)
    : PharmacyNotesRepository.listTemplates(true).find((t) => t.noteType === req.noteType) ||
      PharmacyNotesRepository.listTemplates(true).find((t) => t.adaptiveProfile === req.adaptiveProfile);

  const depthWordsMap: Record<string, number> = {
    'quick-revision': 160,
    'short-notes': 220,
    'standard-notes': 320,
    'detailed-notes': 450,
    'very-detailed': 600,
    'research-level': 700,
  };
  const perSectionWords = depthWordsMap[req.detailLevel] || 320;

  if (template && template.defaultSections?.length > 0 && req.includedSections.length === 0) {
    return template.defaultSections.map((s, idx) => ({
      type: s.type,
      title: `${idx + 1}. ${s.title}`,
      targetWords: perSectionWords,
    }));
  }

  const labelMap: Record<string, string> = {
    definition: 'Definition & Core Terminology',
    introduction: 'Introduction & Scope',
    classification: 'Systematic Classification',
    history: 'Historical & Regulatory Context',
    principle: 'Fundamental Scientific Principle',
    mechanism: 'Mechanism / Pathway / Reaction Dynamics',
    'detailed-explanation': 'Comprehensive Conceptual & Technical Explanation',
    examples: 'Prototypes, Examples & Formulations',
    advantages: 'Advantages & Clinical / Formulation Merits',
    disadvantages: 'Limitations, Defects & Challenges',
    applications: 'Therapeutic & Pharmaceutical Applications',
    diagrams: 'Visual Process & Conceptual Schematics',
    tables: 'Comparative Academic Tables',
    flowcharts: 'Step-by-Step Workflow & Decision Flowcharts',
    'important-points': 'High-Yield Key Points & Memory Techniques',
    'exam-questions': 'University Exam Questions (Very Short, Short & Long)',
    mcqs: 'Practice MCQs & Case Scenarios',
    summary: 'Quick Revision Summary & Takeaways',
    references: 'Verified Sources & Further Reading',
    custom: 'Custom Syllabus Focus Area',
  };

  const selectedTypes = new Set<string>(
    req.includedSections?.length
      ? req.includedSections
      : ['definition', 'classification', 'mechanism', 'detailed-explanation', 'applications', 'important-points', 'summary']
  );

  const opts = req.additionalOptions;
  if (opts?.includeDefinitions) selectedTypes.add('definition');
  if (opts?.includeMechanisms) selectedTypes.add('mechanism');
  if (opts?.includeExamples) selectedTypes.add('examples');
  if (opts?.includePracticalApplications) selectedTypes.add('applications');
  if (opts?.includeAdvantagesDisadvantages) {
    selectedTypes.add('advantages');
    selectedTypes.add('disadvantages');
  }
  if (opts?.includeMemoryTechniques) selectedTypes.add('important-points');
  if (opts?.includeMcqs) selectedTypes.add('mcqs');
  if (opts?.includeShortAnswer || opts?.includeLongAnswer) selectedTypes.add('exam-questions');

  // Inject adaptive profile emphasis when appropriate
  const profile = req.adaptiveProfile || detectAdaptiveTopicProfile(req.topicName, req.subjectName);
  const plan = Array.from(selectedTypes).map((type, idx) => {
    let title = labelMap[type] || type.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
    if (profile === 'analytical-instrument' && type === 'mechanism') {
      title = 'Instrumentation Components & Working Principle';
    } else if (profile === 'tablet-formulation' && type === 'mechanism') {
      title = 'Formulation Excipients, Processing & Quality Evaluation';
    } else if (profile === 'pharmaceutics-research' && type === 'mechanism') {
      title = 'Carrier Architecture, Preparation Methods & QbD Characterization';
    }
    return {
      type,
      title: `${idx + 1}. ${title}`,
      targetWords: perSectionWords,
    };
  });

  return plan;
}

class PharmacyNotesEngineClass {
  // ====================================================
  // 1. REAL GEMINI EXECUTION WITH ADMIN SETTINGS & RETRIES
  // ====================================================

  private async invokeGemini(params: {
    featureKey: PharmacyPromptFeatureKey;
    systemInstruction: string;
    userPrompt: string;
    jsonMode?: boolean;
    inlineImage?: { mimeType: string; dataBase64: string };
    modelOverride?: string | null;
    temperatureOverride?: number | null;
    actor: PharmacyActor;
    actionName: string;
    noteId?: string;
    subjectName?: string;
    topicName?: string;
    academicLevel?: string;
  }): Promise<{
    text: string;
    modelUsed: string;
    inputTokens: number;
    outputTokens: number;
    totalTokens: number;
    latencyMs: number;
  }> {
    const settings = PharmacyNotesRepository.getAISettings();
    if (!settings.featureEnabled) {
      throw new Error('AI Pharmacy Notes Engine is currently disabled by Administrator settings.');
    }

    const client = IntegrationConfigService.getGeminiClient();
    const preferredModel =
      params.modelOverride ||
      settings.featureModels?.[params.featureKey] ||
      settings.activeModel ||
      'gemini-4-hydrogen';

    const candidates = Array.from(
      new Set([preferredModel, settings.fallbackModel || 'gemini-3.1-flash-lite'].filter(Boolean))
    );

    const maxRetries = Math.max(0, Math.min(4, settings.maxRetries ?? 2));
    const timeoutMs = Math.max(10_000, Math.min(120_000, settings.requestTimeoutMs ?? 45_000));
    const started = Date.now();
    let lastError: any = null;

    const contents: any = params.inlineImage
      ? [
          { text: params.userPrompt },
          {
            inlineData: {
              mimeType: params.inlineImage.mimeType,
              data: params.inlineImage.dataBase64.replace(/^data:[^;]+;base64,/, ''),
            },
          },
        ]
      : params.userPrompt;

    for (const model of candidates) {
      for (let attempt = 0; attempt <= maxRetries; attempt++) {
        try {
          const controller = new AbortController();
          const timer = setTimeout(() => controller.abort(), timeoutMs);
          try {
            const response: any = await Promise.race([
              client.models.generateContent({
                model,
                contents,
                config: {
                  systemInstruction: params.systemInstruction,
                  temperature: params.temperatureOverride ?? settings.temperature ?? 0.25,
                  topP: settings.topP ?? 0.92,
                  maxOutputTokens: settings.maxOutputTokens ?? 4096,
                  ...(params.jsonMode ? { responseMimeType: 'application/json' } : {}),
                },
              }),
              new Promise((_, reject) => {
                controller.signal.addEventListener('abort', () =>
                  reject(new Error(`Gemini request timed out after ${timeoutMs}ms`))
                );
              }),
            ]);

            const text = String(response?.text || '').trim();
            if (!text) {
              throw new Error(`Model ${model} returned empty output.`);
            }

            const usage = response?.usageMetadata || {};
            const inputTokens = Number(usage.promptTokenCount || 0);
            const outputTokens = Number(usage.candidatesTokenCount || 0);
            const totalTokens = Number(usage.totalTokenCount || inputTokens + outputTokens);
            const latencyMs = Date.now() - started;

            PharmacyNotesRepository.logUsage({
              ownerId: params.actor.uid,
              action: params.actionName,
              featureKey: params.featureKey,
              noteId: params.noteId,
              subjectName: params.subjectName,
              topicName: params.topicName,
              academicLevel: params.academicLevel,
              modelUsed: model,
              inputTokens,
              outputTokens,
              totalTokens,
              latencyMs,
              success: true,
            });

            return { text, modelUsed: model, inputTokens, outputTokens, totalTokens, latencyMs };
          } finally {
            clearTimeout(timer);
          }
        } catch (err: any) {
          lastError = err;
          if (settings.errorBehavior === 'fail_fast_preserve_partial') break;
          if (attempt < maxRetries) {
            await new Promise((r) => setTimeout(r, 600 * (attempt + 1)));
          }
        }
      }
      if (settings.errorBehavior === 'fail_fast_preserve_partial') break;
    }

    const msg = lastError?.message || 'AI generation request failed across configured models.';
    PharmacyNotesRepository.logUsage({
      ownerId: params.actor.uid,
      action: params.actionName,
      featureKey: params.featureKey,
      noteId: params.noteId,
      subjectName: params.subjectName,
      topicName: params.topicName,
      academicLevel: params.academicLevel,
      modelUsed: preferredModel,
      inputTokens: 0,
      outputTokens: 0,
      totalTokens: 0,
      latencyMs: Date.now() - started,
      success: false,
      errorMessage: msg,
    });
    throw new Error(msg);
  }

  // ====================================================
  // 2. REAL TRUSTED SOURCES & PUBCHEM VALIDATION
  // ====================================================

  private extractCandidateCompounds(topicName: string, extraText = ''): string[] {
    const haystack = `${topicName} ${extraText}`.toLowerCase();
    const matched = KNOWN_PHARMACY_COMPOUNDS.filter((c) => haystack.includes(c.toLowerCase()));
    return matched.slice(0, 4);
  }

  public async lookupPubChemCompound(name: string): Promise<ChemicalMoleculeEmbed | null> {
    const sources = PharmacyNotesRepository.listSources(true);
    const pubchemSrc = sources.find((s) => s.id === 'psrc-pubchem' || s.name.toLowerCase().includes('pubchem'));
    if (pubchemSrc && !pubchemSrc.enabled) return null;

    const base = (pubchemSrc?.baseUrl || 'https://pubchem.ncbi.nlm.nih.gov/rest/pug').replace(/\/+$/, '');
    const url = `${base}/compound/name/${encodeURIComponent(name)}/property/MolecularFormula,MolecularWeight,CanonicalSMILES,ConnectivitySMILES,IUPACName/JSON`;
    try {
      const controller = new AbortController();
      const t = setTimeout(() => controller.abort(), 7000);
      const res = await fetch(url, { signal: controller.signal, headers: { Accept: 'application/json' } });
      clearTimeout(t);
      if (!res.ok) return null;
      const data = await res.json();
      const props = data?.PropertyTable?.Properties?.[0];
      if (!props) return null;
      const smiles = props.CanonicalSMILES || props.ConnectivitySMILES || '';
      if (!smiles) return null;
      return {
        name,
        smiles,
        formula: props.MolecularFormula || '',
        molecularWeight: props.MolecularWeight ? `${props.MolecularWeight} g/mol` : undefined,
        iupacName: props.IUPACName,
        pubchemCid: String(props.CID || ''),
        mechanismRole: `Verified chemical entity retrieved from PubChem (CID ${props.CID})`,
        isValidatedPubChem: true,
        isConceptualOnly: false,
        validationNote: `PubChem CID ${props.CID} validated on ${new Date().toISOString().slice(0, 10)}`,
      };
    } catch {
      return null;
    }
  }

  public async gatherRealGroundedSources(
    topicName: string,
    subjectName: string,
    compoundHints: string[] = []
  ): Promise<{
    sources: VerifiedSourceReference[];
    structures: ChemicalMoleculeEmbed[];
  }> {
    const enabledSources = PharmacyNotesRepository.listSources(true);
    const enabledIds = new Set(enabledSources.map((s) => s.id));
    const accessDate = new Date().toISOString().slice(0, 10);
    const collectedSources: VerifiedSourceReference[] = [];
    const validatedStructures: ChemicalMoleculeEmbed[] = [];
    const seenUrls = new Set<string>();

    const queryText = `${topicName} ${subjectName}`.trim();

    // Parallel real API lookups respecting enabled trusted sources
    const tasks: Array<Promise<void>> = [];

    if (enabledIds.has('psrc-pubmed')) {
      tasks.push(
        (async () => {
          try {
            const search = await PubMedService.searchPMIDs(queryText, 3);
            if (search.pmids?.length) {
              const articles = await PubMedService.fetchArticlesByPMIDs(search.pmids.slice(0, 3));
              for (const art of articles) {
                if (seenUrls.has(art.sourceUrl)) continue;
                seenUrls.add(art.sourceUrl);
                collectedSources.push({
                  id: `src_pmid_${art.pmid}`,
                  title: art.title,
                  authorOrOrg: art.authors?.slice(0, 3).join(', ') || 'PubMed Indexed Authors',
                  publicationOrDb: art.journal || 'PubMed / MEDLINE',
                  sourceCategory: 'journal',
                  yearOrDate: String(art.publicationYear || ''),
                  sectionOrIdentifier: art.doi ? `PMID: ${art.pmid} | DOI: ${art.doi}` : `PMID: ${art.pmid}`,
                  pmid: art.pmid,
                  doi: art.doi,
                  url: art.sourceUrl,
                  sourceType: 'peer-reviewed-journal',
                  evidenceBasis: art.fullTextAvailability === 'available' ? 'full_text' : 'abstract_only',
                  accessDate,
                  verified: true,
                  citationBadge: art.pmcid ? `PubMed (${art.pmcid} Open Access)` : `PubMed Abstract (PMID ${art.pmid})`,
                });
              }
            }
          } catch {
            // Skip silently if NCBI rate-limited or key disabled
          }
        })()
      );
    }

    if (enabledIds.has('psrc-europepmc')) {
      tasks.push(
        (async () => {
          try {
            const controller = new AbortController();
            const timer = setTimeout(() => controller.abort(), 7000);
            const res = await fetch(
              `https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=${encodeURIComponent(topicName)}&format=json&pageSize=2`,
              { signal: controller.signal }
            );
            clearTimeout(timer);
            if (!res.ok) return;
            const data = await res.json();
            const results = data?.resultList?.result || [];
            for (const r of results) {
              const url = r.pmcid
                ? `https://europepmc.org/article/PMC/${r.pmcid.replace(/^PMC/i, '')}`
                : r.pmid
                ? `https://europepmc.org/article/MED/${r.pmid}`
                : '';
              if (!url || seenUrls.has(url)) continue;
              seenUrls.add(url);
              collectedSources.push({
                id: `src_epmc_${r.id || Math.random().toString(36).slice(2, 6)}`,
                title: r.title || topicName,
                authorOrOrg: r.authorString || 'Europe PMC',
                publicationOrDb: r.journalTitle || 'Europe PMC',
                sourceCategory: 'journal',
                yearOrDate: String(r.pubYear || ''),
                sectionOrIdentifier: r.pmcid || r.pmid || r.doi || 'Europe PMC',
                pmid: r.pmid,
                doi: r.doi,
                url,
                sourceType: 'peer-reviewed-journal',
                evidenceBasis: r.isOpenAccess === 'Y' && r.pmcid ? 'full_text' : 'abstract_only',
                accessDate,
                verified: true,
                citationBadge: r.isOpenAccess === 'Y' ? 'Europe PMC Open Access' : 'Europe PMC Abstract',
              });
            }
          } catch {
            // Non-blocking
          }
        })()
      );
    }

    if (enabledIds.has('psrc-openalex')) {
      tasks.push(
        (async () => {
          try {
            const oaWorks = await CrossrefOpenAlexService.searchOpenAlex(queryText, 3);
            for (const w of oaWorks.slice(0, 2)) {
              const url = w.openAccessUrl || (w.doi ? `https://doi.org/${w.doi}` : '');
              if (!url || seenUrls.has(url)) continue;
              seenUrls.add(url);
              collectedSources.push({
                id: `src_oa_${w.openAlexId.split('/').pop()}`,
                title: w.title,
                authorOrOrg: w.authors.slice(0, 3).join(', ') || 'OpenAlex Authors',
                publicationOrDb: w.journal || 'OpenAlex Scholarly Graph',
                sourceCategory: 'journal',
                yearOrDate: w.publicationYear ? String(w.publicationYear) : undefined,
                sectionOrIdentifier: w.doi ? `DOI: ${w.doi}` : w.openAlexId,
                doi: w.doi,
                url,
                sourceType: 'peer-reviewed-journal',
                evidenceBasis: w.openAccessUrl ? 'full_text' : 'metadata_only',
                accessDate,
                verified: true,
                citationBadge: w.openAccessUrl ? 'OpenAlex Open Access' : 'OpenAlex Metadata',
              });
            }
          } catch {
            // Non-blocking
          }
        })()
      );
    }

    if (enabledIds.has('psrc-pubchem')) {
      const candidateDrugs = Array.from(
        new Set([...compoundHints, ...this.extractCandidateCompounds(topicName, subjectName)])
      ).slice(0, 3);
      for (const drugName of candidateDrugs) {
        tasks.push(
          (async () => {
            const chem = await this.lookupPubChemCompound(drugName);
            if (chem) {
              validatedStructures.push(chem);
              const url = `https://pubchem.ncbi.nlm.nih.gov/compound/${chem.pubchemCid}`;
              if (!seenUrls.has(url)) {
                seenUrls.add(url);
                collectedSources.push({
                  id: `src_pubchem_${chem.pubchemCid}`,
                  title: `PubChem Compound Summary: ${chem.name} (CID ${chem.pubchemCid})`,
                  authorOrOrg: 'NCBI / National Library of Medicine',
                  publicationOrDb: 'PubChem Database',
                  sourceCategory: 'database',
                  yearOrDate: new Date().getFullYear().toString(),
                  sectionOrIdentifier: `Formula: ${chem.formula} | CID: ${chem.pubchemCid}`,
                  pubchemCid: chem.pubchemCid,
                  url,
                  sourceType: 'scientific-database',
                  evidenceBasis: 'full_text',
                  accessDate,
                  verified: true,
                  citationBadge: 'Validated PubChem Chemical Record',
                });
              }
            }
          })()
        );
      }
    }

    await Promise.all(tasks);

    return { sources: collectedSources, structures: validatedStructures };
  }

  public async testTrustedSourceConnection(sourceId: string): Promise<{
    ok: boolean;
    latencyMs: number;
    message: string;
    source: PharmacyTrustedSourceConfig | null;
  }> {
    const src = PharmacyNotesRepository.listSources(false).find((s) => s.id === sourceId);
    if (!src) throw new Error('Trusted source not found.');
    const started = Date.now();

    let probeUrl = src.baseUrl;
    if (src.id === 'psrc-pubmed') probeUrl = `${src.baseUrl.replace(/\/+$/, '')}/esearch.fcgi?db=pubmed&term=aspirin&retmax=1&retmode=json`;
    else if (src.id === 'psrc-europepmc') probeUrl = `${src.baseUrl.replace(/\/+$/, '')}/search?query=aspirin&format=json&pageSize=1`;
    else if (src.id === 'psrc-crossref') probeUrl = `${src.baseUrl.replace(/\/+$/, '')}?rows=1`;
    else if (src.id === 'psrc-openalex') probeUrl = `${src.baseUrl.replace(/\/+$/, '')}?per-page=1`;
    else if (src.id === 'psrc-pubchem') probeUrl = `${src.baseUrl.replace(/\/+$/, '')}/compound/name/aspirin/property/MolecularFormula/JSON`;
    else if (src.id === 'psrc-uniprot') probeUrl = `${src.baseUrl.replace(/\/+$/, '')}/uniprotkb/search?query=insulin&size=1&format=json`;
    else if (src.id === 'psrc-fda') probeUrl = `${src.baseUrl.replace(/\/+$/, '')}/drug/label.json?limit=1`;

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 8000);
      const res = await fetch(probeUrl, {
        method: 'GET',
        signal: controller.signal,
        headers: { 'User-Agent': 'RxScholar/2.0' },
      });
      clearTimeout(timer);
      const latencyMs = Date.now() - started;
      const ok = res.ok;
      const message = ok ? `HTTP ${res.status} reachable in ${latencyMs}ms` : `HTTP ${res.status} returned`;
      const updated = PharmacyNotesRepository.recordSourceHealthCheck(sourceId, ok, message);
      return { ok, latencyMs, message, source: updated };
    } catch (err: any) {
      const latencyMs = Date.now() - started;
      const message = err?.message || 'Connection failed or timed out';
      const updated = PharmacyNotesRepository.recordSourceHealthCheck(sourceId, false, message);
      return { ok: false, latencyMs, message, source: updated };
    }
  }

  // ====================================================
  // 3. SECTION-BY-SECTION RESUMABLE NOTE GENERATION
  // ====================================================

  public async startGenerationJob(
    req: NoteGenerationRequest,
    actor: PharmacyActor
  ): Promise<{ job: PharmacyAIGenerationJob; note: GeneratedPharmacyNote }> {
    const isResearchNote =
      req.academicLevel === 'doctoral' ||
      req.noteType === 'advanced-research' ||
      req.detailLevel === 'research-level';
    PharmacyNotesRepository.checkQuota(
      actor,
      'generate_note',
      isResearchNote ? 'allowAdvancedResearchNotes' : undefined
    );

    const adaptiveProfile = req.adaptiveProfile || detectAdaptiveTopicProfile(req.topicName, req.subjectName);
    const plan = buildSectionPlan({ ...req, adaptiveProfile });
    const now = new Date().toISOString();
    const noteId = `note_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const jobId = `job_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

    // Step A: Grounding against live scientific sources & PubChem
    const { sources, structures } = await this.gatherRealGroundedSources(
      req.topicName,
      req.subjectName,
      req.selectedTopics || []
    );

    const initialNote: GeneratedPharmacyNote = {
      id: noteId,
      ownerId: actor.uid,
      userId: actor.uid,
      originType: 'ai-generated',
      publicationStatus: 'private',
      noteType: req.noteType || 'complete-detailed',
      explanationLevel: req.explanationLevel || 'standard-academic',
      adaptiveProfile,
      title: `${req.topicName} — ${req.courseName} Study Notes`,
      courseId: req.courseId,
      courseName: req.courseName,
      academicLevel: req.academicLevel,
      specialization: req.specialization,
      universityBoardId: req.universityBoardId,
      universityBoardName: req.universityBoardName,
      regulationId: req.regulationId,
      regulationName: req.regulationName,
      semesterName: req.semesterName,
      subjectName: req.subjectName,
      subjectCode: req.subjectCode,
      unitTitle: req.unitTitle,
      topicName: req.topicName,
      selectedTopics: req.selectedTopics?.length ? req.selectedTopics : [req.topicName],
      scope: req.scope || 'topic',
      detailLevel: req.detailLevel || 'standard-notes',
      englishLevel: req.englishLevel || 'standard',
      includedSections: req.includedSections,
      visualOptions: req.visualOptions || [],
      sections: [],
      diagrams: [],
      tables: [],
      practiceQuestions: [],
      rawMarkdown: '',
      userPersonalNotes: '',
      scientificStructures: structures,
      verifiedSources: sources,
      informationSourcesAudit: [],
      qualityAudit: {
        hasMissingSections: true,
        repetitiveScore: 0,
        complexityFit: `Calibrated for ${req.academicLevel}`,
        unsupportedClaimsCount: 0,
        passedChecks: false,
        sourceAvailabilityStatus:
          sources.length > 0
            ? sources.some((s) => s.evidenceBasis === 'full_text')
              ? 'sources-attached'
              : 'abstract-only-sources'
            : 'no-external-sources',
        disclaimerNotice: EDUCATIONAL_DISCLAIMER_TEXT,
        auditNotes: ['Generation in progress...'],
      },
      relatedSyllabus: {
        relatedTopics: [],
        recommendedNotes: [],
        relatedResearchTopics: [],
        relatedCompoundNames: structures.map((s) => s.name),
      },
      generationJobId: jobId,
      wordCount: 0,
      estimatedReadingMinutes: 1,
      createdAt: now,
      updatedAt: now,
    };

    const createdNote = PharmacyNotesRepository.createNote(initialNote, actor);

    const job: PharmacyAIGenerationJob = {
      id: jobId,
      ownerId: actor.uid,
      noteId: createdNote.id,
      status: 'running',
      request: { ...req, adaptiveProfile },
      plannedSections: plan.map((p) => ({ type: p.type, title: p.title })),
      completedSections: [],
      currentSectionIndex: 0,
      totalSections: plan.length,
      progressPercent: 0,
      retryCount: 0,
      startedAt: now,
      updatedAt: now,
      completedAt: null,
    };
    PharmacyNotesRepository.saveAIJob(job);

    return await this.runJobFromCurrentIndex(job, createdNote, plan, actor);
  }

  public async resumeGenerationJob(
    jobId: string,
    actor: PharmacyActor
  ): Promise<{ job: PharmacyAIGenerationJob; note: GeneratedPharmacyNote }> {
    const job = PharmacyNotesRepository.getAIJob(jobId, actor);
    const note = PharmacyNotesRepository.getNoteForUser(job.noteId, actor);
    if (job.status === 'completed') {
      return { job, note };
    }
    const plan = buildSectionPlan(job.request);
    job.status = 'running';
    job.retryCount = (job.retryCount || 0) + 1;
    job.lastError = null;
    PharmacyNotesRepository.saveAIJob(job);
    return await this.runJobFromCurrentIndex(job, note, plan, actor);
  }

  private async runJobFromCurrentIndex(
    job: PharmacyAIGenerationJob,
    note: GeneratedPharmacyNote,
    plan: Array<{ type: string; title: string; targetWords: number }>,
    actor: PharmacyActor
  ): Promise<{ job: PharmacyAIGenerationJob; note: GeneratedPharmacyNote }> {
    const promptCfg = PharmacyNotesRepository.getActivePromptForFeature('note_generation');
    const sourcesContext =
      note.verifiedSources.length > 0
        ? note.verifiedSources
            .map(
              (s, i) =>
                `[${i + 1}] ${s.title} (${s.publicationOrDb}, ${s.yearOrDate || 'n.d.'}) — Basis: ${s.evidenceBasis} — URL: ${s.url}`
            )
            .join('\n')
        : 'No live journal abstracts retrieved for this specific query; rely ONLY on verified textbook principles and clearly mark illustrative examples.';

    const claimAudits: InformationSourceClaimAudit[] = [...(note.informationSourcesAudit || [])];
    let totalIn = note.tokenUsage?.inputTokens || 0;
    let totalOut = note.tokenUsage?.outputTokens || 0;
    let lastModelUsed = note.modelUsed;
    let workingNote = note;

    for (let idx = job.currentSectionIndex; idx < plan.length; idx++) {
      const secPlan = plan[idx];
      const vars = {
        sectionTitle: secPlan.title,
        sectionType: secPlan.type,
        topicName: job.request.topicName,
        courseName: job.request.courseName,
        academicLevel: job.request.academicLevel,
        subjectName: job.request.subjectName,
        subjectCode: job.request.subjectCode,
        regulationName: job.request.regulationName,
        noteType: job.request.noteType || 'complete-detailed',
        explanationLevel: job.request.explanationLevel || 'standard-academic',
        adaptiveProfile: job.request.adaptiveProfile || 'general-pharmacy',
        targetWords: secPlan.targetWords,
        customPromptNotes: job.request.customPromptNotes || 'Follow curriculum standards.',
        sourcesContext,
        syllabusContext: job.request.syllabusContextText || job.request.unitTitle || '',
      };

      const sysInst =
        promptCfg?.systemInstruction ||
        'You are an authoritative pharmaceutical educator. Be scientifically accurate, never invent PMIDs/DOIs, and classify claims honestly.';
      const userPrompt = promptCfg?.userPromptTemplate
        ? renderTemplate(promptCfg.userPromptTemplate, vars)
        : `Generate section "${secPlan.title}" for "${vars.topicName}" (${vars.courseName}, ${vars.academicLevel}). Context:\n${sourcesContext}\nReturn JSON { "title": "...", "markdown": "...", "claimAudit": [] }`;

      try {
        const res = await this.invokeGemini({
          featureKey: 'note_generation',
          systemInstruction: sysInst,
          userPrompt,
          jsonMode: true,
          modelOverride: promptCfg?.modelOverride,
          temperatureOverride: promptCfg?.temperatureOverride,
          actor,
          actionName: 'generate_note',
          noteId: workingNote.id,
          subjectName: workingNote.subjectName,
          topicName: workingNote.topicName,
          academicLevel: workingNote.academicLevel,
        });

        lastModelUsed = res.modelUsed;
        totalIn += res.inputTokens;
        totalOut += res.outputTokens;

        const parsed = safeParseJson<{
          title?: string;
          markdown?: string;
          content?: string;
          claimAudit?: Array<{ claim: string; classification?: ClaimSupportClassification; sourceTitle?: string }>;
        }>(res.text);

        const secObj: GeneratedPharmacyNoteSection = {
          id: `sec_${idx + 1}`,
          type: secPlan.type,
          title: parsed?.title || secPlan.title,
          content: parsed?.markdown || parsed?.content || res.text,
          isAiGenerated: true,
          order: idx + 1,
        };

        if (Array.isArray(parsed?.claimAudit)) {
          for (const ca of parsed.claimAudit.slice(0, 3)) {
            if (!ca?.claim) continue;
            claimAudits.push({
              claim: ca.claim,
              sourceTitle: ca.sourceTitle || note.verifiedSources[0]?.title || 'Standard Pharmacy Consensus',
              sourceUrl: note.verifiedSources[0]?.url || '',
              confidence: ca.classification === 'Unverified — Needs Confirmation' ? 0.55 : 0.9,
              verificationLevel:
                ca.classification === 'Unverified — Needs Confirmation'
                  ? 'unverified'
                  : ca.classification === 'Established Scientific Knowledge'
                  ? 'consensus'
                  : 'high',
              classification: ca.classification || 'Educational Explanation',
              sectionTitle: secObj.title,
            });
          }
        }

        // Persist immediately after each completed section (resumable guarantee)
        const updatedSections = [...workingNote.sections];
        const existingIdx = updatedSections.findIndex((s) => s.id === secObj.id);
        if (existingIdx >= 0) updatedSections[existingIdx] = secObj;
        else updatedSections.push(secObj);

        job.completedSections = updatedSections;
        job.currentSectionIndex = idx + 1;
        job.progressPercent = Math.round(((idx + 1) / plan.length) * 85);
        job.modelUsed = lastModelUsed;
        job.updatedAt = new Date().toISOString();
        PharmacyNotesRepository.saveAIJob(job);

        workingNote = PharmacyNotesRepository.updateNote(
          workingNote.id,
          {
            sections: updatedSections,
            informationSourcesAudit: claimAudits,
            modelUsed: lastModelUsed,
            tokenUsage: {
              inputTokens: totalIn,
              outputTokens: totalOut,
              totalTokens: totalIn + totalOut,
            },
          },
          actor
        );
      } catch (err: any) {
        // Preserve already completed sections on failure and pause job for resume
        job.status = 'failed';
        job.lastError = err?.message || `Failed during section ${idx + 1} (${secPlan.title})`;
        job.updatedAt = new Date().toISOString();
        PharmacyNotesRepository.saveAIJob(job);
        return { job, note: workingNote };
      }
    }

    // Step B: Optional Diagrams, Tables & Practice Questions (best-effort without losing sections)
    const diagrams = [...(workingNote.diagrams || [])];
    const tables = [...(workingNote.tables || [])];
    const practiceQuestions = [...(workingNote.practiceQuestions || [])];
    const noteTextSummary = workingNote.sections.map((s) => `## ${s.title}\n${s.content.slice(0, 450)}`).join('\n\n');

    if (
      diagrams.length === 0 &&
      (job.request.additionalOptions?.includeDiagrams ||
        job.request.visualOptions?.includes('diagrams') ||
        job.request.visualOptions?.includes('flowcharts'))
    ) {
      try {
        const diag = await this.generateDiagramSpec(
          {
            topicName: workingNote.topicName,
            subjectName: workingNote.subjectName,
            academicLevel: workingNote.academicLevel,
            diagramType:
              job.request.adaptiveProfile === 'analytical-instrument'
                ? 'instrumentation-block'
                : job.request.adaptiveProfile === 'tablet-formulation'
                ? 'process-diagram'
                : 'mechanism-diagram',
            context: noteTextSummary,
            noteId: workingNote.id,
          },
          actor
        );
        diagrams.push(diag);
      } catch {
        // Non-fatal
      }
    }

    if (
      tables.length === 0 &&
      (job.request.additionalOptions?.includeTables || job.request.visualOptions?.includes('tables'))
    ) {
      try {
        const tbl = await this.generateTableSpec(
          {
            topicName: workingNote.topicName,
            focus: `${workingNote.topicName} parameters & comparison`,
            academicLevel: workingNote.academicLevel,
            context: noteTextSummary,
            noteId: workingNote.id,
          },
          actor
        );
        tables.push(tbl);
      } catch {
        // Non-fatal
      }
    }

    if (
      practiceQuestions.length === 0 &&
      (job.request.additionalOptions?.includeMcqs || job.request.additionalOptions?.includeShortAnswer)
    ) {
      try {
        const formats: PharmacyQuestionFormat[] = ['mcq'];
        if (job.request.additionalOptions?.includeShortAnswer) formats.push('short');
        if (job.request.additionalOptions?.includeLongAnswer) formats.push('long');
        const qSet = await this.generateQuestionsSet(
          {
            noteId: workingNote.id,
            topicName: workingNote.topicName,
            subjectName: workingNote.subjectName,
            academicLevel: workingNote.academicLevel,
            formats,
            count: 4,
            difficulty: 'Medium',
            context: noteTextSummary,
          },
          actor
        );
        practiceQuestions.push(...qSet.questions);
      } catch {
        // Non-fatal
      }
    }

    // Step C: Run Quality & Scientific Claim Audit
    const qualityAudit = await this.auditNoteQuality(
      {
        ...workingNote,
        diagrams,
        tables,
        practiceQuestions,
        informationSourcesAudit: claimAudits,
      },
      actor
    );

    workingNote = PharmacyNotesRepository.updateNote(
      workingNote.id,
      {
        diagrams,
        tables,
        practiceQuestions,
        qualityAudit,
      },
      actor,
      'Completed AI Generation Pipeline'
    );

    job.status = 'completed';
    job.progressPercent = 100;
    job.completedAt = new Date().toISOString();
    job.updatedAt = job.completedAt;
    PharmacyNotesRepository.saveAIJob(job);

    return { job, note: workingNote };
  }

  // ====================================================
  // 4. INTERACTIVE INLINE EXPLANATIONS & 10 STUDY TOOLS
  // ====================================================

  public async runInlineAIAction(
    params: {
      action: InlineAIActionType;
      selectedText: string;
      question?: string;
      noteId?: string;
      topicName: string;
      subjectName: string;
      academicLevel: AcademicProgramLevel;
      noteContext?: string;
    },
    actor: PharmacyActor
  ): Promise<{ markdown: string; modelUsed: string }> {
    PharmacyNotesRepository.checkQuota(actor, 'ai_tool', 'allowAIExplanations');
    const isSimple = params.action === 'explain-beginner';
    const isDeep = params.action === 'deep-explanation';
    const featureKey: PharmacyPromptFeatureKey = isSimple
      ? 'simple_language'
      : isDeep
      ? 'advanced_explanation'
      : 'inline_explanation';

    const promptCfg =
      PharmacyNotesRepository.getActivePromptForFeature(featureKey) ||
      PharmacyNotesRepository.getActivePromptForFeature('inline_explanation');

    const vars = {
      action: params.action,
      academicLevel: params.academicLevel,
      topicName: params.topicName,
      subjectName: params.subjectName,
      selectedText: params.selectedText,
      question: params.question || 'Explain clearly for pharmacy study.',
      noteContext: (params.noteContext || '').slice(0, 3500),
    };

    const userPrompt = promptCfg?.userPromptTemplate
      ? renderTemplate(promptCfg.userPromptTemplate, vars)
      : `Action: ${vars.action} (${vars.academicLevel})\nTopic: ${vars.topicName}\nSelected:\n${vars.selectedText}\nQuestion: ${vars.question}\nContext:\n${vars.noteContext}`;

    const res = await this.invokeGemini({
      featureKey,
      systemInstruction:
        promptCfg?.systemInstruction ||
        'You are an expert pharmacy professor. Ground explanations in the note context and standard pharmaceutical science without fabricating data.',
      userPrompt,
      jsonMode: false,
      modelOverride: promptCfg?.modelOverride,
      temperatureOverride: promptCfg?.temperatureOverride,
      actor,
      actionName: `inline_ai_${params.action}`,
      noteId: params.noteId,
      subjectName: params.subjectName,
      topicName: params.topicName,
      academicLevel: params.academicLevel,
    });

    return { markdown: res.text, modelUsed: res.modelUsed };
  }

  public async runStudyTool(
    params: {
      toolType: PharmacyStudyToolType;
      topicName: string;
      subjectName: string;
      academicLevel: AcademicProgramLevel;
      inputQuery?: string;
      noteId?: string;
      noteContext?: string;
    },
    actor: PharmacyActor
  ): Promise<{ title: string; markdown: string; items?: any[]; modelUsed: string }> {
    PharmacyNotesRepository.checkQuota(actor, 'ai_tool');

    // Special transparent Weak Topic Identifier backed by REAL quiz/flashcard telemetry
    if (params.toolType === 'weak-topic-identifier') {
      const progress = PharmacyNotesRepository.getLearningProgressSummary(actor);
      if (progress.weakTopics.length === 0 && progress.quizzesCompletedCount === 0 && progress.flashcardsReviewedCount === 0) {
        return {
          title: 'Weak Topic Identifier (Measured Learning Performance)',
          markdown:
            'No quiz attempts or flashcard reviews have been recorded yet for your account. Complete a practice quiz or flashcard review session so Weak Topic Identifier can pinpoint real low-accuracy subtopics.',
          items: [],
          modelUsed: 'measured-analytics',
        };
      }
      const lines = progress.weakTopics.map(
        (w, i) => `${i + 1}. **${w.topic}** (${w.subjectName}) — Accuracy: **${w.accuracyPercent}%** across ${w.attempts} check(s) (${w.reason})`
      );
      return {
        title: 'Weak Topic Identifier (Based on Your Quiz & Flashcard Performance)',
        markdown:
          lines.length > 0
            ? `### Topics Needing Targeted Revision\n\n${lines.join('\n')}`
            : `Your recorded quiz average is **${progress.averageQuizScorePercent}%** across ${progress.quizzesCompletedCount} quiz(zes) with no weak subtopics below 75%. Keep reviewing due flashcards!`,
        items: progress.weakTopics,
        modelUsed: 'measured-analytics',
      };
    }

    const featureKey: PharmacyPromptFeatureKey =
      params.toolType === 'numerical-solver' ? 'numerical_solver' : 'summary_study_tools';
    const promptCfg =
      PharmacyNotesRepository.getActivePromptForFeature(featureKey) ||
      PharmacyNotesRepository.getActivePromptForFeature('summary_study_tools');

    const userPrompt = promptCfg?.userPromptTemplate
      ? renderTemplate(promptCfg.userPromptTemplate, {
          toolType: params.toolType,
          topicName: params.topicName,
          subjectName: params.subjectName,
          academicLevel: params.academicLevel,
          inputQuery: params.inputQuery || '',
          context: (params.noteContext || '').slice(0, 4500),
        })
      : `Run study tool "${params.toolType}" on "${params.topicName}" (${params.subjectName}, ${params.academicLevel}). Query: ${params.inputQuery || ''}. Context:\n${params.noteContext || ''}\nReturn JSON { "title": "...", "markdown": "...", "items": [] }.`;

    const res = await this.invokeGemini({
      featureKey,
      systemInstruction:
        promptCfg?.systemInstruction ||
        'You are an expert pharmacy study coach. Return clean JSON { "title": "...", "markdown": "...", "items": [...] }.',
      userPrompt,
      jsonMode: true,
      modelOverride: promptCfg?.modelOverride,
      temperatureOverride: promptCfg?.temperatureOverride,
      actor,
      actionName: `study_tool_${params.toolType}`,
      noteId: params.noteId,
      subjectName: params.subjectName,
      topicName: params.topicName,
      academicLevel: params.academicLevel,
    });

    const parsed = safeParseJson<{ title?: string; markdown?: string; items?: any[] }>(res.text);
    return {
      title: parsed?.title || `${params.toolType.replace(/-/g, ' ').toUpperCase()} — ${params.topicName}`,
      markdown: parsed?.markdown || res.text,
      items: Array.isArray(parsed?.items) ? parsed!.items : [],
      modelUsed: res.modelUsed,
    };
  }

  // ====================================================
  // 5. DIAGRAMS, EDITABLE TABLES, 9-FORMAT QUIZ, SM-2 FLASHCARDS
  // ====================================================

  public async generateDiagramSpec(
    params: {
      topicName: string;
      subjectName: string;
      academicLevel: AcademicProgramLevel;
      diagramType: PharmacyDiagramType;
      context?: string;
      noteId?: string;
    },
    actor: PharmacyActor
  ): Promise<PharmacyNoteDiagram> {
    PharmacyNotesRepository.checkQuota(actor, 'ai_tool', 'allowDiagramsAndStructures');
    const promptCfg = PharmacyNotesRepository.getActivePromptForFeature('diagram_generation');
    const userPrompt = promptCfg?.userPromptTemplate
      ? renderTemplate(promptCfg.userPromptTemplate, {
          diagramType: params.diagramType,
          topicName: params.topicName,
          subjectName: params.subjectName,
          academicLevel: params.academicLevel,
          context: (params.context || '').slice(0, 3000),
        })
      : `Generate a ${params.diagramType} diagram for ${params.topicName}. Return JSON { title, caption, mermaidSyntax, nodes, edges, isConceptualIllustration }.`;

    const res = await this.invokeGemini({
      featureKey: 'diagram_generation',
      systemInstruction:
        promptCfg?.systemInstruction ||
        'Generate clean conceptual diagrams for pharmaceutical sciences. Always flag conceptual illustrations.',
      userPrompt,
      jsonMode: true,
      actor,
      actionName: 'generate_diagram',
      noteId: params.noteId,
      subjectName: params.subjectName,
      topicName: params.topicName,
      academicLevel: params.academicLevel,
    });

    const parsed = safeParseJson<any>(res.text) || {};
    return {
      id: `diag_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      figureNumber: 'Fig 1',
      diagramType: params.diagramType,
      title: parsed.title || `${params.topicName} — ${params.diagramType.replace(/-/g, ' ')}`,
      caption: parsed.caption || 'Conceptual schematic diagram generated for pharmacy study.',
      mermaidSyntax:
        parsed.mermaidSyntax ||
        `flowchart TD\n  A[${params.topicName}] --> B[Core Mechanism]\n  B --> C[Therapeutic / Quality Outcome]`,
      nodes: Array.isArray(parsed.nodes) ? parsed.nodes : [],
      edges: Array.isArray(parsed.edges) ? parsed.edges : [],
      isConceptualIllustration: parsed.isConceptualIllustration !== false,
      disclaimer: 'Conceptual educational illustration — verify apparatus/structural dimensions against official monographs.',
      createdAt: new Date().toISOString(),
    };
  }

  public async generateTableSpec(
    params: {
      topicName: string;
      focus: string;
      academicLevel: AcademicProgramLevel;
      context?: string;
      noteId?: string;
    },
    actor: PharmacyActor
  ): Promise<PharmacyNoteTable> {
    PharmacyNotesRepository.checkQuota(actor, 'ai_tool');
    const promptCfg = PharmacyNotesRepository.getActivePromptForFeature('table_generation');
    const userPrompt = promptCfg?.userPromptTemplate
      ? renderTemplate(promptCfg.userPromptTemplate, {
          topicName: params.topicName,
          focus: params.focus,
          academicLevel: params.academicLevel,
          context: (params.context || '').slice(0, 3000),
        })
      : `Generate academic comparison table for ${params.topicName} focusing on ${params.focus}.`;

    const res = await this.invokeGemini({
      featureKey: 'table_generation',
      systemInstruction:
        promptCfg?.systemInstruction ||
        'Generate structured academic pharmacy tables without fabricating unverified quantitative clinical outcomes.',
      userPrompt,
      jsonMode: true,
      actor,
      actionName: 'generate_table',
      noteId: params.noteId,
      topicName: params.topicName,
      academicLevel: params.academicLevel,
    });

    const parsed = safeParseJson<any>(res.text) || {};
    return {
      id: `tbl_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      tableNumber: 'Table 1',
      title: parsed.title || `Comparative Summary: ${params.topicName}`,
      caption: parsed.caption || '',
      headers: Array.isArray(parsed.headers) && parsed.headers.length ? parsed.headers : ['Parameter', 'Details'],
      rows: Array.isArray(parsed.rows) ? parsed.rows.map((r: any[]) => r.map((c) => String(c ?? ''))) : [],
      sourceNote: parsed.sourceNote || 'Educational study summary based on note context',
      isIllustrativeOrEstimated: Boolean(parsed.isIllustrativeOrEstimated),
      createdAt: new Date().toISOString(),
    };
  }

  public async generateQuestionsSet(
    params: {
      noteId?: string;
      topicName: string;
      subjectName: string;
      academicLevel: AcademicProgramLevel;
      formats: PharmacyQuestionFormat[];
      count: number;
      difficulty: 'Easy' | 'Medium' | 'Hard' | 'Mixed';
      context?: string;
      questionPaperText?: string;
    },
    actor: PharmacyActor
  ): Promise<PharmacyQuizSet> {
    PharmacyNotesRepository.checkQuota(actor, 'ai_tool', 'allowExamPrepGenerator');
    const promptCfg = PharmacyNotesRepository.getActivePromptForFeature('mcq_question_generation');
    const combinedCtx = [
      params.questionPaperText ? `QUESTION PAPER / EXAM TOPICS INPUT:\n${params.questionPaperText}` : '',
      params.context || '',
    ]
      .filter(Boolean)
      .join('\n\n')
      .slice(0, 5000);

    const userPrompt = promptCfg?.userPromptTemplate
      ? renderTemplate(promptCfg.userPromptTemplate, {
          count: Math.min(20, Math.max(1, params.count || 5)),
          formats: params.formats.join(', '),
          difficulty: params.difficulty,
          topicName: params.topicName,
          subjectName: params.subjectName,
          academicLevel: params.academicLevel,
          context: combinedCtx,
        })
      : `Generate ${params.count} practice questions (${params.formats.join(', ')}) for ${params.topicName}. Return JSON { "questions": [...] }.`;

    const res = await this.invokeGemini({
      featureKey: 'mcq_question_generation',
      systemInstruction:
        promptCfg?.systemInstruction ||
        'Generate original educational practice questions only. NEVER label AI questions as real previous-year exam questions.',
      userPrompt,
      jsonMode: true,
      actor,
      actionName: 'generate_questions',
      noteId: params.noteId,
      subjectName: params.subjectName,
      topicName: params.topicName,
      academicLevel: params.academicLevel,
    });

    const parsed = safeParseJson<{ questions?: any[] }>(res.text);
    const now = new Date().toISOString();
    const questions: PharmacyNoteQuestion[] = (parsed?.questions || []).map((q, idx) => ({
      id: `q_${Date.now()}_${idx}`,
      noteId: params.noteId,
      format: q.format || params.formats[0] || 'mcq',
      question: String(q.question || `Practice question ${idx + 1}`),
      options: Array.isArray(q.options) ? q.options : undefined,
      matchPairs: Array.isArray(q.matchPairs) ? q.matchPairs : undefined,
      correctAnswer: String(q.correctAnswer || ''),
      explanation: String(q.explanation || ''),
      stepByStepSolution: q.stepByStepSolution ? String(q.stepByStepSolution) : undefined,
      units: q.units ? String(q.units) : undefined,
      difficulty: q.difficulty || (params.difficulty === 'Mixed' ? 'Medium' : params.difficulty),
      topic: String(q.topic || params.topicName),
      subtopic: q.subtopic ? String(q.subtopic) : undefined,
      aiGeneratedPracticeOnly: true,
      createdAt: now,
    }));

    const quiz: PharmacyQuizSet = {
      id: `quiz_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      ownerId: actor.uid,
      noteId: params.noteId,
      title: `Practice Assessment: ${params.topicName}`,
      subjectName: params.subjectName,
      topicName: params.topicName,
      academicLevel: params.academicLevel,
      sourceLabel: params.questionPaperText
        ? 'AI-Generated Solutions & Practice Questions from Uploaded Question Paper'
        : 'AI-Generated Practice Set (Educational Study Aid)',
      questions,
      aiGeneratedPracticeOnly: true,
      createdAt: now,
    };

    return PharmacyNotesRepository.saveQuizSet(quiz);
  }

  public async generateFlashcardsDeck(
    params: {
      noteId?: string;
      topicName: string;
      subjectName: string;
      count: number;
      context?: string;
    },
    actor: PharmacyActor
  ): Promise<PharmacyFlashcard[]> {
    PharmacyNotesRepository.checkQuota(actor, 'ai_tool', 'allowFlashcardsSpacedRepetition');
    const promptCfg = PharmacyNotesRepository.getActivePromptForFeature('flashcard_generation');
    const sm2 = PharmacyNotesRepository.getAISettings().spacedRepetition;

    const userPrompt = promptCfg?.userPromptTemplate
      ? renderTemplate(promptCfg.userPromptTemplate, {
          count: Math.min(25, Math.max(2, params.count || 6)),
          topicName: params.topicName,
          subjectName: params.subjectName,
          context: (params.context || '').slice(0, 4500),
        })
      : `Create ${params.count} active recall flashcards for ${params.topicName}.`;

    const res = await this.invokeGemini({
      featureKey: 'flashcard_generation',
      systemInstruction: promptCfg?.systemInstruction || 'Create crisp, high-yield pharmacy active-recall flashcards.',
      userPrompt,
      jsonMode: true,
      actor,
      actionName: 'generate_flashcards',
      noteId: params.noteId,
      subjectName: params.subjectName,
      topicName: params.topicName,
    });

    const parsed = safeParseJson<{ flashcards?: any[] }>(res.text);
    const now = new Date().toISOString();
    const cards: PharmacyFlashcard[] = (parsed?.flashcards || []).map((fc, idx) => ({
      id: `fc_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 5)}`,
      ownerId: actor.uid,
      noteId: params.noteId,
      subjectName: params.subjectName,
      topicName: params.topicName,
      subtopic: fc.subtopic,
      front: String(fc.front || ''),
      back: String(fc.back || ''),
      memoryHook: fc.memoryHook,
      difficulty: fc.difficulty || 'Medium',
      isKnown: false,
      isDifficult: false,
      isSaved: true,
      easeFactor: sm2.defaultEaseFactor || 2.5,
      intervalDays: 0,
      repetitions: 0,
      masteryLevel: 0,
      nextReviewDate: now,
      lastReviewedAt: null,
      reviewCount: 0,
      correctCount: 0,
      reviewHistory: [],
      createdAt: now,
      updatedAt: now,
    }));

    return PharmacyNotesRepository.saveFlashcards(cards);
  }

  // ====================================================
  // 6. SYLLABUS FILE & IMAGE UPLOAD EXTRACTION
  // ====================================================

  public async extractSyllabusFromUpload(
    input: {
      fileName: string;
      mimeType?: string;
      contentBase64?: string;
      textContent?: string;
      courseName: string;
      academicLevel: AcademicProgramLevel;
    },
    actor: PharmacyActor
  ): Promise<{
    rawText: string;
    subjects: ExtractedSyllabusSubjectNode[];
    warnings: string[];
    sourceType: 'pdf' | 'docx' | 'txt' | 'image' | 'manual';
  }> {
    PharmacyNotesRepository.checkQuota(actor, 'upload_syllabus', 'allowSyllabusExtraction');

    const lower = (input.fileName || '').toLowerCase();
    const isImage =
      Boolean(input.mimeType?.startsWith('image/')) ||
      /\.(png|jpg|jpeg|webp)$/i.test(lower);
    const sourceType: 'pdf' | 'docx' | 'txt' | 'image' | 'manual' = isImage
      ? 'image'
      : lower.endsWith('.pdf')
      ? 'pdf'
      : lower.endsWith('.docx')
      ? 'docx'
      : input.contentBase64 || input.fileName
      ? 'txt'
      : 'manual';

    let rawText = input.textContent || '';
    const warnings: string[] = [];

    if (!isImage && (input.contentBase64 || lower.endsWith('.pdf') || lower.endsWith('.docx'))) {
      const imported = await DocumentExportImportService.importUploadedFile({
        fileName: input.fileName || 'syllabus.txt',
        mimeType: input.mimeType,
        contentBase64: input.contentBase64,
        textContent: input.textContent,
        ownerId: actor.uid,
      });
      rawText = imported.rawText || rawText;
      warnings.push(...imported.warnings);
    }

    if (!isImage && !rawText.trim()) {
      throw new Error('Could not extract readable text from the uploaded syllabus file. If this is a scanned document, upload it as an image (PNG/JPG) or paste syllabus text.');
    }

    const promptCfg = PharmacyNotesRepository.getActivePromptForFeature('syllabus_extraction');
    const userPrompt = isImage
      ? `Extract ALL Subjects, Units, and Topics/Subtopics visible in this pharmacy syllabus image for ${input.courseName} (${input.academicLevel}). Preserve real hierarchy and return ONLY JSON: { "rawText": "...", "subjects": [{ "subjectCode": "...", "subjectName": "...", "semesterOrYear": "...", "units": [{ "unitNumber": 1, "unitTitle": "...", "hours": 10, "topics": [{ "topicName": "...", "subtopics": ["..."] }] }] }] }`
      : promptCfg?.userPromptTemplate
      ? renderTemplate(promptCfg.userPromptTemplate, {
          courseName: input.courseName,
          academicLevel: input.academicLevel,
          rawText: rawText.slice(0, 18000),
        })
      : `Extract structured syllabus JSON from:\n${rawText.slice(0, 18000)}`;

    const res = await this.invokeGemini({
      featureKey: 'syllabus_extraction',
      systemInstruction:
        promptCfg?.systemInstruction ||
        'Extract ONLY subjects, units, and topics genuinely present in the supplied document. Never hallucinate syllabus topics.',
      userPrompt,
      jsonMode: true,
      inlineImage:
        isImage && input.contentBase64
          ? { mimeType: input.mimeType || 'image/png', dataBase64: input.contentBase64 }
          : undefined,
      actor,
      actionName: 'extract_syllabus',
      subjectName: input.courseName,
      academicLevel: input.academicLevel,
    });

    const parsed = safeParseJson<{ rawText?: string; subjects?: any[] }>(res.text);
    const extractedSubjects: ExtractedSyllabusSubjectNode[] = (parsed?.subjects || []).map((subj, sIdx) => ({
      id: `esubj_${Date.now()}_${sIdx}`,
      subjectCode: subj.subjectCode || '',
      subjectName: String(subj.subjectName || `Subject ${sIdx + 1}`),
      semesterOrYear: subj.semesterOrYear || '',
      units: (subj.units || []).map((u: any, uIdx: number) => ({
        id: `eunit_${Date.now()}_${sIdx}_${uIdx}`,
        unitNumber: Number(u.unitNumber || uIdx + 1),
        unitTitle: String(u.unitTitle || `Unit ${uIdx + 1}`),
        hours: u.hours ? Number(u.hours) : undefined,
        topics: (u.topics || []).map((t: any, tIdx: number) => ({
          id: `etop_${Date.now()}_${sIdx}_${uIdx}_${tIdx}`,
          topicName: typeof t === 'string' ? t : String(t.topicName || `Topic ${tIdx + 1}`),
          subtopics: Array.isArray(t?.subtopics) ? t.subtopics.map(String) : [],
          learningObjectives: Array.isArray(t?.learningObjectives) ? t.learningObjectives.map(String) : undefined,
        })),
      })),
    }));

    return {
      rawText: rawText || parsed?.rawText || '',
      subjects: extractedSubjects,
      warnings,
      sourceType,
    };
  }

  // ====================================================
  // 7. SCIENTIFIC QUALITY AUDIT & REAL OOXML EXPORT
  // ====================================================

  public async auditNoteQuality(note: GeneratedPharmacyNote, actor: PharmacyActor): Promise<NoteQualityAudit> {
    const sections = note.sections || [];
    const expectedCount = note.includedSections?.length || sections.length;
    const hasMissingSections = expectedCount > 0 && sections.length < expectedCount;
    const missingConcepts: string[] = [];

    // Deterministic repetition check across sections
    const sentenceFreq = new Map<string, number>();
    let totalSentences = 0;
    let repeatedSentences = 0;
    for (const s of sections) {
      const sents = (s.content || '').split(/[.!?]\s+/).filter((x) => x.trim().length > 30);
      for (const sent of sents) {
        totalSentences++;
        const key = sent.trim().toLowerCase().slice(0, 90);
        const cnt = (sentenceFreq.get(key) || 0) + 1;
        sentenceFreq.set(key, cnt);
        if (cnt > 1) repeatedSentences++;
      }
    }
    const repetitiveScore = totalSentences > 0 ? Math.min(100, Math.round((repeatedSentences / totalSentences) * 100)) : 0;

    const sourceStatus: NoteQualityAudit['sourceAvailabilityStatus'] =
      note.verifiedSources.length === 0
        ? 'no-external-sources'
        : note.verifiedSources.some((s) => s.evidenceBasis === 'full_text')
        ? 'sources-attached'
        : 'abstract-only-sources';

    const unverifiedCount = (note.informationSourcesAudit || []).filter(
      (c) => c.verificationLevel === 'unverified' || c.classification === 'Unverified — Needs Confirmation'
    ).length;

    let relevanceScore = hasMissingSections ? 76 : 93;
    let organizationScore = sections.length >= 4 ? 94 : 80;
    let terminologyScore = 92;
    let internalConsistencyPassed = true;
    let unitConsistencyPassed = true;
    const auditNotes: string[] = [
      sourceStatus === 'abstract-only-sources'
        ? 'External journal references were verified from PubMed/Europe PMC abstracts & bibliographic metadata (full-text paywalled).'
        : sourceStatus === 'no-external-sources'
        ? 'No external online literature records attached; verify quantitative monographs against official IP/USP compendia.'
        : 'Verified literature records and/or PubChem chemical data attached.',
    ];

    // Optional AI quality verification pass if Gemini is configured
    if (IntegrationConfigService.isGeminiAvailable() && sections.length > 0) {
      try {
        const promptCfg = PharmacyNotesRepository.getActivePromptForFeature('quality_audit');
        const snippet = sections.map((s) => `${s.title}: ${s.content.slice(0, 280)}`).join('\n');
        const userPrompt = promptCfg?.userPromptTemplate
          ? renderTemplate(promptCfg.userPromptTemplate, {
              academicLevel: note.academicLevel,
              topicName: note.topicName,
              context: snippet.slice(0, 3500),
              sourcesCount: note.verifiedSources.length,
            })
          : `Audit study note "${note.topicName}" (${note.academicLevel}). Return JSON audit scores.`;

        const res = await this.invokeGemini({
          featureKey: 'quality_audit',
          systemInstruction: promptCfg?.systemInstruction || 'Audit pharmacy study notes strictly.',
          userPrompt,
          jsonMode: true,
          actor,
          actionName: 'quality_audit',
          noteId: note.id,
          subjectName: note.subjectName,
          topicName: note.topicName,
          academicLevel: note.academicLevel,
        });
        const parsed = safeParseJson<any>(res.text);
        if (parsed) {
          if (typeof parsed.relevanceScore === 'number') relevanceScore = parsed.relevanceScore;
          if (typeof parsed.organizationScore === 'number') organizationScore = parsed.organizationScore;
          if (typeof parsed.terminologyScore === 'number') terminologyScore = parsed.terminologyScore;
          if (typeof parsed.internalConsistencyPassed === 'boolean') internalConsistencyPassed = parsed.internalConsistencyPassed;
          if (typeof parsed.unitConsistencyPassed === 'boolean') unitConsistencyPassed = parsed.unitConsistencyPassed;
          if (Array.isArray(parsed.missingConcepts)) missingConcepts.push(...parsed.missingConcepts.map(String));
          if (Array.isArray(parsed.auditNotes)) auditNotes.push(...parsed.auditNotes.map(String));
        }
      } catch {
        // Fallback to deterministic metrics cleanly
      }
    }

    return {
      hasMissingSections,
      repetitiveScore,
      complexityFit: `Calibrated for ${note.courseName} (${note.academicLevel})`,
      unsupportedClaimsCount: unverifiedCount,
      passedChecks: !hasMissingSections && unverifiedCount === 0 && repetitiveScore < 20,
      relevanceScore,
      organizationScore,
      terminologyScore,
      internalConsistencyPassed,
      unitConsistencyPassed,
      missingConcepts,
      sourceAvailabilityStatus: sourceStatus,
      disclaimerNotice: EDUCATIONAL_DISCLAIMER_TEXT,
      regulatoryJurisdictionNote: `${note.universityBoardName} · ${note.regulationName}`,
      auditNotes,
      auditedAt: new Date().toISOString(),
    };
  }

  public async exportPharmacyNote(
    note: GeneratedPharmacyNote,
    format: 'docx' | 'html' | 'md' | 'txt'
  ): Promise<{ fileName: string; mimeType: string; contentBase64?: string; textContent?: string }> {
    const sections = (note.sections || []).map((s, idx) => {
      const attachedVisuals: any[] = [];
      if (idx === (note.sections.length - 1) && note.tables?.length) {
        for (const t of note.tables) {
          attachedVisuals.push({
            id: t.id,
            type: 'table',
            title: t.title,
            caption: t.caption || t.sourceNote || '',
            figureNumber: t.tableNumber,
            origin: 'ai-generated',
            tableHeaders: t.headers,
            tableRows: t.rows,
          });
        }
      }
      return {
        id: s.id,
        title: s.title,
        content: s.content,
        htmlContent: s.htmlContent,
        order: s.order ?? idx + 1,
        originType: (s.isAiGenerated ? 'ai-generated' : 'user-provided') as any,
        status: 'complete' as any,
        enabled: true,
        wordCount: (s.content || '').split(/\s+/).filter(Boolean).length,
        visuals: attachedVisuals,
      };
    });

    if (note.userPersonalNotes?.trim()) {
      sections.push({
        id: 'sec_personal_notes',
        title: 'Personal Study Annotations & Highlights',
        content: note.userPersonalNotes,
        htmlContent: undefined,
        order: sections.length + 1,
        originType: 'user-provided',
        status: 'complete',
        enabled: true,
        wordCount: note.userPersonalNotes.split(/\s+/).filter(Boolean).length,
        visuals: [],
      });
    }

    sections.push({
      id: 'sec_disclaimer',
      title: 'Scientific Verification & Educational Notice',
      content: `${EDUCATIONAL_DISCLAIMER_TEXT}\n\nOrigin: ${note.originType || 'ai-generated'} | Sources attached: ${note.verifiedSources.length}`,
      htmlContent: undefined,
      order: sections.length + 1,
      originType: 'ai-generated',
      status: 'complete',
      enabled: true,
      wordCount: 40,
      visuals: [],
    });

    const rxDoc: RxDocument = {
      id: note.id,
      userId: note.ownerId,
      ownerId: note.ownerId,
      title: note.title,
      subtitle: `${note.courseName} · ${note.subjectName} (${note.subjectCode}) · ${note.regulationName}`,
      docCategory: 'academic',
      docType: 'study-notes',
      topic: note.topicName,
      subject: note.subjectName,
      keywords: [note.subjectCode, note.topicName, ...(note.tags || [])].filter(Boolean),
      languageLevel: 'standard',
      explanationStyle: 'detailed',
      citationStyle: 'Vancouver',
      visualOptions: ['diagrams', 'molecules', 'tables'],
      lengthOption: 'detailed',
      targetWords: note.wordCount,
      targetPages: Math.max(1, Math.ceil((note.wordCount || 400) / 350)),
      targetSlides: 0,
      status: 'completed',
      sections,
      rawMarkdownContent: sections.map((s) => `## ${s.title}\n\n${s.content}`).join('\n\n'),
      visuals: [],
      pricingBreakdown: {
        docType: 'study-notes',
        pagesCount: Math.max(1, Math.ceil((note.wordCount || 400) / 350)),
        wordsCount: note.wordCount,
        slidesCount: 0,
        basePrice: 0,
        visualCharges: 0,
        visualDetails: [],
        aiFeatureCharges: 0,
        aiFeatureDetails: [],
        couponDiscount: 0,
        subtotal: 0,
        taxAmount: 0,
        finalPriceINR: 0,
        equivalentUSD: 0,
        currency: 'USD',
        isCoveredByMembership: true,
      },
      paymentStatus: 'membership-unlocked',
      references: (note.verifiedSources || []).map((src, idx) => ({
        id: src.id || `ref_${idx}`,
        ownerId: note.ownerId,
        citationKey: `[${idx + 1}]`,
        type: 'journal-article' as const,
        title: src.title,
        authors: src.authorOrOrg ? [src.authorOrOrg] : ['RxScholar Source'],
        journal: src.publicationOrDb,
        year: Number(src.yearOrDate) || new Date().getFullYear(),
        doi: src.doi,
        pmid: src.pmid,
        url: src.url,
        tags: [],
        verificationStatus: src.pmid
          ? ('verified-pubmed' as const)
          : src.doi
          ? ('verified-crossref' as const)
          : ('user-entered' as const),
        missingFields: [],
        attachedSectionIds: [],
        sourceOrigin: src.pmid ? ('pubmed' as const) : ('manual' as const),
        createdAt: note.createdAt,
        updatedAt: note.updatedAt,
      })),
      metadata: {
        authors: [`${note.courseName} Study Studio (${note.originType || 'AI-Generated'})`],
        affiliation: `${note.universityBoardName} — ${note.semesterName}`,
        headerText: `${note.subjectCode} · ${note.topicName}`.slice(0, 60),
        footerText: 'RxScholar AI Pharmacy Notes · Educational Use Only',
        showPageNumbers: true,
        showToc: true,
        customFields: {
          keywords: [note.subjectCode, note.topicName, ...(note.tags || [])].filter(Boolean).join(', '),
          abstract: `Structured pharmacy study notes on ${note.topicName}.`,
        },
      },
      createdAt: note.createdAt,
      updatedAt: note.updatedAt,
    };

    return await DocumentExportImportService.exportDocument(rxDoc, format);
  }
}

export const PharmacyNotesEngine = new PharmacyNotesEngineClass();
