import React from 'react';
import { ChemicalCompound } from '../../types';
import { ChemicalStructureViewer } from './ChemicalStructureViewer';
import {
  Atom,
  FlaskConical,
  ExternalLink,
  Bookmark,
  Eye,
  ShieldCheck,
  Tag,
  Pill,
  Rotate3d,
} from 'lucide-react';

interface CompoundCardProps {
  compound: ChemicalCompound;
  onSelect: (compound: ChemicalCompound) => void;
  isBookmarked?: boolean;
  onToggleBookmark?: (compound: ChemicalCompound, e: React.MouseEvent) => void;
  onSelectMedicine?: (medicineId: string) => void;
  onOpen3DViewer?: (compound: ChemicalCompound, e: React.MouseEvent) => void;
}

export const CompoundCard: React.FC<CompoundCardProps> = ({
  compound,
  onSelect,
  isBookmarked = false,
  onToggleBookmark,
  onSelectMedicine,
  onOpen3DViewer,
}) => {
  return (
    <div
      id={`compound-card-${compound.id}`}
      onClick={() => onSelect(compound)}
      className="group bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-2xs hover:shadow-md hover:border-emerald-400 dark:hover:border-emerald-500/60 transition-all duration-200 cursor-pointer flex flex-col justify-between"
    >
      <div>
        {/* Top Header Row */}
        <div className="p-4 pb-3 border-b border-slate-100 dark:border-slate-800/80 flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 flex-wrap mb-1">
              <span
                className={`text-[11px] font-bold px-2 py-0.5 rounded-md uppercase tracking-wider ${
                  compound.excipientOrApiStatus === 'API'
                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60'
                    : compound.excipientOrApiStatus === 'Excipient'
                    ? 'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300 border border-blue-200 dark:border-blue-800/60'
                    : 'bg-purple-100 text-purple-800 dark:bg-purple-950/60 dark:text-purple-300 border border-purple-200 dark:border-purple-800/60'
                }`}
              >
                {compound.excipientOrApiStatus || 'API'}
              </span>

              {compound.dataStatus === 'Verified' && (
                <span className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 flex items-center gap-1">
                  <ShieldCheck className="w-3 h-3 text-emerald-500" />
                  Verified
                </span>
              )}
            </div>

            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors truncate">
              {compound.preferredName}
            </h3>

            {compound.synonyms && compound.synonyms.length > 0 && (
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                Also: {compound.synonyms.slice(0, 2).join(', ')}
              </p>
            )}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {onOpen3DViewer && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpen3DViewer(compound, e);
                }}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 hover:border-emerald-300 dark:hover:border-emerald-600 transition"
                title="Open Interactive 3D Molecule Viewer"
                aria-label="Open 3D Molecule Viewer"
              >
                <Rotate3d className="w-4 h-4" />
              </button>
            )}

            {onToggleBookmark && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleBookmark(compound, e);
                }}
                className={`p-1.5 rounded-lg border transition ${
                  isBookmarked
                    ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 text-amber-600 dark:text-amber-400'
                    : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200'
                }`}
                title={isBookmarked ? 'Remove Bookmark' : 'Bookmark Compound'}
                aria-label="Bookmark compound"
              >
                <Bookmark className={`w-4 h-4 ${isBookmarked ? 'fill-current' : ''}`} />
              </button>
            )}
          </div>
        </div>

        {/* 2D Structure Preview Thumbnail with 3D overlay button */}
        <div className="relative p-3 bg-slate-50/50 dark:bg-slate-950/40 border-b border-slate-100 dark:border-slate-800 flex items-center justify-center group/preview">
          <div className="w-full max-w-[280px]">
            <ChemicalStructureViewer
              smiles={compound.smiles}
              compoundName={compound.preferredName}
              compact={true}
              interactive={false}
              className="border-0 shadow-none bg-transparent"
            />
          </div>

          {onOpen3DViewer && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpen3DViewer(compound, e);
              }}
              className="absolute top-2 right-2 opacity-0 group-hover/preview:opacity-100 group-hover:opacity-90 transition-opacity px-2 py-1 rounded-md bg-slate-900/80 hover:bg-slate-900 dark:bg-slate-800/90 dark:hover:bg-slate-700 text-white text-[11px] font-semibold backdrop-blur-xs flex items-center gap-1 shadow-sm"
              title="Explore 3D structure"
            >
              <Rotate3d className="w-3.5 h-3.5 text-emerald-400" />
              <span>3D Model</span>
            </button>
          )}
        </div>

        {/* Quick Chemical Attributes Grid */}
        <div className="p-4 space-y-2.5 text-xs">
          <div className="grid grid-cols-2 gap-2 bg-slate-50 dark:bg-slate-800/40 p-2.5 rounded-lg border border-slate-100 dark:border-slate-800">
            <div>
              <span className="text-[10px] text-slate-400 dark:text-slate-500 uppercase font-semibold block">
                Formula
              </span>
              <span className="font-mono font-bold text-slate-800 dark:text-slate-200">
                {compound.molecularFormula || 'N/A'}
              </span>
            </div>
            <div>
              <span className="text-[10px] text-slate-400 dark:text-slate-500 uppercase font-semibold block">
                Mol. Weight
              </span>
              <span className="font-mono font-bold text-slate-800 dark:text-slate-200">
                {compound.molecularWeight ? `${compound.molecularWeight.toFixed(2)} g/mol` : 'N/A'}
              </span>
            </div>
            {compound.casNumber && (
              <div>
                <span className="text-[10px] text-slate-400 dark:text-slate-500 uppercase font-semibold block">
                  CAS Number
                </span>
                <span className="font-mono text-slate-700 dark:text-slate-300">
                  {compound.casNumber}
                </span>
              </div>
            )}
            {compound.logP !== undefined && (
              <div>
                <span className="text-[10px] text-slate-400 dark:text-slate-500 uppercase font-semibold block">
                  LogP (XLogP3)
                </span>
                <span className="font-mono font-semibold text-slate-700 dark:text-slate-300">
                  {compound.logP}
                </span>
              </div>
            )}
          </div>

          {/* Chemical Class Tag */}
          <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
            <FlaskConical className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
            <span className="truncate font-medium">{compound.chemicalClass}</span>
          </div>

          {/* Associated Medicines Chips */}
          {compound.associatedMedicineNames && compound.associatedMedicineNames.length > 0 && (
            <div className="pt-1">
              <span className="text-[10px] text-slate-400 uppercase font-semibold block mb-1">
                Associated Medicines:
              </span>
              <div className="flex flex-wrap gap-1">
                {compound.associatedMedicineNames.slice(0, 2).map((medName, idx) => (
                  <span
                    key={idx}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300 text-[11px] font-medium border border-emerald-200/60 dark:border-emerald-800/40 truncate max-w-full"
                  >
                    <Pill className="w-2.5 h-2.5 shrink-0" />
                    <span className="truncate">{medName}</span>
                  </span>
                ))}
                {compound.associatedMedicineNames.length > 2 && (
                  <span className="text-[10px] text-slate-400 self-center">
                    +{compound.associatedMedicineNames.length - 2} more
                  </span>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Footer / CTA */}
      <div className="p-3 px-4 bg-slate-50/80 dark:bg-slate-800/60 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
        <span className="flex items-center gap-1">
          <Eye className="w-3.5 h-3.5" />
          {compound.views || 0} views
        </span>

        <span className="font-semibold text-emerald-600 dark:text-emerald-400 group-hover:translate-x-0.5 transition-transform flex items-center gap-1">
          View Profile & Properties
          <ExternalLink className="w-3.5 h-3.5" />
        </span>
      </div>
    </div>
  );
};
