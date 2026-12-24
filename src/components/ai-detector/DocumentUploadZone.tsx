import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  CheckSquare,
  Eraser,
  FileCheck2,
  FileCode2,
  FileText,
  Layers,
  Loader2,
  Shield,
  Sparkles,
  Square,
  Upload,
} from 'lucide-react';
import type {
  AIDetectorAdminConfig,
  DetectorInputSource,
  DocumentAnalysisMode,
  DocumentAnalysisRequest,
  DocumentExtractionResult,
} from '../../types/aiDetectorTypes';
import type { RxDocument } from '../../types/writingStudioTypes';
import {
  DETECTOR_DOCUMENT_CATEGORIES,
  SAMPLE_DEMO_MANUSCRIPT,
} from '../../data/aiDetectorPresets';
import { AIDetectorService } from '../../services/aiDetectorService';

interface DocumentUploadZoneProps {
  onProceedToCostOrAnalyze: (req: DocumentAnalysisRequest) => void;
  isAnalyzing: boolean;
  config: AIDetectorAdminConfig;
  activeStudioDocument?: RxDocument | null;
}

function countWordsAndChars(text: string): { words: number; chars: number; pages: number } {
  const words = (text.match(/[A-Za-z0-9\u00C0-\u024F'-]+/g) || []).length;
  return {
    words,
    chars: text.length,
    pages: Math.max(1, Math.ceil(words / 300)),
  };
}

export const DocumentUploadZone: React.FC<DocumentUploadZoneProps> = ({
  onProceedToCostOrAnalyze,
  isAnalyzing,
  config,
  activeStudioDocument,
}) => {
  const [inputTab, setInputTab] = useState<'paste' | 'upload'>('paste');
  const [selectedMode, setSelectedMode] = useState<DocumentAnalysisMode>('research-paper');
  const [inputSource, setInputSource] = useState<DetectorInputSource>('paste');

  // Paste state
  const [customTitle, setCustomTitle] = useState<string>('Untitled_Manuscript_Draft.txt');
  const [pastedText, setPastedText] = useState<string>('');

  // Upload extraction state
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [isExtracting, setIsExtracting] = useState<boolean>(false);
  const [extractionError, setExtractionError] = useState<string | null>(null);
  const [extractionResult, setExtractionResult] = useState<DocumentExtractionResult | null>(null);
  const [selectedChunkIds, setSelectedChunkIds] = useState<string[]>([]);
  const [analyzeSelectedOnly, setAnalyzeSelectedOnly] = useState<boolean>(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleLoadSample = () => {
    setInputTab('paste');
    setInputSource('paste');
    setCustomTitle(SAMPLE_DEMO_MANUSCRIPT.title);
    setSelectedMode(SAMPLE_DEMO_MANUSCRIPT.category);
    setPastedText(SAMPLE_DEMO_MANUSCRIPT.text);
  };

  const handleImportStudioDoc = () => {
    if (!activeStudioDocument) return;
    const combinedText = (activeStudioDocument.sections || [])
      .map((s) => `${s.title}\n${(s.content || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()}`)
      .filter((s) => s.trim().length > 0)
      .join('\n\n');

    setInputTab('paste');
    setInputSource('writing-studio');
    setCustomTitle(`${activeStudioDocument.title}.txt`);
    setPastedText(combinedText || activeStudioDocument.rawMarkdownContent || '');
  };

  const handleClearPaste = () => {
    setPastedText('');
    setInputSource('paste');
  };

  const handleFileSelected = async (file: File) => {
    setUploadedFile(file);
    setIsExtracting(true);
    setExtractionError(null);
    setExtractionResult(null);
    setAnalyzeSelectedOnly(false);

    try {
      const result = await AIDetectorService.extractDocument(file);
      setExtractionResult(result);
      setSelectedChunkIds(result.chunks.map((c) => c.id));
      setInputSource('upload');
    } catch (err: any) {
      setExtractionError(err?.message || 'Could not extract readable text from the selected file.');
    } finally {
      setIsExtracting(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileSelected(e.dataTransfer.files[0]);
    }
  };

  const toggleChunk = (chunkId: string) => {
    setSelectedChunkIds((prev) =>
      prev.includes(chunkId) ? prev.filter((id) => id !== chunkId) : [...prev, chunkId]
    );
  };

  const activeUploadText = useMemo(() => {
    if (!extractionResult) return '';
    if (!analyzeSelectedOnly || selectedChunkIds.length === 0) {
      return extractionResult.fullText;
    }
    return extractionResult.chunks
      .filter((c) => selectedChunkIds.includes(c.id))
      .map((c) => `${c.label}\n${c.text}`)
      .join('\n\n');
  }, [extractionResult, analyzeSelectedOnly, selectedChunkIds]);

  const pasteCounts = useMemo(() => countWordsAndChars(pastedText), [pastedText]);
  const uploadCounts = useMemo(() => countWordsAndChars(activeUploadText), [activeUploadText]);

  const activeText = inputTab === 'paste' ? pastedText : activeUploadText;
  const activeStats = inputTab === 'paste' ? pasteCounts : uploadCounts;

  const minWords = config.minWordCount || 50;
  const recWords = config.recommendedWordCount || 250;
  const maxWords = config.maxTextLengthWords || 50000;

  const meetsMinimumText = activeText.trim().length >= 10 && activeStats.words >= 1;
  const isBelowRecommendedMin = activeStats.words > 0 && activeStats.words < minWords;
  const isBelowRecommendedSample = activeStats.words >= minWords && activeStats.words < recWords;
  const exceedsMaxWords = activeStats.words > maxWords;

  const handleStartAnalysis = () => {
    if (!meetsMinimumText || exceedsMaxWords) return;

    const selectedChunkLabels =
      inputTab === 'upload' && analyzeSelectedOnly && extractionResult
        ? extractionResult.chunks
            .filter((c) => selectedChunkIds.includes(c.id))
            .map((c) => c.label)
        : undefined;

    const req: DocumentAnalysisRequest = {
      documentId: inputSource === 'writing-studio' ? activeStudioDocument?.id : undefined,
      inputSource: inputTab === 'upload' ? 'upload' : inputSource,
      documentName:
        inputTab === 'upload'
          ? extractionResult?.documentName || uploadedFile?.name || 'Uploaded_Document'
          : customTitle.trim() || 'Untitled_Manuscript.txt',
      fileType:
        inputTab === 'upload'
          ? extractionResult?.fileType || uploadedFile?.type || 'application/octet-stream'
          : 'text/plain',
      fileSizeBytes:
        inputTab === 'upload'
          ? extractionResult?.fileSizeBytes || uploadedFile?.size || 0
          : new Blob([pastedText]).size,
      pageCount: inputTab === 'upload' ? extractionResult?.pageCount || activeStats.pages : activeStats.pages,
      wordCount: activeStats.words,
      extractedText: activeText,
      isOcrExtracted: inputTab === 'upload' ? Boolean(extractionResult?.isOcrExtracted) : false,
      extractionStatus: inputTab === 'upload' ? extractionResult?.extractionStatus || 'complete' : 'complete',
      coverageNote:
        inputTab === 'upload' && extractionResult?.warnings?.length
          ? extractionResult.warnings.join(' ')
          : undefined,
      selectedSectionsOnly: inputTab === 'upload' ? analyzeSelectedOnly : false,
      analyzedSectionLabels: selectedChunkLabels,
      analysisMode: selectedMode,
    };

    onProceedToCostOrAnalyze(req);
  };

  return (
    <div className="space-y-6">
      {/* Option Switcher + Quick Tools */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-2.5 rounded-2xl border border-slate-200">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setInputTab('paste')}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition flex items-center gap-2 cursor-pointer ${
              inputTab === 'paste'
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            Option A: Paste Text
          </button>

          <button
            type="button"
            onClick={() => setInputTab('upload')}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition flex items-center gap-2 cursor-pointer ${
              inputTab === 'upload'
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <Upload className="w-3.5 h-3.5" />
            Option B: Upload Document (PDF, DOCX, TXT, MD)
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {activeStudioDocument && (
            <button
              type="button"
              onClick={handleImportStudioDoc}
              className="px-3 py-1.5 rounded-lg border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-800 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5" />
              Import Active Studio Manuscript
            </button>
          )}
          <button
            type="button"
            onClick={handleLoadSample}
            className="px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-teal-600" />
            Load Sample Manuscript
          </button>
        </div>
      </div>

      {/* OPTION A: PASTE TEXT */}
      {inputTab === 'paste' && (
        <div className="bg-white p-5 rounded-2xl border border-slate-200 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="detector-doc-title" className="text-xs font-semibold text-slate-700">
              Document Title
            </label>
            <div className="flex items-center gap-3 text-xs text-slate-500 font-mono tabular-nums">
              <span>{pasteCounts.words.toLocaleString()} words</span>
              <span>•</span>
              <span>{pasteCounts.chars.toLocaleString()} chars</span>
              <span>•</span>
              <span>~{pasteCounts.pages} page(s)</span>
            </div>
          </div>

          <input
            id="detector-doc-title"
            type="text"
            value={customTitle}
            onChange={(e) => setCustomTitle(e.target.value)}
            placeholder="e.g. Liposomal_Formulation_Draft.txt"
            className="w-full text-xs font-medium px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-hidden focus:border-teal-600 bg-slate-50"
          />

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor="detector-paste-area" className="text-xs font-semibold text-slate-700">
                Manuscript or Passage Text
              </label>
              {pastedText && (
                <button
                  type="button"
                  onClick={handleClearPaste}
                  className="text-xs font-medium text-slate-500 hover:text-rose-600 flex items-center gap-1 cursor-pointer"
                >
                  <Eraser className="w-3.5 h-3.5" />
                  Clear Text
                </button>
              )}
            </div>

            <textarea
              id="detector-paste-area"
              value={pastedText}
              onChange={(e) => {
                setPastedText(e.target.value);
                if (inputSource !== 'writing-studio') setInputSource('paste');
              }}
              rows={11}
              placeholder={`Paste your manuscript, assignment, notes, or section text here. Minimum ${minWords} words (${recWords}+ words recommended for multi-section reliability)...`}
              className="w-full text-xs font-mono p-4 rounded-xl border border-slate-200 focus:outline-hidden focus:border-teal-600 bg-slate-50/70 leading-relaxed resize-y"
            />
          </div>

          {/* Length requirement bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
            <div className="text-slate-600">
              Minimum required: <strong className="font-mono tabular-nums">{minWords}</strong> words • Recommended:{' '}
              <strong className="font-mono tabular-nums">{recWords}+</strong> words • Max:{' '}
              <strong className="font-mono tabular-nums">{maxWords.toLocaleString()}</strong> words
            </div>
            {isBelowRecommendedMin && (
              <span className="text-amber-700 font-medium">
                Below {minWords} words — analysis proceeds with a short-text limitation notice.
              </span>
            )}
            {isBelowRecommendedSample && (
              <span className="text-slate-600 font-medium">
                Under {recWords} words — add more context for multi-section consistency comparison.
              </span>
            )}
            {exceedsMaxWords && (
              <span className="text-rose-700 font-semibold">
                Exceeds configured limit of {maxWords.toLocaleString()} words.
              </span>
            )}
          </div>
        </div>
      )}

      {/* OPTION B: REAL DOCUMENT UPLOAD */}
      {inputTab === 'upload' && (
        <div className="space-y-4">
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`border-2 border-dashed rounded-2xl p-8 text-center cursor-pointer transition ${
              uploadedFile
                ? 'border-teal-500/60 bg-teal-50/30'
                : 'border-slate-300 hover:border-teal-600 bg-white hover:bg-slate-50'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.docx,.txt,.md,.markdown"
              onChange={(e) => {
                if (e.target.files?.[0]) handleFileSelected(e.target.files[0]);
              }}
              className="hidden"
            />

            <div className="max-w-md mx-auto space-y-2.5">
              <div className="w-12 h-12 mx-auto rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center border border-slate-200">
                {isExtracting ? (
                  <Loader2 className="w-5 h-5 animate-spin text-teal-600" />
                ) : extractionResult ? (
                  <FileCheck2 className="w-5 h-5 text-teal-600" />
                ) : (
                  <Upload className="w-5 h-5 text-slate-600" />
                )}
              </div>
              <h3 className="text-sm font-bold text-slate-900">
                {isExtracting
                  ? 'Extracting readable text from document...'
                  : uploadedFile
                  ? uploadedFile.name
                  : 'Drop a PDF, DOCX, TXT, or Markdown file'}
              </h3>
              <p className="text-xs text-slate-500">
                Supported formats: {config.supportedFileTypes.map((t) => `.${t}`).join(', ')} • Max{' '}
                {Math.round((config.maxFileSizeBytes || 15 * 1024 * 1024) / (1024 * 1024))} MB • Max{' '}
                {config.maxPages} pages
              </p>
              {!uploadedFile && !isExtracting && (
                <span className="inline-block mt-1 px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold">
                  Select File
                </span>
              )}
            </div>
          </div>

          {extractionError && (
            <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 text-xs flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <div className="font-semibold">Document Extraction Error</div>
                <p>{extractionError}</p>
              </div>
            </div>
          )}

          {extractionResult && (
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3">
                <div>
                  <div className="text-xs font-semibold text-slate-500">
                    Extraction Status:{' '}
                    <span
                      className={
                        extractionResult.extractionStatus === 'complete'
                          ? 'text-emerald-700 font-bold'
                          : 'text-amber-700 font-bold'
                      }
                    >
                      {extractionResult.extractionStatus.toUpperCase()} ({extractionResult.extractionMethod})
                    </span>
                  </div>
                  <h4 className="text-sm font-bold text-slate-900 mt-0.5">{extractionResult.documentName}</h4>
                </div>
                <div className="grid grid-cols-3 gap-4 text-xs font-mono tabular-nums">
                  <div>
                    <div className="text-slate-400 text-[11px]">Pages</div>
                    <div className="font-bold text-slate-900">{extractionResult.pageCount}</div>
                  </div>
                  <div>
                    <div className="text-slate-400 text-[11px]">Extracted Words</div>
                    <div className="font-bold text-slate-900">{activeStats.words.toLocaleString()}</div>
                  </div>
                  <div>
                    <div className="text-slate-400 text-[11px]">Size</div>
                    <div className="font-bold text-slate-900">
                      {(extractionResult.fileSizeBytes / 1024).toFixed(1)} KB
                    </div>
                  </div>
                </div>
              </div>

              {extractionResult.warnings.length > 0 && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs space-y-1">
                  {extractionResult.warnings.map((w, i) => (
                    <div key={i} className="flex items-start gap-2">
                      <AlertCircle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                      <span>{w}</span>
                    </div>
                  ))}
                </div>
              )}

              {/* Chunk / Page / Section Selector */}
              {extractionResult.chunks.length > 1 && (
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                      <Layers className="w-3.5 h-3.5 text-slate-500" />
                      Extracted Sections / Pages ({extractionResult.chunks.length})
                    </span>
                    <div className="flex items-center gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => {
                          setAnalyzeSelectedOnly(false);
                          setSelectedChunkIds(extractionResult.chunks.map((c) => c.id));
                        }}
                        className={`px-2.5 py-1 rounded-lg border font-medium cursor-pointer ${
                          !analyzeSelectedOnly
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-white text-slate-600 border-slate-200'
                        }`}
                      >
                        Analyze Entire Document
                      </button>
                      <button
                        type="button"
                        onClick={() => setAnalyzeSelectedOnly(true)}
                        className={`px-2.5 py-1 rounded-lg border font-medium cursor-pointer ${
                          analyzeSelectedOnly
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-white text-slate-600 border-slate-200'
                        }`}
                      >
                        Analyze Selected Sections
                      </button>
                    </div>
                  </div>

                  {analyzeSelectedOnly && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-44 overflow-y-auto p-1">
                      {extractionResult.chunks.map((chunk) => {
                        const checked = selectedChunkIds.includes(chunk.id);
                        return (
                          <button
                            key={chunk.id}
                            type="button"
                            onClick={() => toggleChunk(chunk.id)}
                            className={`flex items-center justify-between gap-2 p-2.5 rounded-lg border text-left text-xs cursor-pointer ${
                              checked
                                ? 'border-teal-600 bg-teal-50/50 text-slate-900'
                                : 'border-slate-200 bg-slate-50 text-slate-500'
                            }`}
                          >
                            <span className="flex items-center gap-1.5 truncate font-medium">
                              {checked ? (
                                <CheckSquare className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                              ) : (
                                <Square className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                              )}
                              <span className="truncate">{chunk.label}</span>
                            </span>
                            <span className="font-mono text-[11px] shrink-0">{chunk.wordCount}w</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* Real Extracted Preview */}
              <div className="space-y-1">
                <div className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                  <FileCode2 className="w-3.5 h-3.5 text-slate-500" />
                  Extracted Text Preview
                </div>
                <pre className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-[11px] font-mono text-slate-700 whitespace-pre-wrap max-h-48 overflow-y-auto leading-relaxed">
                  {activeUploadText.slice(0, 2200)}
                  {activeUploadText.length > 2200 ? '\n\n... [Preview truncated; full extracted text will be analyzed]' : ''}
                </pre>
              </div>
            </div>
          )}
        </div>
      )}

      {/* DOCUMENT CATEGORY SELECTOR */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-sm font-bold text-slate-900">Document Category & Context Tolerance</h4>
          <span className="text-xs text-slate-500">
            Mitigates false positives in specialized technical and heavily cited genres
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {DETECTOR_DOCUMENT_CATEGORIES.map((cat) => {
            const isSelected = selectedMode === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedMode(cat.id)}
                className={`text-left p-3.5 rounded-xl border transition cursor-pointer space-y-1 ${
                  isSelected
                    ? 'border-slate-900 bg-slate-900 text-white'
                    : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-900'
                }`}
              >
                <div className="text-xs font-bold">{cat.label}</div>
                <p className={`text-[11px] leading-relaxed ${isSelected ? 'text-slate-300' : 'text-slate-500'}`}>
                  {cat.description}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* SUBMIT FOOTER */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-slate-900 p-5 rounded-2xl text-white">
        <div className="space-y-1">
          <div className="text-sm font-bold flex items-center gap-2">
            <Shield className="w-4 h-4 text-teal-400" />
            Privacy-Minimal Linguistic Analysis
          </div>
          <p className="text-xs text-slate-300">
            {meetsMinimumText
              ? `Prepared to analyze ${activeStats.words.toLocaleString()} words (${activeStats.chars.toLocaleString()} characters) in ${selectedMode} mode.`
              : 'Paste text or upload a supported PDF, DOCX, TXT, or Markdown document to begin.'}
          </p>
        </div>

        <button
          type="button"
          disabled={!meetsMinimumText || exceedsMaxWords || isAnalyzing || isExtracting}
          onClick={handleStartAnalysis}
          className={`px-5 py-2.5 rounded-xl font-semibold text-xs flex items-center gap-2 transition ${
            meetsMinimumText && !exceedsMaxWords && !isAnalyzing && !isExtracting
              ? 'bg-teal-500 hover:bg-teal-400 text-slate-950 cursor-pointer'
              : 'bg-slate-800 text-slate-500 cursor-not-allowed'
          }`}
        >
          {isAnalyzing ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Running Analysis...
            </>
          ) : (
            <>
              Analyze Writing Patterns
              <ArrowRight className="w-4 h-4" />
            </>
          )}
        </button>
      </div>
    </div>
  );
};
