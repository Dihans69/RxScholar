import React, { useState, useEffect, useMemo } from 'react';
import {
  MedicineProduct,
  DDIAnalysisResult,
  DDIInteractionPair,
  DDIPresetScenario,
  DDIInteractionSeverity,
} from '../../types';
import { DdiService } from '../../services/ddiService';
import { DDIPolypharmacyRiskMeter } from './DDIPolypharmacyRiskMeter';
import { DDIInteractionNetwork } from './DDIInteractionNetwork';
import { DDIInteractionMatrix } from './DDIInteractionMatrix';
import { DDISystemImpactView } from './DDISystemImpactView';
import { DDICypCompetitionMatrix } from './DDICypCompetitionMatrix';
import { DDIInteractionDetailCard } from './DDIInteractionDetailCard';
import { DDIPresetsModal } from './DDIPresetsModal';
import { DDIReportModal } from './DDIReportModal';
import {
  Zap,
  Search,
  Plus,
  X,
  Sparkles,
  RefreshCw,
  FileText,
  Layers,
  Grid,
  Heart,
  FlaskConical,
  Filter,
  ShieldAlert,
  AlertTriangle,
  Activity,
  CheckCircle2,
  Trash2,
  Share2,
  ChevronDown,
  Info,
} from 'lucide-react';

import { DDID3CircularGraph } from './DDID3CircularGraph';

interface DDIAnalysisViewProps {
  medicinesCatalog: MedicineProduct[];
  initialSelectedMedicineId?: string;
  onNavigateToMedicine?: (medicineId: string) => void;
}

