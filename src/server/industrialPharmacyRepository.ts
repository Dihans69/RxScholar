import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {
  DEFAULT_INDUSTRIAL_SETTINGS,
  EDUCATIONAL_PLANT_ZONES,
  EXCIPIENT_ROLE_CATALOG,
  FORMULATION_TROUBLESHOOTING_GUIDE,
  GMP_REGULATORY_CATALOG,
  INDUSTRIAL_ACADEMY_TOPICS,
  INDUSTRIAL_ASSESSMENT_BANK,
  INDUSTRIAL_CASE_STUDIES,
  INDUSTRIAL_CATALOG_SOPS,
  MANUFACTURING_WORKFLOWS,
  PACKAGING_RESOURCES_CATALOG,
  QC_TECHNIQUES_CATALOG,
  VALIDATION_TEMPLATES,
} from '../data/industrialPharmacyCatalog';
import { IntegrationConfigService } from './integrationConfigService';
import type {
  FormulationIngredient,
  FormulationRecord,
  IndustrialAdminAuditLog,
  IndustrialAssessmentAttempt,
  IndustrialBootstrapPayload,
  IndustrialCalcHistoryRecord,
  IndustrialCertificateRecord,
  IndustrialEditorialStatus,
  IndustrialHubSectionId,
  IndustrialHubSettings,
  IndustrialQARecord,
  IndustrialQARecordStatus,
  IndustrialTopicRecord,
  IndustrialUserProgress,
  IndustrialValidationDoc,
  QARecordType,
} from '../types/industrialPharmacyHub';

interface IndustrialDBShape {
  customTopics: IndustrialTopicRecord[];
  formulations: FormulationRecord[];
  calcHistory: IndustrialCalcHistoryRecord[];
  qaRecords: IndustrialQARecord[];
  validationDocs: IndustrialValidationDoc[];
  userProgress: Record<string, IndustrialUserProgress>;
  settings: IndustrialHubSettings;
  aiUsageCount: Record<string, number>; // `${uid}:${yyyy-mm-dd}`
  aiJobsCount: number;
  auditLogs: IndustrialAdminAuditLog[];
}

const DB_DIR = path.join(process.cwd(), '.data');
const DB_FILE = path.join(DB_DIR, 'industrial-pharmacy-db.json');

const EMPTY_DB: IndustrialDBShape = {
  customTopics: [],
  formulations: [],
  calcHistory: [],
  qaRecords: [],
  validationDocs: [],
  userProgress: {},
  settings: DEFAULT_INDUSTRIAL_SETTINGS,
  aiUsageCount: {},
  aiJobsCount: 0,
  auditLogs: [],
};

function ensureDbDir() {
  if (!fs.existsSync(DB_DIR)) {
    fs.mkdirSync(DB_DIR, { recursive: true });
  }
}

