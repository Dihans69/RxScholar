import React, { useMemo, useState } from 'react';
import industrialOsdWorkflowImg from '../../assets/images/industrial_osd_workflow_1797616955050.jpg';
import {
  Bookmark,
  BookOpen,
  Box,
  CheckCircle2,
  ChevronRight,
  ExternalLink,
  Factory,
  Info,
  Sparkles,
} from 'lucide-react';
import type {
  IndustrialHubSectionId,
  IndustrialLearningLevel,
  IndustrialTopicRecord,
  IndustrialUserProgress,
  ManufacturingWorkflow,
} from '../../types/industrialPharmacyHub';

interface AcademyProps {
  topics: IndustrialTopicRecord[];
  progress?: IndustrialUserProgress;
  isAuthenticated: boolean;
  onToggleComplete: (id: string) => void;
  onToggleBookmark: (id: string) => void;
  onRecordRecent: (id: string, title: string, section: IndustrialHubSectionId) => void;
  onAskAI: (prompt: string, taskType: 'concept_explanation' | 'exam_viva_tutor') => void;
  onNavigateEquipmentLab: () => void;
}

export const IndustrialAcademySection: React.FC<AcademyProps> = ({
  topics,
  progress,
  isAuthenticated,
  onToggleComplete,
  onToggleBookmark,
  onRecordRecent,
  onAskAI,
  onNavigateEquipmentLab,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [level, setLevel] = useState<IndustrialLearningLevel>('Basic');
  const [selectedId, setSelectedId] = useState<string>(topics[0]?.id || '');

  const categories = useMemo(
    () => ['All', ...Array.from(new Set(topics.map((t) => t.category)))],
    [topics]
  );

  const filtered = useMemo(
    () => (selectedCategory === 'All' ? topics : topics.filter((t) => t.category === selectedCategory)),
    [topics, selectedCategory]
  );

  const activeTopic = filtered.find((t) => t.id === selectedId) || filtered[0];
  const levelData = activeTopic?.levels[level];
  const isCompleted = activeTopic ? Boolean(progress?.completedTopicIds.includes(activeTopic.id)) : false;
  const isBookmarked = activeTopic ? Boolean(progress?.bookmarkedIds.includes(activeTopic.id)) : false;

  const selectTopic = (t: IndustrialTopicRecord) => {
    setSelectedId(t.id);
    onRecordRecent(t.id, t.title, 'academy');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100">Industrial Pharmacy Academy</h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Structured curriculum for D.Pharm, B.Pharm, M.Pharm, PhD, GPAT/NIPER, and industry onboarding.
          </p>
        </div>
        <div className="inline-flex border border-slate-200 dark:border-slate-700 rounded-md overflow-hidden bg-slate-50 dark:bg-slate-900">
          {(['Basic', 'Intermediate', 'Advanced'] as IndustrialLearningLevel[]).map((lvl) => (
            <button
              key={lvl}
              type="button"
              onClick={() => setLevel(lvl)}
              className={`px-3.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                level === lvl
                  ? 'bg-teal-700 text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {lvl}
            </button>
          ))}
        </div>
      </div>

      <div className="flex items-center gap-4 overflow-x-auto pb-1 border-b border-slate-200 dark:border-slate-800 text-xs">
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setSelectedCategory(cat)}
            className={`pb-2.5 border-b-2 whitespace-nowrap shrink-0 font-medium transition-colors ${
              selectedCategory === cat
                ? 'border-teal-600 text-teal-700 dark:text-teal-400'
                : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 space-y-2 max-h-[680px] overflow-y-auto pr-1">
          {filtered.map((topic) => {
            const active = activeTopic?.id === topic.id;
            const done = progress?.completedTopicIds.includes(topic.id);
            const saved = progress?.bookmarkedIds.includes(topic.id);
            return (
              <button
                key={topic.id}
                type="button"
                onClick={() => selectTopic(topic)}
                className={`w-full text-left p-3.5 rounded-lg border transition-colors ${
                  active
                    ? 'bg-teal-50/70 dark:bg-teal-950/30 border-teal-500/60'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="text-sm font-medium text-slate-900 dark:text-slate-100 leading-snug">
                    {topic.title}
                  </span>
                  <div className="flex items-center gap-1 shrink-0 pt-0.5">
                    {saved && <Bookmark className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />}
                    {done && <CheckCircle2 className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />}
                  </div>
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-1.5">
                  {topic.category} · {topic.audience.slice(0, 2).join(', ')}
                </div>
              </button>
            );
          })}
        </div>

        {activeTopic && levelData && (
          <div className="lg:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-6 space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
              <div>
                <div className="text-xs font-medium text-teal-700 dark:text-teal-400">
                  {activeTopic.category} · {level} Level · {activeTopic.syllabusTags.join(' / ')}
                </div>
                <h3 className="text-2xl font-semibold text-slate-900 dark:text-slate-100 mt-1">
                  {activeTopic.title}
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-400 mt-2">{levelData.summary}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={!isAuthenticated}
                  title={isAuthenticated ? 'Bookmark topic' : 'Sign in to bookmark'}
                  onClick={() => onToggleBookmark(activeTopic.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border whitespace-nowrap shrink-0 transition-colors ${
                    isBookmarked
                      ? 'border-amber-400 bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-300'
                      : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50'
                  }`}
                >
                  <Bookmark className="w-3.5 h-3.5" />
                  {isBookmarked ? 'Saved' : 'Save'}
                </button>
                <button
                  type="button"
                  disabled={!isAuthenticated}
                  title={isAuthenticated ? 'Mark complete' : 'Sign in to track progress'}
                  onClick={() => onToggleComplete(activeTopic.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border whitespace-nowrap shrink-0 transition-colors ${
                    isCompleted
                      ? 'border-teal-600 bg-teal-700 text-white'
                      : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {isCompleted ? 'Completed' : 'Mark Complete'}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Definition & Scope
                </h4>
                <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">{levelData.definition}</p>
              </div>
              <div className="space-y-2">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Scientific Principle
                </h4>
                <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">{levelData.scientificPrinciple}</p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                  Critical Process Parameters (CPPs)
                </h4>
                <ul className="space-y-1.5 text-sm text-slate-700 dark:text-slate-300">
                  {activeTopic.cpps.map((c, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="text-teal-600 dark:text-teal-400 font-mono text-xs mt-0.5">•</span>
                      <span>{c}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                  Critical Quality Attributes (CQAs)
                </h4>
                <ul className="space-y-1.5 text-sm text-slate-700 dark:text-slate-300">
                  {activeTopic.cqas.map((c, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="text-sky-600 dark:text-sky-400 font-mono text-xs mt-0.5">•</span>
                      <span>{c}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2.5">
                Step-by-Step Process Overview
              </h4>
              <ol className="space-y-2 text-sm text-slate-700 dark:text-slate-300">
                {activeTopic.stepByStepProcess.map((s, i) => (
                  <li key={i} className="flex items-start gap-3">
                    <span className="font-mono tabular-nums text-xs font-semibold text-teal-700 dark:text-teal-400 mt-0.5 w-5 shrink-0">
                      {String(i + 1).padStart(2, '0')}
                    </span>
                    <span>{s}</span>
                  </li>
                ))}
              </ol>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                  Common Problems & Troubleshooting
                </h4>
                <ul className="space-y-1.5 text-sm text-slate-700 dark:text-slate-300">
                  {activeTopic.troubleshootingTips.map((t, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="text-amber-600 dark:text-amber-400 text-xs mt-0.5">›</span>
                      <span>{t}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                  Key Exam / Viva Takeaways ({level})
                </h4>
                <ul className="space-y-1.5 text-sm text-slate-700 dark:text-slate-300">
                  {levelData.examTips.map((t, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <BookOpen className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400 mt-1 shrink-0" />
                      <span>{t}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                <span>References:</span>
                {activeTopic.references.map((r, i) =>
                  r.url ? (
                    <a
                      key={i}
                      href={r.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-teal-700 dark:text-teal-400 hover:underline"
                    >
                      {r.authority}
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  ) : (
                    <span key={i}>{r.title}</span>
                  )
                )}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onNavigateEquipmentLab}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                >
                  <Box className="w-3.5 h-3.5" />
                  Open 3D Equipment Lab
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onAskAI(
                      `Provide ${level}-level explanation and 3 GPAT/viva questions for "${activeTopic.title}" focusing on CPPs, CQAs, and industrial pitfalls.`,
                      'exam_viva_tutor'
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-teal-700 text-white hover:bg-teal-800 whitespace-nowrap shrink-0"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Ask AI Tutor
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

interface MfgProps {
  workflows: ManufacturingWorkflow[];
  progress?: IndustrialUserProgress;
  isAuthenticated: boolean;
  onToggleWorkflowComplete: (id: string) => void;
  onNavigateEquipmentLab: () => void;
  onAskAI: (prompt: string, taskType: 'manufacturing_workflow') => void;
}

export const IndustrialManufacturingSection: React.FC<MfgProps> = ({
  workflows,
  progress,
  isAuthenticated,
  onToggleWorkflowComplete,
  onNavigateEquipmentLab,
  onAskAI,
}) => {
  const [selectedDosage, setSelectedDosage] = useState<string>('All');
  const [selectedWfId, setSelectedWfId] = useState<string>(workflows[0]?.id || '');
  const [activeStepIdx, setActiveStepIdx] = useState<number>(0);

  const dosageForms = ['All', 'Tablets', 'Capsules', 'Liquids', 'Semisolids', 'Sterile'];
  const filtered = useMemo(
    () => (selectedDosage === 'All' ? workflows : workflows.filter((w) => w.dosageForm === selectedDosage)),
    [workflows, selectedDosage]
  );
  const wf = filtered.find((w) => w.id === selectedWfId) || filtered[0];
  const step = wf?.steps[Math.min(activeStepIdx, Math.max(0, (wf?.steps.length || 1) - 1))];
  const completed = wf ? Boolean(progress?.completedWorkflowIds.includes(wf.id)) : false;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
        <div className="lg:col-span-7 p-6 space-y-3">
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-400">
            <Info className="w-3.5 h-3.5 shrink-0" />
            <span>Educational Workflow Simulator — Not Approved Commercial Manufacturing Instructions</span>
          </div>
          <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
            Pharmaceutical Manufacturing Workspace
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
            Explore interactive unit-operation sequences across oral solids (direct compression, wet granulation, dry granulation/roller compaction, coating), capsules, liquids, semisolids, and sterile aseptic filling.
          </p>
          <div className="flex flex-wrap items-center gap-2 pt-1">
            {dosageForms.map((df) => (
              <button
                key={df}
                type="button"
                onClick={() => {
                  setSelectedDosage(df);
                  setActiveStepIdx(0);
                }}
                className={`px-3 py-1.5 text-xs font-medium rounded-md border whitespace-nowrap shrink-0 transition-colors ${
                  selectedDosage === df
                    ? 'bg-teal-700 text-white border-teal-700'
                    : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                }`}
              >
                {df}
              </button>
            ))}
          </div>
        </div>
        <div className="lg:col-span-5 h-52 lg:h-full min-h-[200px] bg-slate-100 dark:bg-slate-800">
          <img
            src={industrialOsdWorkflowImg}
            alt="Educational isometric diagram of an oral solid dosage pharmaceutical manufacturing line"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>
      </div>

      <div className="flex items-center gap-3 overflow-x-auto pb-1 border-b border-slate-200 dark:border-slate-800">
        {filtered.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              setSelectedWfId(item.id);
              setActiveStepIdx(0);
            }}
            className={`pb-2.5 px-1 border-b-2 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
              wf?.id === item.id
                ? 'border-teal-600 text-teal-700 dark:text-teal-400'
                : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            {item.dosageForm}: {item.routeName}
          </button>
        ))}
      </div>

      {wf && step && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4 space-y-2">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Unit Operation Flow
              </span>
              <button
                type="button"
                disabled={!isAuthenticated}
                onClick={() => onToggleWorkflowComplete(wf.id)}
                className={`text-xs font-medium inline-flex items-center gap-1 whitespace-nowrap shrink-0 ${
                  completed ? 'text-teal-700 dark:text-teal-400' : 'text-slate-500 dark:text-slate-400 hover:text-teal-700'
                } disabled:opacity-50`}
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                {completed ? 'Reviewed' : 'Mark reviewed'}
              </button>
            </div>
            {wf.steps.map((s, idx) => (
              <button
                key={s.stepNumber}
                type="button"
                onClick={() => setActiveStepIdx(idx)}
                className={`w-full text-left p-3.5 rounded-lg border flex items-center justify-between gap-3 transition-colors ${
                  activeStepIdx === idx
                    ? 'bg-teal-50/70 dark:bg-teal-950/30 border-teal-500/60'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <div className="flex items-start gap-3 min-w-0">
                  <span className="font-mono tabular-nums text-xs font-semibold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 shrink-0">
                    {String(s.stepNumber).padStart(2, '0')}
                  </span>
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">{s.title}</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 truncate">{s.unitOperation}</div>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
              </button>
            ))}
            <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400 space-y-1">
              <div className="font-medium text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                <Factory className="w-3.5 h-3.5 text-teal-600" />
                Facility / Cleanroom Context
              </div>
              <p>{wf.cleanroomGuidance}</p>
            </div>
          </div>

          <div className="lg:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-6 space-y-5">
            <div className="border-b border-slate-200 dark:border-slate-800 pb-4 flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="text-xs font-mono text-teal-700 dark:text-teal-400">
                  STEP {String(step.stepNumber).padStart(2, '0')} / {String(wf.steps.length).padStart(2, '0')} · {step.unitOperation}
                </div>
                <h3 className="text-xl font-semibold text-slate-900 dark:text-slate-100 mt-1">{step.title}</h3>
                <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">{step.purpose}</p>
              </div>
              <button
                type="button"
                onClick={() =>
                  onAskAI(
                    `Explain step "${step.title}" in ${wf.dosageForm} (${wf.routeName}) manufacturing including key failure modes and how IPQCs detect them.`,
                    'manufacturing_workflow'
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-teal-700 text-white hover:bg-teal-800 whitespace-nowrap shrink-0"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Explain Step with AI
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">Materials & Inputs</h4>
                <ul className="space-y-1 text-sm text-slate-700 dark:text-slate-300">
                  {step.materialsAndInputs.map((m, i) => (
                    <li key={i}>• {m}</li>
                  ))}
                </ul>
              </div>
              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">Typical Equipment</h4>
                <div className="space-y-1.5">
                  {step.equipmentNames.map((eq, i) => (
                    <div key={i} className="text-sm text-slate-700 dark:text-slate-300 flex items-center justify-between">
                      <span>• {eq}</span>
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={onNavigateEquipmentLab}
                    className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline mt-1"
                  >
                    <Box className="w-3.5 h-3.5" />
                    Inspect related equipment in 3D Lab
                  </button>
                </div>
              </div>
            </div>

            <div className="border-t border-slate-100 dark:border-slate-800 pt-4">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2.5">Key Process Parameters (Product-Dependent)</h4>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                      <th className="py-2 pr-4 font-medium">Parameter</th>
                      <th className="py-2 font-medium">Educational Guidance</th>
                    </tr>
                  </thead>
                  <tbody>
                    {step.keyParameters.map((kp, i) => (
                      <tr key={i} className="border-b border-slate-100 dark:border-slate-800/60">
                        <td className="py-2.5 pr-4 font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">{kp.name}</td>
                        <td className="py-2.5 text-slate-600 dark:text-slate-300">{kp.guidance}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 border-t border-slate-100 dark:border-slate-800 pt-4">
              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">In-Process Quality Controls (IPQC)</h4>
                <ul className="space-y-1 text-sm text-slate-700 dark:text-slate-300">
                  {step.ipqcChecks.map((c, i) => (
                    <li key={i}>• {c}</li>
                  ))}
                </ul>
              </div>
              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">Risks, Defects & Mitigations</h4>
                <ul className="space-y-1 text-sm text-slate-700 dark:text-slate-300">
                  {step.risksAndDefects.map((r, i) => (
                    <li key={i} className="text-amber-700 dark:text-amber-400">! {r}</li>
                  ))}
                  {step.mitigationNotes.map((m, i) => (
                    <li key={`m-${i}`} className="text-slate-600 dark:text-slate-300">→ {m}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
