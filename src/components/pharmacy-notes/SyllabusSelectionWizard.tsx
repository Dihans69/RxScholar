import React, { useEffect, useMemo, useState } from 'react';
import {
  GraduationCap,
  BookOpen,
  Layers,
  FileText,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  ArrowLeft,
  ChevronRight,
  Sliders,
  Check,
  Search,
  RefreshCw,
  Loader2,
  Play,
  FileUp,
} from 'lucide-react';
import type {
  PharmacyCourseProgram,
  UniversityBoard,
  SyllabusRegulation,
  SyllabusSemester,
  SyllabusSubject,
  SyllabusUnit,
  NoteDetailLevel,
  NoteEnglishLevel,
  NoteFormatSection,
  NoteVisualOption,
  SyllabusScopeSelection,
  NoteGenerationRequest,
  PharmacyNoteType,
  ExplanationDepthLevel,
  AdaptiveTopicProfile,
  NoteAdditionalOptions,
  PharmacyNoteTemplateConfig,
  PharmacyUserSyllabus,
  PharmacyAIGenerationJob,
  GeneratedPharmacyNote,
} from '../../types/pharmacyNotesTypes';
import { PharmacyNotesService } from '../../services/pharmacyNotesService';

interface SyllabusSelectionWizardProps {
  courses: PharmacyCourseProgram[];
  boards: UniversityBoard[];
  regulations: SyllabusRegulation[];
  semesters: SyllabusSemester[];
  subjects: SyllabusSubject[];
  units: SyllabusUnit[];
  templates?: PharmacyNoteTemplateConfig[];
  userSyllabi?: PharmacyUserSyllabus[];
  onGenerateComplete: (generatedNote: GeneratedPharmacyNote) => void;
  preSelectedTopic?: {
    courseId?: string;
    boardId?: string;
    regulationId?: string;
    semesterId?: string;
    subjectId?: string;
    unitId?: string;
    topicName?: string;
    subjectName?: string;
    unitTitle?: string;
    userSyllabusId?: string;
    syllabusContextText?: string;
  };
}

const NOTE_TYPE_OPTIONS: Array<{ id: PharmacyNoteType; title: string; desc: string }> = [
  { id: 'complete-detailed', title: 'Complete Detailed Notes', desc: 'Comprehensive university syllabus mastery with mechanisms & references.' },
  { id: 'short-notes', title: 'Short Notes', desc: 'Concise exam-ready 5-mark headings and structured summaries.' },
  { id: 'exam-oriented', title: 'Exam-Oriented Notes', desc: 'Focused on high-scoring university exam structures & questions.' },
  { id: 'quick-revision', title: 'Quick Revision Notes', desc: 'Rapid recall points, key classifications, and last-minute pearls.' },
  { id: 'conceptual-understanding', title: 'Conceptual Understanding Notes', desc: 'First-principles intuitions and clinical "why & how" clarity.' },
  { id: 'advanced-research', title: 'Advanced Research Notes', desc: 'PG/PhD depth, molecular assays, PK/PD modeling & literature.' },
  { id: 'practical-lab', title: 'Practical / Lab Notes', desc: 'SOP steps, apparatus calibration, calculations & viva precautions.' },
  { id: 'numerical-problem', title: 'Numerical & Problem-Solving Notes', desc: 'Step-by-step equations, dimensional units & worked examples.' },
  { id: 'qa-notes', title: 'Question & Answer Notes', desc: 'Structured viva, 2-mark, 5-mark & 10-mark Q&A format.' },
  { id: 'comparison-notes', title: 'Comparison Notes', desc: 'Side-by-side comparison matrices across drugs, polymers or instruments.' },
  { id: 'topic-summary', title: 'Topic Summary', desc: 'Single-page synthesis highlighting core takeaways & definitions.' },
  { id: 'custom', title: 'Custom Notes', desc: 'Tailored directly to your custom instructions & selected sections.' },
];

const EXPLANATION_LEVELS: Array<{
  id: ExplanationDepthLevel;
  title: string;
  detailMap: NoteDetailLevel;
  englishMap: NoteEnglishLevel;
  desc: string;
}> = [
  { id: 'beginner', title: 'Beginner Level', detailMap: 'short-notes', englishMap: 'simple', desc: 'Friendly foundations with everyday analogies and minimal jargon.' },
  { id: 'easy-english', title: 'Easy English Level', detailMap: 'standard-notes', englishMap: 'simple', desc: 'Clear plain academic English with well-defined terms.' },
  { id: 'standard-academic', title: 'Standard Academic Level', detailMap: 'detailed-notes', englishMap: 'standard', desc: 'Standard B.Pharm / Pharm.D textbook depth aligned to PCI/university rubrics.' },
  { id: 'detailed-scientific', title: 'Detailed Scientific Level', detailMap: 'very-detailed', englishMap: 'advanced-academic', desc: 'Mechanistic precision, pathways, physicochemical equations & assay specs.' },
  { id: 'advanced-research', title: 'Advanced Research Level', detailMap: 'research-level', englishMap: 'research-technical', desc: 'M.Pharm / Ph.D translational depth grounded in primary peer-reviewed literature.' },
];

