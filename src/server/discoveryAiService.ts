import { createHash } from 'node:crypto';
import { IntegrationConfigService, validateHttpsUrl } from './integrationConfigService';
import { DiscoveryScientificService, analyzeProteinSequence } from './discoveryScientificService';
import { DiscoveryAiRepository } from './discoveryAiRepository';
import { DuplicateDetectionService } from './duplicateDetectionService';
import type {
  DiscoveryAgentMessage,
  DiscoveryAgentSession,
  DiscoveryComputeProviderId,
  DiscoveryJobRecord,
  DiscoveryReport,
  DiscoveryToolStatus,
  DiscoveryWorkflow,
  DiscoveryWorkflowRun,
  WorkflowNodeRunState,
} from '../types/discoveryAi';

const TOOL_CATALOG: Array<{
  providerId: DiscoveryComputeProviderId;
  name: string;
  tools: string[];
  category: string;
  description: string;
  defaultVersion: string;
  setupInstructions: string;
  documentationUrl: string;
}> = [
  {
    providerId: 'structure_prediction_engine',
    name: 'Protein Structure Prediction',
    tools: ['AlphaFold', 'OpenFold', 'Chai-1', 'ESMFold'],
    category: 'Structural Biology',
    description: 'Predict 3D protein coordinates (PDB/mmCIF) and pLDDT confidence from amino acid sequences. Pre-computed AlphaFold DB entries remain retrievable without a GPU worker.',
    defaultVersion: 'external-worker',
    setupInstructions: 'Deploy a GPU-backed AlphaFold/OpenFold/Chai-1/ESMFold FastAPI worker and configure its HTTPS endpoint URL and API key under Admin Panel → API & AI Integrations → structure_prediction_engine.',
    documentationUrl: 'https://github.com/google-deepmind/alphafold',
  },
  {
    providerId: 'pocket_detection_engine',
    name: 'Binding Pocket Detection',
    tools: ['fpocket', 'P2Rank'],
    category: 'Structural Biology',
    description: 'Detect candidate binding cavities, pocket centers, volumes, surface areas, and druggability scores from experimental or predicted PDB files.',
    defaultVersion: 'fpocket / P2Rank worker',
    setupInstructions: 'Configure an HTTPS worker running fpocket or P2Rank under Admin Panel → API & AI Integrations → pocket_detection_engine.',
    documentationUrl: 'https://github.com/Discngine/fpocket',
  },
  {
    providerId: 'docking_engine',
    name: 'Molecular Docking Engine',
    tools: ['AutoDock Vina', 'GNINA', 'Uni-Dock', 'RDKit'],
    category: 'Docking & Scoring',
    description: 'Prepare receptor/ligand structures and compute docked binding poses, scores, and residue-level interactions.',
    defaultVersion: 'AutoDock Vina / GNINA worker',
    setupInstructions: 'Configure a backend HTTPS docking worker (AutoDock Vina, GNINA, or Uni-Dock + RDKit) under Admin Panel → API & AI Integrations → docking_engine.',
    documentationUrl: 'https://autodock-vina.readthedocs.io/',
  },
  {
    providerId: 'virtual_screening_engine',
    name: 'Virtual Screening Cluster',
    tools: ['Uni-Dock', 'AutoDock Vina', 'RDKit'],
    category: 'Screening',
    description: 'Run asynchronous queued docking campaigns across compound libraries with score ranking and shortlist export.',
    defaultVersion: 'queue-worker',
    setupInstructions: 'Configure an asynchronous HTS/virtual-screening worker endpoint under Admin Panel → API & AI Integrations → virtual_screening_engine.',
    documentationUrl: 'https://github.com/dptech-corp/Uni-Dock',
  },
  {
    providerId: 'admet_engine',
    name: 'ADMET & Toxicity Prediction',
    tools: ['ADMETlab', 'SwissADME-compatible', 'PK/Tox QSAR'],
    category: 'ADMET / Toxicology',
    description: 'Predict absorption, distribution, metabolism, excretion, and toxicity endpoints (GI absorption, BBB, CYP450, hERG, Ames, DILI) from SMILES.',
    defaultVersion: 'admet-worker',
    setupInstructions: 'Configure a licensed ADMET/toxicity REST worker under Admin Panel → API & AI Integrations → admet_engine.',
    documentationUrl: 'https://admetlab3.scbdd.com/',
  },
  {
    providerId: 'md_engine',
    name: 'Molecular Dynamics Engine',
    tools: ['OpenMM', 'GROMACS', 'AMBER'],
    category: 'Dynamics',
    description: 'Run solvated protein–ligand molecular dynamics simulations and extract RMSD, RMSF, radius of gyration, H-bonds, and MM-PBSA/GBSA traces.',
    defaultVersion: 'gpu-md-worker',
    setupInstructions: 'Configure a GPU-enabled OpenMM/GROMACS/AMBER worker queue endpoint under Admin Panel → API & AI Integrations → md_engine.',
    documentationUrl: 'https://openmm.org/',
  },
  {
    providerId: 'lead_optimization_engine',
    name: 'RDKit Lead Optimization Worker',
    tools: ['RDKit', 'Free-Wilson / MMP'],
    category: 'Medicinal Chemistry',
    description: 'Generate validated chemical analogues, conformers, exact descriptors, synthetic accessibility (SA), and matched molecular pair analyses.',
    defaultVersion: 'rdkit-worker',
    setupInstructions: 'Configure an RDKit Python microservice endpoint under Admin Panel → API & AI Integrations → lead_optimization_engine.',
    documentationUrl: 'https://www.rdkit.org/',
  },
  {
    providerId: 'blast_engine',
    name: 'Sequence Similarity (BLAST)',
    tools: ['NCBI BLAST+', 'DIAMOND'],
    category: 'Bioinformatics',
    description: 'Perform remote protein/nucleotide homology alignments (BLASTp/BLASTn) with E-value and percent identity matrices.',
    defaultVersion: 'blast-worker',
    setupInstructions: 'Configure a BLAST+ API worker endpoint under Admin Panel → API & AI Integrations → blast_engine.',
    documentationUrl: 'https://blast.ncbi.nlm.nih.gov/',
  },
];

