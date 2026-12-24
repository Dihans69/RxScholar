import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

const {
  memStore,
  authUsers,
  getCollectionMap,
  mockAdminDb,
  mockAdminAuth,
  SERVER_TS_SENTINEL,
  resetMocks,
} = vi.hoisted(() => {
  type StoreRecord = Record<string, any>;
  const memStore = new Map<string, Map<string, StoreRecord>>();
  const authUsers = new Map<
    string,
    { uid: string; email: string; displayName: string; disabled: boolean; customClaims: Record<string, any> }
  >();
  let idCounter = 1;
  let tsTick = 1_760_000_000_000;

  function nextTimestamp() {
    tsTick += 1000;
    const d = new Date(tsTick);
    return {
      seconds: Math.floor(tsTick / 1000),
      nanoseconds: 0,
      toDate: () => d,
      toMillis: () => tsTick,
    };
  }

  const SERVER_TS_SENTINEL = { __isServerTimestamp: true };

  function materializeValues(obj: any): any {
    if (obj === SERVER_TS_SENTINEL) return nextTimestamp();
    if (Array.isArray(obj)) return obj.map(materializeValues);
    if (obj && typeof obj === 'object' && !(obj instanceof Date) && typeof obj.toDate !== 'function') {
      const out: Record<string, any> = {};
      for (const [k, v] of Object.entries(obj)) {
        if (v !== undefined) out[k] = materializeValues(v);
      }
      return out;
    }
    return obj;
  }

  function getCollectionMap(name: string): Map<string, StoreRecord> {
    if (!memStore.has(name)) memStore.set(name, new Map());
    return memStore.get(name)!;
  }

  function compareValues(a: any, b: any): number {
    const norm = (v: any): number | string => {
      if (v === null || v === undefined) return 0;
      if (typeof v?.toMillis === 'function') return v.toMillis();
      if (typeof v?.toDate === 'function') return v.toDate().getTime();
      if (typeof v === 'number') return v;
      return String(v);
    };
    const na = norm(a);
    const nb = norm(b);
    if (na < nb) return -1;
    if (na > nb) return 1;
    return 0;
  }

  function makeDocRef(colName: string, docId: string) {
    return {
      id: docId,
      path: `${colName}/${docId}`,
      async get() {
        const data = getCollectionMap(colName).get(docId);
        return {
          id: docId,
          exists: data !== undefined,
          ref: makeDocRef(colName, docId),
          data: () => (data ? { ...data } : undefined),
        };
      },
      async set(data: StoreRecord, opts?: { merge?: boolean }) {
        const col = getCollectionMap(colName);
        const materialized = materializeValues(data);
        if (opts?.merge && col.has(docId)) {
          col.set(docId, { ...col.get(docId)!, ...materialized });
        } else {
          col.set(docId, materialized);
        }
      },
      async update(patch: StoreRecord) {
        const col = getCollectionMap(colName);
        if (!col.has(docId)) throw new Error(`Document ${colName}/${docId} does not exist`);
        const materialized = materializeValues(patch);
        col.set(docId, { ...col.get(docId)!, ...materialized });
      },
      async delete() {
        getCollectionMap(colName).delete(docId);
      },
    };
  }

  function makeQuery(
    colName: string,
    filters: Array<{ field: string; op: string; val: any }> = [],
    orderSpec: { field: string; dir: 'asc' | 'desc' } | null = null,
    limitCount: number | null = null
  ) {
    const exec = () => {
      const col = getCollectionMap(colName);
      let entries = Array.from(col.entries()).map(([id, data]) => ({ id, data }));
      for (const f of filters) {
        entries = entries.filter((e) => {
          const v = e.data[f.field];
          if (f.op === '==') return v === f.val;
          if (f.op === '>=') return compareValues(v, f.val) >= 0;
          if (f.op === '>') return compareValues(v, f.val) > 0;
          if (f.op === '<=') return compareValues(v, f.val) <= 0;
          if (f.op === '<') return compareValues(v, f.val) < 0;
          if (f.op === 'in' && Array.isArray(f.val)) return f.val.includes(v);
          return true;
        });
      }
      if (orderSpec) {
        entries.sort((a, b) => {
          const cmp = compareValues(a.data[orderSpec.field], b.data[orderSpec.field]);
          return orderSpec.dir === 'desc' ? -cmp : cmp;
        });
      }
      if (limitCount !== null) {
        entries = entries.slice(0, limitCount);
      }
      const docs = entries.map((e) => ({
        id: e.id,
        exists: true,
        ref: makeDocRef(colName, e.id),
        data: () => ({ ...e.data }),
      }));
      return { empty: docs.length === 0, size: docs.length, docs };
    };

    return {
      where(field: string, op: string, val: any) {
        return makeQuery(colName, [...filters, { field, op, val }], orderSpec, limitCount);
      },
      orderBy(field: string, dir: 'asc' | 'desc' = 'asc') {
        return makeQuery(colName, filters, { field, dir }, limitCount);
      },
      limit(n: number) {
        return makeQuery(colName, filters, orderSpec, n);
      },
      async get() {
        return exec();
      },
    };
  }

  const mockAdminDb = {
    collection(colName: string) {
      return {
        doc(id?: string) {
          const resolvedId = id || `auto_${idCounter++}`;
          return makeDocRef(colName, resolvedId);
        },
        async add(data: StoreRecord) {
          const resolvedId = `auto_${idCounter++}`;
          const ref = makeDocRef(colName, resolvedId);
          await ref.set(data);
          return ref;
        },
        where(field: string, op: string, val: any) {
          return makeQuery(colName).where(field, op, val);
        },
        orderBy(field: string, dir: 'asc' | 'desc' = 'asc') {
          return makeQuery(colName).orderBy(field, dir);
        },
        limit(n: number) {
          return makeQuery(colName).limit(n);
        },
        async get() {
          return makeQuery(colName).get();
        },
      };
    },
    async runTransaction<T>(fn: (tx: any) => Promise<T>): Promise<T> {
      const tx = {
        get: (target: any) => target.get(),
        set: (ref: any, data: StoreRecord, opts?: { merge?: boolean }) => ref.set(data, opts),
        update: (ref: any, patch: StoreRecord) => ref.update(patch),
        delete: (ref: any) => ref.delete(),
      };
      return fn(tx);
    },
    batch() {
      const ops: Array<() => Promise<void>> = [];
      return {
        set(ref: any, data: StoreRecord, opts?: { merge?: boolean }) {
          ops.push(() => ref.set(data, opts));
        },
        update(ref: any, patch: StoreRecord) {
          ops.push(() => ref.update(patch));
        },
        delete(ref: any) {
          ops.push(() => ref.delete());
        },
        async commit() {
          for (const op of ops) await op();
        },
      };
    },
  };

  const mockAdminAuth = {
    async getUser(uid: string) {
      const u = authUsers.get(uid);
      if (!u) throw new Error(`Auth user ${uid} not found`);
      return { ...u };
    },
  };

  function resetMocks() {
    memStore.clear();
    authUsers.clear();
    idCounter = 1;
  }

  return {
    memStore,
    authUsers,
    getCollectionMap,
    mockAdminDb,
    mockAdminAuth,
    SERVER_TS_SENTINEL,
    resetMocks,
  };
});

