import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { IntegrationConfigService } from './integrationConfigService';
import {
  BASIC_UNLICENSED_TERMINOLOGY,
  detectDuplicateCandidates,
  validatePVReportData,
} from './pvCenterEngine';
import type {
  PVAIJobRecord,
  PVAdminAuditLog,
  PVAnalyticsSummary,
  PVCaseAssessmentRecord,
  PVCaseAuditLog,
  PVCaseRecord,
  PVCaseStatus,
  PVCaseVersionSnapshot,
  PVCodeAssignment,
  PVDuplicateCandidate,
  PVFollowUpRecord,
  PVNotificationRecord,
  PVRegulatoryDocumentRecord,
  PVReportReceipt,
  PVReportRecord,
  PVSafetyAlertRecord,
  PVSafetySignalRecord,
  PVSettingsConfig,
  PVTerminologyEntry,
} from '../types/pharmacovigilanceCenter';

const STORE_FILE = path.join(process.cwd(), '.data', 'pharmacovigilance-db.json');

export const REGULATORY_UNSUBMITTED_NOTICE =
  'Your report has been saved in RxScholar. It has not yet been submitted to PvPI or another regulatory authority.';

export const DEFAULT_EMERGENCY_GUIDANCE =
  'If the patient is experiencing a life-threatening emergency (difficulty breathing, swelling of face/throat, chest pain, loss of consciousness, severe bleeding), seek immediate emergency medical care through your local emergency services (India: 112 / 108) or nearest hospital. RxScholar is NOT an emergency response service.';

interface PersistedPVState {
  sequenceCounter: number;
  reports: Record<string, PVReportRecord>;
  receipts: Record<string, PVReportReceipt>;
  cases: Record<string, PVCaseRecord>;
  caseVersions: Record<string, PVCaseVersionSnapshot[]>;
  duplicates: Record<string, PVDuplicateCandidate>;
  followUps: Record<string, PVFollowUpRecord>;
  coding: Record<string, PVCodeAssignment[]>;
  assessments: Record<string, PVCaseAssessmentRecord[]>;
  caseAuditLogs: PVCaseAuditLog[];
  signals: Record<string, PVSafetySignalRecord>;
  alerts: Record<string, PVSafetyAlertRecord>;
  alertSubscriptions: Record<string, string[]>; // uid -> keywords/drug names
  notifications: PVNotificationRecord[];
  terminology: Record<string, PVTerminologyEntry>;
  regulatoryDocs: Record<string, PVRegulatoryDocumentRecord>;
  aiJobs: PVAIJobRecord[];
  adminAuditLogs: PVAdminAuditLog[];
  settings: PVSettingsConfig;
}

function defaultSettings(): PVSettingsConfig {
  return {
    id: 'global',
    enabledPathways: [
      'adr_hcp',
      'adr_patient',
      'adverse_event',
      'vaccine_aefi',
      'pregnancy_lactation',
      'paediatric',
      'geriatric',
      'medication_error',
      'product_quality',
      'lack_of_efficacy',
    ],
    enabledLanguages: ['en', 'hi', 'bn'],
    mandatoryPatientFields: ['codedIdentifier'],
    mandatoryHcpFields: ['products', 'reactions', 'reporter.category'],
    maxAttachmentSizeMb: 15,
    allowedAttachmentMimeTypes: [
      'application/pdf',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'text/plain',
      'text/csv',
      'image/png',
      'image/jpeg',
      'image/webp',
    ],
    consentText:
      'I confirm this suspected report is submitted in good faith for pharmacovigilance documentation, education, or safety review inside RxScholar. I understand RxScholar does not transmit this report to PvPI, CDSCO, WHO, or any regulatory authority automatically.',
    privacyNoticeText:
      'RxScholar protects patient confidentiality using pseudonymous identifiers and restricted role-based access. Please omit unnecessary full patient names or national ID numbers where permitted.',
    emergencyGuidanceText: DEFAULT_EMERGENCY_GUIDANCE,
    duplicateSimilarityThreshold: 0.55,
    signalPrrThreshold: 2,
    signalMinCaseCount: 3,
    aiAssistantEnabled: true,
    aiDeidentifyByDefault: true,
    aiRequireHumanApproval: true,
    meddraLicenseStatus: 'unlicensed_basic_mode',
    meddraVersionLabel: 'Unlicensed Basic Mode (License Required for Official MedDRA)',
    e2bR3ExportEnabled: true,
    retentionPolicyYears: 10,
    retentionNote:
      'Pharmacovigilance records are retained for traceability and must not be automatically purged until applicable legal/regulatory retention rules are reviewed by an authorized officer.',
    pvpiOfficialReferences: [
      {
        title: 'Official PvPI ADR Reporting Page (IPC)',
        url: 'https://www.ipc.gov.in/PvPI/adr.html',
        description: 'Official Indian Pharmacopoeia Commission instructions, ADR reporting forms for HCPs and consumers, and submission pathways.',
        lastVerifiedNote: 'External official portal — verify latest form version directly on IPC/PvPI site before regulatory submission.',
      },
      {
        title: 'Official PvPI Frequently Asked Questions',
        url: 'https://www.ipc.gov.in/PvPI/faq.html',
        description: 'Authoritative guidance on who can report, what to report, confidentiality, and AMC submission procedures.',
        lastVerifiedNote: 'External official IPC/PvPI resource.',
      },
      {
        title: 'Official PvPI Toolkit & Forms',
        url: 'https://www.ipc.gov.in/PvPI/toolkit.html',
        description: 'Download official current PvPI ADR Monitoring Centre materials and reporting toolkits.',
        lastVerifiedNote: 'External official IPC/PvPI resource.',
      },
    ],
    pvpiContactNotice:
      'Official helplines, email addresses, and ADR Monitoring Centre directories change periodically. Check https://www.ipc.gov.in/PvPI/adr.html directly for verified current contact information before sending regulatory reports.',
    updatedBy: 'system',
    updatedAt: new Date().toISOString(),
  };
}

