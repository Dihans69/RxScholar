import React, { useState, useMemo, useEffect } from 'react';
import {
  BookOpen,
  Search,
  Filter,
  Plus,
  ExternalLink,
  Tag,
  Bookmark,
  Sparkles,
  CheckCircle2,
  FileText,
  Copy,
  AlertCircle,
  FolderPlus,
  Folder,
  Layers,
  Table,
  Quote,
  Download,
  Share2,
  Trash2,
  Edit3,
  Calendar,
  User,
  Building,
  Hash,
  Link as LinkIcon,
  ShieldCheck,
  Check,
  ChevronRight,
  ArrowUpDown,
  BookMarked,
  SlidersHorizontal,
  FileSpreadsheet,
  X,
  Compass,
  Cpu,
  GraduationCap,
} from 'lucide-react';
import {
  LiteraturePaper,
  LiteratureCollection,
  LiteratureNoteRecord,
  LiteratureQuotation,
  CitationStyle,
  ResearchProject,
} from '../../types';
import { researchService } from '../../services/researchService';
import { CitationService } from '../../services/citationService';
import { EvidenceClassificationBadge } from '../research-lab/EvidenceClassificationBadge';
import type { ResearchAIResponse } from '../../server/researchAIService';

type PaperManagerViewMode =
  | 'library'
  | 'detail'
  | 'matrix'
  | 'collections'
  | 'citations'
  | 'ai-assistant';

interface ResearchPaperManagerProps {
  initialPaperId?: string;
  initialViewMode?: PaperManagerViewMode;
  initialCollectionId?: string;
  projectId?: string;
  onNavigateTab?: (tab: string) => void;
}

