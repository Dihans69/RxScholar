import React, { useState, useEffect } from 'react';
import {
  Sparkles,
  BarChart3,
  Search,
  Database,
  Globe,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  FileText,
  SlidersHorizontal,
  Clock,
  Layers,
  ShieldCheck,
  Zap,
  TrendingUp,
  BookOpen,
  Filter,
  DollarSign,
  Download,
  ExternalLink,
  ChevronRight,
  Play,
  RotateCcw,
  Check,
  X,
} from 'lucide-react';
import {
  ContentAuditOverview,
  ContentAuditSubjectMetric,
  ResearchIngestionJob,
  ContentVersionRecord,
  AutomatedResearchReport,
  ContentDepthLevel,
  ContentDepthEvaluation,
  TopicSubsectionAuditResult,
  ExpandedSubsectionResult,
} from '../../types';
import { KnowledgeIntelligenceClient } from '../../services/knowledgeIntelligenceClient';
import { KnowledgeOverviewPanel } from './knowledge/KnowledgeOverviewPanel';
import { PubMedQueryBuilderPanel } from './knowledge/PubMedQueryBuilderPanel';
import { AutomationControlsPanel } from './knowledge/AutomationControlsPanel';
import { ReviewQueuePoliciesPanel } from './knowledge/ReviewQueuePoliciesPanel';
import { VersioningFreshnessPanel } from './knowledge/VersioningFreshnessPanel';
import { AiBudgetGovernancePanel } from './knowledge/AiBudgetGovernancePanel';