function defaultTerminologyMap(): Record<string, PVTerminologyEntry> {
  const map: Record<string, PVTerminologyEntry> = {};
  for (const item of BASIC_UNLICENSED_TERMINOLOGY) {
    map[item.id] = item;
  }
  return map;
}

class PvCenterRepositoryClass {
  private state: PersistedPVState;

  constructor() {
    this.state = {
      sequenceCounter: 0,
      reports: {},
      receipts: {},
      cases: {},
      caseVersions: {},
      duplicates: {},
      followUps: {},
      coding: {},
      assessments: {},
      caseAuditLogs: [],
      signals: {},
      alerts: {},
      alertSubscriptions: {},
      notifications: [],
      terminology: defaultTerminologyMap(),
      regulatoryDocs: {},
      aiJobs: [],
      adminAuditLogs: [],
      settings: defaultSettings(),
    };
    this.loadFromDisk();
  }

  private loadFromDisk(): void {
    try {
      if (!fs.existsSync(STORE_FILE)) return;
      const raw = fs.readFileSync(STORE_FILE, 'utf8');
      const parsed = JSON.parse(raw) as Partial<PersistedPVState>;
      if (parsed && typeof parsed === 'object') {
        this.state = {
          ...this.state,
          ...parsed,
          terminology: { ...defaultTerminologyMap(), ...(parsed.terminology || {}) },
          settings: { ...defaultSettings(), ...(parsed.settings || {}) },
        };
      }
    } catch {
      // Safe fallback to empty store (zero fake ADR reports)
    }
  }

  private persist(): void {
    try {
      const dir = path.dirname(STORE_FILE);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(STORE_FILE, JSON.stringify(this.state, null, 2), 'utf8');
    } catch {
      // Ignore read-only disk errors in preview
    }
  }

  private async mirrorDoc(collectionName: string, docId: string, data: unknown): Promise<void> {
    const fsDb = IntegrationConfigService.getAdminFirestore();
    if (!fsDb) return;
    try {
      await fsDb.collection(collectionName).doc(docId).set(data as Record<string, unknown>, { merge: true });
    } catch {
      // Graceful preview fallback
    }
  }

  private nextInternalCaseId(): string {
    this.state.sequenceCounter += 1;
    const year = new Date().getFullYear();
    const seq = String(this.state.sequenceCounter).padStart(6, '0');
    const suffix = crypto.randomBytes(2).toString('hex').toUpperCase();
    return `RXS-PV-${year}-${seq}-${suffix}`;
  }

  public logCaseAudit(
    caseId: string,
    internalCaseId: string,
    actor: { uid: string; email?: string; role: string },
    action: string,
    details: string,
    sensitiveAccess = false
  ): PVCaseAuditLog {
    const entry: PVCaseAuditLog = {
      id: `pvaud_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      caseId,
      internalCaseId,
      actorUid: actor.uid,
      actorEmail: actor.email || 'user@rxscholar.local',
      actorRole: actor.role,
      action,
      details,
      sensitiveAccess,
      timestamp: new Date().toISOString(),
    };
    this.state.caseAuditLogs.unshift(entry);
    if (this.state.caseAuditLogs.length > 2000) this.state.caseAuditLogs.length = 2000;
    this.persist();
    void this.mirrorDoc('pvCaseAuditLogs', entry.id, entry);
    return entry;
  }

  public logAdminAudit(
    actorUid: string,
    actorEmail: string,
    action: string,
    section: string,
    details: string
  ): void {
    const entry: PVAdminAuditLog = {
      id: `pvadm_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      actorUid,
      actorEmail,
      action,
      section,
      details,
      timestamp: new Date().toISOString(),
    };
    this.state.adminAuditLogs.unshift(entry);
    if (this.state.adminAuditLogs.length > 1000) this.state.adminAuditLogs.length = 1000;
    this.persist();
    void this.mirrorDoc('pvAdminAuditLogs', entry.id, entry);
  }

  private pushCaseVersion(
    caseId: string,
    changedBy: string,
    status: PVCaseStatus,
    changeReason: string,
    snapshotSummary: string
  ): number {
    const arr = this.state.caseVersions[caseId] || [];
    const nextVersion = arr.length + 1;
    const snap: PVCaseVersionSnapshot = {
      versionNumber: nextVersion,
      changedBy,
      changedAt: new Date().toISOString(),
      changeReason,
      status,
      snapshotSummary,
    };
    this.state.caseVersions[caseId] = [snap, ...arr];
    void this.mirrorDoc('pvCaseVersions', `${caseId}_v${nextVersion}`, { caseId, ...snap });
    return nextVersion;
  }

