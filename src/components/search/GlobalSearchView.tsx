import React, { useState } from 'react';
import {
  Search,
  BookOpen,
  CheckSquare,
  Pill,
  HelpCircle,
  Newspaper,
  Microscope,
  ArrowRight,
  Sparkles,
  X,
  SlidersHorizontal,
  Atom,
  FlaskConical,
  ShieldCheck,
  Tag,
} from 'lucide-react';
import {
  NoteItem,
  MCQItem,
  QuestionItem,
  DrugMonograph,
  PharmaNewsItem,
  ResearchItem,
  SubjectId,
  ChemicalCompound,
  MedicineProduct,
} from '../../types';
import { SUBJECT_CATEGORIES } from '../../data/initialData';
import { MedicineStatusBadge } from '../medicines/MedicineStatusBadge';
import { PHARMA_GLOSSARY_DATABASE } from '../../data/pharmaGlossaryData';
import { EXAM_PAPERS_DATABASE } from '../../data/examPrepData';
import { DRUG_STRUCTURE_DATABASE } from '../../data/drugStructureData';
import { PHARMA_COMPANIES_DATABASE } from '../../data/pharmaCompaniesData';
import { PHARMA_EVENTS_DATABASE } from '../../data/pharmaEventsData';
import { CAREER_OPPORTUNITIES_DATABASE } from '../../data/careerCenterData';
import { GoogleSearchGroundingPanel } from './GoogleSearchGroundingPanel';
import { SearchGroundingClient, SearchGroundingResult } from '../../services/searchGroundingClient';
import { Globe } from 'lucide-react';
import { systemControlService } from '../../services/systemControlService';
import { AdSlotRenderer } from '../ads/AdSlotRenderer';

interface GlobalSearchViewProps {
  notes: NoteItem[];
  mcqs: MCQItem[];
  questions: QuestionItem[];
  drugs: DrugMonograph[];
  news: PharmaNewsItem[];
  research: ResearchItem[];
  compounds?: ChemicalCompound[];
  medicines?: MedicineProduct[];
  onOpenNote: (note: NoteItem) => void;
  onOpenDrug: (drug: DrugMonograph) => void;
  onOpenCompound?: (compound: ChemicalCompound) => void;
  onOpenMedicine?: (medicine: MedicineProduct) => void;
  onNavigateTab: (tabId: string) => void;
}

