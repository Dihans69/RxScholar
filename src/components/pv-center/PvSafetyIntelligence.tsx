import React, { useEffect, useState } from 'react';
import {
  Activity,
  Bell,
  BookOpen,
  ExternalLink,
  Pill,
  Search,
  ShieldAlert,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  PvCenterService,
  type PVBootstrapPayload,
  type PVDrugSafetyProfileResponse,
} from '../../services/pvCenterService';
import { ADR_DATABASE } from '../../data/pharmacovigilanceData';
import type {
  PVAlertPriority,
  PVSafetyAlertRecord,
  PVSafetySignalRecord,
  PVSignalStatisticsResult,
  PVSignalStatus,
} from '../../types/pharmacovigilanceCenter';
import type { LiveLiteratureRecord } from '../../types/researchDrugLab';

interface PvSafetyIntelligenceProps {
  bootstrap: PVBootstrapPayload;
  initialDrug?: string;
  onStartReportForDrug?: (drug: string) => void;
}

type IntelTab = 'profiles' | 'explorer' | 'signals' | 'literature' | 'alerts';

const SIGNAL_STATUSES: PVSignalStatus[] = [
  'New potential signal',
  'Under investigation',
  'Validated for further assessment',
  'Not supported',
  'Known risk',
  'Closed',
];