  private addNotification(params: Omit<PVNotificationRecord, 'id' | 'isRead' | 'createdAt'>): void {
    const notif: PVNotificationRecord = {
      ...params,
      id: `pvnotif_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      isRead: false,
      createdAt: new Date().toISOString(),
    };
    this.state.notifications.unshift(notif);
    if (this.state.notifications.length > 500) this.state.notifications.length = 500;
    this.persist();
    void this.mirrorDoc('pvNotifications', notif.id, notif);
  }

  // ====================================================
  // SETTINGS, TERMINOLOGY & SOURCES
  // ====================================================
  public getSettings(): PVSettingsConfig {
    return this.state.settings;
  }

  public updateSettings(
    patch: Partial<PVSettingsConfig>,
    actorUid: string,
    actorEmail: string
  ): PVSettingsConfig {
    this.state.settings = {
      ...this.state.settings,
      ...patch,
      id: 'global',
      updatedBy: actorEmail,
      updatedAt: new Date().toISOString(),
    };
    this.persist();
    void this.mirrorDoc('pvSettings', 'global', this.state.settings);
    this.logAdminAudit(actorUid, actorEmail, 'UPDATE_SETTINGS', 'Settings', 'Updated Pharmacovigilance Center configuration');
    return this.state.settings;
  }

  public listTerminology(query?: string): PVTerminologyEntry[] {
    const all = Object.values(this.state.terminology);
    if (!query?.trim()) return all;
    const q = query.toLowerCase();
    return all.filter(
      (t) =>
        t.term.toLowerCase().includes(q) ||
        t.code.toLowerCase().includes(q) ||
        t.synonyms.some((s) => s.toLowerCase().includes(q)) ||
        t.hierarchy.some((h) => h.toLowerCase().includes(q))
    );
  }

  public upsertTerminology(entry: PVTerminologyEntry, actorUid: string, actorEmail: string): PVTerminologyEntry {
    this.state.terminology[entry.id] = entry;
    this.persist();
    void this.mirrorDoc('pvTerminologyConfigs', entry.id, entry);
    this.logAdminAudit(actorUid, actorEmail, 'UPSERT_TERMINOLOGY', 'Terminology', `Saved terminology code ${entry.code}`);
    return entry;
  }

  // ====================================================
  // REPORTING: DRAFT SAVE & SUBMISSION (WITH RECEIPT + ICSR)
  // ====================================================
  public saveDraft(
    reportInput: Partial<PVReportRecord> & { id?: string },
    actor: { uid: string; email?: string; role: string }
  ): PVReportRecord {
    const now = new Date().toISOString();
    const existing = reportInput.id ? this.state.reports[reportInput.id] : undefined;
    if (existing && existing.ownerUid !== actor.uid && actor.role === 'public_reporter') {
      throw new Error('Unauthorized: You cannot modify another user’s draft report.');
    }
    if (existing && existing.status !== 'Draft') {
      throw new Error('Submitted reports cannot be overwritten. Use Follow-up Report to add information.');
    }

    const id = existing?.id || `pvr_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
    const internalCaseId = existing?.internalCaseId || this.nextInternalCaseId();
    const seriousnessCriteria = Array.isArray(reportInput.seriousnessCriteria)
      ? reportInput.seriousnessCriteria
      : existing?.seriousnessCriteria || [];

    const draft: PVReportRecord = {
      id,
      internalCaseId,
      ownerUid: existing?.ownerUid || actor.uid,
      ownerEmail: existing?.ownerEmail || actor.email,
      isInitial: reportInput.isInitial ?? existing?.isInitial ?? true,
      parentCaseId: reportInput.parentCaseId ?? existing?.parentCaseId,
      pathway: reportInput.pathway || existing?.pathway || 'adr_hcp',
      language: reportInput.language || existing?.language || 'en',
      reporterCategory: reportInput.reporterCategory || existing?.reporterCategory || 'Pharmacist',
      status: 'Draft',
      patient: reportInput.patient || existing?.patient || { codedIdentifier: 'ANON' },
      products: reportInput.products || existing?.products || [],
      concomitantMedicines: reportInput.concomitantMedicines || existing?.concomitantMedicines || [],
      reactions: reportInput.reactions || existing?.reactions || [],
      reporter: reportInput.reporter || existing?.reporter || {
        nameOrIdentifier: actor.email || 'Anonymous Reporter',
        category: reportInput.reporterCategory || 'Pharmacist',
        country: 'India',
        reportingDate: now.slice(0, 10),
        isContactProvided: Boolean(actor.email),
      },
      seriousnessCriteria,
      isSerious: seriousnessCriteria.length > 0,
      severity: reportInput.severity || existing?.severity || 'not_assessed',
      overallOutcome: reportInput.overallOutcome || existing?.overallOutcome || 'unknown',
      narrative: reportInput.narrative || existing?.narrative || '',
      specialDetails: reportInput.specialDetails || existing?.specialDetails,
      attachments: reportInput.attachments || existing?.attachments || [],
      consentAcknowledged: Boolean(reportInput.consentAcknowledged),
      privacyNoticeAccepted: Boolean(reportInput.privacyNoticeAccepted),
      isEducationalSimulation: Boolean(reportInput.isEducationalSimulation),
      regulatorySubmissionStatus: 'not_submitted_to_regulator',
      regulatorySubmissionNote: REGULATORY_UNSUBMITTED_NOTICE,
      createdAt: existing?.createdAt || now,
      updatedAt: now,
    };

    this.state.reports[id] = draft;
    this.persist();
    void this.mirrorDoc('pvReports', id, draft);
    return draft;
  }

  public submitReport(
    reportInput: Partial<PVReportRecord> & { id?: string },
    actor: { uid: string; email?: string; role: string }
  ): { report: PVReportRecord; pvCase: PVCaseRecord; receipt: PVReportReceipt; duplicates: PVDuplicateCandidate[] } {
    if (!reportInput.consentAcknowledged || !reportInput.privacyNoticeAccepted) {
      throw new Error('Please acknowledge the reporting consent and privacy notice before submitting.');
    }

    const draft = this.saveDraft(reportInput, actor);
    const now = new Date().toISOString();
    const isSerious = (draft.seriousnessCriteria || []).length > 0;
    const isCritical =
      draft.seriousnessCriteria.includes('death') ||
      draft.seriousnessCriteria.includes('life_threatening');

    // Run duplicate detection without auto-merging
    const allReports = Object.values(this.state.reports).filter((r) => r.status !== 'Draft');
    const duplicates = detectDuplicateCandidates(
      draft,
      allReports,
      this.state.settings.duplicateSimilarityThreshold
    );

    // Run minimum case validation without rejecting incomplete genuine reports
    const validation = validatePVReportData(draft, 'system-validator', duplicates.length);

    let initialStatus: PVCaseStatus = 'Received';
    if (!validation.isValidMinimumICSR) initialStatus = 'Incomplete';
    else if (duplicates.length > 0) initialStatus = 'Duplicate Under Review';
    else initialStatus = 'Awaiting Validation';

    const receiptId = `RXS-RCPT-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

    const submitted: PVReportRecord = {
      ...draft,
      status: initialStatus,
      isSerious,
      receiptId,
      submittedAt: now,
      updatedAt: now,
      regulatorySubmissionStatus: 'not_submitted_to_regulator',
      regulatorySubmissionNote: REGULATORY_UNSUBMITTED_NOTICE,
    };
    this.state.reports[submitted.id] = submitted;

    const receipt: PVReportReceipt = {
      receiptId,
      reportId: submitted.id,
      internalCaseId: submitted.internalCaseId,
      ownerUid: submitted.ownerUid,
      pathway: submitted.pathway,
      submittedAt: now,
      isSerious,
      seriousnessCriteria: submitted.seriousnessCriteria,
      severity: submitted.severity,
      productCount: submitted.products.length,
      reactionCount: submitted.reactions.length,
      regulatoryNotice: REGULATORY_UNSUBMITTED_NOTICE,
      emergencyGuidance: isSerious ? this.state.settings.emergencyGuidanceText : undefined,
    };
    this.state.receipts[receiptId] = receipt;

    for (const d of duplicates) {
      this.state.duplicates[d.id] = d;
      void this.mirrorDoc('pvCaseDuplicates', d.id, d);
    }

    const pvCase: PVCaseRecord = {
      id: submitted.id,
      reportId: submitted.id,
      internalCaseId: submitted.internalCaseId,
      ownerUid: submitted.ownerUid,
      isInitial: submitted.isInitial,
      parentCaseId: submitted.parentCaseId,
      linkedCaseIds: [],
      receiptDate: now,
      source: submitted.pathway,
      pathway: submitted.pathway,
      reporterCategory: submitted.reporterCategory,
      status: initialStatus,
      priority: isCritical ? 'urgent' : isSerious ? 'high' : 'routine',
      patientCodedId: submitted.patient.codedIdentifier || submitted.patient.initials || 'CODED',
      suspectedDrugs: submitted.products.map((p) => p.genericName || p.brandName || 'Unspecified'),
      reactionTerms: submitted.reactions.map((r) => r.reactionTerm || r.verbatimTerm || 'Unspecified'),
      isSerious,
      seriousnessCriteria: submitted.seriousnessCriteria,
      severity: submitted.severity,
      overallOutcome: submitted.overallOutcome,
      medicalReviewStatus: 'pending',
      causalityStatus: 'pending',
      narrative: submitted.narrative,
      narrativeAiAssisted: false,
      isEducationalSimulation: submitted.isEducationalSimulation,
      validation,
      duplicateFlagsCount: duplicates.length,
      followUpCount: 0,
      codingCount: 0,
      assessmentCount: 0,
      currentVersion: 1,
      createdAt: now,
      updatedAt: now,
    };
    this.state.cases[pvCase.id] = pvCase;

    this.pushCaseVersion(
      pvCase.id,
      actor.email || actor.uid,
      initialStatus,
      'Initial report submission',
      `${pvCase.suspectedDrugs.join(', ')} — ${pvCase.reactionTerms.join(', ')}`
    );

    this.logCaseAudit(
      pvCase.id,
      pvCase.internalCaseId,
      actor,
      'REPORT_SUBMITTED',
      `Submitted ${pvCase.pathway} (${isSerious ? 'Serious' : 'Non-serious'}). Duplicate candidates: ${duplicates.length}.`,
      false
    );

    // Critical alert notification for Death / Life-threatening / Serious cases
    if (isSerious) {
      this.addNotification({
        targetRole: 'pv_reviewer',
        severity: isCritical ? 'urgent' : 'high',
        title: isCritical
          ? `Urgent Serious Safety Case: ${pvCase.internalCaseId}`
          : `Serious Case Awaiting Review: ${pvCase.internalCaseId}`,
        message: `Criteria: ${pvCase.seriousnessCriteria.join(', ')}. Requires priority qualified human review. ${REGULATORY_UNSUBMITTED_NOTICE}`,
        relatedCaseId: pvCase.id,
      });
    }

    this.persist();
    void this.mirrorDoc('pvReports', submitted.id, submitted);
    void this.mirrorDoc('pvReportReceipts', receiptId, receipt);
    void this.mirrorDoc('pvCases', pvCase.id, pvCase);
    void this.mirrorDoc('pvCaseValidations', pvCase.id, validation);

    return { report: submitted, pvCase, receipt, duplicates };
  }

  // ====================================================
  // CASE & REPORT QUERIES (STRICT OWNER / ROLE ISOLATION)
  // ====================================================
  public listReportsForUser(ownerUid: string, isReviewer: boolean): PVReportRecord[] {
    return Object.values(this.state.reports)
      .filter((r) => isReviewer || r.ownerUid === ownerUid)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  public getReportById(id: string, ownerUid: string, isReviewer: boolean): PVReportRecord | null {
    const r = this.state.reports[id];
    if (!r) return null;
    if (!isReviewer && r.ownerUid !== ownerUid) return null;
    return r;
  }

  public listReceiptsForUser(ownerUid: string, isReviewer: boolean): PVReportReceipt[] {
    return Object.values(this.state.receipts)
      .filter((rc) => isReviewer || rc.ownerUid === ownerUid)
      .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
  }

  public listCases(ownerUid: string, isReviewer: boolean): PVCaseRecord[] {
    return Object.values(this.state.cases)
      .filter((c) => isReviewer || c.ownerUid === ownerUid)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  public getCaseDetail(caseId: string, actor: { uid: string; email?: string; isReviewer: boolean; role: string }) {
    const pvCase = this.state.cases[caseId];
    const report = this.state.reports[caseId];
    if (!pvCase || !report) return null;
    if (!actor.isReviewer && pvCase.ownerUid !== actor.uid) return null;

    if (actor.isReviewer) {
      this.logCaseAudit(caseId, pvCase.internalCaseId, actor, 'SENSITIVE_CASE_VIEW', 'Reviewer opened full case dossier.', true);
    }

    return {
      pvCase,
      report,
      receipt: report.receiptId ? this.state.receipts[report.receiptId] || null : null,
      versions: this.state.caseVersions[caseId] || [],
      duplicates: Object.values(this.state.duplicates).filter(
        (d) => d.caseId === caseId || d.candidateCaseId === caseId
      ),
      followUps: Object.values(this.state.followUps)
        .filter((f) => f.caseId === caseId)
        .sort((a, b) => b.versionNumber - a.versionNumber),
      coding: this.state.coding[caseId] || [],
      assessments: this.state.assessments[caseId] || [],
      auditLogs: this.state.caseAuditLogs.filter((l) => l.caseId === caseId).slice(0, 100),
    };
  }

  // ====================================================
  // CASE PROCESSING WORKFLOW MUTATIONS (REVIEWERS ONLY)
  // ====================================================
  public updateCaseStatus(
    caseId: string,
    patch: {
      status?: PVCaseStatus;
      assignedReviewerUid?: string;
      assignedReviewerEmail?: string;
      medicalReviewStatus?: PVCaseRecord['medicalReviewStatus'];
      narrative?: string;
      narrativeAiAssisted?: boolean;
      seriousnessCriteria?: PVCaseRecord['seriousnessCriteria'];
      severity?: PVCaseRecord['severity'];
      reason: string;
    },
    actor: { uid: string; email?: string; role: string }
  ): PVCaseRecord | null {
    const c = this.state.cases[caseId];
    const r = this.state.reports[caseId];
    if (!c || !r) return null;

    if (patch.status) {
      c.status = patch.status;
      r.status = patch.status;
    }
    if (patch.assignedReviewerUid !== undefined) c.assignedReviewerUid = patch.assignedReviewerUid;
    if (patch.assignedReviewerEmail !== undefined) c.assignedReviewerEmail = patch.assignedReviewerEmail;
    if (patch.medicalReviewStatus) c.medicalReviewStatus = patch.medicalReviewStatus;
    if (patch.narrative !== undefined) {
      c.narrative = patch.narrative;
      c.narrativeAiAssisted = Boolean(patch.narrativeAiAssisted);
    }
    if (patch.seriousnessCriteria) {
      c.seriousnessCriteria = patch.seriousnessCriteria;
      c.isSerious = patch.seriousnessCriteria.length > 0;
      r.seriousnessCriteria = patch.seriousnessCriteria;
      r.isSerious = c.isSerious;
    }
    if (patch.severity) {
      c.severity = patch.severity;
      r.severity = patch.severity;
    }

    c.updatedAt = new Date().toISOString();
    r.updatedAt = c.updatedAt;
    c.currentVersion = this.pushCaseVersion(
      caseId,
      actor.email || actor.uid,
      c.status,
      patch.reason || 'Case updated',
      `Status: ${c.status}, Serious: ${c.isSerious ? 'Yes' : 'No'}, MedReview: ${c.medicalReviewStatus}`
    );

    this.logCaseAudit(caseId, c.internalCaseId, actor, 'CASE_UPDATED', patch.reason || `Status set to ${c.status}`);
    this.persist();
    void this.mirrorDoc('pvCases', caseId, c);
    return c;
  }

  public resolveDuplicate(
    dupId: string,
    resolution: PVDuplicateCandidate['status'],
    note: string,
    actor: { uid: string; email?: string; role: string }
  ): PVDuplicateCandidate | null {
    const d = this.state.duplicates[dupId];
    if (!d) return null;
    d.status = resolution;
    d.reviewedBy = actor.email || actor.uid;
    d.reviewedAt = new Date().toISOString();
    d.resolutionNote = note;

    const primary = this.state.cases[d.caseId];
    const secondary = this.state.cases[d.candidateCaseId];
    if (primary && secondary && (resolution === 'linked' || resolution === 'merged')) {
      if (!primary.linkedCaseIds.includes(secondary.id)) primary.linkedCaseIds.push(secondary.id);
      if (!secondary.linkedCaseIds.includes(primary.id)) secondary.linkedCaseIds.push(primary.id);
      if (resolution === 'merged') {
        // Never delete original records; mark merged reference while preserving full history
        secondary.mergedIntoCaseId = primary.id;
        secondary.status = 'Archived';
      }
      primary.updatedAt = new Date().toISOString();
      secondary.updatedAt = primary.updatedAt;
    }

    if (primary) {
      this.logCaseAudit(
        primary.id,
        primary.internalCaseId,
        actor,
        `DUPLICATE_${resolution.toUpperCase()}`,
        `Candidate ${d.candidateInternalCaseId}: ${note || resolution}`
      );
    }
    this.persist();
    void this.mirrorDoc('pvCaseDuplicates', dupId, d);
    return d;
  }

  public addFollowUp(
    caseId: string,
    input: {
      requestedInformation: string;
      reason: string;
      dueDate?: string;
      assignedReviewer?: string;
      responseText?: string;
      responseStatus?: PVFollowUpRecord['responseStatus'];
    },
    actor: { uid: string; email?: string; role: string }
  ): PVFollowUpRecord | null {
    const c = this.state.cases[caseId];
    if (!c) return null;
    const existing = Object.values(this.state.followUps).filter((f) => f.caseId === caseId);
    const now = new Date().toISOString();
    const record: PVFollowUpRecord = {
      id: `pvfu_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      caseId,
      internalCaseId: c.internalCaseId,
      versionNumber: existing.length + 1,
      requestedInformation: input.requestedInformation,
      reason: input.reason,
      requestDate: now.slice(0, 10),
      dueDate: input.dueDate,
      assignedReviewer: input.assignedReviewer || actor.email,
      responseStatus: input.responseStatus || (input.responseText ? 'received' : 'requested'),
      responseText: input.responseText,
      responseReceivedDate: input.responseText ? now.slice(0, 10) : undefined,
      attachments: [],
      createdBy: actor.uid,
      createdAt: now,
      updatedAt: now,
    };
    this.state.followUps[record.id] = record;
    c.followUpCount = existing.length + 1;
    if (!input.responseText) c.status = 'Follow-up Required';
    c.updatedAt = now;
    this.logCaseAudit(
      caseId,
      c.internalCaseId,
      actor,
      'FOLLOW_UP_ADDED',
      `Follow-up v${record.versionNumber}: ${record.requestedInformation}`
    );
    this.persist();
    void this.mirrorDoc('pvReportFollowUps', record.id, record);
    return record;
  }