export const GlobalSearchView: React.FC<GlobalSearchViewProps> = ({
  notes = [],
  mcqs = [],
  questions = [],
  drugs = [],
  news = [],
  research = [],
  compounds = [],
  medicines = [],
  onOpenNote,
  onOpenDrug,
  onOpenCompound,
  onOpenMedicine,
  onNavigateTab,
}) => {
  const [query, setQuery] = useState('');
  const [filterType, setFilterType] = useState<string>('all');
  const [filterSubject, setFilterSubject] = useState<string>('all');
  const [groundingResult, setGroundingResult] = useState<SearchGroundingResult | null>(null);
  const [isGrounding, setIsGrounding] = useState(false);
  const [groundingError, setGroundingError] = useState<string | null>(null);
  const [showSearchGrounding, setShowSearchGrounding] = useState<boolean>(
    systemControlService.getSettings().uiControls?.showSearchGrounding ?? true
  );
  const [industrialResults, setIndustrialResults] = useState<
    Array<{ id: string; title: string; subtitle: string; section: string; type: string }>
  >([]);

  React.useEffect(() => {
    return systemControlService.subscribe((s) => {
      setShowSearchGrounding(s.uiControls?.showSearchGrounding ?? true);
    });
  }, []);

  React.useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setIndustrialResults([]);
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/industrial/search?q=${encodeURIComponent(trimmed)}`, {
          signal: controller.signal,
        });
        if (!res.ok) return;
        const data = await res.json();
        if (Array.isArray(data?.results)) {
          setIndustrialResults(data.results.slice(0, 12));
        }
      } catch {
        // ignore abort/network error
      }
    }, 220);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  const handleTriggerGrounding = async () => {
    if (!query.trim()) return;
    setIsGrounding(true);
    setGroundingError(null);
    try {
      const res = await SearchGroundingClient.searchLiveMedicalWeb(query);
      if (res) {
        setGroundingResult(res);
      } else {
        setGroundingError('No live medical search grounding results could be retrieved.');
      }
    } catch (err: any) {
      setGroundingError(err?.message || 'Failed to complete Google search grounding');
    } finally {
      setIsGrounding(false);
    }
  };

  const q = query.toLowerCase().trim();

  // Matched Compounds
  const matchedCompounds = q
    ? compounds.filter((comp) => {
        return (
          comp.preferredName.toLowerCase().includes(q) ||
          comp.iupacName.toLowerCase().includes(q) ||
          (comp.synonyms && comp.synonyms.some((s) => s.toLowerCase().includes(q))) ||
          (comp.casNumber && comp.casNumber.toLowerCase().includes(q)) ||
          (comp.molecularFormula && comp.molecularFormula.toLowerCase().includes(q)) ||
          (comp.smiles && comp.smiles.toLowerCase().includes(q)) ||
          (comp.inchiKey && comp.inchiKey.toLowerCase().includes(q)) ||
          (comp.chemicalClass && comp.chemicalClass.toLowerCase().includes(q)) ||
          (comp.associatedMedicineNames && comp.associatedMedicineNames.some((m) => m.toLowerCase().includes(q)))
        );
      })
    : [];

  // Matched Medicines
  const matchedMedicines = q
    ? medicines.filter((med) => {
        return (
          med.genericName.toLowerCase().includes(q) ||
          (med.brandNames && med.brandNames.some((b) => b.toLowerCase().includes(q))) ||
          (med.activeIngredients && med.activeIngredients.some((a) => a.compoundName.toLowerCase().includes(q))) ||
          (med.drugClass && med.drugClass.toLowerCase().includes(q)) ||
          (med.therapeuticClass && med.therapeuticClass.toLowerCase().includes(q)) ||
          (med.atcCode && med.atcCode.toLowerCase().includes(q)) ||
          (med.approvedIndications && med.approvedIndications.some((ind) => ind.toLowerCase().includes(q)))
        );
      })
    : [];

  const matchedNotes = q
    ? notes.filter((n) => {
        const matchesQuery =
          n.title.toLowerCase().includes(q) ||
          n.summary.toLowerCase().includes(q) ||
          n.content.toLowerCase().includes(q) ||
          n.tags.some((t) => t.toLowerCase().includes(q));
        const matchesSub = filterSubject === 'all' || n.subjectId === filterSubject;
        return matchesQuery && matchesSub;
      })
    : [];

  const matchedDrugs = q
    ? drugs.filter((d) => {
        return (
          d.genericName.toLowerCase().includes(q) ||
          d.brandNames.some((b) => b.toLowerCase().includes(q)) ||
          d.therapeuticClass.toLowerCase().includes(q) ||
          d.mechanismOfAction.toLowerCase().includes(q)
        );
      })
    : [];

  const matchedMCQs = q
    ? mcqs.filter((m) => {
        const matchesQuery =
          m.question.toLowerCase().includes(q) ||
          m.explanation.toLowerCase().includes(q) ||
          m.topic.toLowerCase().includes(q);
        const matchesSub = filterSubject === 'all' || m.subjectId === filterSubject;
        return matchesQuery && matchesSub;
      })
    : [];

  const matchedQuestions = q
    ? questions.filter((ques) => {
        const matchesQuery =
          ques.title.toLowerCase().includes(q) ||
          ques.body.toLowerCase().includes(q) ||
          ques.tags.some((t) => t.toLowerCase().includes(q));
        const matchesSub = filterSubject === 'all' || ques.subjectId === filterSubject;
        return matchesQuery && matchesSub;
      })
    : [];

  const matchedNews = q
    ? news.filter((n) => {
        return (
          n.title.toLowerCase().includes(q) ||
          n.summary.toLowerCase().includes(q) ||
          n.category.toLowerCase().includes(q)
        );
      })
    : [];

  const matchedResearch = q
    ? research.filter((r) => {
        return (
          r.title.toLowerCase().includes(q) ||
          r.abstract.toLowerCase().includes(q) ||
          r.journal.toLowerCase().includes(q) ||
          r.category.toLowerCase().includes(q)
        );
      })
    : [];

  const matchedExams = q
    ? EXAM_PAPERS_DATABASE.filter((p) => {
        return (
          p.title.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          p.subject.toLowerCase().includes(q) ||
          p.tags.some((t) => t.toLowerCase().includes(q))
        );
      })
    : [];

  const matchedGlossary = q
    ? PHARMA_GLOSSARY_DATABASE.filter((g) => {
        return (
          g.term.toLowerCase().includes(q) ||
          g.simpleDefinition.toLowerCase().includes(q) ||
          g.detailedExplanation.toLowerCase().includes(q) ||
          g.subjectCategory.toLowerCase().includes(q)
        );
      })
    : [];

  const matchedStructures = q
    ? DRUG_STRUCTURE_DATABASE.filter((s) => {
        return (
          s.genericName.toLowerCase().includes(q) ||
          s.chemicalClass.toLowerCase().includes(q) ||
          s.therapeuticCategory.toLowerCase().includes(q) ||
          s.primaryTarget.toLowerCase().includes(q) ||
          s.smiles.toLowerCase().includes(q)
        );
      })
    : [];

  const matchedCompanies = q
    ? PHARMA_COMPANIES_DATABASE.filter((c) => {
        return (
          c.name.toLowerCase().includes(q) ||
          c.headquarters.city.toLowerCase().includes(q) ||
          c.headquarters.country.toLowerCase().includes(q) ||
          c.companyType.toLowerCase().includes(q) ||
          c.therapeuticAreas.some((s) => s.toLowerCase().includes(q))
        );
      })
    : [];

  const matchedEvents = q
    ? PHARMA_EVENTS_DATABASE.filter((e) => {
        return (
          e.name.toLowerCase().includes(q) ||
          e.organizer.toLowerCase().includes(q) ||
          e.location.toLowerCase().includes(q) ||
          e.topics.some((t) => t.toLowerCase().includes(q))
        );
      })
    : [];

  const totalResults =
    matchedCompounds.length +
    matchedMedicines.length +
    matchedNotes.length +
    matchedDrugs.length +
    matchedMCQs.length +
    matchedQuestions.length +
    matchedNews.length +
    matchedResearch.length +
    matchedExams.length +
    matchedGlossary.length +
    matchedStructures.length +
    matchedCompanies.length +
    matchedEvents.length +
    industrialResults.length;

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-16 animate-fade-in">
      {/* Search Header Input */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
        <div className="flex items-center gap-2 text-xs font-bold text-emerald-800 dark:text-emerald-400 uppercase tracking-wider">
          <Search className="w-4 h-4 text-emerald-600" />
          <span>Universal Pharmaceutical & Chemical Search</span>
        </div>

        <div className="relative">
          <Search className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            id="global-search-input"
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search compounds (CAS/SMILES/formula), medicines (Lipitor/Augmentin), notes, MCQs, or research..."
            className="w-full pl-11 pr-10 py-3 text-sm bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none text-slate-900 dark:text-slate-100"
          />
          {query && (
            <button
              onClick={() => setQuery('')}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Filters and Controls */}
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3 pt-1 border-t border-slate-100 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="text-slate-500 dark:text-slate-400 font-semibold mr-1 flex items-center gap-1">
              <SlidersHorizontal className="w-3.5 h-3.5" /> Type:
            </span>
            {[
              { id: 'all', label: 'All Results', count: totalResults },
              ...(showSearchGrounding
                ? [{ id: 'grounding', label: 'Google Search Grounding', count: groundingResult?.sources.length || (groundingResult ? 1 : 0), color: 'text-indigo-700 dark:text-indigo-300' }]
                : []),
              { id: 'industrial', label: 'Industrial Hub', count: industrialResults.length, color: 'text-cyan-700 dark:text-cyan-300' },
              { id: 'compounds', label: 'Compounds', count: matchedCompounds.length, color: 'text-emerald-700 dark:text-emerald-300' },
              { id: 'medicines', label: 'Medicines', count: matchedMedicines.length, color: 'text-blue-700 dark:text-blue-300' },
              { id: 'structures', label: 'SAR Structures', count: matchedStructures.length },
              { id: 'glossary', label: 'Glossary', count: matchedGlossary.length },
              { id: 'exams', label: 'Exams', count: matchedExams.length },
              { id: 'companies', label: 'Companies', count: matchedCompanies.length },
              { id: 'events', label: 'Events', count: matchedEvents.length },
              { id: 'drugs', label: 'Monographs', count: matchedDrugs.length },
              { id: 'notes', label: 'Notes', count: matchedNotes.length },
              { id: 'mcqs', label: 'MCQs', count: matchedMCQs.length },
              { id: 'research', label: 'Research', count: matchedResearch.length },
              { id: 'news', label: 'News', count: matchedNews.length },
              { id: 'qa', label: 'Q&A', count: matchedQuestions.length },
            ].map((t) => (
              <button
                key={t.id}
                onClick={() => setFilterType(t.id)}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition flex items-center gap-1.5 ${
                  filterType === t.id
                    ? 'bg-emerald-900 text-white shadow-2xs dark:bg-emerald-600'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
                }`}
              >
                <span>{t.label}</span>
                {query && <span className="text-[10px] opacity-75 font-mono">({t.count})</span>}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <select
              value={filterSubject}
              onChange={(e) => setFilterSubject(e.target.value)}
              className="px-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-emerald-500"
            >
              <option value="all">All Subjects</option>
              {SUBJECT_CATEGORIES.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Cross-Hub Deep Links & Query Suggestions */}
      {!query && (
        <div className="space-y-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 space-y-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              <Sparkles className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>Jump Directly to a Hub</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {[
                { tab: 'industrial-pharmacy', title: 'Industrial Pharmacy Hub', desc: 'Manufacturing, cGMP & calculators' },
                { tab: 'pharmacovigilance', title: 'Pharmacovigilance Center', desc: 'ADR reporting & signal detection' },
                { tab: 'research-lab', title: 'Research & Drug Lab', desc: 'Projects, ELN & formulation' },
                { tab: '3d-equipment-lab', title: '3D Equipment Lab', desc: 'Interactive machinery simulation' },
                { tab: 'drug-interactions', title: 'Drug Interaction Database', desc: 'DDI, food & CYP450 checks' },
                { tab: 'writing-studio', title: 'Writing & PPT Studio', desc: 'Papers, notes & slide decks' },
              ].map((hub) => (
                <button
                  key={hub.tab}
                  onClick={() => onNavigateTab(hub.tab)}
                  className="text-left p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 border border-slate-200 dark:border-slate-700/80 hover:border-emerald-300 dark:hover:border-emerald-700 transition flex items-center justify-between gap-2 group"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">{hub.title}</div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">{hub.desc}</div>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 shrink-0 transition" />
                </button>
              ))}
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 space-y-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              <Search className="w-4 h-4 text-slate-400" />
              <span>Suggested Searches</span>
            </div>

            <div className="flex flex-wrap gap-2 text-xs">
              {[
                { label: 'Granulation (Industrial)', val: 'Granulation' },
                { label: 'Atorvastatin', val: 'Atorvastatin' },
                { label: 'Augmentin', val: 'Augmentin' },
                { label: 'Metformin Hydrochloride', val: 'Metformin' },
                { label: 'Validation (GMP)', val: 'Validation' },
                { label: 'Pharmacokinetics', val: 'Pharmacokinetics' },
                { label: 'HPLC', val: 'HPLC' },
              ].map((s, idx) => (
                <button
                  key={idx}
                  onClick={() => setQuery(s.val)}
                  className="px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 text-slate-700 dark:text-slate-300 hover:text-emerald-700 dark:hover:text-emerald-300 border border-slate-200 dark:border-slate-700 transition flex items-center gap-1.5 text-xs font-medium"
                >
                  <Search className="w-3 h-3 text-slate-400" />
                  <span>{s.label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Search Results Display */}
      {query && (
        <div className="space-y-6">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 px-1">
            <span>
              Found <strong>{totalResults}</strong> result{totalResults !== 1 ? 's' : ''} across all databases for "{query}"
            </span>
          </div>

          <AdSlotRenderer
            placement="search-results"
            currentTab="search"
            onNavigateTab={onNavigateTab}
          />

          {/* Google Search Grounding for Real-Time Medical News & Drug Research */}
          {showSearchGrounding && (filterType === 'all' || filterType === 'grounding') && (
            <GoogleSearchGroundingPanel
              query={query}
              result={groundingResult}
              isLoading={isGrounding}
              error={groundingError}
              onTriggerGrounding={handleTriggerGrounding}
            />
          )}

          {totalResults === 0 && !groundingResult && filterType !== 'grounding' && (
            <div className="bg-white dark:bg-slate-900 rounded-2xl p-12 text-center border border-slate-200 dark:border-slate-800 space-y-3">
              <Search className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto" />
              <h3 className="font-bold text-slate-800 dark:text-slate-200 text-sm">No local database matches found</h3>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                No local catalog items match "{query}". Click "Retrieve Grounded Web Updates" above to search real-time global medical publications and regulatory alerts via Google Search.
              </p>
            </div>
          )}

          {/* 0. MATCHED INDUSTRIAL PHARMACY HUB */}
          {(filterType === 'all' || filterType === 'industrial') && industrialResults.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100 uppercase tracking-wider flex items-center gap-2">
                  <FlaskConical className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
                  Industrial Pharmacy Hub ({industrialResults.length})
                </h3>
                <button
                  onClick={() => onNavigateTab('industrial-pharmacy')}
                  className="text-xs text-cyan-600 dark:text-cyan-400 font-semibold hover:underline flex items-center gap-1"
                >
                  Open Hub <ArrowRight className="w-3 h-3" />
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {industrialResults.map((item) => (
                  <div
                    key={item.id}
                    onClick={() => onNavigateTab('industrial-pharmacy')}
                    className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl hover:border-cyan-500/80 transition cursor-pointer flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <span className="text-[11px] font-medium text-cyan-700 dark:text-cyan-300">{item.type}</span>
                      <h4 className="font-semibold text-sm text-slate-900 dark:text-slate-100 truncate">{item.title}</h4>
                      <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-1 mt-0.5">{item.subtitle}</p>
                    </div>
                    <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 1. MATCHED CHEMICAL COMPOUNDS */}
          {(filterType === 'all' || filterType === 'compounds') && matchedCompounds.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100 uppercase tracking-wider flex items-center gap-2">
                  <Atom className="w-4 h-4 text-emerald-600" />
                  Chemical & Pharmaceutical Compounds ({matchedCompounds.length})
                </h3>
                <button
                  onClick={() => onNavigateTab('compounds')}
                  className="text-xs text-emerald-600 font-semibold hover:underline flex items-center gap-1"
                >
                  Explore Compound Database <ArrowRight className="w-3 h-3" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {matchedCompounds.map((comp) => (
                  <div
                    key={comp.id}
                    onClick={() => onOpenCompound ? onOpenCompound(comp) : onNavigateTab('compounds')}
                    className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl hover:border-emerald-500/80 hover:shadow-xs transition cursor-pointer flex flex-col justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                          {comp.excipientOrApiStatus || 'API'}
                        </span>
                        <span className="text-xs font-mono text-slate-500">{comp.molecularFormula}</span>
                      </div>
                      <h4 className="font-bold text-sm text-slate-900 dark:text-slate-100">{comp.preferredName}</h4>
                      <p className="text-xs text-slate-500 line-clamp-1 mt-0.5">{comp.chemicalClass}</p>
                    </div>

                    <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-400 font-mono">
                      <span>CAS: {comp.casNumber || 'N/A'}</span>
                      <span className="text-emerald-600 dark:text-emerald-400 font-semibold">View Compound →</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 2. MATCHED MEDICINE PRODUCTS */}
          {(filterType === 'all' || filterType === 'medicines') && matchedMedicines.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100 uppercase tracking-wider flex items-center gap-2">
                  <Pill className="w-4 h-4 text-blue-600" />
                  Medicines & Pharmaceutical Products ({matchedMedicines.length})
                </h3>
                <button
                  onClick={() => onNavigateTab('medicines')}
                  className="text-xs text-blue-600 font-semibold hover:underline flex items-center gap-1"
                >
                  Explore Medicine Database <ArrowRight className="w-3 h-3" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {matchedMedicines.map((med) => (
                  <div
                    key={med.id}
                    onClick={() => onOpenMedicine ? onOpenMedicine(med) : onNavigateTab('medicines')}
                    className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl hover:border-blue-500/80 hover:shadow-xs transition cursor-pointer flex flex-col justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <MedicineStatusBadge status={med.prescriptionStatus || 'Rx Only'} size="xs" />
                        <span className="text-xs font-mono text-slate-500">ATC: {med.atcCode || 'N/A'}</span>
                      </div>
                      <h4 className="font-bold text-sm text-slate-900 dark:text-slate-100">{med.genericName}</h4>
                      {med.brandNames && med.brandNames.length > 0 && (
                        <p className="text-xs text-blue-700 dark:text-blue-300 font-medium line-clamp-1 mt-0.5">
                          Brands: {med.brandNames.join(', ')}
                        </p>
                      )}
                      <p className="text-xs text-slate-500 line-clamp-1 mt-0.5">{med.therapeuticClass}</p>
                    </div>

                    <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-400">
                      <span>{med.activeIngredients.map((a) => a.compoundName).join(' + ')}</span>
                      <span className="text-blue-600 dark:text-blue-400 font-semibold">View Monograph →</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 3. MATCHED DRUG MONOGRAPHS (Legacy/Existing) */}
          {(filterType === 'all' || filterType === 'drugs') && matchedDrugs.length > 0 && (
            <div className="space-y-3">
              <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100 uppercase tracking-wider flex items-center gap-2">
                <Pill className="w-4 h-4 text-emerald-600" />
                Drug Monographs ({matchedDrugs.length})
              </h3>
              <div className="space-y-2">
                {matchedDrugs.map((d) => (
                  <div
                    key={d.id}
                    onClick={() => onOpenDrug(d)}
                    className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl hover:border-emerald-500 transition cursor-pointer flex items-center justify-between gap-4"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm text-slate-900 dark:text-slate-100">{d.genericName}</span>
                        <span className="text-xs text-slate-500">({d.brandNames.join(', ')})</span>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 line-clamp-1">
                        {d.therapeuticClass} • {d.mechanismOfAction}
                      </p>
                    </div>
                    <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 4. MATCHED STUDY NOTES */}
          {(filterType === 'all' || filterType === 'notes') && matchedNotes.length > 0 && (
            <div className="space-y-3">
              <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100 uppercase tracking-wider flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-blue-600" />
                Study Notes & Topics ({matchedNotes.length})
              </h3>
              <div className="space-y-2">
                {matchedNotes.map((n) => (
                  <div
                    key={n.id}
                    onClick={() => onOpenNote(n)}
                    className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl hover:border-blue-500 transition cursor-pointer flex items-center justify-between gap-4"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm text-slate-900 dark:text-slate-100">{n.title}</span>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-blue-50 text-blue-700">
                          {n.subjectId}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 line-clamp-1">{n.summary}</p>
                    </div>
                    <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 5. MATCHED MCQS */}
          {(filterType === 'all' || filterType === 'mcqs') && matchedMCQs.length > 0 && (
            <div className="space-y-3">
              <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100 uppercase tracking-wider flex items-center gap-2">
                <CheckSquare className="w-4 h-4 text-amber-600" />
                Practice & Exam Questions ({matchedMCQs.length})
              </h3>
              <div className="space-y-2">
                {matchedMCQs.map((m) => (
                  <div
                    key={m.id}
                    onClick={() => onNavigateTab('mcqs')}
                    className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl hover:border-amber-500 transition cursor-pointer flex items-center justify-between gap-4"
                  >
                    <div>
                      <span className="font-semibold text-xs text-slate-900 dark:text-slate-100 line-clamp-1">
                        {m.question}
                      </span>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Topic: {m.topic} · {m.pyqExamYear || (m.tags?.length ? m.tags.slice(0, 2).join(', ') : m.difficulty)}
                      </p>
                    </div>
                    <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 6. MATCHED RESEARCH */}
          {(filterType === 'all' || filterType === 'research') && matchedResearch.length > 0 && (
            <div className="space-y-3">
              <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100 uppercase tracking-wider flex items-center gap-2">
                <Microscope className="w-4 h-4 text-purple-600" />
                Research Papers & Preprints ({matchedResearch.length})
              </h3>
              <div className="space-y-2">
                {matchedResearch.map((r) => (
                  <div
                    key={r.id}
                    onClick={() => onNavigateTab('research')}
                    className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl hover:border-purple-500 transition cursor-pointer flex items-center justify-between gap-4"
                  >
                    <div>
                      <span className="font-bold text-xs text-slate-900 dark:text-slate-100 block">{r.title}</span>
                      <p className="text-xs text-slate-500 mt-0.5 line-clamp-1">
                        {r.journal} ({r.publicationYear || new Date(r.publicationDate).getFullYear()}) • {r.abstract}
                      </p>
                    </div>
                    <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 7. MATCHED DRUG STRUCTURES & SAR */}
          {(filterType === 'all' || filterType === 'structures') && matchedStructures.length > 0 && (
            <div className="space-y-3">
              <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100 uppercase tracking-wider flex items-center gap-2">
                <Atom className="w-4 h-4 text-teal-600" />
                Drug Structures & SAR Profiles ({matchedStructures.length})
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {matchedStructures.map((st) => (
                  <div
                    key={st.id}
                    onClick={() => onNavigateTab('structures')}
                    className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl hover:border-teal-500 transition cursor-pointer flex items-start justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-xs text-slate-900 dark:text-slate-100">{st.genericName}</span>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-teal-50 text-teal-700 dark:bg-teal-950 dark:text-teal-300">
                          {st.chemicalClass}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-1 line-clamp-1 font-mono">{st.formula} • {st.molecularWeight} g/mol</p>
                      <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 line-clamp-1">Target: {st.primaryTarget}</p>
                    </div>
                    <ArrowRight className="w-4 h-4 text-slate-400 shrink-0 mt-1" />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 8. MATCHED COMPENDIAL GLOSSARY */}
          {(filterType === 'all' || filterType === 'glossary') && matchedGlossary.length > 0 && (
            <div className="space-y-3">
              <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100 uppercase tracking-wider flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-amber-600" />
                Compendial Glossary Lexicon ({matchedGlossary.length})
              </h3>
              <div className="space-y-2">
                {matchedGlossary.map((g) => (
                  <div
                    key={g.id}
                    onClick={() => onNavigateTab('glossary')}
                    className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl hover:border-amber-500 transition cursor-pointer flex items-center justify-between gap-4"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-xs text-slate-900 dark:text-slate-100">{g.term}</span>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-50 text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                          {g.subjectCategory}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 line-clamp-1">{g.simpleDefinition}</p>
                    </div>
                    <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 9. MATCHED EXAM PAPERS */}
          {(filterType === 'all' || filterType === 'exams') && matchedExams.length > 0 && (
            <div className="space-y-3">
              <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100 uppercase tracking-wider flex items-center gap-2">
                <CheckSquare className="w-4 h-4 text-indigo-600" />
                Exam Preparation Question Sets ({matchedExams.length})
              </h3>
              <div className="space-y-2">
                {matchedExams.map((ex) => (
                  <div
                    key={ex.id}
                    onClick={() => onNavigateTab('exam-prep')}
                    className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl hover:border-indigo-500 transition cursor-pointer flex items-center justify-between gap-4"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-xs text-slate-900 dark:text-slate-100">{ex.title}</span>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                          {ex.category}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {ex.subject} • {ex.totalQuestions} Questions • {ex.durationMinutes} Minutes
                      </p>
                    </div>
                    <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 10. MATCHED PHARMA COMPANIES */}
          {(filterType === 'all' || filterType === 'companies') && matchedCompanies.length > 0 && (
            <div className="space-y-3">
              <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100 uppercase tracking-wider flex items-center gap-2">
                <FlaskConical className="w-4 h-4 text-blue-600" />
                Pharma Companies ({matchedCompanies.length})
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {matchedCompanies.map((c) => (
                  <div
                    key={c.id}
                    onClick={() => onNavigateTab('companies')}
                    className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl hover:border-blue-500 transition cursor-pointer flex items-start justify-between gap-3"
                  >
                    <div>
                      <span className="font-bold text-xs text-slate-900 dark:text-slate-100 block">{c.name}</span>
                      <p className="text-[11px] text-slate-500 mt-0.5">{c.headquarters.city}, {c.headquarters.country} • {c.companyType}</p>
                      <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 line-clamp-1">{c.therapeuticAreas.join(', ')}</p>
                    </div>
                    <ArrowRight className="w-4 h-4 text-slate-400 shrink-0 mt-1" />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 11. MATCHED EVENTS */}
          {(filterType === 'all' || filterType === 'events') && matchedEvents.length > 0 && (
            <div className="space-y-3">
              <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100 uppercase tracking-wider flex items-center gap-2">
                <Tag className="w-4 h-4 text-purple-600" />
                Conferences & Events ({matchedEvents.length})
              </h3>
              <div className="space-y-2">
                {matchedEvents.map((ev) => (
                  <div
                    key={ev.id}
                    onClick={() => onNavigateTab('events')}
                    className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl hover:border-purple-500 transition cursor-pointer flex items-center justify-between gap-4"
                  >
                    <div>
                      <span className="font-bold text-xs text-slate-900 dark:text-slate-100 block">{ev.name}</span>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {ev.date} • {ev.location} • {ev.organizer}
                      </p>
                    </div>
                    <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