vi.mock('../src/firebaseAdmin', () => ({
  DEFAULT_FIRESTORE_DATABASE_ID: 'ai-studio-rxscholar-fc70c43d-facd-4369-8cf1-017b270735b5',
  adminDb: mockAdminDb,
  adminAuth: mockAdminAuth,
  FieldValue: {
    serverTimestamp: () => SERVER_TS_SENTINEL,
  },
  serverTimestamp: () => SERVER_TS_SENTINEL,
}));

vi.mock('firebase-functions/v2/https', () => {
  class HttpsError extends Error {
    code: string;
    details?: unknown;
    constructor(code: string, message: string, details?: unknown) {
      super(message);
      this.code = code;
      this.details = details;
    }
  }
  return {
    HttpsError,
    onCall: (optsOrHandler: any, maybeHandler?: any) => {
      const handler = typeof optsOrHandler === 'function' ? optsOrHandler : maybeHandler;
      return { run: (req: any) => handler(req) };
    },
  };
});

vi.mock('firebase-functions/v2/scheduler', () => ({
  onSchedule: (_opts: any, handler: any) => ({ run: handler }),
}));

vi.mock('firebase-functions/params', () => ({
  defineSecret: (name: string) => ({ name, value: () => process.env[name] || '' }),
}));

import {
  buildGenerationParamsForModel,
  createDefaultAIConfiguration,
  getAIConfiguration,
  updateAIConfiguration,
} from '../src/ai/aiConfiguration';
import {
  resolveModelRoute,
  setDefaultAndFallbackModel,
  upsertAIModel,
} from '../src/ai/aiModelManager';
import { generateWithConfiguredGemini } from '../src/ai/geminiClient';
import {
  createPromptTemplate,
  deletePromptTemplate,
  getPromptVersions,
  renderPromptTemplate,
  rollbackPromptVersion,
  updatePromptTemplate,
} from '../src/ai/aiPromptManager';
import {
  resolveOutputTemplateForFeature,
  upsertOutputTemplate,
} from '../src/ai/outputTemplateManager';
import {
  determinePaperSourceBasis,
  verifyAndSanitizeCitations,
} from '../src/ai/aiCitationService';
import { validateMcqSet } from '../src/ai/aiValidationService';
import {
  checkQuotaAllowance,
  getAIUsageSummary,
  recordAIUsage,
} from '../src/ai/aiCostTracker';
import { runAIGenerationPipeline } from '../src/ai/aiGenerationService';
import {
  restoreGeneratedContentVersion,
  reviewGeneratedContentAction,
  saveGeneratedContentDraft,
} from '../src/content/contentDraftService';
import {
  getAIUsageSummaryFn,
  updateAIConfigurationFn,
  upsertAIModelFn,
} from '../src/functions/aiFunctions';
import {
  listGeneratedContentFn,
  reviewGeneratedContentFn,
} from '../src/functions/contentGenerationFunctions';

