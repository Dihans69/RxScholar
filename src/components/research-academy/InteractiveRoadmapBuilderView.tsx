import React, { useMemo, useState } from 'react';
import type {
  AcademyRoadmapStepTemplate,
  AcademySavedRoadmap,
  ResearchTypeTrack,
} from '../../types/researchAcademy';
import {
  CheckCircle2,
  Compass,
  Plus,
  Save,
  Trash2,
  AlertTriangle,
  ExternalLink,
} from 'lucide-react';

interface InteractiveRoadmapBuilderViewProps {
  templateSteps: AcademyRoadmapStepTemplate[];
  savedRoadmaps: AcademySavedRoadmap[];
  onSaveRoadmap: (
    payload: Partial<AcademySavedRoadmap> & { title: string; researchType: ResearchTypeTrack }
  ) => Promise<void>;
  onDeleteRoadmap: (roadmapId: string) => Promise<void>;
  onNavigateTool?: (toolId: string) => void;
}

const TRACK_LABELS: Array<{ id: ResearchTypeTrack; label: string }> = [
  { id: 'formulation', label: 'Formulation & Drug Delivery' },
  { id: 'analytical', label: 'Analytical Method Validation' },
  { id: 'computational', label: 'Molecular Docking / In Silico' },
  { id: 'systematic-review', label: 'Systematic Review & PRISMA' },
  { id: 'preclinical-clinical', label: 'Preclinical & Clinical' },
];

