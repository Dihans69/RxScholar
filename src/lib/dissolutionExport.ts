import { jsPDF } from 'jspdf';
import * as XLSX from 'xlsx';
import type {
  DissolutionEvaluationRecord,
  DissolutionExperimentRecord,
  DissolutionKineticRecord,
  SimilarityF2Result,
} from '../types/dissolution';
import { formatFixed } from './pharmaCalcEngine';

export function exportDissolutionCsv(exp: DissolutionExperimentRecord): string {
  const header = ['Vessel', 'Time (min)', 'Conc (mg/L)', 'Uncorrected (mg)', 'Withdrawn Prev (mg)', 'Cumulative (mg)', '% Released', 'Protocol', 'Warnings'];
  const rows = exp.calculatedPoints.map((p) => [
    p.vesselNumber,
    p.timeMin,
    p.concentrationMgPerL !== null ? formatFixed(p.concentrationMgPerL, 4) : '',
    p.amountUncorrectedMg !== null ? formatFixed(p.amountUncorrectedMg, 4) : '',
    p.cumulativeWithdrawnMg !== null ? formatFixed(p.cumulativeWithdrawnMg, 4) : '',
    p.cumulativeAmountMg !== null ? formatFixed(p.cumulativeAmountMg, 4) : '',
    p.percentReleased !== null ? formatFixed(p.percentReleased, 3) : '',
    p.protocolApplied,
    `"${p.warnings.join('; ').replace(/"/g, '""')}"`,
  ]);
  return [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
}

export function exportDissolutionXlsxBlob(params: {
  experiment: DissolutionExperimentRecord;
  evaluation?: DissolutionEvaluationRecord | null;
  f2?: SimilarityF2Result | null;
  kinetics?: DissolutionKineticRecord | null;
}): Blob {
  const { experiment: exp } = params;
  const wb = XLSX.utils.book_new();

  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.aoa_to_sheet([
      ['Field', 'Value'],
      ['Code', exp.code],
      ['Experiment Name', exp.experimentName],
      ['Product', exp.productName],
      ['Dosage Form', exp.dosageForm],
      ['Batch Number', exp.batchNumber],
      ['Label Claim (mg)', exp.labelClaimMg],
      ['Apparatus', exp.apparatus.type],
      ['Speed / Flow', `${exp.apparatus.speedOrFlow ?? ''} ${exp.apparatus.speedOrFlowUnit}`],
      ['Temperature (°C)', exp.apparatus.temperatureC ?? ''],
      ['Protocol', exp.samplingProtocol],
      ['Simulation', exp.isSimulation ? 'YES — EDUCATIONAL SIMULATION' : 'No'],
    ]),
    'Experiment_Info'
  );

  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.aoa_to_sheet([
      ['Vessel', 'Time (min)', 'Conc (mg/L)', 'Cumul Withdrawn (mg)', 'Cumulative (mg)', '% Released', 'Warnings'],
      ...exp.calculatedPoints.map((p) => [
        p.vesselNumber,
        p.timeMin,
        p.concentrationMgPerL ?? '',
        p.cumulativeWithdrawnMg ?? '',
        p.cumulativeAmountMg ?? '',
        p.percentReleased ?? '',
        p.warnings.join('; '),
      ]),
    ]),
    'Vessel_Results'
  );

  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.aoa_to_sheet([
      ['Time (min)', 'n', 'Mean %', 'Sample SD', 'Pop SD', 'SE', '%RSD', 'Min %', 'Max %', 'Missing'],
      ...exp.timePointStats.map((s) => [
        s.timeMin,
        s.n,
        s.meanPct ?? '',
        s.sampleSdPct ?? '',
        s.popSdPct ?? '',
        s.sePct ?? '',
        s.rsdPct ?? '',
        s.minPct ?? '',
        s.maxPct ?? '',
        s.missingCount,
      ]),
    ]),
    'Profile_Stats'
  );

  if (params.evaluation) {
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.aoa_to_sheet([
        ['Status', params.evaluation.overallStatus],
        ['Stage', params.evaluation.stageEvaluated],
        ['Mean %', params.evaluation.meanPct ?? ''],
        ['Q Value %', params.evaluation.criterionSnapshot.qValuePercent],
        ['Findings', params.evaluation.findings.join(' | ')],
      ]),
      'Acceptance_Eval'
    );
  }

  if (params.f2) {
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.aoa_to_sheet([
        ['Eligible', params.f2.eligible ? 'YES' : 'NO'],
        ['f2 Value', params.f2.f2Value ?? ''],
        ['Interpretation', params.f2.interpretation],
      ]),
      'Similarity_f2'
    );
  }

  if (params.kinetics) {
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.aoa_to_sheet([
        ['Model', 'Equation', 'Rate Constant', 'R²', 'Exponent n', 'Interpretation'],
        ...params.kinetics.models.map((m) => [
          m.label,
          m.equation,
          m.rateConstant ?? '',
          m.rSquared ?? '',
          m.exponentN ?? '',
          m.interpretation,
        ]),
      ]),
      'Kinetics'
    );
  }

  const out = XLSX.write(wb, { type: 'array', bookType: 'xlsx' });
  return new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}

