import React, { useState } from 'react';
import {
  AlertTriangle,
  Box,
  CheckCircle2,
  FlaskConical,
  Layers,
  Plus,
  ShieldAlert,
  Wrench,
} from 'lucide-react';
import { USP_APPARATUS_LIBRARY, type ApparatusLibraryItem } from '../../../data/dissolutionSeedData';
import type {
  DissolutionMethodRecord,
  DosageFormType,
  SamplingProtocolType,
  USPApparatusId,
} from '../../../types/dissolution';
import { DissolutionService, type DissolutionPermissions } from '../../../services/dissolutionService';

const DOSAGE_FORMS: DosageFormType[] = [
  'Immediate-release tablets',
  'Immediate-release capsules',
  'Extended-release tablets',
  'Delayed-release tablets',
  'Enteric-coated tablets',
  'Modified-release capsules',
  'Orally disintegrating tablets',
  'Suspensions',
  'Other',
];

const PROTOCOLS: Array<{ value: SamplingProtocolType; label: string }> = [
  { value: 'constant-volume-full-replacement', label: 'Constant volume (full replacement)' },
  { value: 'partial-replacement', label: 'Partial replacement (mass balance)' },
  { value: 'no-replacement', label: 'No replacement (shrinking volume)' },
  { value: 'variable-volume-general', label: 'Variable volume (general mass balance)' },
];

