import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Search,
  FolderGit2,
  BookOpen,
  Target,
  FlaskConical,
  FileText,
  BarChart3,
  Atom,
  Pill,
  Sparkles,
  ArrowRight,
  CornerDownLeft,
  X,
  Plus,
  Shield,
  Layers,
  Brain,
  Activity,
  Bookmark,
  CheckCircle,
  Clock,
  Compass,
  ShieldAlert,
  Sliders,
  Box,
  Presentation,
} from 'lucide-react';
import { researchService } from '../../services/researchService';
import {
  ResearchProject,
  LiteraturePaper,
  BiologicalTarget,
  FormulationProject,
  LabNotebookEntry,
  DataAnalysisDataset,
} from '../../types';

export interface CommandPaletteNavigationParams {
  tab: string;
  subTab?:
    | 'projects'
    | 'workflow'
    | 'targets'
    | 'docking'
    | 'molecule-design'
    | 'literature'
    | 'formulation'
    | 'eln'
    | 'data-analysis'
    | 'reports';
  projectId?: string;
  paperId?: string;
  targetId?: string;
  formulationId?: string;
  notebookId?: string;
  datasetId?: string;
  compoundId?: string;
  customAction?: string;
}

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigate: (params: CommandPaletteNavigationParams) => void;
  onToggleTheme?: () => void;
}

type PaletteCategory =
  | 'all'
  | 'industrial'
  | 'projects'
  | 'literature'
  | 'targets'
  | 'formulation'
  | 'eln'
  | 'data-analysis'
  | 'actions';

