import { describe, expect, it } from 'vitest';
import {
  buildE2BR3ReadinessExport,
  calculateSignalStatistics,
  computeNaranjoAssessment,
  deidentifyReportForAI,
  detectDuplicateCandidates,
  redactPotentialIdentifiers,
} from '../../src/server/pvCenterEngine';
import {
  PvCenterRepository,
  REGULATORY_UNSUBMITTED_NOTICE,
} from '../../src/server/pvCenterRepository';

const RUN_TAG = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
const OWNER_A = { uid: `pv_owner_a_${RUN_TAG}`, email: 'alice@rxscholar.edu', role: 'public_reporter' };
const OWNER_B = { uid: `pv_owner_b_${RUN_TAG}`, email: 'bob@rxscholar.edu', role: 'public_reporter' };
const REVIEWER = { uid: `pv_rev_${RUN_TAG}`, email: 'rev@rxscholar.edu', role: 'pv_reviewer' };
const MED_REV = { uid: `pv_med_${RUN_TAG}`, email: 'medrev@rxscholar.edu', role: 'medical_reviewer' };

describe('RxScholar Pharmacovigilance Center Engine & Repository', () => {
  it('saves HCP & patient reports with internal RXS-PV ID, receipt, and unsubmitted regulatory notice without auto-rejecting incomplete genuine reports', () => {
    const res = PvCenterRepository.submitReport(
      {
        pathway: 'adr_patient',
        language: 'hi',
        patient: { codedIdentifier: `PT-IN-${RUN_TAG}`, ageYears: 34, sex: 'female' },
        products: [
          { id: 'p1', classification: 'suspected', genericName: 'TestAmox', dose: '500 mg' },
          { id: 'p2', classification: 'suspected', genericName: 'TestPara', dose: '650 mg' },
        ],
        reactions: [
          {
            id: 'r1',
            verbatimTerm: 'Skin rash',
            reactionTerm: 'Skin rash',
            outcome: 'recovering',
            dechallenge: 'yes',
            rechallenge: 'unknown',
          },
          {
            id: 'r2',
            verbatimTerm: 'Mild itching',
            reactionTerm: 'Mild itching',
            outcome: 'unknown',
            dechallenge: 'unknown',
            rechallenge: 'unknown',
          },
        ],
        seriousnessCriteria: [],
        severity: 'moderate',
        overallOutcome: 'recovering',
        narrative: 'Patient reported rash after starting medicine.',
        consentAcknowledged: true,
        privacyNoticeAccepted: true,
        isEducationalSimulation: false,
      },
      OWNER_A
    );

    expect(res.report.internalCaseId).toMatch(/^RXS-PV-\d{4}-\d{6}-[A-F0-9]{4}$/);
    expect(res.receipt.receiptId).toMatch(/^RXS-RCPT-/);
    expect(res.receipt.regulatoryNotice).toBe(REGULATORY_UNSUBMITTED_NOTICE);
    expect(res.report.regulatorySubmissionStatus).toBe('not_submitted_to_regulator');
    expect(res.report.products.length).toBe(2);
    expect(res.report.reactions.length).toBe(2);

    // Incomplete report must STILL be retained (not auto-rejected)
    const incomplete = PvCenterRepository.submitReport(
      {
        pathway: 'adr_hcp',
        patient: { codedIdentifier: '' },
        products: [],
        reactions: [],
        consentAcknowledged: true,
        privacyNoticeAccepted: true,
      },
      OWNER_A
    );
    expect(incomplete.report.id).toBeTruthy();
    expect(incomplete.report.status).toBe('Incomplete');
  });

  it('flags potential duplicates, never cross-matches simulations with real reports, and preserves originals on merge', () => {
    const first = PvCenterRepository.submitReport(
      {
        pathway: 'adr_hcp',
        patient: { codedIdentifier: `DUP-${RUN_TAG}`, ageYears: 45, ageGroup: 'adult', sex: 'male' },
        products: [{ id: 'p1', classification: 'suspected', genericName: `DrugZ_${RUN_TAG}` }],
        reactions: [
          {
            id: 'r1',
            verbatimTerm: 'Hepatotoxicity',
            reactionTerm: 'Hepatotoxicity',
            onsetDate: '2026-01-10',
            outcome: 'recovering',
            dechallenge: 'yes',
            rechallenge: 'unknown',
          },
        ],
        consentAcknowledged: true,
        privacyNoticeAccepted: true,
        isEducationalSimulation: false,
      },
      OWNER_A
    );

    // Simulation report should NOT match real report
    const simMatches = detectDuplicateCandidates(
      { ...first.report, id: 'sim_check_id', isEducationalSimulation: true },
      [first.report],
      0.4
    );
    expect(simMatches.length).toBe(0);

    // Similar real report SHOULD be flagged
    const second = PvCenterRepository.submitReport(
      {
        pathway: 'adr_hcp',
        patient: { codedIdentifier: `DUP-${RUN_TAG}`, ageYears: 45, ageGroup: 'adult', sex: 'male' },
        products: [{ id: 'p2', classification: 'suspected', genericName: `DrugZ_${RUN_TAG}` }],
        reactions: [
          {
            id: 'r2',
            verbatimTerm: 'Hepatotoxicity',
            reactionTerm: 'Hepatotoxicity',
            onsetDate: '2026-01-10',
            outcome: 'recovering',
            dechallenge: 'yes',
            rechallenge: 'unknown',
          },
        ],
        consentAcknowledged: true,
        privacyNoticeAccepted: true,
        isEducationalSimulation: false,
      },
      OWNER_A
    );
    expect(second.duplicates.length).toBeGreaterThanOrEqual(1);

    const dup = second.duplicates[0];
    PvCenterRepository.resolveDuplicate(dup.id, 'merged', 'Same patient event', REVIEWER);
    // Both original reports must still exist
    expect(PvCenterRepository.getReportById(first.report.id, OWNER_A.uid, true)).not.toBeNull();
    expect(PvCenterRepository.getReportById(second.report.id, OWNER_A.uid, true)).not.toBeNull();
  });

  it('records follow-ups without overwriting original submitted report', () => {
    const submitted = PvCenterRepository.submitReport(
      {
        pathway: 'adr_hcp',
        patient: { codedIdentifier: `FU-${RUN_TAG}`, sex: 'female' },
        products: [{ id: 'p1', classification: 'suspected', genericName: 'Metformin' }],
        reactions: [{ id: 'r1', verbatimTerm: 'Nausea', reactionTerm: 'Nausea', outcome: 'unknown', dechallenge: 'unknown', rechallenge: 'unknown' }],
        narrative: 'Original immutable narrative.',
        consentAcknowledged: true,
        privacyNoticeAccepted: true,
      },
      OWNER_A
    );

    const fu = PvCenterRepository.addFollowUp(
      submitted.report.id,
      { requestedInformation: 'Please share outcome date', reason: 'Missing outcome', responseText: 'Recovered after 2 days' },
      REVIEWER
    );
    expect(fu?.versionNumber).toBe(1);
    const reloaded = PvCenterRepository.getReportById(submitted.report.id, OWNER_A.uid, true);
    expect(reloaded?.narrative).toBe('Original immutable narrative.');
  });

  it('separates ICH E2A seriousness from clinical severity and generates urgent notification for death/life-threatening', () => {
    const critical = PvCenterRepository.submitReport(
      {
        pathway: 'adr_hcp',
        patient: { codedIdentifier: `SER-${RUN_TAG}`, sex: 'male' },
        products: [{ id: 'p1', classification: 'suspected', genericName: 'Penicillin' }],
        reactions: [{ id: 'r1', verbatimTerm: 'Anaphylaxis', reactionTerm: 'Anaphylaxis', outcome: 'recovering', dechallenge: 'yes', rechallenge: 'no' }],
        seriousnessCriteria: ['life_threatening', 'hospitalization'],
        severity: 'moderate', // intentionally distinct from seriousness
        consentAcknowledged: true,
        privacyNoticeAccepted: true,
      },
      OWNER_A
    );

    expect(critical.report.isSerious).toBe(true);
    expect(critical.report.severity).toBe('moderate');
    expect(critical.pvCase.priority).toBe('urgent');
    const notifs = PvCenterRepository.listNotifications(REVIEWER.uid, true);
    expect(notifs.some((n) => n.relatedCaseId === critical.report.id && n.severity === 'urgent')).toBe(true);
  });

  it('computes Naranjo scores accurately and blocks AI causality auto-approval', () => {
    const naranjo = computeNaranjoAssessment({
      1: 'yes', 2: 'yes', 3: 'yes', 4: 'unknown', 5: 'no',
      6: 'unknown', 7: 'unknown', 8: 'unknown', 9: 'yes', 10: 'yes',
    });
    expect(naranjo.totalScore).toBe(8);
    expect(naranjo.interpretation).toBe('Probable (5-8)');

    const submitted = PvCenterRepository.submitReport(
      {
        pathway: 'adr_hcp',
        patient: { codedIdentifier: `CAU-${RUN_TAG}` },
        products: [{ id: 'p1', classification: 'suspected', genericName: 'Ibuprofen' }],
        reactions: [{ id: 'r1', verbatimTerm: 'GI bleed', reactionTerm: 'GI bleed', outcome: 'recovering', dechallenge: 'yes', rechallenge: 'unknown' }],
        consentAcknowledged: true,
        privacyNoticeAccepted: true,
      },
      OWNER_A
    );

    // Attempt to save AI-assisted assessment directly as approved -> must downgrade to pending_medical_review
    const aiAsm = PvCenterRepository.saveAssessment(
      submitted.report.id,
      {
        method: 'WHO-UMC',
        finalCategory: 'Probable / Likely',
        justification: 'AI drafted suggestion',
        evidenceReviewed: 'Case text',
        aiAssisted: true,
        requiresHumanVerification: true,
        approvalStatus: 'approved',
      },
      REVIEWER
    );
    expect(aiAsm?.approvalStatus).toBe('pending_medical_review');

    const approved = PvCenterRepository.approveAssessment(
      submitted.report.id,
      aiAsm!.id,
      'approved',
      'Verified clinically by medical reviewer.',
      MED_REV
    );
    expect(approved?.approvalStatus).toBe('approved');
    expect(approved?.requiresHumanVerification).toBe(false);
  });

  it('calculates PRR, ROR, Chi-square, exact Fisher, IC, handles zero cells with Haldane-Anscombe +0.5, and discloses EBGM note', () => {
    const normal = calculateSignalStatistics({
      datasetSource: 'Unit Test Table',
      timeWindow: '2026',
      inclusionCriteria: 'All',
      exclusionCriteria: 'None',
      missingDataNote: 'None',
      drugName: 'TestDrug',
      eventTerm: 'TestEvent',
      a: 25,
      b: 75,
      c: 100,
      d: 1900,
    });
    expect(normal.prr.estimate).toBeGreaterThan(4);
    expect(normal.ror.estimate).toBeGreaterThan(5);
    expect(normal.fisherExactTwoSidedP).toBeLessThan(0.001);
    expect(normal.informationComponent.ic).toBeGreaterThan(1);
    expect(normal.continuityCorrectionApplied).toBe(false);
    expect(normal.ebgmStatus.toLowerCase()).toContain('not estimated');

    const zeroCell = calculateSignalStatistics({
      datasetSource: 'Zero Cell Test',
      timeWindow: '2026',
      inclusionCriteria: 'All',
      exclusionCriteria: 'None',
      missingDataNote: 'None',
      drugName: 'RareDrug',
      eventTerm: 'RareEvent',
      a: 2,
      b: 10,
      c: 0,
      d: 500,
    });
    expect(zeroCell.continuityCorrectionApplied).toBe(true);
    expect(Number.isFinite(zeroCell.ror.estimate)).toBe(true);
    expect(zeroCell.limitations.some((l) => l.toLowerCase().includes('small'))).toBe(true);
  });

  it('de-identifies PII before sending report text to AI', () => {
    const redacted = redactPotentialIdentifiers(
      'Contact john.doe@example.com or +91 9876543210, Aadhaar 1234 5678 9012 for follow-up.'
    );
    expect(redacted).not.toContain('john.doe@example.com');
    expect(redacted).not.toContain('9876543210');

    const submitted = PvCenterRepository.submitReport(
      {
        pathway: 'adr_hcp',
        patient: { codedIdentifier: 'SECRET-NAME-XYZ', ageYears: 50, sex: 'male' },
        products: [{ id: 'p1', classification: 'suspected', genericName: 'Atorvastatin' }],
        reactions: [{ id: 'r1', verbatimTerm: 'Myalgia', reactionTerm: 'Myalgia', outcome: 'recovering', dechallenge: 'yes', rechallenge: 'unknown' }],
        reporter: {
          nameOrIdentifier: 'Dr. Private Name',
          category: 'Physician',
          contactEmail: 'private.doc@hospital.org',
          contactPhone: '+91 9988776655',
          country: 'India',
          reportingDate: '2026-01-01',
          isContactProvided: true,
        },
        narrative: 'Patient email test@mail.com called 9876501234.',
        consentAcknowledged: true,
        privacyNoticeAccepted: true,
      },
      OWNER_A
    );
    const safe = JSON.stringify(deidentifyReportForAI(submitted.report));
    expect(safe).not.toContain('private.doc@hospital.org');
    expect(safe).not.toContain('9988776655');
    expect(safe).not.toContain('test@mail.com');
    expect(safe).not.toContain('Dr. Private Name');
  });

  it('enforces owner/reporter isolation so User B cannot read User A reports or cases', () => {
    const owned = PvCenterRepository.submitReport(
      {
        pathway: 'adr_patient',
        patient: { codedIdentifier: `ISO-${RUN_TAG}` },
        products: [{ id: 'p1', classification: 'suspected', genericName: 'PrivateMed' }],
        reactions: [{ id: 'r1', verbatimTerm: 'Headache', reactionTerm: 'Headache', outcome: 'unknown', dechallenge: 'unknown', rechallenge: 'unknown' }],
        consentAcknowledged: true,
        privacyNoticeAccepted: true,
      },
      OWNER_A
    );

    expect(PvCenterRepository.getReportById(owned.report.id, OWNER_A.uid, false)).not.toBeNull();
    expect(PvCenterRepository.getReportById(owned.report.id, OWNER_B.uid, false)).toBeNull();
    expect(PvCenterRepository.getReportById(owned.report.id, REVIEWER.uid, true)).not.toBeNull();
    expect(PvCenterRepository.listCases(OWNER_B.uid, false).some((c) => c.id === owned.report.id)).toBe(false);
  });

  it('builds E2B(R3) draft XML/JSON readiness payload with unlicensed MedDRA disclaimer', () => {
    const rec = PvCenterRepository.submitReport(
      {
        pathway: 'adr_hcp',
        patient: { codedIdentifier: `E2B-${RUN_TAG}`, ageYears: 40, sex: 'female' },
        products: [{ id: 'p1', classification: 'suspected', genericName: 'Paracetamol' }],
        reactions: [{ id: 'r1', verbatimTerm: 'Urticaria', reactionTerm: 'Urticaria', outcome: 'recovered', dechallenge: 'yes', rechallenge: 'unknown' }],
        consentAcknowledged: true,
        privacyNoticeAccepted: true,
      },
      OWNER_A
    );
    const e2b = buildE2BR3ReadinessExport(rec.report, rec.pvCase);
    expect(e2b.isReadyForDraftExport).toBe(true);
    expect(e2b.xmlPreview).toContain('<MCCI_IN200100UV01>');
    expect(e2b.disclaimer.toLowerCase()).toContain('not');
    expect(e2b.validationWarnings.some((w) => w.toLowerCase().includes('meddra'))).toBe(true);
  });

  it('records admin setting changes and audit logs cleanly', () => {
    const updated = PvCenterRepository.updateSettings(
      { signalPrrThreshold: 2.5 },
      'admin_test_uid',
      'admin@rxscholar.edu'
    );
    expect(updated.signalPrrThreshold).toBe(2.5);
    expect(PvCenterRepository.listAdminAuditLogs().some((l) => l.action === 'UPDATE_SETTINGS')).toBe(true);
    // Restore default threshold
    PvCenterRepository.updateSettings({ signalPrrThreshold: 2 }, 'admin_test_uid', 'admin@rxscholar.edu');
  });
});
