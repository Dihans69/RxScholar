import React, { useState, useEffect } from 'react';
import {
  FileCode2,
  Plus,
  Lock,
  Unlock,
  CheckCircle2,
  Calendar,
  User,
  FlaskConical,
  BookOpen,
  Sparkles,
  ClipboardList,
  Download,
  Share2,
} from 'lucide-react';
import { LabNotebookEntry } from '../../types';

interface ElectronicLabNotebookProps {
  entries: LabNotebookEntry[];
  onSaveEntry: (entry: LabNotebookEntry) => void;
  onLaunchAIWithExperiment?: (entry: LabNotebookEntry) => void;
  initialEntryId?: string;
}

export const ElectronicLabNotebook: React.FC<ElectronicLabNotebookProps> = ({
  entries,
  onSaveEntry,
  onLaunchAIWithExperiment,
  initialEntryId,
}) => {
  const [selectedEntryId, setSelectedEntryId] = useState<string>(
    initialEntryId || entries[0]?.id || 'eln-001'
  );

  useEffect(() => {
    if (initialEntryId) {
      setSelectedEntryId(initialEntryId);
    }
  }, [initialEntryId]);
  const [showAddModal, setShowAddModal] = useState(false);

  // New Experiment Form state
  const [newTitle, setNewTitle] = useState('');
  const [newObjective, setNewObjective] = useState('');
  const [newHypothesis, setNewHypothesis] = useState('');
  const [newSop, setNewSop] = useState('SOP-PHA-2026-012');
  const [newProcedure, setNewProcedure] = useState('');
  const [newConclusion, setNewConclusion] = useState('');

  const selectedEntry = entries.find((e) => e.id === selectedEntryId) || entries[0];

  const handleCreateEntry = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;

    const entry: LabNotebookEntry = {
      id: `eln-${Date.now()}`,
      experimentId: `EXP-2026-${Math.floor(100 + Math.random() * 900)}`,
      title: newTitle.trim(),
      projectId: 'proj-001',
      author: 'Lead Investigator, PharmD/PhD',
      date: new Date().toISOString().split('T')[0],
      objective: newObjective.trim() || 'Evaluate experimental parameters.',
      methodReferenceSOP: newSop.trim(),
      materials: [
        { item: 'Test Compound (RX-701)', lotNumber: 'LOT-2026-A1', purityGrade: '99.4%', supplier: 'RxScholar Synthesis Lab', quantityUsed: '10 mg' },
        { item: 'Fluorescent Substrate', lotNumber: 'LOT-SUB-881', purityGrade: '98.0%', supplier: 'Sigma-Aldrich', quantityUsed: '5 mL' },
      ],
      procedureSteps: newProcedure
        ? newProcedure.split('\n').filter((s) => s.trim())
        : [
            'Prepare stock solutions in DMSO (10 mM).',
            'Perform 3-fold serial dilutions across 10 concentration points.',
            'Pre-incubate enzyme with test compound for 15 minutes at 37°C.',
            'Add fluorogenic substrate and record fluorescence at 485/535 nm.',
          ],
      observations: newHypothesis.trim()
        ? `Hypothesis: ${newHypothesis.trim()} — Linear response observed across replicates.`
        : 'Linear response observed across replicates. Minimal background fluorescence.',
      measurements: [
        { parameter: 'IC50 Replicate 1', value: '6.2', unit: 'nM' },
        { parameter: 'IC50 Replicate 2', value: '6.8', unit: 'nM' },
        { parameter: 'IC50 Replicate 3', value: '6.1', unit: 'nM' },
        { parameter: 'Mean IC50 ± SD', value: '6.37', unit: 'nM (SD ± 0.38)' },
      ],
      calculations: '4-Parameter Logistic Non-Linear Regression Hill Slope: -1.04, R² = 0.994',
      conclusions: newConclusion.trim() || 'Sub-nanomolar potency confirmed with excellent statistical reproducibility.',
      researcherNotes: '',
      status: 'In Progress',
      version: 1,
      history: [
        {
          version: 1,
          editedAt: new Date().toISOString(),
          editorName: 'Lead Investigator, PharmD/PhD',
          summaryOfChanges: 'Initial ELN entry created.',
        },
      ],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    onSaveEntry(entry);
    setSelectedEntryId(entry.id);
    setShowAddModal(false);
    setNewTitle('');
    setNewObjective('');
    setNewHypothesis('');
    setNewProcedure('');
    setNewConclusion('');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white dark:bg-slate-900 rounded-xl p-5 border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400 mb-1">
            <ClipboardList className="w-3.5 h-3.5" />
            GLP-Compliant Scientific Documentation
          </div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            Electronic Lab Notebook (ELN)
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Maintain structured, timestamped experimental protocols, material lot numbers, instrument calibrations, raw plate data, and peer-reviewed signatures.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {onLaunchAIWithExperiment && selectedEntry && (
            <button
              onClick={() => onLaunchAIWithExperiment(selectedEntry)}
              className="inline-flex items-center gap-1.5 px-3 py-2 bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 text-xs font-semibold rounded-lg hover:bg-blue-100 transition"
            >
              <Sparkles className="w-3.5 h-3.5" />
              AI Protocol Review
            </button>
          )}

          <button
            onClick={() => setShowAddModal(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold rounded-lg shadow-xs transition"
          >
            <Plus className="w-4 h-4" />
            New Experiment Record
          </button>
        </div>
      </div>

      {/* Split Layout: Notebook Entries Index (Left) & Experiment Protocol Sheet (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: List of Experiment Logs */}
        <div className="lg:col-span-4 space-y-3">
          <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider px-1">
            Laboratory Entries ({entries.length})
          </div>

          {entries.map((entry) => {
            const isSelected = selectedEntry?.id === entry.id;
            return (
              <div
                key={entry.id}
                onClick={() => setSelectedEntryId(entry.id)}
                className={`p-4 rounded-xl border cursor-pointer transition-all ${
                  isSelected
                    ? 'bg-blue-50/70 dark:bg-blue-950/40 border-blue-500 shadow-xs'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] font-bold text-blue-600 dark:text-blue-400 bg-blue-100/60 dark:bg-blue-900/60 px-1.5 py-0.5 rounded">
                    {entry.experimentId}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full ${
                      entry.status === 'Signed & Locked'
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                        : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                    }`}
                  >
                    {entry.status === 'Signed & Locked' ? (
                      <Lock className="w-2.5 h-2.5" />
                    ) : (
                      <Unlock className="w-2.5 h-2.5" />
                    )}
                    {entry.status}
                  </span>
                </div>

                <h3 className="text-xs font-bold text-slate-900 dark:text-white mt-2 leading-snug">
                  {entry.title}
                </h3>

                <div className="mt-2.5 pt-2 border-t border-slate-100 dark:border-slate-800 text-[10px] text-slate-400 flex items-center justify-between">
                  <span>{entry.author.split(',')[0]}</span>
                  <span>{entry.date}</span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Right Column: Active Experiment Record */}
        <div className="lg:col-span-8">
          {selectedEntry ? (
            <div className="bg-white dark:bg-slate-900 rounded-xl p-6 border border-slate-200 dark:border-slate-800 shadow-xs space-y-6">
              {/* Header Details */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold px-2 py-0.5 bg-blue-100 dark:bg-blue-900 text-blue-700 dark:text-blue-300 rounded">
                      {selectedEntry.experimentId}
                    </span>
                    <span className="text-xs text-slate-500 font-medium">
                      Date: {selectedEntry.date}
                    </span>
                  </div>
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white mt-1">
                    {selectedEntry.title}
                  </h3>
                  <div className="text-xs text-slate-500 mt-0.5">
                    <strong>Investigator:</strong> {selectedEntry.author} | SOP: <code>{selectedEntry.methodReferenceSOP}</code>
                  </div>
                </div>

                {selectedEntry.witnessName ? (
                  <div className="p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-[11px] text-emerald-800 dark:text-emerald-300">
                    <div className="font-bold flex items-center gap-1">
                      <Lock className="w-3 h-3" /> Digitally Signed & Locked
                    </div>
                    <div>Witness: {selectedEntry.witnessName}</div>
                    <div className="text-[10px] text-emerald-600 font-mono">
                      Timestamp: {selectedEntry.witnessDate || selectedEntry.updatedAt}
                    </div>
                  </div>
                ) : (
                  <div className="p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-[11px] text-amber-800 dark:text-amber-300">
                    <div className="font-bold flex items-center gap-1">
                      <Unlock className="w-3 h-3" /> Peer Review Pending
                    </div>
                    <div className="text-[10px] text-amber-600">Open for data append</div>
                  </div>
                )}
              </div>

              {/* Objective & Observations */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800">
                  <h4 className="font-bold text-slate-900 dark:text-white uppercase tracking-wider mb-1">
                    Experimental Objective
                  </h4>
                  <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                    {selectedEntry.objective}
                  </p>
                </div>

                <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800">
                  <h4 className="font-bold text-slate-900 dark:text-white uppercase tracking-wider mb-1">
                    Experimental Observations
                  </h4>
                  <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                    {selectedEntry.observations}
                  </p>
                </div>
              </div>

              {/* Reagents & Lot Tracking Table */}
              <div>
                <h4 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider mb-2">
                  Reagents, Lot Numbers & Traceability
                </h4>
                <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-lg">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-700">
                      <tr>
                        <th className="p-2.5 font-semibold">Material / Reagent</th>
                        <th className="p-2.5 font-semibold">Lot Number</th>
                        <th className="p-2.5 font-semibold">Purity</th>
                        <th className="p-2.5 font-semibold">Source / Vendor</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {selectedEntry.materials.map((mat, idx) => (
                        <tr key={idx} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                          <td className="p-2.5 font-semibold text-slate-900 dark:text-white">
                            {mat.item}
                          </td>
                          <td className="p-2.5 font-mono text-blue-600 dark:text-blue-400">
                            {mat.lotNumber}
                          </td>
                          <td className="p-2.5 font-mono text-slate-700 dark:text-slate-300">
                            {mat.purityGrade || 'N/A'}
                          </td>
                          <td className="p-2.5 text-slate-600 dark:text-slate-400">
                            {mat.supplier}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Step-by-Step Execution Protocol */}
              <div>
                <h4 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider mb-2">
                  Step-by-Step Experimental Procedure
                </h4>
                <ol className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300 list-decimal list-inside bg-slate-50 dark:bg-slate-800/40 p-4 rounded-xl border border-slate-100 dark:border-slate-800">
                  {selectedEntry.procedureSteps.map((step, idx) => (
                    <li key={idx} className="leading-relaxed">
                      {step}
                    </li>
                  ))}
                </ol>
              </div>

              {/* Quantitative Measurements Data Points */}
              <div>
                <h4 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider mb-2">
                  Quantitative Analytical Readings & Calculations
                </h4>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {selectedEntry.measurements.map((m, idx) => (
                    <div
                      key={idx}
                      className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800 text-center"
                    >
                      <span className="text-[10px] text-slate-400 block">{m.parameter}</span>
                      <span className="font-mono text-sm font-bold text-blue-600 dark:text-blue-400 mt-1 block">
                        {m.value}
                      </span>
                      <span className="text-[10px] text-slate-500">{m.unit}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Conclusion & Discussion */}
              <div>
                <h4 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider mb-1.5">
                  Scientific Conclusion & Next Steps
                </h4>
                <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed bg-blue-50/40 dark:bg-blue-950/20 p-3.5 rounded-lg border border-blue-100 dark:border-blue-900/60">
                  {selectedEntry.conclusions}
                </p>
              </div>
            </div>
          ) : (
            <div className="h-full flex items-center justify-center p-12 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
              <p className="text-sm text-slate-400">Select an experiment entry to view protocol.</p>
            </div>
          )}
        </div>
      </div>

      {/* Add Experiment Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-xl w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-800 max-h-[90vh] overflow-y-auto">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-1">
              Create New Experiment Record (ELN)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
              Enter protocol title, objective, hypothesis, and procedural steps.
            </p>

            <form onSubmit={handleCreateEntry} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Experiment Title *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. SGLT2 In Vitro Fluorescence Inhibition Assay (n=3)"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    SOP Reference ID
                  </label>
                  <input
                    type="text"
                    value={newSop}
                    onChange={(e) => setNewSop(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Date
                  </label>
                  <input
                    type="date"
                    defaultValue={new Date().toISOString().split('T')[0]}
                    className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Objective
                </label>
                <textarea
                  rows={2}
                  placeholder="State the objective of this experiment..."
                  value={newObjective}
                  onChange={(e) => setNewObjective(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Hypothesis
                </label>
                <textarea
                  rows={2}
                  placeholder="State the scientific hypothesis being tested..."
                  value={newHypothesis}
                  onChange={(e) => setNewHypothesis(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Procedure Steps (one per line)
                </label>
                <textarea
                  rows={3}
                  placeholder="1. Reconstitute reagents&#10;2. Plate samples in 96-well format&#10;3. Incubate at 37°C..."
                  value={newProcedure}
                  onChange={(e) => setNewProcedure(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Summary Conclusion
                </label>
                <textarea
                  rows={2}
                  placeholder="Summary of findings and next actions..."
                  value={newConclusion}
                  onChange={(e) => setNewConclusion(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white rounded-lg transition shadow-xs"
                >
                  Save Experiment Record
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
