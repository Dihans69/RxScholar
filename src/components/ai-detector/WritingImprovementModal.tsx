import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Edit3,
  Loader2,
  RotateCcw,
  Shield,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  WritingImprovementGoal,
  WritingImprovementResponse,
  WritingImprovementSegmentDiff,
} from '../../types/aiDetectorTypes';
import { WRITING_IMPROVEMENT_GOALS } from '../../data/aiDetectorPresets';
import { AIDetectorService } from '../../services/aiDetectorService';

interface WritingImprovementModalProps {
  initialText: string;
  onClose: () => void;
  onApplyImprovedText?: (finalText: string) => void;
}

export const WritingImprovementModal: React.FC<WritingImprovementModalProps> = ({
  initialText,
  onClose,
  onApplyImprovedText,
}) => {
  const [originalSnapshot] = useState<string>(initialText || '');
  const [inputText, setInputText] = useState<string>(initialText || '');
  const [goal, setGoal] = useState<WritingImprovementGoal>('improve-clarity');
  const [audience, setAudience] = useState<string>('Academic Peer-Review');
  const [result, setResult] = useState<WritingImprovementResponse | null>(null);
  const [segments, setSegments] = useState<WritingImprovementSegmentDiff[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState<boolean>(false);

  const handleGenerate = async () => {
    if (!inputText.trim()) return;
    setIsProcessing(true);
    setErrorMsg(null);
    try {
      const res = await AIDetectorService.improveWritingQuality({
        text: inputText,
        goal,
        audience,
      });
      setResult(res);
      setSegments(
        (res.segments || []).map((seg) => ({
          ...seg,
          status: 'accepted',
        }))
      );
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to generate scholarly editorial suggestions.');
    } finally {
      setIsProcessing(false);
    }
  };

  const updateSegmentStatus = (
    id: string,
    status: WritingImprovementSegmentDiff['status'],
    editedText?: string
  ) => {
    setSegments((prev) =>
      prev.map((seg) =>
        seg.id === id
          ? {
              ...seg,
              status,
              editedText: editedText !== undefined ? editedText : seg.editedText,
            }
          : seg
      )
    );
  };

  const assembledText = useMemo(() => {
    if (!segments.length) return result?.improvedText || inputText;
    return segments
      .map((seg) => {
        if (seg.status === 'rejected') return seg.originalText;
        if (seg.status === 'edited' && seg.editedText !== undefined) return seg.editedText;
        return seg.suggestedText;
      })
      .join(' ');
  }, [segments, result, inputText]);

  const handleCopy = () => {
    navigator.clipboard.writeText(assembledText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleRestoreOriginal = () => {
    setInputText(originalSnapshot);
    setSegments((prev) => prev.map((s) => ({ ...s, status: 'rejected' })));
    setResult(null);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-xs">
      <div className="bg-white border border-slate-200 rounded-2xl max-w-5xl w-full p-6 shadow-2xl space-y-5 max-h-[92vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-start justify-between border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-slate-900 text-teal-400 flex items-center justify-center">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Scholarly Writing Quality Improvement Assistant
              </h3>
              <p className="text-xs text-slate-500">
                Side-by-side diffs with manual acceptance, rejection, and inline editing while preserving citations &amp; domain data
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-slate-100 text-slate-500 hover:text-slate-900 flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Ethical Safeguard Notice */}
        <div className="p-3 rounded-xl bg-teal-50 border border-teal-200 text-teal-950 text-xs flex items-start gap-2">
          <Shield className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
          <span>
            <strong>Academic Integrity Safeguard:</strong> Assists strictly with clarity, grammar, terminology precision, repetition reduction, and flow. Prompts seeking to bypass or evade AI detectors are rejected.
          </span>
        </div>

        {/* Goal & Audience */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="text-xs font-semibold text-slate-700 block mb-1">
              Editorial Improvement Goal
            </label>
            <select
              value={goal}
              onChange={(e) => setGoal(e.target.value as WritingImprovementGoal)}
              className="w-full text-xs font-medium px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50"
            >
              {WRITING_IMPROVEMENT_GOALS.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.label}
                </option>
              ))}
            </select>
            <p className="text-[11px] text-slate-500 mt-1">
              {WRITING_IMPROVEMENT_GOALS.find((g) => g.id === goal)?.description}
            </p>
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-700 block mb-1">
              Target Academic Audience
            </label>
            <select
              value={audience}
              onChange={(e) => setAudience(e.target.value)}
              className="w-full text-xs font-medium px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50"
            >
              <option value="Academic Peer-Review">Journal Peer Reviewers</option>
              <option value="Thesis Committee">Thesis / Dissertation Examiners</option>
              <option value="Clinical Case Conference">Clinical Pharmacy Case Audience</option>
              <option value="Pharmacy Exam Notes">Pharmacy Students (Study Notes)</option>
              <option value="Regulatory QA">Regulatory / GMP Quality Reviewers</option>
            </select>
          </div>
        </div>

        {/* Source Text Input */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label className="text-xs font-semibold text-slate-700">Source Passage to Improve</label>
            <button
              type="button"
              onClick={handleRestoreOriginal}
              className="text-xs font-medium text-slate-500 hover:text-slate-900 flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Restore Original Text
            </button>
          </div>
          <textarea
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            rows={5}
            className="w-full text-xs font-mono p-3.5 rounded-xl border border-slate-200 bg-slate-50 leading-relaxed"
          />
          <div className="flex justify-end">
            <button
              type="button"
              disabled={isProcessing || !inputText.trim()}
              onClick={handleGenerate}
              className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:bg-slate-300 text-white text-xs font-semibold flex items-center gap-2 cursor-pointer"
            >
              {isProcessing ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Generating Editorial Suggestions...
                </>
              ) : (
                <>
                  <Sparkles className="w-3.5 h-3.5 text-teal-400" />
                  Suggest Improvements
                </>
              )}
            </button>
          </div>
        </div>

        {errorMsg && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Side-by-Side Segment Diff Review */}
        {result && (
          <div className="space-y-4 border-t border-slate-200 pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-sm font-bold text-slate-900">
                  Sentence-by-Sentence Side-by-Side Diff ({segments.length} segments)
                </h4>
                <p className="text-xs text-slate-500">{result.readabilityImprovement}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSegments((prev) => prev.map((s) => ({ ...s, status: 'accepted' })))}
                  className="px-3 py-1.5 rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-800 text-xs font-semibold cursor-pointer"
                >
                  Accept All
                </button>
                <button
                  type="button"
                  onClick={() => setSegments((prev) => prev.map((s) => ({ ...s, status: 'rejected' })))}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 text-xs font-semibold cursor-pointer"
                >
                  Keep All Original
                </button>
              </div>
            </div>

            <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
              {segments.map((seg, idx) => (
                <div key={seg.id} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-slate-700">
                      Segment {idx + 1} • {seg.reason}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(null);
                          updateSegmentStatus(seg.id, 'accepted');
                        }}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
                          seg.status === 'accepted'
                            ? 'bg-emerald-600 text-white'
                            : 'bg-white border border-slate-200 text-slate-600'
                        }`}
                      >
                        Accept
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(null);
                          updateSegmentStatus(seg.id, 'rejected');
                        }}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
                          seg.status === 'rejected'
                            ? 'bg-slate-800 text-white'
                            : 'bg-white border border-slate-200 text-slate-600'
                        }`}
                      >
                        Reject
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setEditingId(editingId === seg.id ? null : seg.id)
                        }
                        className="px-2.5 py-1 rounded-md text-[11px] font-semibold bg-white border border-slate-200 text-slate-700 flex items-center gap-1 cursor-pointer"
                      >
                        <Edit3 className="w-3 h-3" />
                        Edit
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                    <div className="p-3 rounded-lg bg-white border border-slate-200">
                      <div className="text-[11px] font-semibold text-slate-400 mb-1">Original</div>
                      <p className="text-slate-700 leading-relaxed">{seg.originalText}</p>
                    </div>
                    <div className="p-3 rounded-lg bg-white border border-teal-200">
                      <div className="text-[11px] font-semibold text-teal-700 mb-1">
                        {seg.status === 'rejected'
                          ? 'Keeping Original'
                          : seg.status === 'edited'
                          ? 'Edited Revision'
                          : 'Suggested Revision'}
                      </div>
                      {editingId === seg.id ? (
                        <textarea
                          rows={3}
                          value={seg.editedText ?? seg.suggestedText}
                          onChange={(e) => updateSegmentStatus(seg.id, 'edited', e.target.value)}
                          className="w-full text-xs p-2 rounded border border-teal-300 bg-teal-50/30"
                        />
                      ) : (
                        <p className="text-slate-900 leading-relaxed">
                          {seg.status === 'rejected'
                            ? seg.originalText
                            : seg.editedText ?? seg.suggestedText}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Preserved Entities & Summary */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <div className="font-semibold text-slate-800 mb-1">Preserved Citations &amp; Numerals</div>
                <div className="text-slate-600">
                  {result.preservedCitations?.length
                    ? result.preservedCitations.join(', ')
                    : 'All citations and numeric expressions checked'}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <div className="font-semibold text-slate-800 mb-1">Preserved Scientific Terms</div>
                <div className="text-slate-600">
                  {result.preservedTechnicalTerms?.length
                    ? result.preservedTechnicalTerms.join(', ')
                    : 'Domain terminology retained verbatim'}
                </div>
              </div>
            </div>

            {/* Final Assembled Preview & Actions */}
            <div className="p-4 rounded-xl bg-slate-900 text-white space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-teal-400">
                  Final Assembled Text Preview
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    {copied ? 'Copied' : 'Copy Revised Text'}
                  </button>
                  {onApplyImprovedText && (
                    <button
                      type="button"
                      onClick={() => {
                        onApplyImprovedText(assembledText);
                        onClose();
                      }}
                      className="px-3.5 py-1.5 rounded-lg bg-teal-500 hover:bg-teal-400 text-slate-950 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Apply Selected Changes
                    </button>
                  )}
                </div>
              </div>
              <p className="text-xs text-slate-200 leading-relaxed whitespace-pre-wrap">{assembledText}</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
