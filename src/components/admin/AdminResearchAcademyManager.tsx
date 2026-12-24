import React, { useCallback, useEffect, useState } from 'react';
import { researchAcademyService } from '../../services/researchAcademyService';
import type {
  AcademyAIDraftJob,
  AcademyAcademicLevel,
  AcademyAuditLog,
  AcademyCertificateRecord,
  AcademyCourse,
  AcademyCourseStatus,
  AcademyMembershipTier,
  AcademyResourceItem,
  AcademySettings,
} from '../../types/researchAcademy';
import { ACADEMY_LEVEL_META } from '../../data/researchAcademyCatalog';
import {
  Activity,
  AlertTriangle,
  Award,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Edit3,
  FileText,
  GraduationCap,
  Plus,
  RefreshCw,
  Save,
  Settings,
  ShieldCheck,
  Sparkles,
  Trash2,
  XCircle,
} from 'lucide-react';

interface AdminResearchAcademyManagerProps {
  onStatusMessage?: (msg: string) => void;
}

type AcademyAdminTab = 'courses' | 'ai-drafts' | 'resources' | 'settings' | 'analytics';

const SPECIALTY_OPTIONS: AcademyCourse['specialtyTrack'][] = [
  'Pharmaceutics & Formulation',
  'Pharmaceutical Analysis',
  'Pharmacology & Toxicology',
  'Pharmacognosy & Natural Products',
  'Biotechnology',
  'Drug Discovery & Medicinal Chemistry',
  'Nanotechnology & Cancer Nanomedicine',
  'Bioinformatics & Computational',
  'Research Methodology & Statistics',
  'Systematic Review & Meta-Analysis',
  'Scientific Writing & Publication',
];

const LEVEL_OPTIONS: AcademyAcademicLevel[] = [
  'level-1-fundamentals',
  'level-2-design-methodology',
  'level-3-pharmaceutical-core',
  'level-4-computational-data',
  'level-5-advanced-professional',
];