function readDb(): IndustrialDBShape {
  try {
    if (!fs.existsSync(DB_FILE)) return structuredClone(EMPTY_DB);
    const raw = fs.readFileSync(DB_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<IndustrialDBShape>;
    return {
      customTopics: Array.isArray(parsed.customTopics) ? parsed.customTopics : [],
      formulations: Array.isArray(parsed.formulations) ? parsed.formulations : [],
      calcHistory: Array.isArray(parsed.calcHistory) ? parsed.calcHistory : [],
      qaRecords: Array.isArray(parsed.qaRecords) ? parsed.qaRecords : [],
      validationDocs: Array.isArray(parsed.validationDocs) ? parsed.validationDocs : [],
      userProgress: parsed.userProgress && typeof parsed.userProgress === 'object' ? parsed.userProgress : {},
      settings: {
        ...DEFAULT_INDUSTRIAL_SETTINGS,
        ...(parsed.settings || {}),
        enabledSections: {
          ...DEFAULT_INDUSTRIAL_SETTINGS.enabledSections,
          ...(parsed.settings?.enabledSections || {}),
        },
      },
      aiUsageCount: parsed.aiUsageCount && typeof parsed.aiUsageCount === 'object' ? parsed.aiUsageCount : {},
      aiJobsCount: typeof parsed.aiJobsCount === 'number' ? parsed.aiJobsCount : 0,
      auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : [],
    };
  } catch {
    return structuredClone(EMPTY_DB);
  }
}

function writeDb(db: IndustrialDBShape) {
  ensureDbDir();
  const tmp = `${DB_FILE}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmp, DB_FILE);
}

function mirrorToFirestore(collection: string, id: string, data: Record<string, any>) {
  try {
    const fsDb = IntegrationConfigService.getAdminFirestore();
    if (!fsDb) return;
    void fsDb
      .collection(collection)
      .doc(id)
      .set(data, { merge: true })
      .catch(() => {
        // Preview IAM may restrict Admin SDK writes; local JSON store remains authoritative fallback
      });
  } catch {
    // non-blocking mirror
  }
}

function newId(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(5).toString('hex')}`;
}

export const ALLOWED_QA_STATUS_TRANSITIONS: Record<IndustrialQARecordStatus, IndustrialQARecordStatus[]> = {
  Draft: ['Submitted', 'Archived'],
  Submitted: ['Under review', 'Returned for correction', 'Archived'],
  'Under review': ['Approved', 'Rejected', 'Returned for correction'],
  'Returned for correction': ['Draft', 'Submitted', 'Archived'],
  Approved: ['Archived'],
  Rejected: ['Draft', 'Archived'],
  Archived: ['Draft'],
};

function getOrInitProgress(db: IndustrialDBShape, uid: string): IndustrialUserProgress {
  if (!db.userProgress[uid]) {
    db.userProgress[uid] = {
      ownerUid: uid,
      completedTopicIds: [],
      bookmarkedIds: [],
      recentlyViewed: [],
      completedWorkflowIds: [],
      gmpChecklistChecked: {},
      caseStudiesRevealed: [],
      quizAttempts: [],
      certificates: [],
      updatedAt: new Date().toISOString(),
    };
  }
  return db.userProgress[uid];
}

export const IndustrialPharmacyRepository = {
  resetForTest() {
    writeDb(structuredClone(EMPTY_DB));
  },

  getAllTopics(includeUnpublished = false): IndustrialTopicRecord[] {
    const db = readDb();
    const map = new Map<string, IndustrialTopicRecord>();
    for (const t of INDUSTRIAL_ACADEMY_TOPICS) map.set(t.id, t);
    for (const t of db.customTopics) map.set(t.id, t);
    const list = Array.from(map.values());
    return includeUnpublished ? list : list.filter((t) => t.editorialStatus === 'Published');
  },

  getBootstrap(uid?: string): IndustrialBootstrapPayload {
    const db = readDb();
    const topics = this.getAllTopics(false);
    const userProgress = uid ? getOrInitProgress(db, uid) : undefined;
    return {
      topics,
      workflows: MANUFACTURING_WORKFLOWS,
      excipients: EXCIPIENT_ROLE_CATALOG,
      troubleshooting: FORMULATION_TROUBLESHOOTING_GUIDE,
      gmpResources: GMP_REGULATORY_CATALOG,
      qcTechniques: QC_TECHNIQUES_CATALOG,
      validationTemplates: VALIDATION_TEMPLATES,
      packagingResources: PACKAGING_RESOURCES_CATALOG,
      plantZones: EDUCATIONAL_PLANT_ZONES,
      caseStudies: INDUSTRIAL_CASE_STUDIES,
      assessments: INDUSTRIAL_ASSESSMENT_BANK,
      sops: INDUSTRIAL_CATALOG_SOPS,
      settings: db.settings,
      userProgress,
      counts: {
        topics: topics.length,
        workflows: MANUFACTURING_WORKFLOWS.length,
        gmpDomains: GMP_REGULATORY_CATALOG.length,
        qcTechniques: QC_TECHNIQUES_CATALOG.length,
        caseStudies: INDUSTRIAL_CASE_STUDIES.length,
        assessments: INDUSTRIAL_ASSESSMENT_BANK.length,
        packagingResources: PACKAGING_RESOURCES_CATALOG.length,
      },
    };
  },

  searchAll(query: string) {
    const q = query.trim().toLowerCase();
    if (!q) return { results: [] as Array<{ id: string; title: string; subtitle: string; section: IndustrialHubSectionId; type: string }> };
    const results: Array<{ id: string; title: string; subtitle: string; section: IndustrialHubSectionId; type: string }> = [];

    for (const t of this.getAllTopics(false)) {
      if (t.title.toLowerCase().includes(q) || t.category.toLowerCase().includes(q) || t.levels.Basic.summary.toLowerCase().includes(q)) {
        results.push({ id: t.id, title: t.title, subtitle: `${t.category} · ${t.syllabusTags.slice(0, 2).join(', ')}`, section: 'academy', type: 'Academy Topic' });
      }
    }
    for (const wf of MANUFACTURING_WORKFLOWS) {
      if (wf.routeName.toLowerCase().includes(q) || wf.dosageForm.toLowerCase().includes(q) || wf.shortDescription.toLowerCase().includes(q)) {
        results.push({ id: wf.id, title: `${wf.dosageForm}: ${wf.routeName}`, subtitle: wf.shortDescription, section: 'manufacturing', type: 'Manufacturing Workflow' });
      }
    }
    for (const g of GMP_REGULATORY_CATALOG) {
      if (g.domain.toLowerCase().includes(q) || g.documentTitle.toLowerCase().includes(q) || g.framework.toLowerCase().includes(q) || g.summary.toLowerCase().includes(q)) {
        results.push({ id: g.id, title: g.domain, subtitle: `${g.framework} · ${g.documentTitle}`, section: 'gmp-regulatory', type: 'GMP Domain' });
      }
    }
    for (const qc of QC_TECHNIQUES_CATALOG) {
      if (qc.name.toLowerCase().includes(q) || qc.shortName.toLowerCase().includes(q) || qc.principle.toLowerCase().includes(q)) {
        results.push({ id: qc.id, title: qc.name, subtitle: `${qc.category} · ${qc.shortName}`, section: 'qc-lab', type: 'QC Technique' });
      }
    }
    for (const tr of FORMULATION_TROUBLESHOOTING_GUIDE) {
      if (tr.defect.toLowerCase().includes(q) || tr.dosageForm.toLowerCase().includes(q) || tr.visualSign.toLowerCase().includes(q)) {
        results.push({ id: tr.id, title: tr.defect, subtitle: `${tr.dosageForm} · ${tr.visualSign}`, section: 'formulation-scaleup', type: 'Troubleshooting' });
      }
    }
    for (const p of PACKAGING_RESOURCES_CATALOG) {
      if (p.title.toLowerCase().includes(q) || p.level.toLowerCase().includes(q) || p.materials.some((m) => m.toLowerCase().includes(q))) {
        results.push({ id: p.id, title: p.title, subtitle: `${p.level} · ${p.materials.slice(0, 3).join(', ')}`, section: 'packaging', type: 'Packaging' });
      }
    }
    for (const c of INDUSTRIAL_CASE_STUDIES) {
      if (c.title.toLowerCase().includes(q) || c.domain.toLowerCase().includes(q) || c.scenarioBrief.toLowerCase().includes(q)) {
        results.push({ id: c.id, title: c.title, subtitle: `${c.domain} · Simulated Case`, section: 'case-studies', type: 'Case Study' });
      }
    }
    return { results: results.slice(0, 30) };
  },

  // --- Formulations & Versioning ---
  listFormulations(uid: string): FormulationRecord[] {
    const db = readDb();
    return db.formulations
      .filter((f) => f.ownerUid === uid)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  },

  saveFormulation(
    uid: string,
    payload: {
      id?: string;
      title: string;
      dosageForm: FormulationRecord['dosageForm'];
      route: string;
      targetBatchSizeUnits: number;
      ingredients: FormulationIngredient[];
      cqaNotes?: string[];
      cppNotes?: string[];
      stabilityNotes?: string;
      versionNote?: string;
    }
  ): FormulationRecord {
    const db = readDb();
    const now = new Date().toISOString();
    const cleanTitle = String(payload.title || '').trim();
    if (!cleanTitle) throw new Error('Formulation title is required.');
    const ingredients = Array.isArray(payload.ingredients) ? payload.ingredients : [];
    const totalUnitWeightMg = ingredients.reduce((acc, item) => acc + Math.max(0, Number(item.amountPerUnitMg || 0)), 0);
    const batchUnits = Math.max(1, Math.round(Number(payload.targetBatchSizeUnits || 10000)));

    if (payload.id) {
      const idx = db.formulations.findIndex((f) => f.id === payload.id);
      if (idx === -1) throw new Error('Formulation not found.');
      const existing = db.formulations[idx];
      if (existing.ownerUid !== uid) throw new Error('FORBIDDEN: Not owner of formulation.');
      const nextVersion = existing.version + 1;
      const updated: FormulationRecord = {
        ...existing,
        title: cleanTitle,
        dosageForm: payload.dosageForm,
        route: payload.route || existing.route,
        targetBatchSizeUnits: batchUnits,
        ingredients,
        cqaNotes: payload.cqaNotes ?? existing.cqaNotes,
        cppNotes: payload.cppNotes ?? existing.cppNotes,
        stabilityNotes: payload.stabilityNotes ?? existing.stabilityNotes,
        version: nextVersion,
        versionHistory: [
          ...existing.versionHistory,
          {
            version: nextVersion,
            savedAt: now,
            note: payload.versionNote || `Updated to v${nextVersion}`,
            ingredients,
            totalUnitWeightMg,
            targetBatchSizeUnits: batchUnits,
          },
        ],
        updatedAt: now,
      };
      db.formulations[idx] = updated;
      writeDb(db);
      mirrorToFirestore('industrialFormulations', updated.id, updated);
      return updated;
    }

    const created: FormulationRecord = {
      id: newId('form'),
      ownerUid: uid,
      title: cleanTitle,
      dosageForm: payload.dosageForm || 'Tablet',
      route: payload.route || 'Direct Compression',
      targetBatchSizeUnits: batchUnits,
      ingredients,
      cqaNotes: payload.cqaNotes || [],
      cppNotes: payload.cppNotes || [],
      stabilityNotes: payload.stabilityNotes || '',
      version: 1,
      versionHistory: [
        {
          version: 1,
          savedAt: now,
          note: payload.versionNote || 'Initial educational formulation draft',
          ingredients,
          totalUnitWeightMg,
          targetBatchSizeUnits: batchUnits,
        },
      ],
      isEducationalDraft: true,
      createdAt: now,
      updatedAt: now,
    };
    db.formulations.push(created);
    writeDb(db);
    mirrorToFirestore('industrialFormulations', created.id, created);
    return created;
  },

  deleteFormulation(uid: string, id: string): boolean {
    const db = readDb();
    const idx = db.formulations.findIndex((f) => f.id === id);
    if (idx === -1) return false;
    if (db.formulations[idx].ownerUid !== uid) throw new Error('FORBIDDEN: Not owner of formulation.');
    db.formulations.splice(idx, 1);
    writeDb(db);
    return true;
  },

  // --- Calculator History ---
  saveCalcHistory(uid: string, record: Omit<IndustrialCalcHistoryRecord, 'id' | 'ownerUid' | 'createdAt'>): IndustrialCalcHistoryRecord {
    const db = readDb();
    const item: IndustrialCalcHistoryRecord = {
      id: newId('calc'),
      ownerUid: uid,
      calculatorId: record.calculatorId,
      label: record.label,
      inputs: record.inputs,
      result: record.result,
      createdAt: new Date().toISOString(),
    };
    db.calcHistory.unshift(item);
    // keep latest 150 per user
    const others = db.calcHistory.filter((h) => h.ownerUid !== uid);
    const mine = db.calcHistory.filter((h) => h.ownerUid === uid).slice(0, 150);
    db.calcHistory = [...mine, ...others];
    writeDb(db);
    mirrorToFirestore('industrialCalculatorHistory', item.id, item);
    return item;
  },

  listCalcHistory(uid: string): IndustrialCalcHistoryRecord[] {
    const db = readDb();
    return db.calcHistory.filter((h) => h.ownerUid === uid).slice(0, 50);
  },

  // --- QA Records (7-Status Workflow + Immutable Version Snapshots) ---
  listQARecords(uid: string, isApprover = false): IndustrialQARecord[] {
    const db = readDb();
    return db.qaRecords
      .filter((r) => isApprover || r.ownerUid === uid)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  },

  createQARecord(
    uid: string,
    email: string | undefined,
    payload: {
      recordType: QARecordType;
      title: string;
      department: string;
      severity?: IndustrialQARecord['severity'];
      description: string;
      rootCauseOrAssessment?: string;
      proposedActionPlan?: string;
      dueDate?: string;
    }
  ): IndustrialQARecord {
    const db = readDb();
    const now = new Date().toISOString();
    const seq = String(db.qaRecords.length + 1).padStart(4, '0');
    const prefix = payload.recordType.slice(0, 3).toUpperCase().replace(/[^A-Z]/g, 'X');
    const record: IndustrialQARecord = {
      id: newId('qa'),
      ownerUid: uid,
      ownerEmail: email,
      recordNumber: `EDU-${prefix}-${seq}`,
      recordType: payload.recordType,
      title: String(payload.title || '').trim(),
      department: payload.department || 'Quality Assurance',
      status: 'Draft',
      severity: payload.severity || 'Informational',
      description: String(payload.description || '').trim(),
      rootCauseOrAssessment: String(payload.rootCauseOrAssessment || '').trim(),
      proposedActionPlan: String(payload.proposedActionPlan || '').trim(),
      dueDate: payload.dueDate || undefined,
      isEducationalDraft: true,
      version: 1,
      versionHistory: [
        {
          version: 1,
          status: 'Draft',
          updatedAt: now,
          updatedBy: email || uid,
          comment: 'Created educational draft QA record',
          contentSummary: String(payload.title || '').trim(),
        },
      ],
      createdAt: now,
      updatedAt: now,
    };
    if (!record.title) throw new Error('QA record title is required.');
    db.qaRecords.unshift(record);
    writeDb(db);
    mirrorToFirestore('industrialQARecords', record.id, record);
    return record;
  },

  transitionQARecordStatus(
    id: string,
    nextStatus: IndustrialQARecordStatus,
    actor: { uid: string; email?: string; isApprover: boolean },
    comment?: string
  ): IndustrialQARecord {
    const db = readDb();
    const idx = db.qaRecords.findIndex((r) => r.id === id);
    if (idx === -1) throw new Error('QA record not found.');
    const existing = db.qaRecords[idx];
    const isOwner = existing.ownerUid === actor.uid;

    if (!isOwner && !actor.isApprover) {
      throw new Error('FORBIDDEN: Only the record owner or an authorized QA reviewer can update this record.');
    }
    if ((nextStatus === 'Approved' || nextStatus === 'Rejected' || nextStatus === 'Under review') && !actor.isApprover) {
      throw new Error('FORBIDDEN: Approval, review, or rejection requires QA approver permission.');
    }
    const allowed = ALLOWED_QA_STATUS_TRANSITIONS[existing.status] || [];
    if (!allowed.includes(nextStatus)) {
      throw new Error(`Invalid QA status transition: ${existing.status} → ${nextStatus}`);
    }
    const now = new Date().toISOString();
    const nextVersion = existing.version + 1;
    const updated: IndustrialQARecord = {
      ...existing,
      status: nextStatus,
      reviewerComment: comment || existing.reviewerComment,
      version: nextVersion,
      versionHistory: [
        ...existing.versionHistory,
        {
          version: nextVersion,
          status: nextStatus,
          updatedAt: now,
          updatedBy: actor.email || actor.uid,
          comment: comment || `Transitioned ${existing.status} → ${nextStatus}`,
          contentSummary: `${existing.title} [${nextStatus}]`,
        },
      ],
      updatedAt: now,
    };
    db.qaRecords[idx] = updated;
    writeDb(db);
    mirrorToFirestore('industrialQARecords', updated.id, updated);
    return updated;
  },

  // --- Validation Draft Documents ---
  listValidationDocs(uid: string): IndustrialValidationDoc[] {
    const db = readDb();
    return db.validationDocs
      .filter((d) => d.ownerUid === uid)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  },

  saveValidationDoc(
    uid: string,
    payload: {
      id?: string;
      templateId: string;
      docType: IndustrialValidationDoc['docType'];
      title: string;
      equipmentOrProduct: string;
      sections: Array<{ heading: string; content: string }>;
    }
  ): IndustrialValidationDoc {
    const db = readDb();
    const now = new Date().toISOString();
    if (payload.id) {
      const idx = db.validationDocs.findIndex((d) => d.id === payload.id);
      if (idx === -1) throw new Error('Validation document not found.');
      if (db.validationDocs[idx].ownerUid !== uid) throw new Error('FORBIDDEN: Not document owner.');
      const updated: IndustrialValidationDoc = {
        ...db.validationDocs[idx],
        title: String(payload.title || '').trim(),
        equipmentOrProduct: String(payload.equipmentOrProduct || '').trim(),
        sections: payload.sections,
        updatedAt: now,
      };
      db.validationDocs[idx] = updated;
      writeDb(db);
      return updated;
    }
    const created: IndustrialValidationDoc = {
      id: newId('val'),
      ownerUid: uid,
      templateId: payload.templateId,
      docType: payload.docType,
      title: String(payload.title || '').trim(),
      equipmentOrProduct: String(payload.equipmentOrProduct || '').trim(),
      status: 'Draft',
      sections: payload.sections,
      isEducationalDraft: true,
      createdAt: now,
      updatedAt: now,
    };
    if (!created.title) throw new Error('Validation document title is required.');
    db.validationDocs.unshift(created);
    writeDb(db);
    return created;
  },

  // --- User Progress, Bookmarks, Recent, Quizzes, Certificates ---
  getProgress(uid: string): IndustrialUserProgress {
    const db = readDb();
    return getOrInitProgress(db, uid);
  },

  updateProgress(
    uid: string,
    action: {
      type: 'toggleTopicComplete' | 'toggleBookmark' | 'recordRecent' | 'toggleWorkflowComplete' | 'toggleGmpCheck' | 'revealCaseStudy' | 'submitQuiz' | 'issueCertificate';
      itemId?: string;
      title?: string;
      section?: IndustrialHubSectionId;
      topicFilter?: string;
      answers?: Record<string, string | string[]>;
      recipientName?: string;
    }
  ): { progress: IndustrialUserProgress; attempt?: IndustrialAssessmentAttempt; certificate?: IndustrialCertificateRecord } {
    const db = readDb();
    const prog = getOrInitProgress(db, uid);
    const now = new Date().toISOString();
    let attempt: IndustrialAssessmentAttempt | undefined;
    let certificate: IndustrialCertificateRecord | undefined;

    if (action.type === 'toggleTopicComplete' && action.itemId) {
      prog.completedTopicIds = prog.completedTopicIds.includes(action.itemId)
        ? prog.completedTopicIds.filter((i) => i !== action.itemId)
        : [...prog.completedTopicIds, action.itemId];
    } else if (action.type === 'toggleBookmark' && action.itemId) {
      prog.bookmarkedIds = prog.bookmarkedIds.includes(action.itemId)
        ? prog.bookmarkedIds.filter((i) => i !== action.itemId)
        : [...prog.bookmarkedIds, action.itemId];
    } else if (action.type === 'toggleWorkflowComplete' && action.itemId) {
      prog.completedWorkflowIds = prog.completedWorkflowIds.includes(action.itemId)
        ? prog.completedWorkflowIds.filter((i) => i !== action.itemId)
        : [...prog.completedWorkflowIds, action.itemId];
    } else if (action.type === 'toggleGmpCheck' && action.itemId) {
      prog.gmpChecklistChecked[action.itemId] = !prog.gmpChecklistChecked[action.itemId];
    } else if (action.type === 'revealCaseStudy' && action.itemId) {
      if (!prog.caseStudiesRevealed.includes(action.itemId)) {
        prog.caseStudiesRevealed.push(action.itemId);
      }
    } else if (action.type === 'recordRecent' && action.itemId && action.title && action.section) {
      prog.recentlyViewed = [
        { id: action.itemId, title: action.title, section: action.section, viewedAt: now },
        ...prog.recentlyViewed.filter((r) => r.id !== action.itemId),
      ].slice(0, 12);
    } else if (action.type === 'submitQuiz' && action.answers) {
      const answeredIds = Object.keys(action.answers);
      const bank = INDUSTRIAL_ASSESSMENT_BANK.filter((q) => answeredIds.includes(q.id));
      let correctCount = 0;
      const weakSet = new Set<string>();
      for (const q of bank) {
        const userAns = action.answers[q.id];
        let isCorrect = false;
        if (q.type === 'multi-select' && Array.isArray(q.correctAnswer) && Array.isArray(userAns)) {
          const a = [...q.correctAnswer].sort().join('|').toLowerCase();
          const b = [...userAns].sort().join('|').toLowerCase();
          isCorrect = a === b;
        } else if (typeof q.correctAnswer === 'string' && typeof userAns === 'string') {
          if (q.type === 'viva') {
            isCorrect = userAns.trim().length >= 25;
          } else {
            isCorrect = userAns.trim().toLowerCase() === q.correctAnswer.trim().toLowerCase();
          }
        }
        if (isCorrect) correctCount++;
        else weakSet.add(q.topic);
      }
      const total = Math.max(1, bank.length);
      attempt = {
        id: newId('att'),
        ownerUid: uid,
        topicFilter: action.topicFilter || 'All Topics',
        totalQuestions: bank.length,
        correctCount,
        scorePercent: Math.round((correctCount / total) * 100),
        weakTopics: Array.from(weakSet),
        completedAt: now,
      };
      prog.quizAttempts = [attempt, ...prog.quizAttempts].slice(0, 25);
    } else if (action.type === 'issueCertificate') {
      if (!db.settings.allowUserCertificates) {
        throw new Error('Learning-completion certificates are currently disabled by administrator.');
      }
      const topicsCompleted = prog.completedTopicIds.length;
      const avgScore =
        prog.quizAttempts.length > 0
          ? Math.round(prog.quizAttempts.reduce((a, q) => a + q.scorePercent, 0) / prog.quizAttempts.length)
          : 0;
      if (topicsCompleted < db.settings.certificateMinTopics || avgScore < db.settings.certificateMinScorePercent) {
        throw new Error(
          `Complete at least ${db.settings.certificateMinTopics} academy topics and maintain ≥ ${db.settings.certificateMinScorePercent}% average quiz score to generate an RxScholar learning-completion certificate.`
        );
      }
      certificate = {
        id: newId('cert'),
        ownerUid: uid,
        recipientName: String(action.recipientName || 'RxScholar Learner').trim(),
        programTitle: 'RxScholar Industrial Pharmacy Hub — Learning Completion',
        topicsCompleted,
        averageQuizScore: avgScore,
        issuedAt: now,
        disclaimer:
          'This digital certificate confirms educational learning completion inside RxScholar only. It is NOT a government-recognized qualification, regulatory license, or GMP auditor certification.',
        isGovernmentRecognized: false,
      };
      prog.certificates = [certificate, ...prog.certificates];
    }

    prog.updatedAt = now;
    writeDb(db);
    mirrorToFirestore('industrialUserProgress', uid, prog);
    return { progress: prog, attempt, certificate };
  },

  // --- AI Quota ---
  consumeAIQuota(uid: string, isPro = false): { allowed: boolean; remaining: number; limit: number } {
    const db = readDb();
    if (!db.settings.aiEnabled) return { allowed: false, remaining: 0, limit: 0 };
    const dayKey = `${uid}:${new Date().toISOString().slice(0, 10)}`;
    const used = db.aiUsageCount[dayKey] || 0;
    const limit = isPro ? db.settings.aiDailyQuotaPro : db.settings.aiDailyQuotaFree;
    if (used >= limit) return { allowed: false, remaining: 0, limit };
    db.aiUsageCount[dayKey] = used + 1;
    db.aiJobsCount += 1;
    writeDb(db);
    return { allowed: true, remaining: Math.max(0, limit - used - 1), limit };
  },

  // --- Admin CMS, Settings, Analytics & Audit Logs ---
  appendAuditLog(actor: { uid: string; email?: string }, action: string, targetType: string, targetId: string | undefined, details: string) {
    const db = readDb();
    const log: IndustrialAdminAuditLog = {
      id: newId('ilog'),
      actorUid: actor.uid,
      actorEmail: actor.email,
      action,
      targetType,
      targetId,
      details,
      createdAt: new Date().toISOString(),
    };
    db.auditLogs.unshift(log);
    db.auditLogs = db.auditLogs.slice(0, 300);
    writeDb(db);
    mirrorToFirestore('industrialAdminAuditLogs', log.id, log);
    return log;
  },

  upsertAdminTopic(
    actor: { uid: string; email?: string; canApprove: boolean },
    payload: Partial<IndustrialTopicRecord> & { title: string; category: IndustrialTopicRecord['category'] }
  ): IndustrialTopicRecord {
    const db = readDb();
    const now = new Date().toISOString();
    const requestedStatus: IndustrialEditorialStatus = payload.editorialStatus || 'Draft';
    if ((requestedStatus === 'Published' || requestedStatus === 'Approved') && db.settings.requireEditorialApproval && !actor.canApprove) {
      throw new Error('FORBIDDEN: Publishing or approving topics requires approveIndustrialContent permission.');
    }
    const existingIdx = payload.id ? db.customTopics.findIndex((t) => t.id === payload.id) : -1;
    const baseTopic = INDUSTRIAL_ACADEMY_TOPICS.find((t) => t.id === payload.id);

    const record: IndustrialTopicRecord = {
      id: payload.id || newId('topic'),
      slug: payload.slug || payload.title.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      title: payload.title.trim(),
      category: payload.category,
      audience: payload.audience || baseTopic?.audience || ['B.Pharm', 'M.Pharm'],
      syllabusTags: payload.syllabusTags || baseTopic?.syllabusTags || ['Industrial Pharmacy'],
      materials: payload.materials || baseTopic?.materials || [],
      equipmentIds: payload.equipmentIds || baseTopic?.equipmentIds || [],
      equipmentNames: payload.equipmentNames || baseTopic?.equipmentNames || [],
      stepByStepProcess: payload.stepByStepProcess || baseTopic?.stepByStepProcess || [],
      cpps: payload.cpps || baseTopic?.cpps || [],
      cqas: payload.cqas || baseTopic?.cqas || [],
      advantages: payload.advantages || baseTopic?.advantages || [],
      disadvantages: payload.disadvantages || baseTopic?.disadvantages || [],
      applications: payload.applications || baseTopic?.applications || [],
      commonProblems: payload.commonProblems || baseTopic?.commonProblems || [],
      troubleshootingTips: payload.troubleshootingTips || baseTopic?.troubleshootingTips || [],
      references: payload.references || baseTopic?.references || [],
      levels: payload.levels || baseTopic?.levels || {
        Basic: { summary: payload.title, definition: '', scientificPrinciple: '', keyConcepts: [], practicalNotes: [], examTips: [] },
        Intermediate: { summary: payload.title, definition: '', scientificPrinciple: '', keyConcepts: [], practicalNotes: [], examTips: [] },
        Advanced: { summary: payload.title, definition: '', scientificPrinciple: '', keyConcepts: [], practicalNotes: [], examTips: [] },
      },
      editorialStatus: requestedStatus,
      updatedAt: now,
      createdBy: actor.uid,
    };

    if (existingIdx >= 0) {
      db.customTopics[existingIdx] = record;
    } else {
      db.customTopics.unshift(record);
    }
    writeDb(db);
    this.appendAuditLog(actor, existingIdx >= 0 ? 'TOPIC_UPDATED' : 'TOPIC_CREATED', 'topic', record.id, `${record.title} [${record.editorialStatus}]`);
    mirrorToFirestore('industrialTopics', record.id, record);
    return record;
  },

  updateSettings(actor: { uid: string; email?: string }, partial: Partial<IndustrialHubSettings>): IndustrialHubSettings {
    const db = readDb();
    db.settings = {
      ...db.settings,
      ...partial,
      enabledSections: {
        ...db.settings.enabledSections,
        ...(partial.enabledSections || {}),
      },
      updatedAt: new Date().toISOString(),
      updatedBy: actor.email || actor.uid,
    };
    writeDb(db);
    this.appendAuditLog(actor, 'SETTINGS_UPDATED', 'settings', 'global', 'Updated Industrial Pharmacy Hub settings');
    mirrorToFirestore('industrialSettings', 'global', db.settings);
    return db.settings;
  },

  getAdminOverview() {
    const db = readDb();
    const allTopics = this.getAllTopics(true);
    const learners = Object.values(db.userProgress);
    const totalAttempts = learners.reduce((a, u) => a + u.quizAttempts.length, 0);
    const totalCertificates = learners.reduce((a, u) => a + u.certificates.length, 0);
    return {
      settings: db.settings,
      analytics: {
        totalTopics: allTopics.length,
        publishedTopics: allTopics.filter((t) => t.editorialStatus === 'Published').length,
        draftTopics: allTopics.filter((t) => t.editorialStatus !== 'Published').length,
        totalFormulations: db.formulations.length,
        totalCalculationsRun: db.calcHistory.length,
        totalQARecords: db.qaRecords.length,
        pendingQARecords: db.qaRecords.filter((r) => r.status === 'Submitted' || r.status === 'Under review').length,
        totalValidationDocs: db.validationDocs.length,
        activeLearners: learners.length,
        totalQuizAttempts: totalAttempts,
        totalCertificates,
        totalAIJobs: db.aiJobsCount,
      },
      topics: allTopics,
      qaRecords: db.qaRecords.slice(0, 50),
      auditLogs: db.auditLogs.slice(0, 100),
    };
  },
};