/** Clean technical SVG schematics for USP Apparatus 1–7 */
const ApparatusSchematic: React.FC<{ id: USPApparatusId }> = ({ id }) => {
  const stroke = 'currentColor';
  return (
    <svg
      viewBox="0 0 260 220"
      className="w-full max-w-[260px] h-[200px] mx-auto text-slate-700 dark:text-slate-200"
      role="img"
      aria-label={`Schematic diagram of ${id}`}
    >
      {/* Vessel outline common to 1, 2, 5, 6 */}
      {(id === 'USP-1' || id === 'USP-2' || id === 'USP-5' || id === 'USP-6') && (
        <>
          <path
            d="M 65 40 L 65 145 A 65 60 0 0 0 195 145 L 195 40"
            fill="none"
            stroke={stroke}
            strokeWidth="2.5"
          />
          {/* Bath liquid fill */}
          <path
            d="M 67 80 L 193 80 L 193 145 A 63 58 0 0 1 67 145 Z"
            className="fill-cyan-500/15 dark:fill-cyan-400/15"
          />
          <line x1="67" y1="80" x2="193" y2="80" stroke="#0891b2" strokeWidth="1.5" strokeDasharray="4 3" />
          {/* Vessel lid */}
          <line x1="56" y1="40" x2="204" y2="40" stroke={stroke} strokeWidth="3" />
          {/* Sampling cannula */}
          <line x1="168" y1="22" x2="168" y2="112" stroke="#0d9488" strokeWidth="2" />
          <circle cx="168" cy="114" r="3" fill="#0d9488" />
          {/* Central shaft */}
          <line x1="130" y1="12" x2="130" y2={id === 'USP-2' ? 148 : 132} stroke={stroke} strokeWidth="3" />
          {/* Rotation arrow */}
          <path d="M 110 22 A 22 6 0 1 1 150 22" fill="none" stroke="#0891b2" strokeWidth="1.5" />
          <polygon points="150,22 144,18 145,25" fill="#0891b2" />
        </>
      )}

      {id === 'USP-1' && (
        <>
          <rect x="108" y="132" width="44" height="44" rx="3" fill="rgba(14,165,233,0.12)" stroke={stroke} strokeWidth="2" />
          {/* Mesh crosshatch */}
          <line x1="119" y1="132" x2="119" y2="176" stroke={stroke} strokeWidth="0.8" opacity="0.7" />
          <line x1="130" y1="132" x2="130" y2="176" stroke={stroke} strokeWidth="0.8" opacity="0.7" />
          <line x1="141" y1="132" x2="141" y2="176" stroke={stroke} strokeWidth="0.8" opacity="0.7" />
          <line x1="108" y1="146" x2="152" y2="146" stroke={stroke} strokeWidth="0.8" opacity="0.7" />
          <line x1="108" y1="162" x2="152" y2="162" stroke={stroke} strokeWidth="0.8" opacity="0.7" />
          {/* Tablet inside basket */}
          <ellipse cx="130" cy="166" rx="10" ry="5" fill="#0f766e" opacity="0.85" />
          <text x="130" y="210" textAnchor="middle" fontSize="10" className="fill-slate-500 font-mono">40-mesh Rotating Basket</text>
        </>
      )}

      {id === 'USP-2' && (
        <>
          {/* Paddle blade */}
          <polygon points="94,148 166,148 158,170 102,170" fill="rgba(100,116,139,0.28)" stroke={stroke} strokeWidth="2" />
          {/* Settled dosage unit */}
          <ellipse cx="130" cy="193" rx="11" ry="4.5" fill="#0f766e" opacity="0.9" />
          {/* 25 mm clearance indicator */}
          <line x1="176" y1="170" x2="176" y2="201" stroke="#d97706" strokeWidth="1.2" strokeDasharray="2 2" />
          <text x="182" y="188" fontSize="9" className="fill-amber-600 dark:fill-amber-400 font-mono">25±2mm</text>
          <text x="130" y="213" textAnchor="middle" fontSize="10" className="fill-slate-500 font-mono">Paddle Apparatus</text>
        </>
      )}

      {id === 'USP-5' && (
        <>
          <polygon points="94,132 166,132 158,152 102,152" fill="rgba(100,116,139,0.28)" stroke={stroke} strokeWidth="2" />
          {/* Disk assembly at bottom */}
          <rect x="92" y="176" width="76" height="8" rx="2" fill="rgba(15,118,110,0.3)" stroke={stroke} strokeWidth="1.8" />
          <rect x="108" y="172" width="44" height="5" rx="1" fill="#0f766e" />
          <text x="130" y="212" textAnchor="middle" fontSize="10" className="fill-slate-500 font-mono">Paddle Over Disk (Transdermal)</text>
        </>
      )}

      {id === 'USP-6' && (
        <>
          <rect x="106" y="114" width="48" height="62" rx="4" fill="rgba(14,165,233,0.16)" stroke={stroke} strokeWidth="2" />
          {/* Mounted patch band */}
          <rect x="104" y="132" width="52" height="28" rx="2" fill="#0f766e" opacity="0.65" stroke="#0f766e" strokeWidth="1.5" />
          <text x="130" y="212" textAnchor="middle" fontSize="10" className="fill-slate-500 font-mono">Rotating Cylinder (Patch)</text>
        </>
      )}

      {id === 'USP-3' && (
        <>
          {/* Outer reciprocating tube */}
          <rect x="78" y="45" width="104" height="145" rx="10" fill="none" stroke={stroke} strokeWidth="2.5" />
          <rect x="80" y="92" width="100" height="96" rx="8" className="fill-cyan-500/15" />
          {/* Inner cylinder with screens */}
          <line x1="130" y1="14" x2="130" y2="75" stroke={stroke} strokeWidth="3" />
          <rect x="104" y="75" width="52" height="72" rx="4" fill="rgba(14,165,233,0.1)" stroke={stroke} strokeWidth="2" />
          <line x1="104" y1="78" x2="156" y2="78" stroke="#0d9488" strokeWidth="2.5" strokeDasharray="3 2" />
          <line x1="104" y1="144" x2="156" y2="144" stroke="#0d9488" strokeWidth="2.5" strokeDasharray="3 2" />
          <circle cx="122" cy="134" r="4" fill="#0f766e" />
          <circle cx="134" cy="136" r="4" fill="#0f766e" />
          <circle cx="142" cy="131" r="3.5" fill="#0f766e" />
          {/* Vertical dip arrow */}
          <line x1="196" y1="70" x2="196" y2="150" stroke="#0891b2" strokeWidth="1.8" />
          <polygon points="196,65 192,73 200,73" fill="#0891b2" />
          <polygon points="196,155 192,147 200,147" fill="#0891b2" />
          <text x="130" y="210" textAnchor="middle" fontSize="10" className="fill-slate-500 font-mono">Reciprocating Cylinder (dpm)</text>
        </>
      )}

      {id === 'USP-4' && (
        <>
          {/* Reservoir */}
          <rect x="28" y="128" width="52" height="58" rx="4" fill="rgba(6,182,212,0.18)" stroke={stroke} strokeWidth="2" />
          <text x="54" y="160" textAnchor="middle" fontSize="9" className="fill-slate-600 dark:fill-slate-300 font-mono">Medium</text>
          {/* Pump */}
          <circle cx="110" cy="158" r="14" fill="none" stroke="#0891b2" strokeWidth="2" />
          <text x="110" y="161" textAnchor="middle" fontSize="8" className="fill-cyan-700 dark:fill-cyan-300 font-mono">Pump</text>
          {/* Flow tubing */}
          <polyline points="80,158 96,158" fill="none" stroke="#0891b2" strokeWidth="2" />
          <polyline points="124,158 175,158 175,142" fill="none" stroke="#0891b2" strokeWidth="2" />
          {/* Flow-through vertical cell */}
          <polygon points="163,142 187,142 195,120 195,55 155,55 155,120" fill="rgba(14,165,233,0.12)" stroke={stroke} strokeWidth="2" />
          {/* Glass beads */}
          <circle cx="168" cy="128" r="4" fill="#94a3b8" />
          <circle cx="176" cy="131" r="4" fill="#94a3b8" />
          <circle cx="183" cy="126" r="4" fill="#94a3b8" />
          {/* Dosage unit */}
          <ellipse cx="175" cy="96" rx="10" ry="6" fill="#0f766e" />
          {/* Outlet to collector */}
          <polyline points="175,55 175,34 222,34 222,128" fill="none" stroke="#0d9488" strokeWidth="2" />
          <rect x="206" y="128" width="32" height="58" rx="3" fill="rgba(13,148,136,0.16)" stroke={stroke} strokeWidth="1.8" />
          <text x="130" y="210" textAnchor="middle" fontSize="10" className="fill-slate-500 font-mono">Flow-Through Cell (mL/min)</text>
        </>
      )}

      {id === 'USP-7' && (
        <>
          <rect x="65" y="65" width="46" height="118" rx="6" className="fill-cyan-500/12" stroke={stroke} strokeWidth="2" />
          <rect x="148" y="65" width="46" height="118" rx="6" className="fill-cyan-500/12" stroke={stroke} strokeWidth="2" />
          {/* Overhead drive arm */}
          <line x1="65" y1="30" x2="195" y2="30" stroke={stroke} strokeWidth="3.5" />
          <line x1="88" y1="30" x2="88" y2="118" stroke={stroke} strokeWidth="2.5" />
          <line x1="171" y1="30" x2="171" y2="118" stroke={stroke} strokeWidth="2.5" />
          {/* Holders */}
          <rect x="76" y="118" width="24" height="16" rx="2" fill="#0f766e" />
          <rect x="159" y="118" width="24" height="16" rx="2" fill="#0f766e" />
          <text x="130" y="208" textAnchor="middle" fontSize="10" className="fill-slate-500 font-mono">Reciprocating Holder (Small Vol)</text>
        </>
      )}
    </svg>
  );
};

