import React, { useState } from 'react';
import { EquipmentItem3D } from '../../types/equipment3d';
import { Equipment3DViewer } from './Equipment3DViewer';
import { X, Scale, Check, AlertCircle, Box } from 'lucide-react';

interface EquipmentComparisonModalProps {
  allEquipment: EquipmentItem3D[];
  initialEquipmentId: string;
  isOpen: boolean;
  onClose: () => void;
}

export const EquipmentComparisonModal: React.FC<EquipmentComparisonModalProps> = ({
  allEquipment = [],
  initialEquipmentId,
  isOpen,
  onClose,
}) => {
  const list = allEquipment || [];
  const [selectedIds, setSelectedIds] = useState<string[]>([
    initialEquipmentId,
    list.find((e) => e.id !== initialEquipmentId)?.id || list[0]?.id || '',
  ]);
  const [showDual3D, setShowDual3D] = useState<boolean>(false);

  if (!isOpen) return null;

  const selectedEquipment = selectedIds
    .map((id) => list.find((e) => e.id === id))
    .filter((e): e is EquipmentItem3D => Boolean(e));

  const handleSelectSlot = (slotIndex: number, newId: string) => {
    setSelectedIds((prev) => {
      const copy = [...prev];
      copy[slotIndex] = newId;
      return copy;
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 animate-in fade-in duration-200">
      <div className="bg-slate-900 border border-slate-800 w-full max-w-6xl rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* HEADER */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-slate-950/60 gap-3 flex-wrap">
          <div className="flex items-center gap-2.5 text-sky-400">
            <Scale className="w-5 h-5" />
            <div>
              <h3 className="font-bold text-slate-100 text-sm">
                Pharmaceutical Equipment Comparative Matrix
              </h3>
              <p className="text-[11px] text-slate-400">
                Side-by-side 3D inspection, engineering construction, and compendial comparison
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowDual3D((v) => !v)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                showDual3D
                  ? 'bg-sky-600 border-sky-400 text-white'
                  : 'bg-slate-800 border-slate-700 text-slate-300 hover:text-white'
              }`}
            >
              <Box className="w-3.5 h-3.5" />
              <span>{showDual3D ? 'Hide Dual 3D Viewports' : 'Compare in Dual 3D'}</span>
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* EQUIPMENT SELECTOR HEADER ROW */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-5 bg-slate-950/40 border-b border-slate-800/80">
          {[0, 1].map((slotIdx) => (
            <div key={slotIdx} className="space-y-1.5">
              <label className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                Apparatus {slotIdx + 1}
              </label>
              <select
                value={selectedIds[slotIdx]}
                onChange={(e) => handleSelectSlot(slotIdx, e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 text-slate-200 text-xs rounded-xl px-3 py-2 font-medium focus:ring-2 focus:ring-sky-500 focus:outline-none"
              >
                {allEquipment.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name} ({item.category.toUpperCase()})
                  </option>
                ))}
              </select>
            </div>
          ))}
        </div>

        {/* COMPARISON MATRIX TABLE */}
        <div className="overflow-y-auto p-6 space-y-6 flex-1 text-xs">
          {showDual3D && selectedEquipment.length > 0 && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {selectedEquipment.map((eq, idx) => (
                <div key={`${eq.id}-${idx}`} className="space-y-1.5">
                  <div className="text-xs font-bold text-sky-300">{eq.name}</div>
                  <Equipment3DViewer
                    equipment={eq}
                    activeMode="normal"
                    onModeChange={() => {}}
                    selectedComponentId={null}
                    onSelectComponent={() => {}}
                    compact
                  />
                </div>
              ))}
            </div>
          )}
          {/* 1. Working Principle */}
          <div className="space-y-2">
            <h4 className="font-bold text-sky-400 uppercase tracking-wider text-[11px]">
              Fundamental Working Principle
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {selectedEquipment.map((eq) => (
                <div key={eq.id} className="bg-slate-950/60 p-4 rounded-xl border border-slate-800/80">
                  <span className="font-semibold text-slate-200 block mb-1">{eq.name}</span>
                  <p className="text-slate-300 leading-relaxed">
                    {eq.comparisonSpecs.principle}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* 2. Construction & Key Components */}
          <div className="space-y-2">
            <h4 className="font-bold text-sky-400 uppercase tracking-wider text-[11px]">
              Mechanical Construction & Metallurgy
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {selectedEquipment.map((eq) => (
                <div key={eq.id} className="bg-slate-950/60 p-4 rounded-xl border border-slate-800/80">
                  <p className="text-slate-300 leading-relaxed">
                    {eq.comparisonSpecs.construction}
                  </p>
                  <div className="mt-2 pt-2 border-t border-slate-800/80 text-[11px] text-slate-400">
                    Standard: <span className="text-slate-200 font-mono">{eq.regulatoryStandard}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 3. Advantages */}
          <div className="space-y-2">
            <h4 className="font-bold text-emerald-400 uppercase tracking-wider text-[11px]">
              Key Advantages & Technical Strengths
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {selectedEquipment.map((eq) => (
                <div key={eq.id} className="bg-slate-950/60 p-4 rounded-xl border border-slate-800/80 space-y-1.5">
                  {eq.comparisonSpecs.advantages.map((adv, i) => (
                    <div key={i} className="flex items-start gap-2 text-slate-300">
                      <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                      <span>{adv}</span>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>

          {/* 4. Limitations & Challenges */}
          <div className="space-y-2">
            <h4 className="font-bold text-amber-400 uppercase tracking-wider text-[11px]">
              Technical Limitations & Critical Risks
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {selectedEquipment.map((eq) => (
                <div key={eq.id} className="bg-slate-950/60 p-4 rounded-xl border border-slate-800/80 space-y-1.5">
                  {eq.comparisonSpecs.limitations.map((lim, i) => (
                    <div key={i} className="flex items-start gap-2 text-slate-300">
                      <AlertCircle className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                      <span>{lim}</span>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>

          {/* 5. Critical Process Parameters (CPPs) */}
          <div className="space-y-2">
            <h4 className="font-bold text-sky-400 uppercase tracking-wider text-[11px]">
              Critical Process Parameters (CPPs)
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {selectedEquipment.map((eq) => (
                <div key={eq.id} className="bg-slate-950/60 p-4 rounded-xl border border-slate-800/80">
                  <p className="text-slate-300 leading-relaxed font-mono text-[11px]">
                    {eq.comparisonSpecs.criticalParameters}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
