import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AcademyProject,
  ResearchStageTutorial,
  AcademicDiscipline,
} from '../../types';
import type {
  AcademyAssessmentAttempt,
  AcademyBookmarkRecord,
  AcademyBootstrapPayload,
  AcademyCategoryId,
  AcademyCertificateRecord,
  AcademyCourse,
  AcademyEnrollmentRecord,
  AcademyLesson,
  AcademyLessonNote,
  AcademyMentorMessage,
  AcademySavedRoadmap,
  AcademyUserProgress,
  ResearchTypeTrack,
} from '../../types/researchAcademy';
import {
  SAMPLE_ACADEMY_PROJECTS,
  RESEARCH_STAGES_TUTORIALS,
} from '../../data/researchAcademyData';
import { researchAcademyService } from '../../services/researchAcademyService';
import { useAuth } from '../../context/AuthContext';
import { ResearchAcademyHome } from './ResearchAcademyHome';
import { CompleteRoadmapView } from './CompleteRoadmapView';
import { ResearchProjectBuilderView } from './ResearchProjectBuilderView';
import { SpecializedRoadmapsView } from './SpecializedRoadmapsView';
import { ResearchCaseStudiesView } from './ResearchCaseStudiesView';
import { PaperDeconstructionView } from './PaperDeconstructionView';
import { MethodologyBuilderView } from './MethodologyBuilderView';
import { ResearchGapFinderView } from './ResearchGapFinderView';
import { ResearchSkillsCenterView } from './ResearchSkillsCenterView';
import { EthicsIntegrityCenterView } from './EthicsIntegrityCenterView';
import { StageTutorialDrawer } from './StageTutorialDrawer';
import { AIResearchMentorModal } from './AIResearchMentorModal';
import { ResearchSunburstChart } from './ResearchSunburstChart';
import { MissingSubsectionsModal } from './MissingSubsectionsModal';
import { AcademyCourseCatalogView } from './AcademyCourseCatalogView';
import { InteractiveCoursePlayer } from './InteractiveCoursePlayer';
import { InteractiveRoadmapBuilderView } from './InteractiveRoadmapBuilderView';
import { InteractiveToolsAndLabsView } from './InteractiveToolsAndLabsView';
import { AcademyAssessmentAndCertificatesView } from './AcademyAssessmentAndCertificatesView';
import { AcademyProgressAnalyticsView } from './AcademyProgressAnalyticsView';
import {
  GraduationCap,
  Compass,
  FolderKanban,
  Layers,
  BookOpen,
  Sliders,
  Search,
  Award,
  ShieldAlert,
  Bot,
  PieChart,
  FlaskConical,
  ClipboardCheck,
  BarChart3,
  FileText,
  Wrench,
  PlayCircle,
  Clock,
  Bookmark,
  RefreshCw,
  AlertTriangle,
  Grid,
  ChevronRight,
  Microscope,
  Dna,
  Atom,
  HeartPulse,
  PenTool,
  FolderGit2,
} from 'lucide-react';

interface ResearchAcademyDashboardProps {
  onNavigateToRxScholarTool?: (toolId: string) => void;
}

const EMPTY_PROGRESS: AcademyUserProgress = {
  userId: 'guest',
  completedLessonIds: [],
  viewedLessonIds: [],
  trackedMinutesByCourse: {},
  completedProjectTrackIds: [],
  updatedAt: '',
};

const SPECIALTY_FILTER_BY_CATEGORY: Partial<Record<AcademyCategoryId, string>> = {
  'explore-courses': 'all',
  'research-methodology': 'Research Methodology & Statistics',
  'pharmaceutical-research': 'Pharmaceutics & Formulation',
  'drug-discovery': 'Drug Discovery & Medicinal Chemistry',
  'formulation-development': 'Pharmaceutics & Formulation',
  nanotechnology: 'Nanotechnology & Cancer Nanomedicine',
  'pharmaceutical-analysis': 'Pharmaceutical Analysis',
  bioinformatics: 'Bioinformatics & Computational',
  'clinical-pharmacology': 'Pharmacology & Toxicology',
  'research-data-analysis': 'Systematic Review & Meta-Analysis',
  'scientific-writing': 'Scientific Writing & Publication',
};

const CATEGORY_ICON_MAP: Record<AcademyCategoryId, React.ComponentType<{ className?: string }>> = {
  'explore-courses': BookOpen,
  'research-roadmaps': Compass,
  'research-methodology': Sliders,
  'pharmaceutical-research': FlaskConical,
  'drug-discovery': Atom,
  'formulation-development': Layers,
  nanotechnology: Microscope,
  'pharmaceutical-analysis': ActivityOrSearchIcon,
  bioinformatics: Dna,
  'clinical-pharmacology': HeartPulse,
  'research-data-analysis': BarChart3,
  'scientific-writing': PenTool,
  'research-tools': Wrench,
  'virtual-research-lab': FlaskConical,
  'project-based-learning': FolderGit2,
  'ai-research-mentor': Bot,
  'assessments-quizzes': ClipboardCheck,
  'my-learning-progress': BarChart3,
  certificates: Award,
  'research-resources': FileText,
};

function ActivityOrSearchIcon({ className }: { className?: string }) {
  return <Search className={className} />;
}

