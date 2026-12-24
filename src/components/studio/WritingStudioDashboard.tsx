import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BookMarked,
  BookOpen,
  Compass,
  Crown,
  Download,
  Edit3,
  FilePlus2,
  FolderOpen,
  GitBranch,
  GraduationCap,
  History,
  LayoutTemplate,
  Loader2,
  Presentation,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  Wallet,
} from 'lucide-react';
import type {
  CitationStyleKey,
  DocumentSection,
  MembershipPlan,
  PaymentTransaction,
  RxDocument,
  StudioPricingConfig,
  UserStudioWallet,
  WritingDocumentTypeDefinition,
  WritingReference,
  WritingSettingsDoc,
  WritingTemplateDefinition,
} from '../../types/writingStudioTypes';
import {
  CITATION_STYLES_CATALOG,
  DEFAULT_WRITING_SETTINGS,
  DEFAULT_WRITING_TEMPLATES,
  WRITING_DOCUMENT_TYPE_CATALOG,
  findDocTypeDefinition,
} from '../../data/writingStudioCatalog';
import { StudioService } from '../../services/studioService';
import { WritingStudioClientService } from '../../services/writingStudioFirestoreService';
import { countWordsFromText } from '../../utils/citationFormatter';
import { MyDocumentsLibraryView } from './MyDocumentsLibraryView';
import { DocumentCreationWizard } from './DocumentCreationWizard';
import { DocumentWorkspaceEditor } from './DocumentWorkspaceEditor';
import { WritingAIAssistantPanel } from './WritingAIAssistantPanel';
import { ResearchPaperSectionBuilder } from './ResearchPaperSectionBuilder';
import { CaseReportWriterView } from './CaseReportWriterView';
import { ThesisDissertationWriterView } from './ThesisDissertationWriterView';
import { SynopsisProposalWriterView } from './SynopsisProposalWriterView';
import { SystematicReviewWriterView } from './SystematicReviewWriterView';
import { ReferenceManagerView } from './ReferenceManagerView';
import { TemplatesLibraryView } from './TemplatesLibraryView';
import { WritingHistoryView } from './WritingHistoryView';
import { ExportImportModal } from './ExportImportModal';
import { PresentationStudioView } from './PresentationStudioView';
import { MembershipAndWalletView } from './MembershipAndWalletView';
import { PaymentCheckoutModal } from './PaymentCheckoutModal';
import { ImproveWritingStyleView } from './ImproveWritingStyleView';
import { AIDetectorDashboard } from '../ai-detector/AIDetectorDashboard';

export type StudioAreaTab =
  | 'my-documents'
  | 'create'
  | 'editor'
  | 'ai-assistant'
  | 'ai-detector'
  | 'research-writer'
  | 'case-report-writer'
  | 'thesis-writer'
  | 'synopsis-writer'
  | 'review-writer'
  | 'references'
  | 'templates'
  | 'history'
  | 'export-import'
  | 'settings'
  | 'presentation'
  | 'membership';

interface UserWritingPreferences {
  defaultCitationStyle: CitationStyleKey;
  fontFamily: string;
  fontSize: string;
  lineSpacing: string;
  showPageNumbers: boolean;
  showTocByDefault: boolean;
  defaultHeaderText: string;
  defaultFooterText: string;
}

const PREFS_STORAGE_KEY = 'rxscholar_writing_studio_user_prefs_v1';

