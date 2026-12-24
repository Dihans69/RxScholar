import React, { useState } from 'react';
import { EquipmentComponent3D, EquipmentItem3D } from '../../types/equipment3d';
import { getMaterialDetails } from '../../data/materialsDatabase';
import { lab3DBackendService } from '../../services/lab3dBackendService';
import {
  X,
  Layers,
  Wrench,
  AlertTriangle,
  ShieldCheck,
  Sparkles,
  Link,
  ChevronRight,
  Info,
  HelpCircle,
  Maximize2,
  RotateCcw,
  Bot,
  Send,
  ExternalLink,
  Activity,
  BookOpen,
  ArrowRight,
  ShieldAlert,
  Zap,
  Target,
  Box,
  EyeOff,
} from 'lucide-react';

interface ComponentInspectionCardProps {
  component: EquipmentComponent3D | null;
  equipment?: EquipmentItem3D;
  allEquipment?: EquipmentItem3D[];
  onClose: () => void;
  onSelectRelated?: (componentId: string) => void;
  onIsolateComponent?: (componentId: string) => void;
  onToggleHideComponent?: (componentId: string) => void;
  onJumpToProcessStep?: (componentId: string) => void;
  onResetView?: () => void;
  onOpenMaterialDatabase?: (materialId?: string) => void;
  onSelectEquipment?: (equipmentId: string) => void;
}

