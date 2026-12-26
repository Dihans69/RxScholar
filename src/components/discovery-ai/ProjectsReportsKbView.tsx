import React, { useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Download,
  ExternalLink,
  FileText,
  FolderKanban,
  Loader2,
  Plus,
  Trash2,
  XCircle,
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import { Document, Packer, Paragraph, TextRun } from 'docx';
import * as XLSX from 'xlsx';
import { DiscoveryAiClient } from '../../services/discoveryAiService';
import type {
  DiscoveryProject,
  DiscoveryReport,
  DiscoveryToolStatus,
} from '../../types/discoveryAi';

interface ProjectsReportsKbViewProps {
  mode: 'projects' | 'reports' | 'knowledge-base';
  projects: DiscoveryProject[];
  activeProject?: DiscoveryProject;
  reports: DiscoveryReport[];
  toolsStatus: DiscoveryToolStatus[];
  isAuthenticated: boolean;
  onSelectProject: (id: string) => void;
  onProjectSaved: (p: DiscoveryProject) => void;
  onProjectDeleted: (id: string) => void;
  onReportCreated: (r: DiscoveryReport) => void;
}

const SCIENTIFIC_SOURCES = [
  { name: 'UniProt KB', scope: 'Protein sequences, functional annotations, active sites, variants', status: 'Live REST API', url: 'https://www.uniprot.org/' },
  { name: 'RCSB Protein Data Bank', scope: 'Experimental X-ray, cryo-EM, NMR 3D structures', status: 'Live REST API', url: 'https://www.rcsb.org/' },
  { name: 'AlphaFold Protein Structure DB', scope: 'Pre-computed predicted 3D protein models (mmCIF/PDB)', status: 'Live REST API', url: 'https://alphafold.ebi.ac.uk/' },
  { name: 'InterPro', scope: 'Conserved domains, motifs, and protein families', status: 'Live REST API', url: 'https://www.ebi.ac.uk/interpro/' },
  { name: 'PubChem', scope: 'Chemical structures, SMILES, InChIKey, physicochemical descriptors', status: 'Live REST API', url: 'https://pubchem.ncbi.nlm.nih.gov/' },
  { name: 'ChEMBL', scope: 'Experimental bioactivity assays (IC50, Ki, Kd, EC50) & targets', status: 'Live REST API', url: 'https://www.ebi.ac.uk/chembl/' },
  { name: 'OpenFDA', scope: 'FDA drug labels, boxed warnings, adverse reactions, PK summaries', status: 'Live REST API', url: 'https://open.fda.gov/' },
  { name: 'LOTUS Natural Products', scope: 'Natural product structures and taxonomic occurrence records', status: 'Live REST API', url: 'https://lotus.naturalproducts.net/' },
  { name: 'Europe PMC / PubMed / Crossref / OpenAlex', scope: 'Peer-reviewed scientific literature and citations', status: 'Live REST API', url: 'https://europepmc.org/' },
];

export const ProjectsReportsKbView: React.FC<ProjectsReportsKbViewProps> = ({
  mode,
  projects,
  activeProject,
  reports,
  toolsStatus,
  isAuthenticated,
  onSelectProject,
  onProjectSaved,
  onProjectDeleted,
  onReportCreated,
}) => {
  const [projTitle, setProjTitle] = useState('');
  const [projArea, setProjArea] = useState('Oncology');
  const [projTarget, setProjTarget] = useState('');
  const [projObjective, setProjObjective] = useState('');

  const [reportTitle, setReportTitle] = useState(activeProject ? `${activeProject.title} — Discovery Report` : '');
  const [reportObj, setReportObj] = useState(activeProject?.objective || '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleCreateProject = async () => {
    if (!isAuthenticated) return setError('Sign in to create Discovery AI research projects.');
    if (!projTitle.trim()) return setError('Enter a project title.');
    setBusy(true);
    setError(null);
    try {
      const res = await DiscoveryAiClient.saveProject({
        title: projTitle.trim(),
        therapeuticArea: projArea,
        targetName: projTarget.trim() || undefined,
        objective: projObjective.trim(),
      });
      onProjectSaved(res.project);
      onSelectProject(res.project.id);
      setProjTitle('');
      setProjTarget('');
      setProjObjective('');
    } catch (e: any) {
      setError(e?.message || 'Failed to create project.');
    } finally {
      setBusy(false);
    }
  };

  const handleGenerateReport = async () => {
    if (!isAuthenticated) return setError('Sign in to generate scientific reports.');
    if (!reportTitle.trim() || !reportObj.trim()) return setError('Enter both report title and objective.');
    setBusy(true);
    setError(null);
    try {
      const res = await DiscoveryAiClient.generateReport({
        projectId: activeProject?.id,
        title: reportTitle.trim(),
        objective: reportObj.trim(),
        targetSummary: activeProject?.targetName,
      });
      onReportCreated(res.report);
    } catch (e: any) {
      setError(e?.message || 'Failed to generate report.');
    } finally {
      setBusy(false);
    }
  };

  const exportPdf = (r: DiscoveryReport) => {
    const doc = new jsPDF();
    doc.setFontSize(14);
    doc.text(r.title, 14, 18);
    doc.setFontSize(9);
    const lines = doc.splitTextToSize(
      `Objective:\n${r.objective}\n\nTarget Summary:\n${r.targetSummary}\n\nMethodology:\n${r.methodology}\n\nDocking Summary:\n${r.dockingSummary}\n\nADMET Summary:\n${r.admetSummary}\n\nMD Summary:\n${r.mdSummary}\n\nComparative Analysis:\n${r.comparativeAnalysis}\n\nLimitations:\n${r.limitations}\n\nContent SHA-256: ${r.contentHashSha256}`,
      180
    );
    doc.text(lines, 14, 28);
    doc.save(`${r.title.replace(/[^a-z0-9]+/gi, '_')}.pdf`);
  };

  const exportDocx = async (r: DiscoveryReport) => {
    const d = new Document({
      sections: [
        {
          children: [
            new Paragraph({ children: [new TextRun({ text: r.title, bold: true, size: 30 })] }),
            new Paragraph({ text: `Objective: ${r.objective}` }),
            new Paragraph({ text: `Target: ${r.targetSummary}` }),
            new Paragraph({ text: `Methodology: ${r.methodology}` }),
            new Paragraph({ text: `Docking: ${r.dockingSummary}` }),
            new Paragraph({ text: `ADMET: ${r.admetSummary}` }),
            new Paragraph({ text: `MD: ${r.mdSummary}` }),
            new Paragraph({ text: `Limitations: ${r.limitations}` }),
            new Paragraph({ text: `SHA-256 Integrity Hash: ${r.contentHashSha256}` }),
          ],
        },
      ],
    });
    const blob = await Packer.toBlob(d);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${r.title.replace(/[^a-z0-9]+/gi, '_')}.docx`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportXlsx = (r: DiscoveryReport) => {
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet([
      { Section: 'Title', Content: r.title },
      { Section: 'Objective', Content: r.objective },
      { Section: 'Target Summary', Content: r.targetSummary },
      { Section: 'Data Sources', Content: r.dataSources.join(', ') },
      { Section: 'Methodology', Content: r.methodology },
      { Section: 'Docking', Content: r.dockingSummary },
      { Section: 'ADMET', Content: r.admetSummary },
      { Section: 'MD', Content: r.mdSummary },
      { Section: 'Limitations', Content: r.limitations },
      { Section: 'SHA-256', Content: r.contentHashSha256 },
    ]);
    XLSX.utils.book_append_sheet(wb, ws, 'Discovery Report');
    XLSX.writeFile(wb, `${r.title.replace(/[^a-z0-9]+/gi, '_')}.xlsx`);
  };

  const exportJson = (r: DiscoveryReport) => {
    const blob = new Blob([JSON.stringify(r, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${r.title.replace(/[^a-z0-9]+/gi, '_')}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (mode === 'projects') {
    return (
      <div className="space-y-5">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <div className="flex items-center gap-2">
            <FolderKanban className="h-5 w-5 text-teal-600" />
            <h2 className="text-base font-bold text-slate-900 dark:text-white">Discovery Research Projects</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
            <input value={projTitle} onChange={(e) => setProjTitle(e.target.value)} placeholder="Project title (e.g., EGFR Resistance Inhibitors)" className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            <input value={projTarget} onChange={(e) => setProjTarget(e.target.value)} placeholder="Primary target (e.g., EGFR / P00533)" className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            <input value={projArea} onChange={(e) => setProjArea(e.target.value)} placeholder="Therapeutic area (e.g., Oncology)" className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
          </div>
          <textarea value={projObjective} onChange={(e) => setProjObjective(e.target.value)} rows={2} placeholder="Research objective & key hypotheses..." className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs" />
          <button onClick={handleCreateProject} disabled={busy} className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold inline-flex items-center gap-1.5">
            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />} Create Project
          </button>
          {error && <p className="text-xs text-rose-600">{error}</p>}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {projects.map((p) => (
            <div key={p.id} className={`rounded-2xl border p-4 space-y-2 bg-white dark:bg-slate-900 ${activeProject?.id === p.id ? 'border-teal-500 ring-1 ring-teal-500' : 'border-slate-200 dark:border-slate-800'}`}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">{p.title}</h3>
                  <p className="text-[11px] text-slate-500">{p.therapeuticArea}{p.targetName ? ` · Target: ${p.targetName}` : ''}</p>
                </div>
                <div className="flex items-center gap-1">
                  <button onClick={() => onSelectProject(p.id)} className="px-2.5 py-1 rounded-lg bg-teal-50 dark:bg-teal-950/50 text-teal-700 dark:text-teal-300 text-[11px] font-semibold">
                    {activeProject?.id === p.id ? 'Active' : 'Activate'}
                  </button>
                  <button
                    onClick={async () => {
                      await DiscoveryAiClient.deleteProject(p.id);
                      onProjectDeleted(p.id);
                    }}
                    className="p-1 text-slate-400 hover:text-rose-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              {p.objective && <p className="text-xs text-slate-600 dark:text-slate-300">{p.objective}</p>}
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (mode === 'reports') {
    return (
      <div className="space-y-5">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <div className="flex items-center gap-2">
            <FileText className="h-5 w-5 text-indigo-600" />
            <h2 className="text-base font-bold text-slate-900 dark:text-white">Discovery Report Generator</h2>
          </div>
          <input value={reportTitle} onChange={(e) => setReportTitle(e.target.value)} placeholder="Report title" className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs" />
          <textarea value={reportObj} onChange={(e) => setReportObj(e.target.value)} rows={2} placeholder="Research objective and scope..." className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs" />
          <button onClick={handleGenerateReport} disabled={busy} className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold inline-flex items-center gap-1.5">
            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileText className="h-3.5 w-3.5" />} Compile Report
          </button>
          {error && <p className="text-xs text-rose-600">{error}</p>}
        </div>

        <div className="space-y-3">
          {reports.map((r) => (
            <div key={r.id} className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2.5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">{r.title}</h3>
                  <p className="text-[11px] text-slate-500 font-mono">SHA-256: {r.contentHashSha256.slice(0, 16)}… · {new Date(r.createdAt).toLocaleString()}</p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button onClick={() => exportPdf(r)} className="px-2.5 py-1 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 text-[11px] font-semibold inline-flex items-center gap-1"><Download className="h-3 w-3" /> PDF</button>
                  <button onClick={() => exportDocx(r)} className="px-2.5 py-1 rounded-lg bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 text-[11px] font-semibold inline-flex items-center gap-1"><Download className="h-3 w-3" /> DOCX</button>
                  <button onClick={() => exportXlsx(r)} className="px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-[11px] font-semibold inline-flex items-center gap-1"><Download className="h-3 w-3" /> XLSX</button>
                  <button onClick={() => exportJson(r)} className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-[11px] font-semibold inline-flex items-center gap-1"><Download className="h-3 w-3" /> JSON</button>
                </div>
              </div>
              <p className="text-xs text-slate-700 dark:text-slate-300">{r.objective}</p>
              <p className="text-[11px] text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/30 rounded-lg p-2">{r.limitations}</p>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
        <div className="flex items-center gap-2">
          <BookOpen className="h-5 w-5 text-teal-600" />
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">Discovery Knowledge Base & Provider Status Matrix</h2>
            <p className="text-xs text-slate-500">Transparent overview of live public database integrations vs. external GPU/compute worker providers.</p>
          </div>
        </div>

        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 pt-2">Live Public Scientific Databases</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {SCIENTIFIC_SOURCES.map((s) => (
            <div key={s.name} className="rounded-xl border border-emerald-200/80 dark:border-emerald-900 bg-emerald-50/40 dark:bg-emerald-950/20 p-3 space-y-1 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-slate-900 dark:text-white">{s.name}</span>
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
              </div>
              <p className="text-slate-600 dark:text-slate-300 text-[11px]">{s.scope}</p>
              <a href={s.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[11px] text-sky-600 hover:underline">
                {s.status} <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          ))}
        </div>

        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 pt-3">External Compute Providers (Admin Configurable)</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {toolsStatus.map((t) => (
            <div key={t.providerId} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3.5 space-y-1.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-slate-900 dark:text-white">{t.name}</span>
                {t.configured ? (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300"><CheckCircle2 className="h-3.5 w-3.5" /> Configured</span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 dark:text-amber-300"><XCircle className="h-3.5 w-3.5" /> Config Required</span>
                )}
              </div>
              <p className="text-[11px] text-slate-600 dark:text-slate-300">{t.description}</p>
              <p className="text-[10px] font-mono text-slate-500">Provider ID: {t.providerId} · Tier: {t.tierAccess}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
