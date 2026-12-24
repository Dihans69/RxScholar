import React, { useState, useEffect } from 'react';
import { ChemicalCompound } from '../../types';
import { dbService } from '../../services/dbService';
import { ChemicalStructureViewer } from '../compounds/ChemicalStructureViewer';
import {
  Atom,
  Plus,
  Edit2,
  Trash2,
  Search,
  Check,
  X,
  AlertCircle,
  ShieldCheck,
  ExternalLink,
  FlaskConical,
} from 'lucide-react';

interface CompoundManagerProps {
  readOnly?: boolean;
}

export const CompoundManager: React.FC<CompoundManagerProps> = ({ readOnly = false }) => {
  const [compounds, setCompounds] = useState<ChemicalCompound[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [editingCompound, setEditingCompound] = useState<Partial<ChemicalCompound> | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [notification, setNotification] = useState<string | null>(null);

  useEffect(() => {
    loadCompounds();
  }, []);

  const loadCompounds = async () => {
    setLoading(true);
    try {
      const data = await dbService.getCompounds();
      setCompounds(data);
    } catch (e) {
      console.warn('Error fetching compounds:', e);
    } finally {
      setLoading(false);
    }
  };

  const handleStartCreate = () => {
    setEditingCompound({
      id: `comp-${Date.now()}`,
      preferredName: '',
      synonyms: [],
      iupacName: '',
      casNumber: '',
      molecularFormula: '',
      molecularWeight: 0,
      chemicalClass: '',
      smiles: '',
      canonicalSmiles: '',
      inchi: '',
      inchiKey: '',
      physicalState: 'White crystalline solid',
      excipientOrApiStatus: 'API',
      dataStatus: 'Verified',
      references: [
        {
          source: 'PubChem Database',
          citation: 'National Center for Biotechnology Information (NCBI)',
          url: 'https://pubchem.ncbi.nlm.nih.gov',
        },
      ],
      lastVerifiedDate: new Date().toISOString().split('T')[0],
      views: 0,
    });
    setIsNew(true);
  };

  const handleStartEdit = (comp: ChemicalCompound) => {
    setEditingCompound({ ...comp });
    setIsNew(false);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCompound || !editingCompound.preferredName || !editingCompound.smiles) {
      alert('Please provide at least a Preferred Name and SMILES string.');
      return;
    }

    try {
      const payload = {
        ...editingCompound,
        updatedAt: new Date().toISOString(),
      } as ChemicalCompound;

      await dbService.saveCompound(payload);
      setNotification(`Successfully saved "${payload.preferredName}"`);
      setTimeout(() => setNotification(null), 3000);
      setEditingCompound(null);
      loadCompounds();
    } catch (err) {
      console.error('Error saving compound:', err);
      alert('Failed to save compound. Check console for details.');
    }
  };

  const handleDelete = async (id: string, name: string) => {
    if (window.confirm(`Are you sure you want to delete compound "${name}"? This action cannot be undone.`)) {
      try {
        await dbService.deleteCompound(id);
        setNotification(`Deleted compound "${name}"`);
        setTimeout(() => setNotification(null), 3000);
        loadCompounds();
      } catch (err) {
        console.error('Error deleting compound:', err);
      }
    }
  };

  const filtered = compounds.filter((c) => {
    const q = searchQuery.toLowerCase();
    return (
      c.preferredName.toLowerCase().includes(q) ||
      c.iupacName.toLowerCase().includes(q) ||
      (c.casNumber && c.casNumber.toLowerCase().includes(q)) ||
      (c.chemicalClass && c.chemicalClass.toLowerCase().includes(q))
    );
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Atom className="w-5 h-5 text-emerald-600" />
            Chemical & Pharmaceutical Compound Manager
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Create, verify, and maintain chemical monographs, 2D structure notations, and physicochemical data.
          </p>
        </div>

        {!readOnly && (
          <button
            onClick={handleStartCreate}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 transition shadow-xs"
          >
            <Plus className="w-4 h-4" />
            Add New Compound
          </button>
        )}
      </div>

      {notification && (
        <div className="p-3 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs font-semibold rounded-xl flex items-center gap-2">
          <Check className="w-4 h-4 text-emerald-600" />
          {notification}
        </div>
      )}

      {/* Editing Form Modal / Inline Box */}
      {editingCompound && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border-2 border-emerald-500/80 p-6 shadow-md space-y-5 animate-fade-in">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
              {isNew ? 'Create New Chemical Compound' : `Edit Compound: ${editingCompound.preferredName}`}
            </h3>
            <button
              onClick={() => setEditingCompound(null)}
              className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <form onSubmit={handleSave} className="space-y-4 text-xs">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">
                  Preferred Name *
                </label>
                <input
                  type="text"
                  required
                  value={editingCompound.preferredName || ''}
                  onChange={(e) => setEditingCompound({ ...editingCompound, preferredName: e.target.value })}
                  placeholder="e.g. Atorvastatin"
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 font-medium"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">
                  CAS Registry Number
                </label>
                <input
                  type="text"
                  value={editingCompound.casNumber || ''}
                  onChange={(e) => setEditingCompound({ ...editingCompound, casNumber: e.target.value })}
                  placeholder="e.g. 134523-00-5"
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 font-mono"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">
                  Role Status
                </label>
                <select
                  value={editingCompound.excipientOrApiStatus || 'API'}
                  onChange={(e) => setEditingCompound({ ...editingCompound, excipientOrApiStatus: e.target.value as any })}
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                >
                  <option value="API">Active Pharmaceutical Ingredient (API)</option>
                  <option value="Excipient">Pharmaceutical Excipient</option>
                  <option value="Both">Both (Dual Function)</option>
                </select>
              </div>
            </div>

            <div>
              <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">
                IUPAC Systematic Name *
              </label>
              <input
                type="text"
                required
                value={editingCompound.iupacName || ''}
                onChange={(e) => setEditingCompound({ ...editingCompound, iupacName: e.target.value })}
                placeholder="e.g. (3R,5R)-7-[2-(4-fluorophenyl)-3-phenyl-4-(phenylcarbamoyl)-5-propan-2-ylpyrrol-1-yl]-3,5-dihydroxyheptanoic acid"
                className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 font-mono"
              />
            </div>

            {/* SMILES Notation & Live 2D Structure Preview */}
            <div className="p-4 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-slate-200 dark:border-slate-700 space-y-3">
              <div className="flex items-center justify-between">
                <label className="font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                  <FlaskConical className="w-4 h-4 text-emerald-600" />
                  SMILES String & Live 2D Structure Validator *
                </label>
                <span className="text-[11px] text-slate-400">Validated via smiles-drawer</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
                <div className="space-y-3">
                  <div>
                    <label className="text-[11px] font-semibold text-slate-500 block mb-1">SMILES Notation</label>
                    <input
                      type="text"
                      required
                      value={editingCompound.smiles || ''}
                      onChange={(e) => setEditingCompound({ ...editingCompound, smiles: e.target.value, canonicalSmiles: e.target.value })}
                      placeholder="e.g. CC(C)C1=C(C(=C(N1CC[C@H](C[C@H](CC(=O)O)O)O)C2=CC=C(C=C2)F)C3=CC=CC=C3)C(=O)NC4=CC=CC=C4"
                      className="w-full px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 font-mono"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[11px] font-semibold text-slate-500 block mb-1">Molecular Formula</label>
                      <input
                        type="text"
                        value={editingCompound.molecularFormula || ''}
                        onChange={(e) => setEditingCompound({ ...editingCompound, molecularFormula: e.target.value })}
                        placeholder="e.g. C33H35FN2O5"
                        className="w-full px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-mono"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-slate-500 block mb-1">Molecular Weight (g/mol)</label>
                      <input
                        type="number"
                        step="0.01"
                        value={editingCompound.molecularWeight || 0}
                        onChange={(e) => setEditingCompound({ ...editingCompound, molecularWeight: parseFloat(e.target.value) || 0 })}
                        placeholder="e.g. 558.64"
                        className="w-full px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-mono"
                      />
                    </div>
                  </div>
                </div>

                {/* 2D Visual Preview */}
                <div className="flex items-center justify-center p-2 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700">
                  <ChemicalStructureViewer
                    smiles={editingCompound.smiles || 'CC(=O)NC1=CC=C(C=C1)O'}
                    compoundName={editingCompound.preferredName || 'Preview Structure'}
                    compact={true}
                    interactive={false}
                  />
                </div>
              </div>
            </div>

            {/* Physicochemical Properties */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="font-semibold text-slate-600 dark:text-slate-400 block mb-1">Chemical Class</label>
                <input
                  type="text"
                  value={editingCompound.chemicalClass || ''}
                  onChange={(e) => setEditingCompound({ ...editingCompound, chemicalClass: e.target.value })}
                  placeholder="e.g. HMG-CoA Reductase Inhibitor"
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                />
              </div>
              <div>
                <label className="font-semibold text-slate-600 dark:text-slate-400 block mb-1">LogP (Lipophilicity)</label>
                <input
                  type="number"
                  step="0.1"
                  value={editingCompound.logP ?? ''}
                  onChange={(e) => setEditingCompound({ ...editingCompound, logP: parseFloat(e.target.value) || undefined })}
                  placeholder="e.g. 5.7"
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono"
                />
              </div>
              <div>
                <label className="font-semibold text-slate-600 dark:text-slate-400 block mb-1">Topological Polar Surface Area (Å²)</label>
                <input
                  type="number"
                  step="0.1"
                  value={editingCompound.tpsa ?? ''}
                  onChange={(e) => setEditingCompound({ ...editingCompound, tpsa: parseFloat(e.target.value) || undefined })}
                  placeholder="e.g. 111.8"
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono"
                />
              </div>
            </div>

            {/* MoA & Target */}
            <div className="space-y-3">
              <div>
                <label className="font-semibold text-slate-600 dark:text-slate-400 block mb-1">Primary Biological Target</label>
                <input
                  type="text"
                  value={editingCompound.biologicalTarget || ''}
                  onChange={(e) => setEditingCompound({ ...editingCompound, biologicalTarget: e.target.value })}
                  placeholder="e.g. HMG-CoA Reductase (HMGCR)"
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-600 dark:text-slate-400 block mb-1">Mechanism of Action</label>
                <textarea
                  rows={3}
                  value={editingCompound.mechanismOfAction || ''}
                  onChange={(e) => setEditingCompound({ ...editingCompound, mechanismOfAction: e.target.value })}
                  placeholder="Describe enzymatic or receptor binding pharmacology..."
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setEditingCompound(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold hover:bg-slate-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-emerald-600 text-white font-bold hover:bg-emerald-700 shadow-xs"
              >
                Save Compound Monograph
              </button>
            </div>
          </form>
        </div>
      )}

      {/* List Table */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-2xs">
        {/* Search */}
        <div className="p-4 border-b border-slate-100 dark:border-slate-800">
          <div className="relative max-w-md">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search compounds in repository..."
              className="w-full pl-10 pr-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
            />
          </div>
        </div>

        {loading ? (
          <div className="p-8 text-center text-slate-500 text-xs">Loading compounds...</div>
        ) : filtered.length === 0 ? (
          <div className="p-8 text-center text-slate-500 text-xs">No compounds found matching search.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider text-[10px]">
                  <th className="p-3.5">Preferred Name</th>
                  <th className="p-3.5">Formula / MW</th>
                  <th className="p-3.5">Chemical Class</th>
                  <th className="p-3.5">Role</th>
                  <th className="p-3.5">CAS #</th>
                  <th className="p-3.5">Status</th>
                  <th className="p-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filtered.map((comp) => (
                  <tr key={comp.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                    <td className="p-3.5 font-bold text-slate-900 dark:text-slate-100">{comp.preferredName}</td>
                    <td className="p-3.5 font-mono text-slate-600 dark:text-slate-300">
                      {comp.molecularFormula} ({comp.molecularWeight?.toFixed(1)} g/mol)
                    </td>
                    <td className="p-3.5 text-slate-600 dark:text-slate-300">{comp.chemicalClass}</td>
                    <td className="p-3.5">
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                        {comp.excipientOrApiStatus || 'API'}
                      </span>
                    </td>
                    <td className="p-3.5 font-mono text-slate-500">{comp.casNumber || 'N/A'}</td>
                    <td className="p-3.5">
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-600">
                        <ShieldCheck className="w-3 h-3" />
                        {comp.dataStatus}
                      </span>
                    </td>
                    <td className="p-3.5 text-right">
                      {!readOnly ? (
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => handleStartEdit(comp)}
                            className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-emerald-600"
                            title="Edit Compound"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDelete(comp.id, comp.preferredName)}
                            className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-400 hover:text-rose-600"
                            title="Delete Compound"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <span className="text-[10px] font-semibold text-slate-400">Read-Only</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