const ADAPTIVE_PROFILES: Array<{ id: AdaptiveTopicProfile; label: string }> = [
  { id: 'general-pharmacy', label: 'General Pharmaceutical Sciences (Auto-Adapt)' },
  { id: 'pharmacology', label: 'Pharmacology (Classification, Receptors, MOA, PK/ADME, ADR)' },
  { id: 'tablet-formulation', label: 'Formulation & Dosage Forms (Excipients, Manufacturing, IPQC)' },
  { id: 'analytical-instrument', label: 'Analytical Chemistry / Instruments (Principle, Instrumentation, Validation)' },
  { id: 'pharmaceutical-chemistry', label: 'Medicinal & Pharma Chemistry (SAR, Synthesis, IUPAC, Metabolism)' },
  { id: 'pharmacognosy', label: 'Pharmacognosy & Phytochemistry (Biological Source, Constituents, Tests)' },
  { id: 'pharmaceutics-research', label: 'NDDS & Biopharmaceutics (Delivery Kinetics, Targeting, Trials)' },
];

const ADDITIONAL_OPTIONS_LIST: Array<{ key: keyof NoteAdditionalOptions; label: string }> = [
  { key: 'includeDefinitions', label: 'Key Definitions' },
  { key: 'includeMechanisms', label: 'Mechanisms & Pathways' },
  { key: 'includeDiagrams', label: 'Flowcharts & Diagrams' },
  { key: 'includeTables', label: 'Comparison Data Tables' },
  { key: 'includeExamples', label: 'Drug / Formulation Examples' },
  { key: 'includeEquations', label: 'Equations & Calculations' },
  { key: 'includePracticalApplications', label: 'Clinical / Industrial Applications' },
  { key: 'includeAdvantagesDisadvantages', label: 'Advantages & Limitations' },
  { key: 'includeMcqs', label: 'Practice MCQs' },
  { key: 'includeShortAnswer', label: 'Short Answer Questions' },
  { key: 'includeLongAnswer', label: 'Long Essay Questions' },
  { key: 'includeMemoryTechniques', label: 'Mnemonics & Memory Aids' },
  { key: 'includeReferences', label: 'Verified Sources & Citations' },
];