export const ResearchAcademyDashboard: React.FC<ResearchAcademyDashboardProps> = ({
  onNavigateToRxScholarTool,
}) => {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<string>('home');
  const [showDirectory, setShowDirectory] = useState<boolean>(false);

  // Backend-persisted Academy Bootstrap state
  const [bootstrap, setBootstrap] = useState<AcademyBootstrapPayload | null>(null);
  const [loadingBootstrap, setLoadingBootstrap] = useState<boolean>(true);
  const [bootstrapError, setBootstrapError] = useState<string | null>(null);

  // Course Player state
  const [activePlayerCourseId, setActivePlayerCourseId] = useState<string | null>(null);
  const [activePlayerLessonId, setActivePlayerLessonId] = useState<string | undefined>(undefined);
  const [assessmentFocusCourseId, setAssessmentFocusCourseId] = useState<string | undefined>(undefined);

  // Sub-mode toggles inside hybrid sections
  const [roadmapSubMode, setRoadmapSubMode] = useState<'interactive-17' | 'stage-23' | 'disciplines-8'>('interactive-17');
  const [methodologySubMode, setMethodologySubMode] = useState<'builder' | 'courses'>('builder');
  const [projectSubMode, setProjectSubMode] = useState<'tracks' | 'workspace'>('tracks');
  const [writingSubMode, setWritingSubMode] = useState<'deconstruction' | 'courses'>('deconstruction');
  const [labSubMode, setLabSubMode] = useState<'prisma-stats' | '3d-bridge'>('prisma-stats');

  // Legacy Project Builder local state (kept intact for continuity)
  const [projects, setProjects] = useState<AcademyProject[]>(() => {
    const saved = localStorage.getItem('rxscholar_academy_projects');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch {
        // Fallback cleanly
      }
    }
    return SAMPLE_ACADEMY_PROJECTS;
  });
  const [activeProjectId, setActiveProjectId] = useState<string>(
    projects[0]?.id || SAMPLE_ACADEMY_PROJECTS[0].id
  );

  // Modals & Drawers
  const [activeStageForDrawer, setActiveStageForDrawer] = useState<ResearchStageTutorial | null>(null);
  const [isAiMentorOpen, setIsAiMentorOpen] = useState(false);
  const [aiMentorPrompt, setAiMentorPrompt] = useState<string>('');
  const [aiMentorCourseContext, setAiMentorCourseContext] = useState<AcademyCourse | null>(null);
  const [aiMentorLessonContext, setAiMentorLessonContext] = useState<AcademyLesson | null>(null);
  const [selectedTopicForModal, setSelectedTopicForModal] = useState<{
    topicTitle: string;
    subject: string;
  } | null>(null);

  const loadBootstrap = useCallback(async () => {
    setLoadingBootstrap(true);
    setBootstrapError(null);
    try {
      const payload = await researchAcademyService.fetchBootstrap();
      setBootstrap(payload);
    } catch (err: any) {
      setBootstrapError(err?.message || 'Unable to load Research Academy data from backend.');
    } finally {
      setLoadingBootstrap(false);
    }
  }, []);

  useEffect(() => {
    loadBootstrap();
  }, [loadBootstrap]);

  useEffect(() => {
    localStorage.setItem('rxscholar_academy_projects', JSON.stringify(projects));
  }, [projects]);

  const activeProject = projects.find((p) => p.id === activeProjectId) || projects[0];
  const courses = bootstrap?.courses || [];
  const categories = bootstrap?.categories || [];
  const roadmapTemplate = bootstrap?.roadmapTemplate || [];
  const resources = bootstrap?.resources || [];
  const softwareTools = bootstrap?.softwareTools || [];
  const projectTracks = bootstrap?.projectTracks || [];
  const settings = bootstrap?.settings;

  const enrollments: AcademyEnrollmentRecord[] = bootstrap?.userState?.enrollments || [];
  const progress: AcademyUserProgress = bootstrap?.userState?.progress || EMPTY_PROGRESS;
  const bookmarks: AcademyBookmarkRecord[] = bootstrap?.userState?.bookmarks || [];
  const notes: AcademyLessonNote[] = bootstrap?.userState?.notes || [];
  const savedRoadmaps: AcademySavedRoadmap[] = bootstrap?.userState?.savedRoadmaps || [];
  const attempts: AcademyAssessmentAttempt[] = bootstrap?.userState?.assessmentAttempts || [];
  const certificates: AcademyCertificateRecord[] = bootstrap?.userState?.certificates || [];
  const mentorHistory: AcademyMentorMessage[] = bootstrap?.userState?.mentorHistory || [];
  const remainingAiQueries = bootstrap?.userState?.remainingDailyAiQueries ?? 0;

  const activePlayerCourse = useMemo(
    () => courses.find((c) => c.id === activePlayerCourseId) || null,
    [courses, activePlayerCourseId]
  );

  const totalStudyMinutes = useMemo(
    () =>
      Object.values(progress.trackedMinutesByCourse || {}).reduce(
        (acc, val) => acc + (Number(val) || 0),
        0
      ),
    [progress.trackedMinutesByCourse]
  );

  const overallLessonsCount = useMemo(
    () =>
      courses.reduce(
        (acc, c) => acc + c.modules.reduce((mAcc, m) => mAcc + m.lessons.length, 0),
        0
      ),
    [courses]
  );

  const overallProgressPercent = useMemo(() => {
    if (enrollments.length === 0) return 0;
    const enrolledCourses = courses.filter((c) => enrollments.some((e) => e.courseId === c.id));
    const total = enrolledCourses.reduce(
      (sum, c) => sum + c.modules.reduce((mSum, m) => mSum + m.lessons.length, 0),
      0
    );
    if (total === 0) return 0;
    const enrolledLessonIds = new Set(
      enrolledCourses.flatMap((c) => c.modules.flatMap((m) => m.lessons.map((l) => l.id)))
    );
    const done = progress.completedLessonIds.filter((id) => enrolledLessonIds.has(id)).length;
    return Math.min(100, Math.round((done / total) * 100));
  }, [courses, enrollments, progress.completedLessonIds]);

  const recentViewedLessons = useMemo(() => {
    const items: Array<{ course: AcademyCourse; lesson: AcademyLesson }> = [];
    const seen = new Set<string>();
    const ids = [...(progress.viewedLessonIds || [])].reverse();
    for (const lid of ids) {
      if (seen.has(lid)) continue;
      for (const course of courses) {
        for (const mod of course.modules) {
          const found = mod.lessons.find((l) => l.id === lid);
          if (found) {
            seen.add(lid);
            items.push({ course, lesson: found });
            break;
          }
        }
        if (seen.has(lid)) break;
      }
      if (items.length >= 4) break;
    }
    return items;
  }, [courses, progress.viewedLessonIds]);

  const recommendedCourses = useMemo(() => {
    const enrolledSet = new Set(enrollments.map((e) => e.courseId));
    const notEnrolled = courses.filter((c) => !enrolledSet.has(c.id));
    return (notEnrolled.length > 0 ? notEnrolled : courses).slice(0, 3);
  }, [courses, enrollments]);

  // Backend mutations updating bootstrap cleanly
  const handleEnrollCourse = async (courseId: string) => {
    const updatedEnrollments = await researchAcademyService.enrollCourse(courseId);
    setBootstrap((prev) =>
      prev
        ? {
            ...prev,
            userState: {
              ...prev.userState,
              enrollments: updatedEnrollments,
            },
          }
        : prev
    );
  };

  const handleOpenCoursePlayer = async (courseId: string, lessonId?: string) => {
    const isEnrolled = enrollments.some((e) => e.courseId === courseId);
    if (!isEnrolled) {
      try {
        await handleEnrollCourse(courseId);
      } catch {
        // If premium restricted, switch to catalog where upgrade error is clearly shown
        setActiveTab('explore-courses');
        return;
      }
    }
    setActivePlayerCourseId(courseId);
    setActivePlayerLessonId(lessonId);
    setActiveTab('course-player');
  };

  const handleRecordProgress = async (payload: {
    courseId: string;
    lessonId?: string;
    markComplete?: boolean;
    completed?: boolean;
    studyMinutesDelta?: number;
    projectTrackId?: string;
  }) => {
    const updatedProgress = await researchAcademyService.recordProgress(payload);
    setBootstrap((prev) =>
      prev
        ? {
            ...prev,
            userState: {
              ...prev.userState,
              progress: updatedProgress,
            },
          }
        : prev
    );
  };

  const handleSaveNote = async (courseId: string, lessonId: string, content: string) => {
    const updatedNotes = await researchAcademyService.saveLessonNote(courseId, lessonId, content);
    setBootstrap((prev) =>
      prev
        ? {
            ...prev,
            userState: {
              ...prev.userState,
              notes: updatedNotes,
            },
          }
        : prev
    );
  };

  const handleToggleBookmark = async (
    itemType: AcademyBookmarkRecord['itemType'],
    itemId: string,
    title: string,
    subtitle?: string
  ) => {
    const res = await researchAcademyService.toggleBookmark({ itemType, itemId, title, subtitle });
    setBootstrap((prev) =>
      prev
        ? {
            ...prev,
            userState: {
              ...prev.userState,
              bookmarks: res.bookmarks,
            },
          }
        : prev
    );
  };

  const handleSaveRoadmap = async (
    payload: Partial<AcademySavedRoadmap> & { title: string; researchType: ResearchTypeTrack }
  ) => {
    const updated = await researchAcademyService.saveRoadmap(payload);
    setBootstrap((prev) =>
      prev
        ? {
            ...prev,
            userState: {
              ...prev.userState,
              savedRoadmaps: updated,
            },
          }
        : prev
    );
  };

  const handleDeleteRoadmap = async (roadmapId: string) => {
    const updated = await researchAcademyService.deleteRoadmap(roadmapId);
    setBootstrap((prev) =>
      prev
        ? {
            ...prev,
            userState: {
              ...prev.userState,
              savedRoadmaps: updated,
            },
          }
        : prev
    );
  };

  // Legacy Project Builder handlers
  const handleCreateProject = (
    title: string,
    discipline: string,
    level: 'Beginner' | 'Intermediate' | 'Advanced'
  ) => {
    const newProj: AcademyProject = {
      id: `project-${Date.now()}`,
      title,
      discipline: discipline as AcademicDiscipline,
      level,
      currentStage: 'idea',
      completedStages: [],
      stageChecklistProgress: {},
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      fields: {
        title,
        discipline,
        background: '',
        problemStatement: '',
        researchQuestion: '',
        literatureNotes: '',
        researchGap: '',
        hypothesis: '',
        aim: '',
        objectives: [],
        studyDesign: '',
        methodology: '',
        materials: [],
        experimentalDesign: '',
        dataCollectionNotes: '',
        dataAnalysisMethod: '',
        results: '',
        discussion: '',
        conclusion: '',
        limitations: '',
        futureWork: '',
        targetJournals: [],
        references: [],
      },
    };
    setProjects([newProj, ...projects]);
    setActiveProjectId(newProj.id);
    setProjectSubMode('workspace');
    setActiveTab('project-based-learning');
  };

  const handleUpdateProject = (updated: AcademyProject) => {
    setProjects(projects.map((p) => (p.id === updated.id ? updated : p)));
  };

  const handleDeleteProject = (projectId: string) => {
    if (projects.length <= 1) return;
    const filtered = projects.filter((p) => p.id !== projectId);
    setProjects(filtered);
    setActiveProjectId(filtered[0].id);
  };

  const handleToggleCheckItem = (stageId: string, checkId: string) => {
    if (!activeProject) return;
    const key = `${stageId}-${checkId}`;
    const newProgress = {
      ...activeProject.stageChecklistProgress,
      [key]: !activeProject.stageChecklistProgress[key],
    };
    handleUpdateProject({
      ...activeProject,
      stageChecklistProgress: newProgress,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleToggleStageCompletion = (stageId: string) => {
    if (!activeProject) return;
    const isCompleted = activeProject.completedStages.includes(stageId as any);
    const updatedStages = isCompleted
      ? activeProject.completedStages.filter((s) => s !== stageId)
      : [...activeProject.completedStages, stageId as any];
    handleUpdateProject({
      ...activeProject,
      completedStages: updatedStages,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleLoadCaseStudyAsTemplate = (caseStudy: any) => {
    const newProj: AcademyProject = {
      id: `case-proj-${Date.now()}`,
      title: caseStudy.title,
      discipline: caseStudy.discipline,
      level: caseStudy.academicLevel || 'Intermediate',
      currentStage: 'idea',
      completedStages: ['idea', 'problem', 'question', 'literature', 'gap'],
      stageChecklistProgress: {},
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      fields: {
        title: caseStudy.title,
        discipline: caseStudy.discipline,
        background: caseStudy.literatureBackground || caseStudy.abstractSummary || '',
        problemStatement: caseStudy.problem || caseStudy.journey?.problem || '',
        researchQuestion: `How does optimization affect translational efficacy in ${caseStudy.discipline}?`,
        literatureNotes: caseStudy.literatureBackground || caseStudy.journey?.literature || '',
        researchGap: caseStudy.researchGap || caseStudy.journey?.gap || '',
        hypothesis:
          'The investigated formulation/compound demonstrates superior stability and target efficacy compared to conventional approaches.',
        aim: caseStudy.objectiveAndAim || caseStudy.journey?.objective || '',
        objectives: [caseStudy.objectiveAndAim || 'Systematic characterization and validation'],
        studyDesign: caseStudy.methodologyAndDesign || caseStudy.journey?.methodology || '',
        methodology: caseStudy.methodologyAndDesign || caseStudy.journey?.methodology || '',
        materials: ['Primary Active Ingredient', 'Functional Excipients/Reagents', 'Analytical Standards'],
        experimentalDesign: caseStudy.experimentExecution || caseStudy.journey?.experiment || '',
        dataCollectionNotes: caseStudy.dataCollected || caseStudy.journey?.data || '',
        dataAnalysisMethod: caseStudy.analysisAndStats || caseStudy.journey?.analysis || '',
        results: caseStudy.resultsSummary || caseStudy.journey?.results || '',
        discussion: caseStudy.discussionAndMechanisms || caseStudy.journey?.discussion || '',
        conclusion: caseStudy.conclusion || caseStudy.journey?.conclusion || '',
        limitations: caseStudy.limitationsIdentified || caseStudy.journey?.limitations || '',
        futureWork: caseStudy.futureResearchDirections || caseStudy.journey?.futureWork || '',
        targetJournals: [
          caseStudy.citationOrContext || caseStudy.publishedCitation || 'International Journal of Pharmaceutics',
        ],
        references: [caseStudy.citationOrContext || caseStudy.publishedCitation || 'Standard Reference'],
      },
    };
    setProjects([newProj, ...projects]);
    setActiveProjectId(newProj.id);
    setProjectSubMode('workspace');
    setActiveTab('project-based-learning');
  };

  const handleOpenAiMentor = (prompt?: string, course?: AcademyCourse, lesson?: AcademyLesson) => {
    setAiMentorPrompt(prompt || '');
    setAiMentorCourseContext(course || activePlayerCourse || null);
    setAiMentorLessonContext(lesson || null);
    setIsAiMentorOpen(true);
  };

  const handleSelectSection = (tabId: string) => {
    setActiveTab(tabId);
    setShowDirectory(false);
  };

  const primaryTabs = [
    { id: 'home', label: 'Academy Home', icon: GraduationCap },
    { id: 'explore-courses', label: 'Explore Courses', icon: BookOpen },
    { id: 'research-roadmaps', label: 'Roadmaps', icon: Compass },
    { id: 'virtual-research-lab', label: 'Virtual Lab & PRISMA', icon: FlaskConical },
    { id: 'project-based-learning', label: 'Projects', icon: FolderKanban },
    { id: 'assessments-quizzes', label: 'Assessments', icon: ClipboardCheck },
    { id: 'my-learning-progress', label: 'My Progress', icon: BarChart3 },
    { id: 'certificates', label: 'Certificates', icon: Award },
    { id: 'research-resources', label: 'Resources', icon: FileText },
  ];

  const isSpecialtyCatalogTab = (
    tab: string
  ): tab is AcademyCategoryId =>
    [
      'explore-courses',
      'pharmaceutical-research',
      'drug-discovery',
      'formulation-development',
      'nanotechnology',
      'pharmaceutical-analysis',
      'bioinformatics',
      'clinical-pharmacology',
    ].includes(tab);

  const groupedCategories = useMemo(() => {
    const groups: Record<string, typeof categories> = {
      'Core Learning': [],
      'Specialized Academies': [],
      'Applied Workflows': [],
      'Progress & Support': [],
    };
    categories.forEach((cat) => {
      if (groups[cat.group]) groups[cat.group].push(cat);
    });
    return groups;
  }, [categories]);

  const lastVisitedCourse = useMemo(
    () =>
      courses.find((c) => c.id === progress.lastVisitedCourseId) ||
      courses.find((c) => enrollments.some((e) => e.courseId === c.id)) ||
      courses[0],
    [courses, progress.lastVisitedCourseId, enrollments]
  );

  if (settings && settings.academyEnabled === false) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 text-center space-y-3">
          <AlertTriangle className="w-8 h-8 text-amber-500 mx-auto" />
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            Research Academy Temporarily Paused
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            An administrator has disabled access to the Research Academy module for maintenance.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50/50 dark:bg-slate-950 p-3 sm:p-6 space-y-5">
      {/* Top Sticky Navigation Bar */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-2.5 sm:p-3 shadow-xs sticky top-0 z-30 space-y-2.5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 overflow-x-auto custom-scrollbar pb-0.5">
            {primaryTabs.map((tab) => {
              const Icon = tab.icon;
              const isCurrent = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleSelectSection(tab.id)}
                  className={`px-3 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                    isCurrent
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowDirectory((v) => !v)}
              className={`px-3 py-2 rounded-xl text-xs font-bold border transition flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                showDirectory
                  ? 'bg-slate-900 text-white border-slate-900 dark:bg-slate-100 dark:text-slate-900'
                  : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700'
              }`}
            >
              <Grid className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">All 20 Modules</span>
            </button>

            <button
              type="button"
              onClick={() => handleSelectSection('ai-research-mentor')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 shrink-0 transition shadow-xs cursor-pointer ${
                activeTab === 'ai-research-mentor'
                  ? 'bg-purple-700 text-white ring-2 ring-purple-300'
                  : 'bg-purple-600 hover:bg-purple-700 text-white'
              }`}
            >
              <Bot className="w-4 h-4" />
              <span className="hidden sm:inline">AI Mentor</span>
            </button>
          </div>
        </div>

        {/* Expandable 20-Module Academy Directory */}
        {showDirectory && (
          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {Object.entries(groupedCategories).map(([groupTitle, items]) => (
              <div key={groupTitle} className="space-y-1.5">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 px-1">
                  {groupTitle}
                </div>
                <div className="space-y-1">
                  {items.map((cat) => {
                    const Icon = CATEGORY_ICON_MAP[cat.id] || BookOpen;
                    const active = activeTab === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => handleSelectSection(cat.id)}
                        className={`w-full text-left px-2.5 py-2 rounded-xl text-xs flex items-center justify-between gap-2 transition cursor-pointer ${
                          active
                            ? 'bg-blue-600 text-white font-semibold'
                            : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <Icon className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">{cat.title}</span>
                        </span>
                        {cat.badge && (
                          <span
                            className={`text-[10px] font-mono shrink-0 ${
                              active ? 'text-blue-100' : 'text-slate-400'
                            }`}
                          >
                            {cat.badge}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Backend Error Notice */}
      {bootstrapError && (
        <div className="max-w-7xl mx-auto p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs text-rose-700 dark:text-rose-300">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{bootstrapError}</span>
          </div>
          <button
            type="button"
            onClick={loadBootstrap}
            className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold flex items-center gap-1.5 self-start sm:self-auto cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Retry Sync</span>
          </button>
        </div>
      )}

      {/* Main Content Container */}
      <div className="max-w-7xl mx-auto space-y-6">
        {loadingBootstrap && !bootstrap && (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-8 text-center text-xs text-slate-500">
            Loading Research Academy curriculum, roadmaps, and progress...
          </div>
        )}

        {/* HOME: Unified Adaptive Learner Dashboard + Curriculum Directory */}
        {activeTab === 'home' && (
          <div className="space-y-6">
            {/* Hero + Adaptive Telemetry Strip */}
            <div className="bg-slate-900 text-white rounded-2xl border border-slate-800 p-5 sm:p-7 space-y-5">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
                <div className="space-y-2 max-w-2xl">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-sky-400">
                    RxScholar Advanced AI Research Academy
                  </div>
                  <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
                    From First Literature Search to Peer-Reviewed Publication
                  </h1>
                  <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                    Structured pharmacy &amp; life-science research training for D.Pharm, B.Pharm, M.Pharm, Pharm.D, PhD scholars, and independent investigators—backed by verifiable guidelines, interactive PRISMA &amp; biostatistics labs, and Gemini AI mentorship.
                  </p>
                </div>

                {lastVisitedCourse && (
                  <div className="w-full lg:w-80 bg-slate-950/90 border border-slate-800 rounded-2xl p-4 space-y-3 shrink-0">
                    <div className="flex items-center justify-between text-[11px] text-slate-400">
                      <span className="font-semibold uppercase tracking-wider text-emerald-400">
                        {enrollments.length > 0 ? 'Continue Learning' : 'Recommended Start'}
                      </span>
                      <span className="font-mono tabular-nums">{lastVisitedCourse.estimatedHours}h</span>
                    </div>
                    <div className="text-sm font-bold text-white line-clamp-2">
                      {lastVisitedCourse.title}
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        handleOpenCoursePlayer(lastVisitedCourse.id, progress.lastVisitedLessonId)
                      }
                      className="w-full py-2 px-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer"
                    >
                      <PlayCircle className="w-4 h-4" />
                      <span>{enrollments.length > 0 ? 'Resume Lesson Player' : 'Start Level 1 Free'}</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Real Tracked Progress Metrics */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-3 border-t border-slate-800">
                <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800/80">
                  <div className="text-[11px] text-slate-400">Curriculum Progress</div>
                  <div className="text-lg font-bold text-white tabular-nums mt-0.5">
                    {overallProgressPercent}%
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800/80">
                  <div className="text-[11px] text-slate-400">Lessons Completed</div>
                  <div className="text-lg font-bold text-white tabular-nums mt-0.5">
                    {progress.completedLessonIds.length}
                    <span className="text-xs font-normal text-slate-400">/{overallLessonsCount}</span>
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800/80">
                  <div className="text-[11px] text-slate-400">Study Minutes</div>
                  <div className="text-lg font-bold text-white tabular-nums mt-0.5">
                    {totalStudyMinutes}m
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800/80">
                  <div className="text-[11px] text-slate-400">Certificates</div>
                  <div className="text-lg font-bold text-white tabular-nums mt-0.5">
                    {certificates.length}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800/80 col-span-2 sm:col-span-1">
                  <div className="text-[11px] text-slate-400">AI Mentor Quota</div>
                  <div className="text-lg font-bold text-sky-300 tabular-nums mt-0.5">
                    {remainingAiQueries} left today
                  </div>
                </div>
              </div>
            </div>

            {/* 20 Academy Modules Interactive Directory */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">
                    Research Academy Directory (20 Sections)
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Launch courses, specialized pharmaceutical academies, interactive PRISMA &amp; statistics labs, assessments, and certificates.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => handleSelectSection('sunburst')}
                    className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 cursor-pointer"
                  >
                    <PieChart className="w-3.5 h-3.5 text-indigo-500" />
                    <span>Curriculum Sunburst</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSelectSection('case-studies')}
                    className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 cursor-pointer"
                  >
                    <BookOpen className="w-3.5 h-3.5 text-teal-500" />
                    <span>Case Studies</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSelectSection('ethics')}
                    className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 cursor-pointer"
                  >
                    <ShieldAlert className="w-3.5 h-3.5 text-rose-500" />
                    <span>Ethics &amp; Integrity</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {categories.map((cat) => {
                  const Icon = CATEGORY_ICON_MAP[cat.id] || BookOpen;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => handleSelectSection(cat.id)}
                      className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 hover:border-blue-500 dark:hover:border-blue-500 text-left transition flex flex-col justify-between gap-2 group cursor-pointer"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="p-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-blue-600 dark:text-blue-400">
                          <Icon className="w-4 h-4" />
                        </div>
                        {cat.badge && (
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300">
                            {cat.badge}
                          </span>
                        )}
                      </div>
                      <div>
                        <div className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 flex items-center justify-between gap-1">
                          <span className="truncate">{cat.title}</span>
                          <ChevronRight className="w-3.5 h-3.5 shrink-0 opacity-50 group-hover:opacity-100" />
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">
                          {cat.shortDesc}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Adaptive Widgets Row: Recommended Courses + Recent Lessons + Bookmarks + Active Roadmap Goals */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              {/* Recommended Courses */}
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Recommended Courses
                  </h3>
                  <button
                    type="button"
                    onClick={() => handleSelectSection('explore-courses')}
                    className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                  >
                    All {courses.length}
                  </button>
                </div>
                <div className="space-y-2.5">
                  {recommendedCourses.map((course) => (
                    <div
                      key={course.id}
                      className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                        <span className="font-semibold text-blue-600 dark:text-blue-400 truncate">
                          {course.specialtyTrack}
                        </span>
                        <span className="uppercase font-mono">{course.requiredTier}</span>
                      </div>
                      <div className="text-xs font-bold text-slate-900 dark:text-white">
                        {course.title}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleOpenCoursePlayer(course.id)}
                        className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                      >
                        Open Course →
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Recently Viewed Lessons & Quick Bookmarks */}
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <Clock className="w-4 h-4 text-amber-500" />
                    <span>Recently Viewed &amp; Bookmarks</span>
                  </h3>
                  <button
                    type="button"
                    onClick={() => handleSelectSection('my-learning-progress')}
                    className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                  >
                    Full Report
                  </button>
                </div>

                {recentViewedLessons.length === 0 && bookmarks.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400 py-4">
                    Lessons you open and resources you bookmark will appear here for instant resume.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {recentViewedLessons.map(({ course, lesson }) => (
                      <button
                        key={lesson.id}
                        type="button"
                        onClick={() => handleOpenCoursePlayer(course.id, lesson.id)}
                        className="w-full text-left p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 hover:border-blue-500 transition cursor-pointer"
                      >
                        <div className="text-[11px] text-slate-500 truncate">{course.title}</div>
                        <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                          {lesson.title}
                        </div>
                      </button>
                    ))}

                    {bookmarks.slice(0, 2).map((bm) => (
                      <div
                        key={bm.id}
                        className="p-2.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200/70 dark:border-amber-800/40 flex items-center justify-between gap-2 text-xs"
                      >
                        <span className="flex items-center gap-1.5 min-w-0">
                          <Bookmark className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                          <span className="truncate font-medium text-slate-800 dark:text-slate-200">
                            {bm.title}
                          </span>
                        </span>
                        <span className="text-[10px] uppercase text-amber-700 dark:text-amber-300 shrink-0">
                          {bm.itemType}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Quick AI Research Mentor Ask + Active Roadmaps */}
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-4">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <Bot className="w-4 h-4 text-purple-500" />
                    <span>AI Research Mentor Quick Ask</span>
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Get structured guidance from Beginner to PhD level.
                  </p>
                  <div className="mt-3 space-y-1.5">
                    {[
                      'Explain QbD DoE for poorly soluble BCS Class II tablets',
                      'How do I choose between ANOVA and Kruskal-Wallis?',
                      'Outline a PRISMA 2020 systematic review protocol',
                    ].map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        onClick={() => handleOpenAiMentor(prompt)}
                        className="w-full text-left px-3 py-2 rounded-xl bg-purple-50 dark:bg-purple-950/30 hover:bg-purple-100 dark:hover:bg-purple-900/40 text-xs font-medium text-purple-900 dark:text-purple-200 transition cursor-pointer"
                      >
                        “{prompt}”
                      </button>
                    ))}
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
                  <span className="text-slate-500">
                    Saved Roadmaps: <strong className="text-slate-900 dark:text-white">{savedRoadmaps.length}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => handleSelectSection('research-roadmaps')}
                    className="font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                  >
                    Open Roadmap →
                  </button>
                </div>
              </div>
            </div>

            {/* Classic 23-Stage Overview & Active Project Hub */}
            <ResearchAcademyHome
              projects={projects}
              activeProjectId={activeProjectId}
              onNavigateTab={(t) => {
                if (t === 'roadmap') handleSelectSection('research-roadmaps');
                else if (t === 'project-builder') {
                  setProjectSubMode('workspace');
                  handleSelectSection('project-based-learning');
                } else handleSelectSection(t);
              }}
              onSelectStageForTutorial={(stage) => setActiveStageForDrawer(stage)}
              onStartNewProject={() => {
                setProjectSubMode('workspace');
                handleSelectSection('project-based-learning');
              }}
              onOpenAiMentor={(p) => handleOpenAiMentor(p)}
              onNavigateToRxScholarTool={onNavigateToRxScholarTool}
              onSelectTopicForModal={(topic, subj) =>
                setSelectedTopicForModal({ topicTitle: topic, subject: subj })
              }
            />
          </div>
        )}

        {/* COURSE PLAYER */}
        {activeTab === 'course-player' && activePlayerCourse && (
          <InteractiveCoursePlayer
            course={activePlayerCourse}
            initialLessonId={activePlayerLessonId}
            progress={progress}
            bookmarks={bookmarks}
            notes={notes}
            onBackToCatalog={() => setActiveTab('explore-courses')}
            onRecordProgress={handleRecordProgress}
            onSaveNote={handleSaveNote}
            onToggleBookmark={handleToggleBookmark}
            onAskMentorOnLesson={(c, l) =>
              handleOpenAiMentor(`Help me apply "${l.title}" from ${c.title} to my research.`, c, l)
            }
            onOpenWritingStudio={
              onNavigateToRxScholarTool
                ? () => onNavigateToRxScholarTool('writing-studio')
                : undefined
            }
            onOpenCourseAssessment={(cid) => {
              setAssessmentFocusCourseId(cid);
              setActiveTab('assessments-quizzes');
            }}
          />
        )}

        {/* EXPLORE COURSES & SPECIALIZED ACADEMY CATALOGS */}
        {isSpecialtyCatalogTab(activeTab) && (
          <div className="space-y-4">
            {activeTab !== 'explore-courses' && (
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                    Specialized Pharmaceutical Academy
                  </div>
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                    {categories.find((c) => c.id === activeTab)?.title || activeTab}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {categories.find((c) => c.id === activeTab)?.shortDesc}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setActiveTab('specialized-roadmaps')}
                    className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                  >
                    8-Discipline Map
                  </button>
                  {onNavigateToRxScholarTool && (
                    <button
                      type="button"
                      onClick={() => onNavigateToRxScholarTool('3d-lab')}
                      className="px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold cursor-pointer"
                    >
                      Open 3D Equipment Lab
                    </button>
                  )}
                </div>
              </div>
            )}

            <AcademyCourseCatalogView
              key={activeTab}
              courses={courses}
              enrollments={enrollments}
              progress={progress}
              bookmarks={bookmarks}
              initialCategoryFilter={SPECIALTY_FILTER_BY_CATEGORY[activeTab] || 'all'}
              onEnrollCourse={handleEnrollCourse}
              onOpenCoursePlayer={handleOpenCoursePlayer}
              onToggleBookmark={handleToggleBookmark}
            />
          </div>
        )}

        {/* RESEARCH ROADMAPS (17-Step Builder + 23-Stage Map + 8 Disciplines) */}
        {(activeTab === 'research-roadmaps' || activeTab === 'roadmap') && (
          <div className="space-y-4">
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-3 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setRoadmapSubMode('interactive-17')}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer transition ${
                  roadmapSubMode === 'interactive-17'
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                17-Step Adaptive Roadmap Builder
              </button>
              <button
                type="button"
                onClick={() => setRoadmapSubMode('stage-23')}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer transition ${
                  roadmapSubMode === 'stage-23'
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                23-Stage Master Lifecycle
              </button>
              <button
                type="button"
                onClick={() => setRoadmapSubMode('disciplines-8')}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer transition ${
                  roadmapSubMode === 'disciplines-8'
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                8 Pharma Disciplines
              </button>
            </div>

            {roadmapSubMode === 'interactive-17' && (
              <InteractiveRoadmapBuilderView
                templateSteps={roadmapTemplate}
                savedRoadmaps={savedRoadmaps}
                onSaveRoadmap={handleSaveRoadmap}
                onDeleteRoadmap={handleDeleteRoadmap}
                onNavigateTool={(toolId) => {
                  if (toolId === 'gap-finder' || toolId === 'methodology-builder') {
                    setActiveTab(toolId);
                  } else if (onNavigateToRxScholarTool) {
                    onNavigateToRxScholarTool(toolId);
                  }
                }}
              />
            )}

            {roadmapSubMode === 'stage-23' && (
              <CompleteRoadmapView
                activeProject={activeProject}
                onSelectStageForProject={(stId) => {
                  handleUpdateProject({ ...activeProject, currentStage: stId as any });
                  setProjectSubMode('workspace');
                  setActiveTab('project-based-learning');
                }}
                onOpenAiMentor={(p) => handleOpenAiMentor(p)}
                onToggleCheckItem={handleToggleCheckItem}
                onToggleStageCompletion={handleToggleStageCompletion}
              />
            )}

            {roadmapSubMode === 'disciplines-8' && (
              <SpecializedRoadmapsView
                onStartProjectFromTopic={(title, disc, level) =>
                  handleCreateProject(title, disc, level)
                }
                onNavigateToRxScholarTool={onNavigateToRxScholarTool}
              />
            )}
          </div>
        )}

        {/* RESEARCH METHODOLOGY */}
        {activeTab === 'research-methodology' && (
          <div className="space-y-4">
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setMethodologySubMode('builder')}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer transition ${
                    methodologySubMode === 'builder'
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Interactive Methodology Builder
                </button>
                <button
                  type="button"
                  onClick={() => setMethodologySubMode('courses')}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer transition ${
                    methodologySubMode === 'courses'
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Methodology &amp; Biostatistics Courses
                </button>
              </div>
            </div>

            {methodologySubMode === 'builder' ? (
              <MethodologyBuilderView
                onExportToProject={(methodText, studyDesign) => {
                  if (activeProject) {
                    handleUpdateProject({
                      ...activeProject,
                      fields: {
                        ...activeProject.fields,
                        methodology: methodText,
                        studyDesign,
                      },
                    });
                    setProjectSubMode('workspace');
                    setActiveTab('project-based-learning');
                  }
                }}
              />
            ) : (
              <AcademyCourseCatalogView
                key="methodology-courses"
                courses={courses}
                enrollments={enrollments}
                progress={progress}
                bookmarks={bookmarks}
                initialCategoryFilter="Research Methodology & Statistics"
                onEnrollCourse={handleEnrollCourse}
                onOpenCoursePlayer={handleOpenCoursePlayer}
                onToggleBookmark={handleToggleBookmark}
              />
            )}
          </div>
        )}

        {/* VIRTUAL RESEARCH LAB & DATA ANALYSIS (PRISMA + Biostatistics + 3D Lab Bridge) */}
        {(activeTab === 'virtual-research-lab' || activeTab === 'research-data-analysis') && (
          <div className="space-y-4">
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setLabSubMode('prisma-stats')}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                    labSubMode === 'prisma-stats'
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  PRISMA 2020 &amp; Biostatistics Decision Engine
                </button>
                <button
                  type="button"
                  onClick={() => setLabSubMode('3d-bridge')}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                    labSubMode === '3d-bridge'
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Analytical &amp; Formulation Courses
                </button>
              </div>
              {onNavigateToRxScholarTool && (
                <button
                  type="button"
                  onClick={() => onNavigateToRxScholarTool('3d-lab')}
                  className="px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold cursor-pointer self-start sm:self-auto"
                >
                  Launch 3D Equipment Lab →
                </button>
              )}
            </div>

            {labSubMode === 'prisma-stats' ? (
              <InteractiveToolsAndLabsView
                mode="prisma-lab"
                softwareTools={softwareTools}
                projectTracks={projectTracks}
                resources={resources}
                completedProjectTrackIds={progress.completedProjectTrackIds}
                bookmarks={bookmarks}
                onToggleBookmark={handleToggleBookmark}
                onMarkProjectComplete={async (pid) => {
                  await handleRecordProgress({ courseId: '', projectTrackId: pid });
                }}
                onOpenCourse={(cid) => handleOpenCoursePlayer(cid)}
                onNavigateRxScholarTool={onNavigateToRxScholarTool}
              />
            ) : (
              <AcademyCourseCatalogView
                key="lab-courses"
                courses={courses}
                enrollments={enrollments}
                progress={progress}
                bookmarks={bookmarks}
                initialCategoryFilter="Systematic Review & Meta-Analysis"
                onEnrollCourse={handleEnrollCourse}
                onOpenCoursePlayer={handleOpenCoursePlayer}
                onToggleBookmark={handleToggleBookmark}
              />
            )}
          </div>
        )}

        {/* SCIENTIFIC WRITING AND PUBLICATION */}
        {activeTab === 'scientific-writing' && (
          <div className="space-y-4">
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setWritingSubMode('deconstruction')}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                    writingSubMode === 'deconstruction'
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  IMRaD Paper Deconstruction
                </button>
                <button
                  type="button"
                  onClick={() => setWritingSubMode('courses')}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                    writingSubMode === 'courses'
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Scientific Writing &amp; Publication Course
                </button>
              </div>
              {onNavigateToRxScholarTool && (
                <button
                  type="button"
                  onClick={() => onNavigateToRxScholarTool('writing-studio')}
                  className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer self-start sm:self-auto"
                >
                  Open RxScholar Writing Studio →
                </button>
              )}
            </div>

            {writingSubMode === 'deconstruction' ? (
              <PaperDeconstructionView
                onNavigateToResearchPapers={() =>
                  onNavigateToRxScholarTool && onNavigateToRxScholarTool('research')
                }
              />
            ) : (
              <AcademyCourseCatalogView
                key="writing-courses"
                courses={courses}
                enrollments={enrollments}
                progress={progress}
                bookmarks={bookmarks}
                initialCategoryFilter="Scientific Writing & Publication"
                onEnrollCourse={handleEnrollCourse}
                onOpenCoursePlayer={handleOpenCoursePlayer}
                onToggleBookmark={handleToggleBookmark}
              />
            )}
          </div>
        )}

        {/* RESEARCH TOOLS & SOFTWARE */}
        {activeTab === 'research-tools' && (
          <InteractiveToolsAndLabsView
            mode="software-tools"
            softwareTools={softwareTools}
            projectTracks={projectTracks}
            resources={resources}
            completedProjectTrackIds={progress.completedProjectTrackIds}
            bookmarks={bookmarks}
            onToggleBookmark={handleToggleBookmark}
            onMarkProjectComplete={async (pid) => {
              await handleRecordProgress({ courseId: '', projectTrackId: pid });
            }}
            onOpenCourse={(cid) => handleOpenCoursePlayer(cid)}
            onNavigateRxScholarTool={onNavigateToRxScholarTool}
          />
        )}

        {/* PROJECT-BASED LEARNING */}
        {(activeTab === 'project-based-learning' || activeTab === 'project-builder') && (
          <div className="space-y-4">
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-3 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setProjectSubMode('tracks')}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                  projectSubMode === 'tracks'
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                6 Guided Educational Project Tracks
              </button>
              <button
                type="button"
                onClick={() => setProjectSubMode('workspace')}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                  projectSubMode === 'workspace'
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                Personal Thesis &amp; Manuscript Builder
              </button>
            </div>

            {projectSubMode === 'tracks' ? (
              <InteractiveToolsAndLabsView
                mode="project-tracks"
                softwareTools={softwareTools}
                projectTracks={projectTracks}
                resources={resources}
                completedProjectTrackIds={progress.completedProjectTrackIds}
                bookmarks={bookmarks}
                onToggleBookmark={handleToggleBookmark}
                onMarkProjectComplete={async (pid) => {
                  await handleRecordProgress({ courseId: '', projectTrackId: pid });
                }}
                onOpenCourse={(cid) => handleOpenCoursePlayer(cid)}
                onNavigateRxScholarTool={onNavigateToRxScholarTool}
              />
            ) : (
              <ResearchProjectBuilderView
                projects={projects}
                activeProjectId={activeProjectId}
                onSelectProject={setActiveProjectId}
                onCreateProject={handleCreateProject}
                onUpdateProject={handleUpdateProject}
                onDeleteProject={handleDeleteProject}
                onOpenAiMentor={(p) => handleOpenAiMentor(p)}
                onOpenStageTutorial={(st) => setActiveStageForDrawer(st)}
              />
            )}
          </div>
        )}

        {/* EMBEDDED AI RESEARCH MENTOR */}
        {activeTab === 'ai-research-mentor' && (
          <AIResearchMentorModal
            isOpen={true}
            embedded={true}
            activeProject={activeProject}
            currentStage={
              activeStageForDrawer ||
              RESEARCH_STAGES_TUTORIALS.find((s) => s.id === activeProject?.currentStage)
            }
            activeCourse={aiMentorCourseContext || activePlayerCourse || courses[0] || null}
            activeLesson={aiMentorLessonContext}
            initialPrompt={aiMentorPrompt}
            initialHistory={mentorHistory}
            remainingQuota={remainingAiQueries}
            onHistoryUpdated={(history, remaining) => {
              setBootstrap((prev) =>
                prev
                  ? {
                      ...prev,
                      userState: {
                        ...prev.userState,
                        mentorHistory: history,
                        remainingDailyAiQueries: remaining,
                      },
                    }
                  : prev
              );
            }}
          />
        )}

        {/* ASSESSMENTS & QUIZZES */}
        {activeTab === 'assessments-quizzes' && (
          <AcademyAssessmentAndCertificatesView
            mode="assessments"
            courses={courses}
            initialCourseId={assessmentFocusCourseId}
            progress={progress}
            attempts={attempts}
            certificates={certificates}
            defaultRecipientName={user?.displayName || 'Pharmacy Scholar'}
            certificatesEnabled={settings?.certificatesEnabled !== false}
            onAssessmentSubmitted={(_attempt, all) => {
              setBootstrap((prev) =>
                prev
                  ? {
                      ...prev,
                      userState: { ...prev.userState, assessmentAttempts: all },
                    }
                  : prev
              );
            }}
            onCertificateIssued={(cert) => {
              setBootstrap((prev) =>
                prev
                  ? {
                      ...prev,
                      userState: {
                        ...prev.userState,
                        certificates: [
                          cert,
                          ...prev.userState.certificates.filter(
                            (c) => c.certificateId !== cert.certificateId
                          ),
                        ],
                      },
                    }
                  : prev
              );
            }}
          />
        )}

        {/* MY LEARNING PROGRESS */}
        {activeTab === 'my-learning-progress' && (
          <AcademyProgressAnalyticsView
            courses={courses}
            enrollments={enrollments}
            progress={progress}
            bookmarks={bookmarks}
            notes={notes}
            savedRoadmaps={savedRoadmaps}
            attempts={attempts}
            certificates={certificates}
            onOpenCoursePlayer={handleOpenCoursePlayer}
            onToggleBookmark={handleToggleBookmark}
            onNavigateCategory={(cat) => handleSelectSection(cat)}
          />
        )}

        {/* CERTIFICATES & VERIFICATION */}
        {activeTab === 'certificates' && (
          <AcademyAssessmentAndCertificatesView
            mode="certificates"
            courses={courses}
            initialCourseId={assessmentFocusCourseId}
            progress={progress}
            attempts={attempts}
            certificates={certificates}
            defaultRecipientName={user?.displayName || 'Pharmacy Scholar'}
            certificatesEnabled={settings?.certificatesEnabled !== false}
            onAssessmentSubmitted={(_attempt, all) => {
              setBootstrap((prev) =>
                prev
                  ? {
                      ...prev,
                      userState: { ...prev.userState, assessmentAttempts: all },
                    }
                  : prev
              );
            }}
            onCertificateIssued={(cert) => {
              setBootstrap((prev) =>
                prev
                  ? {
                      ...prev,
                      userState: {
                        ...prev.userState,
                        certificates: [
                          cert,
                          ...prev.userState.certificates.filter(
                            (c) => c.certificateId !== cert.certificateId
                          ),
                        ],
                      },
                    }
                  : prev
              );
            }}
          />
        )}

        {/* CENTRALIZED RESEARCH RESOURCES */}
        {activeTab === 'research-resources' && (
          <InteractiveToolsAndLabsView
            mode="resources"
            softwareTools={softwareTools}
            projectTracks={projectTracks}
            resources={resources}
            completedProjectTrackIds={progress.completedProjectTrackIds}
            bookmarks={bookmarks}
            onToggleBookmark={handleToggleBookmark}
            onMarkProjectComplete={async (pid) => {
              await handleRecordProgress({ courseId: '', projectTrackId: pid });
            }}
            onOpenCourse={(cid) => handleOpenCoursePlayer(cid)}
            onNavigateRxScholarTool={onNavigateToRxScholarTool}
          />
        )}

        {/* PRESERVED LEGACY SUB-VIEWS */}
        {activeTab === 'sunburst' && (
          <ResearchSunburstChart
            onSelectTopicNode={(topic, subj) =>
              setSelectedTopicForModal({ topicTitle: topic, subject: subj })
            }
          />
        )}

        {activeTab === 'specialized-roadmaps' && (
          <SpecializedRoadmapsView
            onStartProjectFromTopic={(title, disc, level) => handleCreateProject(title, disc, level)}
            onNavigateToRxScholarTool={onNavigateToRxScholarTool}
          />
        )}

        {activeTab === 'case-studies' && (
          <ResearchCaseStudiesView onLoadAsProjectTemplate={handleLoadCaseStudyAsTemplate} />
        )}

        {activeTab === 'paper-deconstruction' && (
          <PaperDeconstructionView
            onNavigateToResearchPapers={() =>
              onNavigateToRxScholarTool && onNavigateToRxScholarTool('research')
            }
          />
        )}

        {activeTab === 'methodology-builder' && (
          <MethodologyBuilderView
            onExportToProject={(methodText, studyDesign) => {
              if (activeProject) {
                handleUpdateProject({
                  ...activeProject,
                  fields: {
                    ...activeProject.fields,
                    methodology: methodText,
                    studyDesign,
                  },
                });
                setProjectSubMode('workspace');
                setActiveTab('project-based-learning');
              }
            }}
          />
        )}

        {activeTab === 'gap-finder' && (
          <ResearchGapFinderView
            onExportGapToProject={(gapText) => {
              if (activeProject) {
                handleUpdateProject({
                  ...activeProject,
                  fields: {
                    ...activeProject.fields,
                    researchGap: gapText,
                  },
                });
                setProjectSubMode('workspace');
                setActiveTab('project-based-learning');
              }
            }}
          />
        )}

        {activeTab === 'skills' && <ResearchSkillsCenterView />}

        {activeTab === 'ethics' && <EthicsIntegrityCenterView />}
      </div>

      {/* Global Stage Tutorial Drawer */}
      <StageTutorialDrawer
        stage={activeStageForDrawer}
        activeProject={activeProject}
        onClose={() => setActiveStageForDrawer(null)}
        onToggleCheckItem={handleToggleCheckItem}
        onJumpToProjectStage={(stId) => {
          if (activeProject) {
            handleUpdateProject({ ...activeProject, currentStage: stId as any });
          }
          setProjectSubMode('workspace');
          setActiveTab('project-based-learning');
        }}
        onOpenAiMentor={(p) => handleOpenAiMentor(p)}
        onToggleStageCompletion={handleToggleStageCompletion}
      />

      {/* Global AI Research Mentor Modal (for lesson/stage quick questions) */}
      <AIResearchMentorModal
        isOpen={isAiMentorOpen}
        onClose={() => setIsAiMentorOpen(false)}
        activeProject={activeProject}
        currentStage={
          activeStageForDrawer ||
          RESEARCH_STAGES_TUTORIALS.find((s) => s.id === activeProject?.currentStage)
        }
        activeCourse={aiMentorCourseContext}
        activeLesson={aiMentorLessonContext}
        initialPrompt={aiMentorPrompt}
        initialHistory={mentorHistory}
        remainingQuota={remainingAiQueries}
        onHistoryUpdated={(history, remaining) => {
          setBootstrap((prev) =>
            prev
              ? {
                  ...prev,
                  userState: {
                    ...prev.userState,
                    mentorHistory: history,
                    remainingDailyAiQueries: remaining,
                  },
                }
              : prev
          );
        }}
      />

      {/* Detailed Content Missing Sub-sections Modal for D3 Sunburst Segment Click */}
      {selectedTopicForModal && (
        <MissingSubsectionsModal
          topicTitle={selectedTopicForModal.topicTitle}
          subject={selectedTopicForModal.subject}
          onClose={() => setSelectedTopicForModal(null)}
          onOpenInNotes={() => {
            setSelectedTopicForModal(null);
            if (onNavigateToRxScholarTool) {
              onNavigateToRxScholarTool('notes');
            }
          }}
        />
      )}
    </div>
  );
};