  public addCodingAssignment(
    caseId: string,
    assignment: Omit<PVCodeAssignment, 'id' | 'caseId' | 'assignedBy' | 'assignedAt'>,
    actor: { uid: string; email?: string; role: string }
  ): PVCodeAssignment | null {
    const c = this.state.cases[caseId];
    if (!c) return null;
    const record: PVCodeAssignment = {
      ...assignment,
      id: `pvcod_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      caseId,
      assignedBy: actor.email || actor.uid,
      assignedAt: new Date().toISOString(),
    };
    const arr = this.state.coding[caseId] || [];
    this.state.coding[caseId] = [record, ...arr];
    c.codingCount = this.state.coding[caseId].length;
    c.updatedAt = new Date().toISOString();
    this.logCaseAudit(
      caseId,
      c.internalCaseId,
      actor,
      'CODING_ASSIGNED',
      `Coded "${record.verbatimText}" → ${record.codedCode} (${record.terminologySystem})`
    );
    this.persist();
    void this.mirrorDoc('pvCaseCoding', record.id, record);
    return record;
  }

  public saveAssessment(
    caseId: string,
    input: Omit<PVCaseAssessmentRecord, 'id' | 'caseId' | 'versionNumber' | 'createdAt' | 'assessorUid' | 'assessorEmail'>,
    actor: { uid: string; email?: string; role: string }
  ): PVCaseAssessmentRecord | null {
    const c = this.state.cases[caseId];
    if (!c) return null;
    // AI can never auto-approve causality
    const safeApprovalStatus = input.aiAssisted && input.approvalStatus === 'approved'
      ? 'pending_medical_review'
      : input.approvalStatus;

    const existing = this.state.assessments[caseId] || [];
    const record: PVCaseAssessmentRecord = {
      ...input,
      id: `pvasm_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      caseId,
      assessorUid: actor.uid,
      assessorEmail: actor.email || actor.uid,
      approvalStatus: safeApprovalStatus,
      versionNumber: existing.length + 1,
      createdAt: new Date().toISOString(),
    };
    this.state.assessments[caseId] = [record, ...existing];
    c.assessmentCount = this.state.assessments[caseId].length;
    c.causalityStatus = safeApprovalStatus === 'approved' ? 'approved' : 'drafted';
    if (record.whoUmc?.category) c.latestWhoUmcCategory = record.whoUmc.category;
    c.updatedAt = new Date().toISOString();
    this.logCaseAudit(
      caseId,
      c.internalCaseId,
      actor,
      'CAUSALITY_ASSESSMENT_SAVED',
      `${record.method}: ${record.finalCategory} (${record.approvalStatus})`
    );
    this.persist();
    void this.mirrorDoc('pvCaseAssessments', record.id, record);
    return record;
  }

