import React, { useState, useEffect } from 'react';
import {
  AcademyProject,
  ResearchStageId,
  ResearchStageTutorial,
} from '../../types';
import { RESEARCH_STAGES_TUTORIALS, SAMPLE_ACADEMY_PROJECTS } from '../../data/researchAcademyData';
import {
  Save,
  Plus,
  Trash2,
  CheckCircle2,
  AlertCircle,
  FileText,
  Sparkles,
  ArrowRight,
  ArrowLeft,
  Download,
  Printer,
  Copy,
  Check,
  BookOpen,
  Bot,
  ListChecks,
  ChevronRight,
  FolderOpen,
} from 'lucide-react';

interface ResearchProjectBuilderViewProps {
  projects: AcademyProject[];
  activeProjectId: string;
  onSelectProject: (projectId: string) => void;
  onCreateProject: (title: string, discipline: string, level: 'Beginner' | 'Intermediate' | 'Advanced') => void;
  onUpdateProject: (project: AcademyProject) => void;
  onDeleteProject: (projectId: string) => void;
  onOpenAiMentor: (prompt: string) => void;
  onOpenStageTutorial: (stage: ResearchStageTutorial) => void;
}

export const ResearchProjectBuilderView: React.FC<ResearchProjectBuilderViewProps> = ({
  projects,
  activeProjectId,
  onSelectProject,
  onCreateProject,
  onUpdateProject,
  onDeleteProject,
  onOpenAiMentor,
  onOpenStageTutorial,
}) => {
  const activeProject = projects.find((p) => p.id === activeProjectId) || projects[0] || SAMPLE_ACADEMY_PROJECTS[0];

  const [currentStageId, setCurrentStageId] = useState<ResearchStageId>(activeProject?.currentStage || 'idea');
  const [saveStatus, setSaveStatus] = useState<string>('All changes saved');
  const [newProjectModalOpen, setNewProjectModalOpen] = useState(false);
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [copiedReport, setCopiedReport] = useState(false);

  // New Project Form State
  const [newTitle, setNewTitle] = useState('');
  const [newDiscipline, setNewDiscipline] = useState('Pharmaceutics');
  const [newLevel, setNewLevel] = useState<'Beginner' | 'Intermediate' | 'Advanced'>('Intermediate');

  // Input states for dynamic lists
  const [newObjectiveText, setNewObjectiveText] = useState('');
  const [newMaterialText, setNewMaterialText] = useState('');
  const [newJournalText, setNewJournalText] = useState('');
  const [newRefText, setNewRefText] = useState('');

  // Sync currentStage with project changes
  useEffect(() => {
    if (activeProject) {
      setCurrentStageId(activeProject.currentStage);
    }
  }, [activeProject?.id]);

  const currentStageTutorial = RESEARCH_STAGES_TUTORIALS.find((s) => s.id === currentStageId) || RESEARCH_STAGES_TUTORIALS[0];
  const currentStageIndex = RESEARCH_STAGES_TUTORIALS.findIndex((s) => s.id === currentStageId);

  const handleFieldChange = (field: keyof AcademyProject['fields'], value: any) => {
    if (!activeProject) return;
    const updated = {
      ...activeProject,
      fields: {
        ...activeProject.fields,
        [field]: value,
      },
      updatedAt: new Date().toISOString(),
    };
    onUpdateProject(updated);
    setSaveStatus('Saving...');
    setTimeout(() => setSaveStatus('All changes saved locally'), 600);
  };

  const handleToggleCheck = (stageId: string, checkId: string) => {
    if (!activeProject) return;
    const key = `${stageId}-${checkId}`;
    const newProgress = {
      ...activeProject.stageChecklistProgress,
      [key]: !activeProject.stageChecklistProgress[key],
    };

    const updated = {
      ...activeProject,
      stageChecklistProgress: newProgress,
      updatedAt: new Date().toISOString(),
    };
    onUpdateProject(updated);
  };

  const handleStageNavigation = (newStageId: ResearchStageId) => {
    setCurrentStageId(newStageId);
    if (activeProject) {
      const updated = {
        ...activeProject,
        currentStage: newStageId,
        updatedAt: new Date().toISOString(),
      };
      onUpdateProject(updated);
    }
  };

  const handleNextStage = () => {
    if (currentStageIndex < RESEARCH_STAGES_TUTORIALS.length - 1) {
      const nextStage = RESEARCH_STAGES_TUTORIALS[currentStageIndex + 1];
      // Mark current stage as completed if not already
      const completed = activeProject.completedStages.includes(currentStageId)
        ? activeProject.completedStages
        : [...activeProject.completedStages, currentStageId];

      const updated = {
        ...activeProject,
        completedStages: completed,
        currentStage: nextStage.id,
        updatedAt: new Date().toISOString(),
      };
      onUpdateProject(updated);
      setCurrentStageId(nextStage.id);
    }
  };

  const handlePrevStage = () => {
    if (currentStageIndex > 0) {
      const prevStage = RESEARCH_STAGES_TUTORIALS[currentStageIndex - 1];
      handleStageNavigation(prevStage.id);
    }
  };

  // Dynamic list additions
  const handleAddObjective = () => {
    if (!newObjectiveText.trim()) return;
    handleFieldChange('objectives', [...activeProject.fields.objectives, newObjectiveText.trim()]);
    setNewObjectiveText('');
  };

  const handleRemoveObjective = (idx: number) => {
    handleFieldChange(
      'objectives',
      activeProject.fields.objectives.filter((_, i) => i !== idx)
    );
  };

  const handleAddMaterial = () => {
    if (!newMaterialText.trim()) return;
    handleFieldChange('materials', [...activeProject.fields.materials, newMaterialText.trim()]);
    setNewMaterialText('');
  };

  const handleRemoveMaterial = (idx: number) => {
    handleFieldChange(
      'materials',
      activeProject.fields.materials.filter((_, i) => i !== idx)
    );
  };

  const handleAddJournal = () => {
    if (!newJournalText.trim()) return;
    handleFieldChange('targetJournals', [...activeProject.fields.targetJournals, newJournalText.trim()]);
    setNewJournalText('');
  };

  const handleRemoveJournal = (idx: number) => {
    handleFieldChange(
      'targetJournals',
      activeProject.fields.targetJournals.filter((_, i) => i !== idx)
    );
  };

  const handleAddRef = () => {
    if (!newRefText.trim()) return;
    handleFieldChange('references', [...activeProject.fields.references, newRefText.trim()]);
    setNewRefText('');
  };

  const handleRemoveRef = (idx: number) => {
    handleFieldChange(
      'references',
      activeProject.fields.references.filter((_, i) => i !== idx)
    );
  };

  // Compile full research report
  const generateMarkdownReport = () => {
    const f = activeProject.fields;
    return `# ${f.title || 'Untitled Research Project'}
**Discipline:** ${activeProject.discipline} | **Academic Level:** ${activeProject.level}
*Prepared with RxScholar Research Academy — Educational Research Workspace*

---

## 1. Background & Introduction
${f.background || '_No background text provided yet._'}

## 2. Research Problem Statement
${f.problemStatement || '_No problem statement recorded._'}

## 3. Research Question
${f.researchQuestion || '_No research question formulated._'}

## 4. Aim & Objectives
**Primary Aim:** ${f.aim || '_No primary aim formulated._'}

**Specific Objectives:**
${f.objectives.length > 0 ? f.objectives.map((o, i) => `${i + 1}. ${o}`).join('\n') : '_No secondary objectives added._'}

## 5. Research Gap & Novelty
${f.researchGap || '_No research gap documented._'}

## 6. Scientific Hypothesis
${f.hypothesis || '_No hypothesis formulated._'}

## 7. Study Design & Methodology
**Study Design Framework:** ${f.studyDesign || 'Standard Laboratory / In-Vitro Protocol'}
${f.methodology || '_No methodology text documented._'}

### Materials & Reagents
${f.materials.length > 0 ? f.materials.map((m) => `- ${m}`).join('\n') : '_No materials listed._'}

### Experimental Execution
${f.experimentalDesign || '_No experimental parameters logged._'}

## 8. Data Collection & Statistical Analysis
**Data Collection:**
${f.dataCollectionNotes || '_No raw data notes._'}

**Statistical Analysis Protocol:**
${f.dataAnalysisMethod || 'Standard descriptive statistics and ANOVA with post-hoc testing.'}

## 9. Results Summary
${f.results || '_Results section in progress._'}

## 10. Discussion & Mechanistic Interpretation
${f.discussion || '_Discussion section in progress._'}

## 11. Conclusion
${f.conclusion || '_Conclusion pending project completion._'}

## 12. Limitations & Future Directions
**Limitations:**
${f.limitations || '_None noted._'}

**Future Work:**
${f.futureWork || '_None noted._'}

## 13. Target Publication Venues
${f.targetJournals.length > 0 ? f.targetJournals.map((j) => `- ${j}`).join('\n') : '_No target journals listed._'}

## 14. References & Compendial Citations
${f.references.length > 0 ? f.references.map((r, i) => `[${i + 1}] ${r}`).join('\n') : '_No references cataloged._'}

---
*Notice: This document is an educational research draft generated within the RxScholar platform. All experimental data, claims of efficacy, and references must be independently verified by the researcher prior to institutional submission.*
`;
  };

  const handleCopyReport = () => {
    navigator.clipboard.writeText(generateMarkdownReport());
    setCopiedReport(true);
    setTimeout(() => setCopiedReport(false), 2000);
  };

  // Stage checks
  const stageChecks = currentStageTutorial.qualityChecklist;
  const passedChecksCount = stageChecks.filter((c) => {
    const k = `${currentStageId}-${c.id}`;
    return activeProject.stageChecklistProgress[k];
  }).length;
  const isStageReady = passedChecksCount === stageChecks.length;

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Top Project Selector & Actions Bar */}
      <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-xs">
        <div className="flex items-center gap-3 flex-wrap">
          <div className="w-9 h-9 rounded-lg bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 flex items-center justify-center font-bold">
            <FolderOpen className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-bold text-slate-500 uppercase">Active Project:</span>
              <span className="text-xs px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300 font-semibold">
                {activeProject.discipline}
              </span>
            </div>
            <select
              value={activeProject.id}
              onChange={(e) => onSelectProject(e.target.value)}
              className="font-bold text-sm text-slate-900 dark:text-slate-100 bg-transparent border-0 p-0 focus:ring-0 cursor-pointer"
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id} className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100">
                  {p.title} ({p.discipline})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs text-slate-500 dark:text-slate-400 font-mono hidden sm:inline">
            {saveStatus}
          </span>

          <button
            onClick={() => setNewProjectModalOpen(true)}
            className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-300 text-xs font-semibold flex items-center gap-1.5 transition"
          >
            <Plus className="w-4 h-4" />
            <span>New Project</span>
          </button>

          <button
            onClick={() => setReportModalOpen(true)}
            className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1.5 transition shadow-xs"
          >
            <FileText className="w-4 h-4" />
            <span>Generate Research Report</span>
          </button>

          <button
            onClick={() =>
              onOpenAiMentor(
                `I am working on the project "${activeProject.title}" in stage "${currentStageTutorial.name}". Can you review my inputs for this stage and provide advice?`
              )
            }
            className="px-3 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-700 text-white text-xs font-semibold flex items-center gap-1.5 transition"
          >
            <Bot className="w-4 h-4" />
            <span>AI Mentor</span>
          </button>
        </div>
      </div>

      {/* Main Grid: Left Stage Navigator & Right Stage Editor */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: 23-Stage Sequential Navigator (4 cols) */}
        <div className="lg:col-span-4 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-3 h-[750px] flex flex-col">
          <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
            <span className="font-bold text-xs text-slate-800 dark:text-slate-200 uppercase tracking-wider">
              Roadmap Progress
            </span>
            <span className="text-xs font-bold text-blue-600 dark:text-blue-400">
              {activeProject.completedStages.length}/23 Completed
            </span>
          </div>

          <div className="flex-1 overflow-y-auto space-y-1.5 pr-1 custom-scrollbar">
            {RESEARCH_STAGES_TUTORIALS.map((st) => {
              const isCurrent = currentStageId === st.id;
              const isCompleted = activeProject.completedStages.includes(st.id);

              return (
                <button
                  key={st.id}
                  onClick={() => handleStageNavigation(st.id)}
                  className={`w-full p-2.5 rounded-lg text-left text-xs transition flex items-center justify-between gap-2 ${
                    isCurrent
                      ? 'bg-blue-600 text-white font-bold shadow-xs'
                      : isCompleted
                      ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-300 hover:bg-emerald-100/70 border border-emerald-200/60 dark:border-emerald-900/40'
                      : 'bg-slate-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200/60 dark:border-slate-800'
                  }`}
                >
                  <div className="flex items-center gap-2 truncate">
                    <span
                      className={`w-5 h-5 rounded-full text-[10px] font-bold flex items-center justify-center shrink-0 ${
                        isCurrent
                          ? 'bg-white text-blue-600'
                          : isCompleted
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {isCompleted ? '✓' : st.stageNumber}
                    </span>
                    <span className="truncate">{st.name}</span>
                  </div>

                  <span
                    className={`text-[10px] px-1.5 py-0.5 rounded shrink-0 ${
                      isCurrent
                        ? 'bg-blue-700 text-blue-100'
                        : isCompleted
                        ? 'bg-emerald-200 dark:bg-emerald-900 text-emerald-800 dark:text-emerald-200'
                        : 'bg-slate-200 dark:bg-slate-700 text-slate-500'
                    }`}
                  >
                    {st.phase.slice(0, 7)}...
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right Column: Active Stage Input & Quality Gatekeeper (8 cols) */}
        <div className="lg:col-span-8 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-6 space-y-6 flex flex-col justify-between">
          <div className="space-y-6">
            {/* Stage Header */}
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800 flex-wrap">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-xs font-bold px-2 py-0.5 rounded bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300">
                    Stage {currentStageTutorial.stageNumber} of 23
                  </span>
                  <span className="text-xs text-slate-500">{currentStageTutorial.phase}</span>
                </div>
                <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
                  {currentStageTutorial.name}
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                  {currentStageTutorial.shortDesc}
                </p>
              </div>

              <button
                onClick={() => onOpenStageTutorial(currentStageTutorial)}
                className="px-3 py-1.5 rounded-lg border border-blue-200 dark:border-blue-800 text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/60 text-xs font-semibold flex items-center gap-1.5 transition"
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>View Full Tutorial</span>
              </button>
            </div>

            {/* Dynamic Stage Content Fields */}
            <div className="space-y-4">
              {/* STAGE 1: IDEA */}
              {currentStageId === 'idea' && (
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Project Title / Working Topic
                    </label>
                    <input
                      type="text"
                      value={activeProject.fields.title}
                      onChange={(e) => handleFieldChange('title', e.target.value)}
                      placeholder="e.g., Development and Evaluation of Mucoadhesive Nanoparticles for..."
                      className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Initial Observation / Inspiration
                    </label>
                    <textarea
                      rows={4}
                      value={activeProject.fields.background}
                      onChange={(e) => handleFieldChange('background', e.target.value)}
                      placeholder="Describe what triggered this idea (clinical observation, poorly soluble drug challenge, etc.)..."
                      className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>
              )}

              {/* STAGE 2: PROBLEM */}
              {currentStageId === 'problem' && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Formal Research Problem Statement
                  </label>
                  <p className="text-[11px] text-slate-500 mb-2">
                    Define the specific clinical shortcoming, formulation bottleneck, or knowledge deficit.
                  </p>
                  <textarea
                    rows={6}
                    value={activeProject.fields.problemStatement}
                    onChange={(e) => handleFieldChange('problemStatement', e.target.value)}
                    placeholder="State: (1) Current status quo, (2) The specific breakdown/limitation, (3) Clinical/scientific consequence..."
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              )}

              {/* STAGE 3: QUESTION */}
              {currentStageId === 'question' && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Primary Research Question (FINER / PICOT Criteria)
                  </label>
                  <textarea
                    rows={4}
                    value={activeProject.fields.researchQuestion}
                    onChange={(e) => handleFieldChange('researchQuestion', e.target.value)}
                    placeholder="e.g., Does [Intervention X] improve [Dissolution Rate Y] compared to [Comparator Z] under [USP Dissolution Conditions]?"
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-blue-500 font-mono text-xs"
                  />
                </div>
              )}

              {/* STAGE 4: LITERATURE SEARCH */}
              {currentStageId === 'literature' && (
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Literature Synthesis & Keyword Search Strategy
                    </label>
                    <textarea
                      rows={5}
                      value={activeProject.fields.literatureNotes}
                      onChange={(e) => handleFieldChange('literatureNotes', e.target.value)}
                      placeholder="Record MeSH terms, Boolean strings used, databases searched, and key findings extracted..."
                      className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>
              )}

              {/* STAGE 5: RESEARCH GAP */}
              {currentStageId === 'gap' && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Identified Research Gap & Novelty Statement
                  </label>
                  <textarea
                    rows={6}
                    value={activeProject.fields.researchGap}
                    onChange={(e) => handleFieldChange('researchGap', e.target.value)}
                    placeholder="Explain what previous literature missed or left unresolved, and how your project fills this exact void..."
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              )}

              {/* STAGE 6: HYPOTHESIS */}
              {currentStageId === 'hypothesis' && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Null (H0) & Alternative (H1) Hypotheses
                  </label>
                  <textarea
                    rows={5}
                    value={activeProject.fields.hypothesis}
                    onChange={(e) => handleFieldChange('hypothesis', e.target.value)}
                    placeholder="H0: There is no significant difference...\nH1: The formulation demonstrates a statistically significant improvement (p < 0.05)..."
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              )}

              {/* STAGE 7: OBJECTIVES */}
              {currentStageId === 'objectives' && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Primary Aim
                    </label>
                    <input
                      type="text"
                      value={activeProject.fields.aim}
                      onChange={(e) => handleFieldChange('aim', e.target.value)}
                      placeholder="e.g., To formulate, optimize, and evaluate once-daily 60 mg sustained-release tablets..."
                      className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-blue-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Secondary SMART Objectives
                    </label>
                    <div className="space-y-2 mb-2">
                      {activeProject.fields.objectives.map((obj, idx) => (
                        <div
                          key={idx}
                          className="flex items-center justify-between gap-2 p-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                        >
                          <span className="font-semibold text-slate-500">{idx + 1}.</span>
                          <span className="flex-1 text-slate-800 dark:text-slate-200">{obj}</span>
                          <button
                            onClick={() => handleRemoveObjective(idx)}
                            className="p-1 text-rose-500 hover:bg-rose-50 rounded"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>

                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={newObjectiveText}
                        onChange={(e) => setNewObjectiveText(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && handleAddObjective()}
                        placeholder="Add a secondary objective (e.g., To perform compatibility via FTIR and DSC)..."
                        className="flex-1 px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                      />
                      <button
                        onClick={handleAddObjective}
                        className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold"
                      >
                        Add
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* STAGE 8: STUDY DESIGN */}
              {currentStageId === 'study-design' && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Study Design, Factorial DoE & Controls
                  </label>
                  <textarea
                    rows={6}
                    value={activeProject.fields.studyDesign}
                    onChange={(e) => handleFieldChange('studyDesign', e.target.value)}
                    placeholder="Specify DoE model (e.g., 3² Factorial, Box-Behnken), independent factors, dependent responses, and positive/negative controls..."
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              )}

              {/* STAGE 9: METHODOLOGY */}
              {currentStageId === 'methodology' && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Standard Operating Procedures & Analytical Conditions
                  </label>
                  <textarea
                    rows={6}
                    value={activeProject.fields.methodology}
                    onChange={(e) => handleFieldChange('methodology', e.target.value)}
                    placeholder="Provide exact instrumental parameters, column sizes, temperatures, buffer pH, wavelengths, and dissolution settings..."
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-blue-500 font-mono text-xs"
                  />
                </div>
              )}

              {/* STAGE 10: MATERIALS / DATA */}
              {currentStageId === 'materials-data' && (
                <div className="space-y-3">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                    Reagents, APIs, Polymers & Reference Standards
                  </label>
                  <div className="space-y-1.5 mb-2">
                    {activeProject.fields.materials.map((mat, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between gap-2 p-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                      >
                        <span className="text-slate-800 dark:text-slate-200">• {mat}</span>
                        <button
                          onClick={() => handleRemoveMaterial(idx)}
                          className="p-1 text-rose-500 hover:bg-rose-50 rounded"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>

                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newMaterialText}
                      onChange={(e) => setNewMaterialText(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && handleAddMaterial()}
                      placeholder="e.g., Atorvastatin Calcium (Purity 99.4%, Batch # 2024-09, Gift from Pharma Ltd)..."
                      className="flex-1 px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                    />
                    <button
                      onClick={handleAddMaterial}
                      className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold"
                    >
                      Add Material
                    </button>
                  </div>
                </div>
              )}

              {/* STAGES 11-23: Execution, Analysis, Synthesis, Publication */}
              {currentStageId === 'experiment-computational' && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Laboratory Execution & Bench Records
                  </label>
                  <textarea
                    rows={6}
                    value={activeProject.fields.experimentalDesign}
                    onChange={(e) => handleFieldChange('experimentalDesign', e.target.value)}
                    placeholder="Log daily batch manufacturing observations, reaction yields, or computational simulation parameters..."
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              )}

              {currentStageId === 'data-collection' && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Raw Data Log & Replicate Measurements
                  </label>
                  <textarea
                    rows={6}
                    value={activeProject.fields.dataCollectionNotes}
                    onChange={(e) => handleFieldChange('dataCollectionNotes', e.target.value)}
                    placeholder="Record raw instrumental values (triplicate n=3 absorbance readings, peak areas, cell viabilities, etc.)..."
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-blue-500 font-mono text-xs"
                  />
                </div>
              )}

              {currentStageId === 'data-analysis' && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Statistical Analysis Protocol & Kinetic Modeling
                  </label>
                  <textarea
                    rows={6}
                    value={activeProject.fields.dataAnalysisMethod}
                    onChange={(e) => handleFieldChange('dataAnalysisMethod', e.target.value)}
                    placeholder="Specify normality tests, ANOVA model, post-hoc test (Tukey/Dunnett), and release kinetic equations fitted..."
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              )}

              {currentStageId === 'results' && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Objective Results Narrative
                  </label>
                  <textarea
                    rows={6}
                    value={activeProject.fields.results}
                    onChange={(e) => handleFieldChange('results', e.target.value)}
                    placeholder="Report factual observations, percentages, regression R² values, and exact p-values without speculative interpretation..."
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              )}

              {currentStageId === 'discussion' && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Discussion & Mechanistic Justification
                  </label>
                  <textarea
                    rows={6}
                    value={activeProject.fields.discussion}
                    onChange={(e) => handleFieldChange('discussion', e.target.value)}
                    placeholder="Explain the underlying molecular mechanisms, compare with published studies, and explain any unexpected phenomena..."
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              )}

              {currentStageId === 'conclusion' && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Conclusion & Core Takeaway
                  </label>
                  <textarea
                    rows={5}
                    value={activeProject.fields.conclusion}
                    onChange={(e) => handleFieldChange('conclusion', e.target.value)}
                    placeholder="Summarize the decisive findings, answering the research question and stating practical translational significance..."
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              )}

              {currentStageId === 'limitations' && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Study Limitations & Boundaries
                  </label>
                  <textarea
                    rows={5}
                    value={activeProject.fields.limitations}
                    onChange={(e) => handleFieldChange('limitations', e.target.value)}
                    placeholder="Acknowledge in-vitro vs in-vivo models, detection thresholds, sample constraints, and stability timelines..."
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              )}

              {currentStageId === 'future-work' && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Future Research Directions & Scale-Up Plans
                  </label>
                  <textarea
                    rows={5}
                    value={activeProject.fields.futureWork}
                    onChange={(e) => handleFieldChange('futureWork', e.target.value)}
                    placeholder="Propose specific follow-up studies (e.g., in-vivo pharmacokinetic trials, scale-up continuous processing)..."
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              )}

              {currentStageId === 'journal-selection' && (
                <div className="space-y-3">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                    Target Indexed Peer-Reviewed Journals
                  </label>
                  <div className="space-y-1.5 mb-2">
                    {activeProject.fields.targetJournals.map((jnl, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between gap-2 p-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                      >
                        <span className="text-slate-800 dark:text-slate-200">📖 {jnl}</span>
                        <button
                          onClick={() => handleRemoveJournal(idx)}
                          className="p-1 text-rose-500 hover:bg-rose-50 rounded"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>

                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newJournalText}
                      onChange={(e) => setNewJournalText(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && handleAddJournal()}
                      placeholder="e.g., International Journal of Pharmaceutics (Elsevier, Q1)..."
                      className="flex-1 px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                    />
                    <button
                      onClick={handleAddJournal}
                      className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold"
                    >
                      Add Journal
                    </button>
                  </div>
                </div>
              )}

              {/* STAGES (Catch-all for manuscript, submission, revision, publication) */}
              {(currentStageId === 'manuscript' ||
                currentStageId === 'submission' ||
                currentStageId === 'revision' ||
                currentStageId === 'publication') && (
                <div className="space-y-3">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                    References & Academic Citations Catalog
                  </label>
                  <div className="space-y-1.5 mb-2">
                    {activeProject.fields.references.map((rf, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between gap-2 p-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-serif"
                      >
                        <span className="text-slate-800 dark:text-slate-200">[{idx + 1}] {rf}</span>
                        <button
                          onClick={() => handleRemoveRef(idx)}
                          className="p-1 text-rose-500 hover:bg-rose-50 rounded"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>

                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newRefText}
                      onChange={(e) => setNewRefText(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && handleAddRef()}
                      placeholder="Add citation: Author, A. (Year). Title. Journal, Vol(Issue), Pages..."
                      className="flex-1 px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                    />
                    <button
                      onClick={handleAddRef}
                      className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold"
                    >
                      Add Reference
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Quality Checklist Gatekeeper */}
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                  <ListChecks className="w-4 h-4 text-blue-600" />
                  Stage Quality Checklist:
                </span>
                <span
                  className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                    isStageReady
                      ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                      : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                  }`}
                >
                  {passedChecksCount}/{stageChecks.length} Passed
                </span>
              </div>

              <div className="space-y-1.5 pt-1">
                {stageChecks.map((chk) => {
                  const k = `${currentStageId}-${chk.id}`;
                  const checked = activeProject.stageChecklistProgress[k];
                  return (
                    <label
                      key={chk.id}
                      className="flex items-center gap-2.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer select-none"
                    >
                      <input
                        type="checkbox"
                        checked={checked || false}
                        onChange={() => handleToggleCheck(currentStageId, chk.id)}
                        className="rounded text-blue-600 focus:ring-blue-500"
                      />
                      <span className={checked ? 'line-through text-slate-400' : ''}>
                        {chk.item}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Navigation Controls Footer */}
          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-4 flex-wrap">
            <button
              onClick={handlePrevStage}
              disabled={currentStageIndex === 0}
              className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 disabled:opacity-40 text-xs font-semibold flex items-center gap-1.5 hover:bg-slate-50 transition"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Previous Stage</span>
            </button>

            <div className="flex items-center gap-2">
              <button
                onClick={handleNextStage}
                className="px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1.5 transition shadow-sm"
              >
                <span>Save & Continue to Next Stage</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* New Project Modal */}
      {newProjectModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full p-6 border border-slate-200 dark:border-slate-800 shadow-2xl space-y-4 animate-scaleUp">
            <h3 className="font-bold text-lg text-slate-900 dark:text-slate-100">
              Start a New Research Project
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Create a structured research workspace to navigate the 23-stage pharmaceutical roadmap.
            </p>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Project Title / Topic
                </label>
                <input
                  type="text"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="e.g., Formulation of Gastroretentive Floating Tablets of..."
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Pharmaceutical Discipline
                </label>
                <select
                  value={newDiscipline}
                  onChange={(e) => setNewDiscipline(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                >
                  <option value="Pharmaceutics">Pharmaceutics & Drug Delivery</option>
                  <option value="Pharmacology">Pharmacology & Toxicology</option>
                  <option value="Pharmaceutical Chemistry">Pharmaceutical Chemistry</option>
                  <option value="Medicinal Chemistry">Medicinal Chemistry & Drug Discovery</option>
                  <option value="Pharmacognosy">Pharmacognosy & Natural Products</option>
                  <option value="Pharmaceutical Analysis">Pharmaceutical Analysis</option>
                  <option value="Clinical Pharmacy">Clinical Pharmacy & Pharmacovigilance</option>
                  <option value="Bioinformatics">Bioinformatics & Computational</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Complexity Level
                </label>
                <select
                  value={newLevel}
                  onChange={(e) => setNewLevel(e.target.value as any)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                >
                  <option value="Beginner">Beginner (Undergraduate / Initial Project)</option>
                  <option value="Intermediate">Intermediate (Master\'s / Thesis Project)</option>
                  <option value="Advanced">Advanced (Doctoral / Industry R&D)</option>
                </select>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                onClick={() => setNewProjectModalOpen(false)}
                className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  if (newTitle.trim()) {
                    onCreateProject(newTitle.trim(), newDiscipline, newLevel);
                    setNewTitle('');
                    setNewProjectModalOpen(false);
                  }
                }}
                disabled={!newTitle.trim()}
                className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold disabled:opacity-50"
              >
                Create Project
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Generated Report / Proposal Modal */}
      {reportModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-4xl w-full h-[85vh] p-6 border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col space-y-4 animate-scaleUp">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <FileText className="w-5 h-5 text-blue-600" />
                <h3 className="font-bold text-base text-slate-900 dark:text-slate-100">
                  Structured Research Proposal & Manuscript Draft
                </h3>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={handleCopyReport}
                  className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-300 text-xs font-semibold flex items-center gap-1.5"
                >
                  {copiedReport ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedReport ? 'Copied!' : 'Copy Markdown'}</span>
                </button>
                <button
                  onClick={() => window.print()}
                  className="px-3 py-1.5 rounded-lg bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300 hover:bg-blue-100 text-xs font-semibold flex items-center gap-1.5"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print Document</span>
                </button>
                <button
                  onClick={() => setReportModalOpen(false)}
                  className="p-1.5 text-slate-400 hover:text-slate-700"
                >
                  ✕
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 rounded-xl bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-800 font-mono text-xs text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed select-text custom-scrollbar">
              {generateMarkdownReport()}
            </div>

            <div className="text-[11px] text-slate-500 flex items-center justify-between border-t border-slate-100 dark:border-slate-800 pt-2">
              <span>RxScholar Research Academy • Compliant with ICMJE & IMRaD reporting structure</span>
              <span>Always verify factual citations with original literature repositories</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
