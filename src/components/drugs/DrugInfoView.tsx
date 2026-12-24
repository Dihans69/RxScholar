import React, { useState } from 'react';
import {
  Pill,
  Search,
  Bookmark,
  AlertTriangle,
  ChevronRight,
  ChevronLeft,
  ShieldAlert,
  Info,
  HeartPulse,
  Activity,
  Layers,
  Sparkles,
  Printer,
  CheckCircle2,
} from 'lucide-react';
import { DrugMonograph } from '../../types';
import { useAuth } from '../../context/AuthContext';
import { MedicineStatusBadge } from '../medicines/MedicineStatusBadge';

interface DrugInfoViewProps {
  drugs: DrugMonograph[];
  activeDrug: DrugMonograph | null;
  setActiveDrug: (drug: DrugMonograph | null) => void;
}

export const DrugInfoView: React.FC<DrugInfoViewProps> = ({
  drugs,
  activeDrug,
  setActiveDrug,
}) => {
  const { toggleBookmark, isBookmarked } = useAuth();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedClass, setSelectedClass] = useState<string>('all');

  const therapeuticClasses = Array.from(new Set(drugs.map((d) => d.therapeuticClass)));

  const filteredDrugs = drugs.filter((d) => {
    const matchesClass = selectedClass === 'all' ? true : d.therapeuticClass === selectedClass;
    const matchesSearch =
      d.genericName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      d.brandNames.some((b) => b.toLowerCase().includes(searchQuery.toLowerCase())) ||
      d.therapeuticClass.toLowerCase().includes(searchQuery.toLowerCase()) ||
      d.mechanismOfAction.toLowerCase().includes(searchQuery.toLowerCase()) ||
      d.indications.some((i) => i.toLowerCase().includes(searchQuery.toLowerCase()));
    return matchesClass && matchesSearch;
  });

  const handlePrint = () => {
    window.print();
  };

  // ----------------------------------------------------
  // DRUG MONOGRAPH DETAIL VIEW
  // ----------------------------------------------------
  if (activeDrug) {
    const bookmarked = isBookmarked(activeDrug.id);

    return (
      <div className="max-w-4xl mx-auto space-y-6 animate-fade-in pb-16">
        {/* Navigation & Actions */}
        <div className="flex items-center justify-between">
          <button
            onClick={() => setActiveDrug(null)}
            className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold border border-slate-200 transition shadow-2xs"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>Back to Drug Directory</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              onClick={handlePrint}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold border border-slate-200 transition shadow-2xs"
            >
              <Printer className="w-3.5 h-3.5 text-slate-500" />
              <span className="hidden sm:inline">Print Monograph</span>
            </button>

            <button
              onClick={() =>
                toggleBookmark({
                  itemType: 'drug',
                  itemId: activeDrug.id,
                  itemTitle: activeDrug.genericName,
                  itemSubject: activeDrug.therapeuticClass,
                })
              }
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition shadow-2xs ${
                bookmarked
                  ? 'bg-teal-50 text-teal-800 border-teal-300'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              <Bookmark className="w-3.5 h-3.5" fill={bookmarked ? 'currentColor' : 'none'} />
              <span>{bookmarked ? 'Saved' : 'Save Monograph'}</span>
            </button>
          </div>
        </div>

        {/* Monograph Header */}
        <div className="bg-white rounded-2xl p-6 sm:p-8 border border-slate-200 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <MedicineStatusBadge status={(activeDrug as any).prescriptionStatus || 'Rx Only'} size="sm" />
            <span className="px-2.5 py-0.5 rounded-full bg-teal-100 text-teal-900 font-bold uppercase text-[10px]">
              {activeDrug.therapeuticClass}
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 font-semibold text-[10px]">
              Class: {activeDrug.pharmacologicalClass}
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-blue-100 text-blue-800 font-bold text-[10px]">
              Pregnancy Category: {activeDrug.pregnancyCategory}
            </span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-bold font-serif text-slate-900">
            {activeDrug.genericName}
          </h1>

          <div className="text-xs text-slate-600">
            <strong>Common Brand Names:</strong> {activeDrug.brandNames.join(', ')}
          </div>
        </div>

        {/* Black Box Warning Banner (If present) */}
        {activeDrug.blackBoxWarning && (
          <div className="bg-rose-50 border-2 border-rose-500/80 rounded-2xl p-5 sm:p-6 space-y-2 text-rose-950 shadow-sm">
            <div className="flex items-center gap-2 font-bold text-xs uppercase tracking-wider text-rose-900">
              <ShieldAlert className="w-5 h-5 text-rose-600" />
              <span>FDA Black Box Warning (Boxed Warning)</span>
            </div>
            <p className="text-xs sm:text-sm font-medium leading-relaxed">
              {activeDrug.blackBoxWarning}
            </p>
          </div>
        )}

        {/* Mechanism of Action */}
        <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs space-y-2.5">
          <div className="flex items-center gap-2 text-slate-900 font-bold text-sm font-serif">
            <Activity className="w-4 h-4 text-teal-600" />
            <span>Mechanism of Action (MOA)</span>
          </div>
          <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
            {activeDrug.mechanismOfAction}
          </p>
        </div>

        {/* Two-Column Clinical Section: Indications & Dosage */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Indications */}
          <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs space-y-3">
            <div className="flex items-center gap-2 text-slate-900 font-bold text-sm font-serif">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>Clinical Indications</span>
            </div>
            <ul className="space-y-1.5 text-xs text-slate-700">
              {activeDrug.indications.map((ind, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 mt-1.5 shrink-0"></span>
                  <span>{ind}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Dosage & Administration */}
          <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs space-y-3">
            <div className="flex items-center gap-2 text-slate-900 font-bold text-sm font-serif">
              <Pill className="w-4 h-4 text-blue-600" />
              <span>Dosage & Administration</span>
            </div>
            <p className="text-xs text-slate-700 leading-relaxed">
              {activeDrug.dosageAndAdministration}
            </p>
          </div>
        </div>

        {/* Pharmacokinetics Breakdown */}
        {activeDrug.pharmacokinetics && (
          <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs space-y-3">
            <div className="flex items-center gap-2 text-slate-900 font-bold text-sm font-serif">
              <HeartPulse className="w-4 h-4 text-indigo-600" />
              <span>Clinical Pharmacokinetics (ADME)</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-1">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                <div className="text-[10px] font-bold text-slate-400 uppercase">Absorption</div>
                <div className="text-xs text-slate-700 mt-0.5 leading-relaxed">
                  {activeDrug.pharmacokinetics.absorption}
                </div>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                <div className="text-[10px] font-bold text-slate-400 uppercase">Distribution & Binding</div>
                <div className="text-xs text-slate-700 mt-0.5 leading-relaxed">
                  {activeDrug.pharmacokinetics.distribution}
                </div>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                <div className="text-[10px] font-bold text-slate-400 uppercase">Metabolism</div>
                <div className="text-xs text-slate-700 mt-0.5 leading-relaxed">
                  {activeDrug.pharmacokinetics.metabolism}
                </div>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                <div className="text-[10px] font-bold text-slate-400 uppercase">Elimination</div>
                <div className="text-xs text-slate-700 mt-0.5 leading-relaxed">
                  {activeDrug.pharmacokinetics.elimination}
                </div>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 sm:col-span-2">
                <div className="text-[10px] font-bold text-slate-400 uppercase">Elimination Half-Life ($t_{1/2}$)</div>
                <div className="text-xs text-slate-700 mt-0.5 font-semibold leading-relaxed">
                  {activeDrug.pharmacokinetics.halfLife}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Adverse Effects, Contraindications & Interactions */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {/* Adverse Effects */}
          <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-2">
            <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
              <span>Adverse Effects</span>
            </h4>
            <ul className="space-y-1.5 text-xs text-slate-700">
              {activeDrug.adverseEffects.map((eff, idx) => (
                <li key={idx} className="flex items-start gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-400 mt-1.5 shrink-0"></span>
                  <span className="leading-snug">{eff}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Contraindications */}
          <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-2">
            <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
              <ShieldAlert className="w-3.5 h-3.5 text-rose-500" />
              <span>Contraindications</span>
            </h4>
            <ul className="space-y-1.5 text-xs text-slate-700">
              {activeDrug.contraindications.map((ci, idx) => (
                <li key={idx} className="flex items-start gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-rose-500 mt-1.5 shrink-0"></span>
                  <span className="leading-snug">{ci}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Drug Interactions */}
          <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-2">
            <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
              <Info className="w-3.5 h-3.5 text-blue-500" />
              <span>Key Interactions</span>
            </h4>
            <ul className="space-y-1.5 text-xs text-slate-700">
              {activeDrug.drugInteractions.map((di, idx) => (
                <li key={idx} className="flex items-start gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-blue-500 mt-1.5 shrink-0"></span>
                  <span className="leading-snug">{di}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Patient Counseling Points for Pharmacists */}
        {activeDrug.counselingPoints && (
          <div className="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-6 space-y-3">
            <div className="flex items-center gap-2 text-emerald-950 font-bold text-sm font-serif">
              <Sparkles className="w-4 h-4 text-emerald-700" />
              <span>Pharmacist Patient Counseling Points</span>
            </div>
            <ul className="space-y-2">
              {activeDrug.counselingPoints.map((point, idx) => (
                <li key={idx} className="flex items-start gap-2 text-xs text-emerald-950">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span className="leading-relaxed">{point}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    );
  }

  // ----------------------------------------------------
  // DRUGS DIRECTORY LISTING
  // ----------------------------------------------------
  return (
    <div className="space-y-6 pb-16">
      {/* Header Banner */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-teal-800 uppercase tracking-wider mb-1">
            <Pill className="w-4 h-4 text-teal-600" />
            <span>Clinical Pharmacology Index</span>
          </div>
          <h1 className="text-2xl font-bold font-serif text-slate-900">
            Drug Information Directory (Monographs)
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Complete clinical monographs covering MOA, black box warnings, dosing, pharmacokinetics, and counseling.
          </p>
        </div>

        <div className="text-right hidden sm:block">
          <span className="block text-lg font-bold text-slate-900 font-serif">
            {filteredDrugs.length} Monographs
          </span>
          <span className="block text-[11px] text-slate-400">Verified & Referenced</span>
        </div>
      </div>

      {/* Search and Filters */}
      <div className="space-y-3 bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search generic name (e.g. Metformin), brand (Lipitor), class, or indication..."
              className="w-full pl-9 pr-4 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none"
            />
          </div>

          <select
            value={selectedClass}
            onChange={(e) => setSelectedClass(e.target.value)}
            className="px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none"
          >
            <option value="all">All Therapeutic Classes</option>
            {therapeuticClasses.map((tc) => (
              <option key={tc} value={tc}>
                {tc}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Drugs Grid */}
      {filteredDrugs.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
          <Pill className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <h3 className="text-sm font-bold text-slate-700 font-serif">No drug monographs found</h3>
          <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
            Try searching for a different generic name or selecting all classes.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredDrugs.map((drug) => {
            const bookmarked = isBookmarked(drug.id);
            return (
              <div
                key={drug.id}
                onClick={() => setActiveDrug(drug)}
                className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs hover:shadow-md hover:border-teal-400 transition cursor-pointer flex flex-col justify-between group"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <MedicineStatusBadge status={(drug as any).prescriptionStatus || 'Rx Only'} size="xs" />
                      <span className="px-2 py-0.5 rounded-full bg-teal-50 text-teal-800 text-[10px] font-bold uppercase">
                        {drug.therapeuticClass}
                      </span>
                      {drug.blackBoxWarning && (
                        <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 text-[9px] font-bold flex items-center gap-1">
                          <AlertTriangle className="w-2.5 h-2.5" />
                          <span>Black Box</span>
                        </span>
                      )}
                    </div>

                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleBookmark({
                          itemType: 'drug',
                          itemId: drug.id,
                          itemTitle: drug.genericName,
                          itemSubject: drug.therapeuticClass,
                        });
                      }}
                      className={`p-1.5 rounded-lg border transition ${
                        bookmarked
                          ? 'bg-teal-50 text-teal-700 border-teal-300'
                          : 'text-slate-400 border-slate-200 hover:bg-slate-50'
                      }`}
                      title={bookmarked ? 'Remove Bookmark' : 'Save Monograph'}
                    >
                      <Bookmark className="w-3.5 h-3.5" fill={bookmarked ? 'currentColor' : 'none'} />
                    </button>
                  </div>

                  <h3 className="text-base font-bold font-serif text-slate-900 group-hover:text-teal-700 transition mt-2">
                    {drug.genericName}
                  </h3>

                  <div className="text-[11px] text-slate-500 font-medium mt-0.5">
                    Brand Names: {drug.brandNames.join(', ')}
                  </div>

                  <p className="text-xs text-slate-600 mt-2 line-clamp-2 leading-relaxed">
                    {drug.mechanismOfAction}
                  </p>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                  <span className="text-slate-400 text-[11px]">
                    Pregnancy: <strong>Category {drug.pregnancyCategory}</strong>
                  </span>
                  <span className="text-teal-700 font-semibold flex items-center gap-1">
                    <span>Full Monograph</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
