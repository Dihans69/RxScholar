import fs from 'node:fs';
import path from 'node:path';
import {
  DEFAULT_PHARMACY_AI_PROMPTS,
  DEFAULT_PHARMACY_AI_SETTINGS,
  DEFAULT_PHARMACY_MEMBERSHIP_LIMITS,
  DEFAULT_PHARMACY_NOTE_TEMPLATES,
  DEFAULT_PHARMACY_TRUSTED_SOURCES,
  INITIAL_BOARDS,
  INITIAL_COURSES,
  INITIAL_REGULATIONS,
  INITIAL_SEMESTERS,
  INITIAL_SUBJECTS,
  INITIAL_UNITS,
  SAMPLE_GENERATED_PHARMACY_NOTE,
} from '../data/pharmacySyllabusData';
import type {
  AcademicProgramLevel,
  FlashcardReviewRating,
  GeneratedPharmacyNote,
  GeneratedPharmacyNoteSection,
  PharmacyActivityEvent,
  PharmacyAIGenerationJob,
  PharmacyAIPromptConfig,
  PharmacyAIPromptVersion,
  PharmacyAISettingsConfig,
  PharmacyCourseProgram,
  PharmacyFlashcard,
  PharmacyLearningProgressSummary,
  PharmacyMembershipTierLimit,
  PharmacyNoteFeedbackReport,
  PharmacyNoteTemplateConfig,
  PharmacyNoteVersion,
  PharmacyPersonalAnnotation,
  PharmacyPromptFeatureKey,
  PharmacyQuizAttempt,
  PharmacyQuizAttemptAnswer,
  PharmacyQuizSet,
  PharmacyStudyGoal,
  PharmacyTrustedSourceConfig,
  PharmacyUsageLog,
  PharmacyUserSyllabus,
  SyllabusRegulation,
  SyllabusSemester,
  SyllabusSubject,
  SyllabusTopic,
  SyllabusUnit,
  TopicProgressStatus,
  UniversityBoard,
} from '../types/pharmacyNotesTypes';
import { IntegrationConfigService } from './integrationConfigService';

const STORE_FILE = path.join(process.cwd(), '.data', 'pharmacy-notes-db.json');

export interface PharmacyActor {
  uid: string;
  email?: string;
  isAdmin: boolean;
}

export class PharmacyQuotaError extends Error {
  public statusCode = 429;
  constructor(message: string) {
    super(message);
    this.name = 'PharmacyQuotaError';
  }
}

export class PharmacyAccessError extends Error {
  public statusCode = 403;
  constructor(message: string) {
    super(message);
    this.name = 'PharmacyAccessError';
  }
}

export class PharmacyNotFoundError extends Error {
  public statusCode = 404;
  constructor(message: string) {
    super(message);
    this.name = 'PharmacyNotFoundError';
  }
}

export interface PharmacySyllabusCatalogState {
  courses: PharmacyCourseProgram[];
  boards: UniversityBoard[];
  regulations: SyllabusRegulation[];
  semesters: SyllabusSemester[];
  subjects: SyllabusSubject[];
  units: SyllabusUnit[];
}

interface PersistedPharmacyNotesDB {
  catalog: PharmacySyllabusCatalogState;
  templates: Record<string, PharmacyNoteTemplateConfig>;
  prompts: Record<string, PharmacyAIPromptConfig>;
  promptVersions: PharmacyAIPromptVersion[];
  aiSettings: PharmacyAISettingsConfig;
  sources: Record<string, PharmacyTrustedSourceConfig>;
  tierLimits: Record<string, PharmacyMembershipTierLimit>;
  userPlans: Record<string, string>;
  notes: Record<string, GeneratedPharmacyNote>;
  noteVersions: Record<string, PharmacyNoteVersion[]>;
  annotations: Record<string, PharmacyPersonalAnnotation[]>;
  userSyllabi: Record<string, PharmacyUserSyllabus>;
  quizzes: Record<string, PharmacyQuizSet>;
  quizAttempts: PharmacyQuizAttempt[];
  flashcards: Record<string, PharmacyFlashcard>;
  topicProgress: Record<string, Record<string, TopicProgressStatus>>;
  studyGoals: Record<string, PharmacyStudyGoal[]>;
  activityEvents: PharmacyActivityEvent[];
  aiJobs: Record<string, PharmacyAIGenerationJob>;
  usageLogs: PharmacyUsageLog[];
  feedbackReports: Record<string, PharmacyNoteFeedbackReport>;
}

function countWordsInSections(sections: GeneratedPharmacyNoteSection[], personalNotes = ''): number {
  const joined = [
    ...sections.map((s) => `${s.title || ''} ${s.content || ''}`),
    personalNotes || '',
  ]
    .join(' ')
    .replace(/<[^>]+>/g, ' ')
    .trim();
  if (!joined) return 0;
  return joined.split(/\s+/).filter(Boolean).length;
}

function buildInitialState(): PersistedPharmacyNotesDB {
  const templates: Record<string, PharmacyNoteTemplateConfig> = {};
  for (const t of DEFAULT_PHARMACY_NOTE_TEMPLATES) {
    templates[t.id] = { ...t };
  }

  const prompts: Record<string, PharmacyAIPromptConfig> = {};
  const promptVersions: PharmacyAIPromptVersion[] = [];
  for (const p of DEFAULT_PHARMACY_AI_PROMPTS) {
    prompts[p.id] = { ...p };
    promptVersions.push({
      id: `pver_${p.id}_v1`,
      promptId: p.id,
      versionNumber: p.currentVersion || 1,
      name: p.name,
      systemInstruction: p.systemInstruction,
      userPromptTemplate: p.userPromptTemplate,
      changeNote: 'Initial Admin baseline prompt',
      changedBy: 'system',
      createdAt: p.createdAt,
    });
  }

  const sources: Record<string, PharmacyTrustedSourceConfig> = {};
  for (const s of DEFAULT_PHARMACY_TRUSTED_SOURCES) {
    sources[s.id] = { ...s };
  }

  const tierLimits: Record<string, PharmacyMembershipTierLimit> = {};
  for (const lim of DEFAULT_PHARMACY_MEMBERSHIP_LIMITS) {
    tierLimits[lim.planId] = { ...lim };
  }

  const sampleNote: GeneratedPharmacyNote = {
    ...SAMPLE_GENERATED_PHARMACY_NOTE,
    ownerId: 'system-admin',
    originType: 'admin-published',
    publicationStatus: 'published',
    revisionNumber: 1,
  };

  return {
    catalog: {
      courses: INITIAL_COURSES.map((c, idx) => ({ ...c, enabled: c.enabled ?? true, sortOrder: c.sortOrder ?? idx + 1 })),
      boards: INITIAL_BOARDS.map((b, idx) => ({ ...b, enabled: b.enabled ?? true, sortOrder: b.sortOrder ?? idx + 1 })),
      regulations: INITIAL_REGULATIONS.map((r) => ({ ...r, enabled: r.enabled ?? true })),
      semesters: INITIAL_SEMESTERS.map((s, idx) => ({ ...s, enabled: s.enabled ?? true, sortOrder: s.sortOrder ?? idx + 1 })),
      subjects: INITIAL_SUBJECTS.map((s, idx) => ({ ...s, enabled: s.enabled ?? true, sortOrder: s.sortOrder ?? idx + 1 })),
      units: INITIAL_UNITS.map((u, idx) => ({
        ...u,
        enabled: u.enabled ?? true,
        sortOrder: u.sortOrder ?? idx + 1,
        topics: (u.topics || []).map((t, tidx) => ({ ...t, enabled: t.enabled ?? true, sortOrder: t.sortOrder ?? tidx + 1 })),
      })),
    },
    templates,
    prompts,
    promptVersions,
    aiSettings: { ...DEFAULT_PHARMACY_AI_SETTINGS },
    sources,
    tierLimits,
    userPlans: {},
    notes: { [sampleNote.id]: sampleNote },
    noteVersions: {
      [sampleNote.id]: [
        {
          id: `nver_${sampleNote.id}_1`,
          noteId: sampleNote.id,
          ownerId: sampleNote.ownerId,
          versionNumber: 1,
          label: 'Admin Published Baseline',
          title: sampleNote.title,
          sections: sampleNote.sections,
          wordCount: sampleNote.wordCount,
          createdBy: 'system-admin',
          createdAt: sampleNote.createdAt,
        },
      ],
    },
    annotations: {},
    userSyllabi: {},
    quizzes: {},
    quizAttempts: [],
    flashcards: {},
    topicProgress: {},
    studyGoals: {},
    activityEvents: [],
    aiJobs: {},
    usageLogs: [],
    feedbackReports: {},
  };
}

class PharmacyNotesRepositoryClass {
  private db: PersistedPharmacyNotesDB;

  constructor() {
    this.db = this.load();
  }

