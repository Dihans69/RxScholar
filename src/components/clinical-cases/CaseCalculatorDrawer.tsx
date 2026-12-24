import React, { useMemo, useState } from 'react';
import { Calculator, ChevronDown, ChevronUp } from 'lucide-react';
import {
  calculateCockcroftGault,
  calculateCurb65,
  calculatePediatricAcetaminophen,
} from '../../lib/clinicalCaseScoring';
import type { CaseCalculatorPreset } from '../../types/clinicalCases';

export const CaseCalculatorPanel: React.FC<{ preset: CaseCalculatorPreset }> = ({ preset }) => {
  const [open, setOpen] = useState(true);

  // Cockcroft-Gault state
  const [cgAge, setCgAge] = useState(String(preset.defaults.ageYears ?? 60));
  const [cgWeight, setCgWeight] = useState(String(preset.defaults.weightKg ?? 70));
  const [cgScr, setCgScr] = useState(String(preset.defaults.scrMgDl ?? 1.0));
  const [cgSex, setCgSex] = useState<'Male' | 'Female'>(
    preset.defaults.sex === 'Female' ? 'Female' : 'Male'
  );

  // CURB-65 state
  const [curb, setCurb] = useState({
    confusion: Boolean(preset.defaults.confusion),
    bunOver19: Boolean(preset.defaults.bunOver19),
    rrOverOrEq30: Boolean(preset.defaults.rrOverOrEq30),
    lowBp: Boolean(preset.defaults.lowBp),
    age65Plus: Boolean(preset.defaults.age65Plus),
  });

  // Pediatric APAP state
  const [pedsWt, setPedsWt] = useState(String(preset.defaults.weightKg ?? 14));
  const [pedsDose, setPedsDose] = useState(String(preset.defaults.doseMgPerKg ?? 15));
  const [pedsConc, setPedsConc] = useState(String(preset.defaults.concentrationMgPer5mL ?? 160));

  const cgResult = useMemo(
    () =>
      calculateCockcroftGault({
        ageYears: Number(cgAge),
        weightKg: Number(cgWeight),
        scrMgDl: Number(cgScr),
        sex: cgSex,
      }),
    [cgAge, cgWeight, cgScr, cgSex]
  );

  const curbResult = useMemo(() => calculateCurb65(curb), [curb]);

  const pedsResult = useMemo(
    () =>
      calculatePediatricAcetaminophen({
        weightKg: Number(pedsWt),
        doseMgPerKg: Number(pedsDose),
        concentrationMgPer5mL: Number(pedsConc),
      }),
    [pedsWt, pedsDose, pedsConc]
  );

  return (
    <div className="border-t border-slate-200 dark:border-slate-800 pt-4 mt-4">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center justify-between text-left py-1 text-slate-900 dark:text-slate-100 hover:text-teal-700 dark:hover:text-teal-400 transition-colors"
      >
        <span className="inline-flex items-center gap-2 text-xs font-semibold">
          <Calculator className="w-4 h-4 text-teal-600 dark:text-teal-400" />
          {preset.title}
        </span>
        {open ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
      </button>

      {open && (
        <div className="mt-2.5 space-y-3">
          <p className="text-xs text-slate-500 dark:text-slate-400">{preset.description}</p>

          {preset.type === 'cockcroft-gault' && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <label className="block">
                  <span className="block text-[11px] text-slate-500 mb-1">Age (yrs)</span>
                  <input
                    type="number"
                    value={cgAge}
                    onChange={(e) => setCgAge(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-md"
                  />
                </label>
                <label className="block">
                  <span className="block text-[11px] text-slate-500 mb-1">Weight (kg)</span>
                  <input
                    type="number"
                    step="0.5"
                    value={cgWeight}
                    onChange={(e) => setCgWeight(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-md"
                  />
                </label>
                <label className="block">
                  <span className="block text-[11px] text-slate-500 mb-1">SCr (mg/dL)</span>
                  <input
                    type="number"
                    step="0.05"
                    value={cgScr}
                    onChange={(e) => setCgScr(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-md"
                  />
                </label>
                <label className="block">
                  <span className="block text-[11px] text-slate-500 mb-1">Sex</span>
                  <select
                    value={cgSex}
                    onChange={(e) => setCgSex(e.target.value as 'Male' | 'Female')}
                    className="w-full px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-md"
                  >
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                  </select>
                </label>
              </div>
              <div className="flex flex-wrap items-baseline justify-between gap-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-2.5">
                <div className="font-mono tabular-nums text-lg font-semibold text-teal-700 dark:text-teal-400">
                  {cgResult.crclMlMin} <span className="text-xs font-normal text-slate-500">mL/min</span>
                </div>
                <span className="text-[11px] text-slate-600 dark:text-slate-400">{cgResult.stageNote}</span>
              </div>
            </div>
          )}

          {preset.type === 'curb-65' && (
            <div className="space-y-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs">
                {[
                  { key: 'confusion', label: 'Confusion (new disorientation)' },
                  { key: 'bunOver19', label: 'BUN > 19 mg/dL (Urea > 7 mmol/L)' },
                  { key: 'rrOverOrEq30', label: 'Respiratory rate ≥ 30/min' },
                  { key: 'lowBp', label: 'SBP < 90 or DBP ≤ 60 mmHg' },
                  { key: 'age65Plus', label: 'Age ≥ 65 years' },
                ].map((row) => (
                  <label key={row.key} className="flex items-center gap-2 py-1 cursor-pointer text-slate-700 dark:text-slate-300">
                    <input
                      type="checkbox"
                      checked={curb[row.key as keyof typeof curb]}
                      onChange={(e) =>
                        setCurb((prev) => ({ ...prev, [row.key]: e.target.checked }))
                      }
                      className="accent-teal-600 w-3.5 h-3.5"
                    />
                    <span>{row.label}</span>
                  </label>
                ))}
              </div>
              <div className="flex flex-wrap items-baseline justify-between gap-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-2.5">
                <div className="font-mono tabular-nums text-lg font-semibold text-teal-700 dark:text-teal-400">
                  Score {curbResult.score} / 5
                </div>
                <span className="text-[11px] text-slate-600 dark:text-slate-400">{curbResult.recommendation}</span>
              </div>
            </div>
          )}

          {preset.type === 'pediatric-dose' && (
            <div className="space-y-3">
              <div className="grid grid-cols-3 gap-2.5">
                <label className="block">
                  <span className="block text-[11px] text-slate-500 mb-1">Weight (kg)</span>
                  <input
                    type="number"
                    step="0.5"
                    value={pedsWt}
                    onChange={(e) => setPedsWt(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-md"
                  />
                </label>
                <label className="block">
                  <span className="block text-[11px] text-slate-500 mb-1">Dose (mg/kg)</span>
                  <input
                    type="number"
                    step="0.5"
                    value={pedsDose}
                    onChange={(e) => setPedsDose(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-md"
                  />
                </label>
                <label className="block">
                  <span className="block text-[11px] text-slate-500 mb-1">Strength (mg/5mL)</span>
                  <input
                    type="number"
                    value={pedsConc}
                    onChange={(e) => setPedsConc(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-md"
                  />
                </label>
              </div>
              <div className="flex flex-wrap items-baseline justify-between gap-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-2.5">
                <div className="font-mono tabular-nums text-base font-semibold text-teal-700 dark:text-teal-400">
                  {pedsResult.doseMg} mg · {pedsResult.volumeMl} mL
                </div>
                <span className="text-[11px] text-slate-600 dark:text-slate-400">{pedsResult.safetyNote}</span>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
