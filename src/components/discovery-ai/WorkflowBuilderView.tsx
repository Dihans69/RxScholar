import React, { useState } from 'react';
import {
  CheckCircle2,
  Download,
  GitBranch,
  Link2,
  Loader2,
  Play,
  Plus,
  Save,
  Trash2,
} from 'lucide-react';
import { DiscoveryAiClient } from '../../services/discoveryAiService';
import type {
  DiscoveryProject,
  DiscoveryWorkflow,
  DiscoveryWorkflowRun,
  WorkflowNode,
  WorkflowNodeType,
} from '../../types/discoveryAi';

interface WorkflowBuilderViewProps {
  workflows: DiscoveryWorkflow[];
  runs: DiscoveryWorkflowRun[];
  activeProject?: DiscoveryProject;
  isAuthenticated: boolean;
  onWorkflowSaved: (w: DiscoveryWorkflow) => void;
  onWorkflowDeleted: (id: string) => void;
  onRunCompleted: (r: DiscoveryWorkflowRun) => void;
}

const NODE_LIBRARY: Array<{ type: WorkflowNodeType; label: string; color: string }> = [
  { type: 'research_question', label: 'Research Question', color: 'border-slate-400 bg-slate-50 dark:bg-slate-800' },
  { type: 'protein_retrieval', label: 'Protein Retrieval', color: 'border-teal-500 bg-teal-50 dark:bg-teal-950/40' },
  { type: 'sequence_analysis', label: 'Sequence Analysis', color: 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40' },
  { type: 'structure_prediction', label: 'Structure Prediction', color: 'border-amber-500 bg-amber-50 dark:bg-amber-950/40' },
  { type: 'pocket_detection', label: 'Pocket Detection', color: 'border-amber-500 bg-amber-50 dark:bg-amber-950/40' },
  { type: 'ligand_retrieval', label: 'Ligand Retrieval', color: 'border-sky-500 bg-sky-50 dark:bg-sky-950/40' },
  { type: 'molecular_docking', label: 'Molecular Docking', color: 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950/40' },
  { type: 'virtual_screening', label: 'Virtual Screening', color: 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950/40' },
  { type: 'admet_prediction', label: 'ADMET Prediction', color: 'border-rose-500 bg-rose-50 dark:bg-rose-950/40' },
  { type: 'molecular_dynamics', label: 'Molecular Dynamics', color: 'border-violet-500 bg-violet-50 dark:bg-violet-950/40' },
  { type: 'literature_analysis', label: 'Literature Analysis', color: 'border-sky-500 bg-sky-50 dark:bg-sky-950/40' },
  { type: 'report_generation', label: 'Report Generation', color: 'border-teal-600 bg-teal-50 dark:bg-teal-950/40' },
];

export const WorkflowBuilderView: React.FC<WorkflowBuilderViewProps> = ({
  workflows,
  runs,
  activeProject,
  isAuthenticated,
  onWorkflowSaved,
  onWorkflowDeleted,
  onRunCompleted,
}) => {
  const [selectedId, setSelectedId] = useState<string>(workflows[0]?.id || '');
  const currentWf = workflows.find((w) => w.id === selectedId) || workflows[0];
  const [draftName, setDraftName] = useState(currentWf?.name || 'New Discovery Workflow');
  const [nodes, setNodes] = useState<WorkflowNode[]>(currentWf?.nodes || []);
  const [edges, setEdges] = useState(currentWf?.edges || []);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [connectFrom, setConnectFrom] = useState<string | null>(null);
  const [validation, setValidation] = useState<{ valid: boolean; errors: string[]; warnings: string[] } | null>(null);
  const [activeRun, setActiveRun] = useState<DiscoveryWorkflowRun | null>(runs[0] || null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadWorkflow = (wf: DiscoveryWorkflow) => {
    setSelectedId(wf.id);
    setDraftName(wf.name);
    setNodes(wf.nodes);
    setEdges(wf.edges);
    setSelectedNodeId(null);
    setConnectFrom(null);
    setValidation(null);
  };

  const addNode = (type: WorkflowNodeType, label: string) => {
    const id = `n_${Date.now().toString(36).slice(-4)}`;
    const newNode: WorkflowNode = {
      id,
      type,
      label,
      x: 60 + (nodes.length % 4) * 230,
      y: 60 + Math.floor(nodes.length / 4) * 140,
      params: type === 'protein_retrieval' ? { query: 'EGFR' } : type === 'ligand_retrieval' ? { query: 'erlotinib' } : {},
    };
    setNodes([...nodes, newNode]);
    setSelectedNodeId(id);
  };

  const removeNode = (id: string) => {
    setNodes(nodes.filter((n) => n.id !== id));
    setEdges(edges.filter((e) => e.from !== id && e.to !== id));
    if (selectedNodeId === id) setSelectedNodeId(null);
  };

  const handleNodeClick = (id: string) => {
    if (connectFrom && connectFrom !== id) {
      if (!edges.some((e) => e.from === connectFrom && e.to === id)) {
        setEdges([...edges, { id: `e_${Date.now().toString(36)}`, from: connectFrom, to: id }]);
      }
      setConnectFrom(null);
      return;
    }
    setSelectedNodeId(id);
  };

  const handleValidate = async () => {
    setError(null);
    try {
      const res = await DiscoveryAiClient.validateWorkflow(nodes, edges);
      setValidation({ valid: res.valid, errors: res.errors, warnings: res.warnings });
    } catch (e: any) {
      setError(e?.message || 'Validation failed.');
    }
  };

  const handleSave = async () => {
    if (!isAuthenticated) return setError('Sign in to save custom workflows.');
    setBusy(true);
    setError(null);
    try {
      const res = await DiscoveryAiClient.saveWorkflow({
        id: currentWf?.isTemplate ? undefined : currentWf?.id,
        name: draftName,
        description: currentWf?.description || 'Custom Discovery AI workflow',
        projectId: activeProject?.id,
        nodes,
        edges,
      });
      onWorkflowSaved(res.workflow);
      setSelectedId(res.workflow.id);
    } catch (e: any) {
      setError(e?.message || 'Save failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleExecute = async () => {
    if (!isAuthenticated) return setError('Sign in to execute Discovery AI workflows.');
    setBusy(true);
    setError(null);
    try {
      let wfId = currentWf?.id;
      if (!wfId || (!currentWf?.isTemplate && currentWf)) {
        const saved = await DiscoveryAiClient.saveWorkflow({
          id: currentWf?.isTemplate ? undefined : currentWf?.id,
          name: draftName,
          description: currentWf?.description || 'Discovery workflow',
          projectId: activeProject?.id,
          nodes,
          edges,
        });
        onWorkflowSaved(saved.workflow);
        wfId = saved.workflow.id;
        setSelectedId(wfId);
      }
      const res = await DiscoveryAiClient.executeWorkflow(wfId, activeProject?.id);
      setActiveRun(res.run);
      onRunCompleted(res.run);
    } catch (e: any) {
      setError(e?.message || 'Workflow execution failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify({ name: draftName, nodes, edges }, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${draftName.replace(/[^a-z0-9]+/gi, '_').toLowerCase()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const selectedNode = nodes.find((n) => n.id === selectedNodeId);
  const canvasWidth = Math.max(920, ...nodes.map((n) => n.x + 220));
  const canvasHeight = Math.max(380, ...nodes.map((n) => n.y + 120));

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <GitBranch className="h-5 w-5 text-indigo-600" />
            <h2 className="text-base font-bold text-slate-900 dark:text-white">No-Code AI Workflow Builder</h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedId}
              onChange={(e) => {
                const wf = workflows.find((w) => w.id === e.target.value);
                if (wf) loadWorkflow(wf);
              }}
              className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
            >
              {workflows.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}{w.isTemplate ? ' (Template)' : ''}
                </option>
              ))}
            </select>
            <button onClick={handleValidate} className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1">
              <CheckCircle2 className="h-3.5 w-3.5" /> Validate
            </button>
            <button onClick={handleSave} disabled={busy} className="px-3 py-1.5 rounded-lg border border-teal-500 text-teal-700 dark:text-teal-300 text-xs font-semibold hover:bg-teal-50 dark:hover:bg-teal-950/40 inline-flex items-center gap-1">
              <Save className="h-3.5 w-3.5" /> Save
            </button>
            <button onClick={handleExportJson} className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1">
              <Download className="h-3.5 w-3.5" /> JSON
            </button>
            {currentWf && !currentWf.isTemplate && (
              <button
                onClick={async () => {
                  await DiscoveryAiClient.deleteWorkflow(currentWf.id);
                  onWorkflowDeleted(currentWf.id);
                }}
                className="p-1.5 rounded-lg border border-rose-300 text-rose-600 hover:bg-rose-50"
                title="Delete workflow"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
            <button onClick={handleExecute} disabled={busy} className="px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold inline-flex items-center gap-1.5">
              {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
              Execute Workflow
            </button>
          </div>
        </div>

        <input
          value={draftName}
          onChange={(e) => setDraftName(e.target.value)}
          className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-semibold"
        />

        <div className="flex flex-wrap gap-1.5">
          {NODE_LIBRARY.map((item) => (
            <button
              key={item.type}
              onClick={() => addNode(item.type, item.label)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:border-teal-500 text-[11px] font-medium"
            >
              <Plus className="h-3 w-3 text-teal-600" />
              {item.label}
            </button>
          ))}
        </div>

        {error && <div className="rounded-xl border border-rose-200 bg-rose-50 dark:bg-rose-950/40 p-2.5 text-xs text-rose-700 dark:text-rose-300">{error}</div>}
        {validation && (
          <div className={`rounded-xl border p-3 text-xs space-y-1 ${validation.valid ? 'border-emerald-200 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-200' : 'border-rose-200 bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-200'}`}>
            <p className="font-bold">{validation.valid ? 'DAG validation passed.' : 'Workflow has structural errors:'}</p>
            {validation.errors.map((e, i) => <p key={i}>• {e}</p>)}
            {validation.warnings.map((w, i) => <p key={i} className="text-amber-700 dark:text-amber-300">⚠ {w}</p>)}
          </div>
        )}
      </div>

      {/* Visual DAG Canvas */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 overflow-auto p-2">
        <div className="relative" style={{ width: canvasWidth, height: canvasHeight }}>
          <svg className="absolute inset-0 pointer-events-none" width={canvasWidth} height={canvasHeight}>
            <defs>
              <marker id="wf-arrow" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
                <polygon points="0 0, 8 3, 0 6" fill="#64748b" />
              </marker>
            </defs>
            {edges.map((e) => {
              const from = nodes.find((n) => n.id === e.from);
              const to = nodes.find((n) => n.id === e.to);
              if (!from || !to) return null;
              return (
                <line
                  key={e.id}
                  x1={from.x + 170}
                  y1={from.y + 34}
                  x2={to.x}
                  y2={to.y + 34}
                  stroke="#64748b"
                  strokeWidth={2}
                  markerEnd="url(#wf-arrow)"
                />
              );
            })}
          </svg>

          {nodes.map((n) => {
            const lib = NODE_LIBRARY.find((l) => l.type === n.type);
            const runState = activeRun?.nodeStates.find((ns) => ns.nodeId === n.id);
            const isSelected = selectedNodeId === n.id;
            const isSource = connectFrom === n.id;
            return (
              <div
                key={n.id}
                onClick={() => handleNodeClick(n.id)}
                style={{ left: n.x, top: n.y, width: 170 }}
                className={`absolute rounded-xl border-2 p-2.5 cursor-pointer shadow-xs transition ${lib?.color || 'border-slate-400 bg-white dark:bg-slate-800'} ${isSelected ? 'ring-2 ring-teal-500' : ''} ${isSource ? 'ring-2 ring-indigo-500' : ''}`}
              >
                <div className="flex items-start justify-between gap-1">
                  <p className="text-[11px] font-bold text-slate-900 dark:text-white leading-tight">{n.label}</p>
                  <button
                    onClick={(ev) => {
                      ev.stopPropagation();
                      removeNode(n.id);
                    }}
                    className="text-slate-400 hover:text-rose-600 text-[10px]"
                    title="Remove node"
                  >
                    ✕
                  </button>
                </div>
                <p className="text-[9px] uppercase tracking-wider text-slate-500 mt-1">{n.type.replace(/_/g, ' ')}</p>
                {runState && (
                  <p className={`text-[10px] font-semibold mt-1.5 ${
                    runState.status === 'completed'
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : runState.status === 'configuration_required'
                      ? 'text-amber-700 dark:text-amber-300'
                      : runState.status === 'failed'
                      ? 'text-rose-700 dark:text-rose-300'
                      : 'text-slate-500'
                  }`}>
                    {runState.status.replace(/_/g, ' ')}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Selected Node Inspector */}
      {selectedNode && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-3 flex-1">
            <div>
              <span className="text-[10px] uppercase text-slate-500 block">Selected Step</span>
              <input
                value={selectedNode.label}
                onChange={(e) => setNodes(nodes.map((n) => (n.id === selectedNode.id ? { ...n, label: e.target.value } : n)))}
                className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-semibold"
              />
            </div>
            <div>
              <span className="text-[10px] uppercase text-slate-500 block">Query / Objective Param</span>
              <input
                value={String(selectedNode.params.query || selectedNode.params.objective || '')}
                onChange={(e) =>
                  setNodes(
                    nodes.map((n) =>
                      n.id === selectedNode.id
                        ? { ...n, params: { ...n.params, query: e.target.value, objective: e.target.value } }
                        : n
                    )
                  )
                }
                placeholder="e.g., P00533, erlotinib"
                className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
          </div>
          <button
            onClick={() => setConnectFrom(connectFrom === selectedNode.id ? null : selectedNode.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1 border ${
              connectFrom === selectedNode.id ? 'bg-indigo-600 text-white border-indigo-600' : 'border-indigo-400 text-indigo-700 dark:text-indigo-300'
            }`}
          >
            <Link2 className="h-3.5 w-3.5" />
            {connectFrom === selectedNode.id ? 'Click target node…' : 'Connect From This Step'}
          </button>
        </div>
      )}

      {/* Execution Run Logs */}
      {activeRun && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Latest Run: {activeRun.workflowName}
            </h3>
            <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
              activeRun.status === 'completed'
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : activeRun.status === 'partial'
                ? 'bg-amber-50 text-amber-800 border-amber-200'
                : 'bg-rose-50 text-rose-700 border-rose-200'
            }`}>
              {activeRun.status}
            </span>
          </div>
          {activeRun.errorSummary && <p className="text-xs text-amber-800 dark:text-amber-300">{activeRun.errorSummary}</p>}
          <div className="space-y-1.5">
            {activeRun.nodeStates.map((ns) => (
              <div key={ns.nodeId} className="rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 p-2.5 text-xs flex flex-wrap justify-between gap-2">
                <div>
                  <span className="font-semibold text-slate-900 dark:text-white">{ns.label}</span>
                  <span className="text-slate-500 ml-2">{ns.outputSummary || ns.errorMessage || ''}</span>
                </div>
                <span className="font-mono text-[11px] uppercase">{ns.status.replace(/_/g, ' ')}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
