import React, { useState, useEffect } from 'react';
import {
  TopicSubsectionAuditResult,
  SubsectionDescriptor,
  ExpandedSubsectionResult,
} from '../../types';
import { KnowledgeIntelligenceClient } from '../../services/knowledgeIntelligenceClient';
import {
  X,
  Sparkles,
  AlertTriangle,
  CheckCircle2,
  Filter,
  ShieldCheck,
  Copy,
  Check,
  BookOpen,
  ArrowRight,
  RefreshCw,
  FileText,
  Layers,
} from 'lucide-react';

interface MissingSubsectionsModalProps {
  topicTitle: string;
  subject: string;
  onClose: () => void;
  onOpenInNotes?: (topicTitle: string) => void;
}

export const MissingSubsectionsModal: React.FC<MissingSubsectionsModalProps> = ({
  topicTitle,
  subject,
  onClose,
  onOpenInNotes,
}) => {
  const [loading, setLoading] = useState(true);
  const [auditData, setAuditData] = useState<TopicSubsectionAuditResult | null>(null);

  const [filterMissingOnly, setFilterMissingOnly] = useState(true);
  const [filterCategory, setFilterCategory] = useState<string>('all');

  const [expandingKey, setExpandingKey] = useState<string | null>(null);
  const [expandedResult, setExpandedResult] = useState<ExpandedSubsectionResult | null>(null);
  const [copied, setCopied] = useState(false);

  // Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  // Fetch 30-dimension audit for this pharmacy topic
  useEffect(() => {
    let isMounted = true;
    const fetchAudit = async () => {
      setLoading(true);
      try {
        const res = await KnowledgeIntelligenceClient.identifyMissingSubsections(
          topicTitle,
          subject
        );
        if (isMounted && res) {
          setAuditData(res);
        }
      } catch (err) {
        console.error('Failed to load topic audit in modal', err);
      } finally {
        if (isMounted) setLoading(false);
      }
    };
    fetchAudit();
    return () => {
      isMounted = false;
    };
  }, [topicTitle, subject]);

  const handleExpandSubsection = async (sectionKey: string, sectionTitle: string) => {
    setExpandingKey(sectionKey);
    try {
      const res = await KnowledgeIntelligenceClient.expandMissingSubsection(
        topicTitle,
        subject,
        sectionKey,
        'detailed'
      );
      if (res) {
        setExpandedResult(res);
        // Update local audit data to reflect newly generated subsection
        if (auditData) {
          const updatedSubs = auditData.sections.map((s) =>
            s.sectionKey === sectionKey ? { ...s, isPresent: true } : s
          );
          const present = updatedSubs.filter((s) => s.isPresent).length;
          setAuditData({
            ...auditData,
            sections: updatedSubs,
            presentCount: present,
            missingCount: updatedSubs.length - present,
            completenessPercentage: Math.round((present / updatedSubs.length) * 100),
          });
        }
      }
    } catch (err) {
      console.error('Failed to synthesize subsection', err);
    } finally {
      setExpandingKey(null);
    }
  };

  const handleCopyContent = () => {
    if (!expandedResult) return;
    navigator.clipboard.writeText(expandedResult.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const visibleSections = (auditData?.sections || [])
    .filter((s) => (filterMissingOnly ? !s.isPresent : true))
    .filter((s) => (filterCategory === 'all' ? true : s.category === filterCategory));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/70 backdrop-blur-sm animate-fade-in">
      <div
        className="bg-white dark:bg-slate-900 w-full max-w-4xl max-h-[90vh] rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden animate-slide-up transform transition-all duration-300 ease-out"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Top Header */}
        <div className="p-5 sm:p-6 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white flex items-start justify-between gap-4 border-b border-indigo-500/20 shrink-0">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400 bg-emerald-950/80 px-2.5 py-0.5 rounded border border-emerald-800">
                Detailed Content Gap Audit
              </span>
              <span className="text-xs text-indigo-300 font-medium px-2 py-0.5 rounded bg-indigo-950/60 border border-indigo-800/60">
                {subject}
              </span>
              <span className="text-xs text-slate-400 font-mono">
                PCI / Compendial Standards
              </span>
            </div>

            <h3 className="text-lg sm:text-xl font-bold font-serif text-white tracking-tight">
              {topicTitle}
            </h3>

            <p className="text-xs text-slate-300 max-w-2xl leading-relaxed">
              Detailed inspection of missing curriculum sub-sections across all 30 foundational, analytical, formulation, and clinical dimensions.
            </p>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-white transition cursor-pointer shrink-0 border border-slate-700"
            title="Close modal (Esc)"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body Scrollable Content */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-6 flex-1 custom-scrollbar">
          {loading ? (
            <div className="py-16 text-center space-y-3">
              <RefreshCw className="w-8 h-8 text-indigo-600 animate-spin mx-auto" />
              <div className="text-sm font-bold text-slate-700 dark:text-slate-300">
                Auditing 30 pharmaceutical dimensions against compendial standards...
              </div>
              <div className="text-xs text-slate-400">
                Scanning definitions, kinetics, ICH validation protocols, and exam questions.
              </div>
            </div>
          ) : auditData ? (
            <>
              {/* Executive Metrics Overview Bar */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 space-y-1">
                  <span className="text-[10px] font-bold uppercase text-slate-400 tracking-wider">
                    Total Dimensions
                  </span>
                  <div className="text-xl font-black font-mono text-slate-900 dark:text-slate-100">
                    {auditData.totalStandardSections}
                  </div>
                  <span className="text-[11px] text-slate-500">PCI Syllabus Baseline</span>
                </div>

                <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-900/60 space-y-1">
                  <span className="text-[10px] font-bold uppercase text-rose-500 tracking-wider">
                    Missing Sub-Sections
                  </span>
                  <div className="text-xl font-black font-mono text-rose-600 dark:text-rose-400">
                    {auditData.missingCount}
                  </div>
                  <span className="text-[11px] text-rose-600 dark:text-rose-400">Content Gaps Identified</span>
                </div>

                <div className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-900/60 space-y-1">
                  <span className="text-[10px] font-bold uppercase text-emerald-600 tracking-wider">
                    Documented Content
                  </span>
                  <div className="text-xl font-black font-mono text-emerald-600 dark:text-emerald-400">
                    {auditData.presentCount}
                  </div>
                  <span className="text-[11px] text-emerald-600 dark:text-emerald-400">Covered Dimensions</span>
                </div>

                <div className="p-3.5 rounded-2xl bg-indigo-50 dark:bg-indigo-950/20 border border-indigo-200 dark:border-indigo-900/60 space-y-1">
                  <span className="text-[10px] font-bold uppercase text-indigo-600 tracking-wider">
                    Completeness Score
                  </span>
                  <div className="text-xl font-black font-mono text-indigo-700 dark:text-indigo-400">
                    {auditData.completenessPercentage}%
                  </div>
                  <div className="w-full h-1.5 bg-indigo-200 dark:bg-indigo-950 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-indigo-600 rounded-full"
                      style={{ width: `${auditData.completenessPercentage}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Expansion Recommendation Banner */}
              <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <span className="font-bold block text-sm">Curriculum Gap Recommendation</span>
                  <p className="leading-relaxed">{auditData.expansionRecommendation}</p>
                </div>
              </div>

              {/* Filter Controls Row */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1 border-t border-slate-100 dark:border-slate-800">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-xs font-bold text-slate-500 mr-1 flex items-center gap-1">
                    <Filter className="w-3.5 h-3.5" />
                    Category:
                  </span>
                  {[
                    { id: 'all', label: 'All Dimensions' },
                    { id: 'fundamentals', label: 'Foundational' },
                    { id: 'mechanism', label: 'Mechanisms' },
                    { id: 'formulation', label: 'Formulation' },
                    { id: 'analytical', label: 'Analytical/QC' },
                    { id: 'clinical', label: 'Clinical/Safety' },
                    { id: 'regulatory', label: 'Regulatory' },
                  ].map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setFilterCategory(cat.id)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                        filterCategory === cat.id
                          ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>

                <label className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-300 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={filterMissingOnly}
                    onChange={(e) => setFilterMissingOnly(e.target.checked)}
                    className="w-4 h-4 text-emerald-600 rounded border-slate-300 focus:ring-emerald-500"
                  />
                  <span>Show Missing Sub-Sections Only ({auditData.missingCount})</span>
                </label>
              </div>

              {/* Missing Sub-sections Grid */}
              <div className="space-y-3">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  {filterMissingOnly ? 'Missing Content Sub-Sections' : 'All Curricular Sub-Sections'} ({visibleSections.length})
                </div>

                {visibleSections.length === 0 ? (
                  <div className="p-8 text-center bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-2">
                    <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto" />
                    <div className="text-xs font-bold text-slate-800 dark:text-slate-200">
                      No missing sub-sections found for this category filter.
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {visibleSections.map((sub) => {
                      const isExpanding = expandingKey === sub.sectionKey;
                      return (
                        <div
                          key={sub.sectionKey}
                          className={`p-4 rounded-2xl border transition flex flex-col justify-between gap-3 ${
                            sub.isPresent
                              ? 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800'
                              : 'bg-rose-50/40 dark:bg-rose-950/20 border-rose-200 dark:border-rose-900/60'
                          }`}
                        >
                          <div className="space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                {sub.isPresent ? (
                                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                                ) : (
                                  <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0" />
                                )}
                                <h5 className="text-xs font-bold text-slate-900 dark:text-slate-100 line-clamp-1">
                                  {sub.sectionName}
                                </h5>
                              </div>

                              <div className="flex items-center gap-1.5 shrink-0">
                                <span className={`text-[9px] font-bold uppercase px-1.5 py-0.5 rounded ${
                                  sub.priority === 'critical'
                                    ? 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300'
                                    : sub.priority === 'high'
                                    ? 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300'
                                    : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                                }`}>
                                  {sub.priority}
                                </span>
                                <span className="text-[10px] font-semibold text-slate-400 capitalize">
                                  {sub.category}
                                </span>
                              </div>
                            </div>

                            <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                              {sub.description}
                            </p>

                            <div className="bg-slate-50 dark:bg-slate-800/80 rounded-xl p-2.5 border border-slate-100 dark:border-slate-700/60 text-[10px] text-slate-500 dark:text-slate-400 font-mono">
                              <span className="font-bold text-slate-700 dark:text-slate-200">Expansion Blueprint:</span>{' '}
                              {sub.expansionWorkflow}
                            </div>
                          </div>

                          <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
                            <span className={`text-[10px] font-bold uppercase ${
                              sub.isPresent ? 'text-emerald-600' : 'text-rose-600'
                            }`}>
                              {sub.isPresent ? 'Documented' : 'Missing Content Gap'}
                            </span>

                            <button
                              type="button"
                              onClick={() => handleExpandSubsection(sub.sectionKey, sub.sectionName)}
                              disabled={isExpanding}
                              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer shadow-xs ${
                                sub.isPresent
                                  ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-200'
                                  : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                              }`}
                            >
                              <Sparkles className={`w-3.5 h-3.5 ${isExpanding ? 'animate-spin' : ''}`} />
                              <span>{isExpanding ? 'Synthesizing...' : sub.isPresent ? 'Re-synthesize' : 'Expand Sub-Section'}</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Synthesized Monograph Section Preview (if generated) */}
              {expandedResult && (
                <div className="p-5 rounded-2xl bg-slate-900 border border-indigo-500/40 text-white space-y-4 animate-fade-in shadow-xl">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-800">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400 bg-emerald-950 px-2 py-0.5 rounded border border-emerald-800">
                          Live Synthesized Monograph Output
                        </span>
                        <span className="text-xs text-indigo-300 font-mono">
                          Level {expandedResult.targetDepth === 'basic' ? '1' : expandedResult.targetDepth === 'detailed' ? '2' : '3'} ({expandedResult.targetDepth})
                        </span>
                      </div>
                      <h4 className="text-base font-bold text-white">
                        {expandedResult.sectionName}
                      </h4>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleCopyContent}
                        className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-300 flex items-center gap-1.5 cursor-pointer border border-slate-700"
                      >
                        {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copied ? 'Copied!' : 'Copy Monograph'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setExpandedResult(null)}
                        className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="bg-slate-950/80 rounded-xl p-4 border border-slate-800 text-xs text-slate-200 leading-relaxed whitespace-pre-line font-sans">
                    {expandedResult.content}
                  </div>

                  {/* Scientific Citations */}
                  {expandedResult.references && expandedResult.references.length > 0 && (
                    <div className="p-3 rounded-xl bg-slate-800/60 border border-slate-700 text-xs space-y-1.5">
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                        <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                        Official Pharmacopoeial References
                      </span>
                      {expandedResult.references.map((ref, idx) => (
                        <div key={idx} className="text-[11px] text-slate-300">
                          [{idx + 1}] <strong>{ref.title}</strong> — {ref.journalOrOrg} ({ref.publicationYear})
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </>
          ) : (
            <div className="py-12 text-center text-slate-500 text-xs">
              Unable to load topic audit records.
            </div>
          )}
        </div>

        {/* Modal Bottom Footer Actions */}
        <div className="p-4 sm:p-5 bg-slate-50 dark:bg-slate-800/80 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div className="text-xs text-slate-500 dark:text-slate-400 hidden sm:block">
            Target Topic: <strong className="text-slate-800 dark:text-slate-200">{topicTitle}</strong>
          </div>

          <div className="flex items-center gap-2 ml-auto">
            {onOpenInNotes && (
              <button
                type="button"
                onClick={() => onOpenInNotes(topicTitle)}
                className="px-4 py-2 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 text-indigo-700 dark:text-indigo-300 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer border border-indigo-200 dark:border-indigo-800"
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>Open in Pharmacy Notes Generator</span>
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-white text-white dark:text-slate-900 text-xs font-bold transition cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