export const InteractiveRoadmapBuilderView: React.FC<InteractiveRoadmapBuilderViewProps> = ({
  templateSteps,
  savedRoadmaps,
  onSaveRoadmap,
  onDeleteRoadmap,
  onNavigateTool,
}) => {
  const [selectedRoadmapId, setSelectedRoadmapId] = useState<string>(savedRoadmaps[0]?.id || 'draft-new');
  const [title, setTitle] = useState<string>(
    savedRoadmaps[0]?.title || 'My M.Pharm / PhD Research Protocol Roadmap'
  );
  const [researchType, setResearchType] = useState<ResearchTypeTrack>(
    savedRoadmaps[0]?.researchType || 'formulation'
  );
  const [completedStepIds, setCompletedStepIds] = useState<string[]>(
    savedRoadmaps[0]?.completedStepIds || []
  );
  const [stepNotes, setStepNotes] = useState<Record<string, string>>(savedRoadmaps[0]?.stepNotes || {});
  const [customSteps, setCustomSteps] = useState<AcademySavedRoadmap['customSteps']>(
    savedRoadmaps[0]?.customSteps || []
  );
  const [newCustomTitle, setNewCustomTitle] = useState('');
  const [activeStepId, setActiveStepId] = useState<string>(templateSteps[0]?.id || '');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadRoadmap = (rm: AcademySavedRoadmap) => {
    setSelectedRoadmapId(rm.id);
    setTitle(rm.title);
    setResearchType(rm.researchType);
    setCompletedStepIds(rm.completedStepIds || []);
    setStepNotes(rm.stepNotes || {});
    setCustomSteps(rm.customSteps || []);
    setFeedback(null);
  };

  const handleStartBlank = () => {
    setSelectedRoadmapId('draft-new');
    setTitle('New Pharmaceutical Research Roadmap');
    setCompletedStepIds([]);
    setStepNotes({});
    setCustomSteps([]);
    setFeedback(null);
  };

  const toggleStep = (stepId: string) => {
    setCompletedStepIds((prev) =>
      prev.includes(stepId) ? prev.filter((id) => id !== stepId) : [...prev, stepId]
    );
  };

  const handleAddCustomStep = () => {
    const clean = newCustomTitle.trim();
    if (!clean) return;
    setCustomSteps((prev) => [
      ...prev,
      { id: `custom-${Date.now()}`, title: clean, notes: '', completed: false },
    ]);
    setNewCustomTitle('');
  };

  const handleSave = async () => {
    setSaving(true);
    setFeedback(null);
    try {
      await onSaveRoadmap({
        id: selectedRoadmapId === 'draft-new' ? undefined : selectedRoadmapId,
        title,
        researchType,
        discipline: TRACK_LABELS.find((t) => t.id === researchType)?.label || 'Pharmaceutical Research',
        completedStepIds,
        stepNotes,
        customSteps,
      });
      setFeedback('Roadmap saved cleanly to your RxScholar Academy profile.');
    } catch (err: any) {
      setFeedback(err?.message || 'Failed to save roadmap.');
    } finally {
      setSaving(false);
    }
  };

  const totalItems = templateSteps.length + customSteps.length;
  const completedCount =
    completedStepIds.length + customSteps.filter((c) => c.completed).length;
  const completionPct = totalItems > 0 ? Math.round((completedCount / totalItems) * 100) : 0;

  const activeStep = useMemo(
    () => templateSteps.find((s) => s.id === activeStepId) || templateSteps[0],
    [templateSteps, activeStepId]
  );

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold font-serif text-slate-900 dark:text-white flex items-center gap-2">
              <Compass className="w-5 h-5 text-teal-600 dark:text-teal-400" />
              <span>Interactive 17-Step Adaptive Research Roadmap</span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Guidance adapts to your research track. Track milestones, attach notes, add custom deliverables, and save multiple roadmaps.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleStartBlank}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Roadmap</span>
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold flex items-center gap-1.5"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{saving ? 'Saving...' : 'Save Roadmap'}</span>
            </button>
          </div>
        </div>

        {/* Saved Roadmaps Picker & Track Switcher */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div>
            <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
              Roadmap Title
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
              Research Type Track
            </label>
            <select
              value={researchType}
              onChange={(e) => setResearchType(e.target.value as ResearchTypeTrack)}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
            >
              {TRACK_LABELS.map((tr) => (
                <option key={tr.id} value={tr.id}>
                  {tr.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
              Saved Roadmaps ({savedRoadmaps.length})
            </label>
            <div className="flex items-center gap-2">
              <select
                value={selectedRoadmapId}
                onChange={(e) => {
                  const found = savedRoadmaps.find((r) => r.id === e.target.value);
                  if (found) loadRoadmap(found);
                }}
                className="flex-1 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
              >
                <option value="draft-new">-- Unsaved Draft --</option>
                {savedRoadmaps.map((rm) => (
                  <option key={rm.id} value={rm.id}>
                    {rm.title} ({rm.completedStepIds.length}/17)
                  </option>
                ))}
              </select>
              {selectedRoadmapId !== 'draft-new' && (
                <button
                  type="button"
                  onClick={() => onDeleteRoadmap(selectedRoadmapId).then(handleStartBlank)}
                  aria-label="Delete Saved Roadmap"
                  className="p-2 rounded-xl border border-rose-200 dark:border-rose-900 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Completion Bar */}
        <div className="space-y-1">
          <div className="flex items-center justify-between text-xs font-semibold tabular-nums">
            <span className="text-slate-600 dark:text-slate-300">
              Roadmap Progress: {completedCount} / {totalItems} Steps Completed
            </span>
            <span className="text-teal-700 dark:text-teal-300">{completionPct}%</span>
          </div>
          <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div className="h-full bg-teal-600 rounded-full transition-all" style={{ width: `${completionPct}%` }} />
          </div>
        </div>

        {feedback && (
          <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-200">
            {feedback}
          </div>
        )}
      </div>

      {/* 17 Steps List + Active Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className="lg:col-span-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 space-y-2 max-h-[680px] overflow-y-auto custom-scrollbar">
          {templateSteps.map((step) => {
            const done = completedStepIds.includes(step.id);
            const active = activeStep?.id === step.id;
            return (
              <div
                key={step.id}
                onClick={() => setActiveStepId(step.id)}
                className={`p-3 rounded-xl border cursor-pointer transition flex items-start gap-2.5 ${
                  active
                    ? 'bg-teal-50/70 dark:bg-teal-950/40 border-teal-400 dark:border-teal-700'
                    : 'bg-slate-50/60 dark:bg-slate-800/40 border-slate-200 dark:border-slate-800 hover:border-teal-300'
                }`}
              >
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleStep(step.id);
                  }}
                  aria-label={`Mark step ${step.stepNumber} complete`}
                  className="mt-0.5 shrink-0"
                >
                  <CheckCircle2
                    className={`w-4 h-4 ${
                      done ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-300 dark:text-slate-600'
                    }`}
                  />
                </button>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-bold uppercase text-teal-700 dark:text-teal-300">
                      Step {step.stepNumber} · {step.phase}
                    </span>
                  </div>
                  <div className="text-xs font-bold text-slate-900 dark:text-white mt-0.5">
                    {step.title}
                  </div>
                </div>
              </div>
            );
          })}

          {/* Custom User Steps */}
          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
            <div className="text-[11px] font-bold uppercase text-slate-500">Custom Project Milestones</div>
            {customSteps.map((cs) => (
              <div
                key={cs.id}
                className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2 text-xs"
              >
                <button
                  type="button"
                  onClick={() =>
                    setCustomSteps((prev) =>
                      prev.map((x) => (x.id === cs.id ? { ...x, completed: !x.completed } : x))
                    )
                  }
                  className="flex items-center gap-2 text-left"
                >
                  <CheckCircle2
                    className={`w-4 h-4 shrink-0 ${cs.completed ? 'text-emerald-600' : 'text-slate-300'}`}
                  />
                  <span className={cs.completed ? 'line-through text-slate-400' : 'text-slate-800 dark:text-slate-200'}>
                    {cs.title}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setCustomSteps((prev) => prev.filter((x) => x.id !== cs.id))}
                  className="text-slate-400 hover:text-rose-500"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
            <div className="flex gap-2">
              <input
                type="text"
                value={newCustomTitle}
                onChange={(e) => setNewCustomTitle(e.target.value)}
                placeholder="Add custom institutional milestone..."
                className="flex-1 px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
              />
              <button
                type="button"
                onClick={handleAddCustomStep}
                className="px-3 py-1.5 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-bold"
              >
                Add
              </button>
            </div>
          </div>
        </div>

        {/* Step Details & Notes */}
        {activeStep && (
          <div className="lg:col-span-7 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
              <div>
                <div className="text-[11px] font-bold uppercase text-teal-700 dark:text-teal-300">
                  Step {activeStep.stepNumber} of 17 · {activeStep.phase}
                </div>
                <h3 className="text-lg font-bold font-serif text-slate-900 dark:text-white mt-0.5">
                  {activeStep.title}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">{activeStep.summary}</p>
              </div>

              <button
                type="button"
                onClick={() => toggleStep(activeStep.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition ${
                  completedStepIds.includes(activeStep.id)
                    ? 'bg-emerald-100 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-200 border border-emerald-300'
                    : 'bg-teal-600 text-white hover:bg-teal-700'
                }`}
              >
                {completedStepIds.includes(activeStep.id) ? 'Completed' : 'Mark Step Done'}
              </button>
            </div>

            {/* Adaptive Track Guidance */}
            <div className="p-4 rounded-xl bg-teal-50/70 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-900 space-y-1">
              <div className="text-[11px] font-bold uppercase text-teal-800 dark:text-teal-300">
                Track-Specific Protocol Guidance ({TRACK_LABELS.find((t) => t.id === researchType)?.label})
              </div>
              <p className="text-xs text-slate-800 dark:text-slate-200 leading-relaxed">
                {activeStep.trackGuidance[researchType]}
              </p>
            </div>

            {/* Checklist */}
            <div className="space-y-2">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Quality Gate Checklist
              </div>
              <ul className="space-y-1.5">
                {activeStep.checklistItems.map((item, idx) => (
                  <li key={idx} className="text-xs text-slate-700 dark:text-slate-300 flex items-start gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-teal-600 shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Common Mistakes */}
            {activeStep.commonMistakes && activeStep.commonMistakes.length > 0 && (
              <div className="p-3.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/60 space-y-1">
                <div className="text-xs font-bold text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span>Common Pitfalls to Avoid</span>
                </div>
                {activeStep.commonMistakes.map((m, idx) => (
                  <p key={idx} className="text-xs text-amber-900 dark:text-amber-200">
                    • {m}
                  </p>
                ))}
              </div>
            )}

            {/* Step Personal Notes */}
            <div className="space-y-2">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                Your Protocol Notes for Step {activeStep.stepNumber}
              </label>
              <textarea
                rows={4}
                value={stepNotes[activeStep.id] || ''}
                onChange={(e) => setStepNotes({ ...stepNotes, [activeStep.id]: e.target.value })}
                placeholder="Record reagents, ethical clearance ID, statistical formulas, or mentor feedback..."
                className="w-full p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
              />
            </div>

            {activeStep.recommendedRxScholarTool && onNavigateTool && (
              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  onClick={() => onNavigateTool(activeStep.recommendedRxScholarTool!.routeId)}
                  className="px-4 py-2 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-bold flex items-center gap-1.5"
                >
                  <span>{activeStep.recommendedRxScholarTool.label}</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