  private load(): PersistedPharmacyNotesDB {
    const fallback = buildInitialState();
    try {
      if (!fs.existsSync(STORE_FILE)) {
        this.persistState(fallback);
        return fallback;
      }
      const raw = fs.readFileSync(STORE_FILE, 'utf8');
      const parsed = JSON.parse(raw) as Partial<PersistedPharmacyNotesDB>;
      return {
        catalog: {
          courses: parsed.catalog?.courses?.length ? parsed.catalog.courses : fallback.catalog.courses,
          boards: parsed.catalog?.boards?.length ? parsed.catalog.boards : fallback.catalog.boards,
          regulations: parsed.catalog?.regulations?.length ? parsed.catalog.regulations : fallback.catalog.regulations,
          semesters: parsed.catalog?.semesters?.length ? parsed.catalog.semesters : fallback.catalog.semesters,
          subjects: parsed.catalog?.subjects?.length ? parsed.catalog.subjects : fallback.catalog.subjects,
          units: parsed.catalog?.units?.length ? parsed.catalog.units : fallback.catalog.units,
        },
        templates: Object.keys(parsed.templates || {}).length ? parsed.templates! : fallback.templates,
        prompts: Object.keys(parsed.prompts || {}).length ? parsed.prompts! : fallback.prompts,
        promptVersions: parsed.promptVersions?.length ? parsed.promptVersions : fallback.promptVersions,
        aiSettings: parsed.aiSettings ? { ...fallback.aiSettings, ...parsed.aiSettings } : fallback.aiSettings,
        sources: Object.keys(parsed.sources || {}).length ? parsed.sources! : fallback.sources,
        tierLimits: Object.keys(parsed.tierLimits || {}).length ? parsed.tierLimits! : fallback.tierLimits,
        userPlans: parsed.userPlans || {},
        notes: parsed.notes || fallback.notes,
        noteVersions: parsed.noteVersions || fallback.noteVersions,
        annotations: parsed.annotations || {},
        userSyllabi: parsed.userSyllabi || {},
        quizzes: parsed.quizzes || {},
        quizAttempts: parsed.quizAttempts || [],
        flashcards: parsed.flashcards || {},
        topicProgress: parsed.topicProgress || {},
        studyGoals: parsed.studyGoals || {},
        activityEvents: parsed.activityEvents || [],
        aiJobs: parsed.aiJobs || {},
        usageLogs: parsed.usageLogs || [],
        feedbackReports: parsed.feedbackReports || {},
      };
    } catch {
      return fallback;
    }
  }

  private persistState(state: PersistedPharmacyNotesDB): void {
    try {
      const dir = path.dirname(STORE_FILE);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      const tmp = `${STORE_FILE}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(state, null, 2), 'utf8');
      fs.renameSync(tmp, STORE_FILE);
    } catch {
      // Safe fallback in read-only runtimes
    }
  }

  private save(): void {
    this.persistState(this.db);
  }

  private async syncFirestoreDoc(collectionName: string, docId: string, data: Record<string, unknown>): Promise<void> {
    const fsDb = IntegrationConfigService.getAdminFirestore();
    if (!fsDb) return;
    try {
      await fsDb.collection(collectionName).doc(docId).set(data, { merge: true });
    } catch {
      // Best-effort Firestore mirror
    }
  }

  private async deleteFirestoreDoc(collectionName: string, docId: string): Promise<void> {
    const fsDb = IntegrationConfigService.getAdminFirestore();
    if (!fsDb) return;
    try {
      await fsDb.collection(collectionName).doc(docId).delete();
    } catch {
      // Best-effort Firestore mirror
    }
  }

  // ====================================================
  // 1. CATALOG (COURSES, BOARDS, REGULATIONS, SEMESTERS, SUBJECTS, UNITS, TOPICS)
  // ====================================================

  public getPublicCatalog(): PharmacySyllabusCatalogState {
    const sortFn = <T extends { sortOrder?: number }>(arr: T[]) =>
      [...arr].sort((a, b) => (a.sortOrder ?? 999) - (b.sortOrder ?? 999));

    return {
      courses: sortFn(this.db.catalog.courses.filter((c) => c.enabled !== false)),
      boards: sortFn(this.db.catalog.boards.filter((b) => b.enabled !== false)),
      regulations: this.db.catalog.regulations.filter((r) => r.enabled !== false),
      semesters: sortFn(this.db.catalog.semesters.filter((s) => s.enabled !== false)),
      subjects: sortFn(this.db.catalog.subjects.filter((s) => s.enabled !== false)),
      units: sortFn(
        this.db.catalog.units
          .filter((u) => u.enabled !== false)
          .map((u) => ({
            ...u,
            topics: sortFn((u.topics || []).filter((t) => t.enabled !== false)),
          }))
      ),
    };
  }

  public getAdminCatalog(): PharmacySyllabusCatalogState {
    return this.db.catalog;
  }

  private normalizeCatalogEntityType(
    entityType: string
  ): 'course' | 'board' | 'regulation' | 'semester' | 'subject' | 'unit' | 'topic' {
    switch (String(entityType || '').toLowerCase()) {
      case 'course':
      case 'courses':
        return 'course';
      case 'board':
      case 'boards':
        return 'board';
      case 'regulation':
      case 'regulations':
        return 'regulation';
      case 'semester':
      case 'semesters':
        return 'semester';
      case 'subject':
      case 'subjects':
        return 'subject';
      case 'unit':
      case 'units':
        return 'unit';
      case 'topic':
      case 'topics':
        return 'topic';
      default:
        throw new Error(`Unsupported catalog entityType '${entityType}'.`);
    }
  }

  public upsertCatalogItem(
    entityType:
      | 'course'
      | 'courses'
      | 'board'
      | 'boards'
      | 'regulation'
      | 'regulations'
      | 'semester'
      | 'semesters'
      | 'subject'
      | 'subjects'
      | 'unit'
      | 'units'
      | 'topic'
      | 'topics',
    payload: any
  ): PharmacySyllabusCatalogState {
    if (!payload || typeof payload !== 'object') {
      throw new Error('Catalog item payload is required.');
    }
    const normalizedType = this.normalizeCatalogEntityType(entityType);
    const id = String(payload.id || `${normalizedType}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);

    const upsertArray = <T extends { id: string }>(arr: T[], item: T) => {
      const idx = arr.findIndex((x) => x.id === item.id);
      if (idx >= 0) arr[idx] = { ...arr[idx], ...item };
      else arr.push(item);
    };

    switch (normalizedType) {
      case 'course':
        upsertArray(this.db.catalog.courses, {
          enabled: true,
          durationYears: 4,
          category: 'Pharmaceutical Sciences',
          ...payload,
          id,
        } as PharmacyCourseProgram);
        break;
      case 'board':
        upsertArray(this.db.catalog.boards, {
          enabled: true,
          country: 'India',
          isOfficialRegulatoryBody: false,
          ...payload,
          id,
        } as UniversityBoard);
        break;
      case 'regulation':
        upsertArray(this.db.catalog.regulations, {
          enabled: true,
          verificationStatus: 'verified-source',
          lastVerifiedDate: new Date().toISOString().slice(0, 10),
          effectiveYear: new Date().getFullYear(),
          version: 'v1.0',
          academicYear: `${new Date().getFullYear()}-${new Date().getFullYear() + 1}`,
          ...payload,
          id,
        } as SyllabusRegulation);
        break;
      case 'semester':
        upsertArray(this.db.catalog.semesters, {
          enabled: true,
          semesterNumber: 1,
          ...payload,
          id,
        } as SyllabusSemester);
        break;
      case 'subject':
        upsertArray(this.db.catalog.subjects, {
          enabled: true,
          subjectCategory: 'pharmacology',
          ...payload,
          id,
        } as SyllabusSubject);
        break;
      case 'unit':
        upsertArray(this.db.catalog.units, {
          enabled: true,
          unitNumber: 1,
          topics: [],
          ...payload,
          id,
        } as SyllabusUnit);
        break;
      case 'topic': {
        const unitId = String(payload.unitId || '');
        const unit = this.db.catalog.units.find((u) => u.id === unitId);
        if (!unit) throw new PharmacyNotFoundError(`Target unit '${unitId}' not found.`);
        const topic: SyllabusTopic = {
          enabled: true,
          gpatWeightage: 'Medium',
          estimatedStudyMinutes: 45,
          ...payload,
          id,
          unitId,
        };
        upsertArray(unit.topics, topic);
        break;
      }
    }

    this.save();
    void this.syncFirestoreDoc('pharmacySyllabusCatalog', 'master', this.db.catalog as unknown as Record<string, unknown>);
    return this.db.catalog;
  }

  public deleteCatalogItem(
    entityType:
      | 'course'
      | 'courses'
      | 'board'
      | 'boards'
      | 'regulation'
      | 'regulations'
      | 'semester'
      | 'semesters'
      | 'subject'
      | 'subjects'
      | 'unit'
      | 'units'
      | 'topic'
      | 'topics',
    id: string,
    unitId?: string
  ): PharmacySyllabusCatalogState {
    const normalizedType = this.normalizeCatalogEntityType(entityType);
    switch (normalizedType) {
      case 'course':
        this.db.catalog.courses = this.db.catalog.courses.filter((x) => x.id !== id);
        break;
      case 'board':
        this.db.catalog.boards = this.db.catalog.boards.filter((x) => x.id !== id);
        break;
      case 'regulation':
        this.db.catalog.regulations = this.db.catalog.regulations.filter((x) => x.id !== id);
        break;
      case 'semester':
        this.db.catalog.semesters = this.db.catalog.semesters.filter((x) => x.id !== id);
        break;
      case 'subject':
        this.db.catalog.subjects = this.db.catalog.subjects.filter((x) => x.id !== id);
        this.db.catalog.units = this.db.catalog.units.filter((u) => u.subjectId !== id);
        break;
      case 'unit':
        this.db.catalog.units = this.db.catalog.units.filter((x) => x.id !== id);
        break;
      case 'topic': {
        this.db.catalog.units = this.db.catalog.units.map((u) =>
          !unitId || u.id === unitId ? { ...u, topics: u.topics.filter((t) => t.id !== id) } : u
        );
        break;
      }
    }
    this.save();
    void this.syncFirestoreDoc('pharmacySyllabusCatalog', 'master', this.db.catalog as unknown as Record<string, unknown>);
    return this.db.catalog;
  }

