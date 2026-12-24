import React, { useState } from 'react';
import { getAllMaterials, getMaterialsByCategory } from '../../data/materialsDatabase';
import { MaterialRecord, MaterialCategory, EquipmentItem3D } from '../../types/equipment3d';
import {
  X,
  Search,
  Sparkles,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  BookOpen,
  Filter,
  ExternalLink,
} from 'lucide-react';

interface MaterialExplorerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectEquipmentWithMaterial?: (equipmentName: string) => void;
  onSelectEquipment?: (equipmentId: string) => void;
  initialSelectedMaterialId?: string;
  initialMaterialId?: string;
  allEquipment?: EquipmentItem3D[];
}

export const MaterialExplorerModal: React.FC<MaterialExplorerModalProps> = ({
  isOpen,
  onClose,
  onSelectEquipmentWithMaterial,
  onSelectEquipment,
  initialSelectedMaterialId,
  initialMaterialId,
  allEquipment,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<MaterialCategory | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const allMaterials = getAllMaterials() || [];
  const effectiveInitialId = initialSelectedMaterialId || initialMaterialId;
  const [selectedMaterial, setSelectedMaterial] = useState<MaterialRecord | null>(() => {
    if (effectiveInitialId && allMaterials.length > 0) {
      const found = allMaterials.find((m) => m.id === effectiveInitialId);
      if (found) return found;
    }
    return allMaterials.length > 0 ? allMaterials[0] : null;
  });

  if (!isOpen) return null;

  const filteredMaterials = allMaterials.filter((mat) => {
    const matchesCategory = selectedCategory === 'all' || mat.type === selectedCategory;
    const matchesSearch =
      mat.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      mat.typicalPharmaUse.toLowerCase().includes(searchQuery.toLowerCase()) ||
      mat.pharmaContactCompliance.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  const categoryBadges: { id: MaterialCategory | 'all'; label: string; count: number }[] = [
    { id: 'all', label: 'All Materials', count: allMaterials.length },
    { id: 'metal', label: 'Stainless Steels & Alloys', count: getMaterialsByCategory('metal').length },
    { id: 'glass', label: 'Borosilicate Glass', count: getMaterialsByCategory('glass').length },
    { id: 'polymer', label: 'Fluoropolymers & PEEK', count: getMaterialsByCategory('polymer').length },
    { id: 'elastomer', label: 'USP Class VI Elastomers', count: getMaterialsByCategory('elastomer').length },
    { id: 'ceramic', label: 'Technical Ceramics', count: getMaterialsByCategory('ceramic').length },
  ];

  return (
    <div
      id="material-explorer-modal"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-200"
    >
      <div className="relative w-full max-w-5xl max-h-[92vh] bg-slate-900 border border-slate-700/80 rounded-3xl shadow-2xl flex flex-col overflow-hidden">
        {/* MODAL HEADER */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-slate-950/50">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-400">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-100 flex items-center gap-2">
                Pharmaceutical Materials of Construction (MOC) Database
              </h2>
              <p className="text-xs text-slate-400">
                Standards-based engineering compendium: Metallurgy, fluoropolymers, USP Class VI elastomers, and borosilicate glass.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* SCIENTIFIC INTEGRITY BANNER */}
        <div className="px-6 py-2 bg-amber-500/10 border-b border-amber-500/20 flex items-center justify-between text-xs text-amber-300">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-amber-400 shrink-0" />
            <span>
              Verified Technical Compendium: Complying with FDA 21 CFR §211.65, ASME BPE-2022 Part MM/SG, and USP &lt;660&gt;/&lt;88&gt;.
            </span>
          </div>
          <span className="text-[10px] font-mono uppercase bg-amber-400/20 px-2 py-0.5 rounded-md text-amber-200">
            Validated Reference
          </span>
        </div>

        {/* SEARCH & CATEGORY FILTER DOCK */}
        <div className="px-6 py-3 border-b border-slate-800 bg-slate-900/80 flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[240px]">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search by alloy, polymer, compliance standard, or application..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-amber-500 transition-colors"
            />
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto">
            <Filter className="w-3.5 h-3.5 text-slate-500 mr-1" />
            {categoryBadges.map((cat) => (
              <button
                key={cat.id}
                onClick={() => setSelectedCategory(cat.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap transition-all ${
                  selectedCategory === cat.id
                    ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40 shadow-sm'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
                }`}
              >
                {cat.label} ({cat.count})
              </button>
            ))}
          </div>
        </div>

        {/* MODAL BODY (TWO COLUMN: LIST & DETAILS) */}
        <div className="flex-1 min-h-0 flex flex-col md:flex-row overflow-hidden">
          {/* LEFT LIST */}
          <div className="w-full md:w-80 border-r border-slate-800 overflow-y-auto p-3 space-y-2 shrink-0 bg-slate-950/40">
            {filteredMaterials.map((mat) => {
              const isSelected = selectedMaterial?.id === mat.id;
              return (
                <button
                  key={mat.id}
                  onClick={() => setSelectedMaterial(mat)}
                  className={`w-full text-left p-3 rounded-2xl border transition-all ${
                    isSelected
                      ? 'bg-amber-500/15 border-amber-500/50 shadow-md'
                      : 'bg-slate-900/60 border-slate-800/80 hover:bg-slate-800/60 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span
                      className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md ${
                        mat.type === 'metal'
                          ? 'bg-slate-800 text-slate-300'
                          : mat.type === 'glass'
                          ? 'bg-sky-500/20 text-sky-300'
                          : mat.type === 'polymer'
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : mat.type === 'elastomer'
                          ? 'bg-amber-500/20 text-amber-300'
                          : 'bg-purple-500/20 text-purple-300'
                      }`}
                    >
                      {mat.type}
                    </span>
                    <span className="text-[10px] font-mono text-slate-500">
                      {mat.commonEquipment.length} machines
                    </span>
                  </div>
                  <h4 className="text-xs font-bold text-slate-100 line-clamp-1">{mat.name}</h4>
                  <p className="text-[11px] text-slate-400 line-clamp-2 mt-1 leading-snug">
                    {mat.typicalPharmaUse}
                  </p>
                </button>
              );
            })}
          </div>

          {/* RIGHT DETAIL VIEW */}
          <div className="flex-1 overflow-y-auto p-6 space-y-5 bg-slate-900/60">
            {selectedMaterial ? (
              <div className="space-y-5">
                {/* TITLE & BADGES */}
                <div>
                  <div className="flex flex-wrap items-center gap-2 mb-1.5">
                    <span className="text-xs uppercase font-bold px-2.5 py-0.5 rounded-lg bg-amber-500/20 text-amber-300 border border-amber-500/30">
                      {selectedMaterial.type}
                    </span>
                    <span className="text-xs font-semibold px-2.5 py-0.5 rounded-lg bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                      {selectedMaterial.pharmaContactCompliance}
                    </span>
                  </div>
                  <h3 className="text-xl font-bold text-slate-100">{selectedMaterial.name}</h3>
                </div>

                {/* PRIMARY PHARMA ROLE */}
                <div className="bg-slate-950/70 p-4 rounded-2xl border border-slate-800 space-y-1.5">
                  <h4 className="text-xs font-bold text-amber-400 uppercase tracking-wider">
                    Typical Pharmaceutical Application
                  </h4>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    {selectedMaterial.typicalPharmaUse}
                  </p>
                </div>

                {/* MATERIAL ATTRIBUTES GRID */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                  <div className="bg-slate-950/50 p-3.5 rounded-2xl border border-slate-800/90 space-y-1">
                    <span className="font-semibold text-slate-400">Physical & Mechanical Properties</span>
                    <p className="text-slate-200 text-[11px] leading-relaxed">
                      {selectedMaterial.physicalProperties}
                    </p>
                  </div>

                  <div className="bg-slate-950/50 p-3.5 rounded-2xl border border-slate-800/90 space-y-1">
                    <span className="font-semibold text-slate-400">Chemical & Solvent Resistance</span>
                    <p className="text-slate-200 text-[11px] leading-relaxed">
                      {selectedMaterial.chemicalResistance}
                    </p>
                  </div>

                  <div className="bg-slate-950/50 p-3.5 rounded-2xl border border-slate-800/90 space-y-1">
                    <span className="font-semibold text-slate-400">Corrosion & Pitting Resistance</span>
                    <p className="text-slate-200 text-[11px] leading-relaxed">
                      {selectedMaterial.corrosionResistance}
                    </p>
                  </div>

                  <div className="bg-slate-950/50 p-3.5 rounded-2xl border border-slate-800/90 space-y-1">
                    <span className="font-semibold text-slate-400">Thermal Service Range (CIP/SIP)</span>
                    <p className="text-slate-200 text-[11px] leading-relaxed">
                      {selectedMaterial.temperatureResistance}
                    </p>
                  </div>

                  <div className="bg-slate-950/50 p-3.5 rounded-2xl border border-slate-800/90 space-y-1 md:col-span-2">
                    <span className="font-semibold text-slate-400">Hygienic Cleanability & Validation</span>
                    <p className="text-slate-200 text-[11px] leading-relaxed">
                      {selectedMaterial.cleanability}
                    </p>
                  </div>
                </div>

                {/* PROS & CONS */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                  <div className="bg-emerald-950/15 p-4 rounded-2xl border border-emerald-800/30 space-y-2">
                    <h5 className="font-bold text-emerald-400 flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4" />
                      Engineering Advantages
                    </h5>
                    <ul className="space-y-1.5 text-[11px] text-emerald-200/90">
                      {selectedMaterial.advantages.map((adv, idx) => (
                        <li key={idx} className="flex items-start gap-1.5">
                          <span className="text-emerald-500 font-bold">•</span>
                          <span>{adv}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="bg-rose-950/15 p-4 rounded-2xl border border-rose-800/30 space-y-2">
                    <h5 className="font-bold text-rose-400 flex items-center gap-1.5">
                      <AlertCircle className="w-4 h-4" />
                      Engineering Limitations
                    </h5>
                    <ul className="space-y-1.5 text-[11px] text-rose-200/90">
                      {selectedMaterial.limitations.map((lim, idx) => (
                        <li key={idx} className="flex items-start gap-1.5">
                          <span className="text-rose-500 font-bold">•</span>
                          <span>{lim}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                {/* COMMON EQUIPMENT IN 3D LABORATORY */}
                <div className="space-y-2">
                  <h4 className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                    <ExternalLink className="w-3.5 h-3.5 text-sky-400" />
                    Utilized in 3D Pharmaceutical Laboratory Equipment
                  </h4>
                  <div className="flex flex-wrap gap-2">
                    {selectedMaterial.commonEquipment.map((eqName, idx) => (
                      <button
                        key={idx}
                        onClick={() => {
                          if (onSelectEquipment) {
                            const matched = (allEquipment || []).find((e) =>
                              e.name.toLowerCase().includes(eqName.toLowerCase()) ||
                              eqName.toLowerCase().includes(e.name.toLowerCase())
                            );
                            if (matched) {
                              onSelectEquipment(matched.id);
                            } else {
                              onSelectEquipment(eqName);
                            }
                            onClose();
                          } else if (onSelectEquipmentWithMaterial) {
                            onSelectEquipmentWithMaterial(eqName);
                            onClose();
                          }
                        }}
                        className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-sky-300 text-xs font-medium flex items-center gap-1.5 border border-slate-700/60 transition-colors"
                      >
                        <span>{eqName}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* REGULATORY & TECHNICAL REFERENCES */}
                <div className="pt-3 border-t border-slate-800 space-y-1.5 text-[11px] text-slate-400">
                  <div className="flex items-center gap-1.5 text-slate-300 font-semibold">
                    <BookOpen className="w-3.5 h-3.5 text-amber-400" />
                    <span>Regulatory & Compendial Sources</span>
                  </div>
                  <div className="space-y-1 pl-5">
                    {selectedMaterial.references.map((ref, idx) => (
                      <p key={idx} className="text-slate-400 font-mono text-[10px]">
                        • {ref}
                      </p>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="h-full flex items-center justify-center text-slate-500 text-xs">
                Select a material to inspect engineering specifications.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
