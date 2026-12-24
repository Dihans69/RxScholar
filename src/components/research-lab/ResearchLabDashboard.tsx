import React, { useState, useEffect } from 'react';
import {
  FolderKanban,
  GitBranch,
  Dna,
  Cpu,
  Atom,
  BookOpen,
  Beaker,
  ClipboardList,
  TrendingUp,
  FileText,
  Sparkles,
  Plus,
  ArrowRight,
  ShieldCheck,
  Search,
  Activity,
} from 'lucide-react';
import { researchService } from '../../services/researchService';
import {
  ResearchProject,
  BiologicalTarget,
  LiteraturePaper,
  FormulationProject,
  LabNotebookEntry,
  ResearchAnalysisDataset,
  DesignedMolecule,
  VirtualScreeningCandidate,
} from '../../types';
import { ProjectWorkspaceView } from './ProjectWorkspaceView';
import { DrugDiscoveryWorkflow } from './DrugDiscoveryWorkflow';
import { TargetExplorer } from './TargetExplorer';
import { VirtualScreeningLab } from './VirtualScreeningLab';
import { MoleculeDesignLab } from './MoleculeDesignLab';
import { LiteratureResearchLab } from './LiteratureResearchLab';
import { FormulationLab } from './FormulationLab';
import { ElectronicLabNotebook } from './ElectronicLabNotebook';
import { DataAnalysisLab } from './DataAnalysisLab';
import { ResearchReportGenerator } from './ResearchReportGenerator';
import { AIResearchAssistantModal } from './AIResearchAssistantModal';
import { AIMoleculeGeneratorModal } from './AIMoleculeGeneratorModal';
import { RecentActivityFeed } from './RecentActivityFeed';

export type ResearchLabSubTab =
  | 'projects'
  | 'activity'
  | 'workflow'
  | 'targets'
  | 'docking'
  | 'molecule-design'
  | 'literature'
  | 'formulation'
  | 'eln'
  | 'data-analysis'
  | 'reports';

interface ResearchLabDashboardProps {
  initialSubTab?: ResearchLabSubTab;
  initialProjectId?: string;
  initialPaperId?: string;
  initialTargetId?: string;
  initialFormulationId?: string;
  initialNotebookId?: string;
  initialDatasetId?: string;
}