  public approveAssessment(
    caseId: string,
    assessmentId: string,
    decision: 'approved' | 'rejected',
    reviewerComments: string,
    actor: { uid: string; email?: string; role: string }
  ): PVCaseAssessmentRecord | null {
    const arr = this.state.assessments[caseId] || [];
    const target = arr.find((a) => a.id === assessmentId);
    const c = this.state.cases[caseId];
    if (!target || !c) return null;
    target.approvalStatus = decision;
    target.reviewerComments = reviewerComments;
    target.approvedByUid = actor.uid;
    target.approvedByEmail = actor.email || actor.uid;
    target.approvedAt = new Date().toISOString();
    target.requiresHumanVerification = false;

    if (decision === 'approved') {
      c.causalityStatus = 'approved';
      c.medicalReviewStatus = 'approved';
      if (target.whoUmc?.category) c.latestWhoUmcCategory = target.whoUmc.category;
    } else {
      c.medicalReviewStatus = 'clarification_needed';
    }
    c.updatedAt = new Date().toISOString();
    this.logCaseAudit(
      caseId,
      c.internalCaseId,
      actor,
      `ASSESSMENT_${decision.toUpperCase()}`,
      `Medical reviewer ${decision} assessment ${assessmentId}: ${reviewerComments}`
    );
    this.persist();
    void this.mirrorDoc('pvCaseAssessments', assessmentId, target);
    return target;
  }