export const ComponentInspectionCard: React.FC<ComponentInspectionCardProps> = ({
  component,
  equipment,
  allEquipment,
  onClose,
  onSelectRelated,
  onIsolateComponent,
  onToggleHideComponent,
  onJumpToProcessStep,
  onResetView,
  onOpenMaterialDatabase,
  onSelectEquipment,
}) => {
  const [activeTab, setActiveTab] = useState<'specs' | 'why_here' | 'relationships' | 'ai'>('specs');
  const [userAiQuestion, setUserAiQuestion] = useState('');
  const [aiChatHistory, setAiChatHistory] = useState<{ question: string; answer: string }[]>([]);
  const [isAiAnswering, setIsAiAnswering] = useState(false);

  if (!component) return null;

  const materialRecord = component.materialId ? getMaterialDetails(component.materialId) : null;

  const handleAskQuestion = async (promptText: string) => {
    const q = promptText.trim();
    if (!q || isAiAnswering) return;
    setIsAiAnswering(true);
    setUserAiQuestion('');

    try {
      const res = await lab3DBackendService.askLabAssistant({
        equipmentId: equipment?.id || 'unknown',
        componentId: component.id,
        question: q,
        academicLevel: 'B.Pharm',
        learningMode: 'Smart Component Inspector',
        equipmentSnapshot: equipment,
      });
      setAiChatHistory((prev) => [...prev, { question: q, answer: res.answer }]);
    } catch (err: any) {
      setAiChatHistory((prev) => [
        ...prev,
        {
          question: q,
          answer: `AI Assistant unavailable (${err?.message || 'network error'}). Grounded Record Summary — ${component.name}: ${component.function}. Material: ${component.material}.`,
        },
      ]);
    } finally {
      setIsAiAnswering(false);
    }
  };

  return (
    <div
      id={`component-card-${component.id}`}
      className="bg-slate-900/95 backdrop-blur-xl border border-slate-700/90 rounded-3xl shadow-2xl flex flex-col max-h-[88vh] w-full max-w-md overflow-hidden text-slate-200 animate-in slide-in-from-right duration-200 pointer-events-auto"
    >
      {/* CARD TOP BAR */}
      <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-slate-800 bg-slate-950/70">
        <div>
          <div className="flex items-center gap-1.5 mb-1 flex-wrap">
            <span className="text-[10px] font-bold text-sky-400 uppercase tracking-wider flex items-center gap-1">
              <Layers className="w-3 h-3" />
              Component Inspector
            </span>
            <span
              className={`text-[9px] font-mono px-2 py-0.5 rounded-full uppercase ${
                component.isPharmaContact
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                  : 'bg-slate-800 text-slate-400'
              }`}
            >
              {component.isPharmaContact ? 'Sanitary Contact' : 'Structural'}
            </span>
            {component.status && (
              <span className="text-[9px] font-mono px-2 py-0.5 rounded-full uppercase bg-sky-950 text-sky-300 border border-sky-800/40">
                {component.status}
              </span>
            )}
          </div>
          <h3 className="text-base font-bold text-slate-100 leading-snug">{component.name}</h3>
        </div>

        <div className="flex items-center gap-1">
          {onIsolateComponent && (
            <button
              title="Isolate this component in 3D"
              onClick={() => onIsolateComponent(component.id)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-sky-400 hover:bg-slate-800 transition-colors"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
          )}
          {onToggleHideComponent && (
            <button
              title="Hide this component in 3D"
              onClick={() => onToggleHideComponent(component.id)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-amber-400 hover:bg-slate-800 transition-colors"
            >
              <EyeOff className="w-3.5 h-3.5" />
            </button>
          )}
          {onResetView && (
            <button
              title="Reset 3D view"
              onClick={onResetView}
              className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-400 hover:bg-slate-800 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* SCIENTIFIC ACCURACY & METALLURGY BANNER */}
      <div className="px-5 py-1.5 bg-slate-950 border-b border-slate-800/80 flex items-center justify-between text-[10px] text-slate-400">
        <span className="flex items-center gap-1.5">
          <ShieldCheck className="w-3 h-3 text-emerald-400" />
          {component.materialVerified !== false
            ? 'Verified Compendial Metallurgy (USP / ASME BPE)'
            : 'Typical/representative material — verify against specific manufacturer model.'}
        </span>
        <span className="font-mono text-sky-400 capitalize">
          {component.movementType || 'Fixed'}
        </span>
      </div>

      {/* TAB NAVIGATION */}
      <div className="flex border-b border-slate-800 bg-slate-950/40 text-[11px] font-medium">
        <button
          onClick={() => setActiveTab('specs')}
          className={`flex-1 py-2.5 px-2 border-b-2 transition-all text-center ${
            activeTab === 'specs'
              ? 'border-sky-500 text-sky-400 bg-sky-500/10 font-bold'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          15-Point Specs
        </button>
        <button
          onClick={() => setActiveTab('why_here')}
          className={`flex-1 py-2.5 px-2 border-b-2 transition-all text-center flex items-center justify-center gap-1 ${
            activeTab === 'why_here'
              ? 'border-sky-500 text-sky-400 bg-sky-500/10 font-bold'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <HelpCircle className="w-3 h-3 text-amber-400" />
          Why Here?
        </button>
        <button
          onClick={() => setActiveTab('relationships')}
          className={`flex-1 py-2.5 px-2 border-b-2 transition-all text-center flex items-center justify-center gap-1 ${
            activeTab === 'relationships'
              ? 'border-sky-500 text-sky-400 bg-sky-500/10 font-bold'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <Link className="w-3 h-3 text-sky-400" />
          Map ({component.relatedComponents?.length || 0})
        </button>
        <button
          onClick={() => setActiveTab('ai')}
          className={`flex-1 py-2.5 px-2 border-b-2 transition-all flex items-center justify-center gap-1 text-center ${
            activeTab === 'ai'
              ? 'border-sky-500 text-sky-400 bg-sky-500/10 font-bold'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <Bot className="w-3 h-3 text-teal-400" />
          AI Tutor
        </button>
      </div>

      {/* TAB CONTENT AREA */}
      <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
        {/* ===================== TAB 1: 15-POINT COMPONENT SPECIFICATIONS ===================== */}
        {activeTab === 'specs' && (
          <div className="space-y-3.5">
            {/* 1. Component Name */}
            <div className="bg-slate-950/60 p-2.5 rounded-xl border border-slate-800/80">
              <span className="text-[10px] font-bold uppercase text-slate-400 block mb-0.5">
                1. Component Name
              </span>
              <p className="text-slate-100 font-bold text-sm">{component.name}</p>
            </div>

            {/* 2. What Is It? */}
            <div className="bg-slate-950/60 p-2.5 rounded-xl border border-slate-800/80 space-y-1">
              <span className="text-[10px] font-bold uppercase text-sky-400 flex items-center gap-1">
                <Info className="w-3 h-3" />
                2. What Is It?
              </span>
              <p className="text-slate-200 text-[11px] leading-relaxed">
                {component.whatIsIt || component.function}
              </p>
            </div>

            {/* 3. Function (What does it do?) */}
            <div className="bg-slate-950/60 p-2.5 rounded-xl border border-slate-800/80 space-y-1">
              <span className="text-[10px] font-bold uppercase text-emerald-400 flex items-center gap-1">
                <Target className="w-3 h-3" />
                3. Function (What Does It Do?)
              </span>
              <p className="text-slate-200 text-[11px] leading-relaxed">{component.function}</p>
            </div>

            {/* 4. Working Principle */}
            <div className="bg-slate-950/60 p-2.5 rounded-xl border border-slate-800/80 space-y-1">
              <span className="text-[10px] font-bold uppercase text-sky-300 flex items-center gap-1">
                <Zap className="w-3 h-3" />
                4. Working Principle (How It Works)
              </span>
              <p className="text-slate-200 text-[11px] leading-relaxed">
                {component.workingPrinciple ||
                  component.principle ||
                  'Operates via coordinated mechanical kinematics synchronized to the primary apparatus drive cycle.'}
              </p>
            </div>

            {/* 5. Material Information */}
            <div className="bg-slate-950/60 p-3 rounded-2xl border border-slate-800/80 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase text-amber-400 flex items-center gap-1">
                  <Sparkles className="w-3 h-3" />
                  5. Material of Construction (MOC)
                </span>
                {onOpenMaterialDatabase && (
                  <button
                    onClick={() => onOpenMaterialDatabase(component.materialId)}
                    className="text-[10px] text-amber-300 hover:text-amber-200 flex items-center gap-1 bg-amber-500/10 px-2 py-0.5 rounded-md border border-amber-500/20"
                  >
                    <span>MOC Specs</span>
                    <ExternalLink className="w-2.5 h-2.5" />
                  </button>
                )}
              </div>
              <p className="text-slate-100 font-mono text-[11px] bg-slate-900 p-2 rounded-lg border border-slate-800">
                {component.material}
              </p>
              {component.materialVerified === false && (
                <p className="text-[10px] text-amber-400/90 italic">
                  Typical/representative material — verify against specific manufacturer model.
                </p>
              )}
            </div>

            {/* 6. Why This Material? */}
            <div className="bg-slate-950/60 p-2.5 rounded-xl border border-slate-800/80 space-y-1">
              <span className="text-[10px] font-bold uppercase text-amber-300 flex items-center gap-1">
                <ShieldCheck className="w-3 h-3" />
                6. Why This Material?
              </span>
              <p className="text-slate-200 text-[11px] leading-relaxed">
                {component.whyMaterial ||
                  'Selected for high mechanical wear resistance, corrosion barrier protection against APIs, and non-absorptive surface finish conforming to cGMP sanitary criteria.'}
              </p>
            </div>

            {/* 7. Why Is This Part Needed? */}
            <div className="bg-slate-950/60 p-2.5 rounded-xl border border-slate-800/80 space-y-1">
              <span className="text-[10px] font-bold uppercase text-slate-300 flex items-center gap-1">
                <HelpCircle className="w-3 h-3 text-sky-400" />
                7. Why Is This Part Needed?
              </span>
              <p className="text-slate-200 text-[11px] leading-relaxed">
                {component.whyPresent ||
                  component.importance ||
                  'Essential for maintaining operational containment, continuous throughput, and compendial product quality.'}
              </p>
            </div>

            {/* 8. What Happens Without It? */}
            <div className="bg-rose-950/20 p-2.5 rounded-xl border border-rose-800/30 space-y-1">
              <span className="text-[10px] font-bold uppercase text-rose-400 flex items-center gap-1">
                <AlertTriangle className="w-3 h-3" />
                8. What Happens Without It?
              </span>
              <p className="text-rose-200/90 text-[11px] leading-relaxed">
                {component.whatHappensWithoutIt ||
                  'Without this component, the equipment cannot execute its essential unit operation, risking mechanical damage or batch non-compliance.'}
              </p>
            </div>

            {/* 9. Components It Connects To */}
            <div className="bg-slate-950/60 p-2.5 rounded-xl border border-slate-800/80 space-y-2">
              <span className="text-[10px] font-bold uppercase text-sky-400 flex items-center gap-1">
                <Link className="w-3 h-3" />
                9. Components It Connects To
              </span>
              {component.relatedComponents && component.relatedComponents.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {component.relatedComponents.map((relId) => {
                    const target = equipment?.components.find((c) => c.id === relId);
                    return (
                      <button
                        key={relId}
                        onClick={() => onSelectRelated && onSelectRelated(relId)}
                        className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-sky-300 text-[11px] border border-slate-800 hover:border-sky-500/40 flex items-center gap-1 transition-colors"
                      >
                        <span>{target?.name || relId.replace(/-/g, ' ')}</span>
                        <ChevronRight className="w-3 h-3 text-slate-500" />
                      </button>
                    );
                  })}
                </div>
              ) : (
                <p className="text-slate-500 text-[10px]">Interconnected with main structural framework.</p>
              )}
            </div>

            {/* 10. Is It Moving? (Kinematics) */}
            <div className="bg-slate-950/60 p-2.5 rounded-xl border border-slate-800/80 flex items-center justify-between">
              <div>
                <span className="text-[10px] font-bold uppercase text-slate-400 block">
                  10. Kinematic Motion Type
                </span>
                <span className="text-xs font-mono font-bold text-sky-300 capitalize">
                  {component.movementType || 'Fixed / Stationary'}
                </span>
              </div>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-slate-900 border border-slate-800 text-slate-300">
                {component.movementType === 'rotating'
                  ? '🔄 Continuous Rotation'
                  : component.movementType === 'reciprocating'
                  ? '↕ Linear Reciprocating'
                  : component.movementType === 'vibrating'
                  ? '〰 High-Frequency Vibration'
                  : component.movementType === 'fluid-contact'
                  ? '💧 Fluid Flow Interface'
                  : '🔒 Fixed Structural'}
              </span>
            </div>

            {/* 11. Cleaning Considerations */}
            <div className="bg-slate-950/60 p-2.5 rounded-xl border border-slate-800/80 space-y-1">
              <span className="text-[10px] font-bold uppercase text-emerald-400 flex items-center gap-1">
                <Wrench className="w-3 h-3" />
                11. Cleaning Considerations (CIP / SIP)
              </span>
              <p className="text-slate-300 text-[11px] leading-relaxed">{component.cleaning}</p>
            </div>

            {/* 12. Safety Considerations */}
            <div className="bg-amber-950/20 p-2.5 rounded-xl border border-amber-800/30 space-y-1">
              <span className="text-[10px] font-bold uppercase text-amber-400 flex items-center gap-1">
                <ShieldAlert className="w-3 h-3" />
                12. Safety Considerations & Interlocks
              </span>
              <p className="text-amber-200/90 text-[11px] leading-relaxed">{component.safety}</p>
            </div>

            {/* 13. Common Problems & Maintenance */}
            <div className="bg-slate-950/60 p-2.5 rounded-xl border border-slate-800/80 space-y-1">
              <span className="text-[10px] font-bold uppercase text-rose-300 flex items-center gap-1">
                <AlertTriangle className="w-3 h-3 text-rose-400" />
                13. Common Operational Problems &amp; Calibration
              </span>
              <p className="text-slate-300 text-[11px] leading-relaxed">{component.commonProblems}</p>
              {component.maintenance && (
                <p className="text-sky-300 text-[10px] pt-1 border-t border-slate-800">
                  <strong>Preventive Maintenance:</strong> {component.maintenance}
                </p>
              )}
              {onJumpToProcessStep && (
                <button
                  onClick={() => onJumpToProcessStep(component.id)}
                  className="mt-1.5 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600/20 border border-emerald-500/40 text-emerald-300 text-[10px] font-semibold hover:bg-emerald-600/30"
                >
                  <Activity className="w-3 h-3" />
                  <span>Follow This Component in Process Mode</span>
                </button>
              )}
            </div>

            {/* 14. Related Equipment */}
            <div className="bg-slate-950/60 p-2.5 rounded-xl border border-slate-800/80 space-y-2">
              <span className="text-[10px] font-bold uppercase text-sky-400 flex items-center gap-1">
                <Box className="w-3 h-3" />
                14. Related Equipment
              </span>
              <div className="flex flex-wrap gap-1.5">
                {(component.relatedEquipment || [
                  equipment?.category === 'pharmaceutics' ? 'fluid-bed-dryer' : 'rotary-tablet-press',
                  'dissolution-apparatus',
                ]).map((eqId) => {
                  const matched = (allEquipment || []).find((e) => e.id === eqId);
                  return (
                    <button
                      key={eqId}
                      onClick={() => onSelectEquipment && onSelectEquipment(eqId)}
                      className="px-2.5 py-1 rounded-lg bg-sky-950/50 hover:bg-sky-900/60 text-sky-300 text-[11px] border border-sky-800/40 flex items-center gap-1 transition-colors"
                    >
                      <span>{matched?.name || eqId.replace(/-/g, ' ')}</span>
                      <ExternalLink className="w-2.5 h-2.5 text-sky-400" />
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 15. References */}
            <div className="bg-slate-950/60 p-2.5 rounded-xl border border-slate-800/80 space-y-1">
              <span className="text-[10px] font-bold uppercase text-slate-400 flex items-center gap-1">
                <BookOpen className="w-3 h-3 text-sky-400" />
                15. Technical References & Compendial Sources
              </span>
              <ul className="text-slate-400 text-[10px] space-y-0.5 list-disc list-inside">
                {(component.references || [
                  'USP-NF General Chapters <1062>, <711>, <660>',
                  'FDA 21 CFR §211.65: Equipment Construction',
                  'ASME BPE (Bioprocessing Equipment) Part MM & SG',
                ]).map((ref, idx) => (
                  <li key={idx} className="line-clamp-1">
                    {ref}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {/* ===================== TAB 2: WHY IS THIS PART HERE? ===================== */}
        {activeTab === 'why_here' && (
          <div className="space-y-3.5">
            <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-300">
              <span className="text-xs font-bold flex items-center gap-1.5 mb-1">
                <HelpCircle className="w-4 h-4" />
                Dedicated Engineering Inquiry: "Why Is This Part Here?"
              </span>
              <p className="text-[11px] text-amber-200/90 leading-snug">
                Every component is strictly engineered to resolve a specific pharmaceutical physics or chemistry challenge.
              </p>
            </div>

            {/* 1. What problem does it solve? */}
            <div className="bg-slate-950/70 p-3 rounded-2xl border border-slate-800 space-y-1">
              <span className="text-[10px] font-bold text-sky-400 uppercase tracking-wider block">
                1. What Problem Does It Solve?
              </span>
              <p className="text-slate-200 text-xs leading-relaxed">
                {component.importance ||
                  `Eliminates formulation segregation, maintains sanitary containment, and prevents mechanical degradation of ${equipment?.name}.`}
              </p>
            </div>

            {/* 2. What function does it perform? */}
            <div className="bg-slate-950/70 p-3 rounded-2xl border border-slate-800 space-y-1">
              <span className="text-[10px] font-bold text-emerald-400 uppercase tracking-wider block">
                2. What Function Does It Perform?
              </span>
              <p className="text-slate-200 text-xs leading-relaxed">{component.function}</p>
            </div>

            {/* 3. What would happen if it were absent? */}
            <div className="bg-rose-950/30 p-3 rounded-2xl border border-rose-800/40 space-y-1">
              <span className="text-[10px] font-bold text-rose-400 uppercase tracking-wider flex items-center gap-1">
                <AlertTriangle className="w-3.5 h-3.5" />
                3. What Would Happen If It Were Absent?
              </span>
              <p className="text-rose-200/95 text-xs leading-relaxed">
                {component.whatHappensWithoutIt ||
                  'The equipment would experience immediate mechanical failure or produce non-compliant pharmaceutical batches failing compendial release tests.'}
              </p>
            </div>

            {/* 4. Which components depend on it? */}
            <div className="bg-slate-950/70 p-3 rounded-2xl border border-slate-800 space-y-2">
              <span className="text-[10px] font-bold text-sky-400 uppercase tracking-wider block">
                4. Which Components Depend On It?
              </span>
              <div className="flex flex-wrap gap-1.5">
                {component.relatedComponents && component.relatedComponents.length > 0 ? (
                  component.relatedComponents.map((relId) => {
                    const target = equipment?.components.find((c) => c.id === relId);
                    return (
                      <span
                        key={relId}
                        className="px-2.5 py-1 rounded-lg bg-sky-950 text-sky-300 text-[11px] border border-sky-800/40 font-mono"
                      >
                        {target?.name || relId.replace(/-/g, ' ')}
                      </span>
                    );
                  })
                ) : (
                  <span className="text-slate-500 text-xs">Primary structural dependencies</span>
                )}
              </div>
            </div>

            {/* 5. Which process step requires it? */}
            <div className="bg-slate-950/70 p-3 rounded-2xl border border-slate-800 space-y-1">
              <span className="text-[10px] font-bold text-teal-400 uppercase tracking-wider block">
                5. Which Process Step Requires It?
              </span>
              <p className="text-slate-200 text-xs leading-relaxed">
                {component.processStep ||
                  `Active unit operation stage during formulation conversion in ${equipment?.name}.`}
              </p>
            </div>
          </div>
        )}

        {/* ===================== TAB 3: RELATIONSHIP MAP ===================== */}
        {activeTab === 'relationships' && (
          <div className="space-y-4">
            <div>
              <h4 className="font-bold text-slate-200 text-xs flex items-center gap-1.5 mb-1">
                <Link className="w-3.5 h-3.5 text-sky-400" />
                Interconnected Subsystems & Process Relationship Map
              </h4>
              <p className="text-[11px] text-slate-400">
                Click any node in the diagram below to navigate directly to it in 3D:
              </p>
            </div>

            {/* VISUAL DIAGRAM FLOW STRIP */}
            <div className="bg-slate-950/80 p-4 rounded-2xl border border-slate-800 space-y-3">
              <div className="text-[10px] font-bold uppercase text-slate-400 tracking-wider">
                System Interface Flow
              </div>

              {/* CURRENT ACTIVE NODE */}
              <div className="p-3 rounded-xl bg-sky-600/20 border border-sky-500/50 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-2.5 h-2.5 rounded-full bg-sky-400 animate-pulse" />
                  <div>
                    <span className="text-xs font-bold text-sky-300 block">{component.name}</span>
                    <span className="text-[10px] text-slate-400">Currently Inspected Component</span>
                  </div>
                </div>
                <span className="text-[9px] font-mono uppercase bg-sky-950 text-sky-300 px-2 py-0.5 rounded border border-sky-800">
                  {component.status || 'Active'}
                </span>
              </div>

              {/* DOWNWARD FLOW INDICATOR */}
              <div className="flex justify-center text-sky-400">
                <div className="flex flex-col items-center">
                  <span className="w-0.5 h-3 bg-sky-500/50" />
                  <span className="text-[10px] font-mono text-slate-500 my-0.5">interfaces directly with</span>
                  <span className="w-0.5 h-3 bg-sky-500/50" />
                </div>
              </div>

              {/* RELATED NODES GRID */}
              {component.relatedComponents && component.relatedComponents.length > 0 ? (
                <div className="space-y-2">
                  {component.relatedComponents.map((relId) => {
                    const targetComp = equipment?.components.find((c) => c.id === relId);
                    return (
                      <button
                        key={relId}
                        onClick={() => onSelectRelated && onSelectRelated(relId)}
                        className="w-full text-left p-3 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-slate-800 hover:border-sky-500/50 flex items-center justify-between group transition-all"
                      >
                        <div className="flex items-center gap-2.5">
                          <div className="w-2 h-2 rounded-full bg-emerald-400" />
                          <div>
                            <span className="text-xs font-bold text-slate-200 group-hover:text-sky-300 transition-colors">
                              {targetComp?.name || relId.replace(/-/g, ' ')}
                            </span>
                            <p className="text-[10px] text-slate-400 line-clamp-1 mt-0.5">
                              {targetComp?.function || 'Directly interconnected physical subsystem'}
                            </p>
                          </div>
                        </div>
                        <ArrowRight className="w-3.5 h-3.5 text-slate-500 group-hover:text-sky-400 transition-colors" />
                      </button>
                    );
                  })}
                </div>
              ) : (
                <p className="text-xs text-slate-500 p-3 text-center bg-slate-900/50 rounded-xl">
                  Connected directly to main chassis framework.
                </p>
              )}
            </div>

            {component.kinematicDescription && (
              <div className="bg-slate-950/60 p-3 rounded-xl border border-slate-800/80 text-[11px] text-slate-300">
                <strong className="text-sky-300 block mb-1">Kinematic Coupling:</strong>
                {component.kinematicDescription}
              </div>
            )}
          </div>
        )}

        {/* ===================== TAB 4: AI TUTOR ===================== */}
        {activeTab === 'ai' && (
          <div className="space-y-3">
            <div className="flex items-center gap-2 p-2.5 rounded-xl bg-sky-500/10 border border-sky-500/20 text-sky-300 text-xs">
              <Bot className="w-4 h-4 shrink-0 text-teal-400" />
              <span>Ask instant engineering and pharmaceutical questions about {component.name}.</span>
            </div>

            {/* QUICK PROMPTS */}
            <div className="flex flex-wrap gap-1.5">
              {[
                'Why this material?',
                'What happens if this fails?',
                'How does it connect to other parts?',
                'Exam mnemonic / memory trick',
              ].map((prompt, idx) => (
                <button
                  key={idx}
                  onClick={() => handleAskQuestion(prompt)}
                  className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-[11px] border border-slate-700/60 transition-colors"
                >
                  {prompt}
                </button>
              ))}
            </div>

            {/* CHAT LOG */}
            <div className="space-y-2.5 min-h-[140px] max-h-[220px] overflow-y-auto pr-1">
              {aiChatHistory.length === 0 ? (
                <p className="text-[11px] text-slate-500 italic p-3 text-center">
                  Click a prompt above or type a question to consult the AI assistant.
                </p>
              ) : (
                aiChatHistory.map((item, i) => (
                  <div key={i} className="space-y-1 text-xs">
                    <div className="bg-sky-950/30 p-2 rounded-lg border border-sky-800/30 text-sky-200 text-[11px]">
                      <strong>Q:</strong> {item.question}
                    </div>
                    <div className="bg-slate-950 p-2 rounded-lg border border-slate-800 text-slate-300 text-[11px] leading-relaxed">
                      <strong>AI:</strong> {item.answer}
                    </div>
                  </div>
                ))
              )}
              {isAiAnswering && (
                <div className="text-[11px] text-sky-400 flex items-center gap-1.5 italic p-2">
                  <Activity className="w-3 h-3 animate-spin" />
                  Generating technical pharmaceutical response...
                </div>
              )}
            </div>

            {/* INPUT */}
            <div className="flex items-center gap-1.5 pt-1">
              <input
                type="text"
                placeholder="Ask about this component..."
                value={userAiQuestion}
                onChange={(e) => setUserAiQuestion(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleAskQuestion(userAiQuestion)}
                className="flex-1 px-3 py-1.5 bg-slate-950 border border-slate-800 rounded-xl text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-sky-500"
              />
              <button
                onClick={() => handleAskQuestion(userAiQuestion)}
                className="p-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white transition-colors"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
