import React from 'react';
import { MedicineProduct } from '../../types';
import { MedicineStatusBadge } from './MedicineStatusBadge';
import {
  Pill,
  Bookmark,
  ExternalLink,
  ShieldCheck,
  Building,
  Calendar,
  AlertCircle,
  Eye,
  Atom,
} from 'lucide-react';

import { PharmacopoeiaService } from '../../services/pharmacopoeiaService';

interface MedicineCardProps {
  medicine: MedicineProduct;
  onSelect: (medicine: MedicineProduct) => void;
  onSelectCompound?: (compoundId: string) => void;
  onInspectPharmacopoeia?: (medicine: MedicineProduct, e: React.MouseEvent) => void;
  isBookmarked?: boolean;
  onToggleBookmark?: (medicine: MedicineProduct, e: React.MouseEvent) => void;
}

export const MedicineCard: React.FC<MedicineCardProps> = ({
  medicine,
  onSelect,
  onSelectCompound,
  onInspectPharmacopoeia,
  isBookmarked = false,
  onToggleBookmark,
}) => {
  const pharmacopoeiaReport = PharmacopoeiaService.getPharmacopoeiaCompliance(medicine);
  return (
    <div
      id={`medicine-card-${medicine.id}`}
      onClick={() => onSelect(medicine)}
      className="group bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-2xs hover:shadow-md hover:border-blue-400 dark:hover:border-blue-500/60 transition-all duration-200 cursor-pointer flex flex-col justify-between"
    >
      <div>
        {/* Top Badges & Status Row */}
        <div className="p-4 pb-3 border-b border-slate-100 dark:border-slate-800/80 flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 flex-wrap text-xs text-slate-500 dark:text-slate-400 font-medium mb-1">
              <MedicineStatusBadge
                status={medicine.prescriptionStatus || 'Rx Only'}
                size="sm"
              />
              {medicine.atcCode && (
                <>
                  <span className="text-slate-300 dark:text-slate-700">·</span>
                  <span className="font-mono text-[11px] text-slate-600 dark:text-slate-400">
                    ATC: {medicine.atcCode}
                  </span>
                </>
              )}
              {medicine.dataStatus === 'Verified' && (
                <>
                  <span className="text-slate-300 dark:text-slate-700">·</span>
                  <span className="text-[11px] text-emerald-600 dark:text-emerald-400 flex items-center gap-1 font-semibold">
                    <ShieldCheck className="w-3 h-3 text-emerald-500" />
                    Verified
                  </span>
                </>
              )}
            </div>

            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors truncate">
              {medicine.genericName}
            </h3>

            {medicine.brandNames && medicine.brandNames.length > 0 && (
              <div className="flex items-center gap-1.5 flex-wrap mt-1 text-xs">
                <span className="text-[11px] text-slate-400">Brands:</span>
                <span className="text-[11px] font-semibold text-blue-700 dark:text-blue-300">
                  {medicine.brandNames.slice(0, 3).join(', ')}
                  {medicine.brandNames.length > 3 && (
                    <span className="text-slate-400 font-normal"> (+{medicine.brandNames.length - 3})</span>
                  )}
                </span>
              </div>
            )}
          </div>

          {onToggleBookmark && (
            <button
              onClick={(e) => onToggleBookmark(medicine, e)}
              className={`p-1.5 rounded-lg border transition ${
                isBookmarked
                  ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 text-amber-600 dark:text-amber-400'
                  : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200'
              }`}
              title={isBookmarked ? 'Remove Bookmark' : 'Bookmark Medicine'}
              aria-label="Bookmark medicine"
            >
              <Bookmark className={`w-4 h-4 ${isBookmarked ? 'fill-current' : ''}`} />
            </button>
          )}
        </div>

        {/* Content Body */}
        <div className="p-4 space-y-3 text-xs">
          {/* Active Ingredients & Compound Link */}
          <div>
            <span className="text-[10px] text-slate-400 dark:text-slate-500 uppercase font-semibold block mb-1">
              Active Ingredient(s) & Chemical Compound
            </span>
            <div className="space-y-1">
              {medicine.activeIngredients.map((ing, idx) => (
                <div
                  key={idx}
                  onClick={(e) => {
                    if (ing.compoundId && onSelectCompound) {
                      e.stopPropagation();
                      onSelectCompound(ing.compoundId);
                    }
                  }}
                  className={`flex items-center justify-between p-2 rounded-lg border transition ${
                    ing.compoundId && onSelectCompound
                      ? 'bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800/60 hover:bg-emerald-100/60 text-emerald-900 dark:text-emerald-300 cursor-pointer'
                      : 'bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200'
                  }`}
                >
                  <div className="flex items-center gap-1.5 truncate">
                    <Atom className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span className="font-semibold truncate">{ing.compoundName}</span>
                  </div>
                  <span className="text-[11px] font-mono font-medium text-slate-500 dark:text-slate-400 shrink-0">
                    {ing.strength}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Classification Tags */}
          <div className="grid grid-cols-1 gap-1.5 bg-slate-50 dark:bg-slate-800/40 p-2.5 rounded-lg border border-slate-100 dark:border-slate-800">
            <div>
              <span className="text-[10px] text-slate-400 uppercase font-semibold block">Drug Class</span>
              <span className="font-medium text-slate-800 dark:text-slate-200 truncate block">
                {medicine.drugClass}
              </span>
            </div>
            <div>
              <span className="text-[10px] text-slate-400 uppercase font-semibold block">Therapeutic Class</span>
              <span className="font-medium text-slate-800 dark:text-slate-200 truncate block">
                {medicine.therapeuticClass}
              </span>
            </div>
          </div>

          {/* Pharmacopoeia Compliance Check (if chemical composition is present & UI badge enabled) */}
          {pharmacopoeiaReport && onInspectPharmacopoeia && (
            <div
              onClick={(e) => {
                if (onInspectPharmacopoeia) {
                  e.stopPropagation();
                  onInspectPharmacopoeia(medicine, e);
                }
              }}
              className="flex items-center justify-between p-2 rounded-lg border border-emerald-200/80 dark:border-emerald-900/60 bg-emerald-50/40 dark:bg-emerald-950/20 hover:bg-emerald-100/60 dark:hover:bg-emerald-900/40 transition group/pc cursor-pointer"
              title="Cross-referenced against USP/BP/IP standards. Click to inspect assay limits and monographs."
            >
              <div className="flex items-center gap-1.5 text-xs truncate mr-2">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span className="font-semibold text-emerald-950 dark:text-emerald-300">
                  Pharmacopoeia:
                </span>
                <span className="font-mono text-[11px] text-emerald-800 dark:text-emerald-400 truncate">
                  {pharmacopoeiaReport.authorities.join(' · ')}
                </span>
              </div>
              <span className="text-[10px] font-medium text-emerald-700 dark:text-emerald-400 flex items-center gap-1 shrink-0">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                Compliant
              </span>
            </div>
          )}

          {/* Key Indications Preview */}
          {medicine.approvedIndications && medicine.approvedIndications.length > 0 && (
            <div>
              <span className="text-[10px] text-slate-400 uppercase font-semibold block mb-1">
                Primary Indication:
              </span>
              <p className="text-slate-600 dark:text-slate-300 line-clamp-2 leading-relaxed">
                {medicine.approvedIndications[0]}
              </p>
            </div>
          )}

          {/* Black Box Warning Badge (if applicable) */}
          {medicine.blackBoxWarning && (
            <div className="flex items-center gap-1.5 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 p-2 rounded-lg text-rose-800 dark:text-rose-300">
              <AlertCircle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
              <span className="text-[11px] font-bold">Black Box Warning Present</span>
            </div>
          )}
        </div>
      </div>

      {/* Footer / CTA */}
      <div className="p-3 px-4 bg-slate-50/80 dark:bg-slate-800/60 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
        <span className="flex items-center gap-1">
          <Eye className="w-3.5 h-3.5" />
          {medicine.views || 0} views
        </span>

        <span className="font-semibold text-blue-600 dark:text-blue-400 group-hover:translate-x-0.5 transition-transform flex items-center gap-1">
          Full Product Monograph
          <ExternalLink className="w-3.5 h-3.5" />
        </span>
      </div>
    </div>
  );
};