  // ====================================================
  // 2. TEMPLATES, PROMPTS, AI SETTINGS, SOURCES, MEMBERSHIP
  // ====================================================

  public listTemplates(onlyEnabled = false): PharmacyNoteTemplateConfig[] {
    const all = Object.values(this.db.templates);
    return onlyEnabled ? all.filter((t) => t.enabled !== false) : all;
  }

  public upsertTemplate(payload: Partial<PharmacyNoteTemplateConfig>, adminId: string): PharmacyNoteTemplateConfig {
    const id = payload.id || `tpl_${Date.now()}`;
    const existing = this.db.templates[id];
    const next: PharmacyNoteTemplateConfig = {
      id,
      name: String(payload.name || existing?.name || 'Custom Pharmacy Template'),
      description: String(payload.description || existing?.description || ''),
      noteType: payload.noteType || existing?.noteType || 'complete-detailed',
      adaptiveProfile: payload.adaptiveProfile || existing?.adaptiveProfile || 'general-pharmacy',
      applicableLevels: payload.applicableLevels || existing?.applicableLevels || ['undergraduate'],
      applicableSubjects: payload.applicableSubjects || existing?.applicableSubjects || ['all'],
      defaultSections: payload.defaultSections || existing?.defaultSections || [],
      defaultLengthWords: Number(payload.defaultLengthWords ?? existing?.defaultLengthWords ?? 1500),
      defaultExplanationLevel: payload.defaultExplanationLevel || existing?.defaultExplanationLevel || 'standard-academic',
      formattingInstructions: String(payload.formattingInstructions ?? existing?.formattingInstructions ?? ''),
      enabled: payload.enabled ?? existing?.enabled ?? true,
      isDefault: payload.isDefault ?? existing?.isDefault ?? false,
      updatedBy: adminId,
      updatedAt: new Date().toISOString(),
    };
    this.db.templates[id] = next;
    this.save();
    void this.syncFirestoreDoc('pharmacyNoteTemplates', id, next as unknown as Record<string, unknown>);
    return next;
  }

  public duplicateTemplate(templateId: string, adminId: string): PharmacyNoteTemplateConfig {
    const src = this.db.templates[templateId];
    if (!src) throw new PharmacyNotFoundError('Template not found.');
    const copyId = `tpl_${Date.now()}`;
    const copy: PharmacyNoteTemplateConfig = {
      ...src,
      id: copyId,
      name: `${src.name} (Copy)`,
      isDefault: false,
      updatedBy: adminId,
      updatedAt: new Date().toISOString(),
    };
    this.db.templates[copyId] = copy;
    this.save();
    return copy;
  }

  public deleteTemplate(templateId: string): void {
    delete this.db.templates[templateId];
    this.save();
    void this.deleteFirestoreDoc('pharmacyNoteTemplates', templateId);
  }

  public listPrompts(featureKey?: PharmacyPromptFeatureKey): PharmacyAIPromptConfig[] {
    const list = Object.values(this.db.prompts);
    return featureKey ? list.filter((p) => p.featureKey === featureKey) : list;
  }

  public getActivePromptForFeature(featureKey: PharmacyPromptFeatureKey): PharmacyAIPromptConfig | undefined {
    const matches = Object.values(this.db.prompts).filter((p) => p.featureKey === featureKey && p.enabled);
    return matches.find((p) => p.isDefaultForFeature) || matches[0];
  }

  public upsertPrompt(
    payload: Partial<PharmacyAIPromptConfig> & { changeNote?: string },
    adminId: string
  ): PharmacyAIPromptConfig {
    const now = new Date().toISOString();
    const id = payload.id || `prompt_${Date.now()}`;
    const existing = this.db.prompts[id];
    const nextVersion = existing ? (existing.currentVersion || 1) + 1 : 1;

    const next: PharmacyAIPromptConfig = {
      id,
      name: String(payload.name || existing?.name || 'Custom Pharmacy Prompt'),
      featureKey: (payload.featureKey || existing?.featureKey || 'note_generation') as PharmacyPromptFeatureKey,
      description: String(payload.description ?? existing?.description ?? ''),
      systemInstruction: String(payload.systemInstruction ?? existing?.systemInstruction ?? ''),
      userPromptTemplate: String(payload.userPromptTemplate ?? existing?.userPromptTemplate ?? ''),
      variables: Array.isArray(payload.variables) ? payload.variables : existing?.variables || [],
      modelOverride: payload.modelOverride !== undefined ? payload.modelOverride : existing?.modelOverride,
      temperatureOverride:
        payload.temperatureOverride !== undefined ? payload.temperatureOverride : existing?.temperatureOverride,
      enabled: payload.enabled ?? existing?.enabled ?? true,
      isDefaultForFeature: payload.isDefaultForFeature ?? existing?.isDefaultForFeature ?? false,
      currentVersion: nextVersion,
      updatedBy: adminId,
      createdAt: existing?.createdAt || now,
      updatedAt: now,
    };

    if (next.isDefaultForFeature) {
      for (const other of Object.values(this.db.prompts)) {
        if (other.featureKey === next.featureKey && other.id !== id) {
          other.isDefaultForFeature = false;
        }
      }
    }

    this.db.prompts[id] = next;
    const versionEntry: PharmacyAIPromptVersion = {
      id: `pver_${id}_v${nextVersion}_${Date.now()}`,
      promptId: id,
      versionNumber: nextVersion,
      name: next.name,
      systemInstruction: next.systemInstruction,
      userPromptTemplate: next.userPromptTemplate,
      changeNote: payload.changeNote || (existing ? 'Admin prompt update' : 'Prompt created'),
      changedBy: adminId,
      createdAt: now,
    };
    this.db.promptVersions.unshift(versionEntry);
    this.save();
    void this.syncFirestoreDoc('pharmacyPromptTemplates', id, next as unknown as Record<string, unknown>);
    return next;
  }

  public getPromptVersions(promptId: string): PharmacyAIPromptVersion[] {
    return this.db.promptVersions
      .filter((v) => v.promptId === promptId)
      .sort((a, b) => b.versionNumber - a.versionNumber);
  }

  public rollbackPromptVersion(promptId: string, versionNumber: number, adminId: string): PharmacyAIPromptConfig {
    const existing = this.db.prompts[promptId];
    if (!existing) throw new PharmacyNotFoundError('Prompt not found.');
    const target = this.db.promptVersions.find(
      (v) => v.promptId === promptId && v.versionNumber === Number(versionNumber)
    );
    if (!target) throw new PharmacyNotFoundError(`Prompt version ${versionNumber} not found.`);
    return this.upsertPrompt(
      {
        id: promptId,
        name: target.name,
        systemInstruction: target.systemInstruction,
        userPromptTemplate: target.userPromptTemplate,
        changeNote: `Rolled back to v${versionNumber}`,
      },
      adminId
    );
  }

  public getAISettings(): PharmacyAISettingsConfig {
    return this.db.aiSettings;
  }

  public updateAISettings(patch: Partial<PharmacyAISettingsConfig>, adminId: string): PharmacyAISettingsConfig {
    const cur = this.db.aiSettings;
    const next: PharmacyAISettingsConfig = {
      ...cur,
      ...patch,
      id: 'global',
      featureModels: { ...cur.featureModels, ...(patch.featureModels || {}) },
      spacedRepetition: { ...cur.spacedRepetition, ...(patch.spacedRepetition || {}) },
      models: Array.isArray(patch.models) ? patch.models : cur.models,
      updatedBy: adminId,
      updatedAt: new Date().toISOString(),
    };
    this.db.aiSettings = next;
    this.save();
    void this.syncFirestoreDoc('pharmacyAISettings', 'global', next as unknown as Record<string, unknown>);
    return next;
  }

  public listSources(onlyEnabled = false): PharmacyTrustedSourceConfig[] {
    const all = Object.values(this.db.sources).sort((a, b) => a.priority - b.priority);
    return onlyEnabled ? all.filter((s) => s.enabled !== false) : all;
  }

  public upsertSource(payload: Partial<PharmacyTrustedSourceConfig>): PharmacyTrustedSourceConfig {
    const id = payload.id || `psrc_${Date.now()}`;
    const existing = this.db.sources[id];
    const next: PharmacyTrustedSourceConfig = {
      id,
      name: String(payload.name || existing?.name || 'Custom Academic Source'),
      category: payload.category || existing?.category || 'academic-index',
      baseUrl: String(payload.baseUrl || existing?.baseUrl || ''),
      priority: Number(payload.priority ?? existing?.priority ?? 20),
      updateFrequency: payload.updateFrequency || existing?.updateFrequency || 'real-time',
      enabled: payload.enabled ?? existing?.enabled ?? true,
      requiresApiKey: payload.requiresApiKey ?? existing?.requiresApiKey ?? false,
      lastCheckedAt: existing?.lastCheckedAt || null,
      lastSuccessfulAt: existing?.lastSuccessfulAt || null,
      lastFailureMessage: existing?.lastFailureMessage || null,
      notes: payload.notes ?? existing?.notes ?? '',
    };
    this.db.sources[id] = next;
    this.save();
    void this.syncFirestoreDoc('pharmacySources', id, next as unknown as Record<string, unknown>);
    return next;
  }