function sha256(text: string): string {
  return createHash('sha256').update(text).digest('hex');
}

export class DiscoveryAiServiceClass {
  // ====================================================
  // 1. HONEST TOOL & PROVIDER STATUS MATRIX
  // ====================================================
  public getToolsStatus(): DiscoveryToolStatus[] {
    const settings = DiscoveryAiRepository.getSettings();
    return TOOL_CATALOG.map((meta) => {
      const rt = IntegrationConfigService.getRuntimeConfig(meta.providerId);
      const endpoint = rt.publicConfig.endpoint?.trim() || '';
      let endpointValid = false;
      if (endpoint) {
        try {
          validateHttpsUrl(endpoint);
          endpointValid = true;
        } catch {
          endpointValid = false;
        }
      }
      return {
        providerId: meta.providerId,
        name: meta.name,
        tools: meta.tools,
        category: meta.category,
        description: meta.description,
        configured: Boolean(rt.isEnabled && endpointValid),
        enabled: Boolean(rt.isEnabled),
        endpointConfigured: endpointValid,
        version: rt.publicConfig.modelName || meta.defaultVersion,
        tierAccess: settings.toolTierAccess[meta.providerId] || 'pro',
        setupInstructions: meta.setupInstructions,
        documentationUrl: meta.documentationUrl,
      };
    });
  }

  public async testToolProvider(providerId: DiscoveryComputeProviderId): Promise<{ ok: boolean; status: string; message: string }> {
    const rt = IntegrationConfigService.getRuntimeConfig(providerId);
    const endpoint = rt.publicConfig.endpoint?.trim();
    if (!rt.isEnabled || !endpoint) {
      return {
        ok: false,
        status: 'configuration_required',
        message: 'Compute provider not configured. Add an HTTPS endpoint and enable it in Admin Panel → API & AI Integrations.',
      };
    }
    const parsed = validateHttpsUrl(endpoint);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    try {
      const res = await fetch(parsed.toString(), {
        method: 'GET',
        signal: controller.signal,
        headers: rt.secrets.apiKey ? { Authorization: `Bearer ${rt.secrets.apiKey}` } : {},
      });
      return {
        ok: res.ok,
        status: res.ok ? 'reachable' : `http_${res.status}`,
        message: res.ok
          ? `Provider responded with HTTP ${res.status}.`
          : `Provider reachable but returned HTTP ${res.status}. Check worker /health route or credentials.`,
      };
    } catch (e: any) {
      return {
        ok: false,
        status: 'unreachable',
        message: `Connection failed: ${e?.message || 'timeout or DNS error'}.`,
      };
    } finally {
      clearTimeout(timer);
    }
  }