export const DDIAnalysisView: React.FC<DDIAnalysisViewProps> = ({
  medicinesCatalog,
  initialSelectedMedicineId,
  onNavigateToMedicine,
}) => {
  // Selected Medicines
  const [selectedMedicineIds, setSelectedMedicineIds] = useState<string[]>(() => {
    if (initialSelectedMedicineId) {
      // Default to initial medicine + a classic interacting drug (e.g. Omeprazole / Warfarin / Clarithromycin)
      return [initialSelectedMedicineId, 'med-omeprazole-prilosec', 'med-warfarin-coumadin'];
    }
    return [
      'med-atorvastatin-lipitor',
      'med-clopidogrel-plavix',
      'med-omeprazole-prilosec',
      'med-warfarin-coumadin',
    ];
  });

  // Active View Tab
  const [activeTab, setActiveTab] = useState<'cards' | 'd3-circular' | 'matrix' | 'network' | 'systems' | 'cyp'>(
    'd3-circular'
  );

  // Severity Filter for Cards view
  const [severityFilter, setSeverityFilter] = useState<'All' | DDIInteractionSeverity>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchDropdownOpen, setIsSearchDropdownOpen] = useState(false);

  // Analysis State
  const [analysis, setAnalysis] = useState<DDIAnalysisResult | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [cacheStats, setCacheStats] = useState<{
    totalRequests: number;
    cacheHits: number;
    cacheMisses: number;
    hitRatio: string;
    activeEntriesCount: number;
  } | null>(null);

  // Modals
  const [isPresetsModalOpen, setIsPresetsModalOpen] = useState(false);
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);
  const [inspectedPair, setInspectedPair] = useState<DDIInteractionPair | null>(null);

  // Run Server Analysis on Selected Medicines Change
  useEffect(() => {
    let isMounted = true;
    async function runAnalysis() {
      if (selectedMedicineIds.length === 0) {
        setAnalysis(null);
        return;
      }

      setIsLoading(true);
      try {
        const res = await DdiService.analyzeMedicines(selectedMedicineIds, medicinesCatalog);
        if (isMounted) {
          setAnalysis(res);
        }
      } catch (err) {
        console.error('DDI Analysis error:', err);
      } finally {
        if (isMounted) setIsLoading(false);
      }
    }

    runAnalysis();

    // Fetch Cache Stats
    DdiService.getServerCacheStats().then((stats) => {
      if (isMounted && stats) setCacheStats(stats);
    });

    return () => {
      isMounted = false;
    };
  }, [selectedMedicineIds, medicinesCatalog]);

  // Filtered Medicines for Quick Search Dropdown
  const searchResults = useMemo(() => {
    if (!searchQuery.trim()) return [];
    const query = searchQuery.toLowerCase().trim();
    return medicinesCatalog
      .filter((med) => {
        const inGeneric = med.genericName.toLowerCase().includes(query);
        const inBrand = med.brandNames.some((b) => b.toLowerCase().includes(query));
        const inClass = med.drugClass.toLowerCase().includes(query);
        return inGeneric || inBrand || inClass;
      })
      .slice(0, 8);
  }, [searchQuery, medicinesCatalog]);

  const handleAddMedicine = (medId: string) => {
    if (!selectedMedicineIds.includes(medId)) {
      setSelectedMedicineIds([...selectedMedicineIds, medId]);
    }
    setSearchQuery('');
    setIsSearchDropdownOpen(false);
  };

  const handleRemoveMedicine = (medId: string) => {
    setSelectedMedicineIds(selectedMedicineIds.filter((id) => id !== medId));
  };

  const handleClearAll = () => {
    setSelectedMedicineIds([]);
  };

  const handleLoadPreset = (preset: DDIPresetScenario) => {
    setSelectedMedicineIds(preset.medicineIds);
  };

  // Filtered Interaction Cards
  const filteredInteractions = useMemo(() => {
    if (!analysis) return [];
    let list = analysis.interactions;
    if (severityFilter !== 'All') {
      list = list.filter((pair) => pair.severity === severityFilter);
    }
    return list;
  }, [analysis, severityFilter]);

  return (
    <div id="ddi-analysis-module" className="max-w-6xl mx-auto space-y-6 pb-20 animate-fade-in">
      {/* Top Banner Header */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 md:p-8 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-extrabold bg-emerald-600 text-white shadow-xs">
                <Zap className="w-3.5 h-3.5" />
                DDI ANALYSIS MODULE
              </span>
              <span className="text-xs font-semibold px-2.5 py-1 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                Server-Cached Queries
              </span>
            </div>
            <h1 className="text-2xl md:text-3xl font-extrabold text-slate-900 dark:text-slate-50 tracking-tight">
              Clinical Drug-Drug Interaction Analyzer
            </h1>
            <p className="text-xs md:text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-2xl leading-relaxed">
              Cross-examine multi-agent pharmacotherapy regimens for pharmacokinetic CYP inhibition/induction, QT prolongation risks, additive bleeding, and organ clearance burdens.
            </p>
          </div>

          {/* Action Bar Buttons */}
          <div className="flex items-center gap-2 flex-wrap">
            <button
              id="btn-open-presets"
              onClick={() => setIsPresetsModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100 transition shadow-2xs"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Load Case Presets</span>
            </button>

            {analysis && (
              <button
                id="btn-open-report"
                onClick={() => setIsReportModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white transition shadow-xs"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Consultation Report</span>
              </button>
            )}
          </div>
        </div>

        {/* Medication Selector & Search Tray */}
        <div className="mt-6 pt-6 border-t border-slate-100 dark:border-slate-800 space-y-4">
          <div className="flex flex-col sm:flex-row gap-3">
            {/* Search Dropdown Input */}
            <div className="relative flex-1">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="input-ddi-search-drug"
                  type="text"
                  placeholder="Search & add medicine (e.g. Atorvastatin, Omeprazole, Warfarin, Ciprofloxacin)..."
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setIsSearchDropdownOpen(true);
                  }}
                  onFocus={() => setIsSearchDropdownOpen(true)}
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-medium text-slate-900 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-900 focus:border-emerald-500 transition outline-hidden"
                />
              </div>

              {/* Dropdown Results */}
              {isSearchDropdownOpen && searchResults.length > 0 && (
                <div className="absolute top-full left-0 right-0 mt-1.5 z-30 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 shadow-xl overflow-hidden divide-y divide-slate-100 dark:divide-slate-800 max-h-64 overflow-y-auto">
                  {searchResults.map((med) => {
                    const isAlreadySelected = selectedMedicineIds.includes(med.id);
                    return (
                      <div
                        key={med.id}
                        onClick={() => !isAlreadySelected && handleAddMedicine(med.id)}
                        className={`p-3 flex items-center justify-between gap-3 text-xs cursor-pointer transition ${
                          isAlreadySelected
                            ? 'bg-slate-50 dark:bg-slate-800 opacity-60 cursor-not-allowed'
                            : 'hover:bg-emerald-50/60 dark:hover:bg-slate-800/80'
                        }`}
                      >
                        <div>
                          <span className="font-bold text-slate-900 dark:text-slate-100 block">
                            {med.genericName}
                          </span>
                          <span className="text-[11px] text-slate-500 dark:text-slate-400">
                            {med.brandNames.slice(0, 3).join(', ')} • {med.drugClass}
                          </span>
                        </div>

                        <span
                          className={`text-[11px] font-bold px-2 py-0.5 rounded ${
                            isAlreadySelected
                              ? 'text-slate-400 bg-slate-200 dark:bg-slate-700'
                              : 'text-emerald-700 bg-emerald-100 dark:bg-emerald-950 dark:text-emerald-300'
                          }`}
                        >
                          {isAlreadySelected ? 'Added' : '+ Add Drug'}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Clear Button */}
            {selectedMedicineIds.length > 0 && (
              <button
                onClick={handleClearAll}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 border border-rose-200 dark:border-rose-900 transition shrink-0"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear Regimen</span>
              </button>
            )}
          </div>

          {/* Active Drugs Selected Tray */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider mr-1">
              Active Regimen ({selectedMedicineIds.length}):
            </span>

            {selectedMedicineIds.map((id) => {
              const med = medicinesCatalog.find((m) => m.id === id);
              const name = med ? med.genericName : id;

              return (
                <span
                  key={id}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 shadow-2xs animate-in zoom-in-95"
                >
                  <span className="w-2 h-2 rounded-full bg-emerald-500" />
                  <span>{name}</span>
                  <button
                    onClick={() => handleRemoveMedicine(id)}
                    className="p-0.5 rounded-md hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition"
                    title="Remove from analysis"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              );
            })}

            {selectedMedicineIds.length === 0 && (
              <span className="text-xs text-slate-400 italic">
                No medications selected. Search above or load a case preset.
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Main Analysis Section */}
      {selectedMedicineIds.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-12 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 flex items-center justify-center mx-auto">
            <Zap className="w-6 h-6" />
          </div>
          <h3 className="text-base font-bold text-slate-800 dark:text-slate-200">
            No Medicines in Active Regimen
          </h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Select 2 or more pharmaceutical products from the search bar above or click "Load Case Presets" to run instant multi-agent interaction evaluations.
          </p>
          <button
            onClick={() => setIsPresetsModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 text-white hover:bg-emerald-700 shadow-xs"
          >
            <Sparkles className="w-4 h-4" />
            Explore Case Scenarios
          </button>
        </div>
      ) : analysis ? (
        <div className="space-y-6">
          {/* Composite Risk Score Meter */}
          <DDIPolypharmacyRiskMeter analysis={analysis} />

          {/* Analysis View Navigation Tabs */}
          <div className="flex border-b border-slate-200 dark:border-slate-800 overflow-x-auto gap-1 bg-white dark:bg-slate-900 p-1.5 rounded-xl">
            {[
              { id: 'd3-circular', label: 'D3 Circular Dependency Graph', icon: Zap },
              { id: 'matrix', label: 'D3 Pairwise Heatmap Matrix', icon: Grid },
              {
                id: 'cards',
                label: `Interaction Monographs (${analysis.totalInteractions})`,
                icon: FileText,
              },
              { id: 'network', label: 'Network Graph View', icon: Sparkles },
              {
                id: 'systems',
                label: `Organ System Impacts (${analysis.systemImpacts.length})`,
                icon: Heart,
              },
              {
                id: 'cyp',
                label: `CYP Metabolic Conflicts (${analysis.cypMatrix.length})`,
                icon: FlaskConical,
              },
            ].map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id as any)}
                  className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-bold transition whitespace-nowrap ${
                    isActive
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* TAB 1: INTERACTION MONOGRAPHS */}
          {activeTab === 'cards' && (
            <div className="space-y-4">
              {/* Severity Filter Pills Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-slate-900 p-3 rounded-xl border border-slate-200 dark:border-slate-800">
                <div className="flex items-center gap-1.5 flex-wrap text-xs">
                  <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mr-1">
                    Filter:
                  </span>
                  {(['All', 'Contraindicated', 'Major', 'Moderate', 'Minor'] as const).map((sev) => {
                    const count =
                      sev === 'All'
                        ? analysis.totalInteractions
                        : sev === 'Contraindicated'
                        ? analysis.contraindicatedCount
                        : sev === 'Major'
                        ? analysis.majorCount
                        : sev === 'Moderate'
                        ? analysis.moderateCount
                        : analysis.minorCount;

                    return (
                      <button
                        key={sev}
                        onClick={() => setSeverityFilter(sev)}
                        className={`px-3 py-1 rounded-lg font-bold transition ${
                          severityFilter === sev
                            ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 shadow-2xs'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                        }`}
                      >
                        {sev} <span className="opacity-70 font-mono">({count})</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Interaction List */}
              {filteredInteractions.length === 0 ? (
                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-10 text-center space-y-2">
                  <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto" />
                  <h4 className="text-sm font-bold text-slate-800 dark:text-slate-200">
                    No Interactions Matched Filter
                  </h4>
                  <p className="text-xs text-slate-500">
                    No pairwise drug interactions identified under the "{severityFilter}" criteria.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredInteractions.map((pair, idx) => (
                    <DDIInteractionDetailCard
                      key={pair.id || idx}
                      interaction={pair}
                      defaultExpanded={idx === 0 || pair.severity === 'Contraindicated'}
                    />
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB: D3 CIRCULAR DEPENDENCY GRAPH */}
          {activeTab === 'd3-circular' && (
            <DDID3CircularGraph
              analysis={analysis}
              onSelectPair={(pair) => {
                setInspectedPair(pair);
              }}
              onSelectMedicine={(id) => {
                if (onNavigateToMedicine) onNavigateToMedicine(id);
              }}
            />
          )}

          {/* TAB: NETWORK GRAPH VIEW */}
          {activeTab === 'network' && (
            <DDIInteractionNetwork
              analysis={analysis}
              onSelectPair={(pair) => {
                setInspectedPair(pair);
              }}
            />
          )}

          {/* TAB 3: MATRIX GRID */}
          {activeTab === 'matrix' && (
            <DDIInteractionMatrix
              analysis={analysis}
              onSelectPair={(pair) => {
                setInspectedPair(pair);
              }}
            />
          )}

          {/* TAB 4: SYSTEM IMPACTS */}
          {activeTab === 'systems' && <DDISystemImpactView analysis={analysis} />}

          {/* TAB 5: CYP METABOLIC CONFLICTS */}
          {activeTab === 'cyp' && <DDICypCompetitionMatrix analysis={analysis} />}
        </div>
      ) : (
        <div className="py-16 text-center">
          <div className="w-8 h-8 border-3 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
          <p className="text-xs font-semibold text-slate-500">
            Querying Server Interaction Cache Engine...
          </p>
        </div>
      )}

      {/* Selected Pair Modal Inspector (from Network/Matrix clicks) */}
      {inspectedPair && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 w-full max-w-2xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <span className="font-bold text-sm text-slate-900 dark:text-slate-100">
                Monograph Inspection
              </span>
              <button
                onClick={() => setInspectedPair(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 overflow-y-auto">
              <DDIInteractionDetailCard interaction={inspectedPair} defaultExpanded={true} />
            </div>
          </div>
        </div>
      )}

      {/* Case Presets Modal */}
      <DDIPresetsModal
        isOpen={isPresetsModalOpen}
        onClose={() => setIsPresetsModalOpen(false)}
        presets={DdiService.getPresets()}
        onSelectPreset={handleLoadPreset}
        medicineCatalog={medicinesCatalog}
      />

      {/* Consultation Report Modal */}
      {analysis && (
        <DDIReportModal
          isOpen={isReportModalOpen}
          onClose={() => setIsReportModalOpen(false)}
          analysis={analysis}
        />
      )}
    </div>
  );
};