  // ====================================================
  // SIGNALS, ALERTS, SUBSCRIPTIONS & REGULATORY DOCS
  // ====================================================
  public listSignals(): PVSafetySignalRecord[] {
    return Object.values(this.state.signals).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  public saveSignal(signal: PVSafetySignalRecord, actor: { uid: string; email?: string; role: string }): PVSafetySignalRecord {
    this.state.signals[signal.id] = signal;
    this.persist();
    void this.mirrorDoc('pvSafetySignals', signal.id, signal);
    this.logAdminAudit(actor.uid, actor.email || actor.uid, 'SAVE_SIGNAL', 'Signal Detection', `${signal.drugName} + ${signal.eventTerm} → ${signal.status}`);
    return signal;
  }

  public listAlerts(includeDrafts = false): PVSafetyAlertRecord[] {
    return Object.values(this.state.alerts)
      .filter((a) => includeDrafts || a.alertStatus === 'published')
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  public saveAlert(alert: PVSafetyAlertRecord, actor: { uid: string; email?: string }): PVSafetyAlertRecord {
    this.state.alerts[alert.id] = alert;
    this.persist();
    void this.mirrorDoc('pvSafetyAlerts', alert.id, alert);
    this.logAdminAudit(actor.uid, actor.email || actor.uid, 'SAVE_SAFETY_ALERT', 'Safety Alerts', `${alert.title} (${alert.alertStatus})`);
    return alert;
  }

  public getSubscriptions(uid: string): string[] {
    return this.state.alertSubscriptions[uid] || [];
  }

  public setSubscriptions(uid: string, drugs: string[]): string[] {
    this.state.alertSubscriptions[uid] = Array.from(new Set(drugs.map((d) => d.trim()).filter(Boolean))).slice(0, 50);
    this.persist();
    return this.state.alertSubscriptions[uid];
  }

  public listNotifications(uid: string, isReviewer: boolean): PVNotificationRecord[] {
    return this.state.notifications
      .filter((n) => n.recipientUid === uid || (isReviewer && n.targetRole === 'pv_reviewer'))
      .slice(0, 50);
  }

  public listRegulatoryDocs(): PVRegulatoryDocumentRecord[] {
    return Object.values(this.state.regulatoryDocs).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  public saveRegulatoryDoc(doc: PVRegulatoryDocumentRecord): PVRegulatoryDocumentRecord {
    this.state.regulatoryDocs[doc.id] = doc;
    this.persist();
    return doc;
  }

  public logAIJob(job: PVAIJobRecord): void {
    this.state.aiJobs.unshift(job);
    if (this.state.aiJobs.length > 500) this.state.aiJobs.length = 500;
    this.persist();
    void this.mirrorDoc('pvAIJobs', job.id, job);
  }

  public listAIJobs(): PVAIJobRecord[] {
    return this.state.aiJobs;
  }

  public listAuditLogs(caseId?: string): PVCaseAuditLog[] {
    return caseId
      ? this.state.caseAuditLogs.filter((l) => l.caseId === caseId)
      : this.state.caseAuditLogs.slice(0, 200);
  }

  public listAdminAuditLogs(): PVAdminAuditLog[] {
    return this.state.adminAuditLogs.slice(0, 200);
  }

  // ====================================================
  // DE-IDENTIFIED ANALYTICS (STRICTLY FROM ACTUAL PERMITTED RECORDS)
  // ====================================================
  public computeAnalytics(ownerUid: string, isReviewer: boolean, includeSimulations = false): PVAnalyticsSummary {
    const permittedReports = Object.values(this.state.reports).filter(
      (r) =>
        r.status !== 'Draft' &&
        (isReviewer || r.ownerUid === ownerUid) &&
        (includeSimulations || !r.isEducationalSimulation)
    );
    const allPermittedIncludingSim = Object.values(this.state.reports).filter(
      (r) => r.status !== 'Draft' && (isReviewer || r.ownerUid === ownerUid)
    );

    const countBy = (items: string[]) => {
      const m = new Map<string, number>();
      items.forEach((k) => m.set(k, (m.get(k) || 0) + 1));
      return Array.from(m.entries())
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => b.count - a.count);
    };

    const seriousCases = permittedReports.filter((r) => r.isSerious).length;
    const casesArr = permittedReports.map((r) => this.state.cases[r.id]).filter(Boolean);

    return {
      totalReports: permittedReports.length,
      realReports: allPermittedIncludingSim.filter((r) => !r.isEducationalSimulation).length,
      simulationReports: allPermittedIncludingSim.filter((r) => r.isEducationalSimulation).length,
      awaitingReview: casesArr.filter((c) => ['Received', 'Awaiting Validation', 'Medical Review'].includes(c.status)).length,
      validatedCases: casesArr.filter((c) => c.validation?.isValidMinimumICSR).length,
      requiringFollowUp: casesArr.filter((c) => c.status === 'Follow-up Required' || c.status === 'Incomplete').length,
      seriousCases,
      nonSeriousCases: permittedReports.length - seriousCases,
      awaitingCausality: casesArr.filter((c) => c.causalityStatus !== 'approved').length,
      completedAssessments: casesArr.filter((c) => c.causalityStatus === 'approved').length,
      signalsUnderReview: Object.values(this.state.signals).filter((s) =>
        ['New potential signal', 'Under investigation', 'Validated for further assessment'].includes(s.status)
      ).length,
      publishedAlerts: Object.values(this.state.alerts).filter((a) => a.alertStatus === 'published').length,
      bySeriousness: [
        { name: 'Serious', count: seriousCases },
        { name: 'Non-Serious', count: permittedReports.length - seriousCases },
      ],
      byStatus: countBy(permittedReports.map((r) => r.status)),
      byPathway: countBy(permittedReports.map((r) => r.pathway)),
      byReporterCategory: countBy(permittedReports.map((r) => r.reporterCategory)),
      byAgeGroup: countBy(permittedReports.map((r) => r.patient.ageGroup || 'unspecified')),
      bySex: countBy(permittedReports.map((r) => r.patient.sex || 'unknown')),
      bySuspectedDrug: countBy(
        permittedReports.flatMap((r) => r.products.map((p) => (p.genericName || p.brandName || 'Unspecified').trim()))
      ).slice(0, 10),
      byReactionCategory: countBy(
        permittedReports.flatMap((r) => r.reactions.map((rx) => (rx.reactionTerm || rx.verbatimTerm || 'Unspecified').trim()))
      ).slice(0, 10),
      overTime: countBy(permittedReports.map((r) => (r.submittedAt || r.createdAt).slice(0, 7)))
        .map((x) => ({ month: x.name, count: x.count }))
        .sort((a, b) => a.month.localeCompare(b.month)),
      missingDataCounts: {
        missingAgeGroup: permittedReports.filter((r) => !r.patient.ageGroup && r.patient.ageYears == null).length,
        missingSex: permittedReports.filter((r) => !r.patient.sex || r.patient.sex === 'unknown').length,
        missingOutcome: permittedReports.filter((r) => !r.overallOutcome || r.overallOutcome === 'unknown').length,
        missingOnsetDate: permittedReports.filter((r) => !r.reactions.some((rx) => rx.onsetDate)).length,
      },
      limitationsNote:
        'Metrics reflect only actual permitted records stored inside RxScholar (raw counts with missing-data disclosures). Spontaneous report counts must NEVER be interpreted as ADR incidence, absolute risk, or national population rates.',
    };
  }
}

export const PvCenterRepository = new PvCenterRepositoryClass();
