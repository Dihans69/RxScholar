import { beforeEach, describe, expect, it } from 'vitest';
import { runIndustrialCalculation } from '../../src/server/industrialPharmacyCalcEngine';
import { IndustrialPharmacyRepository } from '../../src/server/industrialPharmacyRepository';

describe('Industrial Pharmacy Hub — Deterministic Calculations', () => {
  it('computes batch scaling with explicit overage and allowable process loss', () => {
    const res = runIndustrialCalculation({
      calculatorId: 'batch-scaling',
      inputs: {
        apiPerUnitMg: 500,
        targetBatchUnits: 100000,
        overagePercent: 2,
        expectedLossPercent: 2,
      },
    });
    // Base = 50 kg; with 2% overage = 51 kg; / 0.98 = 52.0408 kg
    expect(res.primaryValue).toBeCloseTo(52.0408, 3);
    expect(res.warnings.length).toBeGreaterThan(0);
  });

  it('rejects invalid zero/negative/impossible inputs cleanly', () => {
    expect(() =>
      runIndustrialCalculation({
        calculatorId: 'dilution-c1v1',
        inputs: { c1: 10, c2: 50, v2: 100 },
      })
    ).toThrow(/cannot exceed/i);

    expect(() =>
      runIndustrialCalculation({
        calculatorId: 'batch-scaling',
        inputs: { apiPerUnitMg: -10, targetBatchUnits: 100 },
      })
    ).toThrow(/positive/i);
  });

  it('calculates yield reconciliation and flags unaccounted variance', () => {
    const res = runIndustrialCalculation({
      calculatorId: 'yield-reconciliation',
      inputs: { theoreticalKg: 100, actualGoodKg: 94, sampleKg: 1, rejectKg: 2 },
    });
    expect(res.primaryValue).toBe(94);
    expect(res.secondaryMetrics.find((m) => m.label === 'Reconciliation %')?.value).toBe(97);
    expect(res.warnings.length).toBeGreaterThan(0);
  });

  it('calculates HPLC assay %, molarity, calibration regression LOD/LOQ, and f2 similarity', () => {
    const assay = runIndustrialCalculation({
      calculatorId: 'qc-assay-percent',
      inputs: {
        sampleArea: 450000,
        stdArea: 450000,
        stdConcMgMl: 0.5,
        stdPotencyPct: 100,
        sampleWeightMg: 600,
        avgTabletWeightMg: 600,
        sampleDilutionMl: 1000,
        labelClaimMg: 500,
      },
    });
    expect(assay.primaryValue).toBe(100);

    const molar = runIndustrialCalculation({
      calculatorId: 'qc-molarity',
      inputs: { molarity: 0.1, molarMass: 40, volumeMl: 500, nFactor: 1 },
    });
    expect(molar.primaryValue).toBe(2);

    const cal = runIndustrialCalculation({
      calculatorId: 'qc-calibration-curve',
      inputs: { xValues: '2, 4, 6, 8, 10', yValues: '0.2, 0.4, 0.6, 0.8, 1.0' },
    });
    expect(cal.primaryValue).toBe(1);

    const f2 = runIndustrialCalculation({
      calculatorId: 'qc-f2-similarity',
      inputs: { timePoints: '10, 15, 30, 45', refProfile: '25, 45, 70, 88', testProfile: '25, 45, 70, 88' },
    });
    expect(f2.primaryValue).toBe(100);
  });

  it('calculates MACO dose-based carryover and adjusted swab limit', () => {
    const res = runIndustrialCalculation({
      calculatorId: 'maco-cleaning',
      inputs: {
        minDailyDosePrevMg: 50,
        minBatchSizeNextKg: 100,
        maxDailyDoseNextG: 2,
        safetyFactor: 1000,
        totalSurfaceAreaCm2: 25000,
        swabAreaCm2: 25,
        swabRecoveryPct: 80,
      },
    });
    // MACO = (50 * 100,000,000) / (1000 * 2000) = 2500 mg
    expect(res.primaryValue).toBe(2500);
  });
});

