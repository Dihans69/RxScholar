import React from 'react';
import {
  X,
  ShieldAlert,
  AlertTriangle,
  BookOpen,
  Info,
  Scale,
  CheckCircle2,
  FileText,
} from 'lucide-react';
import { STANDARD_DETECTOR_LIMITATIONS } from '../../data/aiDetectorPresets';

interface DetectorLimitationsModalProps {
  onClose: () => void;
}

export const DetectorLimitationsModal: React.FC<DetectorLimitationsModalProps> = ({
  onClose,
}) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-xs animate-fade-in">
      <div className="bg-white border border-slate-200 rounded-3xl max-w-2xl w-full p-6 shadow-2xl space-y-6 max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-start justify-between border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-amber-500/10 text-amber-600 flex items-center justify-center border border-amber-500/20">
              <Scale className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                AI Detection Methodology & Important Limitations
              </h3>
              <p className="text-xs text-slate-500">
                Essential guidelines on probabilistic evaluation and responsible academic usage.
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-100 text-slate-500 hover:text-slate-900 flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Core Principles */}
        <div className="space-y-3">
          <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs space-y-1.5">
            <strong className="text-amber-950 font-bold block flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 text-amber-600" />
              Automated Writing Pattern Analysis — Not Proof of Authorship
            </strong>
            <p className="text-[11px] leading-relaxed text-amber-900/90">
              No statistical model can conclusively determine authorship. These tools evaluate stylistic regularity, vocabulary distribution, and syntactic variance to provide probabilistic diagnostic feedback.
            </p>
          </div>

          <div className="space-y-2 pt-2">
            <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
              Key Technical & Contextual Limitations:
            </h4>
            <div className="space-y-2.5">
              {STANDARD_DETECTOR_LIMITATIONS.map((lim, idx) => (
                <div
                  key={idx}
                  className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 flex items-start gap-3"
                >
                  <span className="w-5 h-5 rounded-full bg-slate-900 text-white flex items-center justify-center shrink-0 text-[10px] font-bold">
                    {idx + 1}
                  </span>
                  <p className="leading-relaxed text-[11px]">{lim}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Footer Confirmation */}
        <div className="flex justify-end pt-2 border-t border-slate-100">
          <button
            onClick={onClose}
            className="px-6 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs"
          >
            I Acknowledge & Understand
          </button>
        </div>
      </div>
    </div>
  );
};
