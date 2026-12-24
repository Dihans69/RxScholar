import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Clock,
  GitCompare,
  Plus,
  RefreshCw,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { KnowledgeIntelligenceClient } from '../../../services/knowledgeIntelligenceClient';
import type {
  ContentVersionSnapshot,
  EducationalContentRecord,
  FreshnessAlertRecord,
  ResearchTopicRecord,
} from '../../../types/researchIntelligence';

interface VersioningFreshnessPanelProps {
  onNotify?: (msg: string) => void;
}

export const VersioningFreshnessPanel: React.FC<VersioningFreshnessPanelProps> = ({
  onNotify,
}) => {
  const [topics, setTopics] = useState<ResearchTopicRecord[]>([]);
  const [contents, setContents] = useState<EducationalContentRecord[]>([]);
  const [versions, setVersions] = useState<ContentVersionSnapshot[]>([]);
  const [freshness, setFreshness] = useState<FreshnessAlertRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Create Topic form
  const [showNewTopic, setShowNewTopic] = useState(false);
  const [topicName, setTopicName] = useState('');
  const [topicCategory, setTopicCategory] = useState('Pharmacology');
  const [topicDesc, setTopicDesc] = useState('');
  const [topicPriority, setTopicPriority] = useState<'high' | 'medium' | 'low'>('high');

  // Topic Expansion state
  const [expandingTopicId, setExpandingTopicId] = useState<string | null>(null);
  const [expandDepth, setExpandDepth] = useState<'basic' | 'detailed' | 'advanced'>('detailed');

  // Selected version diff view
  const [selectedVersion, setSelectedVersion] = useState<ContentVersionSnapshot | null>(null);

  // Admin Gemini Scientific Action Lab
  const [aiAction, setAiAction] = useState<string>('generateMCQs');
  const [aiSubjectInput, setAiSubjectInput] = useState('Beta-Lactam Antibiotics & Resistance Mechanisms');
  const [aiRunning, setAiRunning] = useState(false);
  const [aiOutput, setAiOutput] = useState<any | null>(null);

  const loadAll = async () => {
    setLoading(true);
    setError(null);
    try {
      const [t, c, v, f] = await Promise.all([
        KnowledgeIntelligenceClient.getV2Topics(),
        KnowledgeIntelligenceClient.getV2EducationalContent(),
        KnowledgeIntelligenceClient.getV2Versions(),
        KnowledgeIntelligenceClient.getFreshnessAlerts(),
      ]);
      setTopics(t);
      setContents(c);
      setVersions(v);
      setFreshness(f);
      if (v.length > 0 && !selectedVersion) setSelectedVersion(v[0]);
    } catch (err: any) {
      setError(err?.message || 'Failed to load topics, versions, or freshness alerts');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleCreateTopic = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topicName.trim()) return;
    setError(null);
    try {
      await KnowledgeIntelligenceClient.saveV2Topic({
        name: topicName.trim(),
        category: topicCategory,
        description: topicDesc.trim() || `Pharmaceutical knowledge module for ${topicName.trim()}.`,
        priorityTier: topicPriority,
        enabled: true,
      });
      setTopicName('');
      setTopicDesc('');
      setShowNewTopic(false);
      await loadAll();
      onNotify?.('Research topic registered and completeness calculated.');
    } catch (err: any) {
      setError(err?.message || 'Failed to save topic');
    }
  };

  const handleExpandTopic = async (topicId: string) => {
    setExpandingTopicId(topicId);
    setError(null);
    try {
      const res = await KnowledgeIntelligenceClient.expandV2Topic(topicId, expandDepth);
      await loadAll();
      onNotify?.(
        `Generated v${res.content.contentVersion} educational module (${res.content.completenessScore}% completeness).`
      );
    } catch (err: any) {
      setError(err?.message || 'Topic expansion failed');
    } finally {
      setExpandingTopicId(null);
    }
  };

  const handleVersionAction = async (versionId: string, action: 'approve' | 'reject' | 'restore') => {
    setError(null);
    try {
      await KnowledgeIntelligenceClient.actionVersion(versionId, action);
      await loadAll();
      onNotify?.(`Version snapshot ${versionId} ${action}d.`);
    } catch (err: any) {
      setError(err?.message || 'Version action failed');
    }
  };

  const handleRunFreshnessAudit = async () => {
    setError(null);
    try {
      const alerts = await KnowledgeIntelligenceClient.runFreshnessAudit();
      setFreshness(alerts);
      onNotify?.(`Freshness scan finished: ${alerts.length} alerts evaluated.`);
    } catch (err: any) {
      setError(err?.message || 'Freshness scan failed');
    }
  };

  const handleRunAiLab = async () => {
    if (!aiSubjectInput.trim()) return;
    setAiRunning(true);
    setError(null);
    setAiOutput(null);
    try {
      const payloadMap: Record<string, Record<string, any>> = {
        generateMCQs: { topic: aiSubjectInput.trim(), subject: 'Pharmacology', difficulty: 'medium', count: 3 },
        generateResearchQuestions: { topic: aiSubjectInput.trim(), discipline: 'Pharmaceutics' },
        generateResearchGapAnalysis: { topic: aiSubjectInput.trim(), context: 'Recent formulations & clinical trials' },
        extractEvidence: { title: aiSubjectInput.trim(), abstract: aiSubjectInput.trim() },
        generateEquipmentLearningContent: { equipmentName: aiSubjectInput.trim() },
        generateCompoundInformation: { compoundName: aiSubjectInput.trim() },
        generateMedicineInformation: { medicineName: aiSubjectInput.trim() },
      };
      const result = await KnowledgeIntelligenceClient.runAiAction(
        aiAction,
        payloadMap[aiAction] || { topic: aiSubjectInput.trim() }
      );
      setAiOutput(result);
      onNotify?.(`Gemini AI action "${aiAction}" completed.`);
    } catch (err: any) {
      setError(err?.message || 'Gemini AI action unavailable (check GEMINI_API_KEY & budget)');
    } finally {
      setAiRunning(false);
    }
  };

  return (
    <div className="space-y-5">
      {error && (
        <div className="bg-rose-50 border border-rose-200 rounded-xl p-3 text-xs text-rose-800 font-medium">
          {error}
        </div>
      )}

      {/* Topics Registry & AI Expansion Engine */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-emerald-600" />
              Research Topics & Automated Completeness Scoring
            </h3>
            <p className="text-xs text-slate-500">
              Weighted calculation across required sections, verified references, evidence diversity, depth, and freshness.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <select
              value={expandDepth}
              onChange={(e) => setExpandDepth(e.target.value as any)}
              className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white font-medium"
            >
              <option value="basic">Expand: Basic</option>
              <option value="detailed">Expand: Detailed</option>
              <option value="advanced">Expand: Advanced</option>
            </select>
            <button
              type="button"
              onClick={() => setShowNewTopic((v) => !v)}
              className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Topic</span>
            </button>
          </div>
        </div>

        {showNewTopic && (
          <form onSubmit={handleCreateTopic} className="p-4 bg-slate-50 border-b border-slate-200 grid grid-cols-1 md:grid-cols-12 gap-3 text-xs">
            <input
              type="text"
              required
              value={topicName}
              onChange={(e) => setTopicName(e.target.value)}
              placeholder="Topic name (e.g. Liposomal Amphotericin B Formulations)"
              className="md:col-span-4 px-3 py-2 border border-slate-300 rounded-lg bg-white"
            />
            <input
              type="text"
              value={topicCategory}
              onChange={(e) => setTopicCategory(e.target.value)}
              placeholder="Category"
              className="md:col-span-3 px-3 py-2 border border-slate-300 rounded-lg bg-white"
            />
            <select
              value={topicPriority}
              onChange={(e) => setTopicPriority(e.target.value as any)}
              className="md:col-span-2 px-3 py-2 border border-slate-300 rounded-lg bg-white"
            >
              <option value="high">High (30d)</option>
              <option value="medium">Medium (90d)</option>
              <option value="low">Low (180d)</option>
            </select>
            <button
              type="submit"
              className="md:col-span-3 px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold cursor-pointer"
            >
              Create Topic
            </button>
            <input
              type="text"
              value={topicDesc}
              onChange={(e) => setTopicDesc(e.target.value)}
              placeholder="Short scope description"
              className="md:col-span-12 px-3 py-2 border border-slate-300 rounded-lg bg-white"
            />
          </form>
        )}

        {loading && topics.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">Loading topics catalog...</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="p-3">Topic</th>
                  <th className="p-3">Category · Priority</th>
                  <th className="p-3 text-center">Linked Papers</th>
                  <th className="p-3">Completeness</th>
                  <th className="p-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {topics.map((t) => (
                  <tr key={t.topicId} className="hover:bg-slate-50/70">
                    <td className="p-3 max-w-sm">
                      <div className="font-semibold text-slate-900">{t.name}</div>
                      <div className="text-[11px] text-slate-500 line-clamp-1">{t.description}</div>
                    </td>
                    <td className="p-3 text-slate-700">
                      {t.category} · <span className="uppercase font-mono text-[11px]">{t.priorityTier || 'medium'}</span>
                    </td>
                    <td className="p-3 text-center font-mono tabular-nums font-semibold">
                      {t.linkedResearch.length}
                    </td>
                    <td className="p-3">
                      <div className="flex items-center gap-2">
                        <div className="w-24 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className={`h-full ${
                              t.contentCompleteness >= 70
                                ? 'bg-emerald-600'
                                : t.contentCompleteness >= 40
                                ? 'bg-amber-500'
                                : 'bg-rose-600'
                            }`}
                            style={{ width: `${t.contentCompleteness}%` }}
                          />
                        </div>
                        <span className="font-mono tabular-nums font-bold text-slate-800">
                          {t.contentCompleteness}%
                        </span>
                      </div>
                    </td>
                    <td className="p-3 text-right">
                      <button
                        type="button"
                        disabled={expandingTopicId === t.topicId}
                        onClick={() => handleExpandTopic(t.topicId)}
                        className="px-3 py-1.5 rounded-lg border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                      >
                        <Sparkles className={`w-3.5 h-3.5 ${expandingTopicId === t.topicId ? 'animate-spin' : ''}`} />
                        <span>{expandingTopicId === t.topicId ? 'Expanding...' : 'AI Expand'}</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Content Versions & Diff Viewer + Freshness Audit */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Version Snapshots */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <GitCompare className="w-4 h-4 text-indigo-600" />
                Append-Only Content Versions & Rollback ({versions.length})
              </h4>
              <p className="text-xs text-slate-500">
                Inspect JSON snapshot revisions, approve draft updates, or restore prior validated versions.
              </p>
            </div>
            <span className="text-xs font-mono text-slate-500">{contents.length} live modules</span>
          </div>

          {versions.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-lg">
              No version snapshots saved yet. Expand a topic to generate v1.
            </div>
          ) : (
            <div className="space-y-3">
              <div className="max-h-56 overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-lg">
                {versions.map((ver) => (
                  <div
                    key={ver.versionId}
                    onClick={() => setSelectedVersion(ver)}
                    className={`p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs cursor-pointer ${
                      selectedVersion?.versionId === ver.versionId ? 'bg-indigo-50/70' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div>
                      <div className="font-semibold text-slate-900">
                        v{ver.versionNumber} · {ver.title}
                      </div>
                      <div className="text-[11px] font-mono text-slate-500">
                        {ver.status} · {ver.updateReason} · {new Date(ver.createdAt).toLocaleDateString()}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={() => handleVersionAction(ver.versionId, 'approve')}
                        className="px-2 py-1 rounded bg-emerald-600 text-white font-semibold cursor-pointer"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => handleVersionAction(ver.versionId, 'reject')}
                        className="px-2 py-1 rounded border border-rose-200 text-rose-700 font-semibold cursor-pointer"
                      >
                        Reject
                      </button>
                      <button
                        type="button"
                        onClick={() => handleVersionAction(ver.versionId, 'restore')}
                        className="px-2 py-1 rounded border border-slate-300 text-slate-700 font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                        Restore
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {selectedVersion && (
                <div className="space-y-1.5">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Snapshot Payload ({selectedVersion.versionId})
                  </div>
                  <pre className="p-3 rounded-lg bg-slate-900 text-slate-100 text-[11px] font-mono max-h-52 overflow-auto">
                    {JSON.stringify(selectedVersion.contentSnapshot, null, 2)}
                  </pre>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Freshness Monitoring Engine */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Clock className="w-4 h-4 text-amber-600" />
                Freshness Monitor (30d / 90d / 180d)
              </h4>
              <p className="text-xs text-slate-500">Flags stale topics exceeding priority SLA thresholds.</p>
            </div>
            <button
              type="button"
              onClick={handleRunFreshnessAudit}
              className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center gap-1 cursor-pointer"
            >
              <RefreshCw className="w-3 h-3" />
              <span>Run Audit</span>
            </button>
          </div>

          {freshness.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-lg">
              All monitored topics and educational modules are within freshness SLA windows.
            </div>
          ) : (
            <div className="max-h-96 overflow-y-auto divide-y divide-slate-100">
              {freshness.map((al) => (
                <div key={al.alertId} className="py-2.5 space-y-1 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-900 flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                      {al.title}
                    </span>
                    <span className="font-mono tabular-nums text-rose-700 font-semibold">
                      {al.daysSinceLastUpdate}d / {al.thresholdDays}d
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500">{al.reason}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Admin Gemini AI Intelligence Lab */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div>
          <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-indigo-600" />
            Server-Side Gemini Scientific Intelligence Workbench
          </h4>
          <p className="text-xs text-slate-500">
            Execute structured-output pharmaceutical synthesis actions via server proxy (`@google/genai`). Returns honest 503 if server API key is not configured.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
          <select
            value={aiAction}
            onChange={(e) => setAiAction(e.target.value)}
            className="md:col-span-4 px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white font-medium"
          >
            <option value="generateMCQs">generateMCQs (GPAT/NAPLEX Board Style)</option>
            <option value="generateResearchQuestions">generateResearchQuestions</option>
            <option value="generateResearchGapAnalysis">generateResearchGapAnalysis</option>
            <option value="extractEvidence">extractEvidence</option>
            <option value="generateEquipmentLearningContent">generateEquipmentLearningContent</option>
            <option value="generateCompoundInformation">generateCompoundInformation</option>
            <option value="generateMedicineInformation">generateMedicineInformation</option>
          </select>

          <input
            type="text"
            value={aiSubjectInput}
            onChange={(e) => setAiSubjectInput(e.target.value)}
            placeholder="Topic, equipment, compound, or medicine name"
            className="md:col-span-6 px-3 py-2 text-xs border border-slate-300 rounded-lg"
          />

          <button
            type="button"
            disabled={aiRunning}
            onClick={handleRunAiLab}
            className="md:col-span-2 px-3 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
          >
            {aiRunning ? 'Running...' : 'Execute AI'}
          </button>
        </div>

        {aiOutput && (
          <pre className="p-3 rounded-lg bg-slate-900 text-emerald-200 text-[11px] font-mono max-h-64 overflow-auto">
            {JSON.stringify(aiOutput, null, 2)}
          </pre>
        )}
      </div>
    </div>
  );
};
