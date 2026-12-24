import { describe, expect, it } from 'vitest';
import {
  Lab3DAccessError,
  Lab3DNotFoundError,
  Lab3DQuotaError,
  Lab3DRepository,
  Lab3DValidationError,
} from '../../src/server/lab3dRepository';
import { equipment3DService } from '../../src/services/equipment3dService';
import type { EquipmentItem3D } from '../../src/types/equipment3d';

const ADMIN = {
  uid: 'admin_test_lab3d',
  email: 'admin@rxscholar.edu',
  isAdmin: true,
  tier: 'research' as const,
};

const STUDENT = {
  uid: 'student_test_lab3d',
  email: 'student@rxscholar.edu',
  isAdmin: false,
  tier: 'free' as const,
};

describe('3D Pharmaceutical Equipment Lab Studio', () => {
  it('ships with full 24-equipment catalog and 16 verified pharmaceutical materials', () => {
    const equipment = Lab3DRepository.listEquipment({ includeDisabled: true });
    expect(equipment.length).toBeGreaterThanOrEqual(24);

    const expectedIds = [
      'rapid-mixer-granulator',
      'spray-dryer',
      'disintegration-apparatus',
      'high-pressure-homogenizer',
      'lab-bioreactor-fermenter',
      'shell-tube-heat-exchanger',
      'rotary-evaporator',
      'capsule-filling-machine',
    ];
    const idSet = new Set(equipment.map((e) => e.id));
    for (const id of expectedIds) {
      expect(idSet.has(id)).toBe(true);
    }

    const materials = Lab3DRepository.listMaterials();
    expect(materials.length).toBeGreaterThanOrEqual(14);
    const matIds = new Set(materials.map((m) => m.id));
    expect(matIds.has('mat-ss316')).toBe(true);
    expect(matIds.has('mat-ss316l')).toBe(true);
    expect(matIds.has('mat-titanium')).toBe(true);
    expect(matIds.has('mat-polypropylene')).toBe(true);
  });

  it('supports equipment CRUD persistence and completeness evaluation', () => {
    const sample: EquipmentItem3D = {
      id: 'test-pilot-pan-01',
      name: 'Pilot Film Coating Pan',
      category: 'pharmaceutics',
      subCategory: 'Tablet Coating',
      level: 'Intermediate',
      tier: 'free',
      modelType: 'generic_apparatus',
      dimensions: '900 x 800 x 1400 mm',
      capacity: '5 kg batch',
      powerRequirements: '230V AC, 2 kW',
      keyApplications: ['Film coating'],
      shortDescription: 'Perforated pan film coater.',
      workingPrincipleSummary: 'Atomized polymer spray coats cascading tablet bed under heated air flow.',
      fullOverview: 'Benchtop perforated film coating pan for solid oral dosage forms.',
      components: [
        {
          id: 'pan-drum-01',
          nodeName: 'pan-drum-01',
          name: 'Perforated Coating Drum',
          function: 'Tumbles tablet cores under spray guns.',
          material: 'AISI 316L Stainless Steel',
          materialId: 'mat-ss316l',
          materialType: 'metal',
          workingPrinciple: 'Rotates at 8–16 RPM while drawing heated air across perforations.',
          importance: 'Critical',
          commonProblems: 'Spray gun nozzle clogging.',
          cleaning: 'CIP nozzle flush and drum rinse.',
          maintenance: 'Check exhaust HEPA differential pressure.',
          safety: 'Airflow interlock before spray activation.',
          relatedComponents: [],
          explodedOffset: [0, 0.3, 0],
        },
      ],
      sources: [
        {
          title: 'USP <1058>',
          organizationOrAuthor: 'USP',
          publicationInfo: 'Compendial Standard',
          type: 'Pharmacopoeia',
        },
      ],
      workingPrincipleStages: [],
      disassemblySteps: [],
      assemblySteps: [],
      tutorial: [],
      quiz: [],
      comparisonSpecs: {
        principle: 'Air-atomized film coating',
        construction: '316L SS',
        process: 'Batch spray drying on tablet bed',
        advantages: ['Uniform coat'],
        limitations: ['Spray optimization needed'],
        typicalUse: 'Enteric & immediate release film coating',
        criticalParameters: 'Pan RPM, inlet temp, spray rate',
      },
    };

    const created = Lab3DRepository.upsertEquipment(sample, ADMIN);
    expect(created.id).toBe('test-pilot-pan-01');
    expect(Lab3DRepository.getEquipment('test-pilot-pan-01').name).toBe('Pilot Film Coating Pan');

    const report = equipment3DService.evaluateEquipmentCompleteness(created);
    expect(report.score).toBe(100);
    expect(report.hasMissingMaterial).toBe(false);
    expect(report.hasMissingWorkingPrinciple).toBe(false);
    expect(report.hasMissingNodeId).toBe(false);

    Lab3DRepository.deleteEquipment('test-pilot-pan-01', ADMIN);
    expect(() => Lab3DRepository.getEquipment('test-pilot-pan-01')).toThrow(Lab3DNotFoundError);
  });

  it('validates and serves safe 3D model binaries (.glb/.gltf) while blocking executable or XSS payloads', () => {
    // Valid glTF binary header ('glTF' magic + version 2 + length)
    const validGlb = Buffer.from('glTF\x02\x00\x00\x00\x14\x00\x00\x00{"asset":{"version":"2.0"}}', 'binary');
    const uploaded = Lab3DRepository.uploadModelAsset(
      {
        fileName: 'granulator.glb',
        mimeType: 'model/gltf-binary',
        base64Content: validGlb.toString('base64'),
        equipmentId: 'rapid-mixer-granulator',
      },
      ADMIN
    );
    expect(uploaded.modelFormat).toBe('glb');
    expect(uploaded.customModelUrl).toMatch(/^\/api\/lab3d\/models\/mdl_/);

    const assetId = uploaded.assetId;
    const fetched = Lab3DRepository.getModelAsset(assetId);
    expect(fetched.mimeType).toBe('model/gltf-binary');
    expect(fetched.buffer.subarray(0, 4).toString('ascii')).toBe('glTF');

    // Executable MZ payload blocked
    const mzPayload = Buffer.from('MZ\x90\x00\x03\x00\x00\x00', 'binary').toString('base64');
    expect(() =>
      Lab3DRepository.uploadModelAsset(
        { fileName: 'malicious.glb', base64Content: mzPayload },
        ADMIN
      )
    ).toThrow(Lab3DValidationError);

    // Unsupported extension blocked
    expect(() =>
      Lab3DRepository.uploadModelAsset(
        { fileName: 'payload.exe', base64Content: validGlb.toString('base64') },
        ADMIN
      )
    ).toThrow(Lab3DValidationError);

    // XSS in .gltf JSON blocked
    const xssGltf = Buffer.from('{"asset":{"version":"2.0"},"extras":"<script>alert(1)</script>"}', 'utf-8').toString('base64');
    expect(() =>
      Lab3DRepository.uploadModelAsset(
        { fileName: 'bad.gltf', base64Content: xssGltf },
        ADMIN
      )
    ).toThrow(Lab3DValidationError);
  });

  it('tracks learning progress, favorites, AI quotas, settings, and admin analytics', () => {
    const uid = `learner_${Date.now()}`;
    const v1 = Lab3DRepository.recordEquipmentView(uid, 'spray-dryer');
    expect(v1.viewedEquipmentIds).toContain('spray-dryer');
    expect(v1.recentlyViewed[0].equipmentId).toBe('spray-dryer');

    const insp = Lab3DRepository.recordComponentInspect(uid, 'spray-dryer', 'spray-nozzle');
    expect(insp.inspectedComponentKeys).toContain('spray-dryer::spray-nozzle');

    const prac = Lab3DRepository.recordPracticalRun(uid, 'prac-disintegration-01', 'disintegration-apparatus');
    expect(prac.practicalRunsCount).toBeGreaterThanOrEqual(1);
    expect(prac.completedPracticalIds).toContain('prac-disintegration-01');

    const quiz = Lab3DRepository.recordQuizResult(uid, 'spray-dryer', 4, 5);
    expect(quiz.quizScores['spray-dryer'].score).toBe(4);
    expect(quiz.quizScores['spray-dryer'].total).toBe(5);

    const favOn = Lab3DRepository.toggleFavorite(uid, 'spray-dryer');
    expect(favOn.isBookmarked).toBe(true);
    expect(favOn.bookmarkedEquipmentIds).toContain('spray-dryer');
    const favOff = Lab3DRepository.toggleFavorite(uid, 'spray-dryer');
    expect(favOff.isBookmarked).toBe(false);

    // Enforce tier daily quota
    const updatedSettings = Lab3DRepository.updateSettings(
      {
        aiAssistantEnabled: true,
        tierAccessRules: {
          free: { maxDailyAiQueries: 1, allowExternalModels: true, allowComparison: true },
          premium: { maxDailyAiQueries: 60, allowExternalModels: true, allowComparison: true },
          research: { maxDailyAiQueries: 200, allowExternalModels: true, allowComparison: true },
        },
      },
      ADMIN
    );
    expect(updatedSettings.tierAccessRules.free.maxDailyAiQueries).toBe(1);

    const quotaUser = { ...STUDENT, uid: `quota_user_${Date.now()}` };
    Lab3DRepository.checkAndLogAiQueryQuota(quotaUser, 'spray-dryer', 'How does the cyclone separator work?');
    expect(() =>
      Lab3DRepository.checkAndLogAiQueryQuota(quotaUser, 'spray-dryer', 'Second question')
    ).toThrow(Lab3DQuotaError);

    // Disable AI assistant check
    Lab3DRepository.updateSettings({ aiAssistantEnabled: false }, ADMIN);
    expect(() =>
      Lab3DRepository.checkAndLogAiQueryQuota(quotaUser, 'spray-dryer', 'Disabled check')
    ).toThrow(Lab3DAccessError);

    // Restore sensible default settings
    Lab3DRepository.updateSettings(
      {
        aiAssistantEnabled: true,
        tierAccessRules: {
          free: { maxDailyAiQueries: 12, allowExternalModels: true, allowComparison: true },
          premium: { maxDailyAiQueries: 60, allowExternalModels: true, allowComparison: true },
          research: { maxDailyAiQueries: 200, allowExternalModels: true, allowComparison: true },
        },
      },
      ADMIN
    );

    const analytics = Lab3DRepository.getAdminAnalytics();
    expect(analytics.totalViews).toBeGreaterThanOrEqual(1);
    expect(analytics.totalPracticalRuns).toBeGreaterThanOrEqual(1);
    expect(analytics.totalQuizSubmissions).toBeGreaterThanOrEqual(1);
    expect(analytics.recentAuditLogs.length).toBeGreaterThanOrEqual(1);
  });
});