export const ResearchLabDashboard: React.FC<ResearchLabDashboardProps> = ({
  initialSubTab = 'projects',
  initialProjectId,
  initialPaperId,
  initialTargetId,
  initialFormulationId,
  initialNotebookId,
  initialDatasetId,
}) => {
  const [activeSubTab, setActiveSubTab] = useState<ResearchLabSubTab>(initialSubTab);

  useEffect(() => {
    if (initialSubTab) {
      setActiveSubTab(initialSubTab);
    }
  }, [initialSubTab]);

  // Global Research Lab States loaded from researchService
  const [projects, setProjects] = useState<ResearchProject[]>(() =>
    researchService.getProjects()
  );
  const [activeProjectId, setActiveProjectId] = useState<string>(
    initialProjectId || projects[0]?.id || 'proj-001'
  );

  useEffect(() => {
    if (initialProjectId) {
      setActiveProjectId(initialProjectId);
    }
  }, [initialProjectId]);
  const [targets, setTargets] = useState<BiologicalTarget[]>(() =>
    researchService.getTargets()
  );
  const [papers, setPapers] = useState<LiteraturePaper[]>(() =>
    researchService.getPapers()
  );
  const [formulations, setFormulations] = useState<FormulationProject[]>(() =>
    researchService.getFormulations()
  );
  const [notebookEntries, setNotebookEntries] = useState<LabNotebookEntry[]>(() =>
    researchService.getNotebookEntries()
  );
  const [datasets, setDatasets] = useState<ResearchAnalysisDataset[]>(() =>
    researchService.getDatasets()
  );

  // AI Assistant Modal State
  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [isAIMoleculeModalOpen, setIsAIMoleculeModalOpen] = useState(false);
  const [aiAction, setAiAction] = useState('identify-gaps-and-hypotheses');
  const [aiQuery, setAiQuery] = useState('');
  const [aiTarget, setAiTarget] = useState('');
  const [aiCompoundA, setAiCompoundA] = useState('');
  const [aiCompoundB, setAiCompoundB] = useState('');

  // Create Project Modal State
  const [showCreateProjectModal, setShowCreateProjectModal] = useState(false);
  const [newProjName, setNewProjName] = useState('');
  const [newProjTherapeuticArea, setNewProjTherapeuticArea] = useState('Cardiovascular & Metabolic');
  const [newProjTarget, setNewProjTarget] = useState('Sodium/Glucose Cotransporter 2 (SGLT2)');
  const [newProjObjective, setNewProjObjective] = useState('');
  const [newProjHypothesis, setNewProjHypothesis] = useState('');

  const activeProject =
    projects.find((p) => p.id === activeProjectId) || projects[0];

  const handleSaveProject = (updated: ResearchProject) => {
    researchService.saveProject(updated);
    setProjects(researchService.getProjects());
  };

  const handleSaveGeneratedMolecule = (genMol: any) => {
    if (activeProject) {
      const newMolecule: DesignedMolecule = {
        id: genMol.id,
        name: genMol.name,
        iupacName: genMol.iupacName,
        smiles: genMol.smiles,
        formula: genMol.formula || 'C20H24N2O3',
        mw: genMol.molecularWeight || genMol.mw || 350,
        logP: genMol.logP,
        hba: genMol.hba,
        hbd: genMol.hbd,
        rotatableBonds: genMol.rotatableBonds,
        tpsa: genMol.tpsa,
        lipinskiViolations: genMol.lipinskiRo5Compliance?.violations || [],
        isLipinskiCompliant: genMol.lipinskiRo5Compliance?.passes ?? true,
        veberCompliant: genMol.veberCompliance?.passes ?? true,
        syntheticAccessibilityScore: genMol.syntheticAccessibilityScore ?? 3.5,
        qedDrugLikeness: genMol.qedDrugLikenessScore ?? 0.8,
        structuralAlerts: [],
        pharmacophoreFeatures: [
          `Affinity: ${genMol.predictedAffinityKdNm} nM`,
          genMol.chemicalClass,
        ].filter(Boolean),
        bioisostericModifications:
          genMol.bindingPocketInteractions?.map(
            (b: any) => `${b.targetResidue}: ${b.interactionType}`
          ) || [],
        investigatorNotes: `${genMol.rationale || ''}. Mechanism: ${genMol.targetMechanismOfAction || ''}`,
        projectId: activeProject.id,
        createdAt: new Date().toISOString().split('T')[0],
        targetName: genMol.targetName || activeProject.targetName,
        targetMechanism: genMol.targetMechanismOfAction,
      };
      handleSaveProject({
        ...activeProject,
        molecules: [...(activeProject.molecules || []), newMolecule],
      });
    }
  };

  const handleSaveTarget = (target: BiologicalTarget) => {
    researchService.saveTarget(target);
    setTargets(researchService.getTargets());
  };

  const handleSavePaper = (paper: LiteraturePaper) => {
    researchService.savePaper(paper);
    setPapers(researchService.getPapers());
  };

  const handleSaveFormulation = (formulation: FormulationProject) => {
    researchService.saveFormulation(formulation);
    setFormulations(researchService.getFormulations());
  };

  const handleSaveNotebookEntry = (entry: LabNotebookEntry) => {
    researchService.saveNotebookEntry(entry);
    setNotebookEntries(researchService.getNotebookEntries());
  };

  const handleCreateProjectSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProjName.trim()) return;

    const newProject: ResearchProject = {
      id: `proj-${Date.now()}`,
      name: newProjName.trim(),
      therapeuticArea: newProjTherapeuticArea,
      targetName: newProjTarget,
      objective: newProjObjective.trim() || 'Develop novel therapeutic candidate.',
      researchQuestion: `Can selective modulation of ${newProjTarget} provide sustained clinical efficacy?`,
      hypothesis: newProjHypothesis.trim() || 'Novel chemical series will exhibit sub-nanomolar affinity with reduced off-target liabilities.',
      stage: 'discovery',
      candidateCompoundIds: [`cand-${Date.now()}-1`],
      candidateCompounds: [
        {
          id: `cand-${Date.now()}-1`,
          name: 'Lead Candidate (RX-701)',
          formula: 'C26H31FN4O7',
          smiles: 'CC(C)C1=NN(C2=CC=C(C=C2)F)C(=O)C1=C[C@H]3O[C@H](CO)[C@@H](O)[C@H](O)[C@H]3O',
          role: 'Lead',
        },
      ],
      tasks: [
        { id: 't1', title: 'Target Validation & Crystal Structure Review', status: 'done', priority: 'high', stage: 'discovery', tags: ['Target'] },
        { id: 't2', title: 'Virtual Library Docking (10,000 compounds)', status: 'in_progress', priority: 'high', stage: 'hit-identification', tags: ['Docking'] },
        { id: 't3', title: 'In Vitro Fluorescence Binding Assay', status: 'todo', priority: 'medium', stage: 'lead-optimization', tags: ['Assay'] },
      ],
      results: [
        {
          id: 'r1',
          title: 'Catalytic Pocket Docking Score Confirmed',
          summary: 'Predicted binding energy ΔG = -9.8 kcal/mol against catalytic cleft.',
          evidenceType: 'Computational Prediction',
          category: 'in_silico',
          metrics: { 'Binding Affinity ΔG': '-9.8 kcal/mol' },
          date: new Date().toISOString().split('T')[0],
        },
      ],
      notes: 'Initial target validation complete. Lead synthesis underway.',
      files: [],
      references: [],
      collaborators: [
        { userId: 'u1', name: 'Principal Investigator', email: 'pi@rxscholar.org', role: 'owner', addedAt: new Date().toISOString() },
        { userId: 'u2', name: 'Medicinal Chemist', email: 'chemist@rxscholar.org', role: 'researcher', addedAt: new Date().toISOString() },
      ],
      timeline: [
        { id: 'm1', title: 'Hit Identification', targetDate: 'Q1 2026', status: 'completed', stage: 'hit-identification', deliverables: ['Screening hitlist'] },
        { id: 'm2', title: 'Lead Optimization', targetDate: 'Q2 2026', status: 'in_progress', stage: 'lead-optimization', deliverables: ['SAR series'] },
        { id: 'm3', title: 'IND Preclinical Dossier', targetDate: 'Q4 2026', status: 'pending', stage: 'preclinical', deliverables: ['Dossier draft'] },
      ],
      status: 'active',
      ownerId: 'user-001',
      ownerName: 'Dr. Jane Chen, PharmD',
      tags: ['SGLT2', 'Lead-Optimization', 'Cardio-Renal'],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    researchService.saveProject(newProject);
    setProjects(researchService.getProjects());
    setActiveProjectId(newProject.id);
    setShowCreateProjectModal(false);
    setActiveSubTab('projects');

    // Reset Form
    setNewProjName('');
    setNewProjObjective('');
    setNewProjHypothesis('');
  };

  const navItems: Array<{ id: ResearchLabSubTab; label: string; icon: React.FC<{ className?: string }> }> = [
    { id: 'projects', label: 'Research Projects', icon: FolderKanban },
    { id: 'activity', label: 'Recent Activity Feed', icon: Activity },
    { id: 'workflow', label: 'Discovery Pipeline', icon: GitBranch },
    { id: 'targets', label: 'Biological Targets', icon: Dna },
    { id: 'docking', label: 'Virtual Screening', icon: Cpu },
    { id: 'molecule-design', label: 'Molecule Design & SAR', icon: Atom },
    { id: 'literature', label: 'Scientific Literature', icon: BookOpen },
    { id: 'formulation', label: 'Formulation & Stability', icon: Beaker },
    { id: 'eln', label: 'Lab Notebook (ELN)', icon: ClipboardList },
    { id: 'data-analysis', label: 'Data Analysis', icon: TrendingUp },
    { id: 'reports', label: 'Report & Dossier', icon: FileText },
  ];

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* RxScholar Research Lab Top Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-blue-950 to-slate-900 rounded-2xl p-6 text-white border border-blue-900/50 shadow-lg">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-blue-500/20 text-blue-300 rounded-full text-xs font-semibold uppercase tracking-wider mb-2 border border-blue-400/30">
              <Atom className="w-3.5 h-3.5" />
              RxScholar Research & Drug Development Lab
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
              Translational Drug Discovery & Pharmaceutics Studio
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 max-w-3xl mt-1.5 leading-relaxed">
              Unified workbench for pharmacy students, medicinal chemists, and researchers: discover biological targets, perform structure-based virtual screening, design candidate molecules, formulate dosage delivery forms, and record GLP lab experiments.
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
            <button
              onClick={() => setIsAIMoleculeModalOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-purple-600 via-indigo-600 to-blue-600 hover:from-purple-500 hover:to-blue-500 text-white text-xs font-semibold rounded-xl shadow-md transition"
            >
              <Atom className="w-4 h-4 text-purple-200" />
              AI Molecule Creator
            </button>
            <button
              onClick={() => {
                setAiAction('identify-gaps-and-hypotheses');
                setAiQuery(activeProject?.name || 'SGLT2 dual inhibitors');
                setAiTarget(activeProject?.targetName || 'SGLT2');
                setAiModalOpen(true);
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold rounded-xl shadow-md transition"
            >
              <Sparkles className="w-4 h-4 text-blue-200" />
              Research AI Assistant
            </button>
          </div>
        </div>

        {/* Global Statistics Bar */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 mt-6 pt-5 border-t border-slate-800/80 text-xs">
          <div>
            <span className="text-slate-400 block text-[11px]">Active Projects</span>
            <span className="text-base font-bold font-mono text-white mt-0.5 block">{projects.length}</span>
          </div>
          <div>
            <span className="text-slate-400 block text-[11px]">Biological Targets</span>
            <span className="text-base font-bold font-mono text-blue-300 mt-0.5 block">{targets.length}</span>
          </div>
          <div>
            <span className="text-slate-400 block text-[11px]">Peer-Reviewed Papers</span>
            <span className="text-base font-bold font-mono text-emerald-300 mt-0.5 block">{papers.length}</span>
          </div>
          <div>
            <span className="text-slate-400 block text-[11px]">Formulation Sets</span>
            <span className="text-base font-bold font-mono text-teal-300 mt-0.5 block">{formulations.length}</span>
          </div>
          <div>
            <span className="text-slate-400 block text-[11px]">ELN Experiments</span>
            <span className="text-base font-bold font-mono text-purple-300 mt-0.5 block">{notebookEntries.length}</span>
          </div>
        </div>
      </div>

      {/* Module Navigation Tabs */}
      <div className="bg-white dark:bg-slate-900 rounded-xl p-2 border border-slate-200 dark:border-slate-800 shadow-xs overflow-x-auto">
        <div className="flex items-center gap-1 min-w-max">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isSelected = activeSubTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveSubTab(item.id)}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition ${
                  isSelected
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Tab Viewport */}
      <div>
        {activeSubTab === 'projects' && (
          <div className="space-y-6">
            <ProjectWorkspaceView
              projects={projects}
              activeProjectId={activeProjectId}
              onSelectProject={setActiveProjectId}
              onSaveProject={handleSaveProject}
              onCreateNewProject={() => setShowCreateProjectModal(true)}
              onLaunchAIForProject={(proj) => {
                setAiAction('identify-gaps-and-hypotheses');
                setAiQuery(proj.name);
                setAiTarget(proj.targetName);
                setAiModalOpen(true);
              }}
            />

            {/* Embedded Live Activity Stream for Current Project or All Research */}
            <div className="pt-2">
              <RecentActivityFeed
                selectedProjectId={activeProjectId}
                limit={5}
                showHeader={true}
                onNavigateToProject={(pId) => {
                  setActiveProjectId(pId);
                  setActiveSubTab('projects');
                }}
                onNavigateToLiterature={(paperId) => {
                  setActiveSubTab('literature');
                }}
                onNavigateToAnalysis={(dsId) => {
                  setActiveSubTab('data-analysis');
                }}
                onNavigateToELN={(elnId) => {
                  setActiveSubTab('eln');
                }}
                onNavigateToFormulation={(fId) => {
                  setActiveSubTab('formulation');
                }}
                onNavigateToTarget={(tId) => {
                  setActiveSubTab('targets');
                }}
              />
            </div>
          </div>
        )}

        {activeSubTab === 'activity' && (
          <div className="space-y-4">
            <RecentActivityFeed
              onNavigateToProject={(pId) => {
                setActiveProjectId(pId);
                setActiveSubTab('projects');
              }}
              onNavigateToLiterature={(paperId) => {
                setActiveSubTab('literature');
              }}
              onNavigateToAnalysis={(dsId) => {
                setActiveSubTab('data-analysis');
              }}
              onNavigateToELN={(elnId) => {
                setActiveSubTab('eln');
              }}
              onNavigateToFormulation={(fId) => {
                setActiveSubTab('formulation');
              }}
              onNavigateToTarget={(tId) => {
                setActiveSubTab('targets');
              }}
            />
          </div>
        )}

        {activeSubTab === 'workflow' && (
          <DrugDiscoveryWorkflow
            projects={projects}
            onSelectProject={(projId) => {
              setActiveProjectId(projId);
              setActiveSubTab('projects');
            }}
            onLaunchAIWithStage={(stage) => {
              setAiAction('identify-gaps-and-hypotheses');
              setAiQuery(`Drug discovery stage: ${stage}`);
              setAiModalOpen(true);
            }}
          />
        )}

        {activeSubTab === 'targets' && (
          <TargetExplorer
            targets={targets}
            onSaveTarget={handleSaveTarget}
            onInitiateDocking={(target) => {
              setActiveSubTab('docking');
            }}
            onLaunchAIWithTarget={(target) => {
              setAiAction('explain-mechanism');
              setAiQuery(target.name);
              setAiTarget(target.geneName);
              setAiModalOpen(true);
            }}
          />
        )}

        {activeSubTab === 'docking' && (
          <VirtualScreeningLab
            targets={targets}
            onAddCandidateToProject={(cand) => {
              if (activeProject) {
                const updatedCands = [
                  ...activeProject.candidateCompounds,
                  {
                    id: cand.id,
                    name: cand.name,
                    formula: cand.formula,
                    smiles: cand.smiles,
                    role: 'Lead' as const,
                  },
                ];
                handleSaveProject({
                  ...activeProject,
                  candidateCompounds: updatedCands,
                });
              }
            }}
            onLaunchAIWithDocking={(cand, targetName) => {
              setAiAction('identify-gaps-and-hypotheses');
              setAiQuery(`Docking candidate ${cand.name} with target ${targetName}`);
              setAiTarget(targetName);
              setAiModalOpen(true);
            }}
          />
        )}

        {activeSubTab === 'molecule-design' && (
          <MoleculeDesignLab
            onLaunchAIWithMolecule={(mol) => {
              setAiAction('identify-gaps-and-hypotheses');
              setAiQuery(`Candidate molecule: ${mol.name} (${mol.formula})`);
              setAiModalOpen(true);
            }}
          />
        )}

        {activeSubTab === 'literature' && (
          <LiteratureResearchLab
            papers={papers}
            initialPaperId={initialPaperId}
            onSavePaper={handleSavePaper}
            onLaunchAIWithPaper={(paper) => {
              setAiAction('literature-search');
              setAiQuery(paper.title);
              setAiModalOpen(true);
            }}
          />
        )}

        {activeSubTab === 'formulation' && (
          <FormulationLab
            formulations={formulations}
            onSaveFormulation={handleSaveFormulation}
            onLaunchAIWithFormulation={(form) => {
              setAiAction('identify-gaps-and-hypotheses');
              setAiQuery(`Formulation for ${form.apiName || form.title} (${form.dosageForm})`);
              setAiModalOpen(true);
            }}
          />
        )}

        {activeSubTab === 'eln' && (
          <ElectronicLabNotebook
            entries={notebookEntries}
            initialEntryId={initialNotebookId}
            onSaveEntry={handleSaveNotebookEntry}
            onLaunchAIWithExperiment={(entry) => {
              setAiAction('suggest-next-steps');
              setAiQuery(entry.title);
              setAiModalOpen(true);
            }}
          />
        )}

        {activeSubTab === 'data-analysis' && (
          <DataAnalysisLab
            datasets={datasets}
            onLaunchAIWithData={(ds) => {
              setAiAction('suggest-next-steps');
              setAiQuery(`Dataset ${ds.title} (${ds.analysisType || 'statistical analysis'})`);
              setAiModalOpen(true);
            }}
          />
        )}

        {activeSubTab === 'reports' && (
          <ResearchReportGenerator
            project={activeProject}
            onLaunchAIForReport={(proj) => {
              setAiAction('identify-gaps-and-hypotheses');
              setAiQuery(`Generate comprehensive dossier for project ${proj.name}`);
              setAiTarget(proj.targetName);
              setAiModalOpen(true);
            }}
          />
        )}
      </div>

      {/* Floating AI Research Assistant Modal */}
      <AIResearchAssistantModal
        isOpen={aiModalOpen}
        onClose={() => setAiModalOpen(false)}
        initialAction={aiAction}
        initialQuery={aiQuery}
        initialTarget={aiTarget}
        initialCompoundA={aiCompoundA}
        initialCompoundB={aiCompoundB}
        onAddResultToProject={(title, summary, evType) => {
          if (activeProject) {
            handleSaveProject({
              ...activeProject,
              results: [
                ...activeProject.results,
                {
                  id: `res-ai-${Date.now()}`,
                  title,
                  summary,
                  evidenceType: evType,
                  category: 'in_silico',
                  metrics: {},
                  date: new Date().toISOString().split('T')[0],
                },
              ],
            });
          }
        }}
      />

      {/* AI Molecule Generator Modal for Drug Development & Lead Optimization */}
      <AIMoleculeGeneratorModal
        isOpen={isAIMoleculeModalOpen}
        onClose={() => setIsAIMoleculeModalOpen(false)}
        initialTargetName={activeProject?.targetName}
        onSaveMolecule={handleSaveGeneratedMolecule}
        onLoadIntoWorkspace={(mol) => {
          handleSaveGeneratedMolecule(mol);
          setActiveSubTab('molecule-design');
        }}
      />

      {/* Create New Research Project Modal */}
      {showCreateProjectModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-xl w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-800 max-h-[90vh] overflow-y-auto">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-1">
              Create New Research Project
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
              Initialize a dedicated translational workspace with objective, target, and hypothesis.
            </p>

            <form onSubmit={handleCreateProjectSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Project Title *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Next-Generation Dual SGLT1/2 Inhibitors for Heart Failure"
                  value={newProjName}
                  onChange={(e) => setNewProjName(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Therapeutic Area
                  </label>
                  <input
                    type="text"
                    value={newProjTherapeuticArea}
                    onChange={(e) => setNewProjTherapeuticArea(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Biological Target
                  </label>
                  <input
                    type="text"
                    value={newProjTarget}
                    onChange={(e) => setNewProjTarget(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Research Objective
                </label>
                <textarea
                  rows={2}
                  placeholder="Define specific therapeutic and preclinical objectives..."
                  value={newProjObjective}
                  onChange={(e) => setNewProjObjective(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Working Scientific Hypothesis
                </label>
                <textarea
                  rows={2}
                  placeholder="State testable molecular or pharmacological hypothesis..."
                  value={newProjHypothesis}
                  onChange={(e) => setNewProjHypothesis(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowCreateProjectModal(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white rounded-lg transition shadow-xs"
                >
                  Create Project
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
