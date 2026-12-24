import React, { useState, useMemo } from 'react';
import {
  DrugInteractionEntry,
  InteractionTargetType,
  DrugInteractionCategory,
} from '../../types';
import { DRUG_INTERACTION_DATABASE } from '../../data/drugInteractionsData';
import {
  Search,
  Filter,
  ShieldAlert,
  AlertTriangle,
  Info,
  CheckCircle2,
  ExternalLink,
  BookOpen,
  Sparkles,
  Zap,
  Tag,
  FlaskConical,
  Heart,
  Activity,
  Layers,
  ChevronRight,
  ChevronDown,
  X,
  Share2,
  FileText,
} from 'lucide-react';

interface DrugInteractionDatabaseViewProps {
  onNavigateToMedicine?: (medicineId: string) => void;
}

export const DrugInteractionDatabaseView: React.FC<DrugInteractionDatabaseViewProps> = ({
  onNavigateToMedicine,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [targetTypeFilter, setTargetTypeFilter] = useState<'all' | InteractionTargetType>('all');
  const [severityFilter, setSeverityFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [selectedEntry, setSelectedEntry] = useState<DrugInteractionEntry | null>(
    DRUG_INTERACTION_DATABASE[0] || null
  );

  // Quick multi-query custom checker
  const [entityA, setEntityA] = useState('');
  const [entityB, setEntityB] = useState('');
  const [isCheckerOpen, setIsCheckerOpen] = useState(false);

  // Filtered entries
  const filteredEntries = useMemo(() => {
    return DRUG_INTERACTION_DATABASE.filter((entry) => {
      // Target Type
      if (targetTypeFilter !== 'all' && entry.targetType !== targetTypeFilter) {
        return false;
      }
      // Severity
      if (severityFilter !== 'all' && entry.severity !== severityFilter) {
        return false;
      }
      // Category
      if (categoryFilter !== 'all' && entry.category !== categoryFilter) {
        return false;
      }
      // Search
      if (searchQuery.trim() !== '') {
        const q = searchQuery.toLowerCase();
        const matchesPrimary = entry.primaryDrug.toLowerCase().includes(q);
        const matchesTarget = entry.interactingEntity.toLowerCase().includes(q);
        const matchesMechanism = entry.mechanism.toLowerCase().includes(q);
        const matchesTags = entry.tags.some((t) => t.toLowerCase().includes(q));
        const matchesCyp = entry.cypEnzymes?.some((c) => c.toLowerCase().includes(q));
        const matchesTransporter = entry.transporters?.some((tr) => tr.toLowerCase().includes(q));
        if (
          !matchesPrimary &&
          !matchesTarget &&
          !matchesMechanism &&
          !matchesTags &&
          !matchesCyp &&
          !matchesTransporter
        ) {
          return false;
        }
      }
      return true;
    });
  }, [searchQuery, targetTypeFilter, severityFilter, categoryFilter]);

  // Direct Pair Checker Match
  const directMatch = useMemo(() => {
    if (!entityA.trim() || !entityB.trim()) return null;
    const a = entityA.toLowerCase().trim();
    const b = entityB.toLowerCase().trim();
    return (
      DRUG_INTERACTION_DATABASE.find(
        (entry) =>
          (entry.primaryDrug.toLowerCase().includes(a) &&
            entry.interactingEntity.toLowerCase().includes(b)) ||
          (entry.primaryDrug.toLowerCase().includes(b) &&
            entry.interactingEntity.toLowerCase().includes(a))
      ) || null
    );
  }, [entityA, entityB]);

  const getSeverityBadge = (severity: DrugInteractionEntry['severity']) => {
    switch (severity) {
      case 'Contraindicated':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-950/80 text-rose-300 border border-rose-800/80">
            <ShieldAlert className="w-3.5 h-3.5" />
            Contraindicated
          </span>
        );
      case 'Major':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-950/80 text-amber-300 border border-amber-800/80">
            <AlertTriangle className="w-3.5 h-3.5" />
            Major Severity
          </span>
        );
      case 'Moderate':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-yellow-950/70 text-yellow-300 border border-yellow-800/60">
            <Info className="w-3.5 h-3.5" />
            Moderate
          </span>
        );
      case 'Minor':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-950/70 text-blue-300 border border-blue-800/60">
            <Info className="w-3.5 h-3.5" />
            Minor
          </span>
        );
      case 'Beneficial / Synergistic':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-950/80 text-emerald-300 border border-emerald-800/80">
            <CheckCircle2 className="w-3.5 h-3.5" />
            Beneficial Synergy
          </span>
        );
      default:
        return null;
    }
  };

  const getTargetTypeBadge = (targetType: InteractionTargetType) => {
    switch (targetType) {
      case 'drug':
        return (
          <span className="px-2 py-0.5 text-[11px] font-medium rounded bg-blue-900/50 text-blue-300 border border-blue-700/50">
            💊 Drug + Drug
          </span>
        );
      case 'food':
        return (
          <span className="px-2 py-0.5 text-[11px] font-medium rounded bg-orange-900/50 text-orange-300 border border-orange-700/50">
            🥗 Drug + Food
          </span>
        );
      case 'disease':
        return (
          <span className="px-2 py-0.5 text-[11px] font-medium rounded bg-purple-900/50 text-purple-300 border border-purple-700/50">
            🩺 Drug + Disease
          </span>
        );
      case 'supplement':
        return (
          <span className="px-2 py-0.5 text-[11px] font-medium rounded bg-emerald-900/50 text-emerald-300 border border-emerald-700/50">
            🌿 Drug + Supplement
          </span>
        );
    }
  };

  return (
    <div className="space-y-6">
      {/* Educational & Clinical Disclaimer Banner */}
      <div className="bg-amber-950/40 border border-amber-800/60 rounded-xl p-4 flex items-start gap-3.5 text-amber-200/90 text-xs sm:text-sm">
        <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
        <div>
          <span className="font-bold text-amber-300">Educational & Reference Database Only: </span>
          The Drug Interaction Database synthesizes peer-reviewed biomedical evidence, FDA prescribing information, and compendial pharmacology (Stockley's, Lexicomp, PubMed). This tool is designed for academic study, research, and educational analysis. Professional clinical judgment and patient-specific verification are always required for clinical dispensing and prescribing decisions.
        </div>
      </div>

      {/* Header & Quick Action Row */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-2 rounded-lg bg-blue-600/20 border border-blue-500/30 text-blue-400">
              <Zap className="w-5 h-5" />
            </span>
            <h1 className="text-2xl font-bold text-white tracking-tight">
              Drug Interaction Database
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            Search multi-type interaction profiles: Drug + Drug, Drug + Food, Drug + Disease, and Drug + Supplement with validated pharmacokinetic/pharmacodynamic mechanisms.
          </p>
        </div>

        {/* Quick Pair Check Button */}
        <button
          onClick={() => setIsCheckerOpen(!isCheckerOpen)}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-semibold transition shadow-xs"
        >
          <Sparkles className="w-4 h-4 text-blue-400" />
          {isCheckerOpen ? 'Hide Quick Pair Checker' : 'Quick Pair Checker'}
        </button>
      </div>

      {/* Collapsible Quick Pair Checker */}
      {isCheckerOpen && (
        <div className="bg-slate-900/90 border border-blue-900/50 rounded-xl p-5 space-y-4 shadow-lg">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-bold text-blue-300">
              <Sparkles className="w-4 h-4" />
              Instant 2-Entity Interaction Lookup
            </div>
            <button
              onClick={() => setIsCheckerOpen(false)}
              className="text-slate-400 hover:text-white text-xs"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">
                Primary Drug / Substance A
              </label>
              <input
                type="text"
                value={entityA}
                onChange={(e) => setEntityA(e.target.value)}
                placeholder="e.g. Warfarin, Simvastatin, Clopidogrel..."
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-white focus:outline-hidden focus:border-blue-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">
                Substance B / Food / Disease / Supplement
              </label>
              <input
                type="text"
                value={entityB}
                onChange={(e) => setEntityB(e.target.value)}
                placeholder="e.g. Grapefruit, St. John's Wort, Omeprazole, Asthma..."
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-white focus:outline-hidden focus:border-blue-500"
              />
            </div>
          </div>

          {/* Checker Result Preview */}
          {entityA.trim() && entityB.trim() && (
            <div className="mt-3 p-4 rounded-lg bg-slate-950 border border-slate-800">
              {directMatch ? (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-white">
                        {directMatch.primaryDrug} + {directMatch.interactingEntity}
                      </span>
                      {getSeverityBadge(directMatch.severity)}
                    </div>
                    <button
                      onClick={() => setSelectedEntry(directMatch)}
                      className="text-xs text-blue-400 hover:underline flex items-center gap-1 font-semibold"
                    >
                      View Full Dossier <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <p className="text-xs text-slate-300 line-clamp-2">{directMatch.mechanism}</p>
                  <div className="text-[11px] text-amber-300 font-medium">
                    ⚡ {directMatch.expectedEffect}
                  </div>
                </div>
              ) : (
                <div className="text-xs text-slate-400 py-1 flex items-center gap-2">
                  <Info className="w-4 h-4 text-slate-500" />
                  No direct high-severity documented match between "{entityA}" and "{entityB}" in the curated core index. Try searching general classes or verify in primary literature.
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Search & Filters Toolbar */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-4 space-y-4">
        {/* Search Input */}
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by drug name, food, disease, enzyme (CYP3A4, CYP2C19), transporter (P-gp, OATP1B1), or mechanism..."
            className="w-full bg-slate-950 border border-slate-800 rounded-lg pl-10 pr-10 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-hidden focus:border-blue-500 transition"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white text-xs"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Filter Pills */}
        <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-800/80">
          {/* Target Type Filter */}
          <div className="flex items-center gap-1 text-xs text-slate-400 mr-2">
            <Filter className="w-3.5 h-3.5" />
            <span>Type:</span>
          </div>
          <button
            onClick={() => setTargetTypeFilter('all')}
            className={`px-3 py-1 rounded-md text-xs font-semibold transition ${
              targetTypeFilter === 'all'
                ? 'bg-blue-600 text-white'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            All Types ({DRUG_INTERACTION_DATABASE.length})
          </button>
          <button
            onClick={() => setTargetTypeFilter('drug')}
            className={`px-3 py-1 rounded-md text-xs font-semibold transition ${
              targetTypeFilter === 'drug'
                ? 'bg-blue-600 text-white'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            💊 Drug + Drug
          </button>
          <button
            onClick={() => setTargetTypeFilter('food')}
            className={`px-3 py-1 rounded-md text-xs font-semibold transition ${
              targetTypeFilter === 'food'
                ? 'bg-blue-600 text-white'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            🥗 Drug + Food
          </button>
          <button
            onClick={() => setTargetTypeFilter('disease')}
            className={`px-3 py-1 rounded-md text-xs font-semibold transition ${
              targetTypeFilter === 'disease'
                ? 'bg-blue-600 text-white'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            🩺 Drug + Disease
          </button>
          <button
            onClick={() => setTargetTypeFilter('supplement')}
            className={`px-3 py-1 rounded-md text-xs font-semibold transition ${
              targetTypeFilter === 'supplement'
                ? 'bg-blue-600 text-white'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            🌿 Drug + Supplement
          </button>

          {/* Severity Filter Dropdown */}
          <div className="ml-auto flex items-center gap-2">
            <select
              value={severityFilter}
              onChange={(e) => setSeverityFilter(e.target.value)}
              className="bg-slate-950 border border-slate-800 text-slate-300 text-xs rounded-md px-2.5 py-1 focus:outline-hidden focus:border-blue-500"
            >
              <option value="all">All Severities</option>
              <option value="Contraindicated">Contraindicated</option>
              <option value="Major">Major</option>
              <option value="Moderate">Moderate</option>
              <option value="Minor">Minor</option>
              <option value="Beneficial / Synergistic">Beneficial / Synergistic</option>
            </select>
          </div>
        </div>
      </div>

      {/* Main Content Layout: Master-Detail Explorer */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left List Pane (5 cols) */}
        <div className="lg:col-span-5 space-y-3 max-h-[750px] overflow-y-auto pr-1 custom-scrollbar">
          <div className="text-xs font-bold uppercase text-slate-400 tracking-wider flex items-center justify-between px-1">
            <span>Interactions List ({filteredEntries.length})</span>
            {searchQuery && (
              <span className="text-[11px] text-blue-400 font-normal">Filtered by query</span>
            )}
          </div>

          {filteredEntries.length === 0 ? (
            <div className="p-8 text-center bg-slate-900/50 border border-slate-800 rounded-xl space-y-2">
              <Search className="w-8 h-8 text-slate-600 mx-auto" />
              <div className="text-sm font-semibold text-slate-300">No Interactions Found</div>
              <p className="text-xs text-slate-500">
                Try clearing your search query or switching filters.
              </p>
            </div>
          ) : (
            filteredEntries.map((entry) => {
              const isSelected = selectedEntry?.id === entry.id;
              return (
                <div
                  key={entry.id}
                  onClick={() => setSelectedEntry(entry)}
                  className={`p-3.5 rounded-xl border transition cursor-pointer text-left ${
                    isSelected
                      ? 'bg-blue-950/40 border-blue-500 shadow-md shadow-blue-950/50'
                      : 'bg-slate-900/70 border-slate-800/80 hover:bg-slate-800/60 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className="font-bold text-sm text-white tracking-tight">
                      {entry.primaryDrug}{' '}
                      <span className="text-slate-400 font-normal">↔</span>{' '}
                      {entry.interactingEntity}
                    </span>
                    {getSeverityBadge(entry.severity)}
                  </div>

                  <div className="flex items-center gap-2 mb-2 flex-wrap">
                    {getTargetTypeBadge(entry.targetType)}
                    <span className="text-[11px] text-slate-400 bg-slate-950/60 px-2 py-0.5 rounded border border-slate-800/80">
                      {entry.category}
                    </span>
                  </div>

                  <p className="text-xs text-slate-300 line-clamp-2 leading-relaxed">
                    {entry.expectedEffect}
                  </p>

                  <div className="mt-2.5 pt-2 border-t border-slate-800/60 flex items-center justify-between text-[11px] text-slate-400">
                    <span className="font-medium text-slate-400">
                      Significance: <strong className="text-slate-200">{entry.clinicalSignificance}</strong>
                    </span>
                    <span className="text-blue-400 font-semibold flex items-center gap-0.5">
                      Explore Dossier <ChevronRight className="w-3 h-3" />
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Right Detail Pane (7 cols) */}
        <div className="lg:col-span-7">
          {selectedEntry ? (
            <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-5 sm:p-6 space-y-6 shadow-xl sticky top-4">
              {/* Header */}
              <div className="border-b border-slate-800 pb-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {getTargetTypeBadge(selectedEntry.targetType)}
                    <span className="text-xs text-slate-400 bg-slate-800 px-2.5 py-0.5 rounded-full font-medium">
                      {selectedEntry.category}
                    </span>
                  </div>
                  {getSeverityBadge(selectedEntry.severity)}
                </div>

                <div>
                  <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
                    {selectedEntry.primaryDrug}{' '}
                    <span className="text-blue-400 font-normal">+</span>{' '}
                    {selectedEntry.interactingEntity}
                  </h2>
                  <div className="flex flex-wrap gap-2 text-xs text-slate-400 mt-1">
                    {selectedEntry.primaryDrugClass && (
                      <span>Primary: <strong>{selectedEntry.primaryDrugClass}</strong></span>
                    )}
                    {selectedEntry.interactingEntityClass && (
                      <span>• Interacting: <strong>{selectedEntry.interactingEntityClass}</strong></span>
                    )}
                  </div>
                </div>
              </div>

              {/* Mechanism & Pathophysiology */}
              <div className="space-y-2">
                <div className="text-xs font-bold uppercase tracking-wider text-blue-400 flex items-center gap-1.5">
                  <FlaskConical className="w-4 h-4" />
                  Pharmacological & Biochemical Mechanism
                </div>
                <div className="bg-slate-950/80 border border-slate-800/80 rounded-lg p-3.5 text-xs sm:text-sm text-slate-200 leading-relaxed">
                  {selectedEntry.mechanism}
                </div>
              </div>

              {/* Expected Clinical Effect & Toxicity */}
              <div className="space-y-2">
                <div className="text-xs font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4" />
                  Expected Clinical Effect & Adverse Outcome
                </div>
                <div className="bg-amber-950/20 border border-amber-800/40 rounded-lg p-3.5 text-xs sm:text-sm text-amber-200 leading-relaxed font-medium">
                  {selectedEntry.expectedEffect}
                </div>
              </div>

              {/* Management, Monitoring & Alternative Agents */}
              <div className="space-y-2">
                <div className="text-xs font-bold uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" />
                  Clinical Management & Monitoring Protocol
                </div>
                <div className="bg-emerald-950/20 border border-emerald-800/40 rounded-lg p-3.5 text-xs sm:text-sm text-emerald-200 leading-relaxed">
                  {selectedEntry.managementRecommendation}
                </div>
              </div>

              {/* Enzymes, Transporters & Kinetics Attributes */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-2">
                <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-800">
                  <div className="text-[10px] text-slate-400 font-bold uppercase">Evidence Rating</div>
                  <div className="text-xs font-semibold text-white mt-0.5">
                    {selectedEntry.evidenceLevel.split(':')[0]}
                  </div>
                </div>
                <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-800">
                  <div className="text-[10px] text-slate-400 font-bold uppercase">Onset Velocity</div>
                  <div className="text-xs font-semibold text-white mt-0.5">
                    {selectedEntry.onset || 'Variable / Cumulative'}
                  </div>
                </div>
                <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-800 col-span-2 sm:col-span-1">
                  <div className="text-[10px] text-slate-400 font-bold uppercase">Enzyme / Transporter</div>
                  <div className="text-xs font-semibold text-blue-300 mt-0.5">
                    {selectedEntry.cypEnzymes?.join(', ') ||
                      selectedEntry.transporters?.join(', ') ||
                      'Receptor Mediate'}
                  </div>
                </div>
              </div>

              {/* Authoritative References & Citations */}
              <div className="border-t border-slate-800 pt-4 space-y-2">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                  <BookOpen className="w-3.5 h-3.5" />
                  Authoritative References & Scientific Citations
                </div>
                <div className="space-y-1.5">
                  {selectedEntry.references.map((ref, idx) => (
                    <div
                      key={idx}
                      className="p-2.5 rounded-lg bg-slate-950/60 border border-slate-800/60 flex items-center justify-between text-xs"
                    >
                      <div>
                        <div className="font-semibold text-slate-200">{ref.title}</div>
                        <div className="text-[11px] text-slate-400">{ref.source}</div>
                      </div>
                      {ref.pmidOrDoi && (
                        <span className="text-[10px] font-mono text-blue-400 bg-blue-950/50 px-2 py-0.5 rounded border border-blue-800/60">
                          {ref.pmidOrDoi}
                        </span>
                      )}
                      {ref.citationUrl && (
                        <a
                          href={ref.citationUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-slate-400 hover:text-white p-1"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="p-12 text-center bg-slate-900/50 border border-slate-800 rounded-xl">
              <Zap className="w-10 h-10 text-slate-600 mx-auto mb-2" />
              <div className="text-base font-bold text-slate-300">Select an Interaction</div>
              <p className="text-xs text-slate-500">
                Choose an interaction from the list on the left to review its complete mechanism, clinical consequences, and references.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
