import { describe, expect, it } from 'vitest';
import { ResearchDrugLabComputeService } from '../../src/server/researchDrugLabComputeService';
import { ResearchDrugLabRepository } from '../../src/server/researchDrugLabRepository';
import { assertAllowedScientificUrl } from '../../src/server/scientificApisService';

const TEST_USER = `test_rdl_user_${Date.now()}`;
const TEST_ADMIN_UID = `test_rdl_admin_${Date.now()}`;
const TEST_ADMIN_EMAIL = 'admin.rdl@rxscholar.edu';

describe('RxScholar Research Lab & Drug Lab Engine', () => {
  it('generates Box-Behnken & Full Factorial DoE matrices with Planned vs Observed separation', () => {
    const factors = [
      { id: 'f1', name: 'Polymer %', unit: '% w/w', lowLevel: 10, centerLevel: 20, highLevel: 30 },
      { id: 'f2', name: 'Stirring Speed', unit: 'RPM', lowLevel: 400, centerLevel: 700, highLevel: 1000 },
      { id: 'f3', name: 'Temperature', unit: '°C', lowLevel: 25, centerLevel: 35, highLevel: 45 },
    ];
    const responses = [
      { id: 'r1', name: 'Particle Size', unit: 'nm', targetGoal: 'minimize' as const },
      { id: 'r2', name: 'Entrapment Efficiency', unit: '%', targetGoal: 'maximize' as const },
    ];

    const bb = ResearchDrugLabComputeService.generateDoEMatrix({
      userId: TEST_USER,
      title: 'SLN Box-Behnken Study',
      method: 'Box-Behnken',
      factors,
      responses,
    });
    expect(bb.runs.length).toBe(15); // 12 edge pairs + 3 center points
    for (const run of bb.runs) {
      expect(run.runStatus).toBe('planned');
      expect(run.observedResponses.r1).toBeNull();
      expect(run.observedResponses.r2).toBeNull();
    }

    const ff = ResearchDrugLabComputeService.generateDoEMatrix({
      userId: TEST_USER,
      title: 'Tablet Full Factorial',
      method: 'Full Factorial',
      factors: factors.slice(0, 2),
      responses: responses.slice(0, 1),
    });
    expect(ff.runs.length).toBe(7); // 2^2 + 3 center points
    expect(ff.runs.every((r) => r.observedResponses.r1 === null)).toBe(true);
  });

  it('ingests CSV & XLSX round-trips and performs missing-value cleaning', async () => {
    const csvContent = [
      'Batch,Group,DissolutionPct,AssayPct',
      'B1,Test,88.5,99.2',
      'B2,Test,91.0,100.1',
      'B3,Test,,98.7',
      'B4,Ref,75.2,99.0',
      'B5,Ref,76.8,98.5',
      'B6,Ref,74.9,99.4',
    ].join('\n');

    const ingestedCsv = await ResearchDrugLabComputeService.ingestDataset({
      userId: TEST_USER,
      fileName: 'dissolution_batches.csv',
      content: csvContent,
    });
    expect(ingestedCsv.rowCount).toBe(6);
    expect(ingestedCsv.columns.find((c) => c.name === 'DissolutionPct')?.missingCount).toBe(1);

    const dropped = ResearchDrugLabComputeService.cleanDataset(TEST_USER, ingestedCsv.datasetId, 'drop_missing');
    expect(dropped.rowCount).toBe(5);

    const reIngested = await ResearchDrugLabComputeService.ingestDataset({
      userId: TEST_USER,
      fileName: 'dissolution_batches_2.csv',
      content: csvContent,
    });
    const imputed = ResearchDrugLabComputeService.cleanDataset(TEST_USER, reIngested.datasetId, 'impute_median');
    expect(imputed.rowCount).toBe(6);
    expect(imputed.columns.find((c) => c.name === 'DissolutionPct')?.missingCount).toBe(0);

    // XLSX binary round-trip
    const xlsxBuffer = await ResearchDrugLabComputeService.buildXlsxBuffer(
      ['Sample', 'Absorbance', 'Concentration'],
      [
        { Sample: 'S1', Absorbance: 0.21, Concentration: 10 },
        { Sample: 'S2', Absorbance: 0.42, Concentration: 20 },
        { Sample: 'S3', Absorbance: 0.63, Concentration: 30 },
      ]
    );
    const parsedXlsx = await ResearchDrugLabComputeService.ingestDataset({
      userId: TEST_USER,
      fileName: 'calibration.xlsx',
      content: xlsxBuffer.toString('base64'),
      isBase64: true,
    });
    expect(parsedXlsx.fileFormat).toBe('xlsx');
    expect(parsedXlsx.rowCount).toBe(3);
    expect(parsedXlsx.columns.find((c) => c.name === 'Concentration')?.mean).toBe(20);
  });

  it('computes accurate t-test, ANOVA, f1/f2 dissolution similarity, stability t90, and IC50', async () => {
    const statCsv = [
      'TimeMin,Group,StatVal,RefDiss,TestDiss,Months,AssayPct,ConcNm,InhibitionPct',
      '5,Control,21.0,20,21,0,100.0,1,5',
      '15,Control,22.5,48,47,3,98.0,10,22',
      '30,Control,23.2,72,71,6,96.0,100,55',
      '45,Treatment,85.4,85,84,9,94.0,1000,88',
      '60,Treatment,87.1,93,92,12,92.0,10000,96',
      '90,Treatment,88.0,97,96,18,88.0,100000,99',
    ].join('\n');

    const ds = await ResearchDrugLabComputeService.ingestDataset({
      userId: TEST_USER,
      fileName: 'biopharm_stats.csv',
      content: statCsv,
    });

    const ttest = ResearchDrugLabComputeService.runStatisticalAnalysis({
      userId: TEST_USER,
      datasetId: ds.datasetId,
      testType: 't-test',
      columnA: 'StatVal',
      groupColumn: 'Group',
    });
    expect(ttest.pValue).toBeLessThan(0.05);

    const anova = ResearchDrugLabComputeService.runStatisticalAnalysis({
      userId: TEST_USER,
      datasetId: ds.datasetId,
      testType: 'anova',
      columnA: 'StatVal',
      groupColumn: 'Group',
    });
    expect(anova.statisticValue).toBeGreaterThan(5);
    expect(anova.pValue).toBeLessThan(0.05);

    const f1f2 = ResearchDrugLabComputeService.runStatisticalAnalysis({
      userId: TEST_USER,
      datasetId: ds.datasetId,
      testType: 'dissolution-f1-f2',
      columnA: 'RefDiss',
      columnB: 'TestDiss',
    });
    expect(f1f2.statisticValue).toBeGreaterThanOrEqual(50);
    expect(f1f2.secondaryMetrics.status).toBe('Similar');

    const stab = ResearchDrugLabComputeService.runStatisticalAnalysis({
      userId: TEST_USER,
      datasetId: ds.datasetId,
      testType: 'stability-shelf-life',
      columnA: 'Months',
      columnB: 'AssayPct',
    });
    expect(stab.secondaryMetrics.estimatedT90Time).toBeCloseTo(15, 1);

    const ic50 = ResearchDrugLabComputeService.runStatisticalAnalysis({
      userId: TEST_USER,
      datasetId: ds.datasetId,
      testType: 'dose-response-4pl',
      columnA: 'ConcNm',
      columnB: 'InhibitionPct',
    });
    expect(ic50.statisticValue).toBeGreaterThan(10);
    expect(ic50.statisticValue).toBeLessThan(1000);
  });

  it('computes SMILES Tanimoto similarity and deterministic educational PK/PD simulation with disclaimer', () => {
    const aspirin = 'CC(=O)OC1=CC=CC=C1C(=O)O';
    const salicylicAcid = 'OC(=O)C1=CC=CC=C1O';
    const selfSim = ResearchDrugLabComputeService.computeSmilesSimilarity(aspirin, aspirin);
    const analogSim = ResearchDrugLabComputeService.computeSmilesSimilarity(aspirin, salicylicAcid);
    expect(selfSim.tanimotoScore).toBe(1);
    expect(analogSim.tanimotoScore).toBeGreaterThan(0.2);
    expect(analogSim.tanimotoScore).toBeLessThan(1);

    const sim = ResearchDrugLabComputeService.runPkPdSimulation({
      route: 'oral_first_order',
      doseMg: 500,
      bioavailabilityF: 0.85,
      vdL: 35,
      clearanceLPerHr: 4.5,
      kaPerHr: 1.2,
      tauHr: 12,
      dosesCount: 4,
      emaxPct: 90,
      ec50MgPerL: 8,
      hillCoefficient: 1.2,
      durationHr: 48,
    });
    expect(sim.series.length).toBeGreaterThan(20);
    expect(sim.metrics.cmaxMgL).toBeGreaterThan(0);
    expect(sim.metrics.halfLifeHr).toBeGreaterThan(0);
    expect(sim.disclaimer).toMatch(/Educational Mathematical Simulation Only/i);
  });

  it('enforces ELN versioning and Signed & Locked immutability', () => {
    const v1 = ResearchDrugLabRepository.saveNotebookEntry({
      userId: TEST_USER,
      experimentCode: 'ELN-2026-01',
      title: 'Ibuprofen Solid Dispersion',
      status: 'Draft',
      aim: 'Evaluate PVP K30 ratio',
      protocolSteps: ['Weigh API', 'Solvent evaporation'],
      materials: [{ name: 'Ibuprofen USP', lotNumber: 'LOT-88', quantity: '5 g' }],
      observations: 'Clear glassy film obtained.',
      measurements: [{ parameter: 'Yield', value: '91.4', unit: '%' }],
      conclusions: 'Proceed to DSC.',
      tags: ['solid-dispersion'],
      attachments: [],
    });
    expect(v1.versionNumber).toBe(1);
    expect(v1.versions).toHaveLength(1);

    const v2 = ResearchDrugLabRepository.saveNotebookEntry({
      id: v1.id,
      userId: TEST_USER,
      experimentCode: 'ELN-2026-01',
      title: 'Ibuprofen Solid Dispersion',
      status: 'Signed & Locked',
      aim: 'Evaluate PVP K30 ratio',
      protocolSteps: ['Weigh API', 'Solvent evaporation', 'Vac dry'],
      materials: [{ name: 'Ibuprofen USP', lotNumber: 'LOT-88', quantity: '5 g' }],
      observations: 'DSC confirmed amorphous conversion.',
      measurements: [{ parameter: 'Yield', value: '92.0', unit: '%' }],
      conclusions: 'Signed off by PI.',
      tags: ['solid-dispersion'],
      attachments: [],
      changeNote: 'Final PI signature lock',
    });
    expect(v2.versionNumber).toBe(2);
    expect(v2.versions).toHaveLength(2);

    expect(() =>
      ResearchDrugLabRepository.saveNotebookEntry({
        id: v1.id,
        userId: TEST_USER,
        experimentCode: 'ELN-2026-01',
        title: 'Tampered',
        status: 'Draft',
        aim: 'Tamper',
        protocolSteps: [],
        materials: [],
        observations: 'Tamper',
        measurements: [],
        conclusions: '',
        tags: [],
        attachments: [],
      })
    ).toThrow(/Signed & Locked/i);
  });

  it('returns configuration_required for unconfigured docking and ADMET workers without fabricating values', async () => {
    const dockJob = await ResearchDrugLabComputeService.dispatchDockingJob({
      userId: TEST_USER,
      targetPdbId: '6LU7',
      ligandName: 'Nirmatrelvir',
      ligandSmiles: 'CC1(C2C1C(N(C2)C(=O)C(C(C)(C)C)NC(=O)C(F)(F)F)C(=O)NC(CC3CCNC3=O)C#N)C',
    });
    expect(dockJob.status).toBe('configuration_required');
    expect(dockJob.resultPayload).toBeUndefined();
    expect(dockJob.setupInstructions).toMatch(/API & Integrations/i);

    const admetJob = await ResearchDrugLabComputeService.dispatchAdmetJob({
      userId: TEST_USER,
      compoundName: 'Aspirin',
      smiles: 'CC(=O)OC1=CC=CC=C1C(=O)O',
    });
    expect(admetJob.status).toBe('configuration_required');
    expect(admetJob.resultPayload).toBeUndefined();
    expect(admetJob.setupInstructions).toMatch(/admet_engine/i);
  });

  it('blocks SSRF / unallowlisted or non-HTTPS URLs in scientific API guard', () => {
    expect(() => assertAllowedScientificUrl('http://127.0.0.1:8080/internal')).toThrow();
    expect(() => assertAllowedScientificUrl('https://169.254.169.254/latest/meta-data')).toThrow();
    expect(() => assertAllowedScientificUrl('https://evil.example.com/api')).toThrow();
    const ok = assertAllowedScientificUrl('https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/name/aspirin/JSON');
    expect(ok.hostname).toBe('pubchem.ncbi.nlm.nih.gov');
  });

  it('persists admin settings, prompt edits, and records audit logs', () => {
    const updatedSettings = ResearchDrugLabRepository.updateSettings(
      { dailyAiLimitFree: 40 },
      TEST_ADMIN_UID,
      TEST_ADMIN_EMAIL
    );
    expect(updatedSettings.dailyAiLimitFree).toBe(40);
    expect(updatedSettings.updatedBy).toBe(TEST_ADMIN_EMAIL);

    const prompts = ResearchDrugLabRepository.listPrompts();
    expect(prompts.length).toBe(7);
    const updatedPrompt = ResearchDrugLabRepository.updatePrompt(
      prompts[0].id,
      { temperatureNote: 'Verified temperature 0.15' },
      TEST_ADMIN_UID,
      TEST_ADMIN_EMAIL
    );
    expect(updatedPrompt?.temperatureNote).toBe('Verified temperature 0.15');

    const logs = ResearchDrugLabRepository.listAuditLogs();
    expect(logs.some((l) => l.actorUid === TEST_ADMIN_UID && l.action === 'UPDATE_SETTINGS')).toBe(true);
    expect(logs.some((l) => l.actorUid === TEST_ADMIN_UID && l.action === 'UPDATE_PROMPT')).toBe(true);
  });
});
