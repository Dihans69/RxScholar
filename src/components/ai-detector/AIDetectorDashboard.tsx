import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  HelpCircle,
  History,
  Loader2,
  Scale,
  Search,
  ShieldCheck,
  Sliders,
  Sparkles,
  Upload,
} from 'lucide-react';
import { DocumentUploadZone } from './DocumentUploadZone';
import { AnalysisResultsView } from './AnalysisResultsView';
import { MyDetectionReportsHistory } from './MyDetectionReportsHistory';
import { AnalysisCostCalculatorModal } from './AnalysisCostCalculatorModal';
import { WritingImprovementModal } from './WritingImprovementModal';
import { DetectorLimitationsModal } from './DetectorLimitationsModal';
import { AdminAIDetectorManager } from './AdminAIDetectorManager';
import type {
  AIDetectorAdminConfig,
  DetectorProviderConfig,
  DocumentAnalysisReport,
  DocumentAnalysisRequest,
} from '../../types/aiDetectorTypes';
import type { RxDocument } from '../../types/writingStudioTypes';
import {
  AIDetectorService,
  type DetectorUsageSummary,
} from '../../services/aiDetectorService';
import {
  DEFAULT_AI_DETECTOR_CONFIG,
  MANDATORY_AI_DETECTOR_DISCLAIMER,
} from '../../data/aiDetectorPresets';

interface AIDetectorDashboardProps {
  activeStudioDocument?: RxDocument | null;
  onApplyImprovedToStudioDocument?: (improvedText: string) => void;
  hideInlineAdminTab?: boolean;
}