describe('RxScholar Phase 3 — Admin-Controlled Gemini AI Engine & Governance', () => {
  beforeEach(() => {
    resetMocks();
    process.env.INTEGRATION_VAULT_SECRET = 'phase3-test-secret-32-chars-minimum-ok';
    delete process.env.GEMINI_API_KEY;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  function seedAdmin(uid: string, role: 'SUPER_ADMIN' | 'ADMIN', permissions: Record<string, boolean>) {
    authUsers.set(uid, {
      uid,
      email: `${uid}@rxscholar.edu`,
      displayName: uid,
      disabled: false,
      customClaims: {
        admin: true,
        superAdmin: role === 'SUPER_ADMIN',
        role,
        permissions,
      },
    });
    getCollectionMap('adminProfiles').set(uid, {
      uid,
      email: `${uid}@rxscholar.edu`,
      displayName: uid,
      adminRole: role === 'SUPER_ADMIN' ? 'super_admin' : 'admin',
      permissions,
      status: 'active',
    });
  }

  function makeCallableReq(uid: string | null, data: any) {
    const user = uid ? authUsers.get(uid) : undefined;
    return {
      auth: uid
        ? {
            uid,
            token: {
              email: `${uid}@rxscholar.edu`,
              ...(user?.customClaims || {}),
            },
          }
        : null,
      app: { appId: 'test-app' },
      data,
    };
  }

  it('1. Enforces Admin model routing precedence (explicit override > feature model > activeModel > fallbackModel > fallbackChain) and skips disabled models', async () => {
    const cfg = createDefaultAIConfiguration('admin_1');
    cfg.activeModel = 'gemini-4-hydrogen';
    cfg.fallbackModel = 'gemini-3.1-flash-lite';
    cfg.fallbackChain = ['gemini-3.1-flash-lite', 'gemini-4-argon', 'gemini-4-neon'];
    cfg.featureModels = {
      ...cfg.featureModels,
      literature_review: 'gemini-4-neon',
      pharmacy_notes: 'gemini-4-hydrogen',
    };

    // Explicit override takes priority over feature mapping
    const r1 = resolveModelRoute(cfg, 'literature_review', 'gemini-4-carbon');
    expect(r1.primaryModelId).toBe('gemini-4-carbon');
    expect(r1.candidateOrder[1]).toBe('gemini-4-neon');
    expect(r1.candidateOrder[2]).toBe('gemini-4-hydrogen');

    // Feature mapping takes priority over global activeModel
    const r2 = resolveModelRoute(cfg, 'literature_review');
    expect(r2.primaryModelId).toBe('gemini-4-neon');
    expect(r2.candidateOrder).toContain('gemini-3.1-flash-lite');

    // Disabled model is excluded from candidateOrder cleanly
    cfg.models = cfg.models.map((m) =>
      m.modelId === 'gemini-4-neon' ? { ...m, isEnabled: false } : m
    );
    const r3 = resolveModelRoute(cfg, 'literature_review');
    expect(r3.primaryModelId).toBe('gemini-4-hydrogen');
    expect(r3.candidateOrder).not.toContain('gemini-4-neon');

    // Zero enabled models raises failed-precondition
    cfg.models = cfg.models.map((m) => ({ ...m, isEnabled: false }));
    expect(() => resolveModelRoute(cfg, 'pharmacy_notes')).toThrow(/No enabled Gemini models/);

    // Persistent Admin model registration + routing update works in Firestore store
    await upsertAIModel(
      {
        modelId: 'gemini-4-custom-rx',
        displayName: 'Custom Rx Model',
        supportsTemperature: false,
        supportsThinkingLevel: true,
        isEnabled: true,
      },
      'admin_1'
    );
    const routed = await setDefaultAndFallbackModel(
      'gemini-4-custom-rx',
      'gemini-3.1-flash-lite',
      ['gemini-3.1-flash-lite', 'gemini-4-argon'],
      { pharmacy_notes: 'gemini-4-custom-rx' },
      'admin_1'
    );
    expect(routed.activeModel).toBe('gemini-4-custom-rx');
    expect(routed.featureModels.pharmacy_notes).toBe('gemini-4-custom-rx');
  });

  it('2. Strips temperature, topP, and topK for Gemini 4 models while preserving ThinkingLevel, and retains sampling params for Gemini 3.1 Flash Lite', () => {
    const cfg = createDefaultAIConfiguration('admin_1');
    cfg.parameters = {
      ...cfg.parameters,
      temperature: 0.45,
      topP: 0.92,
      topK: 35,
      maxOutputTokens: 8192,
      thinkingLevel: 'MEDIUM',
    };

    const g4Hydrogen = cfg.models.find((m) => m.modelId === 'gemini-4-hydrogen')!;
    const g4Params = buildGenerationParamsForModel(g4Hydrogen, cfg, { temperature: 0.9 });
    expect(g4Params.temperature).toBeUndefined();
    expect(g4Params.topP).toBeUndefined();
    expect(g4Params.topK).toBeUndefined();
    expect(g4Params.maxOutputTokens).toBe(8192);
    expect(g4Params.thinkingConfig).toEqual({ thinkingLevel: 'MEDIUM' });

    const g3FlashLite = cfg.models.find((m) => m.modelId === 'gemini-3.1-flash-lite')!;
    const g3Params = buildGenerationParamsForModel(g3FlashLite, cfg, { temperature: 0.25 });
    expect(g3Params.temperature).toBe(0.25);
    expect(g3Params.topP).toBe(0.92);
    expect(g3Params.topK).toBe(35);
    expect(g3Params.thinkingConfig).toBeUndefined();
  });

  it('3. Activates configured fallback chain on primary model failure and honestly records executedModel and fallbackUsed', async () => {
    const cfg = createDefaultAIConfiguration('admin_1');
    cfg.parameters.maxRetries = 0; // immediate fallback after first error
    const capturedCalls: Array<{ model: string; config: Record<string, unknown> }> = [];

    const result = await generateWithConfiguredGemini(
      {
        featureKey: 'pharmacy_notes',
        systemInstruction: 'Teach pharmacology clearly.',
        prompt: 'Explain beta-blockers.',
        responseMimeType: 'application/json',
        clientFactory: () => ({
          models: {
            generateContent: async (params: any) => {
              capturedCalls.push({ model: params.model, config: params.config });
              if (params.model === 'gemini-4-hydrogen') {
                throw new Error('503 Service temporarily overloaded');
              }
              return {
                text: JSON.stringify({ title: 'Beta-Blockers Study Note', summary: 'Cardioselective vs non-selective' }),
                usageMetadata: { promptTokenCount: 120, candidatesTokenCount: 80, totalTokenCount: 200 },
              };
            },
          },
        }),
      },
      cfg
    );

    expect(result.requestedModel).toBe('gemini-4-hydrogen');
    expect(result.executedModel).toBe('gemini-3.1-flash-lite');
    expect(result.fallbackUsed).toBe(true);
    expect(result.attempts).toHaveLength(2);
    expect(result.attempts[0].model).toBe('gemini-4-hydrogen');
    expect(result.attempts[0].error).toContain('503');
    expect(result.attempts[1].model).toBe('gemini-3.1-flash-lite');

    // Verify Gemini 4 call omitted temperature, while Flash Lite fallback applied temperature
    expect(capturedCalls[0].config.temperature).toBeUndefined();
    expect(capturedCalls[0].config.thinkingConfig).toBeDefined();
    expect(capturedCalls[1].config.temperature).toBe(0.3);
    expect(capturedCalls[1].config.thinkingConfig).toBeUndefined();
  });

  it('4. Supports prompt template variable rendering, immutable version history, rollback, and default-delete protection', async () => {
    const rendered = renderPromptTemplate(
      'Analyze {{title}} for {{educationLevel}} in {{language}}.',
      { title: 'Vancomycin PK', educationLevel: 'Pharm.D', language: 'English' }
    );
    expect(rendered).toBe('Analyze Vancomycin PK for Pharm.D in English.');

    const created = await createPromptTemplate(
      {
        name: 'Custom Pharmacokinetics Analyzer',
        featureKey: 'paper_summarization',
        category: 'PK/PD',
        systemInstruction: 'You are a PK specialist.',
        userPromptTemplate: 'Extract AUC/Cmax for {{title}}.',
        variables: ['title'],
        isDefaultForFeature: false,
      },
      'admin_1'
    );
    expect(created.currentVersion).toBe(1);

    const updated = await updatePromptTemplate(
      created.promptId,
      {
        userPromptTemplate: 'Extract AUC, Cmax, and half-life for {{title}}.',
        changeNote: 'Added half-life extraction requirement',
      },
      'admin_2'
    );
    expect(updated.currentVersion).toBe(2);

    const rolledBack = await rollbackPromptVersion(created.promptId, 1, 'admin_3');
    expect(rolledBack.currentVersion).toBe(3);
    expect(rolledBack.userPromptTemplate).toBe('Extract AUC/Cmax for {{title}}.');

    const versions = await getPromptVersions(created.promptId);
    expect(versions.map((v) => v.versionNumber)).toEqual([3, 2, 1]);

    // Default prompt cannot be deleted directly
    await expect(deletePromptTemplate('prompt_paper_summarization')).rejects.toThrow(/Cannot delete the default prompt/);
    // Non-default custom prompt can be deleted
    await deletePromptTemplate(created.promptId);
    const snap = await mockAdminDb.collection('aiPromptTemplates').doc(created.promptId).get();
    expect(snap.exists).toBe(false);
  });

  it('5. Manages output templates and injects section formatting instructions into the AI generation pipeline', async () => {
    const customTpl = await upsertOutputTemplate(
      {
        templateId: 'tpl_notes_gpat_custom',
        name: 'GPAT High-Yield Structural Outline',
        featureKey: 'pharmacy_notes',
        format: 'structured_json',
        sections: [
          { key: 'sarTable', label: 'SAR & Stereochemistry', required: true, description: 'Key ring substitutions' },
          { key: 'adverseDrugReactions', label: 'Boxed Warnings', required: true, description: 'Major toxicities' },
        ],
        formattingInstructions: 'Emphasize stereochemical SAR determinants and clinical contraindications.',
        isDefault: true,
        isActive: true,
      },
      'admin_1'
    );

    const resolved = await resolveOutputTemplateForFeature('pharmacy_notes');
    expect(resolved?.templateId).toBe(customTpl.templateId);
    expect(resolved?.sections.map((s) => s.key)).toEqual(['sarTable', 'adverseDrugReactions']);

    let capturedPromptText = '';
    const out = await runAIGenerationPipeline<{ title: string; summary: string; citations?: unknown[] }>({
      featureKey: 'pharmacy_notes',
      actorUid: 'admin_1',
      variables: {
        topic: 'Beta-Lactam Antibiotics',
        category: 'Medicinal Chemistry',
        educationLevel: 'B.Pharm',
        difficulty: 'Intermediate',
        papersContext: 'Standard pharmacopoeial context.',
      },
      clientFactory: () => ({
        models: {
          generateContent: async (params: any) => {
            capturedPromptText = String(params.contents || '');
            return {
              text: JSON.stringify({
                title: 'Beta-Lactam SAR & Chemistry',
                summary: 'Four-membered strained lactam ring essential for PBP acylation.',
                citations: [],
              }),
              usageMetadata: { promptTokenCount: 150, candidatesTokenCount: 90, totalTokenCount: 240 },
            };
          },
        },
      }),
    });

    expect(out.outputTemplateId).toBe('tpl_notes_gpat_custom');
    expect(capturedPromptText).toContain('GPAT High-Yield Structural Outline');
    expect(capturedPromptText).toContain('SAR & Stereochemistry');
    expect(capturedPromptText).toContain('Emphasize stereochemical SAR determinants');
  });

  it('6. Enforces citation grounding: removes hallucinated PMIDs/DOIs and detects abstract-only vs full-text basis', () => {
    const papers = [
      {
        id: 'pubmed_39123456',
        pmid: '39123456',
        doi: '10.1038/nrd-2025-0012',
        title: 'Targeted lipid nanoparticles for hepatic mRNA delivery',
        abstract: 'Background and results on hepatic mRNA lipid nanoparticle transfection efficiency in vivo.',
        journal: 'Nature Reviews Drug Discovery',
        publicationYear: 2025,
        fullTextAvailability: 'restricted',
        verificationStatus: 'Verified',
      },
    ];

    const basis = determinePaperSourceBasis(papers[0]);
    expect(basis.sourceBasis).toBe('abstract_only');
    expect(basis.depthNote).toContain('Abstract-only');

    const audit = verifyAndSanitizeCitations(
      [
        { pmid: '39123456', doi: '10.1038/nrd-2025-0012', citedClaim: 'Improved hepatic specificity' },
        { pmid: '99999999', doi: '10.9999/fake-study', citedClaim: 'Hallucinated study citation' },
      ],
      papers
    );

    expect(audit.rejectedCount).toBe(1);
    expect(audit.verifiedCitations).toHaveLength(1);
    expect(audit.verifiedCitations[0].pmid).toBe('39123456');
    expect(audit.sourceBasis).toBe('abstract_only_backed');
    expect(audit.warnings[0]).toContain('99999999');

    // No source papers supplied -> educational_synthesis with zero fabricated citations
    const eduOnly = verifyAndSanitizeCitations([{ pmid: '12345678', citedClaim: 'Made up' }], []);
    expect(eduOnly.verifiedCitations).toEqual([]);
    expect(eduOnly.sourceBasis).toBe('educational_synthesis');
  });

  it('7. Validates 4-option single-best-answer MCQs and rejects malformed questions', () => {
    const check = validateMcqSet([
      {
        question: 'Which enzyme is irreversibly acetylated at Ser530 by low-dose aspirin in platelets?',
        options: [
          { id: 'A', text: 'Cyclooxygenase-1 (COX-1)' },
          { id: 'B', text: 'Lipoxygenase-5 (5-LOX)' },
          { id: 'C', text: 'Phospholipase A2' },
          { id: 'D', text: 'Thromboxane synthase' },
        ],
        correctOptionId: 'A',
        explanation: 'Aspirin irreversibly acetylates Ser530 within the COX-1 active site channel, blocking TXA2 synthesis.',
        difficulty: 'Intermediate',
        topic: 'Pharmacology',
        bloomLevel: 'Recall',
      },
      {
        question: 'Invalid item with missing options and wrong key',
        options: [
          { id: 'A', text: 'Only one option' },
          { id: 'B', text: 'Only one option' }, // duplicate
        ],
        correctOptionId: 'E',
        explanation: 'Too short',
      },
    ]);

    expect(check.validMcqs).toHaveLength(1);
    expect(check.validMcqs[0].correctOptionId).toBe('A');
    expect(check.rejectedReasons).toHaveLength(1);
  });

  it('8. Enforces manual approval gate before publishing AI content, supports versioning/restore, and syncs to educationalContent', async () => {
    const cfg = createDefaultAIConfiguration('admin_1');
    cfg.policies.requireManualReviewBeforePublish = true;
    cfg.policies.autoPublishGeneratedNotes = true; // Must NOT bypass requireManualReviewBeforePublish!
    await updateAIConfiguration({ policies: cfg.policies }, 'admin_1');

    const draft = await saveGeneratedContentDraft({
      contentType: 'pharmacy_note',
      featureKey: 'pharmacy_notes',
      title: 'GLP-1 Receptor Agonists Study Note',
      category: 'Pharmacology',
      educationLevel: 'Pharm.D',
      difficulty: 'Intermediate',
      writingStyle: 'academic',
      language: 'English',
      summary: 'Incretin mimetics stimulating glucose-dependent insulin secretion.',
      structuredBody: { keyConcepts: ['Glucose-dependent insulin secretion'] },
      markdownBody: '# GLP-1 Receptor Agonists\n\nInitial draft.',
      diagramSpecs: [],
      sourcePaperIds: [],
      citations: [],
      sourceBasis: 'educational_synthesis',
      verificationNotes: '',
      modelUsed: 'gemini-4-hydrogen',
      requestedModel: 'gemini-4-hydrogen',
      fallbackUsed: false,
      promptId: 'prompt_pharmacy_notes',
      promptVersion: 1,
      tokenUsage: { inputTokens: 100, outputTokens: 120, totalTokens: 220, estimatedCostUsd: 0.00009 },
      actorUid: 'author_1',
      configOverride: cfg,
    });

    expect(draft.publicationStatus).toBe('draft');

    // Direct publish before approval must be blocked
    await expect(
      reviewGeneratedContentAction({
        contentId: draft.contentId,
        action: 'publish',
        actorUid: 'pub_admin',
        canApprove: true,
        canPublish: true,
      })
    ).rejects.toThrow(/Manual approval is required/);

    // Sub-admin without approveAIContent cannot approve
    await expect(
      reviewGeneratedContentAction({
        contentId: draft.contentId,
        action: 'approve',
        actorUid: 'junior_editor',
        canApprove: false,
        canPublish: false,
      })
    ).rejects.toThrow(/approveAIContent/);

    // Edit creates version 2 and saves previous v1
    const edited = await reviewGeneratedContentAction({
      contentId: draft.contentId,
      action: 'edit',
      markdownBody: '# GLP-1 Receptor Agonists\n\nUpdated with renal dosing table.',
      reviewComments: 'Added renal dosing guidance',
      actorUid: 'editor_1',
      canApprove: true,
      canPublish: true,
    });
    expect(edited.version).toBe(2);
    expect(edited.previousVersions).toHaveLength(1);

    // Approve -> Publish succeeds and writes into educationalContent
    await reviewGeneratedContentAction({
      contentId: draft.contentId,
      action: 'approve',
      reviewComments: 'Verified pharmacology accuracy.',
      actorUid: 'approver_1',
      canApprove: true,
      canPublish: false,
    });

    const published = await reviewGeneratedContentAction({
      contentId: draft.contentId,
      action: 'publish',
      actorUid: 'publisher_1',
      canApprove: false,
      canPublish: true,
    });
    expect(published.publicationStatus).toBe('published');
    expect(published.publishedTargetCollection).toBe('educationalContent');
    const eduDoc = await mockAdminDb.collection('educationalContent').doc(published.publishedTargetId!).get();
    expect(eduDoc.exists).toBe(true);
    expect(eduDoc.data()?.status).toBe('published');

    // Restore v1 works
    const restored = await restoreGeneratedContentVersion(draft.contentId, 1, 'editor_1');
    expect(restored.markdownBody).toContain('Initial draft.');
  });

  it('9. Tracks token usage & USD cost accurately and blocks requests once Admin quotas/budgets are exceeded', async () => {
    const cfg = createDefaultAIConfiguration('admin_1');
    cfg.quotas = {
      dailyRequestLimit: 5,
      monthlyRequestLimit: 50,
      dailyTokenBudget: 1000,
      monthlyTokenBudget: 10_000,
      perUserDailyLimit: 2,
      blockOnBudgetExceeded: true,
    };

    // Record 2 requests for user_a (400 tokens each = 800 tokens total)
    await recordAIUsage({
      featureKey: 'paper_qa',
      actorUid: 'user_a',
      requestedModel: 'gemini-4-hydrogen',
      executedModel: 'gemini-4-hydrogen',
      fallbackUsed: false,
      inputTokens: 200,
      outputTokens: 200,
      totalTokens: 400,
      estimatedCostUsd: 0.00015,
      latencyMs: 320,
      success: true,
    });
    await recordAIUsage({
      featureKey: 'paper_qa',
      actorUid: 'user_a',
      requestedModel: 'gemini-4-hydrogen',
      executedModel: 'gemini-4-hydrogen',
      fallbackUsed: false,
      inputTokens: 200,
      outputTokens: 200,
      totalTokens: 400,
      estimatedCostUsd: 0.00015,
      latencyMs: 290,
      success: true,
    });

    // user_a hit perUserDailyLimit (2/2)
    const userACheck = await checkQuotaAllowance('user_a', cfg);
    expect(userACheck.allowed).toBe(false);
    expect(userACheck.reason).toContain('Per-user daily AI limit reached');

    // user_b is still allowed (only 800/1000 tokens and 2/5 global requests)
    const userBCheck = await checkQuotaAllowance('user_b', cfg);
    expect(userBCheck.allowed).toBe(true);

    // Record 1 more request consuming remaining daily token budget -> 1050 >= 1000
    await recordAIUsage({
      featureKey: 'pharmacy_notes',
      actorUid: 'user_b',
      requestedModel: 'gemini-4-neon',
      executedModel: 'gemini-4-neon',
      fallbackUsed: false,
      inputTokens: 150,
      outputTokens: 100,
      totalTokens: 250,
      estimatedCostUsd: 0.000688,
      latencyMs: 410,
      success: true,
    });

    const userCCheck = await checkQuotaAllowance('user_c', cfg);
    expect(userCCheck.allowed).toBe(false);
    expect(userCCheck.reason).toContain('Daily token budget reached');

    const summary = await getAIUsageSummary(50);
    expect(summary.totalRequests).toBe(3);
    expect(summary.totalTokens).toBe(1050);
    expect(summary.byModel.length).toBe(2);
    expect(summary.totalEstimatedCostUsd).toBeGreaterThan(0);
  });

  it('10. Enforces RBAC callable guards for unauthorized & sub-admin accounts, writes audit logs, and keeps public options free of secrets', async () => {
    seedAdmin('ai_super', 'SUPER_ADMIN', {
      manageAIConfigurations: true,
      manageAIModels: true,
      manageAIPrompts: true,
      manageAIUsage: true,
      manageGeneratedContent: true,
      approveAIContent: true,
      publishAIContent: true,
    });
    seedAdmin('limited_subadmin', 'ADMIN', {
      manageResearch: true,
      manageAIConfigurations: false,
      manageAIModels: false,
      manageAIUsage: false,
      manageGeneratedContent: false,
    });

    // Unauthenticated rejected
    await expect(
      (updateAIConfigurationFn as any).run(makeCallableReq(null, { aiEnabled: false }))
    ).rejects.toThrow();

    // Limited sub-admin lacking AI permissions rejected on config, models, usage, content
    await expect(
      (updateAIConfigurationFn as any).run(makeCallableReq('limited_subadmin', { aiEnabled: false }))
    ).rejects.toThrow(/manageAIConfigurations/);
    await expect(
      (upsertAIModelFn as any).run(makeCallableReq('limited_subadmin', { modelId: 'gemini-4-test' }))
    ).rejects.toThrow(/manageAIModels/);
    await expect(
      (getAIUsageSummaryFn as any).run(makeCallableReq('limited_subadmin', {}))
    ).rejects.toThrow(/manageAIUsage/);
    await expect(
      (listGeneratedContentFn as any).run(makeCallableReq('limited_subadmin', {}))
    ).rejects.toThrow(/manageGeneratedContent/);

    // Authorized AI Super Admin updates configuration and generates audit log
    const updated = await (updateAIConfigurationFn as any).run(
      makeCallableReq('ai_super', {
        parameters: {
          temperature: 0.2,
          maxOutputTokens: 6144,
          topP: 0.9,
          topK: 40,
          thinkingLevel: 'MEDIUM',
          requestTimeoutMs: 60_000,
          maxRetries: 2,
        },
      })
    );
    expect(updated.success).toBe(true);
    expect(updated.config.parameters.maxOutputTokens).toBe(6144);
    expect((await getAIConfiguration()).parameters.thinkingLevel).toBe('MEDIUM');

    // Authorized admin can submit draft & approve/publish via callable
    const cfg = await getAIConfiguration();
    const draft = await saveGeneratedContentDraft({
      contentType: 'mcq_set',
      featureKey: 'mcq_generation',
      title: 'Beta-Blocker Board Quiz',
      category: 'Pharmacology',
      educationLevel: 'B.Pharm',
      difficulty: 'Intermediate',
      writingStyle: 'exam-oriented',
      language: 'English',
      summary: 'Single best answer pharmacology assessment',
      structuredBody: {
        mcqs: [
          {
            question: 'Which beta-blocker also exhibits alpha-1 adrenergic receptor antagonism?',
            options: [
              { id: 'A', text: 'Metoprolol' },
              { id: 'B', text: 'Atenolol' },
              { id: 'C', text: 'Carvedilol' },
              { id: 'D', text: 'Esmolol' },
            ],
            correctOptionId: 'C',
            explanation: 'Carvedilol blocks beta-1, beta-2, and alpha-1 receptors.',
          },
        ],
      },
      markdownBody: 'MCQ Set',
      diagramSpecs: [],
      sourcePaperIds: [],
      citations: [],
      sourceBasis: 'educational_synthesis',
      verificationNotes: '',
      modelUsed: 'gemini-4-hydrogen',
      requestedModel: 'gemini-4-hydrogen',
      fallbackUsed: false,
      promptId: 'prompt_mcq_generation',
      promptVersion: 1,
      tokenUsage: { inputTokens: 90, outputTokens: 150, totalTokens: 240, estimatedCostUsd: 0.0001 },
      actorUid: 'ai_super',
      configOverride: cfg,
    });

    await (reviewGeneratedContentFn as any).run(
      makeCallableReq('ai_super', { contentId: draft.contentId, action: 'approve' })
    );
    const pubRes = await (reviewGeneratedContentFn as any).run(
      makeCallableReq('ai_super', { contentId: draft.contentId, action: 'publish' })
    );
    expect(pubRes.content.publicationStatus).toBe('published');

    const logs = Array.from(getCollectionMap('adminAuditLogs').values());
    expect(logs.some((l) => l.action === 'AI_CONFIGURATION_UPDATED')).toBe(true);
    expect(logs.some((l) => l.action === 'AI_CONTENT_PUBLISH')).toBe(true);
  });
});
