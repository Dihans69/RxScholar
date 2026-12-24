import React, { useState, useEffect, useMemo } from 'react';
import { ChemicalCompound } from '../../types';
import { dbService } from '../../services/dbService';
import { CompoundCard } from './CompoundCard';
import { CompoundDetailView } from './CompoundDetailView';
import { Molecular3DViewer } from './Molecular3DViewer';
import { AdSlotRenderer } from '../ads/AdSlotRenderer';
import {
  Atom,
  Search,
  SlidersHorizontal,
  LayoutGrid,
  List,
  Sparkles,
  FlaskConical,
  ShieldCheck,
  RotateCcw,
  Plus,
  Filter,
  CheckCircle2,
  X,
  FileCode,
  Rotate3d,
  ChevronLeft,
  ChevronRight,
  Copy,
  Check,
  Box,
  ExternalLink,
} from 'lucide-react';

interface CompoundDatabaseViewProps {
  initialCompoundId?: string | null;
  onSelectMedicine?: (medicineId: string) => void;
  onLaunchAILab?: (compoundName: string) => void;
  bookmarks?: string[];
  onToggleBookmark?: (compound: ChemicalCompound) => void;
}

export const CompoundDatabaseView: React.FC<CompoundDatabaseViewProps> = ({
  initialCompoundId,
  onSelectMedicine,
  onLaunchAILab,
  bookmarks = [],
  onToggleBookmark,
}) => {
  const [compounds, setCompounds] = useState<ChemicalCompound[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedClass, setSelectedClass] = useState<string>('all');
  const [selectedRole, setSelectedRole] = useState<string>('all');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'preferredName' | 'molecularWeight' | 'views'>('preferredName');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [selectedCompound, setSelectedCompound] = useState<ChemicalCompound | null>(null);
  const [active3DCompound, setActive3DCompound] = useState<ChemicalCompound | null>(null);
  const [copiedSmiles, setCopiedSmiles] = useState(false);

  // Load all compounds
  useEffect(() => {
    async function loadData() {
      setLoading(true);
      try {
        const data = await dbService.getCompounds();
        setCompounds(data);

        // Check if initialCompoundId is provided
        if (initialCompoundId) {
          const found = data.find((c) => c.id === initialCompoundId);
          if (found) {
            setSelectedCompound(found);
            dbService.incrementCompoundViews(found.id).catch(() => {});
          }
        }
      } catch (e) {
        console.warn('Error loading compounds:', e);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, [initialCompoundId]);

  // Extract unique chemical classes for filter dropdown
  const uniqueClasses = useMemo(() => {
    const set = new Set<string>();
    compounds.forEach((c) => {
      if (c.chemicalClass) set.add(c.chemicalClass);
    });
    return Array.from(set).sort();
  }, [compounds]);

  // Filtered & sorted compounds list
  const filteredCompounds = useMemo(() => {
    let result = [...compounds];

    // Search query multi-field matching
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      result = result.filter((c) => {
        return (
          c.preferredName.toLowerCase().includes(q) ||
          c.iupacName.toLowerCase().includes(q) ||
          (c.synonyms && c.synonyms.some((s) => s.toLowerCase().includes(q))) ||
          (c.casNumber && c.casNumber.toLowerCase().includes(q)) ||
          (c.molecularFormula && c.molecularFormula.toLowerCase().includes(q)) ||
          (c.smiles && c.smiles.toLowerCase().includes(q)) ||
          (c.canonicalSmiles && c.canonicalSmiles.toLowerCase().includes(q)) ||
          (c.inchi && c.inchi.toLowerCase().includes(q)) ||
          (c.inchiKey && c.inchiKey.toLowerCase().includes(q)) ||
          (c.chemicalClass && c.chemicalClass.toLowerCase().includes(q)) ||
          (c.associatedMedicineNames && c.associatedMedicineNames.some((m) => m.toLowerCase().includes(q)))
        );
      });
    }

    // Filter by Chemical Class
    if (selectedClass !== 'all') {
      result = result.filter((c) => c.chemicalClass === selectedClass);
    }

    // Filter by Role (API / Excipient)
    if (selectedRole !== 'all') {
      result = result.filter((c) => c.excipientOrApiStatus === selectedRole);
    }

    // Filter by Verification Status
    if (selectedStatus !== 'all') {
      result = result.filter((c) => c.dataStatus === selectedStatus);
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
  }, [compounds, searchQuery, selectedClass, selectedRole, selectedStatus, sortBy, sortOrder]);

  const handleSelectCompound = (c: ChemicalCompound) => {
    setSelectedCompound(c);
    dbService.incrementCompoundViews(c.id).catch(() => {});
  };

  const handleResetFilters = () => {
    setSearchQuery('');
    setSelectedClass('all');
    setSelectedRole('all');
    setSelectedStatus('all');
    setSortBy('preferredName');
    setSortOrder('asc');
  };

  const handleCopySmiles = (text?: string) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedSmiles(true);
    setTimeout(() => setCopiedSmiles(false), 2000);
  };

  // Navigate through 3D Viewer compounds
  const handlePrev3DCompound = () => {
    if (!active3DCompound || filteredCompounds.length === 0) return;
    const currentIndex = filteredCompounds.findIndex((c) => c.id === active3DCompound.id);
    const prevIndex = (currentIndex - 1 + filteredCompounds.length) % filteredCompounds.length;
    setActive3DCompound(filteredCompounds[prevIndex]);
  };

  const handleNext3DCompound = () => {
    if (!active3DCompound || filteredCompounds.length === 0) return;
    const currentIndex = filteredCompounds.findIndex((c) => c.id === active3DCompound.id);
    const nextIndex = (currentIndex + 1) % filteredCompounds.length;
    setActive3DCompound(filteredCompounds[nextIndex]);
  };

  // Keyboard navigation inside 3D viewer modal
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!active3DCompound) return;
      if (e.key === 'Escape') {
        setActive3DCompound(null);
      } else if (e.key === 'ArrowLeft') {
        handlePrev3DCompound();
      } else if (e.key === 'ArrowRight') {
        handleNext3DCompound();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [active3DCompound, filteredCompounds]);

  // If a compound is selected, render the full Detail View
  if (selectedCompound) {
    const isBookmarked = bookmarks.includes(selectedCompound.id);
    return (
      <CompoundDetailView
        compound={selectedCompound}
        onBack={() => setSelectedCompound(null)}
        onSelectMedicine={onSelectMedicine}
        onLaunchAILab={onLaunchAILab}
        isBookmarked={isBookmarked}
        onToggleBookmark={onToggleBookmark}
      />
    );
  }

  const totalApis = compounds.filter((c) => c.excipientOrApiStatus === 'API').length;
  const totalExcipients = compounds.filter((c) => c.excipientOrApiStatus === 'Excipient').length;
  const totalVerified = compounds.filter((c) => c.dataStatus === 'Verified').length;

  return (
    <div id="compound-database-container" className="space-y-6 pb-12 animate-fade-in">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-emerald-900 via-teal-900 to-slate-900 text-white p-6 sm:p-8 rounded-2xl border border-emerald-800/40 shadow-sm relative overflow-hidden">
        <div className="absolute right-0 top-0 bottom-0 opacity-10 pointer-events-none flex items-center pr-10">
          <Atom className="w-64 h-64 text-emerald-400" />
        </div>

        <div className="relative z-10 max-w-3xl space-y-3">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
              <Atom className="w-5 h-5" />
            </div>
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-300">
              Knowledge Repository
            </span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            Chemical & Pharmaceutical Compound Database
          </h1>

          <p className="text-slate-300 text-xs sm:text-sm leading-relaxed">
            Search and explore verified chemical monographs, interactive 3D molecular conformations, physicochemical properties, Lipinski parameters, pharmacological mechanisms, and formulation science.
          </p>

          {/* Quick Metrics Bar & 3D Viewer Shortcut */}
          <div className="pt-2 flex flex-wrap items-center justify-between gap-4 text-xs">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-1.5 text-slate-300 bg-white/10 px-3 py-1.5 rounded-lg backdrop-blur-xs">
                <span className="font-bold text-white text-sm">{compounds.length}</span> Compounds
              </div>
              <div className="flex items-center gap-1.5 text-emerald-300 bg-emerald-950/60 px-3 py-1.5 rounded-lg border border-emerald-700/40">
                <span className="font-bold text-white text-sm">{totalApis}</span> Active APIs
              </div>
              <div className="flex items-center gap-1.5 text-blue-300 bg-blue-950/60 px-3 py-1.5 rounded-lg border border-blue-700/40">
                <span className="font-bold text-white text-sm">{totalExcipients}</span> Excipients
              </div>
              <div className="flex items-center gap-1.5 text-teal-300 bg-teal-950/60 px-3 py-1.5 rounded-lg border border-teal-700/40">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                <span className="font-bold text-white text-sm">{totalVerified}</span> Verified Monographs
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const target = filteredCompounds.length > 0 ? filteredCompounds[0] : compounds[0];
                  if (target) setActive3DCompound(target);
                }}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white font-bold border border-white/20 shadow-md backdrop-blur-xs transition cursor-pointer"
                title="Launch 3D Molecular Conformer Viewer"
              >
                <Rotate3d className="w-4 h-4 text-emerald-300" />
                <span>3D Molecule Viewer</span>
              </button>

              {onLaunchAILab && (
                <button
                  type="button"
                  onClick={() => onLaunchAILab('')}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold shadow-lg shadow-emerald-500/20 transition cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>Open AI SAR Lab</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Multi-Criteria Search & Filter Controls */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-2xs space-y-4">
        {/* Search Bar with Quick Suggestion Badges */}
        <div className="relative">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            id="compound-search-input"
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by Compound Name, IUPAC, CAS #, SMILES, InChIKey, Formula (e.g. C33H35FN2O5), or Class..."
            className="w-full pl-11 pr-10 py-3 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500 transition"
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

        {/* Filter Controls Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          {/* Chemical Class Filter */}
          <div>
            <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider block mb-1">
              Chemical Class
            </label>
            <select
              value={selectedClass}
              onChange={(e) => setSelectedClass(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-emerald-500"
            >
              <option value="all">All Chemical Classes</option>
              {uniqueClasses.map((cls, idx) => (
                <option key={idx} value={cls}>
                  {cls}
                </option>
              ))}
            </select>
          </div>

          {/* Role Filter (API / Excipient) */}
          <div>
            <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider block mb-1">
              Pharmaceutical Role
            </label>
            <select
              value={selectedRole}
              onChange={(e) => setSelectedRole(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-emerald-500"
            >
              <option value="all">All Roles (API & Excipient)</option>
              <option value="API">Active Pharmaceutical Ingredient (API)</option>
              <option value="Excipient">Pharmaceutical Excipient / Polymer</option>
              <option value="Both">Both (Dual Function)</option>
            </select>
          </div>

          {/* Verification Status */}
          <div>
            <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider block mb-1">
              Monograph Status
            </label>
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-emerald-500"
            >
              <option value="all">All Statuses</option>
              <option value="Verified">Verified Monograph</option>
              <option value="Provisional">Provisional Monograph</option>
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
                className="flex-1 px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-emerald-500"
              >
                <option value="preferredName">Compound Name</option>
                <option value="molecularWeight">Molecular Weight</option>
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

        {/* Filter Quick Pills & Reset */}
        <div className="pt-2 border-t border-slate-100 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-slate-400 font-medium">Quick Searches:</span>
            {['Atorvastatin', 'Paracetamol', 'Amoxicillin', 'Metformin', 'Amlodipine', 'Salbutamol', 'HPMC'].map((term) => (
              <button
                key={term}
                onClick={() => setSearchQuery(term)}
                className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 hover:text-emerald-700 dark:hover:text-emerald-300 border border-slate-200 dark:border-slate-700 transition text-[11px]"
              >
                {term}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            {(searchQuery || selectedClass !== 'all' || selectedRole !== 'all' || selectedStatus !== 'all') && (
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
                className={`p-1.5 rounded-md ${viewMode === 'grid' ? 'bg-white dark:bg-slate-700 text-emerald-600 shadow-2xs' : 'text-slate-400'}`}
                title="Grid View"
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button
                onClick={() => setViewMode('list')}
                className={`p-1.5 rounded-md ${viewMode === 'list' ? 'bg-white dark:bg-slate-700 text-emerald-600 shadow-2xs' : 'text-slate-400'}`}
                title="List View"
              >
                <List className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Compound Database Sponsored Slot */}
      <AdSlotRenderer placement="compound-detail" currentTab="compounds" />

      {/* Results Section */}
      {loading ? (
        <div className="p-16 text-center space-y-3">
          <Atom className="w-10 h-10 text-emerald-500 animate-spin mx-auto" />
          <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
            Loading Chemical Compound Monographs...
          </p>
        </div>
      ) : filteredCompounds.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-12 text-center space-y-4">
          <FlaskConical className="w-12 h-12 text-slate-300 dark:text-slate-600 mx-auto" />
          <div>
            <h3 className="text-base font-bold text-slate-800 dark:text-slate-200">
              No matching compounds found
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-md mx-auto">
              No chemical compound matching "{searchQuery}" or the active filter criteria was found in the database.
            </p>
          </div>
          <button
            onClick={handleResetFilters}
            className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 transition"
          >
            Clear All Filters
          </button>
        </div>
      ) : (
        <div>
          <div className="flex items-center justify-between mb-4 text-xs text-slate-500 dark:text-slate-400 px-1">
            <span>
              Showing <strong>{filteredCompounds.length}</strong> of <strong>{compounds.length}</strong> compound monographs
            </span>
          </div>

          <div
            className={`grid gap-5 ${
              viewMode === 'grid'
                ? 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3'
                : 'grid-cols-1'
            }`}
          >
            {filteredCompounds.map((compound) => {
              const isBookmarked = bookmarks.includes(compound.id);
              return (
                <CompoundCard
                  key={compound.id}
                  compound={compound}
                  onSelect={handleSelectCompound}
                  isBookmarked={isBookmarked}
                  onToggleBookmark={(comp, e) => {
                    e.stopPropagation();
                    if (onToggleBookmark) onToggleBookmark(comp);
                  }}
                  onSelectMedicine={onSelectMedicine}
                  onOpen3DViewer={(comp) => setActive3DCompound(comp)}
                />
              );
            })}
          </div>
        </div>
      )}

      {/* INTERACTIVE 3D MOLECULE VIEWER MODAL */}
      {active3DCompound && (
        <div
          id="molecular-3d-modal"
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/80 backdrop-blur-md animate-fade-in"
          onClick={() => setActive3DCompound(null)}
        >
          <div
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl sm:rounded-3xl max-w-4xl w-full overflow-hidden shadow-2xl flex flex-col max-h-[92vh]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-850/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 shrink-0">
                  <Rotate3d className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-md uppercase tracking-wider ${
                        active3DCompound.excipientOrApiStatus === 'API'
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                          : 'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300'
                      }`}
                    >
                      {active3DCompound.excipientOrApiStatus || 'API'}
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-400 font-mono font-bold">
                      {active3DCompound.molecularFormula || ''}
                    </span>
                    {active3DCompound.molecularWeight && (
                      <span className="text-xs text-slate-400">
                        ({active3DCompound.molecularWeight.toFixed(2)} g/mol)
                      </span>
                    )}
                  </div>

                  <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white truncate mt-0.5">
                    {active3DCompound.preferredName}
                  </h2>
                </div>
              </div>

              {/* Top Modal Controls: Compound Switcher & Close */}
              <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
                <div className="flex items-center border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden bg-white dark:bg-slate-800">
                  <button
                    type="button"
                    onClick={handlePrev3DCompound}
                    className="p-2 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition"
                    title="Previous Compound (Left Arrow)"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <select
                    value={active3DCompound.id}
                    onChange={(e) => {
                      const selected = compounds.find((c) => c.id === e.target.value);
                      if (selected) setActive3DCompound(selected);
                    }}
                    className="px-2 py-1.5 text-xs bg-transparent border-0 text-slate-800 dark:text-slate-200 focus:ring-0 max-w-[140px] truncate"
                  >
                    {filteredCompounds.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.preferredName}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={handleNext3DCompound}
                    className="p-2 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition"
                    title="Next Compound (Right Arrow)"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setActive3DCompound(null)}
                  className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                  title="Close 3D Viewer (Esc)"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* 3D Interactive Viewer Canvas Stage */}
            <div className="relative flex-1 bg-slate-950 p-2 min-h-[380px] sm:min-h-[440px] overflow-hidden">
              <Molecular3DViewer
                compoundId={active3DCompound.id}
                preferredName={active3DCompound.preferredName}
                pubChemCID={active3DCompound.pubChemCID}
                smiles={active3DCompound.smiles}
                formula={active3DCompound.molecularFormula}
                molecularWeight={active3DCompound.molecularWeight}
                height={420}
                showControls={true}
              />
            </div>

            {/* Modal Bottom Detail Strip & Actions */}
            <div className="p-4 sm:p-5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-850/90 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs">
              <div className="space-y-1 min-w-0 flex-1">
                {active3DCompound.smiles && (
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider shrink-0">
                      SMILES:
                    </span>
                    <span className="font-mono text-slate-700 dark:text-slate-300 truncate max-w-md bg-white dark:bg-slate-800 px-2 py-0.5 rounded-md border border-slate-200 dark:border-slate-700 text-[11px]">
                      {active3DCompound.smiles}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopySmiles(active3DCompound.smiles)}
                      className="p-1 rounded-md text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition"
                      title="Copy SMILES String"
                    >
                      {copiedSmiles ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                )}
                {active3DCompound.chemicalClass && (
                  <p className="text-slate-500 dark:text-slate-400 text-[11px]">
                    <strong className="text-slate-700 dark:text-slate-300">Class:</strong> {active3DCompound.chemicalClass}
                  </p>
                )}
              </div>

              {/* Action Buttons */}
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    const comp = active3DCompound;
                    setActive3DCompound(null);
                    handleSelectCompound(comp);
                  }}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold transition shadow-xs flex items-center gap-1.5"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Full Monograph Profile</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

