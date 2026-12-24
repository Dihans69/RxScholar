import React, { useEffect, useState } from 'react';
import { BookOpen, Download, FileText, GraduationCap, Sparkles } from 'lucide-react';
import { PvCenterService } from '../../services/pvCenterService';
import { ClinicalAnalyticsDashboard } from '../pharmacovigilance/ClinicalAnalyticsDashboard';
import type { PVRegulatoryDocumentRecord } from '../../types/pharmacovigilanceCenter';

interface PvAcademyAndResearchProps {
  onAskAI?: (prompt: string, taskType: any) => void;
}

const PV_ACADEMY_SYLLABUS: Array<{ num: number; title: string; focus: string; standard: string }> = [
  { num: 1, title: 'Introduction to Pharmacovigilance', focus: 'Thalidomide history, scope, benefit-risk balance', standard: 'WHO Basics' },
  { num: 2, title: 'PvPI & Indian Regulatory Framework', focus: 'IPC, NCC, ADR Monitoring Centres, official forms', standard: 'PvPI Guidance' },
  { num: 3, title: 'Global Systems (WHO, EMA, FDA, CDSCO)', focus: 'VigiBase, EudraVigilance, FAERS, spontaneous limits', standard: 'ICH / WHO' },
  { num: 4, title: 'ADR Classification (Rawlins & Thompson)', focus: 'Type A–F mechanisms and prevention strategies', standard: 'Clinical Pharm' },
  { num: 5, title: 'Seriousness vs Severity (ICH E2A)', focus: 'Regulatory 6 criteria vs intensity grading', standard: 'ICH E2A' },
  { num: 6, title: 'ICSR Lifecycle & Minimum Criteria', focus: '4 ICH minimum elements, triage, validation', standard: 'ICH E2D' },
  { num: 7, title: 'Duplicate Detection & Case Linking', focus: 'Probabilistic matching, merging without deletion', standard: 'ICH E2B(R3)' },
  { num: 8, title: 'Terminology Coding Principles', focus: 'Why licensed MedDRA/WHO-ART & ATC/INN matter', standard: 'MedDRA Note' },
  { num: 9, title: 'WHO-UMC Causality Assessment', focus: '6 categories, dechallenge/rechallenge, confounders', standard: 'WHO-UMC' },
  { num: 10, title: 'Naranjo Algorithm (Educational)', focus: '10-item probability scale & known limitations', standard: 'Educational' },
  { num: 11, title: 'Medical Narrative Writing', focus: 'Neutral, factual chronological safety narratives', standard: 'GVP Module VI' },
  { num: 12, title: 'Vaccine Safety & AEFI', focus: 'Immunization error vs coincidental vs reaction', standard: 'WHO AEFI' },
  { num: 13, title: 'Special Populations (Preg, Paed, Geri)', focus: 'Gestational exposure, dosing errors, polypharmacy', standard: 'ICH E2D' },
  { num: 14, title: 'Medication Errors & Product Quality', focus: 'Near misses, packaging defects, lack of efficacy', standard: 'ISMP / PvPI' },
  { num: 15, title: 'ICH E2B(R3) Electronic Messaging', focus: 'XML structure, C/D/E/G data elements & validation', standard: 'ICH E2B(R3)' },
  { num: 16, title: 'Quantitative Signal Detection', focus: 'PRR, ROR, IC, Chi-square, Fisher, zero-cell bias', standard: 'CIOMS VIII' },
  { num: 17, title: 'Literature-Based Safety Monitoring', focus: 'PubMed/Europe PMC screening & case extraction', standard: 'GVP Module VI' },
  { num: 18, title: 'PSUR/PBRER, RMP & Risk Minimization', focus: 'Aggregate safety reports & SOP documentation', standard: 'ICH E2C(R2)' },
];