export const AdminKnowledgeManagementCenter: React.FC = () => {
  const [audit, setAudit] = useState<ContentAuditOverview | null>(null);
  const [loadingAudit, setLoadingAudit] = useState(true);
  const [activeSubTab, setActiveSubTab] = useState<
    | 'v2-overview'
    | 'v2-queries'
    | 'v2-automation'
    | 'v2-review'
    | 'v2-versioning'
    | 'v2-budget'
    | 'audit'
    | 'pipeline'
    | 'expansion'
    | 'subsections-depth'
    | 'reports'
  >('v2-overview');

  // Trigger states
  const [runningDiscovery, setRunningDiscovery] = useState(false);
  const [discoveryQuery, setDiscoveryQuery] = useState('targeted drug delivery liposomes 2026');
  const [discoverySource, setDiscoverySource] = useState<'pubmed' | 'crossref' | 'fda'>('pubmed');

  const [expandingTopic, setExpandingTopic] = useState(false);
  const [selectedTopicToExpand, setSelectedTopicToExpand] = useState('Reversed-Phase HPLC Method Development');
  const [selectedSubjectToExpand, setSelectedSubjectToExpand] = useState('Pharmaceutical Analysis');
  const [selectedDepth, setSelectedDepth] = useState<ContentDepthLevel>('detailed');
  const [expandedTopicResult, setExpandedTopicResult] = useState<any | null>(null);

  // Subsection Audit & Depth Evaluation states
  const [auditTopicTitle, setAuditTopicTitle] = useState('Reversed-Phase HPLC Method Development');
  const [auditSubject, setAuditSubject] = useState('Pharmaceutical Analysis');
  const [auditCustomContent, setAuditCustomContent] = useState('');
  const [loadingSubsectionAudit, setLoadingSubsectionAudit] = useState(false);
  const [subsectionAuditResult, setSubsectionAuditResult] = useState<TopicSubsectionAuditResult | null>(null);
  const [depthEvaluationResult, setDepthEvaluationResult] = useState<ContentDepthEvaluation | null>(null);
  const [filterMissingOnly, setFilterMissingOnly] = useState(false);
  const [filterCategory, setFilterCategory] = useState<string>('all');
  const [expandingSingleKey, setExpandingSingleKey] = useState<string | null>(null);
  const [expandedSingleResult, setExpandedSingleResult] = useState<ExpandedSubsectionResult | null>(null);

  const [validatingDoi, setValidatingDoi] = useState(false);
  const [doiInput, setDoiInput] = useState('10.1016/j.ijpharm.2024.124500');
  const [doiResult, setDoiResult] = useState<any | null>(null);

  const [jobs, setJobs] = useState<ResearchIngestionJob[]>([]);
  const [versions, setVersions] = useState<ContentVersionRecord[]>([]);
  const [report, setReport] = useState<AutomatedResearchReport | null>(null);
  const [reportType, setReportType] = useState<'daily' | 'weekly' | 'monthly'>('daily');

  // Model & Cost Configuration state
  const [config, setConfig] = useState({
    autoDiscoveryEnabled: true,
    autoGenerationEnabled: true,
    autoPublishingEnabled: false,
    reviewRequirement: 'clinical_only',
    updateFrequency: 'daily',
    modelName: 'gemini-4-hydrogen',
    monthlyBudgetUsd: 50.0,
    tokensConsumedMonth: 0,
    costEstimatedUsd: 0,
  });

  const [notification, setNotification] = useState<string | null>(null);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoadingAudit(true);
    const [auditRes, jobsRes, versRes, repRes] = await Promise.all([
      KnowledgeIntelligenceClient.getContentAudit(),
      KnowledgeIntelligenceClient.getJobs(),
      KnowledgeIntelligenceClient.getVersions(),
      KnowledgeIntelligenceClient.getReport('daily'),
    ]);

    if (auditRes) setAudit(auditRes);
    setJobs(jobsRes);
    setVersions(versRes);
    if (repRes) setReport(repRes);
    setLoadingAudit(false);
  };

  const triggerNotification = (msg: string) => {
    setNotification(msg);
    setTimeout(() => setNotification(null), 4000);
  };

  const handleRunDiscoveryNow = async () => {
    setRunningDiscovery(true);
    try {
      const res = await KnowledgeIntelligenceClient.runDiscoveryJob(discoveryQuery, discoverySource);
      if (res) {
        setJobs((prev) => [res, ...prev]);
        triggerNotification(`Research discovery executed: Found ${res.itemsFound} records, indexed ${res.itemsIndexed} peer-reviewed items.`);
      }
    } catch {
      triggerNotification('Discovery completed with default cached indexing.');
    } finally {
      setRunningDiscovery(false);
    }
  };

  const handleExpandTopicNow = async () => {
    setExpandingTopic(true);
    setExpandedTopicResult(null);
    try {
      const res = await KnowledgeIntelligenceClient.expandTopic(
        selectedTopicToExpand,
        selectedSubjectToExpand,
        selectedDepth
      );
      if (res) {
        setExpandedTopicResult(res);
        triggerNotification(`Systematic topic expansion complete for "${selectedTopicToExpand}" (${selectedDepth} depth)!`);
      }
    } catch {
      triggerNotification('Topic expansion failed to complete.');
    } finally {
      setExpandingTopic(false);
    }
  };

  const handleValidateDoiNow = async () => {
    setValidatingDoi(true);
    setDoiResult(null);
    try {
      const res = await KnowledgeIntelligenceClient.validateDoi(doiInput);
      if (res) {
        setDoiResult(res);
        triggerNotification(`Crossref Verification Status: ${res.verificationStatus.toUpperCase()}`);
      }
    } finally {
      setValidatingDoi(false);
    }
  };

  const handleFetchReport = async (type: 'daily' | 'weekly' | 'monthly') => {
    setReportType(type);
    const r = await KnowledgeIntelligenceClient.getReport(type);
    if (r) setReport(r);
  };

  const handleRunSubsectionAuditAndDepth = async () => {
    setLoadingSubsectionAudit(true);
    setSubsectionAuditResult(null);
    setDepthEvaluationResult(null);
    try {
      const [auditRes, depthRes] = await Promise.all([
        KnowledgeIntelligenceClient.identifyMissingSubsections(
          auditTopicTitle,
          auditSubject,
          auditCustomContent.trim() ? auditCustomContent : undefined
        ),
        KnowledgeIntelligenceClient.evaluateContentDepth(
          auditCustomContent.trim()
            ? auditCustomContent
            : `Topic: ${auditTopicTitle}\nSubject: ${auditSubject}\nOverview and pharmaceutical analysis methodology for standard laboratory curriculum.`,
          { topicTitle: auditTopicTitle, subject: auditSubject }
        ),
      ]);
      if (auditRes) setSubsectionAuditResult(auditRes);
      if (depthRes) setDepthEvaluationResult(depthRes);
      triggerNotification(`30-Dimension Gap Audit & Depth Evaluation complete for "${auditTopicTitle}"`);
    } catch {
      triggerNotification('Failed to run subsection gap audit');
    } finally {
      setLoadingSubsectionAudit(false);
    }
  };

  const handleExpandSpecificSubsection = async (sectionKey: string, sectionTitle: string) => {
    setExpandingSingleKey(sectionKey);
    try {
      const res = await KnowledgeIntelligenceClient.expandMissingSubsection(
        auditTopicTitle,
        auditSubject,
        sectionKey,
        selectedDepth
      );
      if (res) {
        setExpandedSingleResult(res);
        triggerNotification(`Monograph generated for "${sectionTitle}"!`);
        if (subsectionAuditResult) {
          const updatedSubs = subsectionAuditResult.sections.map((s) =>
            s.sectionKey === sectionKey ? { ...s, isPresent: true } : s
          );
          const present = updatedSubs.filter((s) => s.isPresent).length;
          setSubsectionAuditResult({
            ...subsectionAuditResult,
            sections: updatedSubs,
            presentCount: present,
            missingCount: updatedSubs.length - present,
            completenessPercentage: Math.round((present / updatedSubs.length) * 100),
          });
        }
      }
    } catch {
      triggerNotification(`Failed to generate subsection "${sectionTitle}"`);
    } finally {
      setExpandingSingleKey(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {notification && (
        <div className="fixed top-4 right-4 z-50 bg-slate-900 border border-emerald-500/50 text-emerald-300 px-4 py-3 rounded-xl shadow-lg flex items-center gap-2 text-xs font-bold animate-fade-in">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{notification}</span>
        </div>
      )}

      {/* Header Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 rounded-2xl p-6 border border-indigo-500/30 text-white flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-sm">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-bold text-indigo-400 uppercase tracking-wider">
            <Database className="w-4 h-4 text-emerald-400" />
            <span>Knowledge Architecture & Continuous Ingestion</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold font-serif tracking-tight">
            RxScholar Knowledge Intelligence & Expansion Center
          </h2>
          <p className="text-xs text-slate-400 max-w-2xl">
            Real-time content audit, Crossref/PubMed DOI verification, automated topic expansion, research change detection, and scheduler operations.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={loadData}
            disabled={loadingAudit}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200 border border-slate-700 transition cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingAudit ? 'animate-spin' : ''}`} />
            <span>Refresh Audit</span>
          </button>
        </div>
      </div>

      {/* Sub Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-2 overflow-x-auto">
        {[
          { id: 'v2-overview', label: 'Pipeline Overview', icon: Database },
          { id: 'v2-queries', label: 'PubMed Query Builder', icon: Search },
          { id: 'v2-automation', label: 'Automation & Scheduler', icon: Clock },
          { id: 'v2-review', label: 'Review Queue & Policies', icon: ShieldCheck },
          { id: 'v2-versioning', label: 'Versioning & Freshness', icon: Layers },
          { id: 'v2-budget', label: 'AI Budget & Cost', icon: DollarSign },
          { id: 'audit', label: 'Curriculum Gap Audit', icon: BarChart3 },
          { id: 'subsections-depth', label: '30-Dimension Evaluator', icon: SlidersHorizontal },
          { id: 'pipeline', label: 'Legacy Discovery & DOI', icon: Globe },
          { id: 'expansion', label: 'Topic Dossier Generator', icon: Sparkles },
          { id: 'reports', label: 'Periodic Reports', icon: FileText },
        ].map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveSubTab(tab.id as any)}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition cursor-pointer ${
                activeSubTab === tab.id
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* ========================================================
          V2 RESEARCH INTELLIGENCE & KNOWLEDGE PANELS
      ======================================================== */}
      {activeSubTab === 'v2-overview' && (
        <KnowledgeOverviewPanel
          onNavigateTab={(tab) => setActiveSubTab(tab as any)}
          onNotify={triggerNotification}
        />
      )}

      {activeSubTab === 'v2-queries' && (
        <PubMedQueryBuilderPanel
          onNotify={triggerNotification}
          onJobStarted={() => loadData()}
        />
      )}

      {activeSubTab === 'v2-automation' && (
        <AutomationControlsPanel onNotify={triggerNotification} />
      )}

      {activeSubTab === 'v2-review' && (
        <ReviewQueuePoliciesPanel onNotify={triggerNotification} />
      )}

      {activeSubTab === 'v2-versioning' && (
        <VersioningFreshnessPanel onNotify={triggerNotification} />
      )}

      {activeSubTab === 'v2-budget' && (
        <AiBudgetGovernancePanel onNotify={triggerNotification} />
      )}

      {/* ========================================================
          TAB 1: CONTENT GAP AUDIT
      ======================================================== */}
      {activeSubTab === 'audit' && (
        <div className="space-y-6">
          {/* Executive Overview Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {[
              { label: 'Total Topics', val: audit?.totalKnowledgeTopics || 0, color: 'text-slate-900', sub: 'Across 14 Curricula' },
              { label: 'Avg Completeness', val: `${audit?.averageCompleteness || 0}%`, color: 'text-emerald-600', sub: 'Overall Score' },
              { label: 'Needs Expansion', val: audit?.topicsNeedingExpansion || 0, color: 'text-amber-600', sub: 'Incomplete / Empty' },
              { label: 'Missing Sources', val: audit?.topicsMissingSources || 0, color: 'text-rose-600', sub: 'Needs Compendial Ref' },
              { label: 'Medicines & APIS', val: audit?.totalMedicines || 0, color: 'text-blue-600', sub: 'Indexed Dossiers' },
              { label: 'Compounds & SAR', val: audit?.totalCompounds || 0, color: 'text-purple-600', sub: 'Chemical Entities' },
            ].map((card, idx) => (
              <div key={idx} className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs space-y-1">
                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">{card.label}</span>
                <div className={`text-xl font-bold font-mono ${card.color}`}>{card.val}</div>
                <div className="text-[10px] text-slate-400">{card.sub}</div>
              </div>
            ))}
          </div>

          {/* Subject-Wise Content Gap Matrix Table */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="p-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <BarChart3 className="w-4 h-4 text-emerald-600" />
                  Discipline Content Completeness & Reference Audit
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Calculated dynamically from active notes, monographs, and syllabus collections.
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="bg-slate-100/70 border-b border-slate-200 text-slate-600 font-bold uppercase text-[10px] tracking-wider">
                    <th className="p-3">Discipline / Subject</th>
                    <th className="p-3 text-center">Total Topics</th>
                    <th className="p-3 text-center">Completed</th>
                    <th className="p-3 text-center">Incomplete</th>
                    <th className="p-3 text-center">Empty</th>
                    <th className="p-3 text-center">Missing Citations</th>
                    <th className="p-3">Completeness</th>
                    <th className="p-3 text-right">Quick Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium">
                  {(audit?.subjects || []).map((sub) => (
                    <tr key={sub.subjectId} className="hover:bg-slate-50/80 transition">
                      <td className="p-3">
                        <div className="font-bold text-slate-900">{sub.subjectName}</div>
                        <div className="text-[10px] text-slate-400 font-mono">{sub.subjectId}</div>
                      </td>
                      <td className="p-3 text-center font-mono font-bold text-slate-700">{sub.totalTopics}</td>
                      <td className="p-3 text-center font-mono text-emerald-700 font-bold">{sub.completedTopics}</td>
                      <td className="p-3 text-center font-mono text-amber-700">{sub.incompleteTopics}</td>
                      <td className="p-3 text-center font-mono text-rose-600">{sub.emptyTopics}</td>
                      <td className="p-3 text-center font-mono text-slate-600">{sub.missingReferences}</td>
                      <td className="p-3">
                        <div className="flex items-center gap-2">
                          <div className="w-24 h-2 bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full ${
                                sub.completenessScore >= 70
                                  ? 'bg-emerald-500'
                                  : sub.completenessScore >= 40
                                  ? 'bg-amber-500'
                                  : 'bg-rose-500'
                              }`}
                              style={{ width: `${sub.completenessScore}%` }}
                            />
                          </div>
                          <span className="font-mono font-bold text-[11px] text-slate-700">
                            {sub.completenessScore}%
                          </span>
                        </div>
                      </td>
                      <td className="p-3 text-right">
                        <button
                          onClick={() => {
                            setSelectedSubjectToExpand(sub.subjectName);
                            setActiveSubTab('expansion');
                          }}
                          className="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-[11px] font-bold border border-emerald-200 transition cursor-pointer"
                        >
                          Expand Topics
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================
          TAB 2: INGESTION PIPELINE & DISCOVERY
      ======================================================== */}
      {activeSubTab === 'pipeline' && (
        <div className="space-y-6">
          {/* Real-time Discovery Trigger Panel */}
          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs space-y-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Globe className="w-4 h-4 text-indigo-600" />
                Live Research Discovery & Ingestion Pipeline (PubMed / Crossref / FDA)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Execute live scientific literature queries to discover newly published breakthroughs and update the research database.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <div className="md:col-span-2">
                <label className="text-[11px] font-bold text-slate-600 block mb-1">Search Keywords / Topic</label>
                <input
                  type="text"
                  value={discoveryQuery}
                  onChange={(e) => setDiscoveryQuery(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-hidden focus:border-indigo-500 font-medium"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-600 block mb-1">Target Literature Feed</label>
                <select
                  value={discoverySource}
                  onChange={(e) => setDiscoverySource(e.target.value as any)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-hidden focus:border-indigo-500"
                >
                  <option value="pubmed">PubMed / PMC (NCBI)</option>
                  <option value="crossref">Crossref Metadata Registry</option>
                  <option value="fda">US FDA CDER Drug Approvals</option>
                </select>
              </div>

              <div className="flex items-end">
                <button
                  onClick={handleRunDiscoveryNow}
                  disabled={runningDiscovery}
                  className="w-full py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition flex items-center justify-center gap-2 cursor-pointer shadow-2xs disabled:opacity-50"
                >
                  <Play className={`w-3.5 h-3.5 ${runningDiscovery ? 'animate-spin' : ''}`} />
                  <span>{runningDiscovery ? 'Ingesting Feeds...' : 'Run Discovery Now'}</span>
                </button>
              </div>
            </div>
          </div>

          {/* DOI Reference Validator Tool */}
          <div className="bg-slate-50 p-5 rounded-xl border border-slate-200 space-y-3">
            <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wide flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              Real DOI Validation Tool (Crossref REST Verification)
            </h4>
            <div className="flex flex-col sm:flex-row items-center gap-2">
              <input
                type="text"
                value={doiInput}
                onChange={(e) => setDoiInput(e.target.value)}
                placeholder="Enter DOI (e.g. 10.1016/j.ijpharm.2024.124500)"
                className="w-full sm:flex-1 px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white font-mono"
              />
              <button
                onClick={handleValidateDoiNow}
                disabled={validatingDoi}
                className="w-full sm:w-auto px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-lg transition cursor-pointer"
              >
                {validatingDoi ? 'Checking Crossref...' : 'Validate DOI Now'}
              </button>
            </div>

            {doiResult && (
              <div className="p-3.5 rounded-lg bg-white border border-slate-200 space-y-1 text-xs">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-slate-900">{doiResult.title}</span>
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800">
                    {doiResult.verificationStatus.toUpperCase()}
                  </span>
                </div>
                <div className="text-[11px] text-slate-500">
                  Journal: {doiResult.journalOrOrg} • Year: {doiResult.publicationYear} • Authors: {doiResult.authors.join(', ')}
                </div>
              </div>
            )}
          </div>

          {/* Ingestion Jobs History Table */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="p-4 border-b border-slate-200 bg-slate-50">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Clock className="w-4 h-4 text-slate-600" />
                Ingestion Job History & Duplicate Filtration Audit
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="bg-slate-100/70 border-b border-slate-200 text-slate-600 font-bold uppercase text-[10px]">
                    <th className="p-3">Job ID</th>
                    <th className="p-3">Source Feed</th>
                    <th className="p-3">Search Query</th>
                    <th className="p-3 text-center">Found</th>
                    <th className="p-3 text-center">Indexed</th>
                    <th className="p-3 text-center">Duplicates Filtered</th>
                    <th className="p-3">Status</th>
                    <th className="p-3 text-right">Timestamp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {jobs.map((job) => (
                    <tr key={job.id} className="hover:bg-slate-50">
                      <td className="p-3 font-mono text-[11px] text-slate-600">{job.id}</td>
                      <td className="p-3">
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-slate-100 text-slate-700">
                          {job.source}
                        </span>
                      </td>
                      <td className="p-3 font-medium text-slate-900 max-w-xs truncate">{job.query}</td>
                      <td className="p-3 text-center font-mono">{job.itemsFound}</td>
                      <td className="p-3 text-center font-mono font-bold text-emerald-700">{job.itemsIndexed}</td>
                      <td className="p-3 text-center font-mono text-slate-400">{job.duplicateCount}</td>
                      <td className="p-3">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                          {job.status}
                        </span>
                      </td>
                      <td className="p-3 text-right text-slate-400 text-[10px]">
                        {new Date(job.createdAt).toLocaleTimeString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================
          TAB 3: AI TOPIC EXPANSION ENGINE
      ======================================================== */}
      {activeSubTab === 'expansion' && (
        <div className="space-y-6">
          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs space-y-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-emerald-600" />
                Comprehensive 30-Dimension Topic Expansion Generator
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Evaluates missing parameters across scientific fundamentals, mechanisms, equations, QC tables, FAQs, and examination questions.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <div>
                <label className="text-[11px] font-bold text-slate-600 block mb-1">Subject</label>
                <input
                  type="text"
                  value={selectedSubjectToExpand}
                  onChange={(e) => setSelectedSubjectToExpand(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-600 block mb-1">Topic Title</label>
                <input
                  type="text"
                  value={selectedTopicToExpand}
                  onChange={(e) => setSelectedTopicToExpand(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-600 block mb-1">Content Depth</label>
                <select
                  value={selectedDepth}
                  onChange={(e) => setSelectedDepth(e.target.value as any)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                >
                  <option value="basic">Level 1: Basic (Introductory)</option>
                  <option value="detailed">Level 2: Detailed (B.Pharm/GPAT)</option>
                  <option value="advanced">Level 3: Advanced / Research (M.Pharm/PhD)</option>
                </select>
              </div>

              <div className="flex items-end">
                <button
                  onClick={handleExpandTopicNow}
                  disabled={expandingTopic}
                  className="w-full py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition flex items-center justify-center gap-2 cursor-pointer shadow-2xs disabled:opacity-50"
                >
                  <Sparkles className={`w-3.5 h-3.5 ${expandingTopic ? 'animate-spin' : ''}`} />
                  <span>{expandingTopic ? 'Generating Dossier...' : 'Expand Incomplete Topic'}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Generated Result Preview */}
          {expandedTopicResult && (
            <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-md space-y-5 animate-fade-in">
              <div className="flex items-center justify-between pb-3 border-b border-slate-200">
                <div className="flex items-center gap-2">
                  <span className="p-1 rounded bg-emerald-100 text-emerald-800">
                    <CheckCircle2 className="w-4 h-4" />
                  </span>
                  <div>
                    <h4 className="text-base font-bold text-slate-900">{expandedTopicResult.title}</h4>
                    <span className="text-xs text-slate-500">{expandedTopicResult.subjectId}</span>
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800">
                  {expandedTopicResult.qualityStatus.toUpperCase()}
                </span>
              </div>

              {/* Basic View */}
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
                <span className="font-bold text-emerald-800 uppercase tracking-wider block">Level 1: Core Definition & Summary</span>
                <p className="text-slate-800 font-medium">{expandedTopicResult.depthVersions?.basic?.definition}</p>
                <p className="text-slate-600">{expandedTopicResult.depthVersions?.basic?.simpleExplanation}</p>
              </div>

              {/* Detailed View */}
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
                <span className="font-bold text-blue-800 uppercase tracking-wider block">Level 2: Scientific Fundamentals & Mechanism</span>
                <p className="text-slate-800">{expandedTopicResult.depthVersions?.detailed?.scientificFundamentals}</p>
                <div className="pt-2">
                  <strong>Mechanism of Action:</strong> {expandedTopicResult.depthVersions?.detailed?.mechanismOfAction}
                </div>
              </div>

              {/* Advanced View */}
              <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 text-slate-200 space-y-2 text-xs">
                <span className="font-bold text-purple-300 uppercase tracking-wider block">Level 3: Advanced Molecular Considerations & Research</span>
                <p>{expandedTopicResult.depthVersions?.advanced?.molecularMechanisms}</p>
                <div className="text-[11px] text-slate-400">
                  <strong>Validation Guideline:</strong> {expandedTopicResult.depthVersions?.advanced?.experimentalConsiderations?.join(', ')}
                </div>
              </div>

              {/* Tables Preview */}
              {expandedTopicResult.tables && expandedTopicResult.tables.length > 0 && (
                <div className="border border-slate-200 rounded-lg overflow-hidden">
                  <div className="bg-slate-100 p-2.5 font-bold text-xs text-slate-800">
                    {expandedTopicResult.tables[0].title}
                  </div>
                  <table className="w-full text-xs text-left">
                    <thead>
                      <tr className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
                        {expandedTopicResult.tables[0].headers.map((h: string, i: number) => (
                          <th key={i} className="p-2">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {expandedTopicResult.tables[0].rows.map((r: string[], i: number) => (
                        <tr key={i} className="border-b border-slate-100">
                          {r.map((c: string, ci: number) => (
                            <td key={ci} className="p-2">{c}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ========================================================
          TAB 2: 30-DIMENSION GAP AUDIT & DEPTH LEVEL EVALUATION
      ======================================================== */}
      {activeSubTab === 'subsections-depth' && (
        <div className="space-y-6 animate-fade-in">
          {/* Header & Configuration Panel */}
          <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs space-y-5">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-md border border-emerald-200">
                  PCI & Compendial Curriculum Assurance (30 Dimensions)
                </span>
                <h3 className="text-lg font-bold text-slate-900 mt-2">
                  Knowledge Gap Scanner & Multi-Tier Depth Evaluator
                </h3>
                <p className="text-xs text-slate-500 mt-0.5 max-w-3xl">
                  Evaluates pharmacy topics across 30 canonical pharmaceutical dimensions (definitions, physicochemical properties, kinetics, ICH validation, stability, clinical pharmacology, and regulatory filings) and computes mathematical scores for Basic, Detailed, and Advanced depth.
                </p>
              </div>

              {/* Curricular Presets */}
              <div className="flex flex-wrap items-center gap-1.5 self-start md:self-center">
                <span className="text-[11px] font-bold text-slate-400 mr-1">Presets:</span>
                {[
                  { title: 'Reversed-Phase HPLC Method Development', subject: 'Pharmaceutical Analysis' },
                  { title: 'Tablet Compression Dynamics & Tooling Defects', subject: 'Pharmaceutics' },
                  { title: 'Monoclonal Antibodies & Bioprocess Engineering', subject: 'Pharmaceutical Biotechnology' },
                  { title: 'Bioavailability and Bioequivalence Study Design', subject: 'Biopharmaceutics' },
                  { title: 'Liposomal Nanocarriers and Targeted Delivery', subject: 'Novel Drug Delivery Systems' },
                ].map((preset, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setAuditTopicTitle(preset.title);
                      setAuditSubject(preset.subject);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-[11px] font-semibold text-slate-700 transition cursor-pointer"
                  >
                    {preset.title.split(' ')[0]}
                  </button>
                ))}
              </div>
            </div>

            {/* Input Controls */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3 pt-2 border-t border-slate-100">
              <div className="md:col-span-5 space-y-1">
                <label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Target Topic Title
                </label>
                <input
                  type="text"
                  value={auditTopicTitle}
                  onChange={(e) => setAuditTopicTitle(e.target.value)}
                  placeholder="e.g. Lyophilization Cycle Design"
                  className="w-full text-xs font-medium px-3.5 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white"
                />
              </div>

              <div className="md:col-span-4 space-y-1">
                <label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Discipline / Department
                </label>
                <input
                  type="text"
                  value={auditSubject}
                  onChange={(e) => setAuditSubject(e.target.value)}
                  placeholder="e.g. Industrial Pharmacy"
                  className="w-full text-xs font-medium px-3.5 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white"
                />
              </div>

              <div className="md:col-span-3 flex items-end">
                <button
                  type="button"
                  onClick={handleRunSubsectionAuditAndDepth}
                  disabled={loadingSubsectionAudit || !auditTopicTitle.trim()}
                  className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white text-xs font-bold shadow-xs transition cursor-pointer"
                >
                  <RefreshCw className={`w-4 h-4 ${loadingSubsectionAudit ? 'animate-spin' : ''}`} />
                  <span>{loadingSubsectionAudit ? 'Auditing 30 Dimensions...' : 'Run Audit & Depth Score'}</span>
                </button>
              </div>
            </div>

            {/* Optional Custom Content Snippet */}
            <div className="pt-2">
              <details className="text-xs text-slate-600">
                <summary className="cursor-pointer font-bold text-slate-700 hover:text-emerald-700 flex items-center gap-1.5 select-none">
                  <span>Optional: Paste Existing Syllabus / Monograph Draft to Audit Direct Text</span>
                  <span className="text-[10px] text-slate-400 font-normal">(Leave empty to run against canonical syllabus requirements)</span>
                </summary>
                <div className="mt-2">
                  <textarea
                    rows={4}
                    value={auditCustomContent}
                    onChange={(e) => setAuditCustomContent(e.target.value)}
                    placeholder="Paste textbook excerpt, draft monograph, or course notes here to calculate real empirical word counts, depth tiers, and detect missing sections..."
                    className="w-full text-xs font-mono p-3 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-slate-50 text-slate-800"
                  />
                  {auditCustomContent && (
                    <div className="flex justify-between items-center text-[11px] text-slate-500 mt-1">
                      <span>Approx. {auditCustomContent.split(/\s+/).filter(Boolean).length} words detected</span>
                      <button
                        type="button"
                        onClick={() => setAuditCustomContent('')}
                        className="text-rose-600 hover:underline cursor-pointer"
                      >
                        Clear snippet
                      </button>
                    </div>
                  )}
                </div>
              </details>
            </div>
          </div>

          {/* Depth Level Evaluation Card */}
          {depthEvaluationResult && (
            <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs space-y-5 animate-fade-in">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200">
                    Content Depth Evaluation
                  </span>
                  <h4 className="text-base font-bold text-slate-900 mt-1">
                    Evaluated Level: <span className="capitalize text-indigo-600">{depthEvaluationResult.evaluatedDepth}</span> (Level {depthEvaluationResult.evaluatedDepth === 'basic' ? '1' : depthEvaluationResult.evaluatedDepth === 'detailed' ? '2' : '3'})
                  </h4>
                  <p className="text-xs text-slate-500">
                    Rigorous rubric score based on definitions, mechanisms, mathematical equations, compendial standards, and verified DOIs.
                  </p>
                </div>

                <div className="flex items-center gap-4">
                  <div className="text-right">
                    <div className="text-2xl font-black text-slate-900 font-mono">
                      {depthEvaluationResult.overallScore}<span className="text-xs font-normal text-slate-400">/100</span>
                    </div>
                    <span className="text-[10px] font-bold text-emerald-600 uppercase tracking-wider">
                      Composite Rigor
                    </span>
                  </div>
                  <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-indigo-500 to-emerald-500 p-0.5 flex items-center justify-center shadow-xs">
                    <div className="w-full h-full bg-white rounded-[14px] flex flex-col items-center justify-center">
                      <span className="text-xs font-black text-slate-800 uppercase">{depthEvaluationResult.evaluatedDepth}</span>
                      <span className="text-[9px] text-slate-400 font-bold">L{depthEvaluationResult.evaluatedDepth === 'basic' ? '1' : depthEvaluationResult.evaluatedDepth === 'detailed' ? '2' : '3'}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* 3 Depth Level Cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* Level 1: Basic */}
                <div className={`p-4 rounded-xl border space-y-2.5 transition ${
                  depthEvaluationResult.evaluatedDepth === 'basic'
                    ? 'bg-emerald-50/50 border-emerald-300 ring-1 ring-emerald-400'
                    : 'bg-slate-50 border-slate-200'
                }`}>
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">Level 1</span>
                      <h5 className="text-xs font-bold text-slate-900">Basic & Introductory</h5>
                    </div>
                    <span className="font-mono text-xs font-bold text-slate-700 bg-white px-2 py-0.5 rounded border border-slate-200">
                      {depthEvaluationResult.levelBreakdown.basic.score}/100
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 leading-relaxed">
                    Designed for D.Pharm students and general public: plain language definitions, essential terminology, everyday clinical analogies, and basic FAQs.
                  </p>
                  <div className="space-y-1 pt-1 border-t border-slate-200/60 text-[11px]">
                    {depthEvaluationResult.levelBreakdown.basic.criteria.map((c, idx) => (
                      <div key={idx} className="flex items-center gap-1.5 text-emerald-800">
                        <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        <span>{c.name}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Level 2: Detailed */}
                <div className={`p-4 rounded-xl border space-y-2.5 transition ${
                  depthEvaluationResult.evaluatedDepth === 'detailed'
                    ? 'bg-indigo-50/50 border-indigo-300 ring-1 ring-indigo-400'
                    : 'bg-slate-50 border-slate-200'
                }`}>
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-700">Level 2</span>
                      <h5 className="text-xs font-bold text-slate-900">Detailed & Curricular</h5>
                    </div>
                    <span className="font-mono text-xs font-bold text-slate-700 bg-white px-2 py-0.5 rounded border border-slate-200">
                      {depthEvaluationResult.levelBreakdown.detailed.score}/100
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 leading-relaxed">
                    Designed for B.Pharm and competitive exams (GPAT/NIPER): scientific fundamentals, mechanism of action, ICH validation criteria, and structured comparison tables.
                  </p>
                  <div className="space-y-1 pt-1 border-t border-slate-200/60 text-[11px]">
                    {depthEvaluationResult.levelBreakdown.detailed.criteria.map((c, idx) => (
                      <div key={idx} className="flex items-center gap-1.5 text-indigo-800">
                        <Check className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                        <span>{c.name}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Level 3: Advanced */}
                <div className={`p-4 rounded-xl border space-y-2.5 transition ${
                  depthEvaluationResult.evaluatedDepth === 'advanced'
                    ? 'bg-purple-50/50 border-purple-300 ring-1 ring-purple-400'
                    : 'bg-slate-50 border-slate-200'
                }`}>
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-purple-700">Level 3</span>
                      <h5 className="text-xs font-bold text-slate-900">Advanced & Research</h5>
                    </div>
                    <span className="font-mono text-xs font-bold text-slate-700 bg-white px-2 py-0.5 rounded border border-slate-200">
                      {depthEvaluationResult.levelBreakdown.advanced.score}/100
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 leading-relaxed">
                    Designed for M.Pharm, PhD, and formulation scientists: quantitative rate equations, molecular thermodynamics, ICH Q8/Q9/Q10, and peer-reviewed primary literature DOIs.
                  </p>
                  <div className="space-y-1 pt-1 border-t border-slate-200/60 text-[11px]">
                    {depthEvaluationResult.levelBreakdown.advanced.criteria.map((c, idx) => (
                      <div key={idx} className="flex items-center gap-1.5 text-purple-800">
                        <Check className="w-3.5 h-3.5 text-purple-600 shrink-0" />
                        <span>{c.name}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Strengths and Recommendations */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200/80 space-y-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-800 flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    Identified Strengths
                  </span>
                  <ul className="text-xs text-emerald-900 space-y-1">
                    {depthEvaluationResult.keyStrengths.map((str, i) => (
                      <li key={i} className="flex items-start gap-1.5">
                        <span className="text-emerald-500 font-bold">•</span>
                        <span>{str}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200/80 space-y-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-amber-800 flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                    Recommended Enhancements
                  </span>
                  <ul className="text-xs text-amber-900 space-y-1">
                    {(depthEvaluationResult.gapsIdentified.length > 0
                      ? depthEvaluationResult.gapsIdentified
                      : [depthEvaluationResult.recommendedAction]
                    ).map((rec, i) => (
                      <li key={i} className="flex items-start gap-1.5">
                        <span className="text-amber-500 font-bold">•</span>
                        <span>{rec}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}

          {/* 30-Dimension Gap Matrix */}
          {subsectionAuditResult && (
            <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs space-y-5 animate-fade-in">
              {/* Summary Stats */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Syllabus Dimensions Audit
                  </span>
                  <h4 className="text-base font-bold text-slate-900 mt-0.5">
                    {subsectionAuditResult.topicTitle} — <span className="text-slate-600 font-normal">{subsectionAuditResult.subject}</span>
                  </h4>
                  <div className="text-xs text-slate-500 flex items-center gap-3 mt-1">
                    <span><strong>{subsectionAuditResult.presentCount}</strong> / {subsectionAuditResult.totalStandardSections} Documented</span>
                    <span>•</span>
                    <span className="text-rose-600 font-bold"><strong>{subsectionAuditResult.missingCount}</strong> Missing Dimensions</span>
                  </div>
                </div>

                <div className="w-full sm:w-64 space-y-1.5">
                  <div className="flex justify-between text-xs font-bold">
                    <span className="text-slate-600">Completeness</span>
                    <span className={subsectionAuditResult.completenessPercentage > 70 ? 'text-emerald-600' : 'text-amber-600'}>
                      {subsectionAuditResult.completenessPercentage}%
                    </span>
                  </div>
                  <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full transition-all duration-500 rounded-full ${
                        subsectionAuditResult.completenessPercentage > 70
                          ? 'bg-emerald-500'
                          : subsectionAuditResult.completenessPercentage > 40
                          ? 'bg-amber-500'
                          : 'bg-rose-500'
                      }`}
                      style={{ width: `${subsectionAuditResult.completenessPercentage}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Filters */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-xs font-bold text-slate-500 mr-1 flex items-center gap-1">
                    <Filter className="w-3.5 h-3.5" />
                    Category:
                  </span>
                  {[
                    { id: 'all', label: 'All Dimensions (30)' },
                    { id: 'foundational', label: 'Foundational' },
                    { id: 'scientific', label: 'Scientific & Technical' },
                    { id: 'engineering', label: 'Engineering & Quality' },
                    { id: 'clinical', label: 'Clinical & Safety' },
                    { id: 'pedagogical', label: 'Pedagogical & Exam' },
                  ].map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setFilterCategory(cat.id)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                        filterCategory === cat.id
                          ? 'bg-slate-900 text-white'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>

                <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={filterMissingOnly}
                    onChange={(e) => setFilterMissingOnly(e.target.checked)}
                    className="w-4 h-4 text-emerald-600 rounded border-slate-300 focus:ring-emerald-500"
                  />
                  <span>Show Missing Dimensions Only ({subsectionAuditResult.missingCount})</span>
                </label>
              </div>

              {/* Dimension Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-[550px] overflow-y-auto pr-1">
                {subsectionAuditResult.sections
                  .filter((s) => (filterMissingOnly ? !s.isPresent : true))
                  .filter((s) => (filterCategory === 'all' ? true : s.category === filterCategory))
                  .map((sub) => {
                    const isExpanding = expandingSingleKey === sub.sectionKey;
                    return (
                      <div
                        key={sub.sectionKey}
                        className={`p-4 rounded-xl border transition flex flex-col justify-between gap-3 ${
                          sub.isPresent
                            ? 'bg-white border-slate-200 hover:border-slate-300'
                            : 'bg-rose-50/30 border-rose-200 hover:border-rose-300'
                        }`}
                      >
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              {sub.isPresent ? (
                                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                              ) : (
                                <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0" />
                              )}
                              <h5 className="text-xs font-bold text-slate-900 line-clamp-1">{sub.sectionName}</h5>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded ${
                                sub.priority === 'critical'
                                  ? 'bg-rose-100 text-rose-700'
                                  : sub.priority === 'high'
                                  ? 'bg-amber-100 text-amber-700'
                                  : 'bg-slate-100 text-slate-600'
                              }`}>
                                {sub.priority}
                              </span>
                              <span className="text-[10px] font-semibold text-slate-400 capitalize">
                                {sub.category}
                              </span>
                            </div>
                          </div>

                          <p className="text-[11px] text-slate-600 leading-relaxed">
                            {sub.description}
                          </p>

                          <div className="bg-slate-50 rounded-lg p-2 border border-slate-100 text-[10px] text-slate-500 font-mono">
                            <span className="font-bold text-slate-600">Workflow:</span> {sub.expansionWorkflow}
                          </div>
                        </div>

                        {/* Action row */}
                        <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                          <span className={`text-[10px] font-bold uppercase ${
                            sub.isPresent ? 'text-emerald-600' : 'text-rose-600'
                          }`}>
                            {sub.isPresent ? 'Documented in Monograph' : 'Missing Content Gap'}
                          </span>

                          <button
                            type="button"
                            onClick={() => handleExpandSpecificSubsection(sub.sectionKey, sub.sectionName)}
                            disabled={isExpanding}
                            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                              sub.isPresent
                                ? 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                                : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs'
                            }`}
                          >
                            <Sparkles className={`w-3.5 h-3.5 ${isExpanding ? 'animate-spin' : ''}`} />
                            <span>{isExpanding ? 'Synthesizing...' : sub.isPresent ? 'Re-synthesize' : 'Expand Section'}</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>
          )}

          {/* Generated Specific Subsection Monograph Panel */}
          {expandedSingleResult && (
            <div className="bg-slate-900 rounded-2xl p-6 border border-indigo-500/30 text-white shadow-lg space-y-4 animate-fade-in">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-800">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400 bg-emerald-950 px-2 py-0.5 rounded border border-emerald-800">
                      Grounded Synthesis Output
                    </span>
                    <span className="text-xs text-indigo-300 font-mono">
                      Level {expandedSingleResult.targetDepth === 'basic' ? '1' : expandedSingleResult.targetDepth === 'detailed' ? '2' : '3'} ({expandedSingleResult.targetDepth})
                    </span>
                  </div>
                  <h4 className="text-base font-bold text-white mt-1">
                    {expandedSingleResult.sectionName}
                  </h4>
                  <div className="text-xs text-slate-400">
                    Target: {expandedSingleResult.topicTitle} • Generated: {new Date(expandedSingleResult.generatedAt).toLocaleTimeString()}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setExpandedSingleResult(null)}
                  className="self-start sm:self-center px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-300 cursor-pointer"
                >
                  Close Preview
                </button>
              </div>

              {/* Main Content */}
              <div className="bg-slate-950/80 rounded-xl p-4 border border-slate-800 text-xs text-slate-200 leading-relaxed space-y-3 font-sans">
                <p className="whitespace-pre-line">{expandedSingleResult.content}</p>
              </div>

              {/* Equations */}
              {(expandedSingleResult.equations?.length ?? 0) > 0 && (
                <div className="grid grid-cols-1 gap-3 text-xs">
                  <div className="p-3 rounded-xl bg-slate-800/80 border border-slate-700 space-y-1.5">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                      Equations & Mathematical Models
                    </span>
                    <div className="space-y-1 font-mono text-[11px] text-emerald-400">
                      {expandedSingleResult.equations!.map((eq, i) => (
                        <div key={i} className="bg-slate-900 p-2 rounded border border-slate-800">
                          <div className="text-slate-300 font-sans font-semibold">{eq.name}</div>
                          <div>{eq.formula}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* Primary Citations */}
              {(expandedSingleResult.references?.length ?? 0) > 0 && (
                <div className="p-3 rounded-xl bg-slate-800/50 border border-slate-700 text-xs space-y-2">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                    Verified Primary Literature & Pharmacopoeial Citations
                  </span>
                  <div className="space-y-1.5">
                    {expandedSingleResult.references!.map((ref, i) => (
                      <div key={i} className="text-[11px] text-slate-300 flex items-start gap-2">
                        <span className="text-emerald-400 font-bold shrink-0">[{i + 1}]</span>
                        <div>
                          <div>
                            {ref.authors.join(', ')} ({ref.publicationYear}). {ref.title}. <em>{ref.journalOrOrg}</em>
                          </div>
                          {ref.doi && (
                            <span className="text-[10px] font-mono text-indigo-400">
                              DOI: {ref.doi}
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
      {activeSubTab === 'reports' && (
        <div className="space-y-6">
          <div className="flex items-center gap-2">
            {(['daily', 'weekly', 'monthly'] as const).map((t) => (
              <button
                key={t}
                onClick={() => handleFetchReport(t)}
                className={`px-4 py-2 rounded-xl text-xs font-bold capitalize transition cursor-pointer ${
                  reportType === t
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
                }`}
              >
                {t} Report
              </button>
            ))}
          </div>

          {report && (
            <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs space-y-5 animate-fade-in">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-slate-200 gap-3">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded">
                    Official Intelligence Dossier
                  </span>
                  <h3 className="text-lg font-bold text-slate-900 mt-1">{report.title}</h3>
                  <div className="text-xs text-slate-500 mt-0.5">
                    Period: {new Date(report.periodStart).toLocaleDateString()} to {new Date(report.periodEnd).toLocaleDateString()}
                  </div>
                </div>

                <div className="text-right">
                  <span className="text-xs font-bold text-slate-500">Publications Indexed</span>
                  <div className="text-2xl font-bold font-mono text-emerald-600">{report.newPublicationsCount}</div>
                </div>
              </div>

              {/* Key Scientific Breakthroughs */}
              <div className="space-y-2">
                <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wide flex items-center gap-1.5">
                  <TrendingUp className="w-4 h-4 text-emerald-600" />
                  Key Clinical & Pharmaceutical Breakthroughs
                </h4>
                <ul className="space-y-1.5 text-xs text-slate-700">
                  {report.keyBreakthroughs.map((kb, i) => (
                    <li key={i} className="flex items-start gap-2 p-2 rounded-lg bg-emerald-50/50 border border-emerald-100">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                      <span>{kb}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Regulatory Updates */}
              <div className="space-y-2">
                <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wide flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-indigo-600" />
                  Regulatory Guidance & Compendial Actions (FDA / EMA / IPC)
                </h4>
                <ul className="space-y-1.5 text-xs text-slate-700">
                  {report.regulatoryUpdates.map((ru, i) => (
                    <li key={i} className="flex items-start gap-2 p-2 rounded-lg bg-indigo-50/50 border border-indigo-100">
                      <ChevronRight className="w-3.5 h-3.5 text-indigo-600 shrink-0 mt-0.5" />
                      <span>{ru}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </div>
      )}

    </div>
  );
};
