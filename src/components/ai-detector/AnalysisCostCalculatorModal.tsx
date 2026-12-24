import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
  FileText,
  Loader2,
  ShieldCheck,
  X,
} from 'lucide-react';
import type {
  AIDetectorAdminConfig,
  DetectorProviderConfig,
  DocumentAnalysisRequest,
} from '../../types/aiDetectorTypes';
import type { DetectorUsageSummary } from '../../services/aiDetectorService';
import { MANDATORY_AI_DETECTOR_DISCLAIMER } from '../../data/aiDetectorPresets';

interface AnalysisCostCalculatorModalProps {
  request: DocumentAnalysisRequest;
  onConfirm: (useAiObservations: boolean) => void;
  onCancel: () => void;
  isAnalyzing: boolean;
  config?: AIDetectorAdminConfig;
  usage?: DetectorUsageSummary | null;
  calibratedProvider?: Partial<DetectorProviderConfig> | null;
}

export const AnalysisCostCalculatorModal: React.FC<AnalysisCostCalculatorModalProps> = ({
  request,
  onConfirm,
  onCancel,
  isAnalyzing,
  config,
  usage,
  calibratedProvider,
}) => {
  const [useAiObservations, setUseAiObservations] = React.useState<boolean>(
    request.useAiObservations ?? Boolean(config?.allowAiAssistedQualitativeObservations ?? true)
  );

  const tierLabel = usage?.tier?.label || 'Active Scholar Tier';
  const maxWords = usage?.tier?.maxWordsPerCheck || config?.maxTextLengthWords || 4000;
  const overWordCap = request.wordCount > maxWords;
  const quotaExhausted =
    usage ? usage.dailyRemaining <= 0 || usage.monthlyRemaining <= 0 : false;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-xs">
      <div className="bg-white border border-slate-200 rounded-2xl max-w-xl w-full p-6 shadow-2xl space-y-5 max-h-[92vh] overflow-y-auto">
        <div className="flex items-start justify-between border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-slate-900 text-teal-400 flex items-center justify-center">
              <FileText className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Confirm Linguistic Pattern Analysis
              </h3>
              <p className="text-xs text-slate-500">
                Review quota allowance, document coverage, and scientific disclosure
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={isAnalyzing}
            className="w-8 h-8 rounded-lg bg-slate-100 text-slate-600 hover:text-slate-900 flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Document & Scope Summary */}
        <div className="bg-slate-50 rounded-xl p-4 border border-slate-200 space-y-3 text-xs">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="text-[11px] text-slate-500">Target Submission</div>
              <div className="font-bold text-slate-900 truncate">{request.documentName}</div>
            </div>
            <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-slate-200 text-slate-800 shrink-0">
              {request.analysisMode}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-3 pt-2 border-t border-slate-200 font-mono tabular-nums">
            <div>
              <div className="text-[11px] text-slate-500 font-sans">Word Count</div>
              <div className="font-bold text-slate-900">{request.wordCount.toLocaleString()}</div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500 font-sans">Pages</div>
              <div className="font-bold text-slate-900">{request.pageCount}</div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500 font-sans">Source</div>
              <div className="font-bold text-slate-900 font-sans uppercase">{request.inputSource || 'paste'}</div>
            </div>
          </div>

          {request.selectedSectionsOnly && request.analyzedSectionLabels?.length ? (
            <div className="text-[11px] text-slate-700 pt-1">
              Analyzing {request.analyzedSectionLabels.length} selected section(s):{' '}
              {request.analyzedSectionLabels.slice(0, 4).join(', ')}
              {request.analyzedSectionLabels.length > 4 ? '...' : ''}
            </div>
          ) : null}
        </div>

        {/* Quota & Engine Status */}
        <div className="p-4 rounded-xl border border-slate-200 space-y-2.5 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-bold text-slate-900">{tierLabel}</span>
            {usage && (
              <span className="font-mono tabular-nums text-slate-600">
                Daily left: <strong>{usage.dailyRemaining}</strong> • Monthly left:{' '}
                <strong>{usage.monthlyRemaining}</strong>
              </span>
            )}
          </div>

          <div className="flex items-start gap-2 text-[11px] text-slate-600">
            <Cpu className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
            <div>
              {calibratedProvider ? (
                <span>
                  Calibrated External Provider Active: <strong>{calibratedProvider.name}</strong> (
                  {calibratedProvider.modelVersion}). Deterministic statistical stylometry will run alongside it.
                </span>
              ) : (
                <span>
                  Mode: <strong>Linguistic Pattern Analysis</strong> (deterministic statistical stylometry + section consistency). No external calibrated AI-authorship detector is active, so no artificial AI probability percentage will be generated.
                </span>
              )}
            </div>
          </div>

          {config?.allowAiAssistedQualitativeObservations !== false && (
            <label className="flex items-center gap-2 pt-1 text-xs text-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={useAiObservations}
                onChange={(e) => setUseAiObservations(e.target.checked)}
              />
              <span>Include Gemini qualitative editorial observations alongside deterministic metrics</span>
            </label>
          )}
        </div>

        {(overWordCap || quotaExhausted) && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              {overWordCap
                ? `Document (${request.wordCount.toLocaleString()} words) exceeds your tier maximum (${maxWords.toLocaleString()} words).`
                : 'Daily or monthly detector quota has been reached for your current membership tier.'}
            </span>
          </div>
        )}

        {/* Mandatory Disclaimer */}
        <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-950 text-[11px] space-y-1">
          <div className="font-bold flex items-center gap-1.5 text-amber-900">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-700 shrink-0" />
            Scientific Limitation & Ethical Policy
          </div>
          <p className="leading-relaxed">{MANDATORY_AI_DETECTOR_DISCLAIMER}</p>
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onCancel}
            disabled={isAnalyzing}
            className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isAnalyzing || overWordCap || quotaExhausted}
            onClick={() => onConfirm(useAiObservations)}
            className="px-5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:bg-slate-300 text-white text-xs font-semibold flex items-center gap-2 cursor-pointer"
          >
            {isAnalyzing ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Analyzing...
              </>
            ) : (
              <>
                <CheckCircle2 className="w-3.5 h-3.5 text-teal-400" />
                Run Pattern Analysis
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