export const AIDetectorDashboard: React.FC<AIDetectorDashboardProps> = ({
  activeStudioDocument = null,
  onApplyImprovedToStudioDocument,
  hideInlineAdminTab = false,
}) => {
  const [activeTab, setActiveTab] = useState<
    'analyzer' | 'history' | 'comparison' | 'limitations' | 'admin'
  >('analyzer');

  const [bootLoading, setBootLoading] = useState<boolean>(true);
  const [config, setConfig] = useState<AIDetectorAdminConfig>(DEFAULT_AI_DETECTOR_CONFIG);
  const [usage, setUsage] = useState<DetectorUsageSummary | null>(null);
  const [providers, setProviders] = useState<Array<Partial<DetectorProviderConfig>>>([]);
  const [reports, setReports] = useState<DocumentAnalysisReport[]>([]);
  const [currentReport, setCurrentReport] = useState<DocumentAnalysisReport | null>(null);

  const [pendingRequest, setPendingRequest] = useState<DocumentAnalysisRequest | null>(null);
  const [isConfirmModalOpen, setIsConfirmModalOpen] = useState<boolean>(false);
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const [writingCoachSnippet, setWritingCoachSnippet] = useState<string | null>(null);
  const [showLimitationsModal, setShowLimitationsModal] = useState<boolean>(false);

  const loadWorkspace = useCallback(async () => {
    setBootLoading(true);
    setErrorBanner(null);
    try {
      const payload = await AIDetectorService.bootstrap();
      setConfig(payload.config);
      setUsage(payload.usage);
      setProviders(payload.providers || []);
      setReports(payload.reports || []);
    } catch (err: any) {
      setErrorBanner(err?.message || 'Unable to connect to AI Writing Detector service.');
    } finally {
      setBootLoading(false);
    }
  }, []);

  useEffect(() => {
    loadWorkspace();
  }, [loadWorkspace]);

  const calibratedProvider = providers.find(
    (p) =>
      p.providerType === 'ai-detector' &&
      p.isEnabled &&
      p.isCalibrated &&
      p.connectionStatus === 'connected'
  );

  const handleProceedToConfirm = (req: DocumentAnalysisRequest) => {
    setErrorBanner(null);
    setPendingRequest(req);
    setIsConfirmModalOpen(true);
  };

  const handleConfirmRunAnalysis = async (useAiObservations: boolean) => {
    if (!pendingRequest) return;
    setIsConfirmModalOpen(false);
    setIsAnalyzing(true);
    setErrorBanner(null);
    setActiveTab('analyzer');

    try {
      const report = await AIDetectorService.analyzeDocument({
        ...pendingRequest,
        useAiObservations,
      });
      setCurrentReport(report);
      const [updatedReports, updatedUsage] = await Promise.all([
        AIDetectorService.listReports(),
        AIDetectorService.getUsage(),
      ]);
      setReports(updatedReports);
      setUsage(updatedUsage);
    } catch (err: any) {
      setErrorBanner(err?.message || 'Analysis failed.');
    } finally {
      setIsAnalyzing(false);
      setPendingRequest(null);
    }
  };

  const handleOpenHistoryReport = async (rep: DocumentAnalysisReport) => {
    try {
      const fresh = await AIDetectorService.getReport(rep.id);
      setCurrentReport(fresh);
      setActiveTab('analyzer');
    } catch {
      setCurrentReport(rep);
      setActiveTab('analyzer');
    }
  };

  const handleDeleteReport = async (reportId: string) => {
    try {
      await AIDetectorService.deleteReport(reportId);
      setReports((prev) => prev.filter((r) => r.id !== reportId));
      if (currentReport?.id === reportId) {
        setCurrentReport(null);
      }
    } catch (err: any) {
      setErrorBanner(err?.message || 'Failed to delete report.');
    }
  };

  if (bootLoading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-16 text-center space-y-3">
        <Loader2 className="w-7 h-7 animate-spin text-teal-600 mx-auto" />
        <p className="text-xs text-slate-500">Loading AI Writing Detector &amp; quota policy...</p>
      </div>
    );
  }

  if (!config.isDetectorActive) {
    return (
      <div className="max-w-2xl mx-auto my-12 bg-white rounded-2xl border border-amber-200 p-8 text-center space-y-3">
        <AlertCircle className="w-9 h-9 text-amber-600 mx-auto" />
        <h2 className="text-lg font-bold text-slate-900">AI Writing Detector Paused</h2>
        <p className="text-xs text-slate-600">
          An administrator has temporarily paused AI Writing Detector checks. Your previously saved report summaries remain accessible in Admin storage.
        </p>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      {/* HEADER */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div className="space-y-1">
          <div className="text-xs font-mono text-teal-700 font-semibold flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4" />
            <span>Writing Studio → AI Writing Detector</span>
          </div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            RxScholar Linguistic Pattern &amp; AI Writing Detector
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 max-w-3xl">
            Inspect sentence cadence variance, lexical diversity, repeated phrasing, and cross-section consistency across manuscripts or uploaded PDF, DOCX, TXT, and Markdown files.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {usage && (
            <div className="px-3.5 py-2 rounded-xl bg-slate-100 border border-slate-200 text-xs font-mono tabular-nums text-slate-700">
              {usage.tier.label}: <strong>{usage.dailyRemaining}</strong>/{usage.tier.dailyChecksLimit} today
            </div>
          )}
          <button
            type="button"
            onClick={() => setShowLimitationsModal(true)}
            className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 flex items-center gap-1.5 cursor-pointer"
          >
            <HelpCircle className="w-3.5 h-3.5" />
            Limitations &amp; Ethics
          </button>
          <button
            type="button"
            onClick={() => {
              setCurrentReport(null);
              setActiveTab('analyzer');
            }}
            className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            New Document Check
          </button>
        </div>
      </div>

      {errorBanner && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 text-xs flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{errorBanner}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorBanner(null)}
            className="font-bold px-2 cursor-pointer"
          >
            ×
          </button>
        </div>
      )}

      {/* TOP NAVIGATION TABS */}
      <div className="flex items-center gap-1.5 overflow-x-auto bg-white p-2 rounded-2xl border border-slate-200">
        {[
          { id: 'analyzer', label: 'Document Analyzer', icon: Search },
          { id: 'history', label: `My Reports (${reports.length})`, icon: History },
          { id: 'comparison', label: 'Human vs AI Guide', icon: Scale },
          { id: 'limitations', label: 'Scientific Limitations', icon: HelpCircle },
          ...(!hideInlineAdminTab
            ? [{ id: 'admin', label: 'Admin Governance', icon: Sliders }]
            : []),
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as any)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition ${
                active ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* ANALYZER */}
      {activeTab === 'analyzer' && (
        <div>
          {currentReport ? (
            <AnalysisResultsView
              report={currentReport}
              onNewAnalysis={() => setCurrentReport(null)}
              onImproveWritingClick={(text) => setWritingCoachSnippet(text)}
              enablePlagiarismCheck={config.enablePlagiarismCheck}
              enableWritingImprovement={config.enableWritingImprovement}
              enablePdfExport={config.enablePdfExport}
            />
          ) : (
            <DocumentUploadZone
              onProceedToCostOrAnalyze={handleProceedToConfirm}
              isAnalyzing={isAnalyzing}
              config={config}
              activeStudioDocument={activeStudioDocument}
            />
          )}
        </div>
      )}

      {/* HISTORY */}
      {activeTab === 'history' && (
        <MyDetectionReportsHistory
          reports={reports}
          onSelectReport={handleOpenHistoryReport}
          onDeleteReport={handleDeleteReport}
        />
      )}

      {/* EDUCATIONAL GUIDE */}
      {activeTab === 'comparison' && (
        <div className="bg-white p-6 rounded-2xl border border-slate-200 space-y-5">
          <div>
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Scale className="w-4 h-4 text-teal-600" />
              Human vs AI Writing Characteristics: Educational Reference
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              Objective overview of why linguistic stylometry can surface structural signals without proving authorship.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-2">
              <div className="font-bold text-emerald-950 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-700" />
                Commonly Observed in Human Drafting
              </div>
              <ul className="space-y-2 text-emerald-900 leading-relaxed list-disc pl-4">
                <li>Irregular sentence length shifts combining short observations with detailed methodological clauses.</li>
                <li>Natural tonal shift between empirical Methods procedures and interpretive Discussion paragraphs.</li>
                <li>Domain-specific empirical tolerances, unit conventions, and non-formulaic transitions.</li>
              </ul>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
              <div className="font-bold text-slate-900 flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-slate-700" />
                Commonly Observed in Unedited LLM Prose (or Heavy Templates)
              </div>
              <ul className="space-y-2 text-slate-700 leading-relaxed list-disc pl-4">
                <li>Tight sentence length clustering around 17–23 words with low standard deviation.</li>
                <li>Frequent paragraph-opening transition adverbs ("Furthermore,", "Moreover,", "Additionally,").</li>
                <li>Recurring rhetorical phrases ("plays a crucial role", "comprehensive framework", "notably").</li>
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* LIMITATIONS */}
      {activeTab === 'limitations' && (
        <div className="bg-white p-6 rounded-2xl border border-slate-200 space-y-4 text-xs">
          <h3 className="text-base font-bold text-slate-900">Scientific Disclosure &amp; Disclaimer</h3>
          <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-950 leading-relaxed font-medium">
            {MANDATORY_AI_DETECTOR_DISCLAIMER}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-slate-700">
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
              <strong className="block text-slate-900 mb-1">Technical &amp; Citation Protection</strong>
              Formal pharmacopoeial procedures, chemical nomenclature, and dense reference citations intentionally receive false-positive tolerance adjustments.
            </div>
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
              <strong className="block text-slate-900 mb-1">No Uncalibrated AI % Fabrication</strong>
              Without an active external calibrated provider configured in Admin Panel, only verified linguistic statistics are reported.
            </div>
          </div>
        </div>
      )}

      {/* ADMIN GOVERNANCE */}
      {activeTab === 'admin' && !hideInlineAdminTab && <AdminAIDetectorManager />}

      {/* CONFIRMATION MODAL */}
      {isConfirmModalOpen && pendingRequest && (
        <AnalysisCostCalculatorModal
          request={pendingRequest}
          onConfirm={handleConfirmRunAnalysis}
          onCancel={() => {
            setIsConfirmModalOpen(false);
            setPendingRequest(null);
          }}
          isAnalyzing={isAnalyzing}
          config={config}
          usage={usage}
          calibratedProvider={calibratedProvider}
        />
      )}

      {/* WRITING IMPROVEMENT WORKBENCH */}
      {writingCoachSnippet !== null && (
        <WritingImprovementModal
          initialText={writingCoachSnippet}
          onClose={() => setWritingCoachSnippet(null)}
          onApplyImprovedText={onApplyImprovedToStudioDocument}
        />
      )}

      {showLimitationsModal && (
        <DetectorLimitationsModal onClose={() => setShowLimitationsModal(false)} />
      )}
    </div>
  );
};