export const ApparatusLibraryPanel: React.FC = () => {
  const [selectedId, setSelectedId] = useState<USPApparatusId>('USP-2');
  const item: ApparatusLibraryItem =
    USP_APPARATUS_LIBRARY.find((a) => a.id === selectedId) || USP_APPARATUS_LIBRARY[0];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        {USP_APPARATUS_LIBRARY.map((a) => (
          <button
            key={a.id}
            type="button"
            onClick={() => setSelectedId(a.id)}
            className={`px-3 py-2 rounded-lg text-xs font-semibold border transition-colors ${
              selectedId === a.id
                ? 'bg-teal-600 text-white border-teal-600'
                : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-teal-500'
            }`}
          >
            {a.id} · {a.shortTitle}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-4">
          <div>
            <div className="text-[11px] font-mono uppercase font-semibold text-teal-700 dark:text-teal-400">
              Interactive Schematic
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white mt-0.5">{item.name}</h3>
            <div className="mt-4 p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
              <ApparatusSchematic id={item.id} />
            </div>
          </div>

          {item.has3DModel && (
            <div className="p-3 rounded-lg bg-cyan-50 dark:bg-cyan-950/30 border border-cyan-200 dark:border-cyan-800 text-xs text-cyan-900 dark:text-cyan-200 flex items-start gap-2.5">
              <Box className="w-4 h-4 mt-0.5 shrink-0 text-cyan-600 dark:text-cyan-400" />
              <div>
                <div className="font-semibold">3D Equipment Lab Available</div>
                <p className="text-[11px] opacity-90 mt-0.5">
                  Interactive 3D Dissolution Apparatus model is already available inside RxScholar&apos;s{' '}
                  <span className="font-mono font-semibold">3D Equipment Lab</span> (experiment{' '}
                  <span className="font-mono">exp-dissolution-test</span>).
                </p>
              </div>
            </div>
          )}
        </div>

        <div className="lg:col-span-8 space-y-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
            <div>
              <h4 className="text-xs font-mono uppercase font-semibold text-slate-500">Principle</h4>
              <p className="text-sm text-slate-800 dark:text-slate-200 mt-1 leading-relaxed">{item.principle}</p>
            </div>
            <div>
              <h4 className="text-xs font-mono uppercase font-semibold text-slate-500">Working Mechanism</h4>
              <p className="text-xs text-slate-700 dark:text-slate-300 mt-1 leading-relaxed">{item.workingMechanism}</p>
            </div>
            <div>
              <h4 className="text-xs font-mono uppercase font-semibold text-slate-500">Typical Configuration (Always verify SOP)</h4>
              <p className="text-xs font-mono text-teal-800 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-800 rounded-lg p-2.5 mt-1">
                {item.typicalConfig}
              </p>
            </div>
            <div>
              <h4 className="text-xs font-mono uppercase font-semibold text-slate-500 mb-2">Key Components</h4>
              <div className="flex flex-wrap gap-1.5">
                {item.components.map((c) => (
                  <span
                    key={c}
                    className="px-2.5 py-1 rounded-md text-[11px] bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700"
                  >
                    {c}
                  </span>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 className="w-4 h-4" /> Applications & Advantages
              </div>
              <ul className="text-xs text-slate-700 dark:text-slate-300 space-y-1 list-disc pl-4">
                {item.applications.map((a) => <li key={a}>{a}</li>)}
                {item.advantages.map((a) => <li key={a}>{a}</li>)}
              </ul>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-amber-700 dark:text-amber-400">
                <AlertTriangle className="w-4 h-4" /> Limitations & Common Errors
              </div>
              <ul className="text-xs text-slate-700 dark:text-slate-300 space-y-1 list-disc pl-4">
                {item.limitations.map((l) => <li key={l}>{l}</li>)}
                {item.commonErrors.map((e) => <li key={e}>{e}</li>)}
              </ul>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-300">
            <ShieldAlert className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
            <div>
              <span className="font-bold text-slate-900 dark:text-white">Safety Precautions: </span>
              {item.safetyNotes.join(' ')}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

interface MethodLibraryProps {
  methods: DissolutionMethodRecord[];
  permissions: DissolutionPermissions;
  isAuthenticated: boolean;
  onRefresh: () => Promise<void>;
}

export const MethodLibraryPanel: React.FC<MethodLibraryProps> = ({
  methods,
  permissions,
  isAuthenticated,
  onRefresh,
}) => {
  const [showForm, setShowForm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [form, setForm] = useState({
    methodCode: '',
    name: '',
    version: '1.0',
    dosageForm: 'Immediate-release tablets' as DosageFormType,
    apparatusId: 'USP-2' as USPApparatusId,
    rpmOrFlowValue: '50',
    rpmOrFlowUnit: 'rpm' as 'rpm' | 'mL/min' | 'dpm',
    temperatureC: '37',
    mediumSummary: '',
    mediumVolumeMl: '900',
    samplingProtocol: 'constant-volume-full-replacement' as SamplingProtocolType,
    analyticalMethod: 'UV-Visible' as DissolutionMethodRecord['analyticalMethod'],
    filtrationInfo: '0.45 µm syringe filter',
    referenceSource: '',
    notes: '',
  });

  const canApprove = permissions.manageDissolutionMethods || permissions.approveDissolutionCriteria;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMsg('');
    try {
      await DissolutionService.saveMethod({
        methodCode: form.methodCode.trim() || `DIS-${Date.now().toString().slice(-4)}`,
        name: form.name.trim(),
        version: form.version.trim() || '1.0',
        dosageForm: form.dosageForm,
        apparatusId: form.apparatusId,
        rpmOrFlowValue: form.rpmOrFlowValue ? Number(form.rpmOrFlowValue) : null,
        rpmOrFlowUnit: form.rpmOrFlowUnit,
        temperatureC: form.temperatureC ? Number(form.temperatureC) : null,
        mediumSummary: form.mediumSummary.trim(),
        mediumVolumeMl: Number(form.mediumVolumeMl) || 900,
        samplingProtocol: form.samplingProtocol,
        analyticalMethod: form.analyticalMethod,
        filtrationInfo: form.filtrationInfo.trim(),
        referenceSource: form.referenceSource.trim(),
        notes: form.notes.trim(),
        isEducationalExample: false,
      });
      setMsg('Method saved as Draft. Pending approval if used for QC.');
      setShowForm(false);
      await onRefresh();
    } catch (err: any) {
      setMsg(err.message || 'Failed to save method.');
    } finally {
      setBusy(false);
    }
  };

  const handleApprove = async (id: string, status: 'Approved' | 'Archived') => {
    setBusy(true);
    setMsg('');
    try {
      await DissolutionService.approveMethod(id, status);
      setMsg(`Method marked ${status}.`);
      await onRefresh();
    } catch (err: any) {
      setMsg(err.message || 'Failed to update method status.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Layers className="w-4 h-4 text-teal-600" /> Dissolution Method Library
          </h3>
          <p className="text-xs text-slate-500">
            Educational templates are clearly labeled. Never substitute illustrative methods for official monographs or validated SOPs.
          </p>
        </div>
        {isAuthenticated && (
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" /> {showForm ? 'Cancel' : 'New Method'}
          </button>
        )}
      </div>

      {msg && (
        <div className="p-2.5 rounded-lg bg-cyan-50 dark:bg-cyan-950/30 border border-cyan-200 dark:border-cyan-800 text-xs text-cyan-900 dark:text-cyan-200">
          {msg}
        </div>
      )}

      {showForm && (
        <form
          onSubmit={handleSave}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs"
        >
          <label className="block">
            Method Code
            <input
              value={form.methodCode}
              onChange={(e) => setForm({ ...form, methodCode: e.target.value })}
              placeholder="SOP-DIS-001"
              className="mt-1 w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
            />
          </label>
          <label className="block sm:col-span-2">
            Method Title *
            <input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Product X Tablet Dissolution Method"
              className="mt-1 w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
          </label>
          <label className="block">
            Dosage Form
            <select
              value={form.dosageForm}
              onChange={(e) => setForm({ ...form, dosageForm: e.target.value as DosageFormType })}
              className="mt-1 w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            >
              {DOSAGE_FORMS.map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
          </label>
          <label className="block">
            USP Apparatus
            <select
              value={form.apparatusId}
              onChange={(e) => setForm({ ...form, apparatusId: e.target.value as USPApparatusId })}
              className="mt-1 w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            >
              {USP_APPARATUS_LIBRARY.map((a) => <option key={a.id} value={a.id}>{a.id} – {a.shortTitle}</option>)}
            </select>
          </label>
          <label className="block">
            Speed / Flow & Unit
            <div className="mt-1 flex gap-1.5">
              <input
                type="number"
                step="any"
                value={form.rpmOrFlowValue}
                onChange={(e) => setForm({ ...form, rpmOrFlowValue: e.target.value })}
                className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
              />
              <select
                value={form.rpmOrFlowUnit}
                onChange={(e) => setForm({ ...form, rpmOrFlowUnit: e.target.value as any })}
                className="px-2 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                <option value="rpm">rpm</option>
                <option value="mL/min">mL/min</option>
                <option value="dpm">dpm</option>
              </select>
            </div>
          </label>
          <label className="block">
            Medium Summary *
            <input
              required
              value={form.mediumSummary}
              onChange={(e) => setForm({ ...form, mediumSummary: e.target.value })}
              placeholder="e.g., 0.1 N HCl or Phosphate Buffer pH 6.8"
              className="mt-1 w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
          </label>
          <label className="block">
            Medium Volume (mL)
            <input
              type="number"
              value={form.mediumVolumeMl}
              onChange={(e) => setForm({ ...form, mediumVolumeMl: e.target.value })}
              className="mt-1 w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
            />
          </label>
          <label className="block">
            Temperature (°C)
            <input
              type="number"
              step="0.1"
              value={form.temperatureC}
              onChange={(e) => setForm({ ...form, temperatureC: e.target.value })}
              className="mt-1 w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
            />
          </label>
          <label className="block sm:col-span-2">
            Sampling Protocol
            <select
              value={form.samplingProtocol}
              onChange={(e) => setForm({ ...form, samplingProtocol: e.target.value as SamplingProtocolType })}
              className="mt-1 w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            >
              {PROTOCOLS.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
            </select>
          </label>
          <label className="block">
            Analytical Finish
            <select
              value={form.analyticalMethod}
              onChange={(e) => setForm({ ...form, analyticalMethod: e.target.value as any })}
              className="mt-1 w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            >
              <option value="UV-Visible">UV-Visible</option>
              <option value="HPLC">HPLC</option>
              <option value="Validated Method">Validated Method</option>
              <option value="Other">Other</option>
            </select>
          </label>
          <label className="block sm:col-span-3">
            Reference / Source (required for traceability)
            <input
              value={form.referenceSource}
              onChange={(e) => setForm({ ...form, referenceSource: e.target.value })}
              placeholder="Internal SOP ID, monograph citation, or development protocol"
              className="mt-1 w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
          </label>
          <div className="sm:col-span-3 flex justify-end gap-2 pt-2">
            <button
              type="submit"
              disabled={busy}
              className="px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white font-semibold"
            >
              {busy ? 'Saving…' : 'Save Method'}
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {methods.map((m) => (
          <div
            key={m.id}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2.5"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="font-mono text-[11px] text-teal-700 dark:text-teal-400 font-semibold">
                  {m.methodCode} · v{m.version}
                </div>
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">{m.name}</h4>
              </div>
              <span
                className={`px-2 py-0.5 rounded text-[10px] font-semibold uppercase ${
                  m.approvalStatus === 'Approved'
                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                    : m.approvalStatus === 'Archived'
                    ? 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                    : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                }`}
              >
                {m.approvalStatus}
              </span>
            </div>

            {m.isEducationalExample && (
              <div className="text-[10px] font-semibold uppercase tracking-wide text-amber-700 dark:text-amber-400 flex items-center gap-1">
                <FlaskConical className="w-3 h-3" /> Educational Template — Not an Official Product Monograph
              </div>
            )}

            <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[11px] text-slate-600 dark:text-slate-400 font-mono">
              <div>Apparatus: <span className="text-slate-900 dark:text-slate-200">{m.apparatusId}</span></div>
              <div>Speed: <span className="text-slate-900 dark:text-slate-200">{m.rpmOrFlowValue ?? '—'} {m.rpmOrFlowUnit}</span></div>
              <div>Volume: <span className="text-slate-900 dark:text-slate-200">{m.mediumVolumeMl} mL</span></div>
              <div>Temp: <span className="text-slate-900 dark:text-slate-200">{m.temperatureC ?? '—'} °C</span></div>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400">{m.mediumSummary}</p>
            <p className="text-[11px] text-slate-500">Ref: {m.referenceSource || 'Not specified'}</p>

            {canApprove && !m.isEducationalExample && m.approvalStatus !== 'Approved' && (
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleApprove(m.id, 'Approved')}
                  className="px-2.5 py-1 rounded bg-emerald-600 text-white text-[11px] font-semibold flex items-center gap-1"
                >
                  <Wrench className="w-3 h-3" /> Approve
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleApprove(m.id, 'Archived')}
                  className="px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 text-[11px]"
                >
                  Archive
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};