const EDUCATIONAL_CASE_DRILLS = [
  {
    id: 'sim-1',
    title: 'FICTIONAL TEACHING CASE #1 — Rash after Amoxicillin',
    vignette:
      '42-year-old adult developed a generalized maculopapular rash 4 days after starting oral amoxicillin 500 mg TID for acute sinusitis. No mucosal involvement or dyspnea. Rash improved 3 days after stopping amoxicillin; no rechallenge performed. Concomitant: paracetamol PRN.',
    discussion: 'Non-serious (no ICH E2A criterion), Moderate severity. Dechallenge positive, no rechallenge — classic WHO-UMC "Probable / Likely" teaching discussion.',
  },
  {
    id: 'sim-2',
    title: 'FICTIONAL TEACHING CASE #2 — Hospitalization with Severe Hypoglycemia',
    vignette:
      '71-year-old elderly patient with CKD stage 3 experienced blood glucose 38 mg/dL with confusion 6 days after adding glibenclamide to existing therapy, requiring 48-hour hospitalization and IV dextrose.',
    discussion: 'Serious (Hospitalization criterion met). Key teaching point: renal impairment confounder + Beers Criteria appropriateness + follow-up questions on meal intake and baseline eGFR.',
  },
];

type SubTab = 'academy' | 'cases' | 'stats' | 'docs';