  public deleteSource(sourceId: string): void {
    delete this.db.sources[sourceId];
    this.save();
    void this.deleteFirestoreDoc('pharmacySources', sourceId);
  }

  public recordSourceHealthCheck(sourceId: string, ok: boolean, message?: string): PharmacyTrustedSourceConfig | null {
    const src = this.db.sources[sourceId];
    if (!src) return null;
    const now = new Date().toISOString();
    src.lastCheckedAt = now;
    if (ok) {
      src.lastSuccessfulAt = now;
      src.lastFailureMessage = null;
    } else {
      src.lastFailureMessage = message || 'Health check failed';
    }
    this.save();
    return src;
  }

  public listMembershipLimits(): PharmacyMembershipTierLimit[] {
    return Object.values(this.db.tierLimits);
  }

  public updateMembershipLimit(planId: string, patch: Partial<PharmacyMembershipTierLimit>): PharmacyMembershipTierLimit {
    const cur = this.db.tierLimits[planId] || {
      planId,
      planName: planId,
      enabled: true,
      dailyNoteGenerations: 5,
      monthlyNoteGenerations: 60,
      dailyToolActions: 20,
      maxSavedNotes: 50,
      maxUserSyllabi: 3,
      allowAdvancedResearchNotes: true,
      allowAIExplanations: true,
      allowDiagramsAndStructures: true,
      allowExamPrepGenerator: true,
      allowFlashcardsSpacedRepetition: true,
      allowSyllabusExtraction: true,
      allowPdfDocxExport: true,
    };
    const next: PharmacyMembershipTierLimit = { ...cur, ...patch, planId };
    this.db.tierLimits[planId] = next;
    this.save();
    void this.syncFirestoreDoc('pharmacyMembershipLimits', planId, next as unknown as Record<string, unknown>);
    return next;
  }

  public getUserPlan(uid: string): string {
    return this.db.userPlans[uid] || 'free';
  }

  public setUserPlan(uid: string, planId: string): void {
    if (!this.db.tierLimits[planId]) {
      throw new PharmacyNotFoundError(`Membership plan '${planId}' not found.`);
    }
    this.db.userPlans[uid] = planId;
    this.save();
  }

  public getTierForActor(actor: PharmacyActor): PharmacyMembershipTierLimit {
    if (actor.isAdmin) {
      return this.db.tierLimits.professional || DEFAULT_PHARMACY_MEMBERSHIP_LIMITS[2];
    }
    const planId = this.getUserPlan(actor.uid);
    return this.db.tierLimits[planId] || this.db.tierLimits.free || DEFAULT_PHARMACY_MEMBERSHIP_LIMITS[0];
  }

  public checkQuota(
    actor: PharmacyActor,
    kind: 'generate_note' | 'ai_tool' | 'save_note' | 'upload_syllabus',
    featureFlag?: keyof PharmacyMembershipTierLimit
  ): void {
    if (actor.isAdmin) return;
    const tier = this.getTierForActor(actor);
    if (!tier.enabled) {
      throw new PharmacyAccessError(`Membership tier '${tier.planName}' is currently disabled.`);
    }
    if (featureFlag && tier[featureFlag] === false) {
      throw new PharmacyAccessError(
        `Your current plan (${tier.planName}) does not include this feature (${String(featureFlag)}).`
      );
    }

    const now = new Date();
    const dayPrefix = now.toISOString().slice(0, 10);
    const monthPrefix = now.toISOString().slice(0, 7);

    // Check global daily ceiling for AI requests
    if (kind === 'generate_note' || kind === 'ai_tool') {
      const globalTodayCount = this.db.usageLogs.filter(
        (l) => l.timestamp.startsWith(dayPrefix) && l.success
      ).length;
      if (globalTodayCount >= (this.db.aiSettings.dailyGlobalRequestLimit || 2500)) {
        throw new PharmacyQuotaError('Global daily AI request cap has been reached. Please try again tomorrow.');
      }
    }

    if (kind === 'generate_note') {
      const userDaily = this.db.usageLogs.filter(
        (l) => l.ownerId === actor.uid && l.action === 'generate_note' && l.timestamp.startsWith(dayPrefix) && l.success
      ).length;
      if (userDaily >= tier.dailyNoteGenerations) {
        throw new PharmacyQuotaError(
          `Daily note generation quota (${tier.dailyNoteGenerations}/day for ${tier.planName}) reached.`
        );
      }
      const userMonthly = this.db.usageLogs.filter(
        (l) => l.ownerId === actor.uid && l.action === 'generate_note' && l.timestamp.startsWith(monthPrefix) && l.success
      ).length;
      if (userMonthly >= tier.monthlyNoteGenerations) {
        throw new PharmacyQuotaError(
          `Monthly note generation quota (${tier.monthlyNoteGenerations}/month for ${tier.planName}) reached.`
        );
      }
    }

    if (kind === 'ai_tool') {
      const userToolsToday = this.db.usageLogs.filter(
        (l) => l.ownerId === actor.uid && l.action !== 'generate_note' && l.timestamp.startsWith(dayPrefix) && l.success
      ).length;
      if (userToolsToday >= tier.dailyToolActions) {
        throw new PharmacyQuotaError(
          `Daily AI study tool quota (${tier.dailyToolActions}/day for ${tier.planName}) reached.`
        );
      }
    }

    if (kind === 'save_note') {
      const userSavedCount = Object.values(this.db.notes).filter((n) => n.ownerId === actor.uid).length;
      if (userSavedCount >= tier.maxSavedNotes) {
        throw new PharmacyQuotaError(
          `Maximum saved notes limit (${tier.maxSavedNotes} for ${tier.planName}) reached.`
        );
      }
    }

    if (kind === 'upload_syllabus') {
      const userSyllabiCount = Object.values(this.db.userSyllabi).filter((s) => s.ownerId === actor.uid).length;
      if (userSyllabiCount >= tier.maxUserSyllabi) {
        throw new PharmacyQuotaError(
          `Maximum custom syllabi limit (${tier.maxUserSyllabi} for ${tier.planName}) reached.`
        );
      }
    }
  }

