import React, { useState } from 'react';
import {
  FolderKanban,
  Plus,
  CheckCircle2,
  Clock,
  AlertCircle,
  FileText,
  Paperclip,
  Calendar,
  Sparkles,
  Users,
  Target,
  FlaskConical,
  Trash2,
  Edit,
  ExternalLink,
  ShieldCheck,
  Tag,
} from 'lucide-react';
import {
  ResearchProject,
  ResearchProjectTask,
  ResearchProjectResult,
  EvidenceClassification,
} from '../../types';
import { EvidenceClassificationBadge } from './EvidenceClassificationBadge';

interface ProjectWorkspaceViewProps {
  projects: ResearchProject[];
  activeProjectId?: string;
  onSelectProject: (projectId: string) => void;
  onSaveProject: (project: ResearchProject) => void;
  onCreateNewProject: () => void;
  onLaunchAIForProject?: (project: ResearchProject) => void;
}

export const ProjectWorkspaceView: React.FC<ProjectWorkspaceViewProps> = ({
  projects,
  activeProjectId,
  onSelectProject,
  onSaveProject,
  onCreateNewProject,
  onLaunchAIForProject,
}) => {
  const activeProject =
    projects.find((p) => p.id === activeProjectId) || projects[0];

  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newResultTitle, setNewResultTitle] = useState('');
  const [newResultSummary, setNewResultSummary] = useState('');
  const [newResultType, setNewResultType] = useState<EvidenceClassification>('Experimental Result');
  const [showResultForm, setShowResultForm] = useState(false);
  const [newNote, setNewNote] = useState('');

  if (!activeProject) {
    return (
      <div className="text-center py-16 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800">
        <FolderKanban className="w-12 h-12 text-slate-400 mx-auto mb-3" />
        <h3 className="text-base font-bold text-slate-800 dark:text-slate-200">No Research Projects Yet</h3>
        <p className="text-xs text-slate-500 mt-1 mb-4">Start your first drug discovery or formulation project.</p>
        <button
          onClick={onCreateNewProject}
          className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold rounded-lg shadow-xs"
        >
          Create Project
        </button>
      </div>
    );
  }

  const handleToggleTask = (taskId: string) => {
    const updatedTasks = activeProject.tasks.map((t) => {
      if (t.id === taskId) {
        return {
          ...t,
          status: t.status === 'done' ? ('in_progress' as const) : ('done' as const),
        };
      }
      return t;
    });
    onSaveProject({
      ...activeProject,
      tasks: updatedTasks,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;

    const newTask: ResearchProjectTask = {
      id: `task-${Date.now()}`,
      title: newTaskTitle.trim(),
      status: 'todo',
      priority: 'medium',
      stage: 'discovery',
      tags: ['Project-Task'],
      dueDate: new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0],
    };

    onSaveProject({
      ...activeProject,
      tasks: [...activeProject.tasks, newTask],
      updatedAt: new Date().toISOString(),
    });
    setNewTaskTitle('');
  };

  const handleAddResult = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newResultTitle.trim()) return;

    const newRes: ResearchProjectResult = {
      id: `res-${Date.now()}`,
      title: newResultTitle.trim(),
      summary: newResultSummary.trim() || 'Experimental observation recorded.',
      evidenceType: newResultType,
      category: 'in_vitro',
      metrics: {},
      date: new Date().toISOString().split('T')[0],
    };

    onSaveProject({
      ...activeProject,
      results: [...activeProject.results, newRes],
      updatedAt: new Date().toISOString(),
    });

    setNewResultTitle('');
    setNewResultSummary('');
    setShowResultForm(false);
  };

  const handleAddNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNote.trim()) return;

    onSaveProject({
      ...activeProject,
      notes: activeProject.notes ? `${activeProject.notes}\n\n• ${newNote.trim()}` : `• ${newNote.trim()}`,
      updatedAt: new Date().toISOString(),
    });
    setNewNote('');
  };

  const completedTasks = activeProject.tasks.filter((t) => t.status === 'done').length;
  const progressPercent =
    activeProject.tasks.length > 0
      ? Math.round((completedTasks / activeProject.tasks.length) * 100)
      : 0;

  return (
    <div className="space-y-6">
      {/* Top Project Selector & Header */}
      <div className="bg-white dark:bg-slate-900 rounded-xl p-5 border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <select
            value={activeProject.id}
            onChange={(e) => onSelectProject(e.target.value)}
            className="px-3.5 py-2 text-xs font-bold bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
          >
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.therapeuticArea})
              </option>
            ))}
          </select>

          <span className="px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
            Stage: {activeProject.stage.toUpperCase()}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {onLaunchAIForProject && (
            <button
              onClick={() => onLaunchAIForProject(activeProject)}
              className="inline-flex items-center gap-1.5 px-3 py-2 bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 text-xs font-semibold rounded-lg hover:bg-blue-100 transition"
            >
              <Sparkles className="w-3.5 h-3.5" />
              AI Project Advisor
            </button>
          )}

          <button
            onClick={onCreateNewProject}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold rounded-lg shadow-xs transition"
          >
            <Plus className="w-4 h-4" />
            New Research Project
          </button>
        </div>
      </div>

      {/* Project Overview Card */}
      <div className="bg-white dark:bg-slate-900 rounded-xl p-6 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
          <div>
            <span className="text-xs font-semibold text-blue-600 dark:text-blue-400 uppercase tracking-wider">
              {activeProject.therapeuticArea}
            </span>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white mt-0.5">
              {activeProject.name}
            </h2>
          </div>
          <div className="text-xs text-slate-500">
            Target: <strong className="text-slate-800 dark:text-slate-200">{activeProject.targetName}</strong>
          </div>
        </div>

        {/* Objective & Question */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800">
            <h4 className="font-bold text-slate-900 dark:text-white uppercase tracking-wider mb-1">
              Research Objective
            </h4>
            <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
              {activeProject.objective}
            </p>
          </div>

          <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800">
            <h4 className="font-bold text-slate-900 dark:text-white uppercase tracking-wider mb-1">
              Research Question & Hypothesis
            </h4>
            <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
              <strong>Question:</strong> {activeProject.researchQuestion}
            </p>
            <p className="text-slate-600 dark:text-slate-400 mt-1">
              <strong>Hypothesis:</strong> {activeProject.hypothesis}
            </p>
          </div>
        </div>

        {/* Candidate Compounds Chips */}
        <div>
          <h4 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider mb-2 flex items-center justify-between">
            <span>Investigated Candidate Compounds ({activeProject.candidateCompounds.length})</span>
            <span className="text-[10px] text-slate-400">Chemical structures linked</span>
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
            {activeProject.candidateCompounds.map((cand) => (
              <div
                key={cand.id}
                className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 flex flex-col justify-between text-xs"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900 dark:text-white">{cand.name}</span>
                    <span className="font-mono text-[10px] text-blue-600 font-semibold">{cand.role}</span>
                  </div>
                  <div className="font-mono text-[10px] text-slate-400 mt-0.5">{cand.formula || 'Molecular structure linked'}</div>
                </div>
                <div className="mt-2 text-[11px] text-slate-600 dark:text-slate-300 pt-1.5 border-t border-slate-100 dark:border-slate-800">
                  {cand.smiles ? `SMILES: ${cand.smiles.slice(0, 18)}…` : 'Synthesis pending'}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Grid of Tasks, Results, Notes, and Files */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Tasks & Timeline Checklist */}
        <div className="lg:col-span-6 space-y-4">
          <div className="bg-white dark:bg-slate-900 rounded-xl p-5 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <span>Project Tasks & Milestones</span>
                <span className="text-xs font-normal text-slate-500">
                  ({completedTasks}/{activeProject.tasks.length} Completed)
                </span>
              </h3>
              <span className="text-xs font-mono font-bold text-blue-600 dark:text-blue-400">
                {progressPercent}%
              </span>
            </div>

            {/* Progress Bar */}
            <div className="w-full bg-slate-100 dark:bg-slate-800 h-2 rounded-full overflow-hidden">
              <div
                className="bg-blue-600 h-full rounded-full transition-all duration-300"
                style={{ width: `${progressPercent}%` }}
              />
            </div>

            {/* Task Item List */}
            <div className="space-y-2">
              {activeProject.tasks.map((task) => (
                <div
                  key={task.id}
                  onClick={() => handleToggleTask(task.id)}
                  className={`p-3 rounded-lg border cursor-pointer transition flex items-center justify-between text-xs ${
                    task.status === 'done'
                      ? 'bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-800 text-slate-400 line-through'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:border-blue-400'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <input
                      type="checkbox"
                      checked={task.status === 'done'}
                      onChange={() => {}}
                      className="rounded text-blue-600 focus:ring-blue-500 h-4 w-4"
                    />
                    <span className="font-medium">{task.title}</span>
                  </div>
                  {task.dueDate && (
                    <span className="text-[10px] text-slate-400 font-mono flex items-center gap-1">
                      <Calendar className="w-3 h-3" /> {task.dueDate}
                    </span>
                  )}
                </div>
              ))}
            </div>

            {/* Add Task Form */}
            <form onSubmit={handleAddTask} className="flex gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <input
                type="text"
                placeholder="Add new research task..."
                value={newTaskTitle}
                onChange={(e) => setNewTaskTitle(e.target.value)}
                className="flex-1 px-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
              />
              <button
                type="submit"
                className="px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold rounded-lg transition"
              >
                Add
              </button>
            </form>
          </div>

          {/* Project Notes & Observations */}
          <div className="bg-white dark:bg-slate-900 rounded-xl p-5 border border-slate-200 dark:border-slate-800 shadow-xs space-y-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Project Notes & Observations
            </h3>
            <div className="p-3 bg-slate-50 dark:bg-slate-800/50 rounded-lg text-xs text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-wrap max-h-40 overflow-y-auto">
              {activeProject.notes || 'No project notes recorded yet.'}
            </div>

            <form onSubmit={handleAddNote} className="flex gap-2">
              <input
                type="text"
                placeholder="Append quick note..."
                value={newNote}
                onChange={(e) => setNewNote(e.target.value)}
                className="flex-1 px-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
              />
              <button
                type="submit"
                className="px-3 py-1.5 bg-slate-800 dark:bg-slate-700 text-white text-xs font-semibold rounded-lg hover:bg-slate-700 transition"
              >
                Append
              </button>
            </form>
          </div>
        </div>

        {/* Right Column: Structured Results with Evidence Badges */}
        <div className="lg:col-span-6 space-y-4">
          <div className="bg-white dark:bg-slate-900 rounded-xl p-5 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <span>Classified Findings & Experimental Results</span>
                <span className="text-xs font-normal text-slate-500">
                  ({activeProject.results.length})
                </span>
              </h3>

              <button
                onClick={() => setShowResultForm(!showResultForm)}
                className="inline-flex items-center gap-1 text-xs text-blue-600 dark:text-blue-400 font-semibold hover:underline"
              >
                <Plus className="w-3.5 h-3.5" /> Record Result
              </button>
            </div>

            {showResultForm && (
              <form onSubmit={handleAddResult} className="p-3.5 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700 space-y-3">
                <h4 className="text-xs font-bold text-slate-900 dark:text-white">Record Scientific Finding</h4>
                <div>
                  <input
                    type="text"
                    required
                    placeholder="Result title (e.g. In Vitro IC50 = 6.4 nM)"
                    value={newResultTitle}
                    onChange={(e) => setNewResultTitle(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <textarea
                    rows={2}
                    placeholder="Summary of findings, assays, or parameters..."
                    value={newResultSummary}
                    onChange={(e) => setNewResultSummary(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                  />
                </div>
                <div className="flex items-center justify-between">
                  <select
                    value={newResultType}
                    onChange={(e) => setNewResultType(e.target.value as EvidenceClassification)}
                    className="px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                  >
                    <option value="Experimental Result">Experimental Result</option>
                    <option value="Computational Prediction">Computational Prediction</option>
                    <option value="Published Evidence">Published Evidence</option>
                    <option value="Research Hypothesis">Research Hypothesis</option>
                  </select>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowResultForm(false)}
                      className="px-3 py-1 text-xs text-slate-500 hover:bg-slate-200 rounded"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-3 py-1 bg-blue-600 text-white text-xs font-semibold rounded hover:bg-blue-500"
                    >
                      Save
                    </button>
                  </div>
                </div>
              </form>
            )}

            {/* Results List */}
            <div className="space-y-3">
              {activeProject.results.map((res) => (
                <div
                  key={res.id}
                  className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 flex flex-col justify-between gap-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                      {res.title}
                    </h4>
                    <EvidenceClassificationBadge type={res.evidenceType} size="sm" />
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    {res.summary}
                  </p>
                  <div className="text-[10px] text-slate-400 pt-1 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                    <span>Recorded: {res.date}</span>
                    {res.attachments && res.attachments.length > 0 && (
                      <span className="font-mono text-blue-600">{res.attachments.length} attachment(s)</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Files & Project Timeline Milestones */}
          <div className="bg-white dark:bg-slate-900 rounded-xl p-5 border border-slate-200 dark:border-slate-800 shadow-xs space-y-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Project Milestones Timeline
            </h3>
            <div className="space-y-2">
              {activeProject.timeline?.map((m) => (
                <div
                  key={m.id}
                  className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs"
                >
                  <div className="flex items-center gap-2">
                    <span
                      className={`w-2 h-2 rounded-full ${
                        m.status === 'completed'
                          ? 'bg-emerald-500'
                          : m.status === 'in_progress'
                          ? 'bg-blue-500'
                          : 'bg-slate-300'
                      }`}
                    />
                    <span className="font-semibold text-slate-900 dark:text-white">{m.title}</span>
                  </div>
                  <span className="text-[10px] text-slate-400 font-mono">{m.targetDate}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
