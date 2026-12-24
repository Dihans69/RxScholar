import React, { useState, useEffect, useMemo } from 'react';
import { MedicineProduct } from '../../types';
import { dbService } from '../../services/dbService';
import { MedicineCard } from './MedicineCard';
import { MedicineDetailView } from './MedicineDetailView';
import { MedicineStatusBadge } from './MedicineStatusBadge';
import {
  Pill,
  Search,
  LayoutGrid,
  List,
  ShieldCheck,
  RotateCcw,
  SlidersHorizontal,
  X,
  Building,
  Calendar,
  AlertCircle,
  ExternalLink,
  Atom,
  Sparkles,
} from 'lucide-react';
import { AIMonographGeneratorModal } from './AIMonographGeneratorModal';
import { PharmacopoeiaService } from '../../services/pharmacopoeiaService';
import { PharmacopoeiaComplianceModal } from './PharmacopoeiaComplianceModal';
import { systemControlService } from '../../services/systemControlService';
import { AdSlotRenderer } from '../ads/AdSlotRenderer';

interface MedicineDatabaseViewProps {
  initialMedicineId?: string | null;
  onSelectCompound?: (compoundId: string) => void;
  onAnalyzeDDI?: (medicineId: string) => void;
  onLaunchAILab?: (compoundName: string) => void;
  bookmarks?: string[];
  onToggleBookmark?: (medicine: MedicineProduct) => void;
}