export const PvAcademyAndResearch: React.FC<PvAcademyAndResearchProps> = ({ onAskAI }) => {
  const [tab, setTab] = useState<SubTab>('academy');
  const [docs, setDocs] = useState<PVRegulatoryDocumentRecord[]>([]);
  const [docTitle, setDocTitle] = useState('');
  const [docDrug, setDocDrug] = useState('');
  const [docType, setDocType] = useState<PVRegulatoryDocumentRecord['docType']>('PSUR / PBRER Draft');
  const [docStd, setDocStd] = useState<PVRegulatoryDocumentRecord['standardReference']>('ICH E2C(R2)');
  const [docContent, setDocContent] = useState('');
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    PvCenterService.listRegulatoryDocs()
      .then((res) => setDocs(res.docs))
      .catch(() => {});
  }, []);

  const handleSaveDoc = async () => {
    if (!docTitle.trim()) return;
    const res = await PvCenterService.saveRegulatoryDoc({
      title: docTitle,
      drugName: docDrug,
      docType,
      standardReference: docStd,
      content: docContent,
    });
    setDocs((prev) => [res.doc, ...prev]);
    setDocTitle('');
    setDocContent('');
    setMsg('Regulatory documentation draft saved.');
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-1.5 border-b border-slate-200 dark:border-slate-800 pb-2 text-xs">
        {([
          ['academy', '18-Course PV Academy', GraduationCap],
          ['cases', 'Educational Case Drills', BookOpen],
          ['stats', 'Reference Analytics (Legacy)', Sparkles],
          ['docs', 'Regulatory Docs & PSUR/SOP', FileText],
        ] as const).map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-medium ${
              tab === id
                ? 'bg-slate-900 text-white dark:bg-teal-700'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Icon className="w-3.5 h-3.5" /> {label}
          </button>
        ))}
      </div>

      {tab === 'academy' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
          {PV_ACADEMY_SYLLABUS.map((c) => (
            <div key={c.num} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col justify-between gap-2">
              <div>
                <div className="flex justify-between text-[11px] text-slate-500 mb-1">
                  <span className="tabular-nums font-semibold">Module {c.num}</span>
                  <span>{c.standard}</span>
                </div>
                <h4 className="font-semibold text-slate-900 dark:text-slate-100">{c.title}</h4>
                <p className="text-slate-600 dark:text-slate-400 mt-1">{c.focus}</p>
              </div>
              {onAskAI && (
                <button
                  type="button"
                  onClick={() =>
                    onAskAI(
                      `Generate 3 concise pharmacy practice MCQs with answer keys and rationales on: ${c.title} (${c.focus}).`,
                      'educational_mcq'
                    )
                  }
                  className="text-left text-[11px] font-medium text-teal-700 dark:text-teal-400 hover:underline pt-1"
                >
                  Practice MCQs via PV Assistant →
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {tab === 'cases' && (
        <div className="space-y-3 text-xs">
          <div className="rounded-lg border border-indigo-200 dark:border-indigo-900/50 bg-indigo-50/50 dark:bg-indigo-950/20 px-3 py-2 text-indigo-900 dark:text-indigo-200">
            All cases below are FICTIONAL EDUCATIONAL SIMULATIONS for WHO-UMC / Naranjo practice. They are NOT real patient reports and never enter live analytics.
          </div>
          {EDUCATIONAL_CASE_DRILLS.map((c) => (
            <div key={c.id} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2">
              <h4 className="font-semibold text-slate-900 dark:text-slate-100">{c.title}</h4>
              <p className="text-slate-700 dark:text-slate-300">{c.vignette}</p>
              <p className="text-[11px] text-teal-800 dark:text-teal-300 bg-teal-50/60 dark:bg-teal-950/30 rounded-lg p-2.5">
                <strong>Teaching Discussion:</strong> {c.discussion}
              </p>
            </div>
          ))}
        </div>
      )}

      {tab === 'stats' && (
        <div className="space-y-3">
          <div className="rounded-lg border border-indigo-200 dark:border-indigo-900/50 bg-indigo-50/50 dark:bg-indigo-950/20 px-3 py-2 text-xs text-indigo-900 dark:text-indigo-200">
            Educational Reference View — Displays statistics from the curated monograph reference database (NOT live spontaneous patient reports).
          </div>
          <ClinicalAnalyticsDashboard />
        </div>
      )}

      {tab === 'docs' && (
        <div className="space-y-4 text-xs">
          {msg && <div className="rounded-lg border border-emerald-200 bg-emerald-50 dark:bg-emerald-950/30 px-3 py-2 text-emerald-800 dark:text-emerald-200">{msg}</div>}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2.5">
            <h4 className="font-semibold text-slate-900 dark:text-slate-100">Create Regulatory / Safety Documentation Draft</h4>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
              <input value={docTitle} onChange={(e) => setDocTitle(e.target.value)} placeholder="Document title" className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5" />
              <input value={docDrug} onChange={(e) => setDocDrug(e.target.value)} placeholder="Drug / Product" className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5" />
              <select value={docType} onChange={(e) => setDocType(e.target.value as any)} className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1.5">
                <option value="PSUR / PBRER Draft">PSUR / PBRER Draft</option>
                <option value="Risk Management Plan">Risk Management Plan</option>
                <option value="Signal Evaluation Report">Signal Evaluation Report</option>
                <option value="PV SOP Template">PV SOP Template</option>
                <option value="Safety Communication Draft">Safety Communication Draft</option>
                <option value="Literature Review Report">Literature Review Report</option>
              </select>
              <select value={docStd} onChange={(e) => setDocStd(e.target.value as any)} className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1.5">
                <option value="ICH E2C(R2)">ICH E2C(R2)</option>
                <option value="ICH E2E">ICH E2E</option>
                <option value="ICH E2B(R3)">ICH E2B(R3)</option>
                <option value="WHO-UMC">WHO-UMC</option>
                <option value="PvPI Guidance">PvPI Guidance</option>
              </select>
            </div>
            <textarea rows={5} value={docContent} onChange={(e) => setDocContent(e.target.value)} placeholder="Insert verified content or placeholders like [Insert exposure data]…" className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 p-2.5" />
            <button type="button" onClick={handleSaveDoc} className="rounded-lg bg-teal-700 text-white px-4 py-1.5 font-medium">Save Draft</button>
          </div>

          <div className="space-y-2">
            {docs.map((d) => (
              <div key={d.id} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-wrap justify-between items-center gap-2">
                <div>
                  <strong className="text-slate-900 dark:text-slate-100">{d.title}</strong>
                  <p className="text-[11px] text-slate-500">{d.docType} · {d.standardReference} · {d.version} · {d.status}</p>
                </div>
                <button
                  type="button"
                  onClick={() => void PvCenterService.downloadRegulatoryDocx(d)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-medium"
                >
                  <Download className="w-3.5 h-3.5" /> Export DOCX
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