  public logUsage(entry: Omit<PharmacyUsageLog, 'id' | 'timestamp'>): PharmacyUsageLog {
    const log: PharmacyUsageLog = {
      ...entry,
      id: `plog_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toISOString(),
    };
    this.db.usageLogs.unshift(log);
    if (this.db.usageLogs.length > 5000) {
      this.db.usageLogs = this.db.usageLogs.slice(0, 5000);
    }
    this.save();
    return log;
  }

  // ====================================================
  // 3. NOTES, VERSIONS & ANNOTATIONS
  // ====================================================

  private canReadNote(note: GeneratedPharmacyNote, actor: PharmacyActor): boolean {
    if (actor.isAdmin) return true;
    if (note.ownerId === actor.uid || note.userId === actor.uid) return true;
    return note.publicationStatus === 'published';
  }

  private canWriteNote(note: GeneratedPharmacyNote, actor: PharmacyActor): boolean {
    if (actor.isAdmin) return true;
    return note.ownerId === actor.uid || note.userId === actor.uid;
  }

  public listNotesForUser(
    actor: PharmacyActor,
    filters?: {
      search?: string;
      originType?: string;
      academicLevel?: string;
      subjectName?: string;
      bookmarkedOnly?: boolean;
      archivedOnly?: boolean;
      folderName?: string;
    }
  ): GeneratedPharmacyNote[] {
    let notes = Object.values(this.db.notes).filter((n) => this.canReadNote(n, actor));

    if (filters?.archivedOnly) {
      notes = notes.filter((n) => n.isArchived === true);
    } else {
      notes = notes.filter((n) => n.isArchived !== true);
    }

    if (filters?.bookmarkedOnly) {
      notes = notes.filter((n) => n.isBookmarked === true);
    }
    if (filters?.originType && filters.originType !== 'all') {
      notes = notes.filter((n) => (n.originType || 'ai-generated') === filters.originType);
    }
    if (filters?.academicLevel && filters.academicLevel !== 'all') {
      notes = notes.filter((n) => n.academicLevel === filters.academicLevel);
    }
    if (filters?.subjectName && filters.subjectName !== 'all') {
      notes = notes.filter((n) => n.subjectName === filters.subjectName);
    }
    if (filters?.folderName && filters.folderName !== 'all') {
      notes = notes.filter((n) => n.folderName === filters.folderName);
    }
    if (filters?.search?.trim()) {
      const q = filters.search.trim().toLowerCase();
      notes = notes.filter(
        (n) =>
          n.title.toLowerCase().includes(q) ||
          n.topicName.toLowerCase().includes(q) ||
          n.subjectName.toLowerCase().includes(q) ||
          (n.tags || []).some((t) => t.toLowerCase().includes(q))
      );
    }

    return notes.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  public getNoteForUser(noteId: string, actor: PharmacyActor): GeneratedPharmacyNote {
    const note = this.db.notes[noteId];
    if (!note) throw new PharmacyNotFoundError('Study note not found.');
    if (!this.canReadNote(note, actor)) {
      throw new PharmacyAccessError('You do not have permission to view this private note.');
    }
    return note;
  }

  public createNote(noteInput: GeneratedPharmacyNote, actor: PharmacyActor): GeneratedPharmacyNote {
    this.checkQuota(actor, 'save_note');
    const now = new Date().toISOString();
    const id = noteInput.id || `note_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const wordCount =
      noteInput.wordCount || countWordsInSections(noteInput.sections || [], noteInput.userPersonalNotes);

    const record: GeneratedPharmacyNote = {
      ...noteInput,
      id,
      ownerId: noteInput.ownerId || actor.uid,
      userId: noteInput.userId || actor.uid,
      originType: noteInput.originType || 'ai-generated',
      publicationStatus: noteInput.publicationStatus || 'private',
      revisionNumber: 1,
      wordCount,
      estimatedReadingMinutes: Math.max(1, Math.round(wordCount / 200)),
      createdAt: noteInput.createdAt || now,
      updatedAt: now,
    };

    this.db.notes[id] = record;
    this.db.noteVersions[id] = [
      {
        id: `nver_${id}_1`,
        noteId: id,
        ownerId: record.ownerId,
        versionNumber: 1,
        label: record.originType === 'user-created' ? 'Manual Note Created' : 'Initial AI Note Generated',
        title: record.title,
        sections: record.sections || [],
        diagrams: record.diagrams,
        tables: record.tables,
        wordCount: record.wordCount,
        createdBy: actor.uid,
        createdAt: now,
      },
    ];
    this.recordActivity(actor.uid, 'note_created', record.subjectName, record.topicName);
    this.save();
    void this.syncFirestoreDoc('pharmacyNotes', id, record as unknown as Record<string, unknown>);
    return record;
  }

  public updateNote(
    noteId: string,
    patch: Partial<GeneratedPharmacyNote>,
    actor: PharmacyActor,
    versionLabel?: string
  ): GeneratedPharmacyNote {
    const existing = this.db.notes[noteId];
    if (!existing) throw new PharmacyNotFoundError('Study note not found.');
    if (!this.canWriteNote(existing, actor)) {
      throw new PharmacyAccessError('Only the note owner or an administrator can modify this note.');
    }

    const now = new Date().toISOString();
    const sections = Array.isArray(patch.sections) ? patch.sections : existing.sections;
    const contentEdited = Boolean(patch.sections || patch.title || patch.diagrams || patch.tables);

    let originType = patch.originType || existing.originType || 'ai-generated';
    if (contentEdited && (originType === 'ai-generated' || originType === 'admin-published') && !actor.isAdmin) {
      originType = 'hybrid-edited';
    }

    const wordCount = countWordsInSections(sections, patch.userPersonalNotes ?? existing.userPersonalNotes);
    const nextRevision = (existing.revisionNumber || 1) + (contentEdited || versionLabel ? 1 : 0);

    const updated: GeneratedPharmacyNote = {
      ...existing,
      ...patch,
      id: noteId,
      ownerId: existing.ownerId,
      userId: existing.userId,
      originType,
      sections,
      wordCount,
      estimatedReadingMinutes: Math.max(1, Math.round(wordCount / 200)),
      revisionNumber: nextRevision,
      updatedAt: now,
    };

    this.db.notes[noteId] = updated;

    if (contentEdited || versionLabel) {
      const versions = this.db.noteVersions[noteId] || [];
      versions.unshift({
        id: `nver_${noteId}_${nextRevision}_${Date.now()}`,
        noteId,
        ownerId: updated.ownerId,
        versionNumber: nextRevision,
        label: versionLabel || `Revision ${nextRevision}`,
        title: updated.title,
        sections: updated.sections,
        diagrams: updated.diagrams,
        tables: updated.tables,
        wordCount: updated.wordCount,
        createdBy: actor.uid,
        createdAt: now,
      });
      this.db.noteVersions[noteId] = versions.slice(0, 40);
    }

    this.save();
    void this.syncFirestoreDoc('pharmacyNotes', noteId, updated as unknown as Record<string, unknown>);
    return updated;
  }

  public duplicateNote(noteId: string, actor: PharmacyActor): GeneratedPharmacyNote {
    const src = this.getNoteForUser(noteId, actor);
    const now = new Date().toISOString();
    const copy: GeneratedPharmacyNote = {
      ...JSON.parse(JSON.stringify(src)),
      id: `note_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      ownerId: actor.uid,
      userId: actor.uid,
      originType: src.originType === 'admin-published' ? 'hybrid-edited' : src.originType || 'user-created',
      publicationStatus: 'private',
      title: `${src.title} (Copy)`,
      isBookmarked: false,
      isArchived: false,
      createdAt: now,
      updatedAt: now,
    };
    return this.createNote(copy, actor);
  }

  public deleteNote(noteId: string, actor: PharmacyActor): void {
    const existing = this.db.notes[noteId];
    if (!existing) throw new PharmacyNotFoundError('Study note not found.');
    if (!this.canWriteNote(existing, actor)) {
      throw new PharmacyAccessError('Only the owner or an administrator can delete this note.');
    }
    delete this.db.notes[noteId];
    delete this.db.noteVersions[noteId];
    delete this.db.annotations[noteId];
    this.save();
    void this.deleteFirestoreDoc('pharmacyNotes', noteId);
  }

  public recordNoteView(noteId: string, actor: PharmacyActor): void {
    const note = this.db.notes[noteId];
    if (!note || !this.canReadNote(note, actor)) return;
    const now = new Date().toISOString();
    if (this.canWriteNote(note, actor)) {
      note.lastViewedAt = now;
    }
    this.recordActivity(actor.uid, 'note_viewed', note.subjectName, note.topicName);
    this.save();
  }

  public listNoteVersions(noteId: string, actor: PharmacyActor): PharmacyNoteVersion[] {
    this.getNoteForUser(noteId, actor);
    return this.db.noteVersions[noteId] || [];
  }

  public restoreNoteVersion(noteId: string, versionNumber: number, actor: PharmacyActor): GeneratedPharmacyNote {
    const existing = this.getNoteForUser(noteId, actor);
    if (!this.canWriteNote(existing, actor)) {
      throw new PharmacyAccessError('Cannot restore versions on another user note.');
    }
    const versions = this.db.noteVersions[noteId] || [];
    const target = versions.find((v) => v.versionNumber === Number(versionNumber));
    if (!target) throw new PharmacyNotFoundError(`Version ${versionNumber} not found.`);
    return this.updateNote(
      noteId,
      {
        title: target.title,
        sections: JSON.parse(JSON.stringify(target.sections)),
        diagrams: target.diagrams ? JSON.parse(JSON.stringify(target.diagrams)) : existing.diagrams,
        tables: target.tables ? JSON.parse(JSON.stringify(target.tables)) : existing.tables,
      },
      actor,
      `Restored v${versionNumber}`
    );
  }

  public listAnnotations(noteId: string, actor: PharmacyActor): PharmacyPersonalAnnotation[] {
    this.getNoteForUser(noteId, actor);
    return (this.db.annotations[noteId] || []).filter((a) => a.ownerId === actor.uid || actor.isAdmin);
  }

  public addAnnotation(
    noteId: string,
    payload: { sectionId?: string; sectionTitle?: string; highlightedText?: string; comment: string; color?: 'amber' | 'teal' | 'rose' | 'sky' },
    actor: PharmacyActor
  ): PharmacyPersonalAnnotation {
    this.getNoteForUser(noteId, actor);
    const now = new Date().toISOString();
    const annotation: PharmacyPersonalAnnotation = {
      id: `ann_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      noteId,
      ownerId: actor.uid,
      sectionId: payload.sectionId,
      sectionTitle: payload.sectionTitle,
      highlightedText: payload.highlightedText,
      comment: String(payload.comment || '').trim(),
      color: payload.color || 'amber',
      createdAt: now,
      updatedAt: now,
    };
    if (!this.db.annotations[noteId]) this.db.annotations[noteId] = [];
    this.db.annotations[noteId].unshift(annotation);
    this.save();
    return annotation;
  }

  public deleteAnnotation(noteId: string, annotationId: string, actor: PharmacyActor): void {
    const list = this.db.annotations[noteId] || [];
    const target = list.find((a) => a.id === annotationId);
    if (!target) throw new PharmacyNotFoundError('Annotation not found.');
    if (target.ownerId !== actor.uid && !actor.isAdmin) {
      throw new PharmacyAccessError('Cannot delete another user annotation.');
    }
    this.db.annotations[noteId] = list.filter((a) => a.id !== annotationId);
    this.save();
  }

  // ====================================================
  // 4. CUSTOM USER SYLLABI & TOPIC PROGRESS
  // ====================================================

  public listUserSyllabi(actor: PharmacyActor): PharmacyUserSyllabus[] {
    return Object.values(this.db.userSyllabi)
      .filter((s) => actor.isAdmin || s.ownerId === actor.uid || s.isApprovedPublicTemplate === true)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  public saveUserSyllabus(
    payload: Omit<PharmacyUserSyllabus, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'> & { id?: string },
    actor: PharmacyActor
  ): PharmacyUserSyllabus {
    const now = new Date().toISOString();
    const existing = payload.id ? this.db.userSyllabi[payload.id] : undefined;
    if (existing && existing.ownerId !== actor.uid && !actor.isAdmin) {
      throw new PharmacyAccessError('Cannot overwrite another user syllabus.');
    }
    if (!existing) {
      this.checkQuota(actor, 'upload_syllabus', 'allowSyllabusExtraction');
    }

    const id = existing?.id || `usyl_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const record: PharmacyUserSyllabus = {
      ...payload,
      id,
      ownerId: existing?.ownerId || actor.uid,
      ownerEmail: actor.email || existing?.ownerEmail,
      origin: existing?.origin || payload.origin || 'user-uploaded',
      topicStatuses: payload.topicStatuses || existing?.topicStatuses || {},
      generatedNoteIds: payload.generatedNoteIds || existing?.generatedNoteIds || [],
      createdAt: existing?.createdAt || now,
      updatedAt: now,
    };

    this.db.userSyllabi[id] = record;
    if (!existing) {
      this.recordActivity(actor.uid, 'syllabus_uploaded', record.courseName, record.title);
    }
    this.save();
    void this.syncFirestoreDoc('pharmacyUserSyllabi', id, record as unknown as Record<string, unknown>);
    return record;
  }

  public deleteUserSyllabus(syllabusId: string, actor: PharmacyActor): void {
    const existing = this.db.userSyllabi[syllabusId];
    if (!existing) throw new PharmacyNotFoundError('Syllabus not found.');
    if (existing.ownerId !== actor.uid && !actor.isAdmin) {
      throw new PharmacyAccessError('Cannot delete another user syllabus.');
    }
    delete this.db.userSyllabi[syllabusId];
    this.save();
    void this.deleteFirestoreDoc('pharmacyUserSyllabi', syllabusId);
  }

  public setTopicProgress(
    actor: PharmacyActor,
    subjectId: string,
    topicId: string,
    status: TopicProgressStatus,
    subjectName?: string,
    topicName?: string,
    userSyllabusId?: string
  ): Record<string, TopicProgressStatus> {
    if (!this.db.topicProgress[actor.uid]) this.db.topicProgress[actor.uid] = {};
    this.db.topicProgress[actor.uid][`${subjectId}::${topicId}`] = status;

    if (userSyllabusId && this.db.userSyllabi[userSyllabusId]) {
      const syl = this.db.userSyllabi[userSyllabusId];
      if (syl.ownerId === actor.uid || actor.isAdmin) {
        syl.topicStatuses[topicId] = status;
        syl.updatedAt = new Date().toISOString();
      }
    }

    if (status === 'completed') {
      this.recordActivity(actor.uid, 'topic_completed', subjectName, topicName);
    }
    this.save();
    return this.db.topicProgress[actor.uid];
  }

  public getTopicProgress(actor: PharmacyActor): Record<string, TopicProgressStatus> {
    return this.db.topicProgress[actor.uid] || {};
  }

  // ====================================================
  // 5. QUIZZES, ATTEMPTS, SM-2 FLASHCARDS & ANALYTICS
  // ====================================================

  public saveQuizSet(quiz: PharmacyQuizSet): PharmacyQuizSet {
    this.db.quizzes[quiz.id] = quiz;
    this.save();
    void this.syncFirestoreDoc('pharmacyQuizzes', quiz.id, quiz as unknown as Record<string, unknown>);
    return quiz;
  }

  public listQuizzes(actor: PharmacyActor): PharmacyQuizSet[] {
    return Object.values(this.db.quizzes)
      .filter((q) => actor.isAdmin || q.ownerId === actor.uid || q.ownerId === 'system-admin')
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  public listQuizAttempts(actor: PharmacyActor): PharmacyQuizAttempt[] {
    return this.db.quizAttempts
      .filter((a) => actor.isAdmin || a.ownerId === actor.uid)
      .sort((a, b) => b.completedAt.localeCompare(a.completedAt));
  }

  public submitQuizAttempt(
    quizId: string,
    userAnswers: Array<{ questionId: string; userAnswer: string }>,
    timeTakenSeconds: number,
    actor: PharmacyActor
  ): PharmacyQuizAttempt {
    const quiz = this.db.quizzes[quizId];
    if (!quiz) throw new PharmacyNotFoundError('Quiz set not found.');

    const answerMap = new Map(userAnswers.map((a) => [a.questionId, String(a.userAnswer || '').trim()]));
    const gradedAnswers: PharmacyQuizAttemptAnswer[] = [];
    const missedTopicCounts = new Map<string, number>();
    let correctCount = 0;

    for (const q of quiz.questions) {
      const rawUser = answerMap.get(q.id) || '';
      const normUser = rawUser.toLowerCase();
      const normCorrect = String(q.correctAnswer || '').trim().toLowerCase();

      let isCorrect = false;
      if (q.format === 'mcq' || q.format === 'true-false' || q.format === 'fill-blank') {
        isCorrect = Boolean(normUser && (normUser === normCorrect || normCorrect.includes(normUser)));
      } else if (q.format === 'numerical') {
        const userNum = parseFloat(rawUser);
        const targetNum = parseFloat(q.correctAnswer);
        if (Number.isFinite(userNum) && Number.isFinite(targetNum) && targetNum !== 0) {
          isCorrect = Math.abs(userNum - targetNum) / Math.abs(targetNum) <= 0.05;
        } else {
          isCorrect = Boolean(normUser && normUser === normCorrect);
        }
      } else {
        // Short / Long / Case-based / Match self-checked or keyword overlap
        const keyTokens = normCorrect.split(/\s+/).filter((w) => w.length > 3);
        if (normUser === 'self-marked-correct') {
          isCorrect = true;
        } else if (keyTokens.length > 0 && normUser) {
          const hits = keyTokens.filter((tok) => normUser.includes(tok)).length;
          isCorrect = hits / keyTokens.length >= 0.35;
        }
      }

      if (isCorrect) {
        correctCount++;
      } else {
        const keyTopic = q.subtopic || q.topic || quiz.topicName;
        missedTopicCounts.set(keyTopic, (missedTopicCounts.get(keyTopic) || 0) + 1);
      }

      gradedAnswers.push({
        questionId: q.id,
        userAnswer: rawUser,
        correctAnswer: q.correctAnswer,
        isCorrect,
        topic: q.topic || quiz.topicName,
        subtopic: q.subtopic,
      });
    }

    const total = Math.max(1, quiz.questions.length);
    const scorePercent = Math.round((correctCount / total) * 100);
    const weakTopics = Array.from(missedTopicCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([t]) => t);

    const attempt: PharmacyQuizAttempt = {
      id: `qatt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      ownerId: actor.uid,
      quizId,
      noteId: quiz.noteId,
      subjectName: quiz.subjectName,
      topicName: quiz.topicName,
      totalQuestions: quiz.questions.length,
      correctCount,
      scorePercent,
      timeTakenSeconds: Math.max(0, Math.round(timeTakenSeconds || 0)),
      weakTopics,
      answers: gradedAnswers,
      completedAt: new Date().toISOString(),
    };

    this.db.quizAttempts.unshift(attempt);
    this.recordActivity(actor.uid, 'quiz_completed', quiz.subjectName, quiz.topicName, scorePercent);
    this.save();
    return attempt;
  }

  public saveFlashcards(cards: PharmacyFlashcard[]): PharmacyFlashcard[] {
    for (const c of cards) {
      this.db.flashcards[c.id] = c;
      void this.syncFirestoreDoc('pharmacyFlashcards', c.id, c as unknown as Record<string, unknown>);
    }
    this.save();
    return cards;
  }

  public listFlashcards(
    actor: PharmacyActor,
    filters?: { topicName?: string; dueOnly?: boolean; difficultOnly?: boolean; noteId?: string }
  ): PharmacyFlashcard[] {
    const nowIso = new Date().toISOString();
    let cards = Object.values(this.db.flashcards).filter(
      (c) => actor.isAdmin || c.ownerId === actor.uid || c.ownerId === 'system-admin'
    );
    if (filters?.noteId) cards = cards.filter((c) => c.noteId === filters.noteId);
    if (filters?.topicName) cards = cards.filter((c) => c.topicName.toLowerCase().includes(filters.topicName!.toLowerCase()));
    if (filters?.difficultOnly) cards = cards.filter((c) => c.isDifficult);
    if (filters?.dueOnly) cards = cards.filter((c) => c.nextReviewDate <= nowIso);
    return cards.sort((a, b) => a.nextReviewDate.localeCompare(b.nextReviewDate));
  }

  public reviewFlashcard(
    cardId: string,
    rating: FlashcardReviewRating,
    actor: PharmacyActor,
    flags?: { isKnown?: boolean; isDifficult?: boolean; isSaved?: boolean }
  ): PharmacyFlashcard {
    const card = this.db.flashcards[cardId];
    if (!card) throw new PharmacyNotFoundError('Flashcard not found.');
    if (card.ownerId !== actor.uid && card.ownerId !== 'system-admin' && !actor.isAdmin) {
      throw new PharmacyAccessError('Cannot review another user flashcard.');
    }

    const sm2 = this.db.aiSettings.spacedRepetition;
    const qualityMap: Record<FlashcardReviewRating, number> = {
      again: 1,
      hard: 3,
      good: 4,
      easy: 5,
    };
    const quality = qualityMap[rating] ?? 4;

    let easeFactor = card.easeFactor || sm2.defaultEaseFactor;
    let repetitions = card.repetitions || 0;
    let intervalDays = card.intervalDays || 0;

    if (quality < 3) {
      repetitions = 0;
      intervalDays = sm2.firstIntervalDays || 1;
    } else {
      if (repetitions === 0) {
        intervalDays = sm2.firstIntervalDays || 1;
      } else if (repetitions === 1) {
        intervalDays = sm2.secondIntervalDays || 3;
      } else {
        intervalDays = Math.round(intervalDays * easeFactor);
      }

      if (rating === 'hard') {
        intervalDays = Math.max(1, Math.round(intervalDays * (sm2.hardIntervalMultiplier || 0.8)));
      } else if (rating === 'easy') {
        intervalDays = Math.max(2, Math.round(intervalDays * (sm2.easyBonusMultiplier || 1.3)));
      }
      repetitions += 1;
    }

    easeFactor = easeFactor + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02));
    if (easeFactor < (sm2.minEaseFactor || 1.3)) {
      easeFactor = sm2.minEaseFactor || 1.3;
    }
    easeFactor = Math.round(easeFactor * 100) / 100;