export const SyllabusSelectionWizard: React.FC<SyllabusSelectionWizardProps> = ({
  courses,
  boards,
  regulations,
  semesters,
  subjects,
  units,
  templates: propTemplates,
  userSyllabi: propSyllabi,
  onGenerateComplete,
  preSelectedTopic,
}) => {
  const availableTemplates = propTemplates || PharmacyNotesService.getCachedTemplates();
  const [userSyllabi, setUserSyllabi] = useState<PharmacyUserSyllabus[]>(propSyllabi || []);

  const [step, setStep] = useState<number>(preSelectedTopic?.topicName ? 4 : 1);
  const [selectedCourseId, setSelectedCourseId] = useState<string>(
    preSelectedTopic?.courseId || courses[0]?.id || 'course-bpharm'
  );
  const [selectedSpecialization, setSelectedSpecialization] = useState<string>('');
  const [selectedBoardId, setSelectedBoardId] = useState<string>(
    preSelectedTopic?.boardId || boards[0]?.id || ''
  );
  const [selectedRegulationId, setSelectedRegulationId] = useState<string>(
    preSelectedTopic?.regulationId || ''
  );
  const [selectedSemesterId, setSelectedSemesterId] = useState<string>(
    preSelectedTopic?.semesterId || ''
  );
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>(
    preSelectedTopic?.subjectId || ''
  );
  const [selectedUnitId, setSelectedUnitId] = useState<string>(
    preSelectedTopic?.unitId || ''
  );

  // Topic Mode
  const [topicMode, setTopicMode] = useState<'catalog' | 'custom' | 'user-syllabus'>(
    preSelectedTopic?.userSyllabusId
      ? 'user-syllabus'
      : preSelectedTopic?.topicName && !preSelectedTopic?.unitId
      ? 'custom'
      : 'catalog'
  );
  const [topicSearch, setTopicSearch] = useState('');
  const [selectedTopics, setSelectedTopics] = useState<string[]>(
    preSelectedTopic?.topicName ? [preSelectedTopic.topicName] : []
  );
  const [customSubjectName, setCustomSubjectName] = useState(preSelectedTopic?.subjectName || '');
  const [customTopicName, setCustomTopicName] = useState(preSelectedTopic?.topicName || '');
  const [selectedUserSyllabusId, setSelectedUserSyllabusId] = useState(
    preSelectedTopic?.userSyllabusId || ''
  );
  const [syllabusContextText, setSyllabusContextText] = useState(
    preSelectedTopic?.syllabusContextText || ''
  );

  // Formatting & AI Config
  const [noteType, setNoteType] = useState<PharmacyNoteType>('complete-detailed');
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('');
  const [explanationLevel, setExplanationLevel] = useState<ExplanationDepthLevel>('standard-academic');
  const [adaptiveProfile, setAdaptiveProfile] = useState<AdaptiveTopicProfile>('general-pharmacy');
  const [additionalOptions, setAdditionalOptions] = useState<NoteAdditionalOptions>({
    includeDiagrams: true,
    includeTables: true,
    includeExamples: true,
    includeDefinitions: true,
    includeMechanisms: true,
    includeEquations: true,
    includePracticalApplications: true,
    includeAdvantagesDisadvantages: true,
    includeMcqs: true,
    includeShortAnswer: true,
    includeLongAnswer: true,
    includeReferences: true,
    includeMemoryTechniques: true,
  });
  const [customPromptNotes, setCustomPromptNotes] = useState('');
  const [scope, setScope] = useState<SyllabusScopeSelection>('topic');

  // Job state
  const [isGenerating, setIsGenerating] = useState(false);
  const [activeJob, setActiveJob] = useState<PharmacyAIGenerationJob | null>(null);
  const [partialNote, setPartialNote] = useState<GeneratedPharmacyNote | null>(null);
  const [genError, setGenError] = useState<string | null>(null);

  useEffect(() => {
    if (propSyllabi) {
      setUserSyllabi(propSyllabi);
    } else {
      PharmacyNotesService.fetchUserSyllabi()
        .then(setUserSyllabi)
        .catch(() => {});
    }
  }, [propSyllabi]);

  useEffect(() => {
    if (!preSelectedTopic) return;
    if (preSelectedTopic.courseId) setSelectedCourseId(preSelectedTopic.courseId);
    if (preSelectedTopic.boardId) setSelectedBoardId(preSelectedTopic.boardId);
    if (preSelectedTopic.regulationId) setSelectedRegulationId(preSelectedTopic.regulationId);
    if (preSelectedTopic.semesterId) setSelectedSemesterId(preSelectedTopic.semesterId);
    if (preSelectedTopic.subjectId) setSelectedSubjectId(preSelectedTopic.subjectId);
    if (preSelectedTopic.unitId) setSelectedUnitId(preSelectedTopic.unitId);
    if (preSelectedTopic.topicName) {
      setSelectedTopics([preSelectedTopic.topicName]);
      setCustomTopicName(preSelectedTopic.topicName);
    }
    if (preSelectedTopic.subjectName) setCustomSubjectName(preSelectedTopic.subjectName);
    if (preSelectedTopic.userSyllabusId) {
      setTopicMode('user-syllabus');
      setSelectedUserSyllabusId(preSelectedTopic.userSyllabusId);
    }
    if (preSelectedTopic.syllabusContextText) {
      setSyllabusContextText(preSelectedTopic.syllabusContextText);
    }
  }, [preSelectedTopic]);

  const activeCourse = courses.find((c) => c.id === selectedCourseId) || courses[0];

  const filteredRegulations = useMemo(
    () =>
      regulations.filter(
        (r) =>
          (!selectedCourseId || r.courseId === selectedCourseId) &&
          (!selectedBoardId || r.universityBoardId === selectedBoardId)
      ),
    [regulations, selectedCourseId, selectedBoardId]
  );

  const effectiveRegId =
    filteredRegulations.find((r) => r.id === selectedRegulationId)?.id ||
    filteredRegulations[0]?.id ||
    '';

  const filteredSemesters = useMemo(
    () => semesters.filter((s) => !effectiveRegId || s.regulationId === effectiveRegId),
    [semesters, effectiveRegId]
  );

  const effectiveSemId =
    filteredSemesters.find((s) => s.id === selectedSemesterId)?.id ||
    filteredSemesters[0]?.id ||
    '';

  const filteredSubjects = useMemo(
    () =>
      subjects.filter(
        (s) =>
          (!effectiveSemId || s.semesterId === effectiveSemId) &&
          (!selectedSpecialization ||
            !s.specializationId ||
            s.specializationId === selectedSpecialization)
      ),
    [subjects, effectiveSemId, selectedSpecialization]
  );

  const effectiveSubjectId =
    filteredSubjects.find((s) => s.id === selectedSubjectId)?.id ||
    filteredSubjects[0]?.id ||
    '';

  const filteredUnits = useMemo(
    () => units.filter((u) => !effectiveSubjectId || u.subjectId === effectiveSubjectId),
    [units, effectiveSubjectId]
  );

  const effectiveUnitId =
    filteredUnits.find((u) => u.id === selectedUnitId)?.id ||
    filteredUnits[0]?.id ||
    '';

  const activeUnit = filteredUnits.find((u) => u.id === effectiveUnitId);
  const activeSubject = subjects.find((s) => s.id === effectiveSubjectId);
  const activeBoard = boards.find((b) => b.id === selectedBoardId);
  const activeRegulation = regulations.find((r) => r.id === effectiveRegId);
  const activeSemester = semesters.find((s) => s.id === effectiveSemId);

  const matchingCatalogTopics = useMemo(() => {
    const q = topicSearch.trim().toLowerCase();
    if (!q) return activeUnit?.topics || [];
    const results: Array<{ topicName: string; unitTitle: string; subjectName: string }> = [];
    units.forEach((u) => {
      const subj = subjects.find((s) => s.id === u.subjectId);
      u.topics.forEach((t) => {
        if (
          t.topicName.toLowerCase().includes(q) ||
          subj?.subjectName.toLowerCase().includes(q)
        ) {
          results.push({
            topicName: t.topicName,
            unitTitle: u.unitTitle,
            subjectName: subj?.subjectName || 'Pharmacy',
          });
        }
      });
    });
    return results;
  }, [topicSearch, activeUnit, units, subjects]);

  const applyTemplate = (tmplId: string) => {
    setSelectedTemplateId(tmplId);
    const tmpl = availableTemplates.find((t) => t.id === tmplId);
    if (tmpl) {
      setNoteType(tmpl.noteType);
      setExplanationLevel(tmpl.defaultExplanationLevel);
      if (tmpl.adaptiveProfile) setAdaptiveProfile(tmpl.adaptiveProfile);
    }
  };

  const toggleTopicSelection = (name: string) => {
    setSelectedTopics((prev) =>
      prev.includes(name) ? prev.filter((t) => t !== name) : [...prev, name]
    );
  };

  const buildGenerationRequest = (): NoteGenerationRequest => {
    const expCfg =
      EXPLANATION_LEVELS.find((e) => e.id === explanationLevel) || EXPLANATION_LEVELS[2];
    const primaryTopic =
      topicMode === 'custom'
        ? customTopicName.trim() || 'Pharmaceutical Study Topic'
        : selectedTopics[0] ||
          activeUnit?.topics[0]?.topicName ||
          customTopicName.trim() ||
          'Pharmaceutical Study Topic';

    const topicsList =
      topicMode === 'custom'
        ? [primaryTopic]
        : selectedTopics.length > 0
        ? selectedTopics
        : [primaryTopic];

    const includedSections: NoteFormatSection[] = [
      ...(additionalOptions.includeDefinitions ? (['definition'] as NoteFormatSection[]) : []),
      'introduction',
      'classification',
      'principle',
      ...(additionalOptions.includeMechanisms ? (['mechanism'] as NoteFormatSection[]) : []),
      'detailed-explanation',
      ...(additionalOptions.includeExamples ? (['examples'] as NoteFormatSection[]) : []),
      ...(additionalOptions.includeAdvantagesDisadvantages
        ? (['advantages', 'disadvantages'] as NoteFormatSection[])
        : []),
      ...(additionalOptions.includePracticalApplications
        ? (['applications'] as NoteFormatSection[])
        : []),
      ...(additionalOptions.includeDiagrams ? (['diagrams'] as NoteFormatSection[]) : []),
      ...(additionalOptions.includeTables ? (['tables'] as NoteFormatSection[]) : []),
      ...(additionalOptions.includeMcqs ? (['mcqs'] as NoteFormatSection[]) : []),
      ...(additionalOptions.includeShortAnswer || additionalOptions.includeLongAnswer
        ? (['exam-questions'] as NoteFormatSection[])
        : []),
      ...(additionalOptions.includeMemoryTechniques
        ? (['important-points'] as NoteFormatSection[])
        : []),
      'summary',
      ...(additionalOptions.includeReferences ? (['references'] as NoteFormatSection[]) : []),
    ];

    const visualOptions: NoteVisualOption[] = [];
    if (additionalOptions.includeDiagrams) visualOptions.push('diagrams', 'flowcharts', 'scientific-structures');
    if (additionalOptions.includeTables) visualOptions.push('tables');
    if (visualOptions.length === 0) visualOptions.push('text-only');

    return {
      courseId: activeCourse?.id || 'course-bpharm',
      courseName: activeCourse?.name || 'B.Pharm',
      academicLevel: activeCourse?.level || 'undergraduate',
      specialization: selectedSpecialization || undefined,
      universityBoardId: activeBoard?.id || 'board-pci',
      universityBoardName: activeBoard?.name || 'Pharmacy Council of India',
      regulationId: activeRegulation?.id || 'reg-pci',
      regulationName: activeRegulation?.regulationName || 'PCI Syllabus',
      semesterId: activeSemester?.id || 'sem-1',
      semesterName: activeSemester?.semesterName || 'Core Semester',
      subjectId: activeSubject?.id || 'custom-subj',
      subjectName:
        topicMode === 'custom' && customSubjectName.trim()
          ? customSubjectName.trim()
          : activeSubject?.subjectName || 'Pharmaceutical Sciences',
      subjectCode: activeSubject?.subjectCode || 'RX-NOTE',
      unitId: activeUnit?.id,
      unitTitle: activeUnit?.unitTitle || preSelectedTopic?.unitTitle || 'Core Unit',
      topicName: primaryTopic,
      selectedTopics: topicsList,
      userSyllabusId: topicMode === 'user-syllabus' ? selectedUserSyllabusId || undefined : undefined,
      syllabusContextText: syllabusContextText || undefined,
      scope: topicsList.length > 1 ? 'multiple-topics' : scope,
      noteType,
      explanationLevel,
      adaptiveProfile,
      detailLevel: expCfg.detailMap,
      englishLevel: expCfg.englishMap,
      includedSections,
      visualOptions,
      additionalOptions,
      customPromptNotes: customPromptNotes.trim() || undefined,
      customTemplateId: selectedTemplateId || undefined,
      saveToLibrary: true,
    };
  };

  const handleStartGeneration = async () => {
    setIsGenerating(true);
    setGenError(null);
    setPartialNote(null);
    try {
      const req = buildGenerationRequest();
      const res = await PharmacyNotesService.startGenerationJob(req);
      setActiveJob(res.job);
      setPartialNote(res.note);
      if (res.job.status === 'completed') {
        onGenerateComplete(res.note);
      } else {
        setGenError(res.job.lastError || 'Generation paused before completing all sections.');
      }
    } catch (err: any) {
      setGenError(err?.message || 'AI Note generation failed.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleResumeJob = async () => {
    if (!activeJob?.id) return;
    setIsGenerating(true);
    setGenError(null);
    try {
      const res = await PharmacyNotesService.resumeGenerationJob(activeJob.id);
      setActiveJob(res.job);
      setPartialNote(res.note);
      if (res.job.status === 'completed') {
        onGenerateComplete(res.note);
      } else {
        setGenError(res.job.lastError || 'Generation paused again. Partial sections preserved.');
      }
    } catch (err: any) {
      setGenError(err?.message || 'Failed to resume generation job.');
    } finally {
      setIsGenerating(false);
    }
  };

  const selectedSyllabus = userSyllabi.find((s) => s.id === selectedUserSyllabusId);

  const steps = [
    { num: 1, label: 'Level & Program' },
    { num: 2, label: 'Board & Subject' },
    { num: 3, label: 'Topic & Syllabus' },
    { num: 4, label: 'Note Type & Template' },
    { num: 5, label: 'Explanation Depth' },
    { num: 6, label: '13 Visual & Exam Options' },
    { num: 7, label: 'Review & Generate' },
  ];

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-6">
      {/* Stepper Header */}
      <div className="flex flex-wrap items-center gap-2 pb-4 border-b border-slate-800">
        {steps.map((s) => {
          const isCurrent = step === s.num;
          const isDone = step > s.num;
          return (
            <button
              key={s.num}
              type="button"
              onClick={() => setStep(s.num)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition ${
                isCurrent
                  ? 'bg-teal-500 text-slate-950 font-bold'
                  : isDone
                  ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                  : 'bg-slate-950 text-slate-400 border border-slate-800 hover:text-slate-200'
              }`}
            >
              <span className="font-mono">{s.num}.</span>
              <span>{s.label}</span>
            </button>
          );
        })}
      </div>

      {/* STEP 1: Academic Level & Course */}
      {step === 1 && (
        <div className="space-y-5">
          <div>
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <GraduationCap className="w-5 h-5 text-teal-400" />
              Select Academic Program Level
            </h3>
            <p className="text-xs text-slate-400 mt-1">
              Calibrates scientific rigor, pharmacopoeial terminology, and question styles dynamically from Admin catalog.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {courses.map((course) => {
              const active = course.id === selectedCourseId;
              return (
                <button
                  key={course.id}
                  type="button"
                  onClick={() => {
                    setSelectedCourseId(course.id);
                    setSelectedSpecialization('');
                  }}
                  className={`text-left p-4 rounded-2xl border transition ${
                    active
                      ? 'bg-teal-500/15 border-teal-400 text-white'
                      : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-mono font-bold text-teal-300 uppercase">
                      {course.shortCode} • {course.level}
                    </span>
                    {active && <CheckCircle2 className="w-4 h-4 text-teal-400" />}
                  </div>
                  <div className="text-sm font-bold text-white mt-1.5">{course.name}</div>
                  <p className="text-xs text-slate-400 mt-1 line-clamp-2">{course.description}</p>
                </button>
              );
            })}
          </div>

          {activeCourse?.specializations && activeCourse.specializations.length > 0 && (
            <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-2">
              <label className="block text-xs font-bold text-slate-300">
                Select Specialization (Optional for {activeCourse.shortCode})
              </label>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedSpecialization('')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border ${
                    !selectedSpecialization
                      ? 'bg-teal-500/20 border-teal-400 text-teal-200'
                      : 'bg-slate-900 border-slate-800 text-slate-400'
                  }`}
                >
                  All Core Specializations
                </button>
                {activeCourse.specializations.map((sp) => (
                  <button
                    key={sp.id}
                    type="button"
                    onClick={() => setSelectedSpecialization(sp.name)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border ${
                      selectedSpecialization === sp.name
                        ? 'bg-teal-500/20 border-teal-400 text-teal-200'
                        : 'bg-slate-900 border-slate-800 text-slate-300'
                    }`}
                  >
                    {sp.name}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* STEP 2: University / Board, Regulation, Semester, Subject */}
      {step === 2 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-300">University / Regulatory Board</label>
            <select
              value={selectedBoardId}
              onChange={(e) => setSelectedBoardId(e.target.value)}
              className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-xs text-white"
            >
              {boards.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name} ({b.shortCode})
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-300">Syllabus Regulation</label>
            <select
              value={effectiveRegId}
              onChange={(e) => setSelectedRegulationId(e.target.value)}
              className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-xs text-white"
            >
              {filteredRegulations.length === 0 && <option value="">Standard Curriculum</option>}
              {filteredRegulations.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.regulationName} ({r.academicYear})
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-300">Semester / Academic Year</label>
            <select
              value={effectiveSemId}
              onChange={(e) => setSelectedSemesterId(e.target.value)}
              className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-xs text-white"
            >
              {filteredSemesters.length === 0 && <option value="">Core Year / Track</option>}
              {filteredSemesters.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.semesterName}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-300">Curriculum Subject</label>
            <select
              value={effectiveSubjectId}
              onChange={(e) => setSelectedSubjectId(e.target.value)}
              className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-xs text-white"
            >
              {filteredSubjects.length === 0 && <option value="">Custom Subject (Specify in Step 3)</option>}
              {filteredSubjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.subjectCode} — {s.subjectName}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}

      {/* STEP 3: Topic Selection / Custom / Uploaded Syllabus */}
      {step === 3 && (
        <div className="space-y-5">
          <div className="flex flex-wrap gap-2">
            {[
              { id: 'catalog', label: 'Select from Syllabus Catalog' },
              { id: 'custom', label: 'Custom Topic / Free Prompt' },
              { id: 'user-syllabus', label: `From My Uploaded Syllabus (${userSyllabi.length})` },
            ].map((mode) => (
              <button
                key={mode.id}
                type="button"
                onClick={() => setTopicMode(mode.id as any)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition ${
                  topicMode === mode.id
                    ? 'bg-teal-500/20 border-teal-400 text-teal-200'
                    : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                {mode.label}
              </button>
            ))}
          </div>

          {topicMode === 'catalog' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">Unit</label>
                  <select
                    value={effectiveUnitId}
                    onChange={(e) => setSelectedUnitId(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
                  >
                    {filteredUnits.map((u) => (
                      <option key={u.id} value={u.id}>
                        Unit {u.unitNumber}: {u.unitTitle}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">Search Syllabus Topics</label>
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      type="text"
                      value={topicSearch}
                      onChange={(e) => setTopicSearch(e.target.value)}
                      placeholder="Filter topics (e.g., Tablet Compression, HPLC, Cholinergic)..."
                      className="w-full pl-8 pr-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-xs text-white"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 max-h-64 overflow-y-auto pr-1">
                {matchingCatalogTopics.map((t: any, idx: number) => {
                  const isSel = selectedTopics.includes(t.topicName);
                  return (
                    <button
                      key={`${t.topicName}-${idx}`}
                      type="button"
                      onClick={() => toggleTopicSelection(t.topicName)}
                      className={`text-left p-3 rounded-xl border text-xs flex items-start gap-2.5 transition ${
                        isSel
                          ? 'bg-teal-500/15 border-teal-400 text-white'
                          : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
                      }`}
                    >
                      <div
                        className={`w-4 h-4 rounded mt-0.5 flex items-center justify-center shrink-0 border ${
                          isSel ? 'bg-teal-500 border-teal-400 text-slate-950' : 'border-slate-600'
                        }`}
                      >
                        {isSel && <Check className="w-3 h-3" />}
                      </div>
                      <div>
                        <div className="font-semibold">{t.topicName}</div>
                        {t.subjectName && (
                          <div className="text-[11px] text-slate-400 mt-0.5">
                            {t.subjectName} • {t.unitTitle}
                          </div>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {topicMode === 'custom' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-slate-950 border border-slate-800 rounded-2xl p-4">
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">Subject Name</label>
                <input
                  type="text"
                  value={customSubjectName}
                  onChange={(e) => setCustomSubjectName(e.target.value)}
                  placeholder="e.g., Pharmaceutical Analysis / Industrial Pharmacy II"
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">Exact Topic / Subtopic *</label>
                <input
                  type="text"
                  value={customTopicName}
                  onChange={(e) => setCustomTopicName(e.target.value)}
                  placeholder="e.g., RP-HPLC Instrumentation, Method Validation & Troubleshooting"
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-bold text-slate-300 mb-1">
                  Optional Syllabus Excerpt / Learning Objectives
                </label>
                <textarea
                  rows={3}
                  value={syllabusContextText}
                  onChange={(e) => setSyllabusContextText(e.target.value)}
                  placeholder="Paste specific university syllabus sub-bullets you want covered strictly..."
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
                />
              </div>
            </div>
          )}

          {topicMode === 'user-syllabus' && (
            <div className="space-y-3 bg-slate-950 border border-slate-800 rounded-2xl p-4">
              {userSyllabi.length === 0 ? (
                <div className="text-xs text-slate-400 flex items-center gap-2 py-4 justify-center">
                  <FileUp className="w-4 h-4 text-teal-400" />
                  No custom syllabi saved yet. Upload or extract a syllabus in the &ldquo;My Syllabus&rdquo; tab first.
                </div>
              ) : (
                <>
                  <select
                    value={selectedUserSyllabusId}
                    onChange={(e) => setSelectedUserSyllabusId(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
                  >
                    <option value="">Choose an uploaded syllabus...</option>
                    {userSyllabi.map((sy) => (
                      <option key={sy.id} value={sy.id}>
                        {sy.title} — {sy.institutionName} ({sy.semesterOrYear})
                      </option>
                    ))}
                  </select>

                  {selectedSyllabus && (
                    <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                      {selectedSyllabus.subjects.map((sub) => (
                        <div key={sub.id} className="p-3 rounded-xl bg-slate-900 border border-slate-800 space-y-2">
                          <div className="text-xs font-bold text-teal-300">
                            {sub.subjectCode ? `${sub.subjectCode}: ` : ''}{sub.subjectName}
                          </div>
                          {sub.units.map((u) => (
                            <div key={u.id} className="pl-2 space-y-1">
                              <div className="text-[11px] font-semibold text-slate-300">
                                Unit {u.unitNumber}: {u.unitTitle}
                              </div>
                              <div className="flex flex-wrap gap-1.5">
                                {u.topics.map((tp) => {
                                  const active = selectedTopics.includes(tp.topicName);
                                  return (
                                    <button
                                      key={tp.id}
                                      type="button"
                                      onClick={() => {
                                        setSelectedTopics([tp.topicName]);
                                        setCustomSubjectName(sub.subjectName);
                                        setSyllabusContextText(
                                          `Syllabus: ${selectedSyllabus.title} (${selectedSyllabus.institutionName}). Subject: ${sub.subjectName}. Unit ${u.unitNumber}: ${u.unitTitle}. Subtopics: ${(tp.subtopics || []).join(', ')}`
                                        );
                                      }}
                                      className={`px-2.5 py-1 rounded-lg text-[11px] border ${
                                        active
                                          ? 'bg-teal-500/20 border-teal-400 text-teal-200 font-bold'
                                          : 'bg-slate-950 border-slate-700 text-slate-300 hover:border-teal-500/50'
                                      }`}
                                    >
                                      {tp.topicName}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          ))}
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      )}

      {/* STEP 4: 12 Note Types & Admin Templates */}
      {step === 4 && (
        <div className="space-y-5">
          {availableTemplates.length > 0 && (
            <div className="space-y-2">
              <label className="block text-xs font-bold text-slate-300">
                Admin Curated Templates (Quick Apply)
              </label>
              <div className="flex flex-wrap gap-2">
                {availableTemplates.map((tmpl) => (
                  <button
                    key={tmpl.id}
                    type="button"
                    onClick={() => applyTemplate(tmpl.id)}
                    className={`px-3 py-2 rounded-xl text-xs font-semibold border transition ${
                      selectedTemplateId === tmpl.id
                        ? 'bg-indigo-500/20 border-indigo-400 text-indigo-200'
                        : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    {tmpl.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div>
            <h3 className="text-sm font-bold text-white mb-2">Choose Study Note Format (12 Types)</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {NOTE_TYPE_OPTIONS.map((nt) => {
                const active = noteType === nt.id;
                return (
                  <button
                    key={nt.id}
                    type="button"
                    onClick={() => setNoteType(nt.id)}
                    className={`text-left p-3.5 rounded-xl border transition ${
                      active
                        ? 'bg-teal-500/15 border-teal-400 text-white'
                        : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    <div className="text-xs font-bold text-white flex items-center justify-between">
                      <span>{nt.title}</span>
                      {active && <CheckCircle2 className="w-3.5 h-3.5 text-teal-400" />}
                    </div>
                    <p className="text-[11px] text-slate-400 mt-1">{nt.desc}</p>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* STEP 5: 5 Explanation Levels & Topic Adaptive Profile */}
      {step === 5 && (
        <div className="space-y-5">
          <div>
            <h3 className="text-sm font-bold text-white mb-2">5 Explanation Depth Levels</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {EXPLANATION_LEVELS.map((lvl) => {
                const active = explanationLevel === lvl.id;
                return (
                  <button
                    key={lvl.id}
                    type="button"
                    onClick={() => setExplanationLevel(lvl.id)}
                    className={`text-left p-4 rounded-xl border transition ${
                      active
                        ? 'bg-teal-500/15 border-teal-400 text-white'
                        : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold">{lvl.title}</span>
                      {active && <CheckCircle2 className="w-4 h-4 text-teal-400" />}
                    </div>
                    <p className="text-[11px] text-slate-400 mt-1">{lvl.desc}</p>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1.5">
              Topic-Adaptive Structure Profile
            </label>
            <select
              value={adaptiveProfile}
              onChange={(e) => setAdaptiveProfile(e.target.value as AdaptiveTopicProfile)}
              className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-xs text-white"
            >
              {ADAPTIVE_PROFILES.map((ap) => (
                <option key={ap.id} value={ap.id}>
                  {ap.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}

      {/* STEP 6: 13 Additional Study & Exam Options */}
      {step === 6 && (
        <div className="space-y-5">
          <div>
            <h3 className="text-sm font-bold text-white flex items-center gap-2 mb-2">
              <Sliders className="w-4 h-4 text-teal-400" />
              Select Included Components (13 Options)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {ADDITIONAL_OPTIONS_LIST.map((opt) => {
                const checked = additionalOptions[opt.key];
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() =>
                      setAdditionalOptions((prev) => ({ ...prev, [opt.key]: !prev[opt.key] }))
                    }
                    className={`p-3 rounded-xl border text-left text-xs font-semibold flex items-center gap-2.5 transition ${
                      checked
                        ? 'bg-teal-500/15 border-teal-400 text-teal-200'
                        : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <div
                      className={`w-4 h-4 rounded flex items-center justify-center border shrink-0 ${
                        checked ? 'bg-teal-500 border-teal-400 text-slate-950' : 'border-slate-600'
                      }`}
                    >
                      {checked && <Check className="w-3 h-3" />}
                    </div>
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1.5">
              Custom Study Focus / Special Instructions (Optional)
            </label>
            <textarea
              rows={3}
              value={customPromptNotes}
              onChange={(e) => setCustomPromptNotes(e.target.value)}
              placeholder="e.g., Emphasize Indian Pharmacopoeia dissolution limits and include two solved tablet compression force calculations."
              className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
            />
          </div>
        </div>
      )}

      {/* STEP 7: Review Summary & Resumable Generation */}
      {step === 7 && (
        <div className="space-y-4">
          <div className="bg-slate-950 border border-slate-800 rounded-2xl p-5 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div>
              <span className="text-slate-400">Program & Regulation:</span>
              <div className="font-bold text-white mt-0.5">
                {activeCourse?.name} • {activeBoard?.shortCode} ({activeRegulation?.regulationName || 'Standard'})
              </div>
            </div>
            <div>
              <span className="text-slate-400">Subject & Topic:</span>
              <div className="font-bold text-teal-300 mt-0.5">
                {topicMode === 'custom' && customSubjectName ? customSubjectName : activeSubject?.subjectName} —{' '}
                {topicMode === 'custom'
                  ? customTopicName || 'Custom Topic'
                  : selectedTopics.join(', ') || activeUnit?.topics[0]?.topicName}
              </div>
            </div>
            <div>
              <span className="text-slate-400">Note Format & Depth:</span>
              <div className="font-semibold text-white mt-0.5">
                {NOTE_TYPE_OPTIONS.find((n) => n.id === noteType)?.title} •{' '}
                {EXPLANATION_LEVELS.find((e) => e.id === explanationLevel)?.title}
              </div>
            </div>
            <div>
              <span className="text-slate-400">Active Options:</span>
              <div className="font-semibold text-slate-300 mt-0.5">
                {Object.values(additionalOptions).filter(Boolean).length} of 13 modules enabled
              </div>
            </div>
          </div>

          {genError && (
            <div className="p-4 rounded-xl bg-rose-950/60 border border-rose-800/60 text-xs text-rose-200 space-y-3">
              <div className="flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold text-rose-300">AI Generation Interrupted</div>
                  <p className="mt-1">{genError}</p>
                </div>
              </div>

              {activeJob && (
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-rose-800/40">
                  <span className="text-[11px] text-amber-200 font-mono">
                    Preserved {activeJob.completedSections.length}/{activeJob.totalSections} sections ({activeJob.progressPercent}%)
                  </span>
                  <button
                    type="button"
                    onClick={handleResumeJob}
                    disabled={isGenerating}
                    className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Resume Generation from Failed Section
                  </button>
                  {partialNote && (
                    <button
                      type="button"
                      onClick={() => onGenerateComplete(partialNote)}
                      className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-semibold text-xs"
                    >
                      Open Partial Note ({partialNote.sections.length} sections)
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={handleStartGeneration}
            disabled={isGenerating}
            className="w-full py-3.5 rounded-xl bg-teal-500 hover:bg-teal-400 disabled:opacity-60 text-slate-950 font-extrabold text-sm flex items-center justify-center gap-2 shadow-lg transition"
          >
            {isGenerating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Generating Verified Pharmacy Notes Section-by-Section...
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                Generate Real AI Pharmacy Notes & Open Studio
              </>
            )}
          </button>
        </div>
      )}

      {/* Footer Navigation */}
      <div className="flex items-center justify-between pt-4 border-t border-slate-800">
        <button
          type="button"
          onClick={() => setStep((s) => Math.max(1, s - 1))}
          disabled={step === 1 || isGenerating}
          className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-xs font-semibold text-slate-200 flex items-center gap-1.5"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back
        </button>

        {step < 7 && (
          <button
            type="button"
            onClick={() => setStep((s) => Math.min(7, s + 1))}
            className="px-5 py-2 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 text-xs font-bold flex items-center gap-1.5"
          >
            Next Step
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>
  );
};
