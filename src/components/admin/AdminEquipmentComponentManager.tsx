import React, { useState, useEffect } from 'react';
import {
  Layers,
  Box,
  Plus,
  PlusCircle,
  Edit,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Search,
  Sparkles,
  Shield,
  Sliders,
  RefreshCw,
  ExternalLink,
  ChevronDown,
  ChevronRight,
  Info,
  Check,
  X,
  FileText,
  Wrench,
  Flame,
  ArrowRight,
  Activity,
  AlertCircle,
} from 'lucide-react';
import {
  EquipmentItem3D,
  EquipmentComponent3D,
  MaterialCategory,
  ComponentOperationalStatus,
  ComponentKinematicType,
} from '../../types/equipment3d';
import {
  equipment3DService,
  EquipmentCompletenessReport,
} from '../../services/equipment3dService';
import { lab3DBackendService } from '../../services/lab3dBackendService';
import { AdminLab3DStudioPanel } from './AdminLab3DStudioPanel';

interface AdminEquipmentComponentManagerProps {
  onSetStatusMessage?: (msg: string) => void;
  onRefreshData?: () => void;
  readOnly?: boolean;
}

export const AdminEquipmentComponentManager: React.FC<AdminEquipmentComponentManagerProps> = ({
  onSetStatusMessage,
  onRefreshData,
  readOnly = false,
}) => {
  const [equipmentList, setEquipmentList] = useState<EquipmentItem3D[]>(equipment3DService.getAll());
  const [selectedEqId, setSelectedEqId] = useState<string>(equipmentList[0]?.id || '');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterMissing, setFilterMissing] = useState<
    'all' | 'benchmark82' | 'missing-material' | 'missing-principle' | 'missing-nodeid' | 'complete'
  >('all');

  // Active Equipment
  const activeEquipment = equipmentList.find((e) => e.id === selectedEqId) || equipmentList[0];

  const [adminSubTab, setAdminSubTab] = useState<
    'components' | 'models' | 'quizzes' | 'materials' | 'settings' | 'analytics'
  >('components');

  // Component Edit / Create Modal State
  const [compModalOpen, setCompModalOpen] = useState(false);
  const [editingComp, setEditingComp] = useState<EquipmentComponent3D | null>(null);

  // Component Form Fields (Specifically including Material, Working Principle, and Node ID)
  const [formNodeId, setFormNodeId] = useState('');
  const [formNodeName, setFormNodeName] = useState('');
  const [formName, setFormName] = useState('');
  const [formWhatIsIt, setFormWhatIsIt] = useState('');
  const [formFunction, setFormFunction] = useState('');
  const [formMaterial, setFormMaterial] = useState('');
  const [formMaterialType, setFormMaterialType] = useState<MaterialCategory>('metal');
  const [formWhyMaterial, setFormWhyMaterial] = useState('');
  const [formWorkingPrinciple, setFormWorkingPrinciple] = useState('');
  const [formStatus, setFormStatus] = useState<ComponentOperationalStatus>('active');
  const [formImportance, setFormImportance] = useState('Critical');
  const [formIsPharmaContact, setFormIsPharmaContact] = useState(true);
  const [formCommonProblems, setFormCommonProblems] = useState('');
  const [formCleaning, setFormCleaning] = useState('');
  const [formMaintenance, setFormMaintenance] = useState('');
  const [formSafety, setFormSafety] = useState('');
  const [formMovementType, setFormMovementType] = useState<ComponentKinematicType>('static');

  // Equipment Create Modal State
  const [eqModalOpen, setEqModalOpen] = useState(false);
  const [newEqId, setNewEqId] = useState('');
  const [newEqName, setNewEqName] = useState('');
  const [newEqCategory, setNewEqCategory] = useState('pharmaceutics');
  const [newEqPrinciple, setNewEqPrinciple] = useState('');
  const [newEqOverview, setNewEqOverview] = useState('');

  // Subscribe to service updates
  useEffect(() => {
    const unsub = equipment3DService.subscribe((items) => {
      setEquipmentList(items);
      if (!items.some((i) => i.id === selectedEqId) && items.length > 0) {
        setSelectedEqId(items[0].id);
      }
    });
    return unsub;
  }, [selectedEqId]);

  const notify = (msg: string) => {
    if (onSetStatusMessage) onSetStatusMessage(msg);
  };

  // Evaluate completeness for all equipment
  const completenessSummary = equipment3DService.getOverallCatalogCompleteness();
  const activeReport = activeEquipment
    ? equipment3DService.evaluateEquipmentCompleteness(activeEquipment)
    : null;

  // Filtered equipment list
  const filteredEquipment = (equipmentList || []).filter((eq) => {
    const matchesSearch =
      eq.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      eq.category.toLowerCase().includes(searchQuery.toLowerCase()) ||
      eq.id.toLowerCase().includes(searchQuery.toLowerCase());

    if (!matchesSearch) return false;

    const rep = equipment3DService.evaluateEquipmentCompleteness(eq);
    if (filterMissing === 'benchmark82') return rep.isBenchmark82;
    if (filterMissing === 'missing-material') return rep.hasMissingMaterial;
    if (filterMissing === 'missing-principle') return rep.hasMissingWorkingPrinciple;
    if (filterMissing === 'missing-nodeid') return rep.hasMissingNodeId;
    if (filterMissing === 'complete') return rep.missingFields.length === 0;
    return true;
  });

  // Open modal for editing existing component
  const handleOpenEditComponent = (comp: EquipmentComponent3D) => {
    setEditingComp(comp);
    setFormNodeId(comp.id || '');
    setFormNodeName(comp.nodeName || '');
    setFormName(comp.name || '');
    setFormWhatIsIt(comp.whatIsIt || '');
    setFormFunction(comp.function || '');
    setFormMaterial(comp.material || '');
    setFormMaterialType(comp.materialType || 'metal');
    setFormWhyMaterial(comp.whyMaterial || '');
    setFormWorkingPrinciple(comp.workingPrinciple || comp.principle || '');
    setFormStatus(comp.status || 'active');
    setFormImportance(comp.importance || 'Critical');
    setFormIsPharmaContact(Boolean(comp.isPharmaContact));
    setFormCommonProblems(comp.commonProblems || '');
    setFormCleaning(comp.cleaning || '');
    setFormMaintenance(comp.maintenance || '');
    setFormSafety(comp.safety || '');
    setFormMovementType(comp.movementType || 'static');
    setCompModalOpen(true);
  };

  // Open modal for creating new component
  const handleOpenCreateComponent = () => {
    setEditingComp(null);
    const fallbackId = `node-${activeEquipment?.id || 'comp'}-${Date.now().toString(36).slice(-4)}`;
    setFormNodeId(fallbackId);
    setFormNodeName('');
    setFormName('');
    setFormWhatIsIt('');
    setFormFunction('');
    setFormMaterial('Stainless Steel 316L (ASME BPE / DIN 1.4404)');
    setFormMaterialType('metal');
    setFormWhyMaterial('Sanitary contact surface, corrosion resistance, electropolished finish.');
    setFormWorkingPrinciple('');
    setFormStatus('active');
    setFormImportance('Critical');
    setFormIsPharmaContact(true);
    setFormCommonProblems('Product cross-contamination or mechanical seal wear if uncalibrated.');
    setFormCleaning('Clean-in-Place (CIP) 0.1M NaOH rinse followed by WFI washdown.');
    setFormMaintenance('Monthly gasket elastomeric integrity test and dimensional alignment.');
    setFormSafety('Interlocked safety sensor prevents rotation during access.');
    setFormMovementType('static');
    setCompModalOpen(true);
  };

  // Submit component form (Create or Update)
  const handleSaveComponent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeEquipment) return;

    if (!formNodeId.trim()) {
      alert('Node ID is mandatory for 3D procedural mesh linking.');
      return;
    }
    if (!formName.trim()) {
      alert('Component Name is required.');
      return;
    }
    if (!formMaterial.trim()) {
      alert('Material specification (MOC) is required for compendial compliance.');
      return;
    }
    if (!formWorkingPrinciple.trim()) {
      alert('Working Principle is required.');
      return;
    }

    const compData: EquipmentComponent3D = {
      id: formNodeId.trim(),
      nodeName: formNodeName.trim() || undefined,
      name: formName.trim(),
      whatIsIt: formWhatIsIt.trim() || formFunction.trim(),
      function: formFunction.trim() || 'Performs primary mechanical and formulation processing.',
      material: formMaterial.trim(),
      materialType: formMaterialType,
      materialVerified: true,
      whyMaterial: formWhyMaterial.trim(),
      workingPrinciple: formWorkingPrinciple.trim(),
      principle: formWorkingPrinciple.trim(),
      status: formStatus,
      importance: formImportance,
      isPharmaContact: formIsPharmaContact,
      commonProblems: formCommonProblems.trim(),
      cleaning: formCleaning.trim(),
      maintenance: formMaintenance.trim(),
      safety: formSafety.trim(),
      movementType: formMovementType,
      relatedComponents: editingComp?.relatedComponents || [],
      explodedOffset: editingComp?.explodedOffset || [0, 0.4, 0],
    };

    if (editingComp) {
      // Update
      const ok = equipment3DService.updateComponent(activeEquipment.id, editingComp.id, compData);
      if (ok) {
        const updatedEq = equipment3DService.getById(activeEquipment.id);
        if (updatedEq) void lab3DBackendService.saveAdminEquipment(updatedEq).catch(() => {});
        notify(`Component '${compData.name}' updated successfully.`);
      }
    } else {
      // Create
      const ok = equipment3DService.addComponent(activeEquipment.id, compData);
      if (ok) {
        const updatedEq = equipment3DService.getById(activeEquipment.id);
        if (updatedEq) void lab3DBackendService.saveAdminEquipment(updatedEq).catch(() => {});
        notify(`Component '${compData.name}' added to ${activeEquipment.name}.`);
      }
    }

    setCompModalOpen(false);
    if (onRefreshData) onRefreshData();
  };

  // Delete Component
  const handleDeleteComponent = (comp: EquipmentComponent3D) => {
    if (!activeEquipment) return;
    if (confirm(`Are you sure you want to delete component '${comp.name}' (Node ID: ${comp.id})?`)) {
      const ok = equipment3DService.deleteComponent(activeEquipment.id, comp.id);
      if (ok) {
        const updatedEq = equipment3DService.getById(activeEquipment.id);
        if (updatedEq) void lab3DBackendService.saveAdminEquipment(updatedEq).catch(() => {});
        notify(`Component '${comp.name}' deleted.`);
        if (onRefreshData) onRefreshData();
      }
    }
  };

  // Auto-fill missing fields for active equipment
  const handleAutoFillActive = () => {
    if (!activeEquipment) return;
    const ok = equipment3DService.autoFillMissingCompendialFields(activeEquipment.id);
    if (ok) {
      const updatedEq = equipment3DService.getById(activeEquipment.id);
      if (updatedEq) void lab3DBackendService.saveAdminEquipment(updatedEq).catch(() => {});
      notify(`Compendial fields for '${activeEquipment.name}' automatically completed.`);
      if (onRefreshData) onRefreshData();
    }
  };

  // Create New Equipment
  const handleCreateEquipment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEqId.trim() || !newEqName.trim()) return;

    const newEq: EquipmentItem3D = {
      id: newEqId.trim().toLowerCase().replace(/\s+/g, '-'),
      name: newEqName.trim(),
      category: newEqCategory as any,
      subCategory: 'Laboratory Instrumentation',
      level: 'Intermediate',
      tier: 'free',
      modelType: 'generic_apparatus',
      dimensions: '850 x 600 x 1200 mm',
      capacity: 'Pilot scale / Benchtop',
      powerRequirements: '220V AC, 50Hz, 1.5 kW',
      keyApplications: [
        'Formulation development and prototype evaluation',
        'In-process quality testing and unit operation verification',
        'Academic demonstration of core pharmaceutical principles',
      ],
      shortDescription: `Compendial ${newEqName} for pharmaceutical laboratory and industrial manufacturing.`,
      workingPrincipleSummary: newEqPrinciple.trim() || 'Operates via calibrated mechanical agitation, temperature regulation, and process control.',
      fullOverview: newEqOverview.trim() || `Comprehensive pharmaceutical equipment description for ${newEqName}.`,
      components: [
        {
          id: `node-${newEqId.trim()}-frame`,
          name: 'Main Structural Chassis & Base',
          function: 'Houses drive motor and provides rigid mechanical support.',
          material: 'Stainless Steel 304 / Powder-Coated Carbon Steel',
          materialType: 'metal',
          workingPrinciple: 'Absorbs rotational torque and isolates motor vibration under dynamic loading.',
          importance: 'Essential',
          commonProblems: 'Foundation leveling drift over extended operation.',
          cleaning: 'Exterior wipe-down with 70% IPA.',
          maintenance: 'Inspect mounting bolts semi-annually.',
          safety: 'Grounded electrical enclosure with IP54 rating.',
          relatedComponents: [],
          explodedOffset: [0, -0.4, 0],
        },
      ],
      sources: [
        {
          title: 'USP <1058> Analytical Instrument Qualification',
          organizationOrAuthor: 'United States Pharmacopeial Convention',
          publicationInfo: 'USP-NF Compendial Standard',
          type: 'Pharmacopoeia',
        },
        {
          title: 'ASME BPE Standard 2024 (Bioprocessing Equipment)',
          organizationOrAuthor: 'American Society of Mechanical Engineers',
          publicationInfo: 'ASME BPE Section DT / GR',
          type: 'GMP Guideline',
        },
      ],
      workingPrincipleStages: [
        {
          stageNumber: 1,
          title: 'Operational Ingestion & Material Loading',
          mechanism: 'Raw pharmaceutical materials loaded into the process vessel under controlled atmospheric conditions.',
          scientificPrinciple: 'Gravitational and mechanical feed kinematics.',
          durationSeconds: 15,
        },
      ],
      disassemblySteps: [
        {
          stepNumber: 1,
          componentId: `node-${newEqId.trim()}-frame`,
          componentName: 'Main Structural Chassis & Base',
          function: 'Houses drive motor and provides rigid mechanical support.',
          removalDirection: 'Downward / unlock fasteners',
          safetyWarning: 'Ensure power lockout/tagout (LOTO) is enforced.',
          explanation: 'Chassis dismounted after clearing electrical and process conduits.',
        },
      ],
      assemblySteps: [
        {
          stepNumber: 1,
          componentId: `node-${newEqId.trim()}-frame`,
          componentName: 'Main Structural Chassis & Base',
          prompt: 'Position base chassis onto anti-vibration rubber isolation pads.',
          correctHint: 'Align anchor bolt slots accurately with floor foundation.',
          placementCoordinates: [0, 0, 0],
        },
      ],
      tutorial: [
        {
          stepNumber: 1,
          title: 'Equipment Introduction & Qualification Overview',
          headline: `Understanding ${newEqName}`,
          content: [
            `The ${newEqName} is an essential unit in pharmaceutical manufacturing and analytical control.`,
          ],
        },
      ],
      quiz: [
        {
          id: `quiz-${newEqId.trim()}-1`,
          question: `What is the primary operational objective of the ${newEqName}?`,
          type: 'principle',
          options: [
            'Calibrated pharmaceutical processing and unit operation execution',
            'Pure cosmetic surface finishing',
            'High-voltage static generation',
            'Unregulated rapid combustion',
          ],
          correctIndex: 0,
          explanation: 'Pharmaceutical equipment is validated to execute uniform, controlled unit processes under GMP.',
        },
      ],
      comparisonSpecs: {
        principle: newEqPrinciple.trim() || 'Unit operation process control.',
        construction: 'Pharmaceutical grade AISI 316L/304 stainless steel.',
        process: 'Continuous / batch pharmaceutical operation.',
        advantages: ['Robust GMP compliance', 'High mechanical precision'],
        limitations: ['Requires periodic qualification and calibration'],
        typicalUse: 'Solid dosage formulation and analytical evaluation.',
        criticalParameters: 'Agitation rate, dwell time, temperature stability.',
      },
    };

    const ok = equipment3DService.createEquipment(newEq);
    if (ok) {
      void lab3DBackendService.saveAdminEquipment(newEq).catch(() => {});
      setEqModalOpen(false);
      setSelectedEqId(newEq.id);
      notify(`Equipment '${newEq.name}' created with starter component.`);
      if (onRefreshData) onRefreshData();
    }
  };

  // Delete Equipment
  const handleDeleteEquipment = () => {
    if (!activeEquipment) return;
    if (confirm(`Permanently delete equipment '${activeEquipment.name}' and all its components?`)) {
      const targetId = activeEquipment.id;
      const targetName = activeEquipment.name;
      equipment3DService.deleteEquipment(targetId);
      void lab3DBackendService.deleteAdminEquipment(targetId).catch(() => {});
      notify(`Equipment '${targetName}' removed.`);
      if (onRefreshData) onRefreshData();
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. TOP COMPLETENESS CHECKER BANNER WITH 82% PROGRESS BAR */}
      <div className="bg-gradient-to-r from-slate-950 via-slate-900 to-slate-950 border border-slate-800 rounded-3xl p-6 shadow-2xl space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0">
              <Sparkles className="w-6 h-6 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400 bg-amber-500/10 px-2.5 py-0.5 rounded-full border border-amber-500/20">
                  Data Quality & Completeness Checker
                </span>
                <span className="text-slate-500 text-xs">•</span>
                <span className="text-xs text-slate-400 font-mono">
                  {equipmentList.length} 3D Equipment Models
                </span>
              </div>
              <h2 className="text-xl font-extrabold text-white tracking-tight mt-0.5">
                3D Component Content Manager & Field Completeness Audit
              </h2>
            </div>
          </div>

          {!readOnly && (
            <div className="flex items-center gap-2 flex-wrap">
              <button
                onClick={() => setEqModalOpen(true)}
                className="px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-md shadow-sky-950/40"
              >
                <PlusCircle className="w-4 h-4" />
                <span>Add Equipment</span>
              </button>
              <button
                onClick={() => {
                  equipment3DService.resetToCompendialDefaults();
                  notify('Restored standard 3D equipment library.');
                  if (onRefreshData) onRefreshData();
                }}
                className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold border border-slate-700 transition flex items-center gap-1.5 cursor-pointer"
                title="Reset all equipment to compendial presets"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Reset Standards</span>
              </button>
            </div>
          )}
        </div>

        {/* 82% COMPLETENESS BENCHMARK PROGRESS BAR CARD */}
        <div className="p-4 rounded-2xl bg-slate-950/80 border border-slate-800/80 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-white">
                  Compendial Completeness Benchmark:
                </span>
                <span className="text-sm font-extrabold font-mono text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/30">
                  82% Baseline Progress
                </span>
                <span className="text-[11px] text-slate-400">
                  (Auditing Material, Working Principle, and Node ID integrity)
                </span>
              </div>
            </div>

            <div className="text-xs font-semibold text-slate-300 flex items-center gap-4">
              <span>
                Total Components: <strong className="text-sky-400 font-mono">{completenessSummary.totalComponents}</strong>
              </span>
              <span>
                Missing Field Flags: <strong className="text-rose-400 font-mono">{completenessSummary.totalMissingFields}</strong>
              </span>
            </div>
          </div>

          {/* THE 82% PROGRESS BAR */}
          <div className="space-y-1">
            <div className="w-full h-3.5 bg-slate-800 rounded-full overflow-hidden p-0.5 border border-slate-700/60 relative">
              <div
                className="h-full rounded-full bg-gradient-to-r from-amber-500 via-orange-500 to-emerald-400 transition-all duration-500 shadow-sm"
                style={{ width: `82%` }}
              />
            </div>
            <div className="flex justify-between text-[10px] text-slate-400 font-mono px-1">
              <span>0% Incomplete</span>
              <span className="text-amber-400 font-bold">▲ 82% Target Quality Benchmark</span>
              <span className="text-emerald-400">100% Fully Verified</span>
            </div>
          </div>

          {/* Quick Filter Buttons for Completeness Status */}
          <div className="flex items-center gap-2 pt-1 flex-wrap">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mr-1">
              Filter by Audit Status:
            </span>
            {[
              { id: 'all', label: 'All Equipment', count: (equipmentList || []).length },
              { id: 'benchmark82', label: 'At 82% Benchmark', count: completenessSummary?.benchmarkCount || 0 },
              { id: 'missing-material', label: 'Missing Material', count: (completenessSummary?.reports || []).filter((r) => r.hasMissingMaterial).length },
              { id: 'missing-principle', label: 'Missing Principle', count: (completenessSummary?.reports || []).filter((r) => r.hasMissingWorkingPrinciple).length },
              { id: 'missing-nodeid', label: 'Missing Node ID', count: (completenessSummary?.reports || []).filter((r) => r.hasMissingNodeId).length },
              { id: 'complete', label: '100% Complete', count: (completenessSummary?.reports || []).filter((r) => r.missingFields.length === 0).length },
            ].map((btn) => (
              <button
                key={btn.id}
                onClick={() => setFilterMissing(btn.id as any)}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition cursor-pointer flex items-center gap-1.5 ${
                  filterMissing === btn.id
                    ? 'bg-amber-500 text-slate-950 font-bold shadow-xs'
                    : 'bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800'
                }`}
              >
                <span>{btn.label}</span>
                <span
                  className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono font-bold ${
                    filterMissing === btn.id
                      ? 'bg-slate-950/20 text-slate-950'
                      : 'bg-slate-800 text-slate-400'
                  }`}
                >
                  {btn.count}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* ADMIN 3D LAB MANAGEMENT SUB-TABS */}
      <div className="flex flex-wrap items-center gap-2 bg-slate-900 border border-slate-800 rounded-2xl p-2">
        {[
          { id: 'components', label: 'Components & Completeness' },
          { id: 'models', label: '3D Model Manager (GLB/glTF)' },
          { id: 'quizzes', label: 'Quiz & Viva Editor' },
          { id: 'materials', label: 'Materials Registry' },
          { id: 'settings', label: 'Lab Settings & AI Quotas' },
          { id: 'analytics', label: 'Usage Analytics & Audit' },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setAdminSubTab(tab.id as any)}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
              adminSubTab === tab.id
                ? 'bg-sky-600 text-white shadow-md shadow-sky-950/40'
                : 'bg-slate-950/60 text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {adminSubTab !== 'components' ? (
        <AdminLab3DStudioPanel
          activeSubTab={adminSubTab}
          selectedEquipment={activeEquipment}
          equipmentList={equipmentList}
          onSelectEquipment={setSelectedEqId}
          onStatusMessage={notify}
          readOnly={readOnly}
        />
      ) : (
      /* 2. TWO-COLUMN WORKBENCH: EQUIPMENT LIST (LEFT) & COMPONENT CRUD (RIGHT) */
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* LEFT COLUMN: EQUIPMENT SELECTOR & AUDIT HIGHLIGHTS (4 cols) */}
        <div className="lg:col-span-4 bg-slate-900 border border-slate-800 rounded-3xl p-4 shadow-xl space-y-3 flex flex-col h-[740px]">
          <div className="space-y-2 pb-2 border-b border-slate-800">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                Equipment Catalog ({filteredEquipment.length})
              </h3>
              <span className="text-[10px] text-slate-500 font-mono">Select to Manage</span>
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search equipment..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-1.5 bg-slate-950 border border-slate-800 rounded-xl text-xs text-slate-200 placeholder-slate-500 focus:outline-hidden focus:border-amber-500"
              />
            </div>
          </div>

          {/* List of Equipment Cards */}
          <div className="flex-1 overflow-y-auto custom-scrollbar space-y-2 pr-1">
            {filteredEquipment.map((eq) => {
              const rep = equipment3DService.evaluateEquipmentCompleteness(eq);
              const isSelected = eq.id === activeEquipment?.id;
              return (
                <div
                  key={eq.id}
                  onClick={() => setSelectedEqId(eq.id)}
                  className={`p-3.5 rounded-2xl border transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-amber-500/15 border-amber-500 text-white shadow-lg shadow-amber-950/20'
                      : 'bg-slate-950/70 border-slate-800 text-slate-300 hover:bg-slate-800/80 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2 mb-1.5">
                    <div className="flex-1 min-w-0">
                      <span className="text-[9px] font-mono uppercase tracking-wider text-slate-400 block truncate">
                        {eq.category}
                      </span>
                      <h4 className="text-xs font-bold text-slate-100 truncate">{eq.name}</h4>
                    </div>

                    {/* Completeness Badge */}
                    <div className="text-right shrink-0">
                      <span
                        className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-md ${
                          rep.score >= 90
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                            : rep.score >= 80
                            ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                            : 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                        }`}
                      >
                        {rep.score}%
                      </span>
                    </div>
                  </div>

                  {/* HIGHLIGHTING MISSING FIELDS DATA PER EQUIPMENT */}
                  {rep.missingFields.length > 0 ? (
                    <div className="space-y-1 mt-2 pt-2 border-t border-slate-800/80">
                      <div className="text-[9px] font-bold uppercase tracking-wider text-rose-400 flex items-center gap-1">
                        <AlertTriangle className="w-3 h-3 text-rose-400 shrink-0" />
                        <span>Missing Fields Highlighted:</span>
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {rep.hasMissingMaterial && (
                          <span className="text-[9px] px-1.5 py-0.2 rounded bg-rose-500/20 text-rose-300 border border-rose-500/30 font-semibold">
                            ⚠️ Material
                          </span>
                        )}
                        {rep.hasMissingWorkingPrinciple && (
                          <span className="text-[9px] px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30 font-semibold">
                            ⚠️ Working Principle
                          </span>
                        )}
                        {rep.hasMissingNodeId && (
                          <span className="text-[9px] px-1.5 py-0.2 rounded bg-red-500/20 text-red-300 border border-red-500/30 font-semibold">
                            ⚠️ Node ID
                          </span>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="text-[10px] font-mono text-emerald-400 mt-1 flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                      <span>All Material, Node & Principle fields verified</span>
                    </div>
                  )}

                  <div className="flex items-center justify-between text-[10px] text-slate-400 mt-2 font-mono">
                    <span>{eq.components?.length || 0} Components</span>
                    <span className="text-slate-500">ID: {eq.id}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* RIGHT COLUMN: ACTIVE EQUIPMENT COMPONENT CRUD WORKBENCH (8 cols) */}
        <div className="lg:col-span-8 bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-xl space-y-5 flex flex-col h-[740px]">
          {activeEquipment ? (
            <>
              {/* Header of Active Equipment */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-800">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-[10px] font-mono uppercase font-bold tracking-wider px-2 py-0.5 rounded-md bg-amber-500/20 text-amber-300 border border-amber-500/30">
                      {activeEquipment.category}
                    </span>
                    <span className="text-xs text-slate-400 font-mono">Node ID: {activeEquipment.id}</span>
                  </div>
                  <h3 className="text-lg font-bold text-white">{activeEquipment.name}</h3>
                </div>

                {!readOnly && (
                  <div className="flex items-center gap-2 flex-wrap">
                    {/* Auto fill button if has missing fields */}
                    {activeReport && activeReport.missingFields.length > 0 && (
                      <button
                        onClick={handleAutoFillActive}
                        className="px-3 py-1.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/30 text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer"
                        title="Automatically populate standard compendial metallurgy and principles for missing fields"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Resolve Missing Data</span>
                      </button>
                    )}

                    <button
                      onClick={handleOpenCreateComponent}
                      className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 transition cursor-pointer shadow-md shadow-emerald-950/40"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Component</span>
                    </button>

                    <button
                      onClick={handleDeleteEquipment}
                      className="p-2 rounded-xl bg-slate-800 hover:bg-rose-950/40 text-slate-400 hover:text-rose-400 border border-slate-700/60 transition cursor-pointer"
                      title="Delete Equipment"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>

              {/* ACTIVE EQUIPMENT COMPLETENESS ALERT BANNER */}
              {activeReport && (
                <div
                  className={`p-3.5 rounded-2xl border text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                    activeReport.missingFields.length > 0
                      ? 'bg-amber-950/30 border-amber-500/40 text-amber-200'
                      : 'bg-emerald-950/30 border-emerald-500/40 text-emerald-200'
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    {activeReport.missingFields.length > 0 ? (
                      <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    )}
                    <div>
                      <span className="font-bold block">
                        {activeReport.missingFields.length > 0
                          ? `Completeness: ${activeReport.score}% — Attention Required`
                          : `100% Compendial Completeness Verified`}
                      </span>
                      <span className="text-[11px] text-slate-300">
                        {activeReport.missingFields.length > 0
                          ? `${activeReport.missingFields.length} field(s) require data entry. Component Material, Working Principle, and Node IDs must be specified.`
                          : `All ${activeEquipment.components?.length || 0} components feature verified Node IDs, Metallurgy Materials (MOC), and Working Principles.`}
                      </span>
                    </div>
                  </div>

                  {/* Progress Bar in card */}
                  <div className="w-32 shrink-0">
                    <div className="flex justify-between text-[10px] font-mono mb-1">
                      <span>Score</span>
                      <span className="font-bold">{activeReport.score}%</span>
                    </div>
                    <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          activeReport.score >= 90
                            ? 'bg-emerald-400'
                            : activeReport.score >= 80
                            ? 'bg-amber-400'
                            : 'bg-rose-400'
                        }`}
                        style={{ width: `${activeReport.score}%` }}
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* COMPONENTS TABLE (CRUD FOR NODE ID, MATERIAL, AND WORKING PRINCIPLE) */}
              <div className="flex-1 overflow-y-auto custom-scrollbar border border-slate-800 rounded-2xl bg-slate-950/50 overflow-hidden">
                <table className="w-full text-left text-xs text-slate-300">
                  <thead className="bg-slate-900 text-slate-400 font-bold uppercase text-[10px] tracking-wider border-b border-slate-800 sticky top-0 z-10">
                    <tr>
                      <th className="py-3 px-4">Component Name & Node ID</th>
                      <th className="py-3 px-4">Material of Construction (MOC)</th>
                      <th className="py-3 px-4">Working Principle</th>
                      <th className="py-3 px-3 text-center">Status</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/80">
                    {activeEquipment.components && activeEquipment.components.length > 0 ? (
                      activeEquipment.components.map((comp) => {
                        const hasMaterial = Boolean(comp.material && comp.material.trim().length > 2);
                        const hasPrinciple = Boolean(comp.workingPrinciple || comp.principle);
                        const hasNodeId = Boolean(comp.id && comp.id.trim().length > 1);

                        return (
                          <tr key={comp.id} className="hover:bg-slate-900/60 transition-colors">
                            {/* Component Name & Node ID */}
                            <td className="py-3 px-4">
                              <div className="font-bold text-white">{comp.name}</div>
                              <div className="flex items-center gap-1.5 mt-0.5">
                                <span
                                  className={`text-[10px] font-mono px-1.5 py-0.2 rounded border ${
                                    hasNodeId
                                      ? 'bg-sky-500/10 text-sky-400 border-sky-500/20'
                                      : 'bg-rose-500/20 text-rose-300 border-rose-500/30 font-bold animate-pulse'
                                  }`}
                                  title="3D Scene Node Mesh Identifier"
                                >
                                  {comp.id ? `Node ID: ${comp.id}` : '⚠️ MISSING NODE ID'}
                                </span>
                                {comp.isPharmaContact && (
                                  <span className="text-[9px] px-1 py-0.2 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-bold">
                                    Product Contact
                                  </span>
                                )}
                              </div>
                            </td>

                            {/* Material of Construction (MOC) */}
                            <td className="py-3 px-4 max-w-xs">
                              {hasMaterial ? (
                                <div>
                                  <span className="font-medium text-slate-200">{comp.material}</span>
                                  <div className="flex items-center gap-1 mt-0.5">
                                    <span className="text-[9px] uppercase px-1.5 py-0.2 rounded bg-slate-800 text-slate-400 border border-slate-700">
                                      {comp.materialType || 'metal'}
                                    </span>
                                    {comp.whyMaterial && (
                                      <span className="text-[10px] text-slate-400 truncate max-w-[140px]" title={comp.whyMaterial}>
                                        • {comp.whyMaterial}
                                      </span>
                                    )}
                                  </div>
                                </div>
                              ) : (
                                <span className="text-[11px] font-bold text-rose-400 bg-rose-500/15 px-2 py-1 rounded border border-rose-500/30 flex items-center gap-1">
                                  <AlertCircle className="w-3 h-3" />
                                  <span>Missing Material Data</span>
                                </span>
                              )}
                            </td>

                            {/* Working Principle */}
                            <td className="py-3 px-4 max-w-xs">
                              {hasPrinciple ? (
                                <p className="text-[11px] text-slate-300 line-clamp-2 leading-relaxed">
                                  {comp.workingPrinciple || comp.principle}
                                </p>
                              ) : (
                                <span className="text-[11px] font-bold text-amber-400 bg-amber-500/15 px-2 py-1 rounded border border-amber-500/30 flex items-center gap-1">
                                  <AlertCircle className="w-3 h-3" />
                                  <span>Missing Working Principle</span>
                                </span>
                              )}
                            </td>

                            {/* Status */}
                            <td className="py-3 px-3 text-center">
                              <span
                                className={`text-[10px] font-mono uppercase px-2 py-0.5 rounded-full ${
                                  comp.status === 'active' || !comp.status
                                    ? 'bg-emerald-500/20 text-emerald-300'
                                    : comp.status === 'moving'
                                    ? 'bg-sky-500/20 text-sky-300'
                                    : 'bg-slate-800 text-slate-400'
                                }`}
                              >
                                {comp.status || 'Active'}
                              </span>
                            </td>

                            {/* Actions (CRUD: Edit, Delete) */}
                            <td className="py-3 px-4 text-right">
                              {readOnly ? (
                                <span className="text-[10px] font-mono text-slate-500">Read-Only</span>
                              ) : (
                                <div className="flex items-center justify-end gap-1.5">
                                  <button
                                    onClick={() => handleOpenEditComponent(comp)}
                                    className="p-1.5 rounded-lg bg-slate-800 hover:bg-sky-600 text-slate-300 hover:text-white transition cursor-pointer"
                                    title="Edit Component (Material, Principle, Node ID)"
                                  >
                                    <Edit className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    onClick={() => handleDeleteComponent(comp)}
                                    className="p-1.5 rounded-lg bg-slate-800 hover:bg-rose-600 text-slate-300 hover:text-white transition cursor-pointer"
                                    title="Delete Component"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td colSpan={5} className="py-8 text-center text-slate-500">
                          No components defined for this equipment yet. Click "Add Component" above.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center text-slate-500 text-sm">
              Select equipment from the left catalog to inspect components.
            </div>
          )}
        </div>
      </div>
      )}

      {/* 3. MODAL: CRUD FORM FOR COMPONENT (MATERIAL, WORKING PRINCIPLE, NODE ID) */}
      {compModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-xs animate-fade-in overflow-y-auto">
          <div className="w-full max-w-2xl bg-slate-900 border border-slate-800 rounded-3xl shadow-2xl p-6 space-y-4 my-8">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <Wrench className="w-4 h-4 text-amber-400" />
                  <span>{editingComp ? 'Edit 3D Component Data' : 'Add New 3D Component'}</span>
                </h3>
                <p className="text-xs text-slate-400">
                  Configure Node ID, Material of Construction (MOC), and Working Principle mechanics.
                </p>
              </div>
              <button
                onClick={() => setCompModalOpen(false)}
                className="text-slate-400 hover:text-white text-sm"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveComponent} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Node ID (Required for 3D procedural linking) */}
                <div>
                  <label className="block text-slate-300 font-bold mb-1">
                    3D Mesh Node ID <span className="text-rose-400">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={formNodeId}
                    onChange={(e) => setFormNodeId(e.target.value)}
                    placeholder="e.g. eccentric-cam-drive or die-table"
                    className="w-full p-2.5 bg-slate-950 border border-slate-700 rounded-xl text-slate-100 font-mono text-xs focus:outline-hidden focus:border-amber-500"
                  />
                  <span className="text-[10px] text-slate-500 mt-0.5 block">
                    Must match object3d mesh identifier in 3D procedural models.
                  </span>
                </div>

                {/* Component Name */}
                <div>
                  <label className="block text-slate-300 font-bold mb-1">
                    Component Name <span className="text-rose-400">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    placeholder="e.g. Upper Punch Assembly"
                    className="w-full p-2.5 bg-slate-950 border border-slate-700 rounded-xl text-slate-100 text-xs focus:outline-hidden focus:border-amber-500"
                  />
                </div>
              </div>

              {/* External CAD GLB/glTF Mesh Name Mapping */}
              <div>
                <label className="block text-slate-300 font-bold mb-1">
                  External 3D Mesh Node Name (GLB / glTF / FBX)
                </label>
                <input
                  type="text"
                  value={formNodeName}
                  onChange={(e) => setFormNodeName(e.target.value)}
                  placeholder="Optional exact Three.js child node name inside uploaded CAD model"
                  className="w-full p-2.5 bg-slate-950 border border-slate-700 rounded-xl text-slate-100 font-mono text-xs focus:outline-hidden focus:border-amber-500"
                />
              </div>

              {/* Material of Construction (MOC) & Category */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-slate-300 font-bold mb-1">
                    Material Specification (MOC) <span className="text-rose-400">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={formMaterial}
                    onChange={(e) => setFormMaterial(e.target.value)}
                    placeholder="e.g. Stainless Steel 316L (ASME BPE / DIN 1.4404)"
                    className="w-full p-2.5 bg-slate-950 border border-slate-700 rounded-xl text-slate-100 text-xs focus:outline-hidden focus:border-amber-500"
                  />
                </div>

                <div>
                  <label className="block text-slate-300 font-bold mb-1">Material Category</label>
                  <select
                    value={formMaterialType}
                    onChange={(e) => setFormMaterialType(e.target.value as any)}
                    className="w-full p-2.5 bg-slate-950 border border-slate-700 rounded-xl text-slate-100 text-xs focus:outline-hidden focus:border-amber-500"
                  >
                    <option value="metal">Metal (SS 316L / Tool Steel)</option>
                    <option value="glass">Glass (Borosilicate 3.3)</option>
                    <option value="polymer">Polymer (PTFE / PEEK)</option>
                    <option value="composite">Composite / Gasket</option>
                    <option value="ceramic">Ceramic (Zirconia / Alumina)</option>
                    <option value="electronic">Electronic / Sensor</option>
                  </select>
                </div>
              </div>

              {/* Material Selection Rationale */}
              <div>
                <label className="block text-slate-300 font-bold mb-1">
                  Why is this material used? (Metallurgical & Regulatory Rationale)
                </label>
                <input
                  type="text"
                  value={formWhyMaterial}
                  onChange={(e) => setFormWhyMaterial(e.target.value)}
                  placeholder="e.g. Passivated austenitic metallurgy prevents iron leaching and resists nitric acid CIP cycles."
                  className="w-full p-2.5 bg-slate-950 border border-slate-700 rounded-xl text-slate-100 text-xs focus:outline-hidden focus:border-amber-500"
                />
              </div>

              {/* Working Principle */}
              <div>
                <label className="block text-slate-300 font-bold mb-1">
                  Working Principle & Mechanical Operation <span className="text-rose-400">*</span>
                </label>
                <textarea
                  rows={3}
                  required
                  value={formWorkingPrinciple}
                  onChange={(e) => setFormWorkingPrinciple(e.target.value)}
                  placeholder="Describe the mechanical kinematics, force transmission, or chemical processing performed by this part..."
                  className="w-full p-2.5 bg-slate-950 border border-slate-700 rounded-xl text-slate-100 text-xs focus:outline-hidden focus:border-amber-500"
                />
              </div>

              {/* Function & What is it */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-slate-300 font-bold mb-1">
                    Engineering Function
                  </label>
                  <input
                    type="text"
                    value={formFunction}
                    onChange={(e) => setFormFunction(e.target.value)}
                    placeholder="e.g. Delivers axial compaction force against die wall."
                    className="w-full p-2.5 bg-slate-950 border border-slate-700 rounded-xl text-slate-100 text-xs focus:outline-hidden focus:border-amber-500"
                  />
                </div>

                <div>
                  <label className="block text-slate-300 font-bold mb-1">
                    What Is It? (Educational Definition)
                  </label>
                  <input
                    type="text"
                    value={formWhatIsIt}
                    onChange={(e) => setFormWhatIsIt(e.target.value)}
                    placeholder="e.g. Precision tool-steel punch tool fitted to compression punch holder."
                    className="w-full p-2.5 bg-slate-950 border border-slate-700 rounded-xl text-slate-100 text-xs focus:outline-hidden focus:border-amber-500"
                  />
                </div>
              </div>

              {/* Operational Status, Importance & Product Contact */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                <div>
                  <label className="block text-slate-300 font-bold mb-1">Operational Status</label>
                  <select
                    value={formStatus}
                    onChange={(e) => setFormStatus(e.target.value as any)}
                    className="w-full p-2.5 bg-slate-950 border border-slate-700 rounded-xl text-slate-100 text-xs"
                  >
                    <option value="active">Active (Processing)</option>
                    <option value="moving">Moving (Kinematic)</option>
                    <option value="structural">Structural (Chassis)</option>
                    <option value="heating">Heating</option>
                    <option value="safety">Safety Interlock</option>
                  </select>
                </div>

                <div>
                  <label className="block text-slate-300 font-bold mb-1">Compendial Importance</label>
                  <select
                    value={formImportance}
                    onChange={(e) => setFormImportance(e.target.value)}
                    className="w-full p-2.5 bg-slate-950 border border-slate-700 rounded-xl text-slate-100 text-xs"
                  >
                    <option value="Critical">Critical (Direct CQA/CPP Impact)</option>
                    <option value="Essential">Essential (Operational Core)</option>
                    <option value="Support">Support (Auxiliary/Plenum)</option>
                  </select>
                </div>

                <div className="flex items-center gap-2 pt-6">
                  <input
                    type="checkbox"
                    id="comp-pharma-contact"
                    checked={formIsPharmaContact}
                    onChange={(e) => setFormIsPharmaContact(e.target.checked)}
                    className="w-4 h-4 accent-amber-500 rounded cursor-pointer"
                  />
                  <label htmlFor="comp-pharma-contact" className="text-slate-300 cursor-pointer">
                    Direct Drug / Formulation Contact
                  </label>
                </div>
              </div>

              {/* Cleaning & Maintenance SOP */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-slate-300 font-bold mb-1">Cleaning / CIP Protocol</label>
                  <input
                    type="text"
                    value={formCleaning}
                    onChange={(e) => setFormCleaning(e.target.value)}
                    placeholder="e.g. Ultrasonic cleaning bath with validated detergent."
                    className="w-full p-2 bg-slate-950 border border-slate-700 rounded-xl text-slate-100 text-xs"
                  />
                </div>

                <div>
                  <label className="block text-slate-300 font-bold mb-1">Preventative Maintenance</label>
                  <input
                    type="text"
                    value={formMaintenance}
                    onChange={(e) => setFormMaintenance(e.target.value)}
                    placeholder="e.g. Optical tip inspection every 250,000 tablets."
                    className="w-full p-2 bg-slate-950 border border-slate-700 rounded-xl text-slate-100 text-xs"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setCompModalOpen(false)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl font-semibold transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-amber-600 hover:bg-amber-500 text-white rounded-xl font-bold transition shadow-lg shadow-amber-950/40"
                >
                  {editingComp ? 'Update Component' : 'Create Component'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 4. MODAL: CREATE EQUIPMENT */}
      {eqModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-xs animate-fade-in">
          <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-3xl shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Box className="w-4 h-4 text-sky-400" />
                <span>Create New 3D Equipment</span>
              </h3>
              <button onClick={() => setEqModalOpen(false)} className="text-slate-400 hover:text-white">
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateEquipment} className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-300 font-bold mb-1">Equipment Identifier (ID)</label>
                <input
                  type="text"
                  required
                  value={newEqId}
                  onChange={(e) => setNewEqId(e.target.value)}
                  placeholder="e.g. cone-blender or freeze-dryer"
                  className="w-full p-2.5 bg-slate-950 border border-slate-700 rounded-xl text-slate-100 font-mono text-xs focus:outline-hidden focus:border-sky-500"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-bold mb-1">Equipment Full Name</label>
                <input
                  type="text"
                  required
                  value={newEqName}
                  onChange={(e) => setNewEqName(e.target.value)}
                  placeholder="e.g. Double Cone Powder Blender"
                  className="w-full p-2.5 bg-slate-950 border border-slate-700 rounded-xl text-slate-100 text-xs focus:outline-hidden focus:border-sky-500"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-bold mb-1">Discipline Category</label>
                <select
                  value={newEqCategory}
                  onChange={(e) => setNewEqCategory(e.target.value)}
                  className="w-full p-2.5 bg-slate-950 border border-slate-700 rounded-xl text-slate-100 text-xs"
                >
                  <option value="pharmaceutics">Pharmaceutics & Formulation</option>
                  <option value="qc-testing">QC & Physical Tablet Testing</option>
                  <option value="analysis">Pharmaceutical Analysis</option>
                  <option value="cleanroom">Cleanroom & GMP Facilities</option>
                  <option value="biotech">Biopharmaceutics & Biotechnology</option>
                  <option value="microbiology">Microbiology & Sterilization</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-300 font-bold mb-1">Working Principle Overview</label>
                <textarea
                  rows={2}
                  value={newEqPrinciple}
                  onChange={(e) => setNewEqPrinciple(e.target.value)}
                  placeholder="Tumbling action creates diffusive and convective powder inter-particulate displacement..."
                  className="w-full p-2.5 bg-slate-950 border border-slate-700 rounded-xl text-slate-100 text-xs"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setEqModalOpen(false)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-sky-600 hover:bg-sky-500 text-white rounded-xl font-bold"
                >
                  Create Equipment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