export const ResearchPaperManager: React.FC<ResearchPaperManagerProps> = ({
  initialPaperId,
  initialViewMode = 'library',
  initialCollectionId,
  projectId,
  onNavigateTab,
}) => {
  // Core Data States
  const [papers, setPapers] = useState<LiteraturePaper[]>(() => researchService.getPapers());
  const [collections, setCollections] = useState<LiteratureCollection[]>(() =>
    researchService.getCollections()
  );
  const [projects, setProjects] = useState<ResearchProject[]>(() => researchService.getProjects());

  // Navigation / View State
  const [viewMode, setViewMode] = useState<PaperManagerViewMode>(initialViewMode);
  const [selectedPaperId, setSelectedPaperId] = useState<string>(
    initialPaperId || papers[0]?.id || ''
  );
  const [selectedCollectionId, setSelectedCollectionId] = useState<string | 'all'>(
    initialCollectionId || 'all'
  );

  // Search & Filtering State
  const [searchQuery, setSearchQuery] = useState('');
  const [filterCategory, setFilterCategory] = useState<string>('all');
  const [filterEvidenceLevel, setFilterEvidenceLevel] = useState<string>('all');
  const [filterYearRange, setFilterYearRange] = useState<[number, number]>([1990, 2026]);
  const [filterSavedOnly, setFilterSavedOnly] = useState(false);
  const [filterJournal, setFilterJournal] = useState<string>('all');
  const [filterTag, setFilterTag] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'year-desc' | 'year-asc' | 'citations' | 'title'>('year-desc');

  // Active Selected Paper
  const activePaper = useMemo(() => {
    return papers.find((p) => p.id === selectedPaperId) || papers[0] || null;
  }, [papers, selectedPaperId]);

  // Notes & Quotations Form State (for active paper)
  const [notePersonal, setNotePersonal] = useState('');
  const [noteFindings, setNoteFindings] = useState('');
  const [noteMethods, setNoteMethods] = useState('');
  const [noteLimitations, setNoteLimitations] = useState('');
  const [noteGaps, setNoteGaps] = useState('');
  const [noteFutureIdeas, setNoteFutureIdeas] = useState('');
  const [notesSaveStatus, setNotesSaveStatus] = useState(false);

  // Quote Creation State
  const [showAddQuote, setShowAddQuote] = useState(false);
  const [quoteText, setQuoteText] = useState('');
  const [quotePage, setQuotePage] = useState('');
  const [quoteSection, setQuoteSection] = useState('');
  const [quoteContext, setQuoteContext] = useState('');

  // Modals State
  const [showAddPaperModal, setShowAddPaperModal] = useState(false);
  const [showCreateCollectionModal, setShowCreateCollectionModal] = useState(false);
  const [showProjectAttachModal, setShowProjectAttachModal] = useState(false);

  // Citation Generator State
  const [citationStyle, setCitationStyle] = useState<CitationStyle>('vancouver');
  const [doiLookupInput, setDoiLookupInput] = useState('');
  const [copiedCitation, setCopiedCitation] = useState(false);
  const [copiedBibtex, setCopiedBibtex] = useState(false);
  const [copiedRis, setCopiedRis] = useState(false);

  // Matrix State
  const [matrixSelectedIds, setMatrixSelectedIds] = useState<string[]>([]);
  const [matrixColumns, setMatrixColumns] = useState({
    authorsYear: true,
    titleJournal: true,
    objective: true,
    method: true,
    sampleModel: true,
    mainFindings: true,
    limitations: true,
    researchGap: true,
  });

  // AI Assistant State
  const [aiAction, setAiAction] = useState<
    | 'summarize-paper'
    | 'compare-papers'
    | 'extract-key-findings'
    | 'identify-research-gaps'
    | 'create-literature-review-outline'
    | 'organize-by-topic'
  >('summarize-paper');
  const [aiSelectedPaperIds, setAiSelectedPaperIds] = useState<string[]>([]);
  const [aiCustomPrompt, setAiCustomPrompt] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiResult, setAiResult] = useState<ResearchAIResponse | null>(null);
  const [aiCopied, setAiCopied] = useState(false);

  // New Paper Form State
  const [newTitle, setNewTitle] = useState('');
  const [newAuthors, setNewAuthors] = useState('');
  const [newJournal, setNewJournal] = useState('');
  const [newYear, setNewYear] = useState(2026);
  const [newDoi, setNewDoi] = useState('');
  const [newPmid, setNewPmid] = useState('');
  const [newPublisher, setNewPublisher] = useState('');
  const [newSubjectArea, setNewSubjectArea] = useState('Pharmaceutics');
  const [newAbstract, setNewAbstract] = useState('');
  const [newKeywords, setNewKeywords] = useState('');
  const [newEvidenceLevel, setNewEvidenceLevel] = useState<LiteraturePaper['evidenceLevel']>('Published Evidence');
  const [newObjective, setNewObjective] = useState('');
  const [newMethodSummary, setNewMethodSummary] = useState('');
  const [newSampleModel, setNewSampleModel] = useState('');
  const [newMainFindings, setNewMainFindings] = useState('');

  // New Collection Form State
  const [newColName, setNewColName] = useState('');
  const [newColDesc, setNewColDesc] = useState('');
  const [newColCategory, setNewColCategory] = useState('Pharmaceutics');
  const [newColIcon, setNewColIcon] = useState('📚');
  const [newColColor, setNewColColor] = useState('blue');

  // Load paper notes when activePaper changes
  useEffect(() => {
    if (activePaper) {
      setNotePersonal(activePaper.notesRecord?.personalNotes || activePaper.personalNotes || '');
      setNoteFindings(activePaper.notesRecord?.keyFindings || activePaper.mainFindings || '');
      setNoteMethods(activePaper.notesRecord?.importantMethods || activePaper.methodSummary || '');
      setNoteLimitations(activePaper.notesRecord?.limitations || activePaper.limitationsSummary || '');
      setNoteGaps(activePaper.notesRecord?.researchGaps || activePaper.researchGapSummary || '');
      setNoteFutureIdeas(activePaper.notesRecord?.ideasForFutureResearch || '');
      if (matrixSelectedIds.length === 0) {
        setMatrixSelectedIds([activePaper.id]);
      }
      if (aiSelectedPaperIds.length === 0) {
        setAiSelectedPaperIds([activePaper.id]);
      }
    }
  }, [activePaper?.id]);

  // Unique journals and tags for filter dropdowns
  const availableJournals = useMemo(() => {
    const set = new Set<string>();
    papers.forEach((p) => p.journal && set.add(p.journal));
    return Array.from(set).sort();
  }, [papers]);

  const availableTags = useMemo(() => {
    const set = new Set<string>();
    papers.forEach((p) => (p.tags || []).forEach((t) => set.add(t)));
    return Array.from(set).sort();
  }, [papers]);

  // Filtered and Sorted Papers
  const filteredPapers = useMemo(() => {
    return papers
      .filter((p) => {
        // Query search
        const q = searchQuery.toLowerCase().trim();
        const matchesQuery =
          !q ||
          p.title.toLowerCase().includes(q) ||
          p.authors.some((a) => a.toLowerCase().includes(q)) ||
          p.journal.toLowerCase().includes(q) ||
          (p.doi && p.doi.toLowerCase().includes(q)) ||
          (p.pmid && p.pmid.includes(q)) ||
          (p.keywords || []).some((k) => k.toLowerCase().includes(q)) ||
          (p.subjectArea && p.subjectArea.toLowerCase().includes(q));

        // Category filter
        const matchesCategory =
          filterCategory === 'all' ||
          p.subjectArea?.toLowerCase() === filterCategory.toLowerCase();

        // Evidence level filter
        const matchesEvidence =
          filterEvidenceLevel === 'all' || p.evidenceLevel === filterEvidenceLevel;

        // Year range filter
        const matchesYear = p.year >= filterYearRange[0] && p.year <= filterYearRange[1];

        // Saved filter
        const matchesSaved = !filterSavedOnly || !!p.isSaved;

        // Journal filter
        const matchesJournal = filterJournal === 'all' || p.journal === filterJournal;

        // Tag filter
        const matchesTag = filterTag === 'all' || (p.tags || []).includes(filterTag);

        // Collection filter
        const matchesCollection =
          selectedCollectionId === 'all' ||
          (p.savedCollections || []).includes(selectedCollectionId) ||
          collections.find((c) => c.id === selectedCollectionId)?.paperIds.includes(p.id);

        return (
          matchesQuery &&
          matchesCategory &&
          matchesEvidence &&
          matchesYear &&
          matchesSaved &&
          matchesJournal &&
          matchesTag &&
          matchesCollection
        );
      })
      .sort((a, b) => {
        if (sortBy === 'year-desc') return b.year - a.year;
        if (sortBy === 'year-asc') return a.year - b.year;
        if (sortBy === 'citations') return (b.citationCount || 0) - (a.citationCount || 0);
        if (sortBy === 'title') return a.title.localeCompare(b.title);
        return 0;
      });
  }, [
    papers,
    searchQuery,
    filterCategory,
    filterEvidenceLevel,
    filterYearRange,
    filterSavedOnly,
    filterJournal,
    filterTag,
    selectedCollectionId,
    collections,
    sortBy,
  ]);

  // Handlers for Paper Operations
  const handleToggleSave = (paperId: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const newSaved = researchService.toggleSavePaper(paperId);
    setPapers(researchService.getPapers());
  };

  const handleSaveNotes = () => {
    if (!activePaper) return;
    const noteRecord: LiteratureNoteRecord = {
      personalNotes: notePersonal,
      keyFindings: noteFindings,
      importantMethods: noteMethods,
      limitations: noteLimitations,
      researchGaps: noteGaps,
      ideasForFutureResearch: noteFutureIdeas,
      quotations: activePaper.notesRecord?.quotations || [],
      lastUpdated: new Date().toISOString(),
    };
    researchService.updatePaperNotes(activePaper.id, noteRecord);
    setPapers(researchService.getPapers());
    setNotesSaveStatus(true);
    setTimeout(() => setNotesSaveStatus(false), 2000);
  };

  const handleAddQuotation = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePaper || !quoteText.trim()) return;
    researchService.addQuotationToPaper(activePaper.id, {
      text: quoteText.trim(),
      pageNumber: quotePage.trim() || undefined,
      section: quoteSection.trim() || undefined,
      context: quoteContext.trim() || undefined,
    });
    setPapers(researchService.getPapers());
    setQuoteText('');
    setQuotePage('');
    setQuoteSection('');
    setQuoteContext('');
    setShowAddQuote(false);
  };

  const handleDeleteQuotation = (quoteId: string) => {
    if (!activePaper) return;
    researchService.deleteQuotationFromPaper(activePaper.id, quoteId);
    setPapers(researchService.getPapers());
  };

  const handleCreatePaper = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newJournal.trim()) return;

    const paper: LiteraturePaper = {
      id: `lit-${Date.now()}`,
      title: newTitle.trim(),
      authors: newAuthors
        ? newAuthors.split(',').map((a) => a.trim())
        : ['Investigator et al.'],
      journal: newJournal.trim(),
      year: Number(newYear) || 2026,
      publicationDate: `${newYear}-01-01`,
      publisher: newPublisher.trim() || 'Academic Publisher',
      subjectArea: newSubjectArea,
      doi: newDoi.trim() || `10.1016/j.pharma.${Date.now()}`,
      pmid: newPmid.trim() || undefined,
      abstract: newAbstract.trim() || 'Scientific abstract detailing experimental methodology and outcomes.',
      keywords: newKeywords ? newKeywords.split(',').map((k) => k.trim()) : ['Pharmacology'],
      compoundAssociations: [],
      targetAssociations: [],
      diseaseAssociations: [],
      evidenceLevel: newEvidenceLevel,
      citationCount: 0,
      openAccess: true,
      originalSourceUrl: newDoi ? `https://doi.org/${newDoi.trim().replace(/^https?:\/\/(dx\.)?doi\.org\//, '')}` : 'https://pubmed.ncbi.nlm.nih.gov/',
      isSaved: true,
      savedCollections: selectedCollectionId !== 'all' ? [selectedCollectionId] : ['col-pharmaceutics'],
      tags: ['Manual Entry'],
      objective: newObjective.trim() || undefined,
      methodSummary: newMethodSummary.trim() || undefined,
      sampleModel: newSampleModel.trim() || undefined,
      mainFindings: newMainFindings.trim() || undefined,
    };

    researchService.savePaper(paper);
    setPapers(researchService.getPapers());
    setSelectedPaperId(paper.id);
    setShowAddPaperModal(false);

    // Reset Form
    setNewTitle('');
    setNewAuthors('');
    setNewJournal('');
    setNewDoi('');
    setNewPmid('');
    setNewPublisher('');
    setNewAbstract('');
    setNewKeywords('');
    setNewObjective('');
    setNewMethodSummary('');
    setNewSampleModel('');
    setNewMainFindings('');
  };

  const handleCreateCollection = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newColName.trim()) return;

    const newCol: LiteratureCollection = {
      id: `col-${Date.now()}`,
      name: newColName.trim(),
      description: newColDesc.trim() || 'User curated research literature collection.',
      category: newColCategory,
      icon: newColIcon || '📚',
      color: newColColor || 'blue',
      paperIds: activePaper ? [activePaper.id] : [],
      isPreset: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    researchService.saveCollection(newCol);
    setCollections(researchService.getCollections());
    setShowCreateCollectionModal(false);
    setNewColName('');
    setNewColDesc('');
  };

  const handleAttachToProject = (projId: string) => {
    if (!activePaper) return;
    researchService.attachPaperToProject(activePaper.id, projId);
    setPapers(researchService.getPapers());
    setShowProjectAttachModal(false);
  };

  // Live Citation text for active paper
  const activeCitationText = useMemo(() => {
    if (!activePaper) return '';
    return CitationService.generateCitation(activePaper, citationStyle);
  }, [activePaper, citationStyle]);

  const handleCopyCitation = () => {
    if (!activeCitationText) return;
    navigator.clipboard.writeText(activeCitationText);
    setCopiedCitation(true);
    setTimeout(() => setCopiedCitation(false), 2000);
  };

  const handleCopyBibtex = () => {
    if (!activePaper) return;
    const bib = CitationService.generateBibTeX(activePaper);
    navigator.clipboard.writeText(bib);
    setCopiedBibtex(true);
    setTimeout(() => setCopiedBibtex(false), 2000);
  };

  const handleCopyRis = () => {
    if (!activePaper) return;
    const ris = CitationService.generateRIS(activePaper);
    navigator.clipboard.writeText(ris);
    setCopiedRis(true);
    setTimeout(() => setCopiedRis(false), 2000);
  };

  // Matrix Exports
  const matrixPapers = useMemo(() => {
    if (matrixSelectedIds.length === 0) return filteredPapers;
    return papers.filter((p) => matrixSelectedIds.includes(p.id));
  }, [papers, matrixSelectedIds, filteredPapers]);

  const handleExportMatrixCsv = () => {
    const csv = CitationService.exportMatrixToCSV(matrixPapers);
    CitationService.downloadFile(csv, `rxscholar-literature-matrix-${Date.now()}.csv`, 'text/csv;charset=utf-8');
  };

  const handleExportMatrixMarkdown = () => {
    const md = CitationService.exportMatrixToMarkdown(matrixPapers);
    CitationService.downloadFile(md, `rxscholar-literature-matrix-${Date.now()}.md`, 'text/markdown;charset=utf-8');
  };

  // AI Assistant Call
  const handleRunAIAssistant = async () => {
    setAiLoading(true);
    setAiResult(null);
    try {
      const selectedPapersData = papers.filter((p) => aiSelectedPaperIds.includes(p.id));
      const targetQuery = selectedPapersData.map((p) => p.title).join('; ') || 'Pharmaceutical Literature Synthesis';

      const res = await researchService.callResearchAI({
        action: aiAction,
        query: targetQuery,
        inputData: selectedPapersData,
        customPrompt: aiCustomPrompt.trim() || undefined,
      });
      setAiResult(res);
    } catch (err) {
      console.error('Literature AI Assistant Error:', err);
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16">
      {/* Top Header Card */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/50 px-2.5 py-1 rounded-md mb-2">
              <BookOpen className="w-3.5 h-3.5" />
              RxScholar Academic & Research Hub
            </div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
              Research Paper Manager & Literature Library
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-3xl">
              Personal reference library and systematic evidence engine for pharmacy researchers, students, and dissertation candidates. Search, synthesize, compare matrices, generate citations, and extract verified insights.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={() => setShowAddPaperModal(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold rounded-xl shadow-xs transition"
            >
              <Plus className="w-4 h-4" />
              Add Paper Record
            </button>
            <button
              onClick={() => setShowCreateCollectionModal(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold rounded-xl transition"
            >
              <FolderPlus className="w-4 h-4" />
              New Collection
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 mt-6 pt-4 border-t border-slate-100 dark:border-slate-800">
          {[
            { id: 'library', label: 'Research Library', icon: BookOpen, count: papers.length },
            { id: 'detail', label: 'Paper Details & Notes', icon: FileText, disabled: !activePaper },
            { id: 'matrix', label: 'Literature Matrix', icon: Table, count: matrixPapers.length },
            { id: 'collections', label: 'Collections', icon: Folder, count: collections.length },
            { id: 'citations', label: 'Citation & DOI Generator', icon: Quote },
            { id: 'ai-assistant', label: 'AI Literature Assistant', icon: Sparkles, badge: 'Smart' },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = viewMode === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setViewMode(tab.id as PaperManagerViewMode)}
                disabled={tab.disabled}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-medium transition ${
                  isActive
                    ? 'bg-blue-600 text-white font-semibold shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/60'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
                {tab.count !== undefined && (
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono ${
                      isActive
                        ? 'bg-blue-700 text-white'
                        : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {tab.count}
                  </span>
                )}
                {tab.badge && (
                  <span className="px-1.5 py-0.5 bg-amber-400/20 text-amber-600 dark:text-amber-300 rounded text-[9px] font-bold">
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Copyright Compliance & Academic Integrity Banner */}
      <div className="p-3.5 bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/60 rounded-xl flex items-start gap-3 text-xs text-amber-900 dark:text-amber-300">
        <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
        <div className="leading-relaxed">
          <strong>Academic Copyright & Open Access Disclaimer:</strong> RxScholar indexes abstracts, metadata, citations, and analytical summaries. Full copyrighted texts are accessed directly via official publisher DOI portals (Elsevier, Nature, Science, Springer, ACS) in compliance with institutional copyright regulations. AI generated outputs are strictly verified against indexed literature references.
        </div>
      </div>

      {/* ==================================================== */}
      {/* 1. RESEARCH LIBRARY VIEW */}
      {/* ==================================================== */}
      {viewMode === 'library' && (
        <div className="space-y-6">
          {/* Search, Sort, and Filter Controls */}
          <div className="bg-white dark:bg-slate-900 rounded-xl p-4 border border-slate-200 dark:border-slate-800 shadow-xs space-y-3">
            <div className="flex flex-col lg:flex-row gap-3 items-center justify-between">
              {/* Search Bar */}
              <div className="relative w-full lg:w-96">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search by Title, Author, DOI, PMID, Keyword, Journal..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-blue-500 text-slate-800 dark:text-slate-100 placeholder-slate-400"
                />
              </div>

              {/* Quick Filters */}
              <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
                {/* Category Select */}
                <select
                  value={filterCategory}
                  onChange={(e) => setFilterCategory(e.target.value)}
                  className="px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-300"
                >
                  <option value="all">All Subjects</option>
                  <option value="Pharmaceutics">Pharmaceutics</option>
                  <option value="Drug Delivery">Drug Delivery</option>
                  <option value="Pharmacology">Pharmacology</option>
                  <option value="Nanotechnology">Nanotechnology</option>
                  <option value="Drug Discovery">Drug Discovery</option>
                  <option value="Dissertation">Dissertation</option>
                  <option value="Review Article">Review Article</option>
                </select>

                {/* Evidence Level Select */}
                <select
                  value={filterEvidenceLevel}
                  onChange={(e) => setFilterEvidenceLevel(e.target.value)}
                  className="px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-300"
                >
                  <option value="all">All Evidence Types</option>
                  <option value="Randomized Controlled Trial">Randomized Controlled Trial</option>
                  <option value="Meta-Analysis">Meta-Analysis</option>
                  <option value="Published Evidence">Published Evidence</option>
                  <option value="Review Article">Review Article</option>
                  <option value="Preclinical Study">Preclinical Study</option>
                </select>

                {/* Journal Filter */}
                <select
                  value={filterJournal}
                  onChange={(e) => setFilterJournal(e.target.value)}
                  className="px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-300 max-w-[150px] truncate"
                >
                  <option value="all">All Journals</option>
                  {availableJournals.map((j) => (
                    <option key={j} value={j}>
                      {j}
                    </option>
                  ))}
                </select>

                {/* Sort By */}
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as any)}
                  className="px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-300"
                >
                  <option value="year-desc">Newest Year</option>
                  <option value="year-asc">Oldest Year</option>
                  <option value="citations">Most Cited</option>
                  <option value="title">Title (A-Z)</option>
                </select>

                {/* Saved Only Toggle */}
                <button
                  onClick={() => setFilterSavedOnly(!filterSavedOnly)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                    filterSavedOnly
                      ? 'bg-amber-500 text-white font-semibold'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                  }`}
                >
                  <Bookmark className="w-3.5 h-3.5" />
                  <span>Saved Only</span>
                </button>
              </div>
            </div>

            {/* Collection Filter Pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto pt-2 border-t border-slate-100 dark:border-slate-800">
              <span className="text-[11px] font-semibold text-slate-400 shrink-0 mr-1">Collections:</span>
              <button
                onClick={() => setSelectedCollectionId('all')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition shrink-0 ${
                  selectedCollectionId === 'all'
                    ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-bold'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200'
                }`}
              >
                All Papers ({papers.length})
              </button>
              {collections.map((col) => (
                <button
                  key={col.id}
                  onClick={() => setSelectedCollectionId(col.id)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium transition shrink-0 ${
                    selectedCollectionId === col.id
                      ? 'bg-blue-600 text-white font-bold'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200'
                  }`}
                >
                  <span>{col.icon || '📁'}</span>
                  <span>{col.name}</span>
                  <span className="opacity-70 text-[9px]">({col.paperIds.length})</span>
                </button>
              ))}
            </div>
          </div>

          {/* Papers Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredPapers.map((paper) => {
              const isSelected = selectedPaperId === paper.id;
              return (
                <div
                  key={paper.id}
                  onClick={() => {
                    setSelectedPaperId(paper.id);
                    setViewMode('detail');
                  }}
                  className={`bg-white dark:bg-slate-900 rounded-xl p-5 border transition cursor-pointer flex flex-col justify-between hover:shadow-md ${
                    isSelected
                      ? 'border-blue-500 ring-2 ring-blue-500/20'
                      : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[10px] font-bold px-2 py-0.5 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded">
                          {paper.year}
                        </span>
                        {paper.subjectArea && (
                          <span className="text-[10px] font-semibold px-2 py-0.5 bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 rounded">
                            {paper.subjectArea}
                          </span>
                        )}
                        <EvidenceClassificationBadge level={paper.evidenceLevel} />
                      </div>

                      <button
                        onClick={(e) => handleToggleSave(paper.id, e)}
                        className={`p-1.5 rounded-lg transition ${
                          paper.isSaved
                            ? 'text-amber-500 bg-amber-50 dark:bg-amber-950/50'
                            : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-200'
                        }`}
                        title={paper.isSaved ? 'Remove from Saved' : 'Save Paper'}
                      >
                        <Bookmark className={`w-4 h-4 ${paper.isSaved ? 'fill-current' : ''}`} />
                      </button>
                    </div>

                    <h3 className="font-bold text-sm text-slate-900 dark:text-white leading-snug line-clamp-2">
                      {paper.title}
                    </h3>

                    <p className="text-xs text-slate-600 dark:text-slate-400 font-medium">
                      {paper.authors.slice(0, 3).join(', ')}
                      {paper.authors.length > 3 ? ' et al.' : ''}
                    </p>

                    <div className="text-[11px] text-slate-500 dark:text-slate-400 italic">
                      {paper.journal} {paper.volumeIssue ? `• ${paper.volumeIssue}` : ''}
                    </div>

                    <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-3 leading-relaxed">
                      {paper.abstract}
                    </p>
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px]">
                    <div className="flex items-center gap-2 text-slate-400 font-mono">
                      <span>DOI: {paper.doi.slice(0, 16)}...</span>
                      {paper.citationCount > 0 && (
                        <span>• {paper.citationCount} cites</span>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 text-blue-600 dark:text-blue-400 font-semibold">
                      <span>View Full Record</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {filteredPapers.length === 0 && (
            <div className="bg-white dark:bg-slate-900 rounded-xl p-12 text-center border border-slate-200 dark:border-slate-800 space-y-3">
              <Search className="w-8 h-8 text-slate-300 mx-auto" />
              <h3 className="text-base font-bold text-slate-800 dark:text-slate-200">
                No research papers matched your search criteria
              </h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Try loosening your filters, selecting a different research area, or adding a new paper record directly.
              </p>
              <button
                onClick={() => {
                  setSearchQuery('');
                  setFilterCategory('all');
                  setFilterEvidenceLevel('all');
                  setFilterSavedOnly(false);
                  setFilterJournal('all');
                }}
                className="px-3.5 py-1.5 bg-slate-100 dark:bg-slate-800 text-xs font-semibold rounded-lg text-slate-700 dark:text-slate-300 hover:bg-slate-200"
              >
                Reset All Filters
              </button>
            </div>
          )}
        </div>
      )}

      {/* ==================================================== */}
      {/* 2. PAPER DETAILS & LITERATURE NOTES VIEW */}
      {/* ==================================================== */}
      {viewMode === 'detail' && activePaper && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left 2 Cols: Paper Metadata & Literature Notes Editor */}
          <div className="lg:col-span-2 space-y-6">
            {/* Metadata Card */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
              <div className="flex items-start justify-between gap-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2.5 py-1 bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 font-bold text-xs rounded-md">
                    {activePaper.subjectArea || 'Pharmaceutics'}
                  </span>
                  <span className="px-2.5 py-1 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs rounded-md font-mono">
                    Year {activePaper.year}
                  </span>
                  <EvidenceClassificationBadge level={activePaper.evidenceLevel} />
                  {activePaper.openAccess && (
                    <span className="px-2 py-0.5 bg-emerald-50 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 text-[10px] font-bold rounded">
                      Open Access
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => handleToggleSave(activePaper.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                      activePaper.isSaved
                        ? 'bg-amber-500 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
                    }`}
                  >
                    <Bookmark className={`w-3.5 h-3.5 ${activePaper.isSaved ? 'fill-current' : ''}`} />
                    <span>{activePaper.isSaved ? 'Saved in Library' : 'Save Paper'}</span>
                  </button>
                  <button
                    onClick={() => setShowProjectAttachModal(true)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-semibold rounded-lg hover:bg-slate-200"
                  >
                    <LinkIcon className="w-3.5 h-3.5" />
                    <span>Link Project</span>
                  </button>
                </div>
              </div>

              <h2 className="text-xl font-bold text-slate-900 dark:text-white leading-tight">
                {activePaper.title}
              </h2>

              <div className="text-xs text-slate-600 dark:text-slate-300 flex flex-wrap items-center gap-x-4 gap-y-1">
                <span className="font-semibold">{activePaper.authors.join(', ')}</span>
                <span>•</span>
                <span className="italic">{activePaper.journal} ({activePaper.year})</span>
                {activePaper.volumeIssue && <span>• {activePaper.volumeIssue}</span>}
                {activePaper.pages && <span>pp. {activePaper.pages}</span>}
              </div>

              {/* DOI / PMID / Links */}
              <div className="flex flex-wrap items-center gap-3 pt-2 text-xs font-mono">
                <a
                  href={activePaper.originalSourceUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 hover:underline"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>DOI: {activePaper.doi}</span>
                </a>
                {activePaper.pmid && (
                  <a
                    href={`https://pubmed.ncbi.nlm.nih.gov/${activePaper.pmid}/`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 hover:underline"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>PMID: {activePaper.pmid}</span>
                  </a>
                )}
                {activePaper.publisher && (
                  <span className="text-slate-400 font-sans">
                    Publisher: {activePaper.publisher}
                  </span>
                )}
              </div>

              {/* Abstract */}
              <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Peer-Reviewed Abstract
                </div>
                <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                  {activePaper.abstract}
                </p>
              </div>

              {/* Keywords */}
              <div className="flex flex-wrap items-center gap-1.5 pt-2">
                {activePaper.keywords.map((kw) => (
                  <span
                    key={kw}
                    className="px-2 py-0.5 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 rounded-md text-[10px]"
                  >
                    #{kw}
                  </span>
                ))}
              </div>
            </div>

            {/* Literature Notes Workbench */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-xs space-y-5">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <Edit3 className="w-4 h-4 text-blue-600" />
                    Structured Literature Notes & Evidence Extraction
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Record your scientific findings, methodology details, experimental limitations, and future research hypotheses.
                  </p>
                </div>

                <button
                  onClick={handleSaveNotes}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold rounded-xl shadow-xs transition"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{notesSaveStatus ? 'Saved to Database!' : 'Save Literature Notes'}</span>
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Personal Notes */}
                <div className="space-y-1.5 md:col-span-2">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    Personal Research Notes
                  </label>
                  <textarea
                    rows={3}
                    value={notePersonal}
                    onChange={(e) => setNotePersonal(e.target.value)}
                    placeholder="Your synthesis, critical impressions, and core relevance to your research project..."
                    className="w-full p-2.5 text-xs bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-100"
                  />
                </div>

                {/* Key Findings */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    Key Findings & Quantitative Results
                  </label>
                  <textarea
                    rows={3}
                    value={noteFindings}
                    onChange={(e) => setNoteFindings(e.target.value)}
                    placeholder="Main biological outcomes, IC50 values, dissolution percentages, pharmacokinetic metrics..."
                    className="w-full p-2.5 text-xs bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-100"
                  />
                </div>

                {/* Important Methods */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    Important Methods & Protocols
                  </label>
                  <textarea
                    rows={3}
                    value={noteMethods}
                    onChange={(e) => setNoteMethods(e.target.value)}
                    placeholder="Assay protocols, cell lines, crystallization parameters, dissolution apparatus, HPLC methods..."
                    className="w-full p-2.5 text-xs bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-100"
                  />
                </div>

                {/* Limitations */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    Methodological Limitations
                  </label>
                  <textarea
                    rows={3}
                    value={noteLimitations}
                    onChange={(e) => setNoteLimitations(e.target.value)}
                    placeholder="Lack of in vivo verification, small sample size, high attrition rate, assay artifacts..."
                    className="w-full p-2.5 text-xs bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-100"
                  />
                </div>

                {/* Research Gaps */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    Identified Research Gaps
                  </label>
                  <textarea
                    rows={3}
                    value={noteGaps}
                    onChange={(e) => setNoteGaps(e.target.value)}
                    placeholder="Unanswered mechanistic questions, missing formulation stability studies, uncharacterized off-targets..."
                    className="w-full p-2.5 text-xs bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-100"
                  />
                </div>

                {/* Ideas for Future Research */}
                <div className="space-y-1.5 md:col-span-2">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    Ideas & Hypotheses for Future Research
                  </label>
                  <textarea
                    rows={2}
                    value={noteFutureIdeas}
                    onChange={(e) => setNoteFutureIdeas(e.target.value)}
                    placeholder="Novel bioisosteric derivatives to test, combinations to formulate, dissertation thesis hypotheses..."
                    className="w-full p-2.5 text-xs bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-100"
                  />
                </div>
              </div>

              {/* Quotations Manager with Source Tracking */}
              <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                    <Quote className="w-3.5 h-3.5 text-blue-600" />
                    Key Quotations & Source Citations ({activePaper.notesRecord?.quotations?.length || 0})
                  </div>
                  <button
                    onClick={() => setShowAddQuote(!showAddQuote)}
                    className="px-2.5 py-1 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[11px] font-semibold rounded-lg hover:bg-slate-200"
                  >
                    + Add Quotation
                  </button>
                </div>

                {/* Add Quote Form */}
                {showAddQuote && (
                  <form onSubmit={handleAddQuotation} className="bg-slate-50 dark:bg-slate-800/50 p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 space-y-2.5">
                    <textarea
                      rows={2}
                      value={quoteText}
                      onChange={(e) => setQuoteText(e.target.value)}
                      placeholder="Exact verbatim quotation from the manuscript..."
                      required
                      className="w-full p-2 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-100"
                    />
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <input
                        type="text"
                        placeholder="Page # (e.g. 1162)"
                        value={quotePage}
                        onChange={(e) => setQuotePage(e.target.value)}
                        className="p-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg"
                      />
                      <input
                        type="text"
                        placeholder="Section (e.g. Results / Discussion)"
                        value={quoteSection}
                        onChange={(e) => setQuoteSection(e.target.value)}
                        className="p-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg"
                      />
                      <input
                        type="text"
                        placeholder="Context / Note"
                        value={quoteContext}
                        onChange={(e) => setQuoteContext(e.target.value)}
                        className="p-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg"
                      />
                    </div>
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setShowAddQuote(false)}
                        className="px-3 py-1 text-xs text-slate-500 hover:bg-slate-200 rounded-lg"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className="px-3 py-1 bg-blue-600 text-white text-xs font-semibold rounded-lg shadow-xs"
                      >
                        Save Quotation
                      </button>
                    </div>
                  </form>
                )}

                {/* Quotations List */}
                <div className="space-y-2">
                  {(activePaper.notesRecord?.quotations || []).map((q) => (
                    <div
                      key={q.id}
                      className="p-3 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-slate-200/80 dark:border-slate-800 text-xs space-y-1 relative group"
                    >
                      <div className="italic text-slate-800 dark:text-slate-200 leading-relaxed font-serif">
                        "{q.text}"
                      </div>
                      <div className="flex items-center justify-between text-[10px] text-slate-500 pt-1">
                        <span className="font-mono">
                          {q.pageNumber ? `p. ${q.pageNumber}` : ''} {q.section ? `• ${q.section}` : ''} {q.context ? `(${q.context})` : ''}
                        </span>
                        <button
                          onClick={() => handleDeleteQuotation(q.id)}
                          className="opacity-0 group-hover:opacity-100 text-rose-500 hover:text-rose-600 transition"
                          title="Delete Quotation"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                  {(!activePaper.notesRecord?.quotations || activePaper.notesRecord.quotations.length === 0) && (
                    <div className="text-xs text-slate-400 text-center py-2">
                      No tracked quotations added yet.
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Right Col: Quick Actions, Formatted Citation, & Connected Projects */}
          <div className="space-y-6">
            {/* Formatted Citation Card */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200 dark:border-slate-800 shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                  <Quote className="w-3.5 h-3.5 text-blue-600" />
                  Auto-Generated Citation
                </div>
                <select
                  value={citationStyle}
                  onChange={(e) => setCitationStyle(e.target.value as CitationStyle)}
                  className="px-2 py-1 text-[11px] bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-300 font-semibold uppercase"
                >
                  <option value="vancouver">Vancouver</option>
                  <option value="apa">APA 7th</option>
                  <option value="harvard">Harvard</option>
                  <option value="chicago">Chicago</option>
                  <option value="mla">MLA</option>
                </select>
              </div>

              <div className="p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-serif leading-relaxed text-slate-800 dark:text-slate-200 select-all">
                {activeCitationText}
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  onClick={handleCopyCitation}
                  className="flex-1 py-1.5 px-3 bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 text-blue-600 dark:text-blue-300 text-xs font-semibold rounded-lg transition inline-flex items-center justify-center gap-1"
                >
                  {copiedCitation ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedCitation ? 'Copied!' : 'Copy Citation'}</span>
                </button>
                <button
                  onClick={handleCopyBibtex}
                  className="py-1.5 px-3 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-300 text-xs font-semibold rounded-lg transition"
                >
                  {copiedBibtex ? 'BibTeX Copied' : 'BibTeX'}
                </button>
                <button
                  onClick={handleCopyRis}
                  className="py-1.5 px-3 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-300 text-xs font-semibold rounded-lg transition"
                >
                  {copiedRis ? 'RIS Copied' : 'RIS'}
                </button>
              </div>
            </div>

            {/* Connected Projects Card */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200 dark:border-slate-800 shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                  <Building className="w-3.5 h-3.5 text-blue-600" />
                  Attached Research Projects
                </div>
                <button
                  onClick={() => setShowProjectAttachModal(true)}
                  className="text-[11px] text-blue-600 hover:underline font-semibold"
                >
                  + Link
                </button>
              </div>

              <div className="space-y-2">
                {projects
                  .filter((proj) => activePaper.projectIds?.includes(proj.id))
                  .map((proj) => (
                    <div
                      key={proj.id}
                      className="p-2.5 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-slate-200/80 dark:border-slate-800 flex items-center justify-between"
                    >
                      <div>
                        <div className="text-xs font-bold text-slate-800 dark:text-slate-200">
                          {proj.title}
                        </div>
                        <div className="text-[10px] text-slate-400 capitalize">
                          {proj.therapeuticArea || proj.researchType || 'Research'} • Stage: {proj.stage}
                        </div>
                      </div>
                      <button
                        onClick={() => {
                          researchService.detachPaperFromProject(activePaper.id, proj.id);
                          setPapers(researchService.getPapers());
                        }}
                        className="text-slate-400 hover:text-rose-500 p-1"
                        title="Detach from project"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}

                {(!activePaper.projectIds || activePaper.projectIds.length === 0) && (
                  <div className="text-xs text-slate-400 text-center py-2">
                    Not attached to any active research project yet.
                  </div>
                )}
              </div>
            </div>

            {/* Quick AI Launch Box */}
            <div className="bg-gradient-to-br from-blue-50 to-indigo-50 dark:from-blue-950/30 dark:to-indigo-950/30 rounded-2xl p-5 border border-blue-200/80 dark:border-blue-900/50 space-y-3">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                <h4 className="text-xs font-bold text-blue-950 dark:text-blue-200 uppercase tracking-wider">
                  AI Literature Assistant
                </h4>
              </div>
              <p className="text-xs text-blue-900/80 dark:text-blue-300 leading-relaxed">
                Extract empirical findings, identify unaddressed gaps, or generate a literature review outline from this paper.
              </p>
              <button
                onClick={() => {
                  setAiSelectedPaperIds([activePaper.id]);
                  setViewMode('ai-assistant');
                }}
                className="w-full py-2 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold rounded-xl shadow-xs transition"
              >
                Launch AI Assistant for Paper
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================================================== */}
      {/* 3. LITERATURE MATRIX COMPARISON VIEW */}
      {/* ==================================================== */}
      {viewMode === 'matrix' && (
        <div className="space-y-4">
          {/* Matrix Controls Bar */}
          <div className="bg-white dark:bg-slate-900 rounded-xl p-4 border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Table className="w-4 h-4 text-blue-600" />
                Multi-Paper Literature Synthesis Matrix
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Compare objectives, methodologies, biological samples, empirical findings, and identified research gaps side-by-side.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={handleExportMatrixCsv}
                className="inline-flex items-center gap-1 px-3 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-200 text-xs font-semibold rounded-lg transition"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
                Export CSV
              </button>
              <button
                onClick={handleExportMatrixMarkdown}
                className="inline-flex items-center gap-1 px-3 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-200 text-xs font-semibold rounded-lg transition"
              >
                <Download className="w-3.5 h-3.5 text-blue-600" />
                Export Markdown
              </button>
            </div>
          </div>

          {/* Table Container */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
            <div className="overflow-x-auto max-h-[650px]">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-50 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 uppercase font-semibold text-[11px] sticky top-0 z-10 border-b border-slate-200 dark:border-slate-700">
                  <tr>
                    <th className="p-3 w-48 shrink-0">Authors & Year</th>
                    <th className="p-3 w-64">Objective / Aim</th>
                    <th className="p-3 w-56">Methodology</th>
                    <th className="p-3 w-48">Sample / Target Model</th>
                    <th className="p-3 w-64">Main Findings</th>
                    <th className="p-3 w-56">Limitations</th>
                    <th className="p-3 w-56">Research Gap</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {matrixPapers.map((p) => (
                    <tr
                      key={p.id}
                      onClick={() => {
                        setSelectedPaperId(p.id);
                        setViewMode('detail');
                      }}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50 cursor-pointer transition"
                    >
                      <td className="p-3 align-top">
                        <div className="font-bold text-slate-900 dark:text-white">
                          {p.authors[0]} {p.authors.length > 1 ? 'et al.' : ''}
                        </div>
                        <div className="text-[11px] text-blue-600 dark:text-blue-400 font-mono">
                          {p.year}
                        </div>
                        <div className="text-[10px] text-slate-400 italic mt-0.5 line-clamp-1">
                          {p.journal}
                        </div>
                        <EvidenceClassificationBadge level={p.evidenceLevel} />
                      </td>

                      <td className="p-3 align-top text-slate-700 dark:text-slate-300 leading-relaxed">
                        {p.objective || p.abstract.slice(0, 140) + '...'}
                      </td>

                      <td className="p-3 align-top text-slate-700 dark:text-slate-300 leading-relaxed font-mono text-[11px]">
                        {p.methodSummary || p.notesRecord?.importantMethods || 'Empirical Assay / Protocol'}
                      </td>

                      <td className="p-3 align-top text-slate-700 dark:text-slate-300 leading-relaxed">
                        {p.sampleModel || 'Purified target enzyme / in vivo cohort'}
                      </td>

                      <td className="p-3 align-top text-slate-700 dark:text-slate-300 leading-relaxed">
                        {p.mainFindings || p.notesRecord?.keyFindings || 'Statistically significant efficacy reported.'}
                      </td>

                      <td className="p-3 align-top text-rose-700 dark:text-rose-400 leading-relaxed text-[11px]">
                        {p.limitationsSummary || p.notesRecord?.limitations || 'In vitro model limits; see source.'}
                      </td>

                      <td className="p-3 align-top text-amber-700 dark:text-amber-400 leading-relaxed text-[11px]">
                        {p.researchGapSummary || p.notesRecord?.researchGaps || 'Long-term translation required.'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ==================================================== */}
      {/* 4. LITERATURE COLLECTIONS STUDIO */}
      {/* ==================================================== */}
      {viewMode === 'collections' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {collections.map((col) => {
              const colPapers = papers.filter((p) => col.paperIds.includes(p.id));
              return (
                <div
                  key={col.id}
                  className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200 dark:border-slate-800 shadow-xs space-y-3 flex flex-col justify-between hover:shadow-md transition"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-xl">{col.icon || '📁'}</span>
                        <h4 className="font-bold text-sm text-slate-900 dark:text-white">
                          {col.name}
                        </h4>
                      </div>
                      <span className="px-2 py-0.5 bg-blue-50 dark:bg-blue-950 text-blue-600 dark:text-blue-300 font-mono text-[10px] font-bold rounded">
                        {colPapers.length} papers
                      </span>
                    </div>

                    <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed line-clamp-2">
                      {col.description}
                    </p>

                    <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Recent Papers in Collection
                      </div>
                      {colPapers.slice(0, 3).map((p) => (
                        <div
                          key={p.id}
                          onClick={() => {
                            setSelectedPaperId(p.id);
                            setViewMode('detail');
                          }}
                          className="text-xs text-slate-700 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 cursor-pointer truncate"
                        >
                          • {p.title}
                        </div>
                      ))}
                      {colPapers.length === 0 && (
                        <div className="text-xs text-slate-400 italic">No papers in this collection yet.</div>
                      )}
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                    <button
                      onClick={() => {
                        setSelectedCollectionId(col.id);
                        setViewMode('library');
                      }}
                      className="text-xs text-blue-600 dark:text-blue-400 font-semibold hover:underline"
                    >
                      Explore Collection →
                    </button>

                    {!col.isPreset && (
                      <button
                        onClick={() => {
                          researchService.deleteCollection(col.id);
                          setCollections(researchService.getCollections());
                        }}
                        className="text-slate-400 hover:text-rose-500 p-1"
                        title="Delete custom collection"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ==================================================== */}
      {/* 5. CITATION & DOI GENERATOR */}
      {/* ==================================================== */}
      {viewMode === 'citations' && (
        <div className="space-y-6">
          <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-xs space-y-5">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Quote className="w-4 h-4 text-blue-600" />
                Automated Multi-Format Citation Generator & DOI Lookup
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Generate rigorously formatted citations in Vancouver (ICMJE), APA 7th, Harvard, Chicago, or MLA. Export in BibTeX or RIS for EndNote/Zotero.
              </p>
            </div>

            {/* Paper Selector */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                Select Literature Paper
              </label>
              <select
                value={selectedPaperId}
                onChange={(e) => setSelectedPaperId(e.target.value)}
                className="w-full p-2.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-100"
              >
                {papers.map((p) => (
                  <option key={p.id} value={p.id}>
                    [{p.year}] {p.authors[0]} et al. — {p.title} ({p.journal})
                  </option>
                ))}
              </select>
            </div>

            {/* Citation Formatter */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  {(['vancouver', 'apa', 'harvard', 'chicago', 'mla'] as CitationStyle[]).map((st) => (
                    <button
                      key={st}
                      onClick={() => setCitationStyle(st)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wider transition ${
                        citationStyle === st
                          ? 'bg-blue-600 text-white shadow-xs'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>

                <button
                  onClick={handleCopyCitation}
                  className="px-3.5 py-1.5 bg-blue-50 dark:bg-blue-950 text-blue-600 dark:text-blue-300 text-xs font-semibold rounded-lg hover:bg-blue-100 transition inline-flex items-center gap-1.5"
                >
                  {copiedCitation ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedCitation ? 'Copied to Clipboard' : 'Copy Citation'}</span>
                </button>
              </div>

              <div className="p-4 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700 font-serif text-sm leading-relaxed text-slate-900 dark:text-slate-100 select-all">
                {activeCitationText}
              </div>
            </div>

            {/* BibTeX & RIS Previews */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-slate-100 dark:border-slate-800">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-300">BibTeX Format (.bib)</span>
                  <button
                    onClick={handleCopyBibtex}
                    className="text-xs text-blue-600 hover:underline font-semibold"
                  >
                    {copiedBibtex ? 'Copied' : 'Copy BibTeX'}
                  </button>
                </div>
                <pre className="p-3 bg-slate-900 text-slate-200 rounded-xl text-[11px] font-mono overflow-x-auto max-h-48">
                  {activePaper ? CitationService.generateBibTeX(activePaper) : ''}
                </pre>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-300">RIS Format (EndNote / Zotero)</span>
                  <button
                    onClick={handleCopyRis}
                    className="text-xs text-blue-600 hover:underline font-semibold"
                  >
                    {copiedRis ? 'Copied' : 'Copy RIS'}
                  </button>
                </div>
                <pre className="p-3 bg-slate-900 text-slate-200 rounded-xl text-[11px] font-mono overflow-x-auto max-h-48">
                  {activePaper ? CitationService.generateRIS(activePaper) : ''}
                </pre>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================================================== */}
      {/* 6. AI RESEARCH ASSISTANT WORKBENCH */}
      {/* ==================================================== */}
      {viewMode === 'ai-assistant' && (
        <div className="space-y-6">
          <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-xs space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-blue-600" />
                  AI Literature Research Assistant & Synthesis Engine
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Extract empirical findings, compare literature cohorts, identify research gaps, and construct thesis literature review outlines.
                </p>
              </div>
            </div>

            {/* Action Selector */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
              {[
                { id: 'summarize-paper', label: 'Summarize', desc: 'Objectives & Outcomes' },
                { id: 'compare-papers', label: 'Compare Papers', desc: 'Cross-Study Synthesis' },
                { id: 'extract-key-findings', label: 'Key Findings', desc: 'Quantitative Facts' },
                { id: 'identify-research-gaps', label: 'Research Gaps', desc: 'Unanswered Questions' },
                { id: 'create-literature-review-outline', label: 'Review Outline', desc: 'Thesis Structure' },
                { id: 'organize-by-topic', label: 'Topic Organizer', desc: 'Thematic Mapping' },
              ].map((act) => (
                <button
                  key={act.id}
                  onClick={() => setAiAction(act.id as any)}
                  className={`p-3 rounded-xl text-left border transition ${
                    aiAction === act.id
                      ? 'bg-blue-50 dark:bg-blue-950/60 border-blue-500 ring-2 ring-blue-500/20 text-blue-900 dark:text-blue-200'
                      : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-slate-300'
                  }`}
                >
                  <div className="text-xs font-bold">{act.label}</div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">{act.desc}</div>
                </button>
              ))}
            </div>

            {/* Custom Focus Input */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                Custom Research Directive (Optional)
              </label>
              <input
                type="text"
                placeholder="e.g. Focus on oral bioaccessibility, ionic lipid pKa values, or dissolution kinetics..."
                value={aiCustomPrompt}
                onChange={(e) => setAiCustomPrompt(e.target.value)}
                className="w-full p-2.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-100"
              />
            </div>

            {/* Execute Button */}
            <button
              onClick={handleRunAIAssistant}
              disabled={aiLoading}
              className="w-full py-2.5 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-semibold rounded-xl shadow-xs transition flex items-center justify-center gap-2"
            >
              {aiLoading ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>Synthesizing Pharmaceutical Literature...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>Execute AI Literature Synthesis</span>
                </>
              )}
            </button>

            {/* AI Results Output */}
            {aiResult && (
              <div className="mt-6 pt-6 border-t border-slate-100 dark:border-slate-800 space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                    {aiResult.title}
                  </h4>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] px-2 py-0.5 bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 font-bold rounded">
                      Model: {aiResult.modelUsed}
                    </span>
                    <button
                      onClick={() => {
                        const txt = `# ${aiResult.title}\n\n${aiResult.executiveSummary}\n\n${aiResult.detailedAnalysis}`;
                        navigator.clipboard.writeText(txt);
                        setAiCopied(true);
                        setTimeout(() => setAiCopied(false), 2000);
                      }}
                      className="px-2.5 py-1 bg-slate-100 dark:bg-slate-800 text-xs font-semibold rounded-lg text-slate-700 dark:text-slate-300 hover:bg-slate-200"
                    >
                      {aiCopied ? 'Copied' : 'Copy Synthesis'}
                    </button>
                  </div>
                </div>

                <div className="p-3.5 bg-blue-50/70 dark:bg-blue-950/40 border border-blue-100 dark:border-blue-900/50 rounded-xl text-xs text-blue-950 dark:text-blue-200 leading-relaxed font-medium">
                  {aiResult.executiveSummary}
                </div>

                {/* Evidence Classification Items */}
                {aiResult.classifiedEvidence && aiResult.classifiedEvidence.length > 0 && (
                  <div className="space-y-2">
                    <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      Scientific Classification & Source Basis
                    </div>
                    <div className="space-y-1.5">
                      {aiResult.classifiedEvidence.map((ev, idx) => (
                        <div
                          key={idx}
                          className="p-2.5 bg-slate-50 dark:bg-slate-800/50 rounded-lg border border-slate-200/80 dark:border-slate-700/80 text-xs flex items-start gap-2.5"
                        >
                          <EvidenceClassificationBadge level={ev.type as any} />
                          <div className="flex-1">
                            <span className="text-slate-800 dark:text-slate-200">{ev.statement}</span>
                            {ev.citationOrBasis && (
                              <span className="block text-[10px] text-slate-400 font-mono mt-0.5">
                                Basis: {ev.citationOrBasis}
                              </span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Detailed Analysis Markdown */}
                <div className="p-4 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-slate-200 dark:border-slate-700 text-xs text-slate-800 dark:text-slate-200 leading-relaxed whitespace-pre-line font-sans">
                  {aiResult.detailedAnalysis}
                </div>

                {/* Integrity Disclaimer */}
                <div className="p-3 bg-slate-100 dark:bg-slate-800/80 rounded-xl text-[11px] text-slate-500 leading-relaxed">
                  <strong>Scientific Notice:</strong> {aiResult.safetyAndIntegrityDisclaimer}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================================================== */}
      {/* MODAL: ADD PAPER RECORD */}
      {/* ==================================================== */}
      {showAddPaperModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-2xl w-full p-6 border border-slate-200 dark:border-slate-800 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Plus className="w-4 h-4 text-blue-600" />
                Add Literature Paper Record
              </h3>
              <button
                onClick={() => setShowAddPaperModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreatePaper} className="space-y-4 text-xs">
              <div className="space-y-1">
                <label className="font-bold text-slate-700 dark:text-slate-300">Paper Title *</label>
                <input
                  type="text"
                  required
                  placeholder="Full title of the published manuscript..."
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  className="w-full p-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-100"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-bold text-slate-700 dark:text-slate-300">Authors (Comma separated)</label>
                  <input
                    type="text"
                    placeholder="e.g. Istvan ES, Deisenhofer J"
                    value={newAuthors}
                    onChange={(e) => setNewAuthors(e.target.value)}
                    className="w-full p-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-100"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-slate-700 dark:text-slate-300">Journal Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Science, N Engl J Med, Nature"
                    value={newJournal}
                    onChange={(e) => setNewJournal(e.target.value)}
                    className="w-full p-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-100"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-slate-700 dark:text-slate-300">Publication Year</label>
                  <input
                    type="number"
                    value={newYear}
                    onChange={(e) => setNewYear(Number(e.target.value))}
                    className="w-full p-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-100"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-slate-700 dark:text-slate-300">Research Area / Category</label>
                  <select
                    value={newSubjectArea}
                    onChange={(e) => setNewSubjectArea(e.target.value)}
                    className="w-full p-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-100"
                  >
                    <option value="Pharmaceutics">Pharmaceutics</option>
                    <option value="Drug Delivery">Drug Delivery</option>
                    <option value="Pharmacology">Pharmacology</option>
                    <option value="Nanotechnology">Nanotechnology</option>
                    <option value="Drug Discovery">Drug Discovery</option>
                    <option value="Dissertation">Dissertation</option>
                    <option value="Review Article">Review Article</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-slate-700 dark:text-slate-300">DOI</label>
                  <input
                    type="text"
                    placeholder="10.1016/..."
                    value={newDoi}
                    onChange={(e) => setNewDoi(e.target.value)}
                    className="w-full p-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-100"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-slate-700 dark:text-slate-300">PMID (NCBI)</label>
                  <input
                    type="text"
                    placeholder="e.g. 11349148"
                    value={newPmid}
                    onChange={(e) => setNewPmid(e.target.value)}
                    className="w-full p-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-100"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-700 dark:text-slate-300">Abstract *</label>
                <textarea
                  rows={3}
                  required
                  placeholder="Official abstract text..."
                  value={newAbstract}
                  onChange={(e) => setNewAbstract(e.target.value)}
                  className="w-full p-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-100"
                />
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-700 dark:text-slate-300">Keywords (Comma separated)</label>
                <input
                  type="text"
                  placeholder="e.g. Statins, HMG-CoA Reductase, Dissolution Kinetics"
                  value={newKeywords}
                  onChange={(e) => setNewKeywords(e.target.value)}
                  className="w-full p-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-100"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowAddPaperModal(false)}
                  className="px-4 py-2 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold rounded-xl hover:bg-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 text-white font-semibold rounded-xl hover:bg-blue-500 shadow-xs"
                >
                  Add Paper Record
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================================================== */}
      {/* MODAL: CREATE COLLECTION */}
      {/* ==================================================== */}
      {showCreateCollectionModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full p-6 border border-slate-200 dark:border-slate-800 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <FolderPlus className="w-4 h-4 text-blue-600" />
                Create Literature Collection
              </h3>
              <button
                onClick={() => setShowCreateCollectionModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateCollection} className="space-y-3.5 text-xs">
              <div className="space-y-1">
                <label className="font-bold text-slate-700 dark:text-slate-300">Collection Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Targeted Nanoparticles for CNS"
                  value={newColName}
                  onChange={(e) => setNewColName(e.target.value)}
                  className="w-full p-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-100"
                />
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-700 dark:text-slate-300">Description</label>
                <textarea
                  rows={2}
                  placeholder="Brief description of the research topic and scope..."
                  value={newColDesc}
                  onChange={(e) => setNewColDesc(e.target.value)}
                  className="w-full p-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-100"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="font-bold text-slate-700 dark:text-slate-300">Icon Emoji</label>
                  <input
                    type="text"
                    value={newColIcon}
                    onChange={(e) => setNewColIcon(e.target.value)}
                    className="w-full p-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-center"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-slate-700 dark:text-slate-300">Category</label>
                  <select
                    value={newColCategory}
                    onChange={(e) => setNewColCategory(e.target.value)}
                    className="w-full p-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
                  >
                    <option value="Pharmaceutics">Pharmaceutics</option>
                    <option value="Drug Delivery">Drug Delivery</option>
                    <option value="Pharmacology">Pharmacology</option>
                    <option value="Nanotechnology">Nanotechnology</option>
                    <option value="Drug Discovery">Drug Discovery</option>
                    <option value="Dissertation">Dissertation</option>
                    <option value="Review Article">Review Article</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowCreateCollectionModal(false)}
                  className="px-3.5 py-2 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 text-white font-semibold rounded-xl hover:bg-blue-500 shadow-xs"
                >
                  Create Collection
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================================================== */}
      {/* MODAL: ATTACH PAPER TO PROJECT */}
      {/* ==================================================== */}
      {showProjectAttachModal && activePaper && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full p-6 border border-slate-200 dark:border-slate-800 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <LinkIcon className="w-4 h-4 text-blue-600" />
                Attach Paper to Research Project
              </h3>
              <button
                onClick={() => setShowProjectAttachModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-slate-500">
              Attach <strong>"{activePaper.title}"</strong> to one of your active research lab projects:
            </p>

            <div className="space-y-2 max-h-60 overflow-y-auto">
              {projects.map((proj) => {
                const isAttached = activePaper.projectIds?.includes(proj.id);
                return (
                  <div
                    key={proj.id}
                    className="p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2"
                  >
                    <div>
                      <div className="text-xs font-bold text-slate-900 dark:text-white">
                        {proj.title}
                      </div>
                      <div className="text-[10px] text-slate-400 capitalize">
                        {proj.therapeuticArea || proj.researchType || 'Research'} • Stage: {proj.stage}
                      </div>
                    </div>

                    <button
                      onClick={() => handleAttachToProject(proj.id)}
                      disabled={isAttached}
                      className={`px-2.5 py-1 text-xs font-semibold rounded-lg transition ${
                        isAttached
                          ? 'bg-slate-200 dark:bg-slate-700 text-slate-400 cursor-default'
                          : 'bg-blue-600 hover:bg-blue-500 text-white shadow-xs'
                      }`}
                    >
                      {isAttached ? 'Attached' : 'Attach'}
                    </button>
                  </div>
                );
              })}
            </div>

            <div className="flex justify-end pt-2">
              <button
                onClick={() => setShowProjectAttachModal(false)}
                className="px-4 py-2 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-semibold rounded-xl"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