  // ====================================================
  // 2. HONEST ASYNCHRONOUS COMPUTE JOB DISPATCHER
  // ====================================================
  public async dispatchComputeJob(params: {
    userId: string;
    projectId?: string;
    providerId: DiscoveryComputeProviderId;
    jobType: DiscoveryJobRecord['jobType'];
    title: string;
    inputSummary: Record<string, unknown>;
    parameters: Record<string, unknown>;
    idempotencyKey?: string;
  }): Promise<DiscoveryJobRecord> {
    if (params.idempotencyKey) {
      const existing = DiscoveryAiRepository.findJobByIdempotencyKey(params.userId, params.idempotencyKey);
      if (existing) return existing;
    }

    const meta = TOOL_CATALOG.find((t) => t.providerId === params.providerId);
    const rt = IntegrationConfigService.getRuntimeConfig(params.providerId);
    const endpoint = rt.publicConfig.endpoint?.trim() || '';
    const now = new Date().toISOString();

    let validEndpoint: URL | null = null;
    if (rt.isEnabled && endpoint) {
      try {
        validEndpoint = validateHttpsUrl(endpoint);
      } catch {
        validEndpoint = null;
      }
    }

    // HONEST GATE: Never fabricate docking scores, binding pockets, ADMET toxicity, or MD trajectories!
    if (!validEndpoint) {
      const job: DiscoveryJobRecord = {
        id: `djob_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        idempotencyKey: params.idempotencyKey,
        userId: params.userId,
        projectId: params.projectId,
        providerId: params.providerId,
        jobType: params.jobType,
        title: params.title,
        status: 'configuration_required',
        progressPct: 0,
        inputSummary: params.inputSummary,
        parameters: params.parameters,
        toolName: meta?.name || params.providerId,
        toolVersion: meta?.defaultVersion || 'external-worker',
        errorCode: 'PROVIDER_NOT_CONFIGURED',
        errorMessage: 'Compute provider not configured. Configure a supported provider in Admin Panel.',
        setupInstructions: meta?.setupInstructions || 'Add an HTTPS worker endpoint in Admin Panel → API & AI Integrations.',
        quotaCharged: false,
        provenance: {
          userId: params.userId,
          projectId: params.projectId,
          inputIdentifiers: Object.values(params.inputSummary).filter((v): v is string => typeof v === 'string').slice(0, 6),
          sourceDatabase: 'External Compute Worker',
          toolName: meta?.name || params.providerId,
          toolVersion: meta?.defaultVersion || 'external-worker',
          parameters: params.parameters,
          executedAt: now,
          status: 'configuration_required',
          warnings: ['Job was NOT simulated. Real scientific output requires a configured external compute worker.'],
        },
        createdAt: now,
        updatedAt: now,
      };
      return DiscoveryAiRepository.saveJob(job);
    }

    // Check monthly quota only when a real worker call will be attempted
    const settings = DiscoveryAiRepository.getSettings();
    const usedThisMonth = DiscoveryAiRepository.countMonthlyJobs(params.userId);
    if (usedThisMonth >= settings.proTierMonthlyJobs) {
      throw new Error(`Monthly Discovery AI compute quota reached (${settings.proTierMonthlyJobs} jobs). Contact admin to raise quota.`);
    }

    const job: DiscoveryJobRecord = {
      id: `djob_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      idempotencyKey: params.idempotencyKey,
      userId: params.userId,
      projectId: params.projectId,
      providerId: params.providerId,
      jobType: params.jobType,
      title: params.title,
      status: 'running',
      progressPct: 10,
      inputSummary: params.inputSummary,
      parameters: params.parameters,
      toolName: meta?.name || params.providerId,
      toolVersion: rt.publicConfig.modelName || meta?.defaultVersion || 'external-worker',
      quotaCharged: true,
      provenance: {
        userId: params.userId,
        projectId: params.projectId,
        inputIdentifiers: Object.values(params.inputSummary).filter((v): v is string => typeof v === 'string').slice(0, 6),
        sourceDatabase: validEndpoint.hostname,
        toolName: meta?.name || params.providerId,
        toolVersion: rt.publicConfig.modelName || meta?.defaultVersion || 'external-worker',
        parameters: params.parameters,
        executedAt: now,
        status: 'running',
      },
      createdAt: now,
      updatedAt: now,
    };
    DiscoveryAiRepository.saveJob(job);

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), Math.min(30_000, settings.defaultJobTimeoutSec * 1000));
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (rt.secrets.apiKey) headers.Authorization = `Bearer ${rt.secrets.apiKey}`;
      const res = await fetch(validEndpoint.toString(), {
        method: 'POST',
        signal: controller.signal,
        headers,
        body: JSON.stringify({
          jobId: job.id,
          jobType: params.jobType,
          input: params.inputSummary,
          parameters: params.parameters,
        }),
      });
      if (!res.ok) {
        const bodyText = await res.text().catch(() => '');
        job.status = 'failed';
        job.errorCode = `HTTP_${res.status}`;
        job.errorMessage = `Compute worker returned HTTP ${res.status}: ${bodyText.slice(0, 300)}`;
        job.provenance.status = 'failed';
      } else {
        const data: any = await res.json();
        job.externalJobId = data.externalJobId || data.job_id;
        job.outputSummary = data.results || data;
        job.status = data.status === 'queued' || data.status === 'running' ? data.status : 'completed';
        job.progressPct = job.status === 'completed' ? 100 : 25;
        if (job.status === 'completed') job.completedAt = new Date().toISOString();
        job.provenance.status = job.status;
      }
    } catch (e: any) {
      job.status = 'failed';
      job.errorCode = 'WORKER_REQUEST_FAILED';
      job.errorMessage = e?.message || 'Worker request failed or timed out.';
      job.provenance.status = 'failed';
    } finally {
      clearTimeout(timer);
      job.updatedAt = new Date().toISOString();
      DiscoveryAiRepository.saveJob(job);
    }

    return job;
  }

  // ====================================================
  // 3. RXSCHOLAR DISCOVERY AGENT (GEMINI INTERACTIONS API + LIVE DB GROUNDING)
  // ====================================================
  public async runDiscoveryAgent(params: {
    userId: string;
    sessionId?: string;
    projectId?: string;
    message: string;
    targetHint?: string;
    compoundHint?: string;
  }): Promise<{ session: DiscoveryAgentSession; reply: DiscoveryAgentMessage }> {
    const prompt = String(params.message || '').trim();
    if (!prompt) throw new Error('Enter a research objective or question for the Discovery Agent.');

    const settings = DiscoveryAiRepository.getSettings();
    let session = params.sessionId ? DiscoveryAiRepository.getAgentSession(params.userId, params.sessionId) : undefined;
    const now = new Date().toISOString();
    if (!session) {
      session = {
        id: `dags_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        userId: params.userId,
        projectId: params.projectId,
        title: prompt.slice(0, 64),
        targetName: params.targetHint,
        messages: [],
        createdAt: now,
        updatedAt: now,
      };
    }

    session.messages.push({
      id: `msg_${Date.now()}_u`,
      role: 'user',
      text: prompt,
      timestamp: now,
    });

    // Step 1: Retrieve real scientific grounding from connected public APIs (fast, parallel, fault-tolerant)
    const citations: NonNullable<DiscoveryAgentMessage['citations']> = [];
    const groundingFacts: string[] = [];

    const searchTarget = params.targetHint?.trim() || extractLikelyTarget(prompt);
    const searchCompound = params.compoundHint?.trim();

    const [litRes, protRes, cmpRes] = await Promise.allSettled([
      DiscoveryScientificService.searchLiterature(searchTarget ? `${searchTarget} ${prompt.slice(0, 50)}` : prompt.slice(0, 70), 4),
      searchTarget ? DiscoveryScientificService.lookupProteinFull(searchTarget, params.userId, params.projectId) : Promise.resolve(null),
      searchCompound ? DiscoveryScientificService.lookupCompoundFull(searchCompound, params.userId, params.projectId) : Promise.resolve(null),
    ]);

    if (protRes.status === 'fulfilled' && protRes.value?.protein) {
      const p = protRes.value.protein;
      session.targetName = p.geneName || p.uniprotAccession;
      session.organism = p.organism;
      groundingFacts.push(
        `RETRIEVED PROTEIN (UniProt ${p.uniprotAccession}): ${p.proteinName} (${p.organism}), ${p.sequenceLength} aa, MW ${p.analysis.molecularWeightKDa} kDa, pI ${p.analysis.isoelectricPoint}. PDB structures: ${p.pdbIds.slice(0, 6).join(', ') || 'none'}. AlphaFold: ${p.alphaFoldId || 'none'}. Function: ${p.functionSummary.slice(0, 400)}`
      );
      citations.push({
        title: `${p.proteinName} (${p.uniprotAccession})`,
        source: 'UniProt',
        identifier: p.uniprotAccession,
        url: `https://www.uniprot.org/uniprotkb/${p.uniprotAccession}`,
      });
    }

    if (cmpRes.status === 'fulfilled' && cmpRes.value?.compound) {
      const c = cmpRes.value.compound;
      groundingFacts.push(
        `RETRIEVED COMPOUND (${c.sourceDatabase}): ${c.name}, CID=${c.pubchemCid || 'n/a'}, ChEMBL=${c.chemblId || 'n/a'}, MW=${c.descriptors.molecularWeight} Da, XLogP=${c.descriptors.xlogP ?? 'n/a'}, Lipinski violations=${c.descriptors.lipinskiViolations}, Bioactivity assays retrieved=${c.bioactivityAssays.length}.`
      );
      if (c.sourceUrl) {
        citations.push({
          title: c.name,
          source: c.sourceDatabase,
          identifier: c.chemblId || (c.pubchemCid ? `CID:${c.pubchemCid}` : c.name),
          url: c.sourceUrl,
        });
      }
    }

    if (litRes.status === 'fulfilled' && Array.isArray(litRes.value?.records)) {
      for (const art of litRes.value.records.slice(0, 5)) {
        groundingFacts.push(`LITERATURE [${art.source}]: "${art.title}" (${art.publicationYear || 'n/d'}) ${art.doi ? `DOI:${art.doi}` : art.pmid ? `PMID:${art.pmid}` : ''}`);
        citations.push({
          title: art.title,
          source: art.source,
          identifier: art.doi || art.pmid || art.id,
          url: art.doi
            ? `https://doi.org/${art.doi}`
            : art.pmid
            ? `https://pubmed.ncbi.nlm.nih.gov/${art.pmid}/`
            : art.pdfUrl,
        });
      }
    }

    const toolStatuses = this.getToolsStatus();
    const configuredTools = toolStatuses.filter((t) => t.configured).map((t) => t.name);
    const unconfiguredTools = toolStatuses.filter((t) => !t.configured).map((t) => t.name);

    // Step 2: Call Gemini Interactions API (strictly server-side, NO fake fallback)
    const client = IntegrationConfigService.getGeminiClient();
    const geminiCfg = IntegrationConfigService.getGeminiRuntimeConfig();
    const activeModel = geminiCfg.modelName || settings.defaultAgentModel || 'gemini-4-hydrogen';

    const agentSchema = {
      type: 'object',
      properties: {
        summary: { type: 'string' },
        identifiedTarget: { type: 'string' },
        identifiedDisease: { type: 'string' },
        identifiedOrganism: { type: 'string' },
        compoundClass: { type: 'string' },
        clarificationQuestions: { type: 'array', items: { type: 'string' } },
        evidenceItems: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              category: {
                type: 'string',
                enum: ['ai_suggestion', 'retrieved_evidence', 'computational_prediction', 'experimental_finding'],
              },
              title: { type: 'string' },
              detail: { type: 'string' },
              sourceName: { type: 'string' },
              identifier: { type: 'string' },
            },
            required: ['category', 'title', 'detail'],
          },
        },
        workflowRecommendation: {
          type: 'object',
          properties: {
            name: { type: 'string' },
            description: { type: 'string' },
            steps: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  type: {
                    type: 'string',
                    enum: [
                      'research_question',
                      'target_search',
                      'protein_retrieval',
                      'sequence_analysis',
                      'structure_prediction',
                      'pocket_detection',
                      'ligand_retrieval',
                      'compound_preparation',
                      'molecular_docking',
                      'virtual_screening',
                      'admet_prediction',
                      'molecular_dynamics',
                      'compound_ranking',
                      'literature_analysis',
                      'report_generation',
                    ],
                  },
                  label: { type: 'string' },
                  rationale: { type: 'string' },
                },
                required: ['type', 'label', 'rationale'],
              },
            },
          },
          required: ['name', 'description', 'steps'],
        },
      },
      required: ['summary', 'clarificationQuestions', 'evidenceItems', 'workflowRecommendation'],
    };

    const userInput = [
      `USER RESEARCH OBJECTIVE:\n${prompt}`,
      `\nLIVE SCIENTIFIC DATABASE EVIDENCE RETRIEVED JUST NOW:\n${groundingFacts.length ? groundingFacts.join('\n') : 'No direct database hits returned; flag clearly as unretrieved.'}`,
      `\nCOMPUTE TOOLS CURRENTLY CONFIGURED: ${configuredTools.join(', ') || 'None (only live public database APIs + deterministic sequence/SMILES analysis are live).'}`,
      `COMPUTE TOOLS REQUIRING ADMIN CONFIGURATION: ${unconfiguredTools.join(', ') || 'None'}.`,
      `\nRULES:\n- Never invent DOIs, PMIDs, docking scores, IC50s, or toxicity predictions.\n- Tag every item strictly with ai_suggestion, retrieved_evidence, computational_prediction, or experimental_finding.\n- Clearly mention if docking/ADMET/MD steps require an external compute provider.`,
    ].join('\n');

    const interaction = await client.interactions.create({
      model: activeModel,
      system_instruction: settings.agentSystemPrompt,
      input: userInput,
      response_format: agentSchema as any,
      store: false,
    });

    const rawText = interaction.output_text || '';
    if (!rawText) {
      throw new Error('Gemini API returned an empty response. Verify API key and model configuration.');
    }

    let parsed: any;
    try {
      parsed = JSON.parse(rawText);
    } catch {
      parsed = {
        summary: rawText,
        clarificationQuestions: [],
        evidenceItems: [
          {
            category: 'ai_suggestion',
            title: 'Discovery Agent Response',
            detail: rawText,
            sourceName: `Gemini (${activeModel})`,
          },
        ],
      };
    }

    if (parsed.identifiedTarget) session.targetName = parsed.identifiedTarget;
    if (parsed.identifiedDisease) session.disease = parsed.identifiedDisease;
    if (parsed.identifiedOrganism) session.organism = parsed.identifiedOrganism;
    if (parsed.compoundClass) session.compoundClass = parsed.compoundClass;

    const reply: DiscoveryAgentMessage = {
      id: `msg_${Date.now()}_a`,
      role: 'agent',
      text: parsed.summary || 'Research plan generated.',
      timestamp: new Date().toISOString(),
      evidenceItems: Array.isArray(parsed.evidenceItems) ? parsed.evidenceItems : [],
      clarificationQuestions: Array.isArray(parsed.clarificationQuestions) ? parsed.clarificationQuestions : [],
      workflowRecommendation: parsed.workflowRecommendation,
      citations,
      modelUsed: activeModel,
    };

    session.messages.push(reply);
    session.updatedAt = reply.timestamp;
    DiscoveryAiRepository.saveAgentSession(session);

    return { session, reply };
  }

  // ====================================================
  // 4. WORKFLOW VALIDATOR (DAG + CYCLE CHECK) & EXECUTOR
  // ====================================================
  public validateWorkflow(workflow: Pick<DiscoveryWorkflow, 'nodes' | 'edges'>): {
    valid: boolean;
    errors: string[];
    warnings: string[];
    order: string[];
  } {
    const errors: string[] = [];
    const warnings: string[] = [];
    const nodeIds = new Set(workflow.nodes.map((n) => n.id));
    if (workflow.nodes.length === 0) errors.push('Workflow must contain at least one step node.');

    const adj = new Map<string, string[]>();
    const inDeg = new Map<string, number>();
    for (const n of workflow.nodes) {
      adj.set(n.id, []);
      inDeg.set(n.id, 0);
    }

    for (const e of workflow.edges) {
      if (!nodeIds.has(e.from) || !nodeIds.has(e.to)) {
        errors.push(`Edge ${e.id} references a missing node.`);
        continue;
      }
      if (e.from === e.to) {
        errors.push(`Self-loop detected on node "${e.from}".`);
        continue;
      }
      adj.get(e.from)!.push(e.to);
      inDeg.set(e.to, (inDeg.get(e.to) || 0) + 1);
    }

    const queue = Array.from(inDeg.entries()).filter(([, d]) => d === 0).map(([id]) => id);
    const order: string[] = [];
    while (queue.length > 0) {
      const curr = queue.shift()!;
      order.push(curr);
      for (const next of adj.get(curr) || []) {
        const nextDeg = (inDeg.get(next) || 0) - 1;
        inDeg.set(next, nextDeg);
        if (nextDeg === 0) queue.push(next);
      }
    }

    if (order.length !== workflow.nodes.length) {
      errors.push('Workflow contains a cycle. Remove circular connections before execution.');
    }

    const toolStatuses = this.getToolsStatus();
    for (const n of workflow.nodes) {
      const neededProvider = NODE_PROVIDER_MAP[n.type];
      if (neededProvider && !toolStatuses.find((t) => t.providerId === neededProvider)?.configured) {
        warnings.push(`Step "${n.label}" requires external provider "${neededProvider}" (not yet configured).`);
      }
    }

    return { valid: errors.length === 0, errors, warnings, order };
  }

  public async executeWorkflow(workflow: DiscoveryWorkflow, userId: string, projectId?: string): Promise<DiscoveryWorkflowRun> {
    const validation = this.validateWorkflow(workflow);
    if (!validation.valid) {
      throw new Error(`Invalid workflow: ${validation.errors.join(' ')}`);
    }

    const nodeMap = new Map(workflow.nodes.map((n) => [n.id, n]));
    const nodeStates: WorkflowNodeRunState[] = validation.order.map((id) => {
      const n = nodeMap.get(id)!;
      return {
        nodeId: id,
        nodeType: n.type,
        label: n.label,
        status: 'pending',
        logs: [],
      };
    });

    const run: DiscoveryWorkflowRun = {
      id: `drun_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      workflowId: workflow.id,
      workflowName: workflow.name,
      userId,
      projectId,
      status: 'running',
      nodeStates,
      startedAt: new Date().toISOString(),
    };
    DiscoveryAiRepository.saveWorkflowRun(run);

    let lastProteinSeq = '';
    let lastProteinName = '';
    let lastCompoundName = '';
    let configRequiredCount = 0;
    let failedCount = 0;

    for (const ns of nodeStates) {
      const node = nodeMap.get(ns.nodeId)!;
      ns.status = 'running';
      ns.startedAt = new Date().toISOString();
      ns.logs.push(`Started step "${node.label}" (${node.type}).`);

      try {
        switch (node.type) {
          case 'research_question': {
            const obj = String(node.params.objective || workflow.description || 'Exploratory drug discovery');
            ns.outputSummary = `Objective captured: ${obj.slice(0, 120)}`;
            ns.outputData = { objective: obj };
            ns.status = 'completed';
            break;
          }
          case 'target_search':
          case 'protein_retrieval': {
            const q = String(node.params.query || 'P00533');
            const { protein } = await DiscoveryScientificService.lookupProteinFull(q, userId, projectId);
            lastProteinSeq = protein.fastaSequence;
            lastProteinName = `${protein.proteinName} (${protein.uniprotAccession})`;
            ns.outputSummary = `Retrieved ${lastProteinName} — ${protein.sequenceLength} aa, ${protein.pdbIds.length} PDB IDs, AlphaFold: ${protein.alphaFoldId || 'none'}.`;
            ns.outputData = { uniprotAccession: protein.uniprotAccession, pdbIds: protein.pdbIds.slice(0, 8), structureKind: protein.structureKind };
            ns.status = 'completed';
            break;
          }
          case 'sequence_analysis': {
            if (!lastProteinSeq && !node.params.sequence) {
              throw new Error('No upstream protein sequence available. Connect a Protein Retrieval step or specify a sequence.');
            }
            const analysis = analyzeProteinSequence(String(node.params.sequence || lastProteinSeq));
            ns.outputSummary = `Length ${analysis.sequenceLength} aa, MW ${analysis.molecularWeightKDa} kDa, pI ${analysis.isoelectricPoint}, GRAVY ${analysis.gravyHydropathy}.`;
            ns.outputData = { ...analysis, composition: undefined };
            ns.status = 'completed';
            break;
          }
          case 'ligand_retrieval':
          case 'compound_preparation': {
            const q = String(node.params.query || 'erlotinib');
            const { compound } = await DiscoveryScientificService.lookupCompoundFull(q, userId, projectId);
            lastCompoundName = compound.name;
            ns.outputSummary = `Retrieved ${compound.name} (MW ${compound.descriptors.molecularWeight} Da, Lipinski violations: ${compound.descriptors.lipinskiViolations}).`;
            ns.outputData = { name: compound.name, pubchemCid: compound.pubchemCid, chemblId: compound.chemblId, smiles: compound.smiles };
            ns.status = 'completed';
            break;
          }
          case 'literature_analysis': {
            const q = String(node.params.query || lastProteinName || workflow.name);
            const lit = await DiscoveryScientificService.searchLiterature(q, 3);
            ns.outputSummary = `Retrieved ${lit.records.length} peer-reviewed records across live scientific indexes.`;
            ns.outputData = { count: lit.records.length, topTitles: lit.records.slice(0, 5).map((r) => r.title) };
            ns.status = 'completed';
            break;
          }
          case 'structure_prediction':
          case 'pocket_detection':
          case 'molecular_docking':
          case 'virtual_screening':
          case 'admet_prediction':
          case 'molecular_dynamics': {
            const providerId = NODE_PROVIDER_MAP[node.type]!;
            const job = await this.dispatchComputeJob({
              userId,
              projectId,
              providerId,
              jobType: mapNodeToJobType(node.type),
              title: `${workflow.name}: ${node.label}`,
              inputSummary: { protein: lastProteinName, compound: lastCompoundName, ...node.params },
              parameters: node.params,
              idempotencyKey: `${run.id}:${node.id}`,
            });
            ns.outputSummary = job.errorMessage || `Job ${job.id} finished with status "${job.status}".`;
            ns.outputData = { jobId: job.id, status: job.status };
            if (job.status === 'configuration_required') {
              ns.status = 'configuration_required';
              configRequiredCount += 1;
            } else if (job.status === 'failed') {
              ns.status = 'failed';
              failedCount += 1;
            } else {
              ns.status = 'completed';
            }
            break;
          }
          case 'compound_ranking': {
            ns.outputSummary = 'Ranking step requires upstream docking or ADMET results from configured compute providers.';
            ns.status = configRequiredCount > 0 ? 'skipped' : 'completed';
            break;
          }
          case 'report_generation': {
            const report = await this.generateDiscoveryReport({
              userId,
              projectId,
              title: String(node.params.title || `${workflow.name} — Summary Report`),
              objective: `Automated report compiled from workflow run ${run.id}.`,
              targetSummary: lastProteinName || 'Not specified',
              comparativeAnalysis: nodeStates
                .map((x) => `• ${x.label}: ${x.status} — ${x.outputSummary || 'pending'}`)
                .join('\n'),
              references: [],
            });
            ns.outputSummary = `Generated report "${report.title}" (${report.id}).`;
            ns.outputData = { reportId: report.id };
            ns.status = 'completed';
            break;
          }
        }
      } catch (e: any) {
        ns.status = 'failed';
        ns.errorMessage = e?.message || 'Step failed';
        ns.logs.push(`Error: ${ns.errorMessage}`);
        failedCount += 1;
      }

      ns.completedAt = new Date().toISOString();
      ns.logs.push(`Finished with status: ${ns.status}`);
    }

    // Honest final status — NEVER report 'completed' if any step required external configuration or failed
    run.status =
      failedCount > 0 && failedCount === nodeStates.length
        ? 'failed'
        : failedCount > 0 || configRequiredCount > 0
        ? 'partial'
        : 'completed';
    if (configRequiredCount > 0) {
      run.errorSummary = `${configRequiredCount} external compute step(s) require provider configuration in Admin Panel.`;
    }
    if (failedCount > 0) {
      run.errorSummary = `${run.errorSummary ? run.errorSummary + ' ' : ''}${failedCount} step(s) failed during execution.`;
    }
    run.completedAt = new Date().toISOString();
    return DiscoveryAiRepository.saveWorkflowRun(run);
  }

  // ====================================================
  // 5. SCIENTIFIC REPORT GENERATOR (WITH IDEMPOTENCY HASH)
  // ====================================================
  public async generateDiscoveryReport(params: {
    userId: string;
    projectId?: string;
    title: string;
    objective: string;
    background?: string;
    targetSummary?: string;
    methodology?: string;
    comparativeAnalysis?: string;
    references?: DiscoveryReport['references'];
    idempotencyKey?: string;
  }): Promise<DiscoveryReport> {
    const project = params.projectId ? DiscoveryAiRepository.getProject(params.userId, params.projectId) : undefined;
    const jobs = DiscoveryAiRepository.listJobs(params.userId).filter((j) => !params.projectId || j.projectId === params.projectId);
    const bodyText = JSON.stringify({ title: params.title, objective: params.objective, target: params.targetSummary, jobs: jobs.map((j) => j.id) });
    const contentHash = sha256(bodyText);

    const dup = await DuplicateDetectionService.checkOrRegisterAiOutput({
      ownerId: params.userId,
      idempotencyKey: params.idempotencyKey,
      outputContent: bodyText,
      recordId: `drpt_pending_${contentHash.slice(0, 10)}`,
      module: 'discovery-ai-reports',
    });
    if (dup.isDuplicate && dup.existingRecordId) {
      const existing = DiscoveryAiRepository.listReports(params.userId).find((r) => r.id === dup.existingRecordId);
      if (existing) return existing;
    }

    const dockingJobs = jobs.filter((j) => j.jobType === 'docking' || j.jobType === 'virtual_screening');
    const admetJobs = jobs.filter((j) => j.jobType === 'admet');
    const mdJobs = jobs.filter((j) => j.jobType === 'molecular_dynamics');

    const report: DiscoveryReport = {
      id: `drpt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      idempotencyKey: params.idempotencyKey,
      userId: params.userId,
      projectId: params.projectId,
      title: params.title.trim(),
      objective: params.objective.trim(),
      background:
        params.background ||
        project?.notes ||
        'Prepared inside RxScholar Discovery AI using live public scientific databases and deterministic sequence/cheminformatics calculations.',
      targetSummary: params.targetSummary || project?.targetName || 'Target not yet linked.',
      dataSources: ['UniProt', 'RCSB PDB', 'AlphaFold DB', 'InterPro', 'PubChem', 'ChEMBL', 'Europe PMC', 'OpenFDA', 'LOTUS'],
      methodology:
        params.methodology ||
        'Public database records were retrieved directly via HTTPS-allowlisted API proxies. Protein physicochemical descriptors were computed deterministically. Unconfigured external compute steps were explicitly flagged as configuration_required without simulated data.',
      parametersSummary: `Jobs tracked: ${jobs.length} (completed: ${jobs.filter((j) => j.status === 'completed').length}, configuration_required: ${jobs.filter((j) => j.status === 'configuration_required').length}).`,
      dockingSummary: dockingJobs.length
        ? dockingJobs.map((j) => `${j.title}: ${j.status}${j.errorMessage ? ` (${j.errorMessage})` : ''}`).join('\n')
        : 'No docking jobs executed yet. Note: docking scores are computational ranking indicators, not experimentally measured binding affinities.',
      admetSummary: admetJobs.length
        ? admetJobs.map((j) => `${j.title}: ${j.status}${j.errorMessage ? ` (${j.errorMessage})` : ''}`).join('\n')
        : 'No ADMET worker jobs executed yet.',
      mdSummary: mdJobs.length
        ? mdJobs.map((j) => `${j.title}: ${j.status}${j.errorMessage ? ` (${j.errorMessage})` : ''}`).join('\n')
        : 'No molecular dynamics simulations executed yet.',
      comparativeAnalysis:
        params.comparativeAnalysis ||
        'Use the Compound Intelligence, Virtual Screening, and DTI workspaces to populate comparative candidate rankings.',
      limitations:
        'Computational predictions, AI-generated hypotheses, and public database annotations are not proof of clinical efficacy or experimental binding. Validate all candidate findings experimentally before drawing biological conclusions.',
      conclusions:
        'Discovery report generated strictly from retrieved evidence and logged platform operations. Configure external compute workers in Admin Panel to populate docking, pocket detection, ADMET, and MD sections.',
      references: params.references || [],
      contentHashSha256: contentHash,
      createdAt: new Date().toISOString(),
    };

    return DiscoveryAiRepository.saveReport(report);
  }
}

