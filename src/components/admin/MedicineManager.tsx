import React, { useState, useEffect } from 'react';
import { MedicineProduct, ChemicalCompound } from '../../types';
import { dbService } from '../../services/dbService';
import {
  Pill,
  Plus,
  Edit2,
  Trash2,
  Search,
  Check,
  X,
  AlertCircle,
  ShieldCheck,
  Atom,
} from 'lucide-react';

interface MedicineManagerProps {
  readOnly?: boolean;
}

export const MedicineManager: React.FC<MedicineManagerProps> = ({ readOnly = false }) => {
  const [medicines, setMedicines] = useState<MedicineProduct[]>([]);
  const [compounds, setCompounds] = useState<ChemicalCompound[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [editingMedicine, setEditingMedicine] = useState<Partial<MedicineProduct> | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [notification, setNotification] = useState<string | null>(null);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const [medList, compList] = await Promise.all([
        dbService.getMedicines(),
        dbService.getCompounds(),
      ]);
      setMedicines(medList);
      setCompounds(compList);
    } catch (e) {
      console.warn('Error fetching medicines:', e);
    } finally {
      setLoading(false);
    }
  };

  const handleStartCreate = () => {
    setEditingMedicine({
      id: `med-${Date.now()}`,
      genericName: '',
      brandNames: [],
      activeIngredients: [
        {
          compoundName: '',
          strength: '10 mg',
        },
      ],
      associatedCompoundIds: [],
      drugClass: '',
      therapeuticClass: '',
      prescriptionStatus: 'Rx Only',
      atcCode: '',
      dosageForms: [
        {
          form: 'Film-Coated Tablet',
          routes: ['Oral'],
          strengths: ['10 mg', '20 mg', '40 mg'],
        },
      ],
      routesOfAdministration: ['Oral'],
      approvedIndications: [],
      contraindications: [],
      warningsAndPrecautions: [],
      adverseEffects: {
        common: [],
        serious: [],
      },
      drugInteractions: [],
      dataStatus: 'Verified',
      references: [
        {
          source: 'FDA DailyMed / Package Label',
          citation: 'U.S. Food and Drug Administration',
          url: 'https://dailymed.nlm.nih.gov',
        },
      ],
      lastVerifiedDate: new Date().toISOString().split('T')[0],
      views: 0,
    });
    setIsNew(true);
  };

  const handleStartEdit = (med: MedicineProduct) => {
    setEditingMedicine({ ...med });
    setIsNew(false);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMedicine || !editingMedicine.genericName) {
      alert('Please provide at least a Generic Name.');
      return;
    }

    try {
      const payload = {
        ...editingMedicine,
        updatedAt: new Date().toISOString(),
      } as MedicineProduct;

      await dbService.saveMedicine(payload);
      setNotification(`Successfully saved "${payload.genericName}"`);
      setTimeout(() => setNotification(null), 3000);
      setEditingMedicine(null);
      loadData();
    } catch (err) {
      console.error('Error saving medicine:', err);
      alert('Failed to save medicine.');
    }
  };

  const handleDelete = async (id: string, name: string) => {
    if (window.confirm(`Are you sure you want to delete medicine "${name}"?`)) {
      try {
        await dbService.deleteMedicine(id);
        setNotification(`Deleted medicine "${name}"`);
        setTimeout(() => setNotification(null), 3000);
        loadData();
      } catch (err) {
        console.error('Error deleting medicine:', err);
      }
    }
  };

  const filtered = medicines.filter((m) => {
    const q = searchQuery.toLowerCase();
    return (
      m.genericName.toLowerCase().includes(q) ||
      (m.brandNames && m.brandNames.some((b) => b.toLowerCase().includes(q))) ||
      (m.drugClass && m.drugClass.toLowerCase().includes(q)) ||
      (m.atcCode && m.atcCode.toLowerCase().includes(q))
    );
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Pill className="w-5 h-5 text-blue-600" />
            Medicine & Pharmaceutical Product Manager
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Manage comprehensive clinical product monographs, dosage forms, DDI tables, and compound linkages.
          </p>
        </div>

        {!readOnly && (
          <button
            onClick={handleStartCreate}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold hover:bg-blue-700 transition shadow-xs"
          >
            <Plus className="w-4 h-4" />
            Add New Medicine
          </button>
        )}
      </div>

      {notification && (
        <div className="p-3 bg-blue-50 dark:bg-blue-950/50 border border-blue-300 dark:border-blue-800 text-blue-800 dark:text-blue-200 text-xs font-semibold rounded-xl flex items-center gap-2">
          <Check className="w-4 h-4 text-blue-600" />
          {notification}
        </div>
      )}

      {/* Editing Form */}
      {editingMedicine && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border-2 border-blue-500/80 p-6 shadow-md space-y-5 animate-fade-in">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
              {isNew ? 'Create New Medicine Product' : `Edit Medicine: ${editingMedicine.genericName}`}
            </h3>
            <button
              onClick={() => setEditingMedicine(null)}
              className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <form onSubmit={handleSave} className="space-y-4 text-xs">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">
                  Generic Nonproprietary Name *
                </label>
                <input
                  type="text"
                  required
                  value={editingMedicine.genericName || ''}
                  onChange={(e) => setEditingMedicine({ ...editingMedicine, genericName: e.target.value })}
                  placeholder="e.g. Atorvastatin Calcium"
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 font-medium"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">
                  Brand Names (comma separated)
                </label>
                <input
                  type="text"
                  value={editingMedicine.brandNames?.join(', ') || ''}
                  onChange={(e) =>
                    setEditingMedicine({
                      ...editingMedicine,
                      brandNames: e.target.value.split(',').map((s) => s.trim()).filter(Boolean),
                    })
                  }
                  placeholder="e.g. Lipitor, Torvast, Sortis"
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">
                  Prescription Status
                </label>
                <select
                  value={editingMedicine.prescriptionStatus || 'Rx Only'}
                  onChange={(e) => setEditingMedicine({ ...editingMedicine, prescriptionStatus: e.target.value as any })}
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                >
                  <option value="Rx Only">Prescription Only (Rx Only)</option>
                  <option value="OTC">Over-the-Counter (OTC)</option>
                  <option value="Controlled Substance">Controlled Substance</option>
                  <option value="Behind-the-Counter">Behind-the-Counter</option>
                </select>
              </div>
            </div>

            {/* Classification & ATC */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="font-semibold text-slate-600 dark:text-slate-400 block mb-1">Drug Class</label>
                <input
                  type="text"
                  value={editingMedicine.drugClass || ''}
                  onChange={(e) => setEditingMedicine({ ...editingMedicine, drugClass: e.target.value })}
                  placeholder="e.g. HMG-CoA Reductase Inhibitor (Statin)"
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                />
              </div>
              <div>
                <label className="font-semibold text-slate-600 dark:text-slate-400 block mb-1">Therapeutic Class</label>
                <input
                  type="text"
                  value={editingMedicine.therapeuticClass || ''}
                  onChange={(e) => setEditingMedicine({ ...editingMedicine, therapeuticClass: e.target.value })}
                  placeholder="e.g. Cardiovascular Agent / Antihyperlipidemic"
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                />
              </div>
              <div>
                <label className="font-semibold text-slate-600 dark:text-slate-400 block mb-1">WHO ATC Code</label>
                <input
                  type="text"
                  value={editingMedicine.atcCode || ''}
                  onChange={(e) => setEditingMedicine({ ...editingMedicine, atcCode: e.target.value })}
                  placeholder="e.g. C10AA05"
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono"
                />
              </div>
            </div>

            {/* Active Ingredients & Compound Linkage */}
            <div className="p-4 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-slate-200 dark:border-slate-700 space-y-3">
              <label className="font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                <Atom className="w-4 h-4 text-emerald-600" />
                Active Chemical Compounds Linkage
              </label>

              <div className="space-y-2">
                {editingMedicine.activeIngredients?.map((ing, idx) => (
                  <div key={idx} className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input
                      type="text"
                      placeholder="Compound Name (e.g. Atorvastatin)"
                      value={ing.compoundName}
                      onChange={(e) => {
                        const next = [...(editingMedicine.activeIngredients || [])];
                        next[idx].compoundName = e.target.value;
                        setEditingMedicine({ ...editingMedicine, activeIngredients: next });
                      }}
                      className="px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-medium"
                    />
                    <input
                      type="text"
                      placeholder="Strength (e.g. 10 mg, 20 mg)"
                      value={ing.strength}
                      onChange={(e) => {
                        const next = [...(editingMedicine.activeIngredients || [])];
                        next[idx].strength = e.target.value;
                        setEditingMedicine({ ...editingMedicine, activeIngredients: next });
                      }}
                      className="px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
                    />
                    <select
                      value={ing.compoundId || ''}
                      onChange={(e) => {
                        const next = [...(editingMedicine.activeIngredients || [])];
                        next[idx].compoundId = e.target.value;
                        const ids = next.map((a) => a.compoundId).filter(Boolean) as string[];
                        setEditingMedicine({
                          ...editingMedicine,
                          activeIngredients: next,
                          associatedCompoundIds: ids,
                        });
                      }}
                      className="px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
                    >
                      <option value="">-- Link to Compound Database --</option>
                      {compounds.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.preferredName} ({c.chemicalClass})
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            </div>

            {/* Mechanism of Action */}
            <div>
              <label className="font-semibold text-slate-600 dark:text-slate-400 block mb-1">Mechanism of Action (MoA)</label>
              <textarea
                rows={3}
                value={editingMedicine.mechanismOfAction || ''}
                onChange={(e) => setEditingMedicine({ ...editingMedicine, mechanismOfAction: e.target.value })}
                placeholder="Explain the cellular/receptor mechanism of action..."
                className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
              />
            </div>

            {/* Black Box Warning */}
            <div>
              <label className="font-semibold text-rose-600 dark:text-rose-400 block mb-1">
                FDA Black Box Warning (leave blank if none)
              </label>
              <textarea
                rows={2}
                value={editingMedicine.blackBoxWarning || ''}
                onChange={(e) => setEditingMedicine({ ...editingMedicine, blackBoxWarning: e.target.value })}
                placeholder="Specific high-severity black box warning text..."
                className="w-full px-3 py-2 rounded-lg bg-rose-50/50 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-900 text-rose-900 dark:text-rose-100"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setEditingMedicine(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold hover:bg-slate-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-blue-600 text-white font-bold hover:bg-blue-700 shadow-xs"
              >
                Save Medicine Monograph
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
              placeholder="Search medicines in repository..."
              className="w-full pl-10 pr-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
            />
          </div>
        </div>

        {loading ? (
          <div className="p-8 text-center text-slate-500 text-xs">Loading medicines...</div>
        ) : filtered.length === 0 ? (
          <div className="p-8 text-center text-slate-500 text-xs">No medicines found matching search.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider text-[10px]">
                  <th className="p-3.5">Generic Name</th>
                  <th className="p-3.5">Brand Names</th>
                  <th className="p-3.5">Drug Class</th>
                  <th className="p-3.5">Status</th>
                  <th className="p-3.5">ATC Code</th>
                  <th className="p-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filtered.map((med) => (
                  <tr key={med.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                    <td className="p-3.5 font-bold text-slate-900 dark:text-slate-100">{med.genericName}</td>
                    <td className="p-3.5 text-slate-600 dark:text-slate-300">{med.brandNames?.join(', ')}</td>
                    <td className="p-3.5 text-slate-600 dark:text-slate-300">{med.drugClass}</td>
                    <td className="p-3.5">
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300">
                        {med.prescriptionStatus}
                      </span>
                    </td>
                    <td className="p-3.5 font-mono text-slate-500">{med.atcCode || 'N/A'}</td>
                    <td className="p-3.5 text-right">
                      {!readOnly ? (
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => handleStartEdit(med)}
                            className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-blue-600"
                            title="Edit Medicine"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDelete(med.id, med.genericName)}
                            className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-400 hover:text-rose-600"
                            title="Delete Medicine"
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
