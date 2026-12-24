import React, { useState } from 'react';
import { BookOpen, CheckCircle2, Plus, ShieldCheck } from 'lucide-react';
import { formatCriterionText } from '../../../lib/hplcSstEngine';
import type {
  SSTAcceptanceCriterion,
  SSTComparisonOperator,
  SSTCriterionSourceType,
  SSTMethodRecord,
  SSTParameterKey,
} from '../../../types/hplcSst';

interface Props {
  methods: SSTMethodRecord[];
  viewMode: 'methods' | 'criteria';
  canApprove: boolean;
  isAuthenticated: boolean;
  onCreateMethod: (payload: Partial<SSTMethodRecord>) => Promise<void>;
  onApproveMethod: (id: string) => Promise<void>;
  onAddCriterion: (
    methodDocId: string,
    c: Omit<SSTAcceptanceCriterion, 'id' | 'methodId' | 'methodVersion' | 'approvalStatus' | 'version' | 'approvedBy' | 'approvedAt'>
  ) => Promise<void>;
  onApproveCriterion: (criterionId: string) => Promise<void>;
}

const PARAM_OPTIONS: Array<{ key: SSTParameterKey; label: string; unit: string; defaultConv: string }> = [
  { key: 'area_rsd', label: 'Peak Area %RSD', unit: '%', defaultConv: 'sample-sd (ddof=1)' },
  { key: 'rt_rsd', label: 'Retention Time %RSD', unit: '%', defaultConv: 'sample-sd (ddof=1)' },
  { key: 'height_rsd', label: 'Peak Height %RSD', unit: '%', defaultConv: 'sample-sd (ddof=1)' },
  { key: 'resolution', label: 'Resolution (Rs)', unit: '', defaultConv: 'baseline (W)' },
  { key: 'plates', label: 'Theoretical Plate Count (N)', unit: 'plates', defaultConv: 'half-height (5.54·(tR/W0.5)²)' },
  { key: 'tailing_factor', label: 'Tailing Factor (T)', unit: '', defaultConv: 'usp-5pct (W0.05 / 2f)' },
  { key: 'retention_factor', label: "Retention Factor (k')", unit: '', defaultConv: 'hold-up time (t0)' },
  { key: 'selectivity', label: 'Selectivity Factor (α)', unit: '', defaultConv: "ordered pair (k'2 / k'1)" },
  { key: 'signal_to_noise', label: 'Signal-to-Noise Ratio (S/N)', unit: '', defaultConv: 'USP <621> (2H / h)' },
];

