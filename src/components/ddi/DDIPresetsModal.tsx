import React from 'react';
import { DDIPresetScenario, MedicineProduct } from '../../types';
import { Sparkles, X, ShieldAlert, Check, ArrowRight, BookOpen } from 'lucide-react';

interface DDIPresetsModalProps {
  isOpen: boolean;
  onClose: () => void;
  presets: DDIPresetScenario[];
  onSelectPreset: (preset: DDIPresetScenario) => void;
  medicineCatalog: MedicineProduct[];
}

export const DDIPresetsModal: React.FC<DDIPresetsModalProps> = ({
  isOpen,
  onClose,
  presets,
  onSelectPreset,
  medicineCatalog,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in">
      <div
        id="ddi-presets-modal"
        className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 w-full max-w-3xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden animate-in zoom-in-95"
      >
        {/* Modal Header */}
        <div className="p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Clinical Polypharmacy Case Presets
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Load high-yield multi-drug therapy regimens to analyze real-world clinical interactions.
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body - Presets List */}
        <div className="p-5 overflow-y-auto space-y-4 flex-1">
          {presets.map((preset) => {
            const medNames = preset.medicineIds
              .map((id) => medicineCatalog.find((m) => m.id === id)?.genericName || id)
              .join(' • ');

            return (
              <div
                key={preset.id}
                onClick={() => {
                  onSelectPreset(preset);
                  onClose();
                }}
                className="group p-4 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-emerald-500 dark:hover:border-emerald-500 bg-slate-50/50 dark:bg-slate-800/40 hover:bg-emerald-50/20 dark:hover:bg-emerald-950/20 cursor-pointer transition-all duration-200"
              >
                <div className="flex items-start justify-between gap-3 mb-2">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 mr-2">
                      {preset.category}
                    </span>
                    <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition inline">
                      {preset.title}
                    </h4>
                  </div>

                  <span className="shrink-0 inline-flex items-center text-xs font-bold text-emerald-600 group-hover:translate-x-1 transition-transform">
                    Load Regimen <ArrowRight className="w-3.5 h-3.5 ml-1" />
                  </span>
                </div>

                <p className="text-xs text-slate-600 dark:text-slate-300 mb-2 leading-relaxed">
                  {preset.description}
                </p>

                <div className="p-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400 font-mono mb-2">
                  <span className="font-bold text-slate-700 dark:text-slate-300">Medications: </span>
                  {medNames}
                </div>

                <div className="flex items-center gap-1.5 text-rose-600 dark:text-rose-400 text-xs font-semibold">
                  <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                  <span>Key Alert: {preset.expectedHighRiskAlerts}</span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer */}
        <div className="p-4 bg-slate-50 dark:bg-slate-800/50 border-t border-slate-200 dark:border-slate-800 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
};
