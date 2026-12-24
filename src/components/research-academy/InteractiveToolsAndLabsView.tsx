import React, { useMemo, useState } from 'react';
import type {
  AcademyBookmarkRecord,
  AcademyGuidedProjectTrack,
  AcademyResourceItem,
  AcademySoftwareTool,
} from '../../types/researchAcademy';
import {
  Bookmark,
  CheckCircle2,
  Download,
  ExternalLink,
  FileEdit,
  Filter,
  FlaskConical,
  FolderGit2,
  Layers,
  Search,
  Wrench,
} from 'lucide-react';

interface InteractiveToolsAndLabsViewProps {
  mode: 'prisma-lab' | 'software-tools' | 'project-tracks' | 'resources';
  softwareTools: AcademySoftwareTool[];
  projectTracks: AcademyGuidedProjectTrack[];
  resources: AcademyResourceItem[];
  completedProjectTrackIds: string[];
  bookmarks: AcademyBookmarkRecord[];
  onToggleBookmark: (
    itemType: AcademyBookmarkRecord['itemType'],
    itemId: string,
    title: string,
    subtitle?: string
  ) => Promise<void>;
  onMarkProjectComplete: (projectTrackId: string) => Promise<void>;
  onOpenCourse: (courseId: string) => void;
  onNavigateRxScholarTool?: (toolId: string) => void;
}