function loadUserPreferences(): UserWritingPreferences {
  try {
    const raw = localStorage.getItem(PREFS_STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // Ignore storage read errors
  }
  return {
    defaultCitationStyle: 'Vancouver',
    fontFamily: 'Georgia, serif',
    fontSize: '12pt',
    lineSpacing: '1.5',
    showPageNumbers: true,
    showTocByDefault: true,
    defaultHeaderText: '',
    defaultFooterText: 'RxScholar Academic Writing Studio Draft',
  };
}

interface WritingStudioDashboardProps {
  initialContext?: any;
  initialShareToken?: string | null;
}

export const WritingStudioDashboard: React.FC<WritingStudioDashboardProps> = ({
  initialContext,
  initialShareToken,
}) => {
  const [activeTab, setActiveTab] = useState<StudioAreaTab>(
    initialContext ? 'create' : 'my-documents'
  );
  const [documents, setDocuments] = useState<RxDocument[]>([]);
  const [activeDocument, setActiveDocument] = useState<RxDocument | null>(null);
  const [globalReferences, setGlobalReferences] = useState<WritingReference[]>([]);
  const [docTypes, setDocTypes] = useState<WritingDocumentTypeDefinition[]>(WRITING_DOCUMENT_TYPE_CATALOG);
  const [templates, setTemplates] = useState<WritingTemplateDefinition[]>(DEFAULT_WRITING_TEMPLATES);
  const [studioSettings, setStudioSettings] = useState<WritingSettingsDoc>(DEFAULT_WRITING_SETTINGS);

  const [pricingConfig, setPricingConfig] = useState<StudioPricingConfig>(StudioService.getPricingConfig());
  const [membershipPlans, setMembershipPlans] = useState<MembershipPlan[]>(StudioService.getMembershipPlans());
  const [userWallet, setUserWallet] = useState<UserStudioWallet>(StudioService.getUserWallet());
  const [transactions, setTransactions] = useState<PaymentTransaction[]>(StudioService.getTransactions());

  const [bootLoading, setBootLoading] = useState<boolean>(true);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [userPrefs, setUserPrefs] = useState<UserWritingPreferences>(loadUserPreferences);
  const [aiSubView, setAiSubView] = useState<'assistant' | 'natural-style'>('assistant');

  // Shared token document viewer state
  const [sharedPayload, setSharedPayload] = useState<{
    permission: 'view' | 'comment' | 'edit';
    document: RxDocument;
  } | null>(null);
  const [shareError, setShareError] = useState<string | null>(null);

  // Payment Checkout modal
  const [isCheckoutOpen, setIsCheckoutOpen] = useState<boolean>(false);
  const [checkoutParams, setCheckoutParams] = useState<any>(null);

  const refreshLocalStores = useCallback(() => {
    setDocuments(StudioService.getDocuments());
    setPricingConfig(StudioService.getPricingConfig());
    setMembershipPlans(StudioService.getMembershipPlans());
    setUserWallet(StudioService.getUserWallet());
    setTransactions(StudioService.getTransactions());
  }, []);

  const bootstrapStudio = useCallback(async () => {
    setBootLoading(true);
    try {
      const boot = await WritingStudioClientService.bootstrap();
      setStudioSettings(boot.settings);
      setDocTypes(boot.docTypes.filter((t) => t.isEnabled !== false));
      setTemplates(boot.templates);
      setDocuments(boot.documents);
      setGlobalReferences(boot.references);
      setActiveDocument((prev) => {
        if (prev) {
          return boot.documents.find((d) => d.id === prev.id) || boot.documents[0] || null;
        }
        return boot.documents[0] || null;
      });
    } catch {
      const fallbackDocs = StudioService.getDocuments();
      setDocuments(fallbackDocs);
      if (fallbackDocs.length > 0) setActiveDocument(fallbackDocs[0]);
    } finally {
      setBootLoading(false);
    }
  }, []);

  useEffect(() => {
    bootstrapStudio();
  }, [bootstrapStudio]);

  // Share token detection
  useEffect(() => {
    const token =
      initialShareToken ||
      (typeof window !== 'undefined'
        ? new URLSearchParams(window.location.search).get('shareToken')
        : null);
    if (!token) return;
    WritingStudioClientService.resolveShareToken(token)
      .then((res) => {
        setSharedPayload(res);
        setActiveDocument(res.document);
        setShareError(null);
      })
      .catch((err: any) => {
        setShareError(err?.message || 'Share link is invalid or revoked.');
      });
  }, [initialShareToken]);

  const handleUpdateDocument = useCallback((updated: RxDocument) => {
    StudioService.upsertDocument(updated);
    setActiveDocument(updated);
    setDocuments(StudioService.getDocuments());
  }, []);

  const ensureDocumentOrCreateTyped = useCallback(
    async (
      targetTypes: string[],
      fallbackDocType: string,
      fallbackTitle: string
    ): Promise<RxDocument | null> => {
      if (activeDocument && targetTypes.some((t) => activeDocument.docType.includes(t))) {
        return activeDocument;
      }
      const existing = documents.find(
        (d) => !d.isDeleted && targetTypes.some((t) => d.docType.includes(t))
      );
      if (existing) {
        setActiveDocument(existing);
        return existing;
      }
      const def = findDocTypeDefinition(fallbackDocType);
      const sections: DocumentSection[] = (def?.defaultSections || []).map((s, idx) => ({
        id: `sec_${s.key}_${Date.now()}_${idx}`,
        key: s.key,
        title: s.title,
        subtitle: s.description,
        content: '',
        htmlContent: '<p></p>',
        order: idx + 1,
        originType: 'user-provided',
        status: 'not-started',
        targetWords: s.targetWords,
        enabled: true,
        wordCount: 0,
      }));
      const created = await WritingStudioClientService.createDocument({
        title: fallbackTitle,
        docCategory: def?.legacyCategory || 'research',
        docType: fallbackDocType,
        topic: fallbackTitle,
        subject: 'Pharmaceutical Sciences',
        citationStyle: userPrefs.defaultCitationStyle,
        sections,
        metadata: {
          fontFamily: userPrefs.fontFamily,
          fontSize: userPrefs.fontSize,
          lineSpacing: userPrefs.lineSpacing,
          showPageNumbers: userPrefs.showPageNumbers,
          showToc: userPrefs.showTocByDefault,
          headerText: userPrefs.defaultHeaderText,
          footerText: userPrefs.defaultFooterText,
        },
        status: 'draft',
      });
      setActiveDocument(created);
      setDocuments(StudioService.getDocuments());
      return created;
    },
    [activeDocument, documents, userPrefs]
  );

  const handleOpenSpecializedTab = async (tab: StudioAreaTab) => {
    if (tab === 'research-writer') {
      await ensureDocumentOrCreateTyped(['research-paper', 'original-research'], 'research-paper', 'Untitled Original Research Paper');
    } else if (tab === 'case-report-writer') {
      await ensureDocumentOrCreateTyped(['case-report', 'case-series', 'adr-case'], 'case-report', 'Untitled Clinical Case Report');
    } else if (tab === 'thesis-writer') {
      await ensureDocumentOrCreateTyped(['thesis', 'dissertation', 'project-report'], 'mpharm-thesis', 'Untitled M.Pharm / PhD Thesis');
    } else if (tab === 'synopsis-writer') {
      await ensureDocumentOrCreateTyped(['synopsis', 'proposal'], 'research-synopsis', 'Untitled Research Synopsis');
    } else if (tab === 'review-writer') {
      await ensureDocumentOrCreateTyped(['systematic-review', 'scoping-review', 'meta-analysis', 'review-article'], 'systematic-review', 'Untitled Systematic Review (PRISMA)');
    }
    setActiveTab(tab);
  };

  const handleSelectDocumentFromLibrary = (doc: RxDocument) => {
    setActiveDocument(doc);
    if (doc.docCategory === 'presentation') {
      setActiveTab('presentation');
    } else {
      setActiveTab('editor');
    }
  };

  const handleApplyTemplate = async (tpl: WritingTemplateDefinition) => {
    const sections: DocumentSection[] = tpl.sections.map((s, idx) => ({
      id: `sec_tpl_${s.key}_${Date.now()}_${idx}`,
      key: s.key,
      title: s.title,
      subtitle: s.subtitle,
      content: s.starterContent || '',
      htmlContent: s.starterContent ? `<p>${s.starterContent}</p>` : '<p></p>',
      order: idx + 1,
      originType: 'user-provided',
      status: s.starterContent ? 'draft' : 'not-started',
      targetWords: s.targetWords,
      enabled: true,
      wordCount: countWordsFromText(s.starterContent || ''),
    }));
    const created = await WritingStudioClientService.createDocument({
      title: `${tpl.name} — Working Draft`,
      docCategory: tpl.category === 'clinical' ? 'clinical' : tpl.category === 'pharma' ? 'pharma' : 'research',
      docType: tpl.documentType,
      topic: tpl.name,
      subject: 'Pharmaceutical Sciences',
      citationStyle: tpl.citationStyle || userPrefs.defaultCitationStyle,
      sections,
      metadata: {
        templateId: tpl.id,
        targetJournalOrUniversity: tpl.institutionOrJournal,
        fontFamily: tpl.pageLayout.fontFamily,
        fontSize: tpl.pageLayout.fontSize,
        lineSpacing: tpl.pageLayout.lineSpacing,
        showToc: tpl.pageLayout.showToc,
        showPageNumbers: tpl.pageLayout.showPageNumbers,
      },
      status: 'draft',
    });
    handleUpdateDocument(created);
    setStatusNotice(`Created new draft from template "${tpl.name}".`);
    setActiveTab('editor');
  };

  const handlePaymentSuccess = async (transaction: PaymentTransaction) => {
    setIsCheckoutOpen(false);
    if (checkoutParams?.onVerified) {
      await checkoutParams.onVerified();
      refreshLocalStores();
      return;
    }

    const generated = await StudioService.generateDocumentViaAPI({
      docType: checkoutParams.docType,
      topic: checkoutParams.topic,
      subject: checkoutParams.subject,
      keywords: checkoutParams.keywords,
      researchArea: checkoutParams.researchArea,
      learningObjective: checkoutParams.learningObjective,
      languageLevel: checkoutParams.languageLevel,
      explanationStyle: checkoutParams.explanationStyle,
      visualOptions: checkoutParams.visualOptions,
      lengthOption: checkoutParams.lengthOption,
      targetWords: checkoutParams.targetWords,
      targetPages: checkoutParams.targetPages,
    });

    const created = await WritingStudioClientService.createDocument({
      title: generated.title || checkoutParams.topic,
      docCategory: checkoutParams.docType === 'seminar-presentation' ? 'presentation' : 'academic',
      docType: checkoutParams.docType,
      topic: checkoutParams.topic,
      subject: checkoutParams.subject,
      keywords: checkoutParams.keywords || [],
      citationStyle: checkoutParams.citationStyle || userPrefs.defaultCitationStyle,
      languageLevel: checkoutParams.languageLevel,
      explanationStyle: checkoutParams.explanationStyle,
      visualOptions: checkoutParams.visualOptions || [],
      lengthOption: checkoutParams.lengthOption,
      targetWords: generated.wordCount || checkoutParams.targetWords || 1500,
      targetPages: checkoutParams.targetPages || 3,
      targetSlides: checkoutParams.targetSlides || 10,
      sections: generated.sections || [],
      rawMarkdownContent: generated.rawMarkdown || '',
      pricingBreakdown: checkoutParams.pricingBreakdown,
      paymentStatus: 'paid-verified',
      transactionRef: transaction.transactionRef,
      status: 'draft',
    });

    handleUpdateDocument(created);
    if (created.docCategory === 'presentation') setActiveTab('presentation');
    else setActiveTab('editor');
  };

  const handleSavePrefs = () => {
    try {
      localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(userPrefs));
      if (activeDocument) {
        handleUpdateDocument({
          ...activeDocument,
          citationStyle: userPrefs.defaultCitationStyle,
          metadata: {
            ...(activeDocument.metadata || {}),
            fontFamily: userPrefs.fontFamily,
            fontSize: userPrefs.fontSize,
            lineSpacing: userPrefs.lineSpacing,
            showPageNumbers: userPrefs.showPageNumbers,
            showToc: userPrefs.showTocByDefault,
            headerText: userPrefs.defaultHeaderText,
            footerText: userPrefs.defaultFooterText,
          },
        });
      }
      setStatusNotice('Writing Studio preferences saved and applied.');
    } catch {
      setStatusNotice('Unable to persist preferences in local storage.');
    }
  };

  // Shared Document Read/Comment/Edit Mode
  if (sharedPayload) {
    return (
      <div className="min-h-screen bg-slate-50 p-4 sm:p-6">
        <div className="max-w-6xl mx-auto space-y-4">
          <div className="bg-slate-900 text-white rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-[11px] text-emerald-400 font-bold uppercase tracking-wider">
                Shared Document Access • Permission: {sharedPayload.permission.toUpperCase()}
              </div>
              <h1 className="text-lg font-bold font-serif">{sharedPayload.document.title}</h1>
            </div>
            <button
              type="button"
              onClick={() => {
                setSharedPayload(null);
                if (typeof window !== 'undefined' && window.location.search.includes('shareToken')) {
                  window.history.replaceState(null, '', window.location.pathname);
                }
              }}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold cursor-pointer"
            >
              Return to My Studio
            </button>
          </div>

          {sharedPayload.permission === 'edit' ? (
            <DocumentWorkspaceEditor
              document={activeDocument || sharedPayload.document}
              allDocuments={[sharedPayload.document]}
              onUpdateDocument={handleUpdateDocument}
              onNavigateTab={(t) => setActiveTab(t as StudioAreaTab)}
              globalReferences={globalReferences}
            />
          ) : (
            <div className="bg-white rounded-2xl p-6 border border-slate-200 space-y-5">
              {sharedPayload.document.sections.map((sec) => (
                <div key={sec.id} className="space-y-2 border-b border-slate-100 pb-4 last:border-none">
                  <h2 className="text-base font-bold text-slate-900 font-serif">{sec.title}</h2>
                  <p className="text-sm text-slate-700 whitespace-pre-wrap leading-relaxed">
                    {sec.content || 'Section draft pending.'}
                  </p>
                </div>
              ))}
              {sharedPayload.permission === 'comment' && (
                <DocumentWorkspaceEditor
                  document={sharedPayload.document}
                  onUpdateDocument={handleUpdateDocument}
                  onNavigateTab={() => {}}
                  initialToolMode="comments"
                />
              )}
            </div>
          )}
        </div>
      </div>
    );
  }

  if (!studioSettings.studioEnabled) {
    return (
      <div className="max-w-2xl mx-auto my-12 bg-white rounded-2xl border border-amber-200 p-8 text-center space-y-3">
        <ShieldAlert className="w-10 h-10 text-amber-600 mx-auto" />
        <h2 className="text-lg font-bold text-slate-900 font-serif">
          Writing Studio Temporarily Paused by Administrator
        </h2>
        <p className="text-xs text-slate-600">
          Your saved documents remain preserved. Please check back once an administrator re-enables the Writing Studio module.
        </p>
      </div>
    );
  }

  const navItems: Array<{ id: StudioAreaTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'my-documents', label: 'My Documents', icon: FolderOpen },
    { id: 'create', label: 'Create New Document', icon: FilePlus2 },
    { id: 'editor', label: 'Rich Editor', icon: Edit3 },
    { id: 'ai-assistant', label: 'AI Writing Assistant', icon: Sparkles },
    { id: 'ai-detector', label: 'AI Writing Detector', icon: ShieldCheck },
    { id: 'research-writer', label: 'Research Paper Writer', icon: BookOpen },
    { id: 'case-report-writer', label: 'Case Report Writer', icon: Stethoscope },
    { id: 'thesis-writer', label: 'Thesis & Dissertation', icon: GraduationCap },
    { id: 'synopsis-writer', label: 'Research Synopsis', icon: Compass },
    { id: 'review-writer', label: 'Review Article (PRISMA)', icon: GitBranch },
    { id: 'references', label: 'Reference Manager', icon: BookMarked },
    { id: 'templates', label: 'Templates Library', icon: LayoutTemplate },
    { id: 'history', label: 'Writing History', icon: History },
    { id: 'export-import', label: 'Export & Download', icon: Download },
    { id: 'presentation', label: 'Presentation Decks', icon: Presentation },
    { id: 'membership', label: 'Plan & Quotas', icon: Crown },
    { id: 'settings', label: 'Writing Settings', icon: Settings },
  ];

  const activeDocsCount = documents.filter((d) => !d.isDeleted && !d.isArchived).length;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Studio Workspace Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-slate-900 text-white flex items-center justify-center shrink-0">
                <Sparkles className="w-5 h-5 text-emerald-400" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="font-bold text-base sm:text-lg text-slate-900 font-serif truncate">
                    RxScholar Academic &amp; Pharmaceutical Writing Studio
                  </h1>
                  <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold uppercase tracking-wider">
                    {activeDocsCount} Docs
                  </span>
                </div>
                <p className="text-xs text-slate-500 truncate">
                  {activeDocument
                    ? `Active Manuscript: ${activeDocument.title}`
                    : '95+ Academic, Clinical, Research & Regulatory Document Types'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {activeDocument && activeTab !== 'editor' && (
                <button
                  type="button"
                  onClick={() => setActiveTab('editor')}
                  className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Resume Editor</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setActiveTab('membership')}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-800 cursor-pointer"
              >
                <Wallet className="w-3.5 h-3.5 text-amber-600" />
                <span className="capitalize">{userWallet.activePlan}</span>
                <span className="text-slate-400">•</span>
                <span>₹{userWallet.creditsBalance.toFixed(0)}</span>
              </button>
            </div>
          </div>

          {/* 13+ Area Workspace Navigation Strip */}
          <nav
            aria-label="Writing Studio Sections"
            className="flex items-center gap-1 overflow-x-auto pb-1 pt-1 border-t border-slate-100"
          >
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleOpenSpecializedTab(item.id)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition cursor-pointer shrink-0 ${
                    isActive
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 space-y-4">
        {shareError && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center justify-between">
            <span>{shareError}</span>
            <button type="button" onClick={() => setShareError(null)} className="font-bold px-2 cursor-pointer">
              ×
            </button>
          </div>
        )}

        {statusNotice && (
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs flex items-center justify-between">
            <span>{statusNotice}</span>
            <button type="button" onClick={() => setStatusNotice(null)} className="font-bold px-2 cursor-pointer">
              ×
            </button>
          </div>
        )}

        {bootLoading ? (
          <div className="py-20 text-center space-y-2">
            <Loader2 className="w-7 h-7 animate-spin text-blue-600 mx-auto" />
            <p className="text-xs text-slate-500 font-medium">Loading Writing Studio workspace &amp; catalog...</p>
          </div>
        ) : (
          <>
            {activeTab === 'my-documents' && (
              <MyDocumentsLibraryView
                documents={documents}
                onSelectDocument={handleSelectDocumentFromLibrary}
                onCreateNew={() => setActiveTab('create')}
                onRefreshDocs={bootstrapStudio}
              />
            )}

            {activeTab === 'create' && (
              <DocumentCreationWizard
                docTypes={docTypes}
                templates={templates}
                onStartGeneration={(params) => {
                  setCheckoutParams(params);
                  setIsCheckoutOpen(true);
                }}
                onCreatedDirectDocument={(doc) => {
                  handleUpdateDocument(doc);
                  setActiveTab('editor');
                }}
                pricingConfig={pricingConfig}
                userWallet={userWallet}
                membershipPlans={membershipPlans}
                initialProjectContext={initialContext}
              />
            )}

            {activeTab === 'editor' && (
              activeDocument ? (
                <DocumentWorkspaceEditor
                  document={activeDocument}
                  allDocuments={documents}
                  onUpdateDocument={handleUpdateDocument}
                  onCreatedImportedDocument={(imported) => {
                    handleUpdateDocument(imported);
                    setStatusNotice(`Imported "${imported.title}" into studio.`);
                  }}
                  onNavigateTab={(tab) => handleOpenSpecializedTab(tab as StudioAreaTab)}
                  globalReferences={globalReferences}
                  onRefreshGlobalReferences={setGlobalReferences}
                />
              ) : (
                <div className="bg-white rounded-2xl p-10 border border-slate-200 text-center space-y-3">
                  <p className="text-sm font-semibold text-slate-800">No active document selected.</p>
                  <button
                    type="button"
                    onClick={() => setActiveTab('create')}
                    className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold cursor-pointer"
                  >
                    Create Your First Document
                  </button>
                </div>
              )
            )}

            {activeTab === 'ai-assistant' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-2 bg-white p-2 rounded-xl border border-slate-200 w-fit">
                  <button
                    type="button"
                    onClick={() => setAiSubView('assistant')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                      aiSubView === 'assistant' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    AI Drafting, Natural Writing &amp; Document Q&amp;A
                  </button>
                  <button
                    type="button"
                    onClick={() => setAiSubView('natural-style')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                      aiSubView === 'natural-style' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    Readability &amp; Style Polish
                  </button>
                </div>

                {aiSubView === 'assistant' ? (
                  <WritingAIAssistantPanel
                    activeDocument={activeDocument}
                    onUpdateDocument={handleUpdateDocument}
                  />
                ) : (
                  <ImproveWritingStyleView
                    initialText={activeDocument?.sections[0]?.content}
                    onApplyToDocument={(improvedText) => {
                      if (activeDocument && activeDocument.sections.length > 0) {
                        const updatedSections = [...activeDocument.sections];
                        updatedSections[0] = {
                          ...updatedSections[0],
                          content: improvedText,
                          wordCount: countWordsFromText(improvedText),
                        };
                        handleUpdateDocument({ ...activeDocument, sections: updatedSections });
                        setActiveTab('editor');
                      }
                    }}
                  />
                )}
              </div>
            )}

            {activeTab === 'research-writer' && activeDocument && (
              <ResearchPaperSectionBuilder
                document={activeDocument}
                onUpdateDocument={handleUpdateDocument}
                onOpenInEditor={() => setActiveTab('editor')}
                onTriggerSectionAI={() => setActiveTab('ai-assistant')}
              />
            )}

            {activeTab === 'case-report-writer' && activeDocument && (
              <CaseReportWriterView
                document={activeDocument}
                onUpdateDocument={handleUpdateDocument}
                onOpenRichEditor={() => setActiveTab('editor')}
              />
            )}

            {activeTab === 'thesis-writer' && activeDocument && (
              <ThesisDissertationWriterView
                document={activeDocument}
                onUpdateDocument={handleUpdateDocument}
                onOpenRichEditor={() => setActiveTab('editor')}
              />
            )}

            {activeTab === 'synopsis-writer' && activeDocument && (
              <SynopsisProposalWriterView
                document={activeDocument}
                onUpdateDocument={handleUpdateDocument}
                onOpenRichEditor={() => setActiveTab('editor')}
              />
            )}

            {activeTab === 'review-writer' && activeDocument && (
              <SystematicReviewWriterView
                document={activeDocument}
                onUpdateDocument={handleUpdateDocument}
                onOpenRichEditor={() => setActiveTab('editor')}
              />
            )}

            {activeTab === 'references' && (
              <ReferenceManagerView
                activeDocument={activeDocument}
                globalReferences={globalReferences}
                onRefreshGlobalReferences={setGlobalReferences}
                onUpdateDocument={handleUpdateDocument}
              />
            )}

            {activeTab === 'templates' && (
              <TemplatesLibraryView
                templates={templates}
                onApplyTemplate={handleApplyTemplate}
              />
            )}

            {activeTab === 'history' && (
              <WritingHistoryView
                activeDocument={activeDocument}
                documents={documents}
                onSelectDocument={handleSelectDocumentFromLibrary}
                onRestoredDocument={(restored) => {
                  handleUpdateDocument(restored);
                  setActiveTab('editor');
                }}
              />
            )}

            {activeTab === 'export-import' && activeDocument && (
              <ExportImportModal
                document={activeDocument}
                onUpdateDocument={handleUpdateDocument}
                onCreateImportedDocument={(imported) => {
                  handleUpdateDocument(imported);
                  setActiveTab('editor');
                }}
              />
            )}

            {activeTab === 'presentation' && (
              <PresentationStudioView
                activeDocument={activeDocument?.docCategory === 'presentation' ? activeDocument : undefined}
                onSaveDocument={handleUpdateDocument}
                pricingConfig={pricingConfig}
                userWallet={userWallet}
                membershipPlans={membershipPlans}
                onOpenCheckout={(params) => {
                  setCheckoutParams(params);
                  setIsCheckoutOpen(true);
                }}
              />
            )}

            {activeTab === 'ai-detector' && (
              <AIDetectorDashboard
                activeStudioDocument={activeDocument}
                hideInlineAdminTab={true}
                onApplyImprovedToStudioDocument={(improvedText) => {
                  if (!activeDocument) {
                    setStatusNotice('Revised text ready. Open or create a document to insert it.');
                    return;
                  }
                  const updatedSections = [...(activeDocument.sections || [])];
                  if (updatedSections.length > 0) {
                    updatedSections[0] = {
                      ...updatedSections[0],
                      content: improvedText,
                      wordCount: countWordsFromText(improvedText),
                    };
                  } else {
                    updatedSections.push({
                      id: `sec_${Date.now()}`,
                      title: 'Revised Manuscript',
                      order: 0,
                      content: improvedText,
                      wordCount: countWordsFromText(improvedText),
                      originType: 'user-provided',
                    });
                  }
                  handleUpdateDocument({
                    ...activeDocument,
                    sections: updatedSections,
                  });
                  setStatusNotice('Applied accepted writing improvements back to active Writing Studio document.');
                  setActiveTab('editor');
                }}
              />
            )}

            {activeTab === 'membership' && (
              <MembershipAndWalletView
                membershipPlans={membershipPlans}
                userWallet={userWallet}
                transactions={transactions}
                onUpdateWallet={(w) => {
                  setUserWallet(w);
                  refreshLocalStores();
                }}
              />
            )}

            {activeTab === 'settings' && (
              <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs space-y-5 max-w-4xl">
                <div>
                  <h2 className="text-lg font-bold text-slate-900 font-serif flex items-center gap-2">
                    <Settings className="w-5 h-5 text-blue-600" />
                    <span>Writing Studio Formatting &amp; Citation Preferences</span>
                  </h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Configure default academic layout, font, line spacing, page numbering, and citation style across your documents.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Default Citation Style</label>
                    <select
                      value={userPrefs.defaultCitationStyle}
                      onChange={(e) => setUserPrefs({ ...userPrefs, defaultCitationStyle: e.target.value as CitationStyleKey })}
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white"
                    >
                      {CITATION_STYLES_CATALOG.filter((s) =>
                        studioSettings.allowedCitationStyles.includes(s.id)
                      ).map((style) => (
                        <option key={style.id} value={style.id}>
                          {style.label} — {style.description}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Manuscript Font Family</label>
                    <select
                      value={userPrefs.fontFamily}
                      onChange={(e) => setUserPrefs({ ...userPrefs, fontFamily: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white"
                    >
                      <option value="Georgia, serif">Georgia (Academic Serif)</option>
                      <option value="'Times New Roman', serif">Times New Roman (Thesis Standard)</option>
                      <option value="Inter, sans-serif">Inter (Clinical / Regulatory Sans)</option>
                      <option value="Arial, sans-serif">Arial (ICH Dossier Standard)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Line Spacing</label>
                    <select
                      value={userPrefs.lineSpacing}
                      onChange={(e) => setUserPrefs({ ...userPrefs, lineSpacing: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white"
                    >
                      <option value="1.15">Single+ (1.15)</option>
                      <option value="1.5">Thesis Standard (1.5)</option>
                      <option value="2.0">Journal Double-Spaced (2.0)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Default Running Header</label>
                    <input
                      type="text"
                      value={userPrefs.defaultHeaderText}
                      onChange={(e) => setUserPrefs({ ...userPrefs, defaultHeaderText: e.target.value })}
                      placeholder="Short manuscript running head..."
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap gap-5 text-xs pt-2">
                  <label className="flex items-center gap-2 font-medium text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={userPrefs.showPageNumbers}
                      onChange={(e) => setUserPrefs({ ...userPrefs, showPageNumbers: e.target.checked })}
                    />
                    Include page numbers on export &amp; print
                  </label>
                  <label className="flex items-center gap-2 font-medium text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={userPrefs.showTocByDefault}
                      onChange={(e) => setUserPrefs({ ...userPrefs, showTocByDefault: e.target.checked })}
                    />
                    Include Table of Contents in thesis/manuscript drafts
                  </label>
                </div>

                {/* Active Tier Quotas Summary */}
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
                  <div className="font-bold text-slate-800 flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-emerald-600" />
                    <span>Server-Enforced Tier Quotas ({userWallet.activePlan.toUpperCase()})</span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
                    <div>
                      <div className="text-slate-500">Daily AI Calls</div>
                      <div className="font-bold text-slate-900">
                        {studioSettings.tierLimits[userWallet.activePlan]?.dailyAiRequests ?? 15} / day
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500">Document Cap</div>
                      <div className="font-bold text-slate-900">
                        {studioSettings.tierLimits[userWallet.activePlan]?.maxDocuments ?? 10} docs
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500">DOCX Export</div>
                      <div className="font-bold text-slate-900">
                        {studioSettings.tierLimits[userWallet.activePlan]?.allowDocxExport ? 'Enabled' : 'Upgrade Required'}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500">AI Model</div>
                      <div className="font-bold text-slate-900 font-mono">{studioSettings.defaultModel}</div>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleSavePrefs}
                  className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
                >
                  Save &amp; Apply Preferences
                </button>
              </div>
            )}
          </>
        )}
      </main>

      {isCheckoutOpen && checkoutParams && (
        <PaymentCheckoutModal
          isOpen={isCheckoutOpen}
          onClose={() => setIsCheckoutOpen(false)}
          pricingBreakdown={checkoutParams.pricingBreakdown}
          documentTitle={checkoutParams.topic}
          pricingConfig={pricingConfig}
          userWallet={userWallet}
          onPaymentSuccess={handlePaymentSuccess}
          onWalletUpdate={(w) => {
            setUserWallet(w);
            refreshLocalStores();
          }}
        />
      )}
    </div>
  );
};