export const SstMethodCriteriaManager: React.FC<Props> = ({
  methods,
  viewMode,
  canApprove,
  isAuthenticated,
  onCreateMethod,
  onApproveMethod,
  onAddCriterion,
  onApproveCriterion,
}) => {
  const [selectedId, setSelectedId] = useState<string>(methods[0]?.id || '');
  const [showNewMethod, setShowNewMethod] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  // New Method Form
  const [mId, setMId] = useState('');
  const [mTitle, setMTitle] = useState('');
  const [mProduct, setMProduct] = useState('');
  const [mAnalyte, setMAnalyte] = useState('');
  const [mRef, setMRef] = useState('');
  const [mSource, setMSource] = useState<SSTCriterionSourceType>('method-specific');

  // New Criterion Form
  const [pKey, setPKey] = useState<SSTParameterKey>('area_rsd');
  const [op, setOp] = useState<SSTComparisonOperator>('<=');
  const [limitVal, setLimitVal] = useState('');
  const [limitMin, setLimitMin] = useState('');
  const [limitMax, setLimitMax] = useState('');
  const [customDesc, setCustomDesc] = useState('');
  const [cRef, setCRef] = useState('');
  const [cSource, setCSource] = useState<SSTCriterionSourceType>('method-specific');

  const activeMethod = methods.find((m) => m.id === selectedId) || methods[0] || null;

  const inputCls =
    'w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100';

  const handleCreateMethod = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    try {
      await onCreateMethod({
        methodId: mId.trim(),
        title: mTitle.trim(),
        productName: mProduct.trim(),
        analyteName: mAnalyte.trim(),
        sourceReference: mRef.trim(),
        sourceType: mSource,
        isSimulationOnly: mSource === 'educational-example',
        requiredReplicateCount: 6,
        preferredResolutionConvention: 'baseline',
        preferredPlatesConvention: 'half-height',
        instrumentConfig: {
          manufacturer: '',
          model: '',
          instrumentId: '',
          detectorType: 'UV-Vis / PDA',
          columnManufacturer: '',
          columnName: '',
          stationaryPhase: 'C18 (L1)',
          columnLengthMm: 250,
          internalDiameterMm: 4.6,
          particleSizeUm: 5,
          mobilePhase: '',
          flowRateMlMin: 1.0,
          columnTempC: 30,
          detectionWavelengthNm: 254,
          injectionVolumeUl: 20,
          runTimeMin: 10,
          elutionMode: 'isocratic',
          diluent: '',
          holdUpTimeMin: null,
        },
        criteria: [],
      });
      setShowNewMethod(false);
      setMId(''); setMTitle(''); setMProduct(''); setMAnalyte(''); setMRef('');
      setMsg('Draft method created. Add acceptance criteria and request authorized approval.');
    } catch (err: any) {
      setMsg(`Error: ${err?.message}`);
    }
  };

  const handleAddCriterion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeMethod) return;
    setMsg(null);
    const meta = PARAM_OPTIONS.find((p) => p.key === pKey)!;
    try {
      await onAddCriterion(activeMethod.id, {
        parameterKey: pKey,
        parameterName: meta.label,
        operator: op,
        limitValue: op === 'range' || op === 'custom' ? null : Number(limitVal),
        limitMin: op === 'range' ? Number(limitMin) : undefined,
        limitMax: op === 'range' ? Number(limitMax) : undefined,
        customRuleDescription: op === 'custom' ? customDesc : undefined,
        unit: meta.unit,
        convention: meta.defaultConv,
        sourceType: cSource,
        sourceReference: cRef || 'Method SOP',
        effectiveDate: new Date().toISOString().slice(0, 10),
        required: true,
      });
      setLimitVal(''); setLimitMin(''); setLimitMax(''); setCustomDesc(''); setCRef('');
      setMsg('Draft acceptance criterion added. Requires authorized approval for controlled runs.');
    } catch (err: any) {
      setMsg(`Error: ${err?.message}`);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            {viewMode === 'criteria' ? <ShieldCheck className="w-4 h-4 text-teal-600" /> : <BookOpen className="w-4 h-4 text-teal-600" />}
            {viewMode === 'criteria' ? 'Method-Specific Acceptance Criteria Manager' : 'HPLC Method Library'}
          </h3>
          <p className="text-xs text-slate-500">
            Generic pharmacopoeial limits are never applied silently to actual methods. New criteria start as Draft.
          </p>
        </div>
        {isAuthenticated && (
          <button
            type="button"
            onClick={() => setShowNewMethod(!showNewMethod)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-teal-600 text-white hover:bg-teal-700"
          >
            <Plus className="w-3.5 h-3.5" /> New Draft Method
          </button>
        )}
      </div>

      {msg && (
        <div className="p-2.5 rounded-lg bg-teal-50 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800 text-xs text-teal-800 dark:text-teal-200">
          {msg}
        </div>
      )}

      {showNewMethod && (
        <form onSubmit={handleCreateMethod} className="bg-white dark:bg-slate-900 border border-teal-300 dark:border-teal-800 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <input required className={inputCls} placeholder="Method ID (e.g., QC-HPLC-014)" value={mId} onChange={(e) => setMId(e.target.value)} />
          <input required className={inputCls} placeholder="Method Title" value={mTitle} onChange={(e) => setMTitle(e.target.value)} />
          <input className={inputCls} placeholder="Product Name" value={mProduct} onChange={(e) => setMProduct(e.target.value)} />
          <input className={inputCls} placeholder="Analyte Name" value={mAnalyte} onChange={(e) => setMAnalyte(e.target.value)} />
          <select className={inputCls} value={mSource} onChange={(e) => setMSource(e.target.value as SSTCriterionSourceType)}>
            <option value="method-specific">Method-Specific SOP</option>
            <option value="pharmacopoeial">Pharmacopoeial Monograph</option>
            <option value="validated-procedure">Validated Procedure</option>
            <option value="educational-example">Educational Example Only</option>
          </select>
          <input className={inputCls} placeholder="Source Reference (SOP / Monograph)" value={mRef} onChange={(e) => setMRef(e.target.value)} />
          <div className="sm:col-span-2 lg:col-span-3 flex justify-end gap-2">
            <button type="button" onClick={() => setShowNewMethod(false)} className="px-3 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700">Cancel</button>
            <button type="submit" className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-teal-600 text-white">Save Draft Method</button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Method List */}
        <div className="space-y-2">
          {methods.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setSelectedId(m.id)}
              className={`w-full text-left p-3 rounded-xl border transition-colors ${
                activeMethod?.id === m.id
                  ? 'border-teal-600 bg-teal-50/70 dark:bg-teal-950/30'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-400'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-[10px] font-mono">
                <span className="text-teal-700 dark:text-teal-400 font-bold">{m.methodId} v{m.version}</span>
                <span className="text-slate-500">{m.approvalStatus}</span>
              </div>
              <div className="text-xs font-bold text-slate-900 dark:text-white mt-1">{m.title}</div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                {m.sourceType}{m.isSimulationOnly ? ' · Simulation Only' : ''} · {m.criteria.length} criteria
              </div>
            </button>
          ))}
        </div>

        {/* Selected Method Details & Criteria */}
        {activeMethod && (
          <div className="lg:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
              <div>
                <div className="text-[11px] font-mono text-slate-500">{activeMethod.methodId} v{activeMethod.version} · {activeMethod.sourceType}</div>
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">{activeMethod.title}</h4>
                <p className="text-[11px] text-slate-500 mt-0.5">{activeMethod.sourceReference}</p>
              </div>
              {canApprove && activeMethod.approvalStatus !== 'Approved' && (
                <button
                  type="button"
                  onClick={() => onApproveMethod(activeMethod.id)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" /> Approve Method
                </button>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800/70 text-[10px] uppercase text-slate-500">
                  <tr>
                    <th className="p-2">Parameter</th>
                    <th className="p-2">Limit</th>
                    <th className="p-2">Convention</th>
                    <th className="p-2">Source</th>
                    <th className="p-2">Approval</th>
                    {canApprove && <th className="p-2 text-right">Action</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {activeMethod.criteria.map((c) => (
                    <tr key={c.id}>
                      <td className="p-2 font-semibold">{c.parameterName}</td>
                      <td className="p-2 font-mono">{formatCriterionText(c)}</td>
                      <td className="p-2 text-[11px] text-slate-500">{c.convention}</td>
                      <td className="p-2 text-[11px] text-slate-500">{c.sourceType}</td>
                      <td className="p-2 text-[11px] font-medium">{c.approvalStatus} (v{c.version})</td>
                      {canApprove && (
                        <td className="p-2 text-right">
                          {c.approvalStatus !== 'Approved' && (
                            <button
                              type="button"
                              onClick={() => onApproveCriterion(c.id)}
                              className="px-2 py-1 text-[10px] font-semibold rounded bg-emerald-600 text-white hover:bg-emerald-700"
                            >
                              Approve
                            </button>
                          )}
                        </td>
                      )}
                    </tr>
                  ))}
                  {activeMethod.criteria.length === 0 && (
                    <tr><td colSpan={6} className="p-4 text-center text-slate-500">No criteria configured yet.</td></tr>
                  )}
                </tbody>
              </table>
            </div>

            {isAuthenticated && (
              <form onSubmit={handleAddCriterion} className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
                <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">Add Draft Acceptance Criterion</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                  <select className={inputCls} value={pKey} onChange={(e) => setPKey(e.target.value as SSTParameterKey)}>
                    {PARAM_OPTIONS.map((p) => <option key={p.key} value={p.key}>{p.label}</option>)}
                  </select>
                  <select className={inputCls} value={op} onChange={(e) => setOp(e.target.value as SSTComparisonOperator)}>
                    <option value="<">&lt;</option>
                    <option value="<=">&le;</option>
                    <option value=">">&gt;</option>
                    <option value=">=">&ge;</option>
                    <option value="range">Range (min–max)</option>
                    <option value="custom">Custom (Manual Review)</option>
                  </select>
                  {op === 'range' ? (
                    <>
                      <input required type="number" step="any" className={`${inputCls} font-mono`} placeholder="Min" value={limitMin} onChange={(e) => setLimitMin(e.target.value)} />
                      <input required type="number" step="any" className={`${inputCls} font-mono`} placeholder="Max" value={limitMax} onChange={(e) => setLimitMax(e.target.value)} />
                    </>
                  ) : op === 'custom' ? (
                    <input required className={`${inputCls} sm:col-span-2`} placeholder="Describe custom rule…" value={customDesc} onChange={(e) => setCustomDesc(e.target.value)} />
                  ) : (
                    <input required type="number" step="any" className={`${inputCls} font-mono`} placeholder="Limit value" value={limitVal} onChange={(e) => setLimitVal(e.target.value)} />
                  )}
                  <select className={inputCls} value={cSource} onChange={(e) => setCSource(e.target.value as SSTCriterionSourceType)}>
                    <option value="method-specific">Method-Specific</option>
                    <option value="pharmacopoeial">Pharmacopoeial</option>
                    <option value="validated-procedure">Validated Procedure</option>
                    <option value="educational-example">Educational Example</option>
                  </select>
                  <input className={`${inputCls} sm:col-span-2`} placeholder="Source reference (e.g., USP / SOP #)" value={cRef} onChange={(e) => setCRef(e.target.value)} />
                  <button type="submit" className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-teal-600 text-white hover:bg-teal-700">
                    Add Criterion
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
