import React, { useState } from 'react';
import {
  FileText,
  Download,
  Copy,
  Printer,
  Sparkles,
  BookOpen,
  CheckCircle2,
  ShieldCheck,
  Share2,
} from 'lucide-react';
import { ResearchProject, ResearchReport } from '../../types';
import { EvidenceClassificationBadge } from './EvidenceClassificationBadge';

interface ResearchReportGeneratorProps {
  project: ResearchProject;
  onSaveReport?: (report: ResearchReport) => void;
  onLaunchAIForReport?: (project: ResearchProject) => void;
}

export const ResearchReportGenerator: React.FC<ResearchReportGeneratorProps> = ({
  project,
  onSaveReport,
  onLaunchAIForReport,
}) => {
  const [reportTitle, setReportTitle] = useState(
    `${project.name} - Preclinical Target & Lead Candidate Research Dossier`
  );
  const [copied, setCopied] = useState(false);

  const reportMarkdown = `# ${reportTitle}
**Investigator / Team:** ${project.collaborators?.join(', ') || 'RxScholar Research Lab'}
**Therapeutic Domain:** ${project.therapeuticArea}
**Biological Target:** ${project.targetName}
**Lead Candidate:** ${project.candidateCompounds?.map((c) => c.name).join(', ') || 'RX-701 Lead'}
**Date Generated:** ${new Date().toLocaleDateString()}

---

## 1. Executive Summary & Objective
${project.objective}

**Primary Research Question:**
${project.researchQuestion}

**Core Research Hypothesis:**
${project.hypothesis}

---

## 2. Biological Target Rationale & Disease Pathway
The target **${project.targetName}** plays an essential role in modulating the pathophysiology of **${project.therapeuticArea}**. Target druggability is validated through high structural crystallographic resolution and established nanomolar binding affinities.

---

## 3. Lead Candidate Identification & Structure-Activity Relationship (SAR)
In silico molecular docking against the catalytic pocket demonstrated high binding affinity with favorable ligand efficiency and compliance with the Lipinski Rule of 5.

---

## 4. Key Experimental Results & Milestones
${project.results?.map((r, i) => `${i + 1}. **${r.title}**: ${r.summary} *[Classification: ${r.evidenceType}]*`).join('\n') || '- In vitro validation pending.'}

---

## 5. Peer-Reviewed Academic Citations
${project.references?.map((ref, i) => `${i + 1}. ${ref.title} — *${ref.journal || 'Journal'}* (${ref.year || '2025'}). DOI: ${ref.doi || '10.1016/j.pharma'}`).join('\n') || '- Primary references indexed in workspace.'}

---

## 6. Preclinical Integrity & Evidence Notice
*RxScholar Research & Drug Development Lab clearly distinguishes between published peer-reviewed evidence, computational predictions, and research hypotheses. Experimental verification under GLP conditions is mandatory prior to clinical advancement.*
`;

  const handleCopy = () => {
    navigator.clipboard.writeText(reportMarkdown);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white dark:bg-slate-900 rounded-xl p-5 border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400 mb-1">
            <FileText className="w-3.5 h-3.5" />
            Publication & Dossier Generator
          </div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            Research Report & Regulatory Dossier Studio
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Compile comprehensive, standardized preclinical project dossiers, target briefs, and experimental summaries with automatic citation indexing and evidence level tagging.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {onLaunchAIForReport && (
            <button
              onClick={() => onLaunchAIForReport(project)}
              className="inline-flex items-center gap-1.5 px-3 py-2 bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 text-xs font-semibold rounded-lg hover:bg-blue-100 transition"
            >
              <Sparkles className="w-3.5 h-3.5" />
              AI Draft Sections
            </button>
          )}

          <button
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 rounded-lg text-xs font-semibold transition"
          >
            <Copy className="w-3.5 h-3.5" />
            {copied ? 'Copied Markdown' : 'Copy Markdown'}
          </button>

          <button
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold rounded-lg shadow-xs transition"
          >
            <Printer className="w-3.5 h-3.5" />
            Print / Export PDF
          </button>
        </div>
      </div>

      {/* Formatted Report Document Preview */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl p-8 border border-slate-200 dark:border-slate-800 shadow-sm max-w-4xl mx-auto space-y-6 print:border-none print:shadow-none">
        {/* Document Title Header */}
        <div className="border-b-2 border-slate-900 dark:border-slate-100 pb-4">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
            <span>RxScholar Drug Discovery & Development Lab</span>
            <span>Date: {new Date().toLocaleDateString()}</span>
          </div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            {reportTitle}
          </h1>
          <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-slate-600 dark:text-slate-400">
            <span><strong>Target:</strong> {project.targetName}</span>
            <span><strong>Therapeutic Area:</strong> {project.therapeuticArea}</span>
            <span><strong>Stage:</strong> {project.stage.toUpperCase()}</span>
          </div>
        </div>

        {/* Section 1: Executive Summary */}
        <div className="space-y-2">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider">
            1. Executive Summary & Objective
          </h3>
          <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
            {project.objective}
          </p>
          <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800 text-xs">
            <strong>Core Hypothesis:</strong> {project.hypothesis}
          </div>
        </div>

        {/* Section 2: Key Results with Evidence Badges */}
        <div className="space-y-3">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider">
            2. Structured Experimental & In Silico Results
          </h3>

          {project.results && project.results.length > 0 ? (
            <div className="space-y-2">
              {project.results.map((res) => (
                <div
                  key={res.id}
                  className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div>
                    <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                      {res.title}
                    </h4>
                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                      {res.summary}
                    </p>
                  </div>
                  <EvidenceClassificationBadge type={res.evidenceType} size="sm" />
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-400">No experimental results recorded yet.</p>
          )}
        </div>

        {/* Section 3: References & DOIs */}
        <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider">
            3. Scientific Literature References
          </h3>
          <div className="space-y-1.5 text-xs text-slate-600 dark:text-slate-400">
            {project.references?.map((ref, idx) => (
              <div key={idx} className="flex items-start gap-2">
                <span className="font-bold text-slate-900 dark:text-white">[{idx + 1}]</span>
                <span>
                  {ref.title} — <i>{ref.journal}</i> ({ref.year}). DOI: <span className="font-mono text-blue-600">{ref.doi}</span>
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Footer Disclaimer */}
        <div className="p-3 rounded-lg bg-slate-100 dark:bg-slate-800 text-[11px] text-slate-500 dark:text-slate-400 flex items-start gap-2">
          <ShieldCheck className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
          <span>
            <strong>RxScholar Evidence Integrity:</strong> This preclinical research summary classifies statements into verified evidence, in silico computational predictions, and hypotheses. Computational models require experimental confirmation in GLP-certified environments.
          </span>
        </div>
      </div>
    </div>
  );
};