export const AdminResearchAcademyManager: React.FC<AdminResearchAcademyManagerProps> = ({
  onStatusMessage,
}) => {
  const [subTab, setSubTab] = useState<AcademyAdminTab>('courses');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [courses, setCourses] = useState<AcademyCourse[]>([]);
  const [resources, setResources] = useState<AcademyResourceItem[]>([]);
  const [settings, setSettings] = useState<AcademySettings | null>(null);
  const [aiDrafts, setAiDrafts] = useState<AcademyAIDraftJob[]>([]);
  const [auditLogs, setAuditLogs] = useState<AcademyAuditLog[]>([]);
  const [certificates, setCertificates] = useState<AcademyCertificateRecord[]>([]);
  const [analytics, setAnalytics] = useState<Record<string, number>>({});

  // Course Editor State
  const [editingCourse, setEditingCourse] = useState<Partial<AcademyCourse> | null>(null);
  const [expandedCourseId, setExpandedCourseId] = useState<string | null>(null);
  const [savingCourse, setSavingCourse] = useState(false);

  // AI Draft Generator State
  const [draftType, setDraftType] = useState<AcademyAIDraftJob['draftType']>('course-outline');
  const [draftTopic, setDraftTopic] = useState('');
  const [draftSpecialty, setDraftSpecialty] = useState<string>('Pharmaceutics & Formulation');
  const [draftLevel, setDraftLevel] = useState<AcademyAcademicLevel>('level-3-pharmaceutical-core');
  const [generatingDraft, setGeneratingDraft] = useState(false);

  // Resource Editor State
  const [editingResource, setEditingResource] = useState<Partial<AcademyResourceItem> | null>(null);
  const [savingResource, setSavingResource] = useState(false);

  // Settings Save State
  const [savingSettings, setSavingSettings] = useState(false);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await researchAcademyService.fetchAdminOverview();
      setCourses(data.courses || []);
      setResources(data.resources || []);
      setSettings(data.settings);
      setAiDrafts(data.aiDrafts || []);
      setAuditLogs(data.auditLogs || []);
      setCertificates(data.certificates || []);
      setAnalytics(data.analytics || {});
    } catch (err: any) {
      setError(err?.message || 'Unable to load Research Academy Admin data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const notify = (msg: string) => {
    if (onStatusMessage) onStatusMessage(msg);
  };

  // ---------------- COURSE CMS HANDLERS ----------------
  const handleStartNewCourse = () => {
    setEditingCourse({
      title: '',
      subtitle: '',
      category: 'pharmaceutical-research',
      specialtyTrack: 'Pharmaceutics & Formulation',
      level: 'level-3-pharmaceutical-core',
      requiredTier: 'free',
      status: 'draft',
      estimatedHours: 6,
      passingScorePercent: 70,
      requiredCompletionPercent: 100,
      certificateEnabled: true,
      targetAudiences: ['B.Pharm', 'M.Pharm'],
      tags: ['Research Academy'],
    });
  };

  const handleSaveCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCourse?.title?.trim()) return;
    setSavingCourse(true);
    setError(null);
    try {
      await researchAcademyService.saveAdminCourse(editingCourse);
      setEditingCourse(null);
      notify('Research Academy course saved.');
      await loadOverview();
    } catch (err: any) {
      setError(err?.message || 'Failed to save course.');
    } finally {
      setSavingCourse(false);
    }
  };

  const handleDeleteCourse = async (courseId: string, title: string) => {
    setError(null);
    try {
      await researchAcademyService.deleteAdminCourse(courseId);
      notify(`Deleted course "${title}".`);
      await loadOverview();
    } catch (err: any) {
      setError(err?.message || 'Failed to delete course.');
    }
  };

  const handleToggleCourseStatus = async (course: AcademyCourse) => {
    const nextStatus: AcademyCourseStatus =
      course.status === 'published' ? 'draft' : 'published';
    try {
      await researchAcademyService.saveAdminCourse({
        ...course,
        status: nextStatus,
      });
      notify(`Updated "${course.title}" status to ${nextStatus}.`);
      await loadOverview();
    } catch (err: any) {
      setError(err?.message || 'Unable to update course status.');
    }
  };

  // ---------------- AI DRAFT GENERATOR HANDLERS ----------------
  const handleGenerateDraft = async (e: React.FormEvent) => {
    e.preventDefault();
    if (draftTopic.trim().length < 3) return;
    setGeneratingDraft(true);
    setError(null);
    try {
      await researchAcademyService.generateAdminDraft({
        draftType,
        topic: draftTopic.trim(),
        specialty: draftSpecialty,
        level: draftLevel,
      });
      setDraftTopic('');
      notify('AI curriculum draft created in Review Queue (status: draft).');
      await loadOverview();
    } catch (err: any) {
      setError(err?.message || 'AI draft generation failed. Verify Gemini API configuration.');
    } finally {
      setGeneratingDraft(false);
    }
  };

  const handleReviewDraft = async (draftId: string, decision: 'approved' | 'rejected') => {
    setError(null);
    try {
      await researchAcademyService.reviewAdminDraft(draftId, decision);
      notify(`Draft ${decision}.`);
      await loadOverview();
    } catch (err: any) {
      setError(err?.message || 'Failed to update draft decision.');
    }
  };

  const handleImportDraftAsCourse = async (draft: AcademyAIDraftJob) => {
    setError(null);
    const content = draft.generatedContent || {};
    const title = String(content.title || draft.topic || 'Draft Academy Course').slice(0, 200);
    const subtitle = String(
      content.subtitle || `Generated educational curriculum draft for ${draft.specialty}`
    ).slice(0, 300);

    try {
      await researchAcademyService.saveAdminCourse({
        title,
        subtitle,
        category: 'explore-courses',
        specialtyTrack: SPECIALTY_OPTIONS.includes(draft.specialty as any)
          ? (draft.specialty as AcademyCourse['specialtyTrack'])
          : 'Pharmaceutics & Formulation',
        level: draft.level,
        requiredTier: 'free',
        status: 'draft',
        learningOutcomes: Array.isArray(content.learningOutcomes)
          ? (content.learningOutcomes as string[])
          : [],
        estimatedHours: 6,
        passingScorePercent: 70,
        requiredCompletionPercent: 100,
        certificateEnabled: true,
      });
      notify(`Imported "${title}" as an editable draft course.`);
      setSubTab('courses');
      await loadOverview();
    } catch (err: any) {
      setError(err?.message || 'Failed to import approved draft into Course CMS.');
    }
  };

  // ---------------- RESOURCE CMS HANDLERS ----------------
  const handleSaveResource = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingResource?.title?.trim()) return;
    setSavingResource(true);
    setError(null);
    try {
      await researchAcademyService.saveAdminResource(editingResource);
      setEditingResource(null);
      notify('Academy research resource saved.');
      await loadOverview();
    } catch (err: any) {
      setError(err?.message || 'Failed to save resource.');
    } finally {
      setSavingResource(false);
    }
  };

  // ---------------- SETTINGS HANDLERS ----------------
  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    setSavingSettings(true);
    setError(null);
    try {
      const updated = await researchAcademyService.updateAdminSettings(settings);
      setSettings(updated);
      notify('Research Academy platform & AI Mentor settings saved.');
      await loadOverview();
    } catch (err: any) {
      setError(err?.message || 'Failed to save Academy settings.');
    } finally {
      setSavingSettings(false);
    }
  };

  return (
    <div className="space-y-5 text-slate-100">
      {/* Header & Sub-Tabs */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <GraduationCap className="w-5 h-5 text-sky-400" />
              <span>Research Academy Management &amp; Curriculum CMS</span>
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Manage courses, AI curriculum drafts (draft-first approval), downloadable protocols, AI mentor prompts/quotas, and learner telemetry.
            </p>
          </div>
          <button
            type="button"
            onClick={loadOverview}
            disabled={loading}
            className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 flex items-center gap-1.5 self-start sm:self-auto cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>

        <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-800">
          {(
            [
              { id: 'courses', label: `Courses CMS (${courses.length})`, icon: BookOpen },
              { id: 'ai-drafts', label: `AI Draft Queue (${aiDrafts.length})`, icon: Sparkles },
              { id: 'resources', label: `Resources (${resources.length})`, icon: FileText },
              { id: 'settings', label: 'AI & Platform Settings', icon: Settings },
              { id: 'analytics', label: 'Analytics & Audit Logs', icon: Activity },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            const active = subTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer ${
                  active
                    ? 'bg-sky-600 text-white'
                    : 'bg-slate-950 text-slate-400 hover:text-white border border-slate-800'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-rose-950/60 border border-rose-700/60 text-rose-300 text-xs flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* TAB 1: COURSES CMS */}
      {subTab === 'courses' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white">
              Academy Course Catalog ({courses.length})
            </h3>
            <button
              type="button"
              onClick={handleStartNewCourse}
              className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Create Course</span>
            </button>
          </div>

          {editingCourse && (
            <form
              onSubmit={handleSaveCourse}
              className="bg-slate-900 border border-sky-700/50 rounded-2xl p-5 space-y-4 text-xs"
            >
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <h4 className="text-sm font-bold text-white">
                  {editingCourse.id ? `Edit Course: ${editingCourse.title}` : 'New Research Academy Course'}
                </h4>
                <button
                  type="button"
                  onClick={() => setEditingCourse(null)}
                  className="text-slate-400 hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">Course Title *</label>
                  <input
                    type="text"
                    required
                    value={editingCourse.title || ''}
                    onChange={(e) => setEditingCourse({ ...editingCourse, title: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
                    placeholder="e.g., Quantitative Structure-Activity Relationships (QSAR)"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">Specialty Track</label>
                  <select
                    value={editingCourse.specialtyTrack || 'Pharmaceutics & Formulation'}
                    onChange={(e) =>
                      setEditingCourse({
                        ...editingCourse,
                        specialtyTrack: e.target.value as AcademyCourse['specialtyTrack'],
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
                  >
                    {SPECIALTY_OPTIONS.map((sp) => (
                      <option key={sp} value={sp}>
                        {sp}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="md:col-span-2">
                  <label className="block font-semibold text-slate-300 mb-1">Subtitle</label>
                  <input
                    type="text"
                    value={editingCourse.subtitle || ''}
                    onChange={(e) => setEditingCourse({ ...editingCourse, subtitle: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
                    placeholder="Brief academic overview of outcomes and skills"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-300 mb-1">Academic Level</label>
                  <select
                    value={editingCourse.level || 'level-3-pharmaceutical-core'}
                    onChange={(e) =>
                      setEditingCourse({
                        ...editingCourse,
                        level: e.target.value as AcademyAcademicLevel,
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
                  >
                    {LEVEL_OPTIONS.map((lvl) => (
                      <option key={lvl} value={lvl}>
                        {ACADEMY_LEVEL_META[lvl].label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-300 mb-1">Membership Tier</label>
                    <select
                      value={editingCourse.requiredTier || 'free'}
                      onChange={(e) =>
                        setEditingCourse({
                          ...editingCourse,
                          requiredTier: e.target.value as AcademyMembershipTier,
                        })
                      }
                      className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
                    >
                      <option value="free">Free</option>
                      <option value="premium">Premium</option>
                      <option value="research">Research</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-300 mb-1">Status</label>
                    <select
                      value={editingCourse.status || 'draft'}
                      onChange={(e) =>
                        setEditingCourse({
                          ...editingCourse,
                          status: e.target.value as AcademyCourseStatus,
                        })
                      }
                      className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
                    >
                      <option value="draft">Draft</option>
                      <option value="published">Published</option>
                      <option value="archived">Archived</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block font-semibold text-slate-300 mb-1">Hours</label>
                    <input
                      type="number"
                      min={1}
                      value={editingCourse.estimatedHours ?? 6}
                      onChange={(e) =>
                        setEditingCourse({ ...editingCourse, estimatedHours: Number(e.target.value) })
                      }
                      className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-300 mb-1">Pass %</label>
                    <input
                      type="number"
                      min={40}
                      max={100}
                      value={editingCourse.passingScorePercent ?? 70}
                      onChange={(e) =>
                        setEditingCourse({
                          ...editingCourse,
                          passingScorePercent: Number(e.target.value),
                        })
                      }
                      className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-300 mb-1">Min Lessons %</label>
                    <input
                      type="number"
                      min={10}
                      max={100}
                      value={editingCourse.requiredCompletionPercent ?? 100}
                      onChange={(e) =>
                        setEditingCourse({
                          ...editingCourse,
                          requiredCompletionPercent: Number(e.target.value),
                        })
                      }
                      className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
                    />
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-5">
                  <input
                    id="cert-enabled-chk"
                    type="checkbox"
                    checked={editingCourse.certificateEnabled !== false}
                    onChange={(e) =>
                      setEditingCourse({ ...editingCourse, certificateEnabled: e.target.checked })
                    }
                    className="rounded border-slate-700"
                  />
                  <label htmlFor="cert-enabled-chk" className="text-slate-200 font-medium">
                    Issue verifiable certificate upon passing
                  </label>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
                <button
                  type="submit"
                  disabled={savingCourse}
                  className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{savingCourse ? 'Saving...' : 'Save Course'}</span>
                </button>
              </div>
            </form>
          )}

          <div className="space-y-3">
            {courses.map((course) => {
              const expanded = expandedCourseId === course.id;
              const lessonCount = course.modules.reduce((s, m) => s + m.lessons.length, 0);
              return (
                <div
                  key={course.id}
                  className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3"
                >
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-[11px]">
                        <span
                          className={`px-2 py-0.5 rounded-md font-semibold uppercase ${
                            course.status === 'published'
                              ? 'bg-emerald-950 text-emerald-300 border border-emerald-800'
                              : course.status === 'draft'
                              ? 'bg-amber-950 text-amber-300 border border-amber-800'
                              : 'bg-slate-800 text-slate-400'
                          }`}
                        >
                          {course.status}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-slate-800 text-sky-300 font-semibold uppercase">
                          {course.requiredTier}
                        </span>
                        <span className="text-slate-400">{course.specialtyTrack}</span>
                        <span className="text-slate-500">·</span>
                        <span className="text-slate-400 tabular-nums">
                          {course.modules.length} modules · {lessonCount} lessons · Pass {course.passingScorePercent}%
                        </span>
                      </div>
                      <h4 className="text-sm font-bold text-white">{course.title}</h4>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleToggleCourseStatus(course)}
                        className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 cursor-pointer"
                      >
                        {course.status === 'published' ? 'Unpublish' : 'Publish'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingCourse(course)}
                        className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-sky-300 flex items-center gap-1 cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setExpandedCourseId(expanded ? null : course.id)}
                        className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-300 flex items-center gap-1 cursor-pointer"
                      >
                        {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                        <span>Syllabus</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteCourse(course.id, course.title)}
                        className="p-1.5 rounded-lg bg-rose-950/60 hover:bg-rose-900/60 text-rose-300 cursor-pointer"
                        title="Delete course"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {expanded && (
                    <div className="pt-3 border-t border-slate-800 space-y-2 text-xs">
                      <p className="text-slate-400">{course.subtitle}</p>
                      {course.modules.length === 0 ? (
                        <p className="text-slate-500 italic">No modules attached yet.</p>
                      ) : (
                        course.modules.map((mod) => (
                          <div
                            key={mod.id}
                            className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-1.5"
                          >
                            <div className="font-semibold text-slate-200">{mod.title}</div>
                            <ul className="space-y-1 text-slate-400 pl-3">
                              {mod.lessons.map((les) => (
                                <li key={les.id} className="flex items-center justify-between">
                                  <span>• {les.title}</span>
                                  <span className="font-mono text-[11px] text-slate-500">
                                    {les.durationMinutes}m · {les.quizQuestions.length} Qs
                                  </span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 2: AI DRAFT GENERATOR & REVIEW QUEUE */}
      {subTab === 'ai-drafts' && (
        <div className="space-y-5">
          <form
            onSubmit={handleGenerateDraft}
            className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4 text-xs"
          >
            <div>
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-purple-400" />
                <span>Gemini Curriculum Draft Generator (Saved as Draft for Review)</span>
              </h3>
              <p className="text-slate-400 mt-0.5">
                All AI-generated outlines, tutorials, MCQs, and viva prompts require explicit human approval before publishing.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <div>
                <label className="block font-semibold text-slate-300 mb-1">Draft Type</label>
                <select
                  value={draftType}
                  onChange={(e) => setDraftType(e.target.value as AcademyAIDraftJob['draftType'])}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
                >
                  <option value="course-outline">Course Outline</option>
                  <option value="lesson-draft">Lesson Draft</option>
                  <option value="practical-tutorial">Practical Tutorial</option>
                  <option value="mcq-set">MCQ Assessment Set</option>
                  <option value="viva-questions">Viva / Defense Questions</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-300 mb-1">Specialty</label>
                <select
                  value={draftSpecialty}
                  onChange={(e) => setDraftSpecialty(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
                >
                  {SPECIALTY_OPTIONS.map((sp) => (
                    <option key={sp} value={sp}>
                      {sp}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-300 mb-1">Target Level</label>
                <select
                  value={draftLevel}
                  onChange={(e) => setDraftLevel(e.target.value as AcademyAcademicLevel)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
                >
                  {LEVEL_OPTIONS.map((lvl) => (
                    <option key={lvl} value={lvl}>
                      {ACADEMY_LEVEL_META[lvl].shortLabel}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-300 mb-1">Topic *</label>
                <input
                  type="text"
                  required
                  value={draftTopic}
                  onChange={(e) => setDraftTopic(e.target.value)}
                  placeholder="e.g., ICH Q2(R2) HPLC Linearity Validation"
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={generatingDraft || draftTopic.trim().length < 3}
                className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{generatingDraft ? 'Generating via Gemini...' : 'Generate Draft'}</span>
              </button>
            </div>
          </form>

          <div className="space-y-3">
            {aiDrafts.length === 0 ? (
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 text-center text-xs text-slate-400">
                No AI curriculum drafts queued yet. Generate one above.
              </div>
            ) : (
              aiDrafts.map((draft) => (
                <div
                  key={draft.id}
                  className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3 text-xs"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2 text-[11px]">
                        <span
                          className={`px-2 py-0.5 rounded-md font-semibold uppercase ${
                            draft.status === 'approved'
                              ? 'bg-emerald-950 text-emerald-300 border border-emerald-800'
                              : draft.status === 'rejected'
                              ? 'bg-rose-950 text-rose-300 border border-rose-800'
                              : 'bg-amber-950 text-amber-300 border border-amber-800'
                          }`}
                        >
                          {draft.status}
                        </span>
                        <span className="text-slate-400 uppercase font-mono">{draft.draftType}</span>
                        <span className="text-slate-400">{draft.specialty}</span>
                      </div>
                      <h4 className="text-sm font-bold text-white mt-1">{draft.topic}</h4>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {draft.status === 'draft' && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleReviewDraft(draft.id, 'approved')}
                            className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold flex items-center gap-1 cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Approve</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleReviewDraft(draft.id, 'rejected')}
                            className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-semibold flex items-center gap-1 cursor-pointer"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            <span>Reject</span>
                          </button>
                        </>
                      )}
                      {draft.status === 'approved' && (
                        <button
                          type="button"
                          onClick={() => handleImportDraftAsCourse(draft)}
                          className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-semibold cursor-pointer"
                        >
                          Import as Draft Course
                        </button>
                      )}
                    </div>
                  </div>

                  <pre className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-[11px] text-slate-300 overflow-x-auto max-h-56">
                    {JSON.stringify(draft.generatedContent, null, 2)}
                  </pre>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 3: RESOURCES CMS */}
      {subTab === 'resources' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white">
              Protocol Checklists, Guidelines &amp; Templates ({resources.length})
            </h3>
            <button
              type="button"
              onClick={() =>
                setEditingResource({
                  title: '',
                  category: 'Protocol Checklist',
                  specialty: 'Pharmaceutics & Formulation',
                  description: '',
                  attribution: 'RxScholar Research Academy Curriculum',
                  downloadableMarkdown: '# Protocol Checklist\n\n- [ ] Verify calibration',
                  tier: 'free',
                  isEnabled: true,
                })
              }
              className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add Resource</span>
            </button>
          </div>

          {editingResource && (
            <form
              onSubmit={handleSaveResource}
              className="bg-slate-900 border border-sky-700/50 rounded-2xl p-5 space-y-3 text-xs"
            >
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">Title *</label>
                  <input
                    type="text"
                    required
                    value={editingResource.title || ''}
                    onChange={(e) =>
                      setEditingResource({ ...editingResource, title: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">Category</label>
                  <select
                    value={editingResource.category || 'Protocol Checklist'}
                    onChange={(e) =>
                      setEditingResource({
                        ...editingResource,
                        category: e.target.value as AcademyResourceItem['category'],
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
                  >
                    <option value="Protocol Checklist">Protocol Checklist</option>
                    <option value="Reporting Guideline">Reporting Guideline</option>
                    <option value="Statistical Decision Guide">Statistical Decision Guide</option>
                    <option value="Publication Template">Publication Template</option>
                    <option value="Reference Guide">Reference Guide</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">Attribution</label>
                  <input
                    type="text"
                    value={editingResource.attribution || ''}
                    onChange={(e) =>
                      setEditingResource({ ...editingResource, attribution: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">Official URL (Optional)</label>
                  <input
                    type="url"
                    value={editingResource.officialUrl || ''}
                    onChange={(e) =>
                      setEditingResource({ ...editingResource, officialUrl: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block font-semibold text-slate-300 mb-1">Downloadable Markdown Content</label>
                  <textarea
                    rows={5}
                    value={editingResource.downloadableMarkdown || ''}
                    onChange={(e) =>
                      setEditingResource({
                        ...editingResource,
                        downloadableMarkdown: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white font-mono"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingResource(null)}
                  className="px-3 py-1.5 rounded-lg bg-slate-800 text-slate-300 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingResource}
                  className="px-4 py-1.5 rounded-lg bg-sky-600 text-white font-semibold cursor-pointer"
                >
                  {savingResource ? 'Saving...' : 'Save Resource'}
                </button>
              </div>
            </form>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {resources.map((res) => (
              <div
                key={res.id}
                className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex items-start justify-between gap-3 text-xs"
              >
                <div>
                  <div className="text-[11px] font-semibold text-sky-400">
                    {res.category} · {res.tier.toUpperCase()}
                  </div>
                  <div className="text-sm font-bold text-white mt-0.5">{res.title}</div>
                  <p className="text-slate-400 mt-1 line-clamp-2">{res.description}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingResource(res)}
                  className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-sky-300 font-semibold shrink-0 cursor-pointer"
                >
                  Edit
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: AI MENTOR & PLATFORM SETTINGS */}
      {subTab === 'settings' && settings && (
        <form
          onSubmit={handleSaveSettings}
          className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-5 text-xs"
        >
          <h3 className="text-sm font-bold text-white">
            Research Academy Platform &amp; AI Mentor Controls
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.academyEnabled}
                onChange={(e) => setSettings({ ...settings, academyEnabled: e.target.checked })}
              />
              <span>Research Academy Enabled</span>
            </label>
            <label className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.aiMentorEnabled}
                onChange={(e) => setSettings({ ...settings, aiMentorEnabled: e.target.checked })}
              />
              <span>AI Research Mentor Enabled</span>
            </label>
            <label className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.certificatesEnabled}
                onChange={(e) =>
                  setSettings({ ...settings, certificatesEnabled: e.target.checked })
                }
              />
              <span>Certificate Issuance Enabled</span>
            </label>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <div>
              <label className="block font-semibold text-slate-300 mb-1">Default Gemini Model</label>
              <input
                type="text"
                value={settings.defaultAiModel}
                onChange={(e) => setSettings({ ...settings, defaultAiModel: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-300 mb-1">Free Daily AI Quota</label>
              <input
                type="number"
                min={0}
                value={settings.dailyAiQuotaByTier.free}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    dailyAiQuotaByTier: {
                      ...settings.dailyAiQuotaByTier,
                      free: Number(e.target.value),
                    },
                  })
                }
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-300 mb-1">Premium Daily AI Quota</label>
              <input
                type="number"
                min={0}
                value={settings.dailyAiQuotaByTier.premium}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    dailyAiQuotaByTier: {
                      ...settings.dailyAiQuotaByTier,
                      premium: Number(e.target.value),
                    },
                  })
                }
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-300 mb-1">Research Tier AI Quota</label>
              <input
                type="number"
                min={0}
                value={settings.dailyAiQuotaByTier.research}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    dailyAiQuotaByTier: {
                      ...settings.dailyAiQuotaByTier,
                      research: Number(e.target.value),
                    },
                  })
                }
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-300 mb-1">
              Mentor Scientific System Prompt
            </label>
            <textarea
              rows={4}
              value={settings.mentorSystemPrompt}
              onChange={(e) => setSettings({ ...settings, mentorSystemPrompt: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingSettings}
              className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{savingSettings ? 'Saving Settings...' : 'Save Settings'}</span>
            </button>
          </div>
        </form>
      )}

      {/* TAB 5: ANALYTICS & AUDIT LOGS */}
      {subTab === 'analytics' && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: 'Published Courses', val: analytics.publishedCourses ?? 0 },
              { label: 'Total Enrollments', val: analytics.totalEnrollments ?? 0 },
              { label: 'Active Learners', val: analytics.activeLearnersCount ?? 0 },
              { label: 'Assessment Pass Rate', val: `${analytics.assessmentPassRate ?? 0}%` },
              { label: 'Assessments Submitted', val: analytics.totalAssessmentsSubmitted ?? 0 },
              { label: 'Certificates Issued', val: analytics.totalCertificatesIssued ?? 0 },
              { label: 'AI Mentor Queries', val: analytics.aiMentorQueriesCount ?? 0 },
              { label: 'Draft Courses', val: analytics.draftCourses ?? 0 },
            ].map((item) => (
              <div
                key={item.label}
                className="bg-slate-900 border border-slate-800 rounded-2xl p-4"
              >
                <div className="text-[11px] text-slate-400">{item.label}</div>
                <div className="text-xl font-bold text-white tabular-nums mt-1">{item.val}</div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3 text-xs">
              <h4 className="font-bold text-white flex items-center gap-2">
                <Award className="w-4 h-4 text-emerald-400" />
                <span>Issued Certificates ({certificates.length})</span>
              </h4>
              {certificates.length === 0 ? (
                <p className="text-slate-500">No certificates issued yet.</p>
              ) : (
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {certificates.map((cert) => (
                    <div
                      key={cert.certificateId}
                      className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="font-mono text-emerald-400">{cert.certificateId}</div>
                        <div className="font-semibold text-white truncate">
                          {cert.recipientName} — {cert.courseTitle}
                        </div>
                      </div>
                      <span className="font-mono text-slate-300 tabular-nums">
                        {cert.assessmentScorePercent}%
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3 text-xs">
              <h4 className="font-bold text-white flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-sky-400" />
                <span>Academy Audit Log ({auditLogs.length})</span>
              </h4>
              {auditLogs.length === 0 ? (
                <p className="text-slate-500">No audit entries recorded yet.</p>
              ) : (
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {auditLogs.map((log) => (
                    <div
                      key={log.id}
                      className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 space-y-0.5"
                    >
                      <div className="flex items-center justify-between text-[11px] text-slate-400">
                        <span className="font-mono text-sky-400">{log.action}</span>
                        <span>{new Date(log.timestamp).toLocaleString()}</span>
                      </div>
                      <div className="text-slate-200">{log.details}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