export const InteractiveToolsAndLabsView: React.FC<InteractiveToolsAndLabsViewProps> = ({
  mode,
  softwareTools,
  projectTracks,
  resources,
  completedProjectTrackIds,
  bookmarks,
  onToggleBookmark,
  onMarkProjectComplete,
  onOpenCourse,
  onNavigateRxScholarTool,
}) => {
  // PRISMA 2020 User-Observed Counts State (Never invented automatically)
  const [pico, setPico] = useState({
    population: 'Patients or BCS Class II drug formulations',
    intervention: 'Lipid-based nanocarrier / targeted intervention',
    comparator: 'Conventional oral dosage form or placebo',
    outcome: 'Dissolution efficiency, bioavailability, or clinical efficacy',
  });
  const [prismaCounts, setPrismaCounts] = useState({
    recordsDatabase: 0,
    recordsOther: 0,
    duplicatesRemoved: 0,
    excludedTitleAbstract: 0,
    reportsNotRetrieved: 0,
    excludedFullText: 0,
    excludedReasonsNote: 'Wrong outcome (0), Non-eligible study design (0)',
  });

  // Biostatistics Test Decision Helper
  const [statsInput, setStatsInput] = useState({
    outcomeType: 'continuous' as 'continuous' | 'categorical' | 'time-to-event',
    groupsCount: '3+' as '2' | '3+',
    paired: false,
    normalAndEqualVar: true,
  });

  // Software & Resource Filters
  const [toolCatFilter, setToolCatFilter] = useState<string>('all');
  const [resSearch, setResSearch] = useState('');
  const [resCatFilter, setResCatFilter] = useState('all');

  const computedPrisma = useMemo(() => {
    const identified = Math.max(0, prismaCounts.recordsDatabase) + Math.max(0, prismaCounts.recordsOther);
    const screened = Math.max(0, identified - Math.max(0, prismaCounts.duplicatesRemoved));
    const sought = Math.max(0, screened - Math.max(0, prismaCounts.excludedTitleAbstract));
    const assessed = Math.max(0, sought - Math.max(0, prismaCounts.reportsNotRetrieved));
    const included = Math.max(0, assessed - Math.max(0, prismaCounts.excludedFullText));
    return { identified, screened, sought, assessed, included };
  }, [prismaCounts]);

  const booleanQueryPreview = useMemo(() => {
    const clean = (v: string) =>
      v
        .split(/[,/]/)
        .map((s) => `"${s.trim()}"`)
        .filter((s) => s.length > 2)
        .join(' OR ');
    return `(${clean(pico.population)}) AND (${clean(pico.intervention)}) AND (${clean(pico.outcome)})`;
  }, [pico]);

  const recommendedStatTest = useMemo(() => {
    if (statsInput.outcomeType === 'time-to-event') {
      return {
        primary: 'Kaplan-Meier Survival Curve + Log-Rank Test (Univariate) / Cox Proportional Hazards Regression (Multivariate)',
        checks: 'Verify proportional hazards assumption (Schoenfeld residuals) and non-informative censoring.',
      };
    }
    if (statsInput.outcomeType === 'categorical') {
      return {
        primary: statsInput.paired
          ? 'McNemar Test (2x2 paired) or Cochran Q Test (>=3 repeated binary measurements)'
          : 'Pearson Chi-Square Test (or Fisher Exact Test if expected cell frequency < 5)',
        checks: 'Ensure mutually exclusive categories and check expected cell counts >= 5 before Chi-Square.',
      };
    }
    if (statsInput.groupsCount === '2') {
      if (statsInput.paired) {
        return statsInput.normalAndEqualVar
          ? {
              primary: 'Paired Student t-test',
              checks: 'Confirm approximate normality of paired differences (Shapiro-Wilk).',
            }
          : {
              primary: 'Wilcoxon Signed-Rank Test (Non-parametric)',
              checks: 'Report median and interquartile range (IQR) alongside exact p-value.',
            };
      }
      return statsInput.normalAndEqualVar
        ? {
            primary: 'Unpaired Student t-test (use Welch t-test if group variances differ)',
            checks: 'Check Shapiro-Wilk normality & Levene variance test; report mean difference + 95% CI.',
          }
        : {
            primary: 'Mann-Whitney U (Wilcoxon Rank-Sum) Test',
            checks: 'Report median, IQR, and rank-biserial effect size.',
          };
    }
    if (statsInput.paired) {
      return statsInput.normalAndEqualVar
        ? {
            primary: 'Repeated-Measures ANOVA (with Greenhouse-Geisser correction) or Linear Mixed-Effects Model',
            checks: 'Verify Mauchly sphericity test and apply Bonferroni/Holm post-hoc adjustment.',
          }
        : {
            primary: 'Friedman Test with Dunn/Nemenyi Post-Hoc Comparison',
            checks: 'Appropriate for repeated ordinal or strongly skewed non-normal longitudinal measurements.',
          };
    }
    return statsInput.normalAndEqualVar
      ? {
          primary: 'One-Way ANOVA with Tukey HSD (all-pair) or Dunnett (vs Control) Post-Hoc',
          checks: 'Verify residual normality + Levene homogeneity; use Welch ANOVA + Games-Howell if variances are unequal.',
        }
      : {
          primary: 'Kruskal-Wallis H Test followed by Dunn Post-Hoc with Benjamini-Hochberg / Bonferroni adjustment',
          checks: 'Report medians, IQRs, and multiplicity-adjusted p-values.',
        };
  }, [statsInput]);

  const handleDownloadResource = (res: AcademyResourceItem) => {
    const blob = new Blob([res.downloadableMarkdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${res.id}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (mode === 'prisma-lab') {
    return (
      <div className="space-y-6">
        {/* Virtual 3D Lab Bridge */}
        {onNavigateRxScholarTool && (
          <div className="bg-slate-900 rounded-2xl p-5 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4 border border-slate-800">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-teal-400">
                Integrated RxScholar Laboratory
              </div>
              <h3 className="text-base font-bold font-serif mt-0.5">
                3D Pharmaceutical Equipment &amp; Virtual Analytical Lab
              </h3>
              <p className="text-xs text-slate-300 mt-0.5">
                Inspect HPLC, Tablet Compression, Dissolution Apparatus, and Freeze Dryers in interactive 3D alongside your research methodology.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateRxScholarTool('3d-equipment-lab')}
              className="px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold flex items-center gap-1.5 shrink-0"
            >
              <FlaskConical className="w-4 h-4" />
              <span>Open 3D Equipment Lab</span>
            </button>
          </div>
        )}

        {/* PICO & PRISMA 2020 Interactive Calculator */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-6">
          <div>
            <h2 className="text-lg font-bold font-serif text-slate-900 dark:text-white">
              PRISMA 2020 Systematic Review Flow &amp; PICO Query Builder
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Enter your actual observed database screening counts below. Totals reconcile strictly from your inputs—never fabricated.
            </p>
          </div>

          {/* PICO Builder */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {([
              ['population', 'P — Population / Model'],
              ['intervention', 'I — Intervention / Carrier'],
              ['comparator', 'C — Comparator'],
              ['outcome', 'O — Primary Outcome'],
            ] as const).map(([key, label]) => (
              <div key={key}>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                  {label}
                </label>
                <input
                  type="text"
                  value={pico[key]}
                  onChange={(e) => setPico({ ...pico, [key]: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
                />
              </div>
            ))}
          </div>

          <div className="p-3.5 rounded-xl bg-slate-900 text-slate-100 text-xs font-mono break-all">
            <span className="text-teal-400 font-bold">PubMed / Boolean Draft: </span>
            {booleanQueryPreview}
          </div>

          {/* PRISMA Numeric Counts & SVG Diagram */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-5 grid grid-cols-2 gap-3">
              {([
                ['recordsDatabase', 'Database Records Found'],
                ['recordsOther', 'Other Sources / Registers'],
                ['duplicatesRemoved', 'Duplicates Removed'],
                ['excludedTitleAbstract', 'Excluded (Title/Abstract)'],
                ['reportsNotRetrieved', 'Full-Text Not Retrieved'],
                ['excludedFullText', 'Excluded Full-Text (with Reasons)'],
              ] as const).map(([key, label]) => (
                <div key={key}>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    {label}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={prismaCounts[key]}
                    onChange={(e) =>
                      setPrismaCounts({ ...prismaCounts, [key]: Math.max(0, Number(e.target.value) || 0) })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs tabular-nums text-slate-900 dark:text-white"
                  />
                </div>
              ))}
              <div className="col-span-2">
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Itemized Full-Text Exclusion Reasons
                </label>
                <input
                  type="text"
                  value={prismaCounts.excludedReasonsNote}
                  onChange={(e) =>
                    setPrismaCounts({ ...prismaCounts, excludedReasonsNote: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
                />
              </div>
            </div>

            <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4">
              <svg viewBox="0 0 640 280" className="w-full h-auto">
                <rect x="20" y="15" width="270" height="46" rx="8" fill="#0369A1" />
                <text x="155" y="36" textAnchor="middle" fill="#FFF" fontSize="11" fontWeight="700">
                  Identified Records: n = {computedPrisma.identified}
                </text>
                <text x="155" y="51" textAnchor="middle" fill="#E0F2FE" fontSize="9.5">
                  DB ({prismaCounts.recordsDatabase}) + Registers ({prismaCounts.recordsOther})
                </text>

                <rect x="350" y="15" width="265" height="46" rx="8" fill="#475569" />
                <text x="482" y="42" textAnchor="middle" fill="#FFF" fontSize="11" fontWeight="600">
                  Duplicates Removed: n = {prismaCounts.duplicatesRemoved}
                </text>

                <rect x="20" y="82" width="270" height="46" rx="8" fill="#0F766E" />
                <text x="155" y="109" textAnchor="middle" fill="#FFF" fontSize="11" fontWeight="700">
                  Records Screened: n = {computedPrisma.screened}
                </text>

                <rect x="350" y="82" width="265" height="46" rx="8" fill="#B45309" />
                <text x="482" y="109" textAnchor="middle" fill="#FFF" fontSize="11" fontWeight="600">
                  Excluded (Title/Abs): n = {prismaCounts.excludedTitleAbstract}
                </text>

                <rect x="20" y="150" width="270" height="46" rx="8" fill="#6D28D9" />
                <text x="155" y="170" textAnchor="middle" fill="#FFF" fontSize="11" fontWeight="700">
                  Assessed for Eligibility: n = {computedPrisma.assessed}
                </text>
                <text x="155" y="185" textAnchor="middle" fill="#EDE9FE" fontSize="9.5">
                  Sought ({computedPrisma.sought}) − Not Retrieved ({prismaCounts.reportsNotRetrieved})
                </text>

                <rect x="350" y="150" width="265" height="46" rx="8" fill="#BE123C" />
                <text x="482" y="170" textAnchor="middle" fill="#FFF" fontSize="11" fontWeight="600">
                  Excluded Full-Text: n = {prismaCounts.excludedFullText}
                </text>
                <text x="482" y="185" textAnchor="middle" fill="#FFE4E6" fontSize="9">
                  {prismaCounts.excludedReasonsNote.slice(0, 42)}
                </text>

                <rect x="115" y="218" width="410" height="48" rx="10" fill="#047857" />
                <text x="320" y="246" textAnchor="middle" fill="#FFF" fontSize="13" fontWeight="700">
                  Studies Included in Final Review: n = {computedPrisma.included}
                </text>
              </svg>
            </div>
          </div>
        </div>

        {/* Biostatistics Test Decision Engine */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-4">
          <div>
            <h3 className="text-base font-bold font-serif text-slate-900 dark:text-white">
              Biostatistics Test Selector &amp; Assumption Checker
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Select your data structure and distribution assumptions to identify the appropriate statistical method.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
            <div>
              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                Outcome Variable
              </label>
              <select
                value={statsInput.outcomeType}
                onChange={(e) => setStatsInput({ ...statsInput, outcomeType: e.target.value as any })}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
              >
                <option value="continuous">Continuous (AUC, %Release, Size)</option>
                <option value="categorical">Categorical / Proportions</option>
                <option value="time-to-event">Time-to-Event / Survival</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                Number of Groups
              </label>
              <select
                value={statsInput.groupsCount}
                onChange={(e) => setStatsInput({ ...statsInput, groupsCount: e.target.value as any })}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
              >
                <option value="2">2 Groups</option>
                <option value="3+">3 or More Groups</option>
              </select>
            </div>

            <label className="flex items-center gap-2 p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={statsInput.paired}
                onChange={(e) => setStatsInput({ ...statsInput, paired: e.target.checked })}
              />
              <span className="font-semibold">Paired / Repeated Measures</span>
            </label>

            <label className="flex items-center gap-2 p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={statsInput.normalAndEqualVar}
                onChange={(e) =>
                  setStatsInput({ ...statsInput, normalAndEqualVar: e.target.checked })
                }
              />
              <span className="font-semibold">Normal &amp; Equal Variances</span>
            </label>
          </div>

          <div className="p-4 rounded-xl bg-teal-50 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-800 space-y-1">
            <div className="text-xs font-bold text-teal-900 dark:text-teal-200">
              Recommended Test: {recommendedStatTest.primary}
            </div>
            <p className="text-xs text-teal-800 dark:text-teal-300">{recommendedStatTest.checks}</p>
          </div>
        </div>
      </div>
    );
  }

  if (mode === 'software-tools') {
    const categories = ['all', ...Array.from(new Set(softwareTools.map((t) => t.category)))];
    const shownTools = softwareTools.filter(
      (t) => toolCatFilter === 'all' || t.category === toolCatFilter
    );

    return (
      <div className="space-y-5">
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold font-serif text-slate-900 dark:text-white flex items-center gap-2">
              <Wrench className="w-5 h-5 text-teal-600" />
              <span>Research Software &amp; Computational Tools Library</span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Transparent licensing (Free/Open-Source vs Freemium vs Paid Commercial), setup instructions, and honest limitations.
            </p>
          </div>
          <select
            value={toolCatFilter}
            onChange={(e) => setToolCatFilter(e.target.value)}
            className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
          >
            {categories.map((c) => (
              <option key={c} value={c}>
                {c === 'all' ? 'All Software Categories' : c}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {shownTools.map((tool) => (
            <div
              key={tool.id}
              className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    {tool.category}
                  </span>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">{tool.name}</h3>
                </div>
                <span
                  className={`text-[10px] font-bold px-2.5 py-0.5 rounded border shrink-0 ${
                    tool.licenseType === 'Free / Open Source'
                      ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                      : tool.licenseType === 'Commercial (Paid)'
                      ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800'
                      : 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800'
                  }`}
                >
                  {tool.licenseType}
                </span>
              </div>

              <p className="text-xs text-slate-600 dark:text-slate-300">{tool.purpose}</p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                <strong>Licensing:</strong> {tool.pricingNote}
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 text-xs">
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 space-y-1">
                  <div className="font-bold text-slate-800 dark:text-slate-200">Setup Steps</div>
                  {tool.installationSteps.map((s, i) => (
                    <div key={i} className="text-[11px] text-slate-600 dark:text-slate-400">
                      • {s}
                    </div>
                  ))}
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 space-y-1">
                  <div className="font-bold text-slate-800 dark:text-slate-200">Workflow</div>
                  {tool.workflowSteps.map((s, i) => (
                    <div key={i} className="text-[11px] text-slate-600 dark:text-slate-400">
                      {i + 1}. {s}
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px]">
                <span className="text-amber-700 dark:text-amber-300">{tool.limitationsNote}</span>
                <a
                  href={tool.officialUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-bold text-teal-600 dark:text-teal-400 hover:underline shrink-0"
                >
                  <span>Official Site</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (mode === 'project-tracks') {
    return (
      <div className="space-y-5">
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5">
          <h2 className="text-lg font-bold font-serif text-slate-900 dark:text-white flex items-center gap-2">
            <FolderGit2 className="w-5 h-5 text-teal-600" />
            <span>Guided Project-Based Research Tracks (6 Educational Templates)</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Complete structured sample protocol blueprints from Problem Statement to Manuscript Sections. Explicitly designed for educational training.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {projectTracks.map((track) => {
            const done = completedProjectTrackIds.includes(track.id);
            return (
              <div
                key={track.id}
                className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-3 flex flex-col justify-between"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase text-teal-700 dark:text-teal-300">
                      {track.specialty}
                    </span>
                    {done && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300">
                        Track Completed
                      </span>
                    )}
                  </div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">{track.title}</h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300">{track.problemStatement}</p>

                  <div className="space-y-1">
                    <div className="text-[11px] font-bold text-slate-500 uppercase">Objectives</div>
                    {track.objectives.map((o, i) => (
                      <div key={i} className="text-xs text-slate-700 dark:text-slate-300">
                        • {o}
                      </div>
                    ))}
                  </div>

                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 text-xs text-slate-600 dark:text-slate-300">
                    <strong>Analysis Framework:</strong> {track.analysisFramework}
                  </div>
                  <div className="text-[11px] text-amber-700 dark:text-amber-300">
                    {track.educationalNote}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => onOpenCourse(track.relatedCourseId)}
                    className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200"
                  >
                    Open Related Course
                  </button>
                  {onNavigateRxScholarTool && (
                    <button
                      type="button"
                      onClick={() => onNavigateRxScholarTool('writing-studio')}
                      className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-blue-600 dark:text-blue-400 flex items-center gap-1"
                    >
                      <FileEdit className="w-3.5 h-3.5" />
                      <span>Draft in Writing Studio</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onMarkProjectComplete(track.id)}
                    className="ml-auto px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold flex items-center gap-1"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{done ? 'Reviewed' : 'Complete Track'}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // Centralized Resource Library
  const resCats = ['all', ...Array.from(new Set(resources.map((r) => r.category)))];
  const filteredRes = resources.filter((r) => {
    if (resCatFilter !== 'all' && r.category !== resCatFilter) return false;
    if (resSearch.trim()) {
      const q = resSearch.toLowerCase();
      return `${r.title} ${r.description} ${r.specialty}`.toLowerCase().includes(q);
    }
    return true;
  });

  return (
    <div className="space-y-5">
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-4">
        <div>
          <h2 className="text-lg font-bold font-serif text-slate-900 dark:text-white flex items-center gap-2">
            <Layers className="w-5 h-5 text-teal-600" />
            <span>Centralized Research Resources &amp; Checklists</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Downloadable reporting checklists, ICH validation worksheets, biostatistics decision guides, and IMRaD templates.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={resSearch}
              onChange={(e) => setResSearch(e.target.value)}
              placeholder="Search checklists, PRISMA, ICH Q2, IMRaD..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
            />
          </div>
          <div className="flex items-center gap-1.5">
            <Filter className="w-4 h-4 text-slate-400" />
            <select
              value={resCatFilter}
              onChange={(e) => setResCatFilter(e.target.value)}
              className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
            >
              {resCats.map((c) => (
                <option key={c} value={c}>
                  {c === 'all' ? 'All Resource Types' : c}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredRes.map((res) => {
          const isSaved = bookmarks.some((b) => b.itemType === 'resource' && b.itemId === res.id);
          return (
            <div
              key={res.id}
              className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-3 flex flex-col justify-between"
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase text-teal-700 dark:text-teal-300">
                    {res.category} · {res.specialty}
                  </span>
                  <button
                    type="button"
                    onClick={() => onToggleBookmark('resource', res.id, res.title, res.category)}
                    className={`p-1.5 rounded-lg border ${
                      isSaved
                        ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 text-amber-600'
                        : 'border-slate-200 dark:border-slate-700 text-slate-400'
                    }`}
                  >
                    <Bookmark className="w-3.5 h-3.5" />
                  </button>
                </div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">{res.title}</h3>
                <p className="text-xs text-slate-600 dark:text-slate-300">{res.description}</p>
                <p className="text-[11px] text-slate-400">{res.attribution}</p>
              </div>

              <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                {res.officialUrl ? (
                  <a
                    href={res.officialUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs font-semibold text-teal-600 dark:text-teal-400 hover:underline flex items-center gap-1"
                  >
                    <span>Official Guideline</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                ) : (
                  <span />
                )}
                <button
                  type="button"
                  onClick={() => handleDownloadResource(res)}
                  className="px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download (.md)</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