export function exportDissolutionPdf(params: {
  experiment: DissolutionExperimentRecord;
  evaluation?: DissolutionEvaluationRecord | null;
  f2?: SimilarityF2Result | null;
  kinetics?: DissolutionKineticRecord | null;
  disclaimer: string;
}): jsPDF {
  const { experiment: exp } = params;
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  let y = 40;
  const line = (txt: string, size = 9, bold = false) => {
    if (y > 780) {
      doc.addPage();
      y = 40;
    }
    doc.setFontSize(size);
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.text(txt, 40, y, { maxWidth: 515 });
    y += size + 5;
  };

  line('RxScholar — Dissolution Testing & Drug Release Report', 15, true);
  if (exp.isSimulation) {
    line('EDUCATIONAL SIMULATION — NOT REAL LABORATORY QC DATA', 10, true);
  }
  line(`Code: ${exp.code}  |  Experiment: ${exp.experimentName}  |  Batch: ${exp.batchNumber || '—'}`);
  line(`Product: ${exp.productName} (${exp.dosageForm})  |  Label Claim: ${exp.labelClaimMg} mg`);
  line(`Apparatus: ${exp.apparatus.type}  |  Speed/Flow: ${exp.apparatus.speedOrFlow ?? '—'} ${exp.apparatus.speedOrFlowUnit}  |  Temp: ${exp.apparatus.temperatureC ?? '—'} °C`);
  line(`Sampling Correction Protocol: ${exp.samplingProtocol}`);
  y += 6;

  line('Mean Dissolution Profile Statistics (Sample SD, ddof = 1)', 11, true);
  exp.timePointStats.forEach((s) => {
    line(
      `t=${s.timeMin} min | n=${s.n} | Mean=${s.meanPct !== null ? formatFixed(s.meanPct, 2) : '—'}% | SD=${s.sampleSdPct !== null ? formatFixed(s.sampleSdPct, 2) : '—'} | %RSD=${s.rsdPct !== null ? formatFixed(s.rsdPct, 2) : '—'}%`,
      8
    );
  });

  if (exp.dissolutionEfficiency?.valuePercent !== null && exp.dissolutionEfficiency) {
    y += 4;
    line(
      `Dissolution Efficiency (DE ${exp.dissolutionEfficiency.intervalStartMin}–${exp.dissolutionEfficiency.intervalEndMin} min): ${formatFixed(exp.dissolutionEfficiency.valuePercent!, 2)}%`,
      9,
      true
    );
  }

  if (params.evaluation) {
    y += 8;
    line(`Acceptance Evaluation: ${params.evaluation.overallStatus} (Stage: ${params.evaluation.stageEvaluated}, Q=${params.evaluation.criterionSnapshot.qValuePercent}%)`, 11, true);
    params.evaluation.findings.forEach((f) => line(`• ${f}`, 8));
  }

  if (params.f2) {
    y += 8;
    line(`Similarity Factor (f2): ${params.f2.eligible ? formatFixed(params.f2.f2Value ?? 0, 2) : 'NOT APPROPRIATE'}`, 11, true);
    line(params.f2.interpretation, 8);
  }

  if (params.kinetics) {
    y += 8;
    line('Drug Release Kinetic Analysis', 11, true);
    params.kinetics.models.forEach((m) => {
      line(`${m.label}: ${m.equation}  |  R²=${m.rSquared !== null ? formatFixed(m.rSquared, 4) : '—'}`, 8);
    });
  }

  y += 12;
  line(params.disclaimer, 7.5);
  return doc;
}
