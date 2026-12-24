import React, { useState } from 'react';
import {
  ArrowLeftRight,
  Check,
  HelpCircle,
  Loader2,
  RotateCcw,
  Sparkles,
  Wand2,
} from 'lucide-react';
import type { NaturalWritingMode, RxDocument } from '../../types/writingStudioTypes';
import { NATURAL_WRITING_MODES_META } from '../../data/writingStudioCatalog';
import { WritingStudioClientService } from '../../services/writingStudioFirestoreService';
import { countWordsFromText } from '../../utils/citationFormatter';

interface WritingAIAssistantPanelProps {
  activeDocument: RxDocument | null;
  activeSectionId?: string;
  onUpdateDocument: (updated: RxDocument) => void;
  onSaveBackupSnapshot?: (label: string) => Promise<void>;
}

export const WritingAIAssistantPanel: React.FC<WritingAIAssistantPanelProps> = ({
  activeDocument,
  activeSectionId,
  onUpdateDocument,
  onSaveBackupSnapshot,
}) => {
  const [selectedTool, setSelectedTool] = useState<'natural' | 'compose' | 'qa'>('natural');
  const [naturalMode, setNaturalMode] = useState<NaturalWritingMode>('natural-human-flow');
  const [composeAction, setComposeAction] = useState<
    'auto-write' | 'continue' | 'paraphrase' | 'grammar' | 'expand' | 'shorten' | 'abstract' | 'conclusion'
  >('auto-write');
  const [targetSecId, setTargetSecId] = useState<string>(
    activeSectionId || activeDocument?.sections[0]?.id || ''
  );
  const [inputText, setInputText] = useState<string>(
    activeDocument?.sections.find((s) => s.id === (activeSectionId || activeDocument?.sections[0]?.id))?.content || ''
  );
  const [qaQuestion, setQaQuestion] = useState('');

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [suggestion, setSuggestion] = useState<{
    original: string;
    suggested: string;
    changesSummary: string[];
    modelUsed: string;
    fallbackUsed?: boolean;
  } | null>(null);

  const [qaResponse, setQaResponse] = useState<{
    answer: string;
    directFindings: string[];
    authorInterpretations: string[];
    missingEvidence: string[];
    modelUsed: string;
  } | null>(null);

  const targetSection =
    activeDocument?.sections.find((s) => s.id === targetSecId) || activeDocument?.sections[0];

  const handleSyncSectionText = (secId: string) => {
    setTargetSecId(secId);
    const sec = activeDocument?.sections.find((s) => s.id === secId);
    setInputText(sec?.content || '');
    setSuggestion(null);
  };

  const handleRunTransform = async (modeType: 'natural' | 'compose') => {
    setLoading(true);
    setErrorMsg(null);
    setSuggestion(null);
    try {
      const actionToRun = modeType === 'natural' ? 'natural-writing' : composeAction;
      const attachedSources = (activeDocument?.references || []).slice(0, 6).map((r) => ({
        title: r.title,
        pmid: r.pmid,
        doi: r.doi,
        abstract: r.abstract,
      }));
      const res = await WritingStudioClientService.runAIAction({
        action: actionToRun,
        documentId: activeDocument?.id,
        documentType: activeDocument?.docType,
        title: activeDocument?.title,
        sectionTitle: targetSection?.title || 'Manuscript Section',
        text: inputText,
        mode: naturalMode,
        languageLevel: activeDocument?.languageLevel || 'advanced',
        sources: attachedSources,
      });

      const suggestedText = String(res.result?.rewrittenText || res.result?.generatedText || '');
      if (!suggestedText.trim()) throw new Error('Gemini returned empty text.');
      setSuggestion({
        original: inputText,
        suggested: suggestedText,
        changesSummary: Array.isArray(res.result?.changesSummary) ? res.result.changesSummary : [],
        modelUsed: res.modelUsed,
        fallbackUsed: res.fallbackUsed,
      });
    } catch (err: any) {
      setErrorMsg(err?.message || 'AI Writing request failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleAcceptSuggestion = async () => {
    if (!suggestion || !activeDocument || !targetSection) return;
    if (onSaveBackupSnapshot) {
      await onSaveBackupSnapshot(`Before AI Edit (${targetSection.title})`);
    }
    const updatedSections = activeDocument.sections.map((s) =>
      s.id === targetSection.id
        ? {
            ...s,
            content: suggestion.suggested,
            htmlContent: `<p>${suggestion.suggested.replace(/\n{2,}/g, '</p><p>').replace(/\n/g, '<br/>')}</p>`,
            wordCount: countWordsFromText(suggestion.suggested),
            originType: s.originType === 'verified-source' ? ('verified-source' as const) : ('ai-draft' as const),
          }
        : s
    );
    onUpdateDocument({
      ...activeDocument,
      sections: updatedSections,
      updatedAt: new Date().toISOString(),
    });
    setInputText(suggestion.suggested);
    setSuggestion(null);
  };

  const handleRunQA = async () => {
    if (!qaQuestion.trim()) return;
    setLoading(true);
    setErrorMsg(null);
    setQaResponse(null);
    try {
      const fullText = (activeDocument?.sections || [])
        .map((s) => `## ${s.title}\n${s.content}`)
        .join('\n\n');
      const attachedSources = (activeDocument?.references || []).map((r) => ({
        title: r.title,
        pmid: r.pmid,
        doi: r.doi,
        abstract: r.abstract,
      }));
      const res = await WritingStudioClientService.runAIAction({
        action: 'document-qa',
        documentId: activeDocument?.id,
        title: activeDocument?.title,
        text: fullText || inputText,
        question: qaQuestion.trim(),
        sources: attachedSources,
      });
      setQaResponse({
        answer: String(res.result?.answer || ''),
        directFindings: Array.isArray(res.result?.directFindings) ? res.result.directFindings : [],
        authorInterpretations: Array.isArray(res.result?.authorInterpretations)
          ? res.result.authorInterpretations
          : [],
        missingEvidence: Array.isArray(res.result?.missingEvidence) ? res.result.missingEvidence : [],
        modelUsed: res.modelUsed,
      });
    } catch (err: any) {
      setErrorMsg(err?.message || 'Document Q&A failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5 pb-12">
      <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 font-serif flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-blue-600" />
            <span>AI Writing Assistant, Natural Flow & Grounded Q&A</span>
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Refine readability, flow, and scholarly phrasing with side-by-side comparison — preserving facts, citations, and revision safety.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'natural', label: 'Natural Writing (7 Modes)' },
            { id: 'compose', label: 'Compose / Paraphrase / Grammar' },
            { id: 'qa', label: 'Document & Source Q&A' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSelectedTool(t.id as any)}
              className={`px-3 py-2 rounded-xl text-xs font-semibold border cursor-pointer ${
                selectedTool === t.id
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {activeDocument && (
        <div className="bg-white rounded-xl px-4 py-3 border border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-slate-700">Target Section:</span>
            <select
              aria-label="Target manuscript section"
              value={targetSecId}
              onChange={(e) => handleSyncSectionText(e.target.value)}
              className="px-3 py-1.5 border border-slate-200 rounded-lg bg-white font-medium"
            >
              {activeDocument.sections.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title} ({s.wordCount || 0}w)
                </option>
              ))}
            </select>
          </div>
          <span className="text-slate-500">
            Attached Sources: <strong>{activeDocument.references?.length || 0}</strong> (grounded during drafting)
          </span>
        </div>
      )}

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">{errorMsg}</div>
      )}

      {selectedTool !== 'qa' ? (
        <div className="space-y-4">
          {/* Controls */}
          <div className="bg-white rounded-2xl p-5 border border-slate-200 space-y-4">
            {selectedTool === 'natural' ? (
              <div className="space-y-2">
                <div className="text-xs font-bold text-slate-800">
                  Select Readability & Natural Writing Mode (Improves clarity & cadence without AI-detector bypass claims)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                  {NATURAL_WRITING_MODES_META.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setNaturalMode(m.id)}
                      className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
                        naturalMode === m.id
                          ? 'border-blue-600 bg-blue-50/70 text-blue-950'
                          : 'border-slate-200 hover:border-slate-300 text-slate-700'
                      }`}
                    >
                      <div className="text-xs font-bold">{m.label}</div>
                      <div className="text-[11px] text-slate-500 mt-0.5 line-clamp-2">{m.description}</div>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
                {[
                  { id: 'auto-write', label: 'Auto Write Section' },
                  { id: 'continue', label: 'Continue Draft' },
                  { id: 'paraphrase', label: 'Paraphrase' },
                  { id: 'grammar', label: 'Grammar & Proofread' },
                  { id: 'expand', label: 'Expand Depth' },
                  { id: 'shorten', label: 'Condense / Shorten' },
                  { id: 'abstract', label: 'Generate Abstract' },
                  { id: 'conclusion', label: 'Generate Conclusion' },
                ].map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => setComposeAction(a.id as any)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer ${
                      composeAction === a.id
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {a.label}
                  </button>
                ))}
              </div>
            )}

            <textarea
              rows={7}
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder="Paste text or edit the selected section text to refine or expand..."
              className="w-full p-3.5 text-xs border border-slate-200 rounded-xl font-serif leading-relaxed focus:outline-hidden focus:border-blue-500"
            />

            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-500 tabular-nums">{countWordsFromText(inputText)} words in input</span>
              <button
                type="button"
                disabled={loading}
                onClick={() => handleRunTransform(selectedTool === 'natural' ? 'natural' : 'compose')}
                className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Wand2 className="w-4 h-4" />}
                <span>{selectedTool === 'natural' ? 'Refine Writing Style' : `Run ${composeAction}`}</span>
              </button>
            </div>
          </div>

          {/* Side-by-Side Diff & Selective Accept */}
          {suggestion && (
            <div className="bg-white rounded-2xl p-5 border border-blue-300 shadow-xs space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <div className="text-xs font-bold text-blue-700 flex items-center gap-1.5">
                    <ArrowLeftRight className="w-4 h-4" />
                    Side-by-Side Comparison ({suggestion.modelUsed})
                  </div>
                  {suggestion.changesSummary.length > 0 && (
                    <p className="text-[11px] text-slate-600 mt-0.5">
                      {suggestion.changesSummary.join(' · ')}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSuggestion(null)}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 text-slate-700 text-xs font-semibold cursor-pointer"
                  >
                    Reject
                  </button>
                  <button
                    type="button"
                    onClick={handleAcceptSuggestion}
                    className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                    Accept & Apply to Section
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                  <div className="font-bold text-slate-600">Original Text</div>
                  <p className="whitespace-pre-wrap text-slate-700 font-serif leading-relaxed">
                    {suggestion.original || '(Empty section)'}
                  </p>
                </div>
                <div className="p-3.5 rounded-xl bg-emerald-50/40 border border-emerald-200 space-y-1.5">
                  <div className="font-bold text-emerald-800">Suggested Revision (Editable Before Apply)</div>
                  <textarea
                    rows={10}
                    value={suggestion.suggested}
                    onChange={(e) => setSuggestion({ ...suggestion, suggested: e.target.value })}
                    className="w-full p-2 text-xs bg-white border border-emerald-200 rounded-lg font-serif leading-relaxed"
                  />
                </div>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="bg-white rounded-2xl p-5 border border-slate-200 space-y-4">
          <div className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
            <HelpCircle className="w-4 h-4 text-blue-600" />
            Ask a Grounded Question About Your Manuscript & Attached Papers
          </div>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={qaQuestion}
              onChange={(e) => setQaQuestion(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleRunQA();
              }}
              placeholder="e.g. Which claims in our Introduction still lack a verified reference?"
              className="flex-1 px-3 py-2 text-xs border border-slate-200 rounded-xl"
            />
            <button
              type="button"
              disabled={loading}
              onClick={handleRunQA}
              className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
              Analyze & Answer
            </button>
          </div>

          {qaResponse && (
            <div className="space-y-3 pt-2 text-xs">
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                <div className="font-bold text-slate-900">Grounded Answer ({qaResponse.modelUsed})</div>
                <p className="text-slate-700 whitespace-pre-wrap leading-relaxed">{qaResponse.answer}</p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
                  <div className="font-bold text-emerald-900 mb-1">Direct Source Findings</div>
                  <ul className="list-disc pl-4 space-y-1 text-emerald-800">
                    {qaResponse.directFindings.length ? qaResponse.directFindings.map((x, i) => <li key={i}>{x}</li>) : <li>None cited directly</li>}
                  </ul>
                </div>
                <div className="p-3 rounded-xl bg-blue-50 border border-blue-200">
                  <div className="font-bold text-blue-900 mb-1">Author Interpretations / Suggestions</div>
                  <ul className="list-disc pl-4 space-y-1 text-blue-800">
                    {qaResponse.authorInterpretations.length ? qaResponse.authorInterpretations.map((x, i) => <li key={i}>{x}</li>) : <li>None noted</li>}
                  </ul>
                </div>
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200">
                  <div className="font-bold text-amber-900 mb-1">Missing / Unverified Evidence</div>
                  <ul className="list-disc pl-4 space-y-1 text-amber-800">
                    {qaResponse.missingEvidence.length ? qaResponse.missingEvidence.map((x, i) => <li key={i}>{x}</li>) : <li>No critical gaps detected</li>}
                  </ul>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