    const now = new Date();
    const nextDate = new Date(now.getTime() + intervalDays * 86_400_000);
    const reviewCount = (card.reviewCount || 0) + 1;
    const correctCount = (card.correctCount || 0) + (quality >= 3 ? 1 : 0);
    const masteryLevel = Math.min(100, Math.round((correctCount / reviewCount) * 70 + Math.min(30, repetitions * 6)));

    const updated: PharmacyFlashcard = {
      ...card,
      easeFactor,
      intervalDays,
      repetitions,
      masteryLevel,
      reviewCount,
      correctCount,
      isKnown: flags?.isKnown ?? (rating === 'good' || rating === 'easy' ? repetitions >= 2 : false),
      isDifficult: flags?.isDifficult ?? (rating === 'again' || rating === 'hard'),
      isSaved: flags?.isSaved ?? card.isSaved,
      lastReviewedAt: now.toISOString(),
      nextReviewDate: nextDate.toISOString(),
      reviewHistory: [
        {
          reviewedAt: now.toISOString(),
          rating,
          intervalDaysAfter: intervalDays,
          easeFactorAfter: easeFactor,
        },
        ...(card.reviewHistory || []).slice(0, 29),
      ],
      updatedAt: now.toISOString(),
    };

    this.db.flashcards[cardId] = updated;
    this.recordActivity(actor.uid, 'flashcard_reviewed', updated.subjectName, updated.topicName);
    this.save();
    return updated;
  }

  public addStudyGoal(
    actor: PharmacyActor,
    goal: Omit<PharmacyStudyGoal, 'id' | 'ownerId' | 'createdAt'>
  ): PharmacyStudyGoal {
    if (!this.db.studyGoals[actor.uid]) this.db.studyGoals[actor.uid] = [];
    const created: PharmacyStudyGoal = {
      ...goal,
      id: `goal_${Date.now()}`,
      ownerId: actor.uid,
      createdAt: new Date().toISOString(),
    };
    this.db.studyGoals[actor.uid].unshift(created);
    this.save();
    return created;
  }

  public deleteStudyGoal(actor: PharmacyActor, goalId: string): void {
    const cur = this.db.studyGoals[actor.uid] || [];
    this.db.studyGoals[actor.uid] = cur.filter((g) => g.id !== goalId);
    this.save();
  }

  private recordActivity(
    ownerId: string,
    activityType: PharmacyActivityEvent['activityType'],
    subjectName?: string,
    topicName?: string,
    scorePercent?: number
  ): void {
    this.db.activityEvents.unshift({
      id: `act_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      ownerId,
      activityType,
      subjectName,
      topicName,
      scorePercent,
      timestamp: new Date().toISOString(),
    });
    if (this.db.activityEvents.length > 4000) {
      this.db.activityEvents = this.db.activityEvents.slice(0, 4000);
    }
  }

  public getLearningProgressSummary(actor: PharmacyActor): PharmacyLearningProgressSummary {
    const userNotes = Object.values(this.db.notes).filter((n) => n.ownerId === actor.uid);
    const userEvents = this.db.activityEvents.filter((e) => e.ownerId === actor.uid);
    const userAttempts = this.db.quizAttempts.filter((a) => a.ownerId === actor.uid);
    const userFlashcards = Object.values(this.db.flashcards).filter((f) => f.ownerId === actor.uid);
    const userTopicMap = this.db.topicProgress[actor.uid] || {};
    const nowIso = new Date().toISOString();

    const completedTopicsCount = Object.values(userTopicMap).filter((s) => s === 'completed').length;
    const topicsStudiedSet = new Set<string>();
    for (const n of userNotes) if (n.topicName) topicsStudiedSet.add(n.topicName);
    for (const e of userEvents) if (e.topicName) topicsStudiedSet.add(e.topicName);

    const totalQuestions = userAttempts.reduce((acc, a) => acc + a.totalQuestions, 0);
    const totalCorrect = userAttempts.reduce((acc, a) => acc + a.correctCount, 0);
    const avgScore = totalQuestions > 0 ? Math.round((totalCorrect / totalQuestions) * 100) : 0;

    // Weekly activity (last 7 days real measured events)
    const weeklyActivity: PharmacyLearningProgressSummary['weeklyActivity'] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86_400_000).toISOString().slice(0, 10);
      weeklyActivity.push({
        date: d,
        notesCreated: userEvents.filter((e) => e.activityType === 'note_created' && e.timestamp.startsWith(d)).length,
        quizzesCompleted: userEvents.filter((e) => e.activityType === 'quiz_completed' && e.timestamp.startsWith(d)).length,
        flashcardsReviewed: userEvents.filter((e) => e.activityType === 'flashcard_reviewed' && e.timestamp.startsWith(d)).length,
      });
    }

    // Subject progress breakdown
    const subjectAgg = new Map<string, { notesCount: number; quizScores: number[]; completedTopics: number; totalTopics: number }>();
    for (const n of userNotes) {
      const cur = subjectAgg.get(n.subjectName) || { notesCount: 0, quizScores: [], completedTopics: 0, totalTopics: 0 };
      cur.notesCount++;
      subjectAgg.set(n.subjectName, cur);
    }
    for (const a of userAttempts) {
      const cur = subjectAgg.get(a.subjectName) || { notesCount: 0, quizScores: [], completedTopics: 0, totalTopics: 0 };
      cur.quizScores.push(a.scorePercent);
      subjectAgg.set(a.subjectName, cur);
    }
    for (const s of this.db.catalog.subjects) {
      const units = this.db.catalog.units.filter((u) => u.subjectId === s.id);
      const allTopics = units.flatMap((u) => u.topics);
      const completed = allTopics.filter((t) => userTopicMap[`${s.id}::${t.id}`] === 'completed').length;
      if (completed > 0 || subjectAgg.has(s.subjectName)) {
        const cur = subjectAgg.get(s.subjectName) || { notesCount: 0, quizScores: [], completedTopics: 0, totalTopics: 0 };
        cur.completedTopics = completed;
        cur.totalTopics = allTopics.length;
        subjectAgg.set(s.subjectName, cur);
      }
    }

    const subjectProgress = Array.from(subjectAgg.entries()).map(([subjectName, v]) => ({
      subjectName,
      notesCount: v.notesCount,
      completedTopics: v.completedTopics,
      totalTopics: v.totalTopics,
      avgQuizScore: v.quizScores.length ? Math.round(v.quizScores.reduce((a, b) => a + b, 0) / v.quizScores.length) : null,
    }));

    // Real weak topics detection from missed quiz questions + difficult flashcards
    const topicPerf = new Map<string, { subjectName: string; correct: number; total: number; difficultCards: number }>();
    for (const att of userAttempts) {
      for (const ans of att.answers) {
        const key = ans.subtopic || ans.topic || att.topicName;
        const cur = topicPerf.get(key) || { subjectName: att.subjectName, correct: 0, total: 0, difficultCards: 0 };
        cur.total++;
        if (ans.isCorrect) cur.correct++;
        topicPerf.set(key, cur);
      }
    }
    for (const fc of userFlashcards) {
      if (fc.isDifficult || (fc.reviewCount > 0 && fc.correctCount / fc.reviewCount < 0.6)) {
        const key = fc.subtopic || fc.topicName;
        const cur = topicPerf.get(key) || { subjectName: fc.subjectName, correct: 0, total: 0, difficultCards: 0 };
        cur.difficultCards++;
        topicPerf.set(key, cur);
      }
    }

    const weakTopics = Array.from(topicPerf.entries())
      .map(([topic, stat]) => {
        const accuracyPercent = stat.total > 0 ? Math.round((stat.correct / stat.total) * 100) : 50;
        const reasons: string[] = [];
        if (stat.total > 0 && accuracyPercent < 70) reasons.push(`${accuracyPercent}% quiz accuracy (${stat.correct}/${stat.total})`);
        if (stat.difficultCards > 0) reasons.push(`${stat.difficultCards} difficult flashcard(s)`);
        return {
          topic,
          subjectName: stat.subjectName,
          accuracyPercent,
          attempts: stat.total + stat.difficultCards,
          reason: reasons.join(' · ') || 'Needs spaced review',
        };
      })
      .filter((w) => w.accuracyPercent < 75 || w.attempts > 0)
      .sort((a, b) => a.accuracyPercent - b.accuracyPercent)
      .slice(0, 8);

    const recommendations: PharmacyLearningProgressSummary['recommendations'] = [];
    for (const wt of weakTopics.slice(0, 3)) {
      recommendations.push({
        title: `Revise ${wt.topic}`,
        reason: wt.reason,
        actionType: 'revise',
        topic: wt.topic,
        subjectName: wt.subjectName,
      });
    }
    const dueCardsCount = userFlashcards.filter((f) => f.nextReviewDate <= nowIso).length;
    if (dueCardsCount > 0) {
      recommendations.push({
        title: `Review ${dueCardsCount} due spaced-repetition flashcard(s)`,
        reason: 'Scheduled by SM-2 memory interval',
        actionType: 'flashcards',
      });
    }

    return {
      ownerId: actor.uid,
      notesCreatedCount: userNotes.length,
      notesViewedCount: userEvents.filter((e) => e.activityType === 'note_viewed').length,
      topicsStudiedCount: topicsStudiedSet.size,
      topicsCompletedCount: completedTopicsCount,
      quizzesCompletedCount: userAttempts.length,
      totalQuizQuestionsAnswered: totalQuestions,
      totalQuizCorrect: totalCorrect,
      averageQuizScorePercent: avgScore,
      flashcardsTotal: userFlashcards.length,
      flashcardsReviewedCount: userFlashcards.reduce((acc, f) => acc + (f.reviewCount || 0), 0),
      flashcardsDueCount: dueCardsCount,
      subjectProgress,
      weeklyActivity,
      weakTopics,
      recommendations,
      goals: this.db.studyGoals[actor.uid] || [],
    };
  }

  public clearUserLearningHistory(
    actor: PharmacyActor,
    scope: 'activity_and_quizzes' | 'all_progress'
  ): PharmacyLearningProgressSummary {
    this.db.activityEvents = this.db.activityEvents.filter((e) => e.ownerId !== actor.uid);
    this.db.quizAttempts = this.db.quizAttempts.filter((a) => a.ownerId !== actor.uid);
    if (scope === 'all_progress') {
      delete this.db.topicProgress[actor.uid];
      delete this.db.studyGoals[actor.uid];
    }
    this.save();
    return this.getLearningProgressSummary(actor);
  }

  // ====================================================
  // 6. AI JOBS, FEEDBACK REPORTS & ADMIN MODERATION/ANALYTICS
  // ====================================================

  public saveAIJob(job: PharmacyAIGenerationJob): PharmacyAIGenerationJob {
    this.db.aiJobs[job.id] = job;
    this.save();
    return job;
  }

  public getAIJob(jobId: string, actor: PharmacyActor): PharmacyAIGenerationJob {
    const job = this.db.aiJobs[jobId];
    if (!job) throw new PharmacyNotFoundError('Generation job not found.');
    if (!actor.isAdmin && job.ownerId !== actor.uid) {
      throw new PharmacyAccessError('You do not have access to this generation job.');
    }
    return job;
  }

  public submitFeedbackReport(
    payload: { noteId: string; reason: PharmacyNoteFeedbackReport['reason']; details: string },
    actor: PharmacyActor
  ): PharmacyNoteFeedbackReport {
    const note = this.getNoteForUser(payload.noteId, actor);
    const id = `rep_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;
    const report: PharmacyNoteFeedbackReport = {
      id,
      noteId: note.id,
      noteTitle: note.title,
      reporterId: actor.uid,
      reason: payload.reason || 'other',
      details: String(payload.details || '').trim(),
      status: 'open',
      createdAt: new Date().toISOString(),
    };
    this.db.feedbackReports[id] = report;
    this.save();
    return report;
  }

  public listFeedbackReports(): PharmacyNoteFeedbackReport[] {
    return Object.values(this.db.feedbackReports).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  public updateFeedbackReport(
    reportId: string,
    patch: { status: PharmacyNoteFeedbackReport['status']; adminNotes?: string }
  ): PharmacyNoteFeedbackReport {
    const rep = this.db.feedbackReports[reportId];
    if (!rep) throw new PharmacyNotFoundError('Feedback report not found.');
    rep.status = patch.status;
    if (patch.adminNotes !== undefined) rep.adminNotes = patch.adminNotes;
    if (patch.status === 'resolved' || patch.status === 'dismissed') {
      rep.resolvedAt = new Date().toISOString();
    }
    this.save();
    return rep;
  }

  public listAllNotesForAdmin(statusFilter?: string): GeneratedPharmacyNote[] {
    let all = Object.values(this.db.notes);
    if (statusFilter && statusFilter !== 'all') {
      all = all.filter((n) => (n.publicationStatus || 'private') === statusFilter);
    }
    return all.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  public moderateNotePublication(
    noteId: string,
    action: 'approve' | 'publish' | 'unpublish' | 'reject' | 'mark_verified',
    adminId: string,
    reviewNotes?: string,
    edits?: Partial<GeneratedPharmacyNote>
  ): GeneratedPharmacyNote {
    const existing = this.db.notes[noteId];
    if (!existing) throw new PharmacyNotFoundError('Study note not found.');
    const now = new Date().toISOString();

    let publicationStatus = existing.publicationStatus || 'private';
    let originType = existing.originType || 'ai-generated';
    if (action === 'approve') publicationStatus = 'approved';
    if (action === 'publish') {
      publicationStatus = 'published';
      originType = 'admin-published';
    }
    if (action === 'unpublish') publicationStatus = 'private';
    if (action === 'reject') publicationStatus = 'rejected';

    const updated: GeneratedPharmacyNote = {
      ...existing,
      ...(edits || {}),
      id: noteId,
      publicationStatus,
      originType,
      reviewedBy: adminId,
      reviewedAt: now,
      reviewNotes: reviewNotes ?? existing.reviewNotes,
      qualityAudit:
        action === 'mark_verified'
          ? {
              ...existing.qualityAudit,
              passedChecks: true,
              unsupportedClaimsCount: 0,
              auditedAt: now,
              auditNotes: [
                ...(existing.qualityAudit?.auditNotes || []),
                `Manually verified by administrator (${adminId}) on ${now.slice(0, 10)}.`,
              ],
            }
          : existing.qualityAudit,
      updatedAt: now,
    };
    this.db.notes[noteId] = updated;
    this.save();
    void this.syncFirestoreDoc('pharmacyNotes', noteId, updated as unknown as Record<string, unknown>);
    return updated;
  }

  public getAdminAnalytics(): {
    totalNotes: number;
    publishedNotes: number;
    pendingReviewNotes: number;
    totalUserSyllabi: number;
    totalQuizzes: number;
    totalQuizAttempts: number;
    totalFlashcards: number;
    totalAIRequests: number;
    successfulAIRequests: number;
    failedAIRequests: number;
    totalTokensUsed: number;
    notesByOrigin: Record<string, number>;
    notesByLevel: Record<string, number>;
    topSubjects: Array<{ subjectName: string; count: number }>;
    topTopics: Array<{ topicName: string; count: number }>;
    recentUsageLogs: PharmacyUsageLog[];
    openFeedbackReports: number;
  } {
    const notes = Object.values(this.db.notes);
    const logs = this.db.usageLogs;

    const notesByOrigin: Record<string, number> = {};
    const notesByLevel: Record<string, number> = {};
    const subjectCounts = new Map<string, number>();
    const topicCounts = new Map<string, number>();

    for (const n of notes) {
      const origin = n.originType || 'ai-generated';
      notesByOrigin[origin] = (notesByOrigin[origin] || 0) + 1;
      const lvl = n.academicLevel || 'undergraduate';
      notesByLevel[lvl] = (notesByLevel[lvl] || 0) + 1;
      if (n.subjectName) subjectCounts.set(n.subjectName, (subjectCounts.get(n.subjectName) || 0) + 1);
      if (n.topicName) topicCounts.set(n.topicName, (topicCounts.get(n.topicName) || 0) + 1);
    }

    return {
      totalNotes: notes.length,
      publishedNotes: notes.filter((n) => n.publicationStatus === 'published').length,
      pendingReviewNotes: notes.filter((n) => n.publicationStatus === 'pending_review').length,
      totalUserSyllabi: Object.keys(this.db.userSyllabi).length,
      totalQuizzes: Object.keys(this.db.quizzes).length,
      totalQuizAttempts: this.db.quizAttempts.length,
      totalFlashcards: Object.keys(this.db.flashcards).length,
      totalAIRequests: logs.length,
      successfulAIRequests: logs.filter((l) => l.success).length,
      failedAIRequests: logs.filter((l) => !l.success).length,
      totalTokensUsed: logs.reduce((acc, l) => acc + (l.totalTokens || 0), 0),
      notesByOrigin,
      notesByLevel,
      topSubjects: Array.from(subjectCounts.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 8)
        .map(([subjectName, count]) => ({ subjectName, count })),
      topTopics: Array.from(topicCounts.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 10)
        .map(([topicName, count]) => ({ topicName, count })),
      recentUsageLogs: logs.slice(0, 40),
      openFeedbackReports: Object.values(this.db.feedbackReports).filter((r) => r.status === 'open').length,
    };
  }
}

export const PharmacyNotesRepository = new PharmacyNotesRepositoryClass();