export const MedicineDatabaseView: React.FC<MedicineDatabaseViewProps> = ({
  initialMedicineId,
  onSelectCompound,
  onAnalyzeDDI,
  onLaunchAILab,
  bookmarks = [],
  onToggleBookmark,
}) => {
  const [medicines, setMedicines] = useState<MedicineProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDrugClass, setSelectedDrugClass] = useState<string>('all');
  const [selectedTherapeuticClass, setSelectedTherapeuticClass] = useState<string>('all');
  const [selectedPrescriptionStatus, setSelectedPrescriptionStatus] = useState<string>('all');
  const [selectedRoute, setSelectedRoute] = useState<string>('all');
  const [selectedOrganSystem, setSelectedOrganSystem] = useState<string>('all');
  const [selectedPharmacopoeiaFilter, setSelectedPharmacopoeiaFilter] = useState<string>('all');
  const [selectedPharmacopoeiaMedicine, setSelectedPharmacopoeiaMedicine] = useState<MedicineProduct | null>(null);
  const [isAIModalOpen, setIsAIModalOpen] = useState(false);
  const [sortBy, setSortBy] = useState<'genericName' | 'initialApprovalYear' | 'views'>('genericName');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');
  const [selectedMedicine, setSelectedMedicine] = useState<MedicineProduct | null>(null);
  const [showPharmacopoeiaBadges, setShowPharmacopoeiaBadges] = useState<boolean>(
    systemControlService.getSettings().uiControls?.showPharmacopoeiaBadges ?? true
  );

  useEffect(() => {
    return systemControlService.subscribe((s) => {
      setShowPharmacopoeiaBadges(s.uiControls?.showPharmacopoeiaBadges ?? true);
    });
  }, []);

  const ORGAN_SYSTEMS = [
    { id: 'all', label: 'All Systems' },
    { id: 'cardiovascular', label: 'Cardiovascular' },
    { id: 'endocrine', label: 'Endocrine & Metabolic' },
    { id: 'infect', label: 'Anti-Infective' },
    { id: 'nervous', label: 'CNS & Pain' },
    { id: 'respiratory', label: 'Respiratory & Allergy' },
    { id: 'gastro', label: 'Gastrointestinal' },
    { id: 'oncol', label: 'Oncology & Immunotherapy' },
  ];

  // Load medicines
  useEffect(() => {
    async function loadData() {
      setLoading(true);
      try {
        const data = await dbService.getMedicines();
        setMedicines(data);

        // Check if initialMedicineId is provided
        if (initialMedicineId) {
          const found = data.find((m) => m.id === initialMedicineId);
          if (found) {
            setSelectedMedicine(found);
            dbService.incrementMedicineViews(found.id).catch(() => {});
          }
        }
      } catch (e) {
        console.warn('Error loading medicines:', e);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, [initialMedicineId]);

  // Extract unique drug classes and therapeutic classes
  const uniqueDrugClasses = useMemo(() => {
    const set = new Set<string>();
    medicines.forEach((m) => {
      if (m.drugClass) set.add(m.drugClass);
    });
    return Array.from(set).sort();
  }, [medicines]);

  const uniqueTherapeuticClasses = useMemo(() => {
    const set = new Set<string>();
    medicines.forEach((m) => {
      if (m.therapeuticClass) set.add(m.therapeuticClass);
    });
    return Array.from(set).sort();
  }, [medicines]);

  // Database-wide Pharmacopoeia Statistics
  const pharmacopoeiaStats = useMemo(() => {
    return PharmacopoeiaService.getPharmacopoeiaStats(medicines);
  }, [medicines]);

  // Filtered & sorted medicines list
  const filteredMedicines = useMemo(() => {
    let result = [...medicines];

    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      result = result.filter((m) => {
        return (
          m.genericName.toLowerCase().includes(q) ||
          (m.brandNames && m.brandNames.some((b) => b.toLowerCase().includes(q))) ||
          (m.activeIngredients && m.activeIngredients.some((a) => a.compoundName.toLowerCase().includes(q))) ||
          (m.drugClass && m.drugClass.toLowerCase().includes(q)) ||
          (m.therapeuticClass && m.therapeuticClass.toLowerCase().includes(q)) ||
          (m.atcCode && m.atcCode.toLowerCase().includes(q)) ||
          (m.manufacturers && m.manufacturers.some((manu) => manu.toLowerCase().includes(q))) ||
          (m.approvedIndications && m.approvedIndications.some((ind) => ind.toLowerCase().includes(q)))
        );
      });
    }

    if (selectedDrugClass !== 'all') {
      result = result.filter((m) => m.drugClass === selectedDrugClass);
    }

    if (selectedTherapeuticClass !== 'all') {
      result = result.filter((m) => m.therapeuticClass === selectedTherapeuticClass);
    }

    if (selectedOrganSystem !== 'all') {
      result = result.filter(
        (m) =>
          (m.therapeuticClass && m.therapeuticClass.toLowerCase().includes(selectedOrganSystem.toLowerCase())) ||
          (m.drugClass && m.drugClass.toLowerCase().includes(selectedOrganSystem.toLowerCase()))
      );
    }

    if (selectedPrescriptionStatus !== 'all') {
      result = result.filter((m) => m.prescriptionStatus === selectedPrescriptionStatus);
    }

    if (selectedRoute !== 'all') {
      result = result.filter((m) => m.routesOfAdministration && m.routesOfAdministration.some((r) => r.toLowerCase().includes(selectedRoute.toLowerCase())));
    }

    // Pharmacopoeia standards filter (USP, BP, IP)
    if (selectedPharmacopoeiaFilter !== 'all') {
      result = result.filter((m) => {
        const rep = PharmacopoeiaService.getPharmacopoeiaCompliance(m);
        if (!rep) return false;
        if (selectedPharmacopoeiaFilter === 'with-chem') return rep.hasChemicalData;
        if (selectedPharmacopoeiaFilter === 'usp') return rep.authorities.includes('USP');
        if (selectedPharmacopoeiaFilter === 'bp') return rep.authorities.includes('BP');
        if (selectedPharmacopoeiaFilter === 'ip') return rep.authorities.includes('IP');
        if (selectedPharmacopoeiaFilter === 'tri') {
          return rep.authorities.includes('USP') && rep.authorities.includes('BP') && rep.authorities.includes('IP');
        }
        return true;
      });
    }

    // Sorting
    result.sort((a, b) => {
      let valA: any = a[sortBy] ?? '';
      let valB: any = b[sortBy] ?? '';

      if (typeof valA === 'string') valA = valA.toLowerCase();
      if (typeof valB === 'string') valB = valB.toLowerCase();

      if (valA < valB) return sortOrder === 'asc' ? -1 : 1;
      if (valA > valB) return sortOrder === 'asc' ? 1 : -1;
      return 0;
    });

    return result;
  }, [medicines, searchQuery, selectedDrugClass, selectedTherapeuticClass, selectedOrganSystem, selectedPrescriptionStatus, selectedRoute, selectedPharmacopoeiaFilter, sortBy, sortOrder]);

  const handleSelectMedicine = (m: MedicineProduct) => {
    setSelectedMedicine(m);
    dbService.incrementMedicineViews(m.id).catch(() => {});
  };

  const handleMedicineSaved = (newMed: MedicineProduct) => {
    dbService.addMedicine(newMed).then(() => {
      setMedicines((prev) => {
        const exists = prev.some((m) => m.id === newMed.id);
        if (exists) return prev.map((m) => (m.id === newMed.id ? newMed : m));
        return [newMed, ...prev];
      });
    });
  };

  const handleResetFilters = () => {
    setSearchQuery('');
    setSelectedDrugClass('all');
    setSelectedTherapeuticClass('all');
    setSelectedOrganSystem('all');
    setSelectedPrescriptionStatus('all');
    setSelectedRoute('all');
    setSelectedPharmacopoeiaFilter('all');
    setSortBy('genericName');
    setSortOrder('asc');
  };

  // If a medicine is selected, render the full Detail View
  if (selectedMedicine) {
    const isBookmarked = bookmarks.includes(selectedMedicine.id);
    return (
      <MedicineDetailView
        medicine={selectedMedicine}
        onBack={() => setSelectedMedicine(null)}
        onSelectCompound={onSelectCompound}
        onAnalyzeDDI={onAnalyzeDDI}
        onLaunchAILab={onLaunchAILab}
        isBookmarked={isBookmarked}
        onToggleBookmark={onToggleBookmark}
      />
    );
  }

  const totalRx = medicines.filter((m) => m.prescriptionStatus === 'Rx Only').length;
  const totalOtc = medicines.filter((m) => m.prescriptionStatus === 'OTC').length;

  return (
    <div id="medicine-database-container" className="space-y-6 pb-12 animate-fade-in">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-blue-900 via-indigo-950 to-slate-900 text-white p-6 sm:p-8 rounded-2xl border border-blue-800/40 shadow-sm relative overflow-hidden">
        <div className="absolute right-0 top-0 bottom-0 opacity-10 pointer-events-none flex items-center pr-10">
          <Pill className="w-64 h-64 text-blue-400" />
        </div>

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="max-w-3xl space-y-3">
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-lg bg-blue-500/20 text-blue-300 border border-blue-500/30">
                <Pill className="w-5 h-5" />
              </div>
              <span className="text-xs font-bold uppercase tracking-wider text-blue-300">
                Therapeutics & Clinical Pharmacology
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Medicine & Clinical Monograph Database
            </h1>

            <p className="text-slate-300 text-xs sm:text-sm leading-relaxed">
              Explore comprehensive clinical dossiers, organ-system classifications, dosage forms, routes, active pharmaceutical ingredients, drug-drug interactions, pharmacokinetics, and black box warnings.
            </p>

            {/* Quick Metrics Bar */}
            <div className="pt-2 flex flex-wrap items-center gap-4 text-xs">
              <div className="flex items-center gap-1.5 text-slate-300 bg-white/10 px-3 py-1.5 rounded-lg backdrop-blur-xs">
                <span className="font-bold text-white text-sm">{medicines.length}</span> Products
              </div>
              <div className="flex items-center gap-1.5 text-rose-300 bg-rose-950/60 px-3 py-1.5 rounded-lg border border-rose-700/40">
                <span className="font-bold text-white text-sm">{totalRx}</span> Prescription (Rx)
              </div>
              <div className="flex items-center gap-1.5 text-emerald-300 bg-emerald-950/60 px-3 py-1.5 rounded-lg border border-emerald-700/40">
                <span className="font-bold text-white text-sm">{totalOtc}</span> Over-the-Counter (OTC)
              </div>
            </div>
          </div>

          <div className="shrink-0 flex items-center gap-3">
            <button
              onClick={() => setIsAIModalOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-3 bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 hover:from-blue-500 hover:to-purple-500 text-white text-xs font-bold rounded-xl shadow-md transition cursor-pointer"
            >
              <Sparkles className="w-4 h-4 text-blue-200" />
              <span>AI Monograph Studio</span>
            </button>
          </div>
        </div>
      </div>

      {/* Search & Filter Bar */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-2xs space-y-4">
        {/* Search Input */}
        <div className="relative">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            id="medicine-search-input"
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by Generic Name, Brand Name (e.g. Lipitor, Augmentin, Ozempic, Keytruda), Active Compound, ATC Code, or Indication..."
            className="w-full pl-11 pr-10 py-3 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Organ System Segmented Filter Bar */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
          {ORGAN_SYSTEMS.map((sys) => {
            const isSelected = selectedOrganSystem === sys.id;
            const count =
              sys.id === 'all'
                ? medicines.length
                : medicines.filter(
                    (m) =>
                      (m.therapeuticClass && m.therapeuticClass.toLowerCase().includes(sys.id.toLowerCase())) ||
                      (m.drugClass && m.drugClass.toLowerCase().includes(sys.id.toLowerCase()))
                  ).length;
            return (
              <button
                key={sys.id}
                type="button"
                onClick={() => setSelectedOrganSystem(sys.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition shrink-0 flex items-center gap-1.5 ${
                  isSelected
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <span>{sys.label}</span>
                <span
                  className={`text-[10px] font-mono px-1.5 py-0.2 rounded ${
                    isSelected ? 'bg-white/20 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-400'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Filter Controls Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
          {/* Drug Class */}
          <div>
            <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider block mb-1">
              Drug Class
            </label>
            <select
              value={selectedDrugClass}
              onChange={(e) => setSelectedDrugClass(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-blue-500"
            >
              <option value="all">All Drug Classes</option>
              {uniqueDrugClasses.map((cls, idx) => (
                <option key={idx} value={cls}>
                  {cls}
                </option>
              ))}
            </select>
          </div>

          {/* Therapeutic Class */}
          <div>
            <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider block mb-1">
              Therapeutic Category
            </label>
            <select
              value={selectedTherapeuticClass}
              onChange={(e) => setSelectedTherapeuticClass(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-blue-500"
            >
              <option value="all">All Categories</option>
              {uniqueTherapeuticClasses.map((cls, idx) => (
                <option key={idx} value={cls}>
                  {cls}
                </option>
              ))}
            </select>
          </div>

          {/* Pharmacopoeial Standards Filter */}
          <div>
            <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider block mb-1 flex items-center gap-1">
              <ShieldCheck className="w-3 h-3 text-emerald-500" />
              <span>Compendial Standards</span>
            </label>
            <select
              value={selectedPharmacopoeiaFilter}
              onChange={(e) => setSelectedPharmacopoeiaFilter(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-blue-500 font-medium text-xs"
            >
              <option value="all">All Compendia ({medicines.length})</option>
              <option value="usp">USP Compliant ({pharmacopoeiaStats.uspCompliantCount})</option>
              <option value="bp">BP Compliant ({pharmacopoeiaStats.bpCompliantCount})</option>
              <option value="ip">IP Compliant ({pharmacopoeiaStats.ipCompliantCount})</option>
              <option value="tri">Tri-Compendial USP·BP·IP ({pharmacopoeiaStats.triCompendialCount})</option>
              <option value="with-chem">With Chemical Composition ({pharmacopoeiaStats.withChemicalComposition})</option>
            </select>
          </div>

          {/* Prescription Status */}
          <div>
            <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider block mb-1">
              Regulatory / Rx Status
            </label>
            <select
              value={selectedPrescriptionStatus}
              onChange={(e) => setSelectedPrescriptionStatus(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-blue-500 font-medium text-xs"
            >
              <option value="all">All Legal Statuses</option>
              <option value="Rx Only">Prescription Only (Rx Only)</option>
              <option value="OTC">Over-the-Counter (OTC)</option>
              <option value="Controlled Substance">Controlled Substance (Schedule II/IV)</option>
              <option value="Behind-the-Counter">Behind-the-Counter (BTC)</option>
            </select>
          </div>

          {/* Sort By Field */}
          <div>
            <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider block mb-1">
              Sort By
            </label>
            <div className="flex gap-1.5">
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as any)}
                className="flex-1 px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-blue-500"
              >
                <option value="genericName">Generic Name</option>
                <option value="initialApprovalYear">Approval Year</option>
                <option value="views">Most Viewed</option>
              </select>
              <button
                onClick={() => setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'))}
                className="px-2.5 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-bold hover:bg-slate-100"
                title={`Sort ${sortOrder === 'asc' ? 'Ascending' : 'Descending'}`}
              >
                {sortOrder === 'asc' ? '↑' : '↓'}
              </button>
            </div>
          </div>
        </div>

        {/* Quick Filter Pills */}
        <div className="pt-2 border-t border-slate-100 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-slate-400 font-medium">Quick Searches:</span>
            {['Lipitor', 'Augmentin', 'Glucophage', 'Tylenol', 'Norvasc', 'Ventolin', 'Cardiovascular', 'Antibiotic'].map((term) => (
              <button
                key={term}
                onClick={() => setSearchQuery(term)}
                className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-blue-50 dark:hover:bg-blue-950/40 hover:text-blue-700 dark:hover:text-blue-300 border border-slate-200 dark:border-slate-700 transition text-[11px]"
              >
                {term}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            {(searchQuery || selectedDrugClass !== 'all' || selectedTherapeuticClass !== 'all' || selectedPrescriptionStatus !== 'all') && (
              <button
                onClick={handleResetFilters}
                className="text-xs text-rose-600 dark:text-rose-400 hover:underline flex items-center gap-1 font-semibold"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset Filters
              </button>
            )}

            {/* View Mode Toggle */}
            <div className="flex items-center border border-slate-200 dark:border-slate-700 rounded-lg p-0.5 bg-slate-50 dark:bg-slate-800">
              <button
                onClick={() => setViewMode('grid')}
                className={`p-1.5 rounded-md ${viewMode === 'grid' ? 'bg-white dark:bg-slate-700 text-blue-600 shadow-2xs' : 'text-slate-400'}`}
                title="Grid View"
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button
                onClick={() => setViewMode('table')}
                className={`p-1.5 rounded-md ${viewMode === 'table' ? 'bg-white dark:bg-slate-700 text-blue-600 shadow-2xs' : 'text-slate-400'}`}
                title="Table View"
              >
                <List className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Medicine Database Sponsored Slot */}
      <AdSlotRenderer placement="medicine-detail" currentTab="medicines" />

      {/* Results Section */}
      {/* Pharmacopoeia Compliance Summary Banner */}
      {showPharmacopoeiaBadges && (
        <div className="flex items-center justify-between gap-3 p-3 rounded-xl border border-emerald-200/80 dark:border-emerald-900/60 bg-emerald-50/40 dark:bg-emerald-950/20 text-xs">
          <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
            <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>
              <strong>Pharmacopoeia Compliance:</strong> {pharmacopoeiaStats.withChemicalComposition} of {pharmacopoeiaStats.totalMedicines} monographs cross-referenced with chemical composition against <strong>USP</strong>, <strong>BP</strong>, and <strong>IP</strong> standards.
            </span>
          </div>
          <button
            onClick={() => setSelectedPharmacopoeiaFilter(selectedPharmacopoeiaFilter === 'tri' ? 'all' : 'tri')}
            className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline shrink-0 cursor-pointer"
          >
            {selectedPharmacopoeiaFilter === 'tri' ? 'Show All Drugs' : `View Tri-Compendial (${pharmacopoeiaStats.triCompendialCount}) →`}
          </button>
        </div>
      )}

      {loading ? (
        <div className="p-16 text-center space-y-3">
          <Pill className="w-10 h-10 text-blue-500 animate-spin mx-auto" />
          <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
            Loading Medicine Monographs...
          </p>
        </div>
      ) : filteredMedicines.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-12 text-center space-y-4">
          <Pill className="w-12 h-12 text-slate-300 dark:text-slate-600 mx-auto" />
          <div>
            <h3 className="text-base font-bold text-slate-800 dark:text-slate-200">
              No matching medicines found
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-md mx-auto">
              No pharmaceutical product matching "{searchQuery}" or the active filter criteria was found in the database.
            </p>
          </div>
          <div className="flex items-center justify-center gap-3">
            <button
              onClick={handleResetFilters}
              className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-bold hover:bg-slate-200 dark:hover:bg-slate-700 transition"
            >
              Clear All Filters
            </button>
            <button
              onClick={() => setIsAIModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white text-xs font-bold transition shadow-xs cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-blue-200" />
              <span>{searchQuery ? `Generate "${searchQuery}" with AI` : 'Generate New Medicine with AI'}</span>
            </button>
          </div>
        </div>
      ) : viewMode === 'grid' ? (
        <div>
          <div className="flex items-center justify-between mb-4 text-xs text-slate-500 dark:text-slate-400 px-1">
            <span>
              Showing <strong>{filteredMedicines.length}</strong> of <strong>{medicines.length}</strong> medicine products
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredMedicines.map((med) => {
              const isBookmarked = bookmarks.includes(med.id);
              return (
                <MedicineCard
                  key={med.id}
                  medicine={med}
                  onSelect={handleSelectMedicine}
                  onSelectCompound={onSelectCompound}
                  onInspectPharmacopoeia={showPharmacopoeiaBadges ? (m) => setSelectedPharmacopoeiaMedicine(m) : undefined}
                  isBookmarked={isBookmarked}
                  onToggleBookmark={(m, e) => {
                    e.stopPropagation();
                    if (onToggleBookmark) onToggleBookmark(m);
                  }}
                />
              );
            })}
          </div>
        </div>
      ) : (
        /* Table View */
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-2xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider text-[10px]">
                  <th className="p-3.5">Generic Name</th>
                  <th className="p-3.5">Brand Names</th>
                  <th className="p-3.5">Active Ingredients</th>
                  <th className="p-3.5">Drug Class</th>
                  <th className="p-3.5">Status</th>
                  {showPharmacopoeiaBadges && <th className="p-3.5">Pharmacopoeia Standards</th>}
                  <th className="p-3.5">ATC Code</th>
                  <th className="p-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredMedicines.map((med) => (
                  <tr
                    key={med.id}
                    onClick={() => handleSelectMedicine(med)}
                    className="hover:bg-blue-50/40 dark:hover:bg-blue-950/20 cursor-pointer transition"
                  >
                    <td className="p-3.5 font-bold text-slate-900 dark:text-slate-100">{med.genericName}</td>
                    <td className="p-3.5 text-slate-600 dark:text-slate-300">
                      {med.brandNames?.slice(0, 2).join(', ')}
                      {med.brandNames && med.brandNames.length > 2 ? ` (+${med.brandNames.length - 2})` : ''}
                    </td>
                    <td className="p-3.5 font-medium text-emerald-700 dark:text-emerald-400">
                      {med.activeIngredients.map((a) => a.compoundName).join(', ')}
                    </td>
                    <td className="p-3.5 text-slate-600 dark:text-slate-400">{med.drugClass}</td>
                    <td className="p-3.5 whitespace-nowrap">
                      <MedicineStatusBadge status={med.prescriptionStatus || 'Rx Only'} size="xs" />
                    </td>
                    {showPharmacopoeiaBadges && (
                      <td className="p-3.5 whitespace-nowrap">
                        {(() => {
                          const rep = PharmacopoeiaService.getPharmacopoeiaCompliance(med);
                          if (!rep) return <span className="text-slate-400 font-mono text-[11px]">—</span>;
                          return (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedPharmacopoeiaMedicine(med);
                              }}
                              className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md border border-emerald-200 dark:border-emerald-800 bg-emerald-50/50 dark:bg-emerald-950/20 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 transition text-left cursor-pointer"
                              title="Inspect USP/BP/IP compliance & assay specifications"
                            >
                              <ShieldCheck className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" />
                              <span className="font-mono text-[11px] font-bold text-emerald-900 dark:text-emerald-300">
                                {rep.authorities.join(' · ')}
                              </span>
                            </button>
                          );
                        })()}
                      </td>
                    )}
                    <td className="p-3.5 font-mono text-slate-500">{med.atcCode || 'N/A'}</td>
                    <td className="p-3.5 text-right">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleSelectMedicine(med);
                        }}
                        className="px-2.5 py-1 rounded bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300 font-bold hover:bg-blue-100 text-[11px]"
                      >
                        View
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Pharmacopoeia Compliance Dossier Modal */}
      {selectedPharmacopoeiaMedicine && (
        <PharmacopoeiaComplianceModal
          medicine={selectedPharmacopoeiaMedicine}
          onClose={() => setSelectedPharmacopoeiaMedicine(null)}
          onLaunchAILab={onLaunchAILab}
        />
      )}

      {/* AI On-Demand Monograph Creation Modal */}
      <AIMonographGeneratorModal
        isOpen={isAIModalOpen}
        onClose={() => setIsAIModalOpen(false)}
        onMedicineSaved={handleMedicineSaved}
        onSelectMedicine={handleSelectMedicine}
      />
    </div>
  );
};