const NODE_PROVIDER_MAP: Partial<Record<string, DiscoveryComputeProviderId>> = {
  structure_prediction: 'structure_prediction_engine',
  pocket_detection: 'pocket_detection_engine',
  molecular_docking: 'docking_engine',
  virtual_screening: 'virtual_screening_engine',
  admet_prediction: 'admet_engine',
  molecular_dynamics: 'md_engine',
};

function mapNodeToJobType(nodeType: string): DiscoveryJobRecord['jobType'] {
  switch (nodeType) {
    case 'structure_prediction':
      return 'structure_prediction';
    case 'pocket_detection':
      return 'pocket_detection';
    case 'molecular_docking':
      return 'docking';
    case 'virtual_screening':
      return 'virtual_screening';
    case 'admet_prediction':
      return 'admet';
    case 'molecular_dynamics':
      return 'molecular_dynamics';
    default:
      return 'docking';
  }
}

function extractLikelyTarget(text: string): string {
  const known = text.match(/\b(EGFR|HER2|ERBB2|TP53|BRAF|KRAS|CDK2|CDK4|CDK6|JAK2|BCL2|VEGFR2|KDR|PD1|PDCD1|ACE2|SARS-CoV-2|Mpro|COX2|PTGS2|ALDH|ABL1|ALK|PIK3CA|MTOR|BTK|PARP1|HDAC1)\b/i);
  if (known) return known[1].toUpperCase();
  const uniprot = text.match(/\b([OPQ][0-9][A-Z0-9]{3}[0-9]|[A-NR-Z][0-9][A-Z][A-Z0-9]{2}[0-9])\b/i);
  if (uniprot) return uniprot[1].toUpperCase();
  return '';
}

export const DiscoveryAiService = new DiscoveryAiServiceClass();
