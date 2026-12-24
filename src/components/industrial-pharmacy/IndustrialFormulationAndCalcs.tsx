import React, { useEffect, useMemo, useState } from 'react';
import {
  Calculator,
  Download,
  FlaskConical,
  Plus,
  Save,
  Sparkles,
  Trash2,
  Wrench,
} from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { IndustrialPharmacyService } from '../../services/industrialPharmacyService';
import type { CalculatorDefinitionMeta } from '../../server/industrialPharmacyCalcEngine';
import type {
  ExcipientRoleEntry,
  FormulationIngredient,
  FormulationRecord,
  FormulationTroubleshootingEntry,
  IndustrialCalcHistoryRecord,
  IndustrialCalcResult,
} from '../../types/industrialPharmacyHub';

interface FormulationSectionProps {
  excipients: ExcipientRoleEntry[];
  troubleshooting: FormulationTroubleshootingEntry[];
  isAuthenticated: boolean;
  onAskAI: (prompt: string, taskType: 'formulation_critique' | 'troubleshooting') => void;
}

export const IndustrialFormulationSection: React.FC<FormulationSectionProps> = ({
  excipients,
  troubleshooting,
  isAuthenticated,
  onAskAI,
}) => {
  const [subTab, setSubTab] = useState<'designer' | 'excipients' | 'troubleshooting'>('designer');
  const [savedFormulations, setSavedFormulations] = useState<FormulationRecord[]>([]);
  const [activeId, setActiveId] = useState<string | undefined>();
  const [title, setTitle] = useState('Paracetamol 500 mg IR Tablet (Draft)');
  const [dosageForm, setDosageForm] = useState<FormulationRecord['dosageForm']>('Tablet');
  const [route, setRoute] = useState('Wet Granulation');
  const [batchUnits, setBatchUnits] = useState(100000);
  const [versionNote, setVersionNote] = useState('');
  const [ingredients, setIngredients] = useState<FormulationIngredient[]>([
    { id: 'i1', name: 'API (Model)', isApi: true, role: 'Active Pharmaceutical Ingredient', amountPerUnitMg: 500, overagePercent: 0 },
    { id: 'i2', name: 'Microcrystalline Cellulose (PH-102)', isApi: false, role: 'Diluent / Filler', amountPerUnitMg: 90, overagePercent: 0 },
    { id: 'i3', name: 'Povidone (PVP K-30)', isApi: false, role: 'Binder', amountPerUnitMg: 18, overagePercent: 0 },
    { id: 'i4', name: 'Croscarmellose Sodium', isApi: false, role: 'Disintegrant', amountPerUnitMg: 24, overagePercent: 0 },
    { id: 'i5', name: 'Magnesium Stearate', isApi: false, role: 'Lubricant', amountPerUnitMg: 6, overagePercent: 0 },
  ]);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [saving, setSaving] = useState(false);

  const loadFormulations = async () => {
    if (!isAuthenticated) return;
    try {
      const res = await IndustrialPharmacyService.listFormulations();
      setSavedFormulations(res.items);
    } catch {
      // ignore initial auth race
    }
  };

  useEffect(() => {
    void loadFormulations();
  }, [isAuthenticated]);

  const totalUnitMg = useMemo(
    () => ingredients.reduce((acc, i) => acc + Math.max(0, Number(i.amountPerUnitMg || 0)), 0),
    [ingredients]
  );

  const addRow = () => {
    setIngredients((prev) => [
      ...prev,
      { id: `row-${Date.now()}`, name: '', isApi: false, role: 'Excipient', amountPerUnitMg: 10, overagePercent: 0 },
    ]);
  };

  const handleSave = async () => {
    if (!isAuthenticated) {
      setFeedback({ type: 'err', text: 'Sign in to save versioned formulations to your workspace.' });
      return;
    }
    setSaving(true);
    setFeedback(null);
    try {
      const res = await IndustrialPharmacyService.saveFormulation({
        id: activeId,
        title,
        dosageForm,
        route,
        targetBatchSizeUnits: batchUnits,
        ingredients,
        versionNote: versionNote || undefined,
      });
      setActiveId(res.item.id);
      setVersionNote('');
      setFeedback({ type: 'ok', text: `Saved "${res.item.title}" (v${res.item.version}).` });
      await loadFormulations();
    } catch (err: any) {
      setFeedback({ type: 'err', text: err?.message || 'Failed to save formulation.' });
    } finally {
      setSaving(false);
    }
  };

  const loadRecord = (rec: FormulationRecord) => {
    setActiveId(rec.id);
    setTitle(rec.title);
    setDosageForm(rec.dosageForm);
    setRoute(rec.route);
    setBatchUnits(rec.targetBatchSizeUnits);
    setIngredients(rec.ingredients);
    setFeedback(null);
  };

  const handleDelete = async (id: string) => {
    try {
      await IndustrialPharmacyService.deleteFormulation(id);
      if (activeId === id) setActiveId(undefined);
      await loadFormulations();
    } catch (err: any) {
      setFeedback({ type: 'err', text: err?.message || 'Delete failed.' });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-3">
        <div>
          <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100">Formulation Development & Scale-Up Lab</h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
            Educational formulation designer with batch scaling, versioning, excipient roles, and defect troubleshooting.
          </p>
        </div>
        <div className="flex items-center gap-4 text-xs font-medium">
          {[
            { id: 'designer', label: 'Formulation Designer', icon: FlaskConical },
            { id: 'excipients', label: 'Excipient Roles', icon: Save },
            { id: 'troubleshooting', label: 'Defect Troubleshooting', icon: Wrench },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id as any)}
              className={`inline-flex items-center gap-1.5 pb-1 border-b-2 whitespace-nowrap shrink-0 transition-colors ${
                subTab === t.id
                  ? 'border-teal-600 text-teal-700 dark:text-teal-400'
                  : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <t.icon className="w-3.5 h-3.5" />
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {subTab === 'designer' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-5">
            {feedback && (
              <div
                className={`text-xs px-3 py-2 rounded-md border ${
                  feedback.type === 'ok'
                    ? 'bg-teal-50 dark:bg-teal-950/30 border-teal-300 dark:border-teal-800 text-teal-800 dark:text-teal-300'
                    : 'bg-rose-50 dark:bg-rose-950/30 border-rose-300 dark:border-rose-800 text-rose-800 dark:text-rose-300'
                }`}
              >
                {feedback.text}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="md:col-span-2">
                <label className="text-xs font-medium text-slate-500 dark:text-slate-400 block mb-1">Formulation Title</label>
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full px-3 py-1.5 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-slate-500 dark:text-slate-400 block mb-1">Dosage Form</label>
                <select
                  value={dosageForm}
                  onChange={(e) => setDosageForm(e.target.value as any)}
                  className="w-full px-2.5 py-1.5 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                >
                  {['Tablet', 'Capsule', 'Oral Liquid', 'Semisolid', 'Sterile Vial'].map((df) => (
                    <option key={df} value={df}>{df}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-medium text-slate-500 dark:text-slate-400 block mb-1">Target Batch (units)</label>
                <input
                  type="number"
                  min={1}
                  value={batchUnits}
                  onChange={(e) => setBatchUnits(Math.max(1, Number(e.target.value)))}
                  className="w-full px-3 py-1.5 text-sm font-mono tabular-nums rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>

            <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-md">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-50 dark:bg-slate-950 text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="py-2 px-3 font-medium">Ingredient</th>
                    <th className="py-2 px-3 font-medium">Role</th>
                    <th className="py-2 px-3 font-medium text-right">mg / Unit</th>
                    <th className="py-2 px-3 font-medium text-right">% w/w</th>
                    <th className="py-2 px-3 font-medium text-right">Overage %</th>
                    <th className="py-2 px-3 font-medium text-right">Batch (kg)</th>
                    <th className="py-2 px-2"></th>
                  </tr>
                </thead>
                <tbody>
                  {ingredients.map((row, idx) => {
                    const mg = Math.max(0, Number(row.amountPerUnitMg || 0));
                    const ov = Math.max(0, Number(row.overagePercent || 0));
                    const pct = totalUnitMg > 0 ? (mg / totalUnitMg) * 100 : 0;
                    const batchKg = ((mg * (1 + ov / 100)) * batchUnits) / 1_000_000;
                    return (
                      <tr key={row.id} className="border-b border-slate-100 dark:border-slate-800/70">
                        <td className="py-1.5 px-2">
                          <input
                            value={row.name}
                            onChange={(e) => {
                              const next = [...ingredients];
                              next[idx] = { ...row, name: e.target.value };
                              setIngredients(next);
                            }}
                            placeholder="Ingredient name"
                            className="w-full min-w-[160px] px-2 py-1 rounded border border-transparent hover:border-slate-300 dark:hover:border-slate-700 bg-transparent text-slate-900 dark:text-slate-100"
                          />
                        </td>
                        <td className="py-1.5 px-2">
                          <input
                            value={row.role}
                            onChange={(e) => {
                              const next = [...ingredients];
                              next[idx] = { ...row, role: e.target.value };
                              setIngredients(next);
                            }}
                            className="w-full min-w-[120px] px-2 py-1 rounded border border-transparent hover:border-slate-300 dark:hover:border-slate-700 bg-transparent text-slate-600 dark:text-slate-300"
                          />
                        </td>
                        <td className="py-1.5 px-2 text-right">
                          <input
                            type="number"
                            min={0}
                            step="any"
                            value={row.amountPerUnitMg}
                            onChange={(e) => {
                              const next = [...ingredients];
                              next[idx] = { ...row, amountPerUnitMg: Number(e.target.value) };
                              setIngredients(next);
                            }}
                            className="w-20 text-right px-2 py-1 font-mono tabular-nums rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                          />
                        </td>
                        <td className="py-1.5 px-3 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">
                          {pct.toFixed(2)}%
                        </td>
                        <td className="py-1.5 px-2 text-right">
                          <input
                            type="number"
                            min={0}
                            step="any"
                            value={row.overagePercent ?? 0}
                            onChange={(e) => {
                              const next = [...ingredients];
                              next[idx] = { ...row, overagePercent: Number(e.target.value) };
                              setIngredients(next);
                            }}
                            className="w-16 text-right px-2 py-1 font-mono tabular-nums rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                          />
                        </td>
                        <td className="py-1.5 px-3 text-right font-mono tabular-nums font-medium text-teal-700 dark:text-teal-400">
                          {batchKg.toFixed(4)}
                        </td>
                        <td className="py-1.5 px-2 text-right">
                          <button
                            type="button"
                            onClick={() => setIngredients(ingredients.filter((_, i) => i !== idx))}
                            className="p-1 text-slate-400 hover:text-rose-600"
                            aria-label="Remove row"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot className="bg-slate-50 dark:bg-slate-950 border-t border-slate-200 dark:border-slate-800 font-mono tabular-nums">
                  <tr>
                    <td colSpan={2} className="py-2 px-3 font-semibold text-slate-700 dark:text-slate-300 font-sans">
                      Total Formula ({route})
                    </td>
                    <td className="py-2 px-3 text-right font-semibold text-slate-900 dark:text-slate-100">{totalUnitMg.toFixed(2)} mg</td>
                    <td className="py-2 px-3 text-right font-semibold text-slate-900 dark:text-slate-100">100.00%</td>
                    <td colSpan={3} className="py-2 px-3 text-right font-semibold text-teal-700 dark:text-teal-400">
                      {((totalUnitMg * batchUnits) / 1_000_000).toFixed(3)} kg base
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={addRow}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Ingredient
                </button>
                <input
                  value={versionNote}
                  onChange={(e) => setVersionNote(e.target.value)}
                  placeholder="Optional version note (e.g., Adjusted binder)"
                  className="px-2.5 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 w-56"
                />
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    onAskAI(
                      `Critique this educational ${dosageForm} formulation (${route}): ${ingredients
                        .map((i) => `${i.name} (${i.role}: ${i.amountPerUnitMg} mg/unit)`)
                        .join('; ')}. Highlight compatibility watchouts and scale-up questions.`,
                      'formulation_critique'
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-teal-600/50 text-teal-700 dark:text-teal-400 hover:bg-teal-50 dark:hover:bg-teal-950/30 whitespace-nowrap shrink-0"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  AI Critique
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleSave}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-md bg-teal-700 text-white hover:bg-teal-800 disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  <Save className="w-3.5 h-3.5" />
                  {saving ? 'Saving...' : activeId ? 'Save New Version' : 'Save Draft'}
                </button>
              </div>
            </div>
          </div>

          <div className="lg:col-span-4 space-y-4">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Saved Versions</h3>
                {activeId && (
                  <button
                    type="button"
                    onClick={() => {
                      setActiveId(undefined);
                      setTitle('New Formulation Draft');
                    }}
                    className="text-xs text-teal-700 dark:text-teal-400 hover:underline"
                  >
                    + New
                  </button>
                )}
              </div>
              {!isAuthenticated ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">Sign in to save, version, and compare formulations across sessions.</p>
              ) : savedFormulations.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">No saved formulations yet.</p>
              ) : (
                <div className="space-y-2 max-h-96 overflow-y-auto">
                  {savedFormulations.map((rec) => (
                    <div
                      key={rec.id}
                      className={`p-3 rounded-md border text-xs ${
                        activeId === rec.id
                          ? 'border-teal-500 bg-teal-50/50 dark:bg-teal-950/20'
                          : 'border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <button type="button" onClick={() => loadRecord(rec)} className="text-left font-medium text-slate-900 dark:text-slate-100 hover:text-teal-700">
                          {rec.title}
                        </button>
                        <button type="button" onClick={() => handleDelete(rec.id)} className="text-slate-400 hover:text-rose-600">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="text-slate-500 dark:text-slate-400 mt-1 font-mono tabular-nums">
                        v{rec.version} · {rec.dosageForm} · {rec.targetBatchSizeUnits.toLocaleString()} units
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className="bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-lg p-4 text-xs text-slate-600 dark:text-slate-400 space-y-1.5">
              <div className="font-semibold text-slate-800 dark:text-slate-200">QbD & Scale-Up Guardrail</div>
              <p>Excipient compatibility and overages must always be confirmed experimentally under ICH Q8(R2) stress/stability studies. Do not add overages arbitrarily.</p>
            </div>
          </div>
        </div>
      )}

      {subTab === 'excipients' && (
        <div className="overflow-x-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
              <tr>
                <th className="py-2.5 px-3 font-medium">Excipient</th>
                <th className="py-2.5 px-3 font-medium">Functional Role</th>
                <th className="py-2.5 px-3 font-medium">Dosage Forms</th>
                <th className="py-2.5 px-3 font-medium">Compatibility Watchouts</th>
                <th className="py-2.5 px-3 font-medium">Processing Notes</th>
              </tr>
            </thead>
            <tbody>
              {excipients.map((exc) => (
                <tr key={exc.id} className="border-b border-slate-100 dark:border-slate-800/70 align-top">
                  <td className="py-3 px-3 font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">{exc.name}</td>
                  <td className="py-3 px-3 text-teal-700 dark:text-teal-400">{exc.category}</td>
                  <td className="py-3 px-3 text-slate-600 dark:text-slate-300">{exc.dosageForms.join(', ')}</td>
                  <td className="py-3 px-3 text-slate-600 dark:text-slate-300 max-w-xs">{exc.compatibilityNotes}</td>
                  <td className="py-3 px-3 text-slate-600 dark:text-slate-300 max-w-xs">{exc.processingWatchouts}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {subTab === 'troubleshooting' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {troubleshooting.map((tr) => (
            <div key={tr.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-xs font-medium text-teal-700 dark:text-teal-400">{tr.dosageForm}</div>
                  <h4 className="text-base font-semibold text-slate-900 dark:text-slate-100 mt-0.5">{tr.defect}</h4>
                </div>
                <button
                  type="button"
                  onClick={() => onAskAI(`Build a 5-Why troubleshooting plan for "${tr.defect}" in ${tr.dosageForm}.`, 'troubleshooting')}
                  className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline whitespace-nowrap shrink-0"
                >
                  AI Root Cause
                </button>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400">{tr.visualSign}</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-2 border-t border-slate-100 dark:border-slate-800">
                <div>
                  <div className="font-semibold text-slate-800 dark:text-slate-200 mb-1">Probable Causes</div>
                  <ul className="space-y-1 text-slate-600 dark:text-slate-300">
                    {tr.probableCauses.map((c, i) => <li key={i}>• {c}</li>)}
                  </ul>
                </div>
                <div>
                  <div className="font-semibold text-slate-800 dark:text-slate-200 mb-1">Corrective Actions</div>
                  <ul className="space-y-1 text-slate-600 dark:text-slate-300">
                    {tr.correctiveActions.map((c, i) => <li key={i}>→ {c}</li>)}
                  </ul>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

interface CalculatorsProps {
  calculators: CalculatorDefinitionMeta[];
  initialCalcId?: string;
  isAuthenticated: boolean;
}

export const IndustrialCalculatorsSection: React.FC<CalculatorsProps> = ({
  calculators,
  initialCalcId,
  isAuthenticated,
}) => {
  const [selectedCalcId, setSelectedCalcId] = useState<string>(initialCalcId || calculators[0]?.id || 'batch-scaling');
  const [formValues, setFormValues] = useState<Record<string, any>>({});
  const [result, setResult] = useState<IndustrialCalcResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const [history, setHistory] = useState<IndustrialCalcHistoryRecord[]>([]);
  const [catFilter, setCatFilter] = useState<string>('All');

  const activeCalc = calculators.find((c) => c.id === selectedCalcId) || calculators[0];

  useEffect(() => {
    if (initialCalcId) setSelectedCalcId(initialCalcId);
  }, [initialCalcId]);

  useEffect(() => {
    if (!activeCalc) return;
    const defaults: Record<string, any> = {};
    for (const f of activeCalc.fields) defaults[f.key] = f.defaultValue;
    setFormValues(defaults);
    setResult(null);
    setError(null);
  }, [selectedCalcId]);

  const loadHistory = async () => {
    if (!isAuthenticated) return;
    try {
      const res = await IndustrialPharmacyService.getCalcHistory();
      setHistory(res.items);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    void loadHistory();
  }, [isAuthenticated]);

  const runCalc = async (saveToHistory = false) => {
    if (!activeCalc) return;
    setRunning(true);
    setError(null);
    try {
      const res = await IndustrialPharmacyService.calculate(activeCalc.id, formValues, saveToHistory, activeCalc.title);
      setResult(res.result);
      if (saveToHistory && isAuthenticated) await loadHistory();
    } catch (err: any) {
      setError(err?.message || 'Calculation failed.');
    } finally {
      setRunning(false);
    }
  };

  const categories = ['All', ...Array.from(new Set(calculators.map((c) => c.category)))];
  const visibleCalcs = catFilter === 'All' ? calculators : calculators.filter((c) => c.category === catFilter);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100">Industrial & QC Calculations Toolbox</h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Deterministic, server-verified formulas with unit checks, step-by-step substitution, and assumption warnings.
          </p>
        </div>
        {history.length > 0 && (
          <button
            type="button"
            onClick={() => IndustrialPharmacyService.exportCalcHistoryCsv(history)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            Export History CSV
          </button>
        )}
      </div>

      <div className="flex items-center gap-4 overflow-x-auto pb-1 border-b border-slate-200 dark:border-slate-800 text-xs">
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCatFilter(cat)}
            className={`pb-2 border-b-2 whitespace-nowrap shrink-0 font-medium ${
              catFilter === cat
                ? 'border-teal-600 text-teal-700 dark:text-teal-400'
                : 'border-transparent text-slate-500 dark:text-slate-400'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 space-y-2 max-h-[640px] overflow-y-auto pr-1">
          {visibleCalcs.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setSelectedCalcId(c.id)}
              className={`w-full text-left p-3.5 rounded-lg border transition-colors ${
                selectedCalcId === c.id
                  ? 'bg-teal-50/70 dark:bg-teal-950/30 border-teal-500/60'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
              }`}
            >
              <div className="text-sm font-medium text-slate-900 dark:text-slate-100">{c.title}</div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{c.category}</div>
            </button>
          ))}
        </div>

        {activeCalc && (
          <div className="lg:col-span-8 space-y-5">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-6 space-y-5">
              <div>
                <div className="text-xs font-medium text-teal-700 dark:text-teal-400">{activeCalc.category}</div>
                <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mt-0.5">{activeCalc.title}</h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">{activeCalc.shortDesc}</p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {activeCalc.fields.map((f) => (
                  <div key={f.key} className={f.type === 'text' ? 'sm:col-span-2' : ''}>
                    <label className="text-xs font-medium text-slate-600 dark:text-slate-300 block mb-1">
                      {f.label} {f.unit && <span className="text-slate-400 font-normal">({f.unit})</span>}
                    </label>
                    {f.type === 'select' ? (
                      <select
                        value={formValues[f.key] ?? f.defaultValue}
                        onChange={(e) => setFormValues({ ...formValues, [f.key]: e.target.value })}
                        className="w-full px-3 py-2 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                      >
                        {f.options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                      </select>
                    ) : (
                      <input
                        type={f.type === 'number' ? 'number' : 'text'}
                        step="any"
                        value={formValues[f.key] ?? ''}
                        onChange={(e) => setFormValues({ ...formValues, [f.key]: f.type === 'number' ? e.target.value : e.target.value })}
                        className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                      />
                    )}
                  </div>
                ))}
              </div>

              {error && (
                <div className="text-xs px-3 py-2 rounded-md border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300">
                  {error}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={running}
                  onClick={() => void runCalc(false)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-md bg-teal-700 text-white hover:bg-teal-800 disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  <Calculator className="w-3.5 h-3.5" />
                  {running ? 'Calculating...' : 'Calculate'}
                </button>
                {isAuthenticated && (
                  <button
                    type="button"
                    disabled={running}
                    onClick={() => void runCalc(true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap shrink-0"
                  >
                    <Save className="w-3.5 h-3.5" />
                    Calculate & Save
                  </button>
                )}
              </div>
            </div>

            {result && (
              <div className="bg-white dark:bg-slate-900 border border-teal-500/50 rounded-lg p-6 space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
                  <div>
                    <div className="text-xs font-medium text-slate-500 dark:text-slate-400">{result.primaryLabel}</div>
                    <div className="text-3xl font-semibold font-mono tabular-nums text-teal-700 dark:text-teal-400 mt-1">
                      {result.primaryValue} <span className="text-lg font-normal text-slate-500">{result.primaryUnit}</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => IndustrialPharmacyService.exportCalcResultPdf(result)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Export PDF Report
                  </button>
                </div>

                {result.secondaryMetrics.length > 0 && (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                    {result.secondaryMetrics.map((m, i) => (
                      <div key={i} className="p-3 rounded-md bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                        <div className="text-xs text-slate-500 dark:text-slate-400">{m.label}</div>
                        <div className="text-sm font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                          {m.value}{m.unit ? ` ${m.unit}` : ''}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {result.chartData && result.chartData.length > 0 && (
                  <div className="h-56 w-full pt-2">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={result.chartData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.25} />
                        <XAxis dataKey={Object.keys(result.chartData[0])[0]} tick={{ fontSize: 11 }} />
                        <YAxis tick={{ fontSize: 11 }} />
                        <Tooltip />
                        {Object.keys(result.chartData[0]).slice(1).map((k, idx) => (
                          <Line
                            key={k}
                            type="monotone"
                            dataKey={k}
                            stroke={idx === 0 ? '#0f766e' : '#0284c7'}
                            strokeWidth={2}
                            dot={{ r: 3 }}
                          />
                        ))}
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                )}

                <div className="space-y-2 border-t border-slate-100 dark:border-slate-800 pt-4">
                  <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">Step-by-Step Math</div>
                  {result.steps.map((s, i) => (
                    <div key={i} className="p-3 rounded-md bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs space-y-1">
                      <div className="font-medium text-slate-800 dark:text-slate-200">{s.label}</div>
                      <div className="font-mono text-slate-600 dark:text-slate-400">{s.formula}</div>
                      <div className="font-mono tabular-nums text-teal-700 dark:text-teal-400">
                        {s.substitution} → <strong>{s.result}</strong>
                      </div>
                    </div>
                  ))}
                </div>

                {(result.warnings.length > 0 || result.assumptions.length > 0) && (
                  <div className="text-xs space-y-1.5 border-t border-slate-100 dark:border-slate-800 pt-3">
                    {result.warnings.map((w, i) => (
                      <div key={`w-${i}`} className="text-amber-700 dark:text-amber-400">! {w}</div>
                    ))}
                    {result.assumptions.map((a, i) => (
                      <div key={`a-${i}`} className="text-slate-500 dark:text-slate-400">Assumption: {a}</div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