interface PaletteItem {
  id: string;
  category: Exclude<PaletteCategory, 'all'>;
  title: string;
  subtitle: string;
  badge?: string;
  badgeColor?: string;
  icon: React.ReactNode;
  tags?: string[];
  action: () => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  isOpen,
  onClose,
  onNavigate,
  onToggleTheme,
}) => {
  const [query, setQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<PaletteCategory>('all');
  const [selectedIndex, setSelectedIndex] = useState(0);

  const [projects, setProjects] = useState<ResearchProject[]>([]);
  const [literature, setLiterature] = useState<LiteraturePaper[]>([]);
  const [targets, setTargets] = useState<BiologicalTarget[]>([]);
  const [formulations, setFormulations] = useState<FormulationProject[]>([]);
  const [notebooks, setNotebooks] = useState<LabNotebookEntry[]>([]);
  const [datasets, setDatasets] = useState<DataAnalysisDataset[]>([]);
  const [industrialResults, setIndustrialResults] = useState<
    Array<{ id: string; title: string; subtitle: string; section: string; type: string }>
  >([]);

  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const filteredRef = useRef<PaletteItem[]>([]);
  const selectedIndexRef = useRef<number>(0);

  // Load latest data when opened
  useEffect(() => {
    if (isOpen) {
      setProjects(researchService.getProjects());
      setLiterature(researchService.getLiterature());
      setTargets(researchService.getTargets());
      setFormulations(researchService.getFormulations());
      setNotebooks(researchService.getNotebookEntries());
      setDatasets(researchService.getDatasets());
      setQuery('');
      setSelectedIndex(0);
      setIndustrialResults([]);

      setTimeout(() => {
        inputRef.current?.focus();
      }, 50);
    }
  }, [isOpen]);

  // Live debounced cross-hub search against Industrial Pharmacy Hub API
  useEffect(() => {
    if (!isOpen) return;
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setIndustrialResults([]);
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/industrial/search?q=${encodeURIComponent(trimmed)}`, {
          signal: controller.signal,
        });
        if (!res.ok) return;
        const data = await res.json();
        if (Array.isArray(data?.results)) {
          setIndustrialResults(data.results.slice(0, 12));
        }
      } catch {
        // ignore abort or transient network error
      }
    }, 200);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [isOpen, query]);

  // Global keydown listeners for Ctrl+K, Cmd+K, and navigation keys
  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (isOpen) {
          onClose();
        } else {
          window.dispatchEvent(new CustomEvent('open-command-palette'));
        }
        return;
      }

      if (!isOpen) return;

      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }

      const items = filteredRef.current;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((prev) => (prev < items.length - 1 ? prev + 1 : 0));
        return;
      }

      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((prev) => (prev > 0 ? prev - 1 : Math.max(0, items.length - 1)));
        return;
      }

      if (e.key === 'Enter') {
        e.preventDefault();
        const active = items[selectedIndexRef.current];
        if (active) {
          active.action();
          onClose();
        }
        return;
      }
    };

    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, [isOpen, onClose]);

  // Build items array
  const allItems: PaletteItem[] = useMemo(() => {
    const items: PaletteItem[] = [];

    // 1. Research Projects
    projects.forEach((proj) => {
      items.push({
        id: `proj-${proj.id}`,
        category: 'projects',
        title: proj.name,
        subtitle: `${proj.therapeuticArea || 'Drug Discovery'} • Target: ${proj.targetName || 'Biotarget'} • Stage: ${proj.stage}`,
        badge: 'Project',
        badgeColor: 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 border-blue-200 dark:border-blue-800',
        icon: <FolderGit2 className="w-4 h-4 text-blue-600 dark:text-blue-400" />,
        tags: [proj.therapeuticArea || '', proj.targetName || '', ...(proj.tags || [])],
        action: () => {
          onNavigate({
            tab: 'research-lab',
            subTab: 'projects',
            projectId: proj.id,
          });
        },
      });
    });

    // 2. Saved Literature & Research Papers
    literature.forEach((paper) => {
      items.push({
        id: `paper-${paper.id}`,
        category: 'literature',
        title: paper.title,
        subtitle: `${paper.authors} • ${paper.journal} (${paper.year}) ${paper.isSaved ? '★ Saved' : ''}`,
        badge: paper.isSaved ? 'Saved Literature' : 'Literature',
        badgeColor: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
        icon: <BookOpen className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />,
        tags: [paper.journal, String(paper.year), ...(paper.tags || []), ...(paper.subjectArea ? [paper.subjectArea] : [])],
        action: () => {
          onNavigate({
            tab: 'research-lab',
            subTab: 'literature',
            paperId: paper.id,
          });
        },
      });
    });

    // 3. Biological Targets
    targets.forEach((t) => {
      items.push({
        id: `target-${t.id}`,
        category: 'targets',
        title: `${t.geneName} — ${t.name}`,
        subtitle: `Type: ${t.targetType} • UniProt: ${t.uniprotId} • Druggability: ${t.druggabilityScore || 90}/100`,
        badge: 'Target',
        badgeColor: 'bg-cyan-50 text-cyan-700 dark:bg-cyan-950/60 dark:text-cyan-300 border-cyan-200 dark:border-cyan-800',
        icon: <Target className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />,
        tags: [t.geneName, t.uniprotId, t.targetType, ...(t.pathways || []), ...(t.diseaseAssociations || [])],
        action: () => {
          onNavigate({
            tab: 'research-lab',
            subTab: 'targets',
            targetId: t.id,
          });
        },
      });
    });

    // 4. Formulation Projects
    formulations.forEach((f) => {
      items.push({
        id: `form-${f.id}`,
        category: 'formulation',
        title: f.title || `${f.apiName} ${f.dosageForm}`,
        subtitle: `API: ${f.apiName} (${f.apiDoseMg} mg) • Form: ${f.dosageForm} • Release: ${f.targetReleaseProfile || 'Standard'}`,
        badge: 'Formulation',
        badgeColor: 'bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300 border-teal-200 dark:border-teal-800',
        icon: <FlaskConical className="w-4 h-4 text-teal-600 dark:text-teal-400" />,
        tags: [f.apiName, f.dosageForm, f.manufacturingMethod || ''],
        action: () => {
          onNavigate({
            tab: 'research-lab',
            subTab: 'formulation',
            formulationId: f.id,
          });
        },
      });
    });

    // 5. Electronic Lab Notebook (ELN)
    notebooks.forEach((entry) => {
      items.push({
        id: `eln-${entry.id}`,
        category: 'eln',
        title: `${entry.experimentId}: ${entry.title}`,
        subtitle: `Date: ${entry.date} • Objective: ${entry.objective.slice(0, 60)}... • Status: ${entry.status}`,
        badge: entry.status === 'Signed & Locked' ? 'Certified ELN' : 'Lab Notebook',
        badgeColor: 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 border-amber-200 dark:border-amber-800',
        icon: <FileText className="w-4 h-4 text-amber-600 dark:text-amber-400" />,
        tags: [entry.experimentId, entry.projectName || '', entry.status],
        action: () => {
          onNavigate({
            tab: 'research-lab',
            subTab: 'eln',
            notebookId: entry.id,
          });
        },
      });
    });

    // 6. Data Analysis Datasets
    datasets.forEach((ds) => {
      const pointCount = ds.rows?.length || ds.inputDataPoints?.length || ds.tableRows?.length || ds.sampleSize || 0;
      items.push({
        id: `dataset-${ds.id}`,
        category: 'data-analysis',
        title: ds.name || ds.title,
        subtitle: `Type: ${ds.analysisType || ds.category || 'Dataset'} • ${pointCount} Data Points • ${ds.description?.slice(0, 60) || ''}`,
        badge: 'Dataset',
        badgeColor: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800',
        icon: <BarChart3 className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />,
        tags: [ds.analysisType || '', ds.category || ''],
        action: () => {
          onNavigate({
            tab: 'research-lab',
            subTab: 'data-analysis',
            datasetId: ds.id,
          });
        },
      });
    });

    // 6b. Live Industrial Pharmacy Hub Results
    industrialResults.forEach((r) => {
      items.push({
        id: `ind-${r.id}`,
        category: 'industrial',
        title: r.title,
        subtitle: r.subtitle,
        badge: r.type,
        badgeColor: 'bg-cyan-50 text-cyan-700 dark:bg-cyan-950/60 dark:text-cyan-300 border-cyan-200 dark:border-cyan-800',
        icon: <Sliders className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />,
        tags: [r.type, r.section, 'industrial', 'gmp', 'manufacturing'],
        action: () => {
          onNavigate({ tab: 'industrial-pharmacy' });
        },
      });
    });

    // 7. Quick Platform Actions & Tools
    items.push(
      {
        id: 'act-3d-equipment-lab',
        category: 'actions',
        title: 'RxScholar 3D Pharmaceutical Equipment Laboratory',
        subtitle: 'Interactive 3D apparatus mechanics, working principles, disassembly, and in-silico practicals',
        badge: 'Interactive 3D',
        badgeColor: 'bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300 border-sky-200 dark:border-sky-800',
        icon: <Box className="w-4 h-4 text-sky-600 dark:text-sky-400" />,
        tags: ['3d', 'equipment', 'hplc', 'tablet press', 'dissolution', 'autoclave', 'laboratory', 'practical'],
        action: () => {
          onNavigate({ tab: '3d-equipment-lab' });
        },
      },
      {
        id: 'act-writing-studio',
        category: 'actions',
        title: 'RxScholar AI Writing & Document Studio',
        subtitle: 'Synthesize academic notes, 17-section research papers, slide decks, and clinical manuscripts',
        badge: 'Writing Pro',
        badgeColor: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800',
        icon: <FileText className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />,
        tags: ['writing', 'studio', 'notes', 'thesis', 'research paper', 'presentation', 'manuscript'],
        action: () => {
          onNavigate({ tab: 'writing-studio' });
        },
      },
      {
        id: 'act-research-academy',
        category: 'actions',
        title: 'RxScholar Research Academy (Complete Research Roadmap & Tutorials)',
        subtitle: '23-stage pharmaceutical research pipeline, interactive project builder, and DoE methodology tools',
        badge: 'Academy',
        badgeColor: 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 border-blue-200 dark:border-blue-800',
        icon: <Compass className="w-4 h-4 text-blue-600 dark:text-blue-400" />,
        tags: ['academy', 'roadmap', 'research stages', 'project builder', 'tutorial', 'gpat', 'nipere', 'phd'],
        action: () => {
          onNavigate({ tab: 'research-academy' });
        },
      },
      {
        id: 'act-methodology-builder',
        category: 'actions',
        title: 'Interactive Research Methodology & DoE Builder',
        subtitle: 'Configure experimental designs, 3-level factorial DoE, positive/negative controls, and SOP generation',
        badge: 'Research Tool',
        badgeColor: 'bg-purple-50 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300 border-purple-200 dark:border-purple-800',
        icon: <Sliders className="w-4 h-4 text-purple-600 dark:text-purple-400" />,
        tags: ['methodology', 'doe', 'factorial', 'protocol', 'sop'],
        action: () => {
          onNavigate({ tab: 'methodology-builder' });
        },
      },
      {
        id: 'act-research-gap-finder',
        category: 'actions',
        title: 'Research Gap Finder & Literature Synthesis Matrix',
        subtitle: 'Compare multiple papers across methodology, sample size, limitations, and identify novel research gaps',
        badge: 'Literature Tool',
        badgeColor: 'bg-cyan-50 text-cyan-700 dark:bg-cyan-950/60 dark:text-cyan-300 border-cyan-200 dark:border-cyan-800',
        icon: <Search className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />,
        tags: ['gap', 'literature matrix', 'systematic review', 'novelty'],
        action: () => {
          onNavigate({ tab: 'gap-finder' });
        },
      },
      {
        id: 'act-paper-deconstruction',
        category: 'actions',
        title: 'Research Paper Deconstruction Engine',
        subtitle: 'Break down published pharmaceutical papers into 13 structural building blocks with analytical rationale',
        badge: 'Analysis Tool',
        badgeColor: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
        icon: <BookOpen className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />,
        tags: ['deconstruction', 'paper review', 'critical appraisal', 'imrad'],
        action: () => {
          onNavigate({ tab: 'paper-deconstruction' });
        },
      },
      {
        id: 'act-research-ethics',
        category: 'actions',
        title: 'Research Ethics & Scientific Integrity Center',
        subtitle: 'Helsinki human consent, CPCSEA/IACUC animal 3Rs, biosafety, and ICMJE/COPE authorship criteria',
        badge: 'Governance',
        badgeColor: 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 border-rose-200 dark:border-rose-800',
        icon: <ShieldAlert className="w-4 h-4 text-rose-600 dark:text-rose-400" />,
        tags: ['ethics', 'irb', 'iec', 'cpcsea', '3rs', 'plagiarism', 'icmje'],
        action: () => {
          onNavigate({ tab: 'research-ethics' });
        },
      },
      {
        id: 'act-new-project',
        category: 'actions',
        title: 'Create New Research Project',
        subtitle: 'Initialize target dossier, milestone schedule, and team collaborators',
        badge: 'Action',
        badgeColor: 'bg-purple-50 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300 border-purple-200 dark:border-purple-800',
        icon: <Plus className="w-4 h-4 text-purple-600 dark:text-purple-400" />,
        action: () => {
          onNavigate({ tab: 'research-lab', subTab: 'projects', customAction: 'new_project' });
        },
      },
      {
        id: 'act-new-eln',
        category: 'actions',
        title: 'New GLP Electronic Lab Notebook Entry',
        subtitle: 'Record wet-lab protocol, materials, measurements, and digital signatures',
        badge: 'Action',
        badgeColor: 'bg-purple-50 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300 border-purple-200 dark:border-purple-800',
        icon: <FileText className="w-4 h-4 text-purple-600 dark:text-purple-400" />,
        action: () => {
          onNavigate({ tab: 'research-lab', subTab: 'eln', customAction: 'new_entry' });
        },
      },
      {
        id: 'act-new-formulation',
        category: 'actions',
        title: 'Design New Drug Formulation',
        subtitle: 'Setup excipient ratios, dissolution kinetics, and stability testing matrix',
        badge: 'Action',
        badgeColor: 'bg-purple-50 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300 border-purple-200 dark:border-purple-800',
        icon: <FlaskConical className="w-4 h-4 text-purple-600 dark:text-purple-400" />,
        action: () => {
          onNavigate({ tab: 'research-lab', subTab: 'formulation', customAction: 'new_formulation' });
        },
      },
      {
        id: 'act-drug-interactions',
        category: 'actions',
        title: 'Open Drug Interaction Database (DDI / Food / Disease / Supplement)',
        subtitle: 'Search Drug+Drug, Drug+Food, Drug+Disease, and Drug+Supplement interactions with PK/PD mechanisms',
        badge: 'Clinical DB',
        badgeColor: 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 border-blue-200 dark:border-blue-800',
        icon: <Pill className="w-4 h-4 text-blue-600 dark:text-blue-400" />,
        action: () => {
          onNavigate({ tab: 'drug-interactions' });
        },
      },
      {
        id: 'act-pharmacovigilance',
        category: 'actions',
        title: 'Open Pharmacovigilance Center & ADR Safety Hub',
        subtitle: 'ADR safety database, regulatory alerts, Naranjo causality calculator, and signal detection (PRR/ROR)',
        badge: 'Safety / PV',
        badgeColor: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
        icon: <ShieldAlert className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />,
        action: () => {
          onNavigate({ tab: 'pharmacovigilance' });
        },
      },
      {
        id: 'act-industrial-pharmacy',
        category: 'actions',
        title: 'Open Industrial Pharmacy & GMP Hub',
        subtitle: 'Manufacturing, cGMP/GLP/GDP, 3-Stage Process Validation, MACO Cleaning Calculator, and SOPs',
        badge: 'Engineering',
        badgeColor: 'bg-cyan-50 text-cyan-700 dark:bg-cyan-950/60 dark:text-cyan-300 border-cyan-200 dark:border-cyan-800',
        icon: <Sliders className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />,
        action: () => {
          onNavigate({ tab: 'industrial-pharmacy' });
        },
      },
      {
        id: 'act-pharma-lab',
        category: 'actions',
        title: 'Open Pharmaceutical Laboratory Knowledge Base',
        subtitle: 'HPLC, UV-Vis, FTIR, Dissolution, Friability, and interactive USP <621> SST calculator',
        badge: 'Laboratory',
        badgeColor: 'bg-purple-50 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300 border-purple-200 dark:border-purple-800',
        icon: <FlaskConical className="w-4 h-4 text-purple-600 dark:text-purple-400" />,
        action: () => {
          onNavigate({ tab: 'pharma-lab' });
        },
      },
      {
        id: 'act-ddi-checker',
        category: 'actions',
        title: 'Open Drug-Drug Interaction (DDI) Checker',
        subtitle: 'Evaluate pharmacokinetic and CYP450 polypharmacy interaction severity',
        badge: 'Clinical Tool',
        badgeColor: 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 border-rose-200 dark:border-rose-800',
        icon: <Pill className="w-4 h-4 text-rose-600 dark:text-rose-400" />,
        action: () => {
          onNavigate({ tab: 'ddi' });
        },
      },
      {
        id: 'act-clinical-cases',
        category: 'actions',
        title: 'Open Clinical Case Studies',
        subtitle: 'Diagnose patient scenarios, identify DRPs, and recommend safe therapeutic plans',
        badge: 'Clinical Practice',
        badgeColor: 'bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300 border-teal-200 dark:border-teal-800',
        icon: <Activity className="w-4 h-4 text-teal-600 dark:text-teal-400" />,
        action: () => {
          onNavigate({ tab: 'clinical-cases' });
        },
      },
      {
        id: 'act-flashcards',
        category: 'actions',
        title: 'Open Pharmacology Flashcards & Spaced Repetition',
        subtitle: 'Review high-yield pharmacology cards with SM-2 spaced repetition',
        badge: 'Study Tool',
        badgeColor: 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 border-amber-200 dark:border-amber-800',
        icon: <Brain className="w-4 h-4 text-amber-600 dark:text-amber-400" />,
        action: () => {
          onNavigate({ tab: 'flashcards' });
        },
      },
      {
        id: 'act-ppt-maker',
        category: 'actions',
        title: 'Open PPT & Slide Maker Studio',
        subtitle: 'Generate, customize, preview, and export downloadable PowerPoint (.pptx) & PDF decks',
        badge: 'PPTX Maker',
        badgeColor: 'bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300 border-teal-200 dark:border-teal-800',
        icon: <Presentation className="w-4 h-4 text-teal-600 dark:text-teal-400" />,
        action: () => {
          onNavigate({ tab: 'ppt-maker' });
        },
      },
      {
        id: 'act-toggle-theme',
        category: 'actions',
        title: 'Toggle Dark / Light Theme Mode',
        subtitle: 'Switch application visual appearance',
        badge: 'Preference',
        badgeColor: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border-slate-300 dark:border-slate-700',
        icon: <Sparkles className="w-4 h-4 text-slate-600 dark:text-slate-400" />,
        action: () => {
          if (onToggleTheme) onToggleTheme();
        },
      }
    );

    return items;
  }, [projects, literature, targets, formulations, notebooks, datasets, industrialResults, onNavigate, onToggleTheme]);

  // Filter items by category and search query
  const filteredItems = useMemo(() => {
    let list = allItems;

    if (activeCategory !== 'all') {
      list = list.filter((item) => item.category === activeCategory);
    }

    if (query.trim()) {
      const q = query.toLowerCase().trim();
      list = list.filter((item) => {
        const inTitle = item.title.toLowerCase().includes(q);
        const inSubtitle = item.subtitle.toLowerCase().includes(q);
        const inTags = item.tags?.some((t) => t.toLowerCase().includes(q));
        return inTitle || inSubtitle || inTags;
      });
    }

    return list;
  }, [allItems, activeCategory, query]);

  // Scroll active item into view
  useEffect(() => {
    if (listRef.current) {
      const activeEl = listRef.current.querySelector(`[data-index="${selectedIndex}"]`);
      if (activeEl) {
        activeEl.scrollIntoView({ block: 'nearest' });
      }
    }
  }, [selectedIndex]);

  // Keep refs in sync for keyboard navigation handler
  useEffect(() => {
    filteredRef.current = filteredItems;
    selectedIndexRef.current = selectedIndex;
  }, [filteredItems, selectedIndex]);

  // Keep selected index within bounds
  useEffect(() => {
    setSelectedIndex(0);
  }, [query, activeCategory]);

  if (!isOpen) return null;

  return (
    <div
      id="command-palette-overlay"
      className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-start justify-center pt-16 sm:pt-24 p-4 animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        id="command-palette-modal"
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl w-full max-w-2xl overflow-hidden flex flex-col max-h-[80vh] animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Bar Input */}
        <div className="relative border-b border-slate-200 dark:border-slate-800 p-4 bg-slate-50/80 dark:bg-slate-900/80 flex items-center gap-3">
          <Search className="w-5 h-5 text-teal-600 dark:text-teal-400 shrink-0" />
          <input
            ref={inputRef}
            id="command-palette-search-input"
            type="text"
            placeholder="Search projects, saved literature, targets, ELN, datasets, tools..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full bg-transparent border-0 text-slate-900 dark:text-white placeholder-slate-400 text-sm focus:outline-none focus:ring-0"
          />
          {query ? (
            <button
              onClick={() => setQuery('')}
              className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-md"
            >
              <X className="w-4 h-4" />
            </button>
          ) : (
            <kbd className="hidden sm:inline-flex items-center gap-0.5 px-2 py-0.5 text-[11px] font-mono font-medium text-slate-400 bg-slate-200/60 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded">
              ESC to close
            </kbd>
          )}
        </div>

        {/* Category Tabs */}
        <div className="px-4 py-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-900/40 flex items-center gap-1.5 overflow-x-auto text-xs scrollbar-none">
          <button
            id="palette-tab-all"
            onClick={() => setActiveCategory('all')}
            className={`px-2.5 py-1 rounded-lg font-medium whitespace-nowrap transition-all ${
              activeCategory === 'all'
                ? 'bg-teal-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            All
          </button>
          <button
            id="palette-tab-industrial"
            onClick={() => setActiveCategory('industrial')}
            className={`px-2.5 py-1 rounded-lg font-medium whitespace-nowrap transition-all ${
              activeCategory === 'industrial'
                ? 'bg-teal-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            Industrial{industrialResults.length > 0 ? ` (${industrialResults.length})` : ''}
          </button>
          <button
            id="palette-tab-projects"
            onClick={() => setActiveCategory('projects')}
            className={`px-2.5 py-1 rounded-lg font-medium whitespace-nowrap transition-all ${
              activeCategory === 'projects'
                ? 'bg-teal-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            Projects ({projects.length})
          </button>
          <button
            id="palette-tab-literature"
            onClick={() => setActiveCategory('literature')}
            className={`px-2.5 py-1 rounded-lg font-medium whitespace-nowrap transition-all ${
              activeCategory === 'literature'
                ? 'bg-teal-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            Literature ({literature.length})
          </button>
          <button
            id="palette-tab-targets"
            onClick={() => setActiveCategory('targets')}
            className={`px-2.5 py-1 rounded-lg font-medium whitespace-nowrap transition-all ${
              activeCategory === 'targets'
                ? 'bg-teal-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            Targets ({targets.length})
          </button>
          <button
            id="palette-tab-formulation"
            onClick={() => setActiveCategory('formulation')}
            className={`px-2.5 py-1 rounded-lg font-medium whitespace-nowrap transition-all ${
              activeCategory === 'formulation'
                ? 'bg-teal-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            Formulations
          </button>
          <button
            id="palette-tab-eln"
            onClick={() => setActiveCategory('eln')}
            className={`px-2.5 py-1 rounded-lg font-medium whitespace-nowrap transition-all ${
              activeCategory === 'eln'
                ? 'bg-teal-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            ELN
          </button>
          <button
            id="palette-tab-data"
            onClick={() => setActiveCategory('data-analysis')}
            className={`px-2.5 py-1 rounded-lg font-medium whitespace-nowrap transition-all ${
              activeCategory === 'data-analysis'
                ? 'bg-teal-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            Datasets
          </button>
          <button
            id="palette-tab-actions"
            onClick={() => setActiveCategory('actions')}
            className={`px-2.5 py-1 rounded-lg font-medium whitespace-nowrap transition-all ${
              activeCategory === 'actions'
                ? 'bg-teal-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            Actions
          </button>
        </div>

        {/* Results List */}
        <div
          ref={listRef}
          id="command-palette-results-list"
          className="flex-1 overflow-y-auto p-2 divide-y divide-slate-100 dark:divide-slate-800/60 max-h-[460px]"
        >
          {filteredItems.length === 0 ? (
            <div className="py-12 text-center">
              <Compass className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                No matching projects, literature, or actions found
              </p>
              <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">
                Try searching with different keywords like 'SGLT2', 'Nanoparticle', 'IC50', or 'Review'
              </p>
            </div>
          ) : (
            filteredItems.map((item, index) => {
              const isSelected = index === selectedIndex;
              return (
                <div
                  key={item.id}
                  data-index={index}
                  id={`palette-item-${item.id}`}
                  onClick={() => {
                    item.action();
                    onClose();
                  }}
                  onMouseEnter={() => setSelectedIndex(index)}
                  className={`px-3.5 py-3 rounded-xl cursor-pointer transition-all flex items-center justify-between gap-3 ${
                    isSelected
                      ? 'bg-teal-50/90 dark:bg-teal-950/40 border border-teal-200/80 dark:border-teal-800/80'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/50 border border-transparent'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div
                      className={`p-2 rounded-lg border shrink-0 ${
                        isSelected
                          ? 'bg-white dark:bg-slate-800 border-teal-300 dark:border-teal-700 shadow-xs'
                          : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      {item.icon}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 mb-0.5">
                        <span
                          className={`text-xs font-semibold truncate ${
                            isSelected
                              ? 'text-teal-950 dark:text-teal-100 font-bold'
                              : 'text-slate-900 dark:text-white'
                          }`}
                        >
                          {item.title}
                        </span>

                        {item.badge && (
                          <span
                            className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border shrink-0 ${
                              item.badgeColor || 'bg-slate-100 text-slate-700 border-slate-200'
                            }`}
                          >
                            {item.badge}
                          </span>
                        )}
                      </div>

                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {item.subtitle}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {isSelected && (
                      <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-medium text-teal-600 dark:text-teal-400 bg-teal-100/70 dark:bg-teal-900/60 px-2 py-0.5 rounded-md">
                        <span>Jump</span>
                        <CornerDownLeft className="w-3 h-3" />
                      </span>
                    )}
                    <ArrowRight
                      className={`w-4 h-4 transition-transform ${
                        isSelected
                          ? 'text-teal-600 dark:text-teal-400 translate-x-0.5'
                          : 'text-slate-300 dark:text-slate-600'
                      }`}
                    />
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer Navigation Hints */}
        <div className="px-4 py-2.5 bg-slate-50 dark:bg-slate-900/90 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 bg-slate-200 dark:bg-slate-800 rounded font-mono text-[10px]">↑</kbd>
              <kbd className="px-1.5 py-0.5 bg-slate-200 dark:bg-slate-800 rounded font-mono text-[10px]">↓</kbd>
              Navigate
            </span>
            <span className="flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 bg-slate-200 dark:bg-slate-800 rounded font-mono text-[10px]">↵</kbd>
              Select & Jump
            </span>
            <span className="flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 bg-slate-200 dark:bg-slate-800 rounded font-mono text-[10px]">ESC</kbd>
              Close
            </span>
          </div>

          <div className="flex items-center gap-1 font-medium text-teal-600 dark:text-teal-400">
            <Sparkles className="w-3 h-3" />
            <span>Universal Research Search</span>
          </div>
        </div>
      </div>
    </div>
  );
};