describe('Industrial Pharmacy Hub — Repository, Workflows & Security', () => {
  beforeEach(() => {
    IndustrialPharmacyRepository.resetForTest();
  });

  it('enforces formulation versioning and strict owner isolation', () => {
    const f1 = IndustrialPharmacyRepository.saveFormulation('user_a', {
      title: 'Model IR Tablet',
      dosageForm: 'Tablet',
      route: 'Direct Compression',
      targetBatchSizeUnits: 50000,
      ingredients: [{ id: '1', name: 'API', isApi: true, role: 'API', amountPerUnitMg: 100 }],
    });
    expect(f1.version).toBe(1);

    const f2 = IndustrialPharmacyRepository.saveFormulation('user_a', {
      id: f1.id,
      title: 'Model IR Tablet v2',
      dosageForm: 'Tablet',
      route: 'Direct Compression',
      targetBatchSizeUnits: 50000,
      ingredients: [{ id: '1', name: 'API', isApi: true, role: 'API', amountPerUnitMg: 100 }],
      versionNote: 'Updated title',
    });
    expect(f2.version).toBe(2);
    expect(f2.versionHistory).toHaveLength(2);

    expect(() =>
      IndustrialPharmacyRepository.deleteFormulation('user_b', f1.id)
    ).toThrow(/FORBIDDEN/);
  });

  it('enforces QA 7-status workflow permissions and immutable version snapshots', () => {
    const rec = IndustrialPharmacyRepository.createQARecord('user_a', 'a@rx.edu', {
      recordType: 'Deviation',
      title: 'Test Pressure Drop',
      department: 'Production',
      description: 'Simulated pressure shift',
    });
    expect(rec.status).toBe('Draft');

    const submitted = IndustrialPharmacyRepository.transitionQARecordStatus(rec.id, 'Submitted', {
      uid: 'user_a',
      email: 'a@rx.edu',
      isApprover: false,
    });
    expect(submitted.status).toBe('Submitted');
    expect(submitted.version).toBe(2);

    // Owner without approver permission cannot approve
    expect(() =>
      IndustrialPharmacyRepository.transitionQARecordStatus(rec.id, 'Under review', {
        uid: 'user_a',
        email: 'a@rx.edu',
        isApprover: false,
      })
    ).toThrow(/FORBIDDEN/);

    const reviewing = IndustrialPharmacyRepository.transitionQARecordStatus(rec.id, 'Under review', {
      uid: 'qa_admin',
      email: 'qa@rx.edu',
      isApprover: true,
    });
    const approved = IndustrialPharmacyRepository.transitionQARecordStatus(reviewing.id, 'Approved', {
      uid: 'qa_admin',
      email: 'qa@rx.edu',
      isApprover: true,
    });
    expect(approved.status).toBe('Approved');
    expect(approved.versionHistory).toHaveLength(4);
  });

  it('grades assessments and flags certificates as non-government-recognized', () => {
    const topics = IndustrialPharmacyRepository.getAllTopics(false).slice(0, 4);
    for (const t of topics) {
      IndustrialPharmacyRepository.updateProgress('student_1', { type: 'toggleTopicComplete', itemId: t.id });
    }
    const quizOut = IndustrialPharmacyRepository.updateProgress('student_1', {
      type: 'submitQuiz',
      answers: { 'q-gmp-1': 'Contemporaneous', 'q-osd-1': 'Softened tablets & delayed dissolution' },
    });
    expect(quizOut.attempt?.scorePercent).toBe(100);

    const certOut = IndustrialPharmacyRepository.updateProgress('student_1', {
      type: 'issueCertificate',
      recipientName: 'Test Scholar',
    });
    expect(certOut.certificate?.isGovernmentRecognized).toBe(false);
    expect(certOut.certificate?.disclaimer).toMatch(/NOT a government-recognized/i);
  });

  it('enforces editorial approval permission and writes admin audit logs', () => {
    expect(() =>
      IndustrialPharmacyRepository.upsertAdminTopic(
        { uid: 'editor', email: 'ed@rx.edu', canApprove: false },
        { title: 'Draft Topic', category: 'Fundamentals', editorialStatus: 'Published' }
      )
    ).toThrow(/FORBIDDEN/);

    const published = IndustrialPharmacyRepository.upsertAdminTopic(
      { uid: 'super', email: 'super@rx.edu', canApprove: true },
      { title: 'Approved Topic', category: 'Fundamentals', editorialStatus: 'Published' }
    );
    expect(published.editorialStatus).toBe('Published');
    const overview = IndustrialPharmacyRepository.getAdminOverview();
    expect(overview.auditLogs.length).toBeGreaterThan(0);
  });
});