export const PvSafetyIntelligence: React.FC<PvSafetyIntelligenceProps> = ({
  bootstrap,
  initialDrug = '',
  onStartReportForDrug,
}) => {
  const [tab, setTab] = useState<IntelTab>('profiles');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Drug Safety Profile
  const [drugQuery, setDrugQuery] = useState(initialDrug || 'Aspirin');
  const [profile, setProfile] = useState<PVDrugSafetyProfileResponse | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);

  // Reference AE Explorer (legacy ADR_DATABASE, explicitly labeled as Reference)
  const [aeSearch, setAeSearch] = useState('');

  // Signal Detection (2x2 Contingency)
  const [sigDrug, setSigDrug] = useState('');
  const [sigEvent, setSigEvent] = useState('');
  const [cellA, setCellA] = useState('0');
  const [cellB, setCellB] = useState('0');
  const [cellC, setCellC] = useState('0');
  const [cellD, setCellD] = useState('0');
  const [sigStats, setSigStats] = useState<PVSignalStatisticsResult | null>(null);
  const [savedSignals, setSavedSignals] = useState<PVSafetySignalRecord[]>([]);
  const [sigNotes, setSigNotes] = useState('');
  const [sigStatus, setSigStatus] = useState<PVSignalStatus>('New potential signal');

  // Literature PV Search
  const [litDrug, setLitDrug] = useState('');
  const [litEvent, setLitEvent] = useState('');
  const [litResults, setLitResults] = useState<LiveLiteratureRecord[]>([]);
  const [litLoading, setLitLoading] = useState(false);

  // Safety Alerts & Subscriptions
  const [alerts, setAlerts] = useState<PVSafetyAlertRecord[]>(bootstrap.alerts);
  const [subInput, setSubInput] = useState((bootstrap.subscriptions || []).join(', '));
  const [newAlertTitle, setNewAlertTitle] = useState('');
  const [newAlertDrug, setNewAlertDrug] = useState('');
  const [newAlertSource, setNewAlertSource] = useState('IPC / PvPI Safety Communication');
  const [newAlertUrl, setNewAlertUrl] = useState('https://www.ipc.gov.in/PvPI/adr.html');
  const [newAlertDesc, setNewAlertDesc] = useState('');
  const [newAlertPriority, setNewAlertPriority] = useState<PVAlertPriority>('Moderate');

  useEffect(() => {
    PvCenterService.listSignals()
      .then((res) => setSavedSignals(res.signals))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (initialDrug) {
      setDrugQuery(initialDrug);
      setTab('profiles');
      void handleLookupProfile(initialDrug);
    }
  }, [initialDrug]);

  const handleLookupProfile = async (target?: string) => {
    const q = (target ?? drugQuery).trim();
    if (!q) return;
    setProfileLoading(true);
    setError(null);
    try {
      const res = await PvCenterService.lookupDrugSafetyProfile(q);
      setProfile(res);
    } catch (err: any) {
      setError(err?.message || 'Drug safety lookup failed.');
    } finally {
      setProfileLoading(false);
    }
  };

  const handleCalcSignal = async () => {
    setError(null);
    setFeedback(null);
    try {
      const res = await PvCenterService.calculateSignal({
        drugName: sigDrug || 'Unspecified Drug',
        eventTerm: sigEvent || 'Unspecified Event',
        a: Number(cellA),
        b: Number(cellB),
        c: Number(cellC),
        d: Number(cellD),
      });
      setSigStats(res.stats);
    } catch (err: any) {
      setError(err?.message || 'Invalid contingency counts.');
    }
  };

  const handleSaveSignal = async () => {
    if (!sigDrug.trim() || !sigEvent.trim()) {
      setError('Enter both Drug Name and Event Term to save a signal record.');
      return;
    }
    try {
      const res = await PvCenterService.saveSignal({
        drugName: sigDrug,
        eventTerm: sigEvent,
        a: Number(cellA),
        b: Number(cellB),
        c: Number(cellC),
        d: Number(cellD),
        status: sigStatus,
        reviewNotes: sigNotes,
      });
      setSavedSignals((prev) => [res.signal, ...prev.filter((x) => x.id !== res.signal.id)]);
      setFeedback('Signal evaluation saved.');
      setSigNotes('');
    } catch (err: any) {
      setError(err?.message || 'Reviewer permission required to save signal.');
    }
  };

  const handleLitSearch = async () => {
    if (!litDrug.trim() && !litEvent.trim()) return;
    setLitLoading(true);
    setError(null);
    try {
      const res = await PvCenterService.searchLiterature({ drug: litDrug, event: litEvent });
      setLitResults(res.records);
    } catch (err: any) {
      setError(err?.message || 'Literature search failed.');
    } finally {
      setLitLoading(false);
    }
  };

  const handleSaveSubscriptions = async () => {
    try {
      const drugs = subInput.split(',').map((s) => s.trim()).filter(Boolean);
      await PvCenterService.updateSubscriptions(drugs);
      setFeedback('Drug safety alert subscriptions updated.');
    } catch (err: any) {
      setError(err?.message || 'Failed to save subscriptions.');
    }
  };

  const handlePublishAlert = async () => {
    if (!newAlertTitle.trim() || !newAlertSource.trim()) return;
    try {
      const res = await PvCenterService.saveAlert({
        title: newAlertTitle,
        productName: newAlertDrug || 'General',
        source: newAlertSource,
        sourceUrl: newAlertUrl,
        description: newAlertDesc,
        priority: newAlertPriority,
        alertStatus: 'published',
      });
      setAlerts((prev) => [res.alert, ...prev]);
      setNewAlertTitle('');
      setNewAlertDrug('');
      setNewAlertDesc('');
      setFeedback('Safety alert published.');
    } catch (err: any) {
      setError(err?.message || 'Requires managePVSafetyAlerts permission.');
    }
  };

  const filteredAdrs = ADR_DATABASE.filter((item) => {
    const q = aeSearch.toLowerCase().trim();
    if (!q) return true;
    return (
      item.drugGenericName.toLowerCase().includes(q) ||
      item.reactionName.toLowerCase().includes(q) ||
      item.drugClass.toLowerCase().includes(q)
    );
  });

  const inputCls =
    'rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100';

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-1.5 border-b border-slate-200 dark:border-slate-800 pb-2 text-xs">
        {([
          ['profiles', 'Drug Safety Profiles', Pill],
          ['explorer', `Adverse Event Reference (${ADR_DATABASE.length})`, ShieldAlert],
          ['signals', 'Signal Detection (PRR/ROR/IC)', Activity],
          ['literature', 'Literature Monitoring', BookOpen],
          ['alerts', `Safety Alerts (${alerts.length})`, Bell],
        ] as const).map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-medium transition-colors ${
              tab === id
                ? 'bg-slate-900 text-white dark:bg-teal-700'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Icon className="w-3.5 h-3.5" /> {label}
          </button>
        ))}
      </div>

      {error && <div className="rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 px-3 py-2 text-xs text-red-800 dark:text-red-300">{error}</div>}
      {feedback && <div className="rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/30 px-3 py-2 text-xs text-emerald-900 dark:text-emerald-200">{feedback}</div>}

      {/* Drug Safety Profiles */}
      {tab === 'profiles' && (
        <div className="space-y-4">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-wrap gap-2 items-center">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
              <input
                value={drugQuery}
                onChange={(e) => setDrugQuery(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleLookupProfile()}
                placeholder="Search INN/generic drug name (e.g., Aspirin, Metformin, Warfarin)…"
                className="w-full pl-8 pr-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
              />
            </div>
            <button
              type="button"
              onClick={() => handleLookupProfile()}
              disabled={profileLoading}
              className="rounded-lg bg-teal-700 hover:bg-teal-800 text-white px-4 py-2 text-xs font-medium disabled:opacity-60"
            >
              {profileLoading ? 'Querying OpenFDA / PubChem…' : 'Lookup Safety Profile'}
            </button>
          </div>

          {profile && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <div className="lg:col-span-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3 text-xs">
                <div className="flex flex-wrap justify-between items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-2">
                  <div>
                    <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{profile.drug}</h4>
                    <p className="text-slate-500">Live external reference lookup + internal permitted RxScholar counts</p>
                  </div>
                  {onStartReportForDrug && (
                    <button
                      type="button"
                      onClick={() => onStartReportForDrug(profile.drug)}
                      className="rounded-lg border border-teal-600 text-teal-700 dark:text-teal-400 px-3 py-1.5 text-xs font-medium"
                    >
                      Report Suspected ADR
                    </button>
                  )}
                </div>
                {profile.externalError && (
                  <p className="text-amber-700 dark:text-amber-400">External API note: {profile.externalError}</p>
                )}
                {profile.externalProfile && (
                  <div className="space-y-2">
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 rounded-lg bg-slate-50 dark:bg-slate-950/50 p-3">
                      <div><span className="text-slate-500 block">Formula</span><strong className="font-mono">{profile.externalProfile.molecularFormula || '—'}</strong></div>
                      <div><span className="text-slate-500 block">Mol. Weight</span><strong className="tabular-nums">{profile.externalProfile.molecularWeight ?? '—'}</strong></div>
                      <div><span className="text-slate-500 block">PubChem CID</span><strong className="font-mono">{profile.externalProfile.pubchemCid ?? '—'}</strong></div>
                    </div>
                    {profile.externalProfile.boxedWarning && (
                      <div className="rounded-lg border border-red-200 dark:border-red-900/50 bg-red-50/70 dark:bg-red-950/30 p-3 text-red-900 dark:text-red-200">
                        <strong className="block mb-1">OpenFDA Boxed Warning (Label Reference)</strong>
                        <p className="line-clamp-6">{String(profile.externalProfile.boxedWarning)}</p>
                      </div>
                    )}
                    {profile.externalProfile.adverseReactions && (
                      <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3">
                        <strong className="block mb-1">Known Label Adverse Reactions (OpenFDA)</strong>
                        <p className="text-slate-600 dark:text-slate-300 line-clamp-6">{String(profile.externalProfile.adverseReactions)}</p>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3 text-xs">
                <h5 className="font-semibold text-slate-900 dark:text-slate-100">Internal RxScholar Counts</h5>
                <div className="space-y-2 tabular-nums">
                  <div className="flex justify-between"><span>Real Submitted Reports</span><strong>{profile.internalSafetySummary.realReportCount}</strong></div>
                  <div className="flex justify-between"><span>Serious (ICH E2A)</span><strong>{profile.internalSafetySummary.seriousRealCount}</strong></div>
                  <div className="flex justify-between"><span>Educational Simulations</span><strong>{profile.internalSafetySummary.simulationReportCount}</strong></div>
                  <div className="flex justify-between"><span>Related Signals</span><strong>{profile.relatedSignals.length}</strong></div>
                  <div className="flex justify-between"><span>Published Alerts</span><strong>{profile.relatedAlerts.length}</strong></div>
                </div>
                <p className="text-[11px] text-slate-500 border-t border-slate-100 dark:border-slate-800 pt-2">
                  {profile.internalSafetySummary.note}
                </p>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Legacy ADR Reference Database — Explicitly Labeled */}
      {tab === 'explorer' && (
        <div className="space-y-3">
          <div className="rounded-lg border border-indigo-200 dark:border-indigo-900/50 bg-indigo-50/50 dark:bg-indigo-950/20 px-3 py-2 text-xs text-indigo-900 dark:text-indigo-200">
            Educational / Reference Dataset — Curated pharmacology monograph examples strictly separated from live patient ADR submissions.
          </div>
          <input value={aeSearch} onChange={(e) => setAeSearch(e.target.value)} placeholder="Filter drug, reaction, or drug class…" className={`${inputCls} w-full max-w-md`} />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {filteredAdrs.map((item) => (
              <div key={item.id} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-1.5 text-xs">
                <div className="flex justify-between gap-2">
                  <strong className="text-slate-900 dark:text-slate-100">{item.drugGenericName} — {item.reactionName}</strong>
                  <span className="text-slate-500 whitespace-nowrap">{item.severity}</span>
                </div>
                <p className="text-[11px] text-slate-500">{item.drugClass} · {item.rawlsThompsonType} · {item.onsetTiming}</p>
                <p className="text-slate-600 dark:text-slate-300 line-clamp-3">{item.clinicalManifestations}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Signal Detection Engine */}
      {tab === 'signals' && (
        <div className="space-y-4">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3 text-xs">
            <div>
              <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Disproportionality Signal Calculator (2×2 Contingency Table)
              </h4>
              <p className="text-slate-500">
                Enter verified counts from a permitted spontaneous dataset to calculate PRR, ROR, 95% CIs, Yates Chi-square, exact Fisher two-sided p-value, and simplified BCPNN IC. Haldane-Anscombe +0.5 continuity correction is applied automatically when any cell is zero.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2">
              <input value={sigDrug} onChange={(e) => setSigDrug(e.target.value)} placeholder="Drug name" className={inputCls} />
              <input value={sigEvent} onChange={(e) => setSigEvent(e.target.value)} placeholder="Event term" className={inputCls} />
              <input type="number" min={0} value={cellA} onChange={(e) => setCellA(e.target.value)} placeholder="a (D+E)" className={inputCls} title="a: Drug + Event" />
              <input type="number" min={0} value={cellB} onChange={(e) => setCellB(e.target.value)} placeholder="b (D+other)" className={inputCls} title="b: Drug + Other events" />
              <input type="number" min={0} value={cellC} onChange={(e) => setCellC(e.target.value)} placeholder="c (other+E)" className={inputCls} title="c: Other drugs + Event" />
              <input type="number" min={0} value={cellD} onChange={(e) => setCellD(e.target.value)} placeholder="d (other+other)" className={inputCls} title="d: Other drugs + Other events" />
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={handleCalcSignal} className="rounded-lg bg-teal-700 hover:bg-teal-800 text-white px-4 py-2 font-medium">Calculate Metrics</button>
              {bootstrap.actor.isReviewer && (
                <>
                  <select value={sigStatus} onChange={(e) => setSigStatus(e.target.value as PVSignalStatus)} className={inputCls}>
                    {SIGNAL_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                  <input value={sigNotes} onChange={(e) => setSigNotes(e.target.value)} placeholder="Review notes / confounders…" className={`${inputCls} flex-1 min-w-[180px]`} />
                  <button type="button" onClick={handleSaveSignal} className="rounded-lg border border-teal-600 text-teal-700 dark:text-teal-400 px-3 py-2 font-medium">Save Signal Record</button>
                </>
              )}
            </div>

            {sigStats && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-2 border-t border-slate-100 dark:border-slate-800">
                <div className="space-y-2 tabular-nums">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-2.5"><span className="text-slate-500 block text-[11px]">PRR (95% CI)</span><strong>{sigStats.prr.estimate.toFixed(2)}</strong><span className="block text-[10px] text-slate-400">[{sigStats.prr.ciLow.toFixed(2)}, {sigStats.prr.ciHigh.toFixed(2)}]</span></div>
                    <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-2.5"><span className="text-slate-500 block text-[11px]">ROR (95% CI)</span><strong>{sigStats.ror.estimate.toFixed(2)}</strong><span className="block text-[10px] text-slate-400">[{sigStats.ror.ciLow.toFixed(2)}, {sigStats.ror.ciHigh.toFixed(2)}]</span></div>
                    <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-2.5"><span className="text-slate-500 block text-[11px]">IC (IC025)</span><strong>{sigStats.informationComponent.ic.toFixed(2)}</strong><span className="block text-[10px] text-slate-400">IC025 {sigStats.informationComponent.ic025.toFixed(2)}</span></div>
                    <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-2.5"><span className="text-slate-500 block text-[11px]">Fisher p / χ²</span><strong>{sigStats.fisherExactTwoSidedP.toExponential(2)}</strong><span className="block text-[10px] text-slate-400">χ² {sigStats.chiSquareYates.toFixed(2)}</span></div>
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400">
                    EBGM Note: <strong>{sigStats.ebgmStatus}</strong>
                  </p>
                  <p className="text-[11px] text-amber-800 dark:text-amber-300">
                    Disproportionality screening is NOT proof of causation or incidence. {sigStats.limitations.join(' ')}
                  </p>
                </div>
                <div className="h-44">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={[
                      { name: 'PRR', value: Number(sigStats.prr.estimate.toFixed(2)) },
                      { name: 'ROR', value: Number(sigStats.ror.estimate.toFixed(2)) },
                      { name: 'IC', value: Number(sigStats.informationComponent.ic.toFixed(2)) },
                    ]}>
                      <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                      <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Bar dataKey="value" fill="#0f766e" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2 text-xs">
            <h4 className="font-semibold">Saved Signal Evaluation Records ({savedSignals.length})</h4>
            {savedSignals.length === 0 ? (
              <p className="text-slate-500">No signal records saved yet.</p>
            ) : (
              savedSignals.map((s) => (
                <div key={s.id} className="rounded-lg border border-slate-200 dark:border-slate-800 p-3 flex flex-wrap justify-between gap-2 tabular-nums">
                  <div>
                    <strong>{s.drugName} + {s.eventTerm}</strong>
                    <span className="text-slate-500 ml-2">Step {s.workflowStep}/10 · {s.status}</span>
                  </div>
                  <span className="text-slate-600 dark:text-slate-300">
                    PRR {s.statistics.prr.estimate.toFixed(2)} · ROR {s.statistics.ror.estimate.toFixed(2)} · IC {s.statistics.informationComponent.ic.toFixed(2)}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Literature Monitoring */}
      {tab === 'literature' && (
        <div className="space-y-4 text-xs">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-wrap gap-2">
            <input value={litDrug} onChange={(e) => setLitDrug(e.target.value)} placeholder="Drug name (e.g., Amiodarone)" className={`${inputCls} flex-1 min-w-[160px]`} />
            <input value={litEvent} onChange={(e) => setLitEvent(e.target.value)} placeholder="Adverse event (e.g., hepatotoxicity)" className={`${inputCls} flex-1 min-w-[160px]`} />
            <button type="button" onClick={handleLitSearch} disabled={litLoading} className="rounded-lg bg-teal-700 text-white px-4 py-2 font-medium disabled:opacity-60">
              {litLoading ? 'Searching PubMed / Europe PMC…' : 'Search PV Literature'}
            </button>
          </div>
          <div className="space-y-2">
            {litResults.map((rec) => (
              <div key={rec.id} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-1">
                <div className="flex justify-between gap-2">
                  <strong className="text-slate-900 dark:text-slate-100">{rec.title}</strong>
                  {rec.sourceUrl && (
                    <a href={rec.sourceUrl} target="_blank" rel="noopener noreferrer" className="text-teal-700 dark:text-teal-400 inline-flex items-center gap-1 shrink-0">
                      Source <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
                <p className="text-[11px] text-slate-500">
                  {rec.source.toUpperCase()} · {rec.journal || '—'} · {rec.publicationYear || '—'} {rec.pmid ? `· PMID: ${rec.pmid}` : ''} {rec.doi ? `· DOI: ${rec.doi}` : ''}
                </p>
                {rec.abstract && <p className="text-slate-600 dark:text-slate-300 line-clamp-3">{rec.abstract}</p>}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Safety Alerts & Subscriptions */}
      {tab === 'alerts' && (
        <div className="space-y-4 text-xs">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-wrap items-center gap-2">
            <span className="font-semibold">Alert Subscriptions (comma-separated drug names):</span>
            <input value={subInput} onChange={(e) => setSubInput(e.target.value)} placeholder="e.g., Warfarin, Methotrexate, Aspirin" className={`${inputCls} flex-1 min-w-[200px]`} />
            <button type="button" onClick={handleSaveSubscriptions} className="rounded-lg border border-teal-600 text-teal-700 dark:text-teal-400 px-3 py-2 font-medium">Save Watchlist</button>
          </div>

          {bootstrap.actor.canManageAlerts && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2">
              <p className="font-semibold">Publish Verified Safety Alert (Authorized Role)</p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input value={newAlertTitle} onChange={(e) => setNewAlertTitle(e.target.value)} placeholder="Alert title" className={inputCls} />
                <input value={newAlertDrug} onChange={(e) => setNewAlertDrug(e.target.value)} placeholder="Affected product" className={inputCls} />
                <select value={newAlertPriority} onChange={(e) => setNewAlertPriority(e.target.value as PVAlertPriority)} className={inputCls}>
                  <option value="Informational">Informational</option>
                  <option value="Moderate">Moderate</option>
                  <option value="High">High</option>
                  <option value="Critical">Critical</option>
                </select>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input value={newAlertSource} onChange={(e) => setNewAlertSource(e.target.value)} placeholder="Issuing Authority / Source" className={inputCls} />
                <input value={newAlertUrl} onChange={(e) => setNewAlertUrl(e.target.value)} placeholder="Official Source URL" className={inputCls} />
              </div>
              <textarea rows={2} value={newAlertDesc} onChange={(e) => setNewAlertDesc(e.target.value)} placeholder="Verified summary & action guidance…" className={`${inputCls} w-full`} />
              <button type="button" onClick={handlePublishAlert} className="rounded-lg bg-teal-700 text-white px-4 py-1.5 font-medium">Publish Alert</button>
            </div>
          )}

          <div className="space-y-2">
            {alerts.length === 0 ? (
              <p className="text-slate-500">No published alerts yet. Authorized administrators can publish source-linked safety communications above.</p>
            ) : (
              alerts.map((a) => (
                <div key={a.id} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-1">
                  <div className="flex flex-wrap justify-between gap-2">
                    <strong className="text-slate-900 dark:text-slate-100">{a.title}</strong>
                    <span className="text-slate-500">{a.priority} · {a.publicationDate}</span>
                  </div>
                  <p className="text-slate-600 dark:text-slate-300">{a.description}</p>
                  <div className="text-[11px] text-slate-500 flex items-center gap-2">
                    <span>{a.productName} · {a.issuingAuthority}</span>
                    {a.sourceUrl && <a href={a.sourceUrl} target="_blank" rel="noopener noreferrer" className="text-teal-700 dark:text-teal-400 underline">Official Link</a>}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};
