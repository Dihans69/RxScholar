import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileCheck,
  ShieldCheck,
} from 'lucide-react';
import {
  calculateContentUniformityAv,
  calculateFriabilityPct,
  calculateIchQ2Validation,
  checkOotZScore,
} from '../../../lib/pharmaSuiteCalcPartA';
import { formatFixed } from '../../../lib/pharmaCalcEngine';
import { GMP_REGULATORY_GUIDES } from '../../../data/pharmaSuiteSeedData';
import { PharmaSuiteService, type PharmaSuitePermissions } from '../../../services/pharmaSuiteService';
import type {
  AnalyticalValidationRecord,
  QaRecord,
  QcTestRecord,
} from '../../../types/pharmaSuite';

// ============================================================================
// PHASE 9 — Analytical Method Development & Validation (ICH Q2(R2))
// ============================================================================
export const AnalyticalValidationWorkspace: React.FC<{
  studies: AnalyticalValidationRecord[];
  isAuthenticated: boolean;
  onRefresh: () => Promise<void>;
}> = ({ studies, isAuthenticated, onRefresh }) => {
  const [methodTitle, setMethodTitle] = useState('');
  const [technique, setTechnique] = useState<AnalyticalValidationRecord['technique']>('HPLC');
  const [atp, setAtp] = useState('');
  const [linText, setLinText] = useState('10, 20050\n20, 40120\n30, 59980\n40, 80040\n50, 99910');
  const [accText, setAccText] = useState('99.4, 100.2, 99.8, 100.1, 99.6');
  const [repText, setRepText] = useState('99.8, 100.1, 99.5, 100.2, 99.9, 100.0');
  const [intText, setIntText] = useState('99.2, 100.5, 99.7, 100.3');
  const [msg, setMsg] = useState('');

  const linPoints = useMemo(
    () =>
      linText
        .split('\n')
        .map((l) => l.split(',').map((x) => Number(x.trim())))
        .filter((p) => p.length >= 2 && Number.isFinite(p[0]) && Number.isFinite(p[1]))
        .map(([conc, response]) => ({ conc, response })),
    [linText]
  );
  const parseList = (s: string) => s.split(/[\s,]+/).map(Number).filter((n) => Number.isFinite(n));

  const res = useMemo(
    () =>
      calculateIchQ2Validation({
        linearityPoints: linPoints,
        accuracyRecoveriesPct: parseList(accText),
        repeatabilityValues: parseList(repText),
        intermediateValues: parseList(intText),
      }),
    [linPoints, accText, repText, intText]
  );

  const handleSave = async () => {
    if (!methodTitle.trim()) return setMsg('Enter a method title.');
    try {
      await PharmaSuiteService.create('validationStudies', {
        methodCode: `AMV-${technique}-${Date.now().toString().slice(-3)}`,
        methodTitle: methodTitle.trim(),
        technique,
        version: '1.0',
        atpSummary: atp.trim(),
        columnOrOptics: '',
        mobilePhaseOrConditions: '',
        flowOrWavelength: '',
        specificityNotes: '',
        linearityPoints: linPoints,
        accuracyRecoveriesPct: parseList(accText),
        repeatabilityValues: parseList(repText),
        intermediatePrecisionValues: parseList(intText),
        robustnessNotes: '',
        acceptanceCriteriaRef: 'Method-specific ICH Q2(R2) protocol required',
        provenance: 'lab-entered',
        approvalStatus: 'Draft',
      });
      setMsg('Analytical validation study saved as Draft.');
      await onRefresh();
    } catch (e: any) {
      setMsg(e.message || 'Save failed.');
    }
  };

  return (
    <div className="space-y-4 text-xs">
      <div className="p-3 rounded-lg bg-sky-50 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800 text-sky-900 dark:text-sky-200">
        <strong>ICH Q2(R2) Separation:</strong> System Suitability Testing (SST, Phase 2–4), Analytical Method Validation (AMV), and Method Verification are distinct regulatory concepts. Not every validation characteristic applies identically to every analytical procedure.
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <label className="col-span-2">Method Title *<input value={methodTitle} onChange={(e) => setMethodTitle(e.target.value)} placeholder="Assay Method Validation — API X" className="mt-1 w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-transparent" /></label>
            <label>Technique<select value={technique} onChange={(e) => setTechnique(e.target.value as any)} className="mt-1 w-full px-2 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">{['HPLC','GC','HPTLC','UV-Visible','FTIR','Dissolution','Other'].map((t) => <option key={t} value={t}>{t}</option>)}</select></label>
            <label>ATP Summary<input value={atp} onChange={(e) => setAtp(e.target.value)} placeholder="Target accuracy/precision goal" className="mt-1 w-full px-2 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-transparent" /></label>
          </div>
          <label className="block">Linearity (<span className="font-mono">conc, response</span> per line)<textarea rows={4} value={linText} onChange={(e) => setLinText(e.target.value)} className="mt-1 w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-transparent font-mono" /></label>
          <label className="block">Accuracy Recoveries (%)<input value={accText} onChange={(e) => setAccText(e.target.value)} className="mt-1 w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-transparent font-mono" /></label>
          <div className="grid grid-cols-2 gap-2">
            <label>Repeatability Values<input value={repText} onChange={(e) => setRepText(e.target.value)} className="mt-1 w-full px-2 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-transparent font-mono" /></label>
            <label>Intermediate Precision<input value={intText} onChange={(e) => setIntText(e.target.value)} className="mt-1 w-full px-2 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-transparent font-mono" /></label>
          </div>
          <button type="button" disabled={!isAuthenticated} onClick={handleSave} className="px-4 py-2 rounded-lg bg-teal-600 text-white font-semibold disabled:opacity-50">Save Validation Study</button>
          {msg && <p className="text-emerald-700 dark:text-emerald-400">{msg}</p>}
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3 font-mono">
          <div className="font-sans font-bold text-sm text-slate-900 dark:text-white">Computed ICH Q2(R2) Validation Summary</div>
          <div className="grid grid-cols-2 gap-2 text-[11px]">
            <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"><div className="text-slate-500">Slope (m)</div><div className="text-base font-bold">{res.linearity ? formatFixed(res.linearity.slope, 3) : '—'}</div></div>
            <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"><div className="text-slate-500">Linearity R²</div><div className="text-base font-bold text-teal-700 dark:text-teal-400">{res.linearity?.r2 !== null && res.linearity?.r2 !== undefined ? formatFixed(res.linearity.r2, 5) : '—'}</div></div>
            <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"><div className="text-slate-500">LOD (3.3σ/S)</div><div className="text-base font-bold">{res.lod !== null ? formatFixed(res.lod, 4) : '—'}</div></div>
            <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"><div className="text-slate-500">LOQ (10σ/S)</div><div className="text-base font-bold">{res.loq !== null ? formatFixed(res.loq, 4) : '—'}</div></div>
            <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"><div className="text-slate-500">Mean Recovery</div><div className="text-base font-bold">{res.accuracy ? `${formatFixed(res.accuracy.meanRecoveryPct, 2)}%` : '—'}</div><div className="text-[10px]">RSD: {res.accuracy ? `${formatFixed(res.accuracy.rsdPct, 2)}%` : '—'}</div></div>
            <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"><div className="text-slate-500">Repeatability %RSD</div><div className="text-base font-bold">{res.repeatability ? `${formatFixed(res.repeatability.rsdPct, 2)}%` : '—'}</div><div className="text-[10px]">IP RSD: {res.intermediatePrecision ? `${formatFixed(res.intermediatePrecision.rsdPct, 2)}%` : '—'}</div></div>
          </div>
          {studies.length > 0 && <div className="font-sans text-[11px] text-slate-500 pt-2">Saved Validations: {studies.map((s) => `${s.code} (${s.methodTitle})`).join(' · ')}</div>}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// PHASE 10 — Pharmaceutical Quality Control (QC) Lab + OOS / OOT
// ============================================================================
export const QualityControlLabWorkspace: React.FC<{
  qcTests: QcTestRecord[];
  isAuthenticated: boolean;
  onRefresh: () => Promise<void>;
}> = ({ qcTests, isAuthenticated, onRefresh }) => {
  const [cuText, setCuText] = useState('99.2, 100.1, 98.7, 101.4, 99.8, 100.5, 99.0, 100.2, 99.6, 100.9');
  const [fInit, setFInit] = useState('6.52');
  const [fFinal, setFFinal] = useState('6.48');
  const [ootObs, setOotObs] = useState('94.0');
  const [ootHist, setOotHist] = useState('99.5, 100.1, 99.8, 100.4, 99.2, 100.0');
  const [newTest, setNewTest] = useState({ stage: 'Finished Product' as QcTestRecord['stage'], productName: '', batchNumber: '', testParameter: 'Assay', specMin: '90', specMax: '110', measuredValue: '', unit: '%' });
  const [msg, setMsg] = useState('');

  const nums = (s: string) => s.split(/[\s,]+/).map(Number).filter(Number.isFinite);
  const cu = useMemo(() => { try { return calculateContentUniformityAv(nums(cuText), nums(cuText).length <= 10); } catch { return null; } }, [cuText]);
  const friab = useMemo(() => { try { return calculateFriabilityPct(Number(fInit), Number(fFinal)); } catch { return null; } }, [fInit, fFinal]);
  const oot = useMemo(() => checkOotZScore(Number(ootObs), nums(ootHist)), [ootObs, ootHist]);

  const handleCreateQc = async () => {
    if (!newTest.productName.trim() || !newTest.measuredValue.trim()) return setMsg('Enter product name and measured value.');
    const val = Number(newTest.measuredValue);
    const min = Number(newTest.specMin);
    const max = Number(newTest.specMax);
    const status: QcTestRecord['status'] = val < min || val > max ? 'OOS' : 'CONFORMS';
    try {
      await PharmaSuiteService.create('qcTests', {
        stage: newTest.stage,
        productName: newTest.productName.trim(),
        dosageForm: 'Tablets',
        batchNumber: newTest.batchNumber.trim(),
        testParameter: newTest.testParameter,
        specRef: 'User-entered approved spec reference',
        specMin: min,
        specMax: max,
        unit: newTest.unit,
        measuredValue: val,
        originalMeasuredValue: val,
        status,
        deviationNotes: '',
        oosInvestigation: { phase1Checklist: '', rootCause: '', retestAuthorized: false, retestValues: '', capaRef: '' },
        provenance: 'lab-entered',
      });
      setMsg(`QC test recorded (${status}). Original measured value is locked against overwrite.`);
      await onRefresh();
    } catch (e: any) {
      setMsg(e.message || 'Save failed.');
    }
  };

  return (
    <div className="space-y-4 text-xs">
      <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-rose-900 dark:text-rose-200 flex items-start gap-2">
        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
        <span><strong>OOS Data Integrity Rule:</strong> Original QC values are preserved immutably on the server. Never invalidate or overwrite an initial OOS result without documented assignable laboratory cause and QA authorization.</span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2.5">
          <div className="font-bold text-slate-900 dark:text-white">Content Uniformity (USP &lt;905&gt; AV)</div>
          <textarea rows={2} value={cuText} onChange={(e) => setCuText(e.target.value)} className="w-full px-2 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-transparent font-mono" />
          {cu && <div className="p-2.5 rounded bg-slate-50 dark:bg-slate-950 font-mono"><div>AV = <strong className="text-teal-700 dark:text-teal-400">{formatFixed(cu.acceptanceValue, 2)}</strong> (n={cu.n}, k={cu.kConstant})</div><div>Mean: {formatFixed(cu.meanPct, 2)}% · SD: {formatFixed(cu.sampleSd, 2)}</div></div>}
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2.5">
          <div className="font-bold text-slate-900 dark:text-white">Tablet Friability (%)</div>
          <div className="grid grid-cols-2 gap-2">
            <label>Initial (g)<input type="number" step="0.01" value={fInit} onChange={(e) => setFInit(e.target.value)} className="mt-1 w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-transparent font-mono" /></label>
            <label>Final (g)<input type="number" step="0.01" value={fFinal} onChange={(e) => setFFinal(e.target.value)} className="mt-1 w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-transparent font-mono" /></label>
          </div>
          <div className="p-2.5 rounded bg-slate-50 dark:bg-slate-950 font-mono text-sm font-bold text-teal-700 dark:text-teal-400">{friab !== null ? `${formatFixed(friab, 3)}% loss` : '—'}</div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2.5">
          <div className="font-bold text-slate-900 dark:text-white">OOT Trend Check (Z-Score)</div>
          <div className="grid grid-cols-3 gap-1.5">
            <label className="col-span-1">Obs<input type="number" step="any" value={ootObs} onChange={(e) => setOotObs(e.target.value)} className="mt-1 w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-transparent font-mono" /></label>
            <label className="col-span-2">Historical<input value={ootHist} onChange={(e) => setOotHist(e.target.value)} className="mt-1 w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-transparent font-mono" /></label>
          </div>
          <div className="p-2.5 rounded bg-slate-50 dark:bg-slate-950 font-mono">z = <strong>{oot.zScore !== null ? formatFixed(oot.zScore, 2) : '—'}</strong> · {oot.status}</div>
        </div>
      </div>

      {/* Record QC Test */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
        <div className="font-bold text-slate-900 dark:text-white">Log QC Test Result</div>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 items-end">
          <label>Stage<select value={newTest.stage} onChange={(e) => setNewTest({ ...newTest, stage: e.target.value as any })} className="mt-1 w-full px-2 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"><option>Raw Material</option><option>In-Process QC</option><option>Finished Product</option><option>Packaging Material</option><option>Stability Sample</option></select></label>
          <label>Product<input value={newTest.productName} onChange={(e) => setNewTest({ ...newTest, productName: e.target.value })} className="mt-1 w-full px-2 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-transparent" /></label>
          <label>Batch #<input value={newTest.batchNumber} onChange={(e) => setNewTest({ ...newTest, batchNumber: e.target.value })} className="mt-1 w-full px-2 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-transparent font-mono" /></label>
          <label>Parameter<input value={newTest.testParameter} onChange={(e) => setNewTest({ ...newTest, testParameter: e.target.value })} className="mt-1 w-full px-2 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-transparent" /></label>
          <label>Spec Min–Max<div className="flex gap-1 mt-1"><input value={newTest.specMin} onChange={(e) => setNewTest({ ...newTest, specMin: e.target.value })} className="w-14 px-1.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-transparent font-mono" /><input value={newTest.specMax} onChange={(e) => setNewTest({ ...newTest, specMax: e.target.value })} className="w-14 px-1.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-transparent font-mono" /></div></label>
          <label>Measured<input type="number" step="any" value={newTest.measuredValue} onChange={(e) => setNewTest({ ...newTest, measuredValue: e.target.value })} className="mt-1 w-full px-2 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-transparent font-mono" /></label>
          <button type="button" disabled={!isAuthenticated} onClick={handleCreateQc} className="px-3 py-1.5 rounded-lg bg-teal-600 text-white font-semibold disabled:opacity-50">Record</button>
        </div>
        {msg && <p className="text-emerald-700 dark:text-emerald-400">{msg}</p>}
        {qcTests.length > 0 && (
          <div className="overflow-x-auto pt-2">
            <table className="w-full text-left font-mono text-[11px]">
              <thead className="bg-slate-50 dark:bg-slate-950 text-slate-500"><tr><th className="p-2">Code</th><th className="p-2">Stage</th><th className="p-2">Product / Batch</th><th className="p-2">Test</th><th className="p-2">Original Val</th><th className="p-2">Status</th></tr></thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {qcTests.map((t) => (
                  <tr key={t.id}>
                    <td className="p-2 font-semibold">{t.code}</td>
                    <td className="p-2">{t.stage}</td>
                    <td className="p-2">{t.productName} ({t.batchNumber})</td>
                    <td className="p-2">{t.testParameter}</td>
                    <td className="p-2">{t.originalMeasuredValue} {t.unit}</td>
                    <td className="p-2"><span className={`px-2 py-0.5 rounded font-bold text-[10px] ${t.status === 'OOS' ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300' : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'}`}>{t.status}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

// ============================================================================
// PHASE 11 — Pharmaceutical Quality Assurance (QA) & GMP Center
// ============================================================================
export const QaGmpCenterWorkspace: React.FC<{
  qaRecords: QaRecord[];
  permissions: PharmaSuitePermissions;
  isAuthenticated: boolean;
  onRefresh: () => Promise<void>;
}> = ({ qaRecords, permissions, isAuthenticated, onRefresh }) => {
  const [form, setForm] = useState({ recordType: 'SOP' as QaRecord['recordType'], title: '', jurisdiction: 'WHO GMP' as QaRecord['jurisdiction'], department: 'QA', summary: '' });
  const [msg, setMsg] = useState('');

  const handleCreate = async () => {
    if (!form.title.trim()) return setMsg('Enter a QA/GMP document title.');
    try {
      await PharmaSuiteService.create('qaRecords', {
        ...form,
        version: '1.0',
        actionPlan: '',
        dueDate: '',
        reviewDate: '',
        approvalStatus: 'Pending Review',
      });
      setMsg('QA record submitted for review.');
      await onRefresh();
    } catch (e: any) {
      setMsg(e.message || 'Save failed.');
    }
  };

  const handleApprove = async (id: string) => {
    try {
      await PharmaSuiteService.approve('qaRecords', id, 'Approved');
      await onRefresh();
    } catch (e: any) {
      setMsg(e.message || 'Approval failed.');
    }
  };

  return (
    <div className="space-y-4 text-xs">
      <div className="p-3 rounded-lg bg-indigo-50 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800 text-indigo-900 dark:text-indigo-200 flex items-start gap-2">
        <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
        <span><strong>Regulatory Scope Notice:</strong> Educational guidance only — electronic approval actions here are NOT legally binding 21 CFR Part 11 / EU Annex 11 electronic signatures without formal computerized system validation.</span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
        {GMP_REGULATORY_GUIDES.map((g) => (
          <div key={g.code} className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1">
            <div className="font-mono font-bold text-teal-700 dark:text-teal-400">{g.code}</div>
            <div className="text-[10px] uppercase font-semibold text-slate-500">{g.jurisdiction}</div>
            <p className="text-[11px] text-slate-700 dark:text-slate-300">{g.scope}</p>
            <p className="text-[10px] text-slate-400">{g.versionNote}</p>
          </div>
        ))}
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
        <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5"><FileCheck className="w-4 h-4 text-teal-600" /> Draft SOP / Deviation / CAPA / Change Control</div>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
          <select value={form.recordType} onChange={(e) => setForm({ ...form, recordType: e.target.value as any })} className="px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">{['SOP','Deviation','CAPA','Change Control','Internal Audit','Vendor Qualification','Training','Batch Record Review'].map((r) => <option key={r}>{r}</option>)}</select>
          <select value={form.jurisdiction} onChange={(e) => setForm({ ...form, jurisdiction: e.target.value as any })} className="px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">{GMP_REGULATORY_GUIDES.map((g) => <option key={g.code} value={g.code}>{g.code}</option>)}<option value="Internal SOP">Internal SOP</option></select>
          <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Document / Record Title" className="sm:col-span-2 px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-transparent" />
        </div>
        <textarea rows={2} value={form.summary} onChange={(e) => setForm({ ...form, summary: e.target.value })} placeholder="Summary, scope, ALCOA+ integrity considerations, or corrective action…" className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-transparent" />
        <button type="button" disabled={!isAuthenticated} onClick={handleCreate} className="px-4 py-2 rounded-lg bg-teal-600 text-white font-semibold disabled:opacity-50">Submit QA Record</button>
        {msg && <p className="text-emerald-700 dark:text-emerald-400">{msg}</p>}

        {qaRecords.length > 0 && (
          <div className="divide-y divide-slate-100 dark:divide-slate-800 pt-2">
            {qaRecords.map((r) => (
              <div key={r.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-mono font-bold text-teal-700 dark:text-teal-400 mr-2">{r.code}</span>
                  <strong className="text-slate-900 dark:text-white">{r.title}</strong>
                  <span className="ml-2 text-slate-500">[{r.recordType} · {r.jurisdiction} · {r.approvalStatus}]</span>
                </div>
                {permissions.approvePharmaSuiteRecords && r.approvalStatus !== 'Approved' && (
                  <button type="button" onClick={() => handleApprove(r.id)} className="px-2.5 py-1 rounded bg-emerald-600 text-white font-semibold inline-flex items-center gap-1"><CheckCircle2 className="w-3 h-3" /> Approve</button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
