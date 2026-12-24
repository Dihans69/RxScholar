import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  FileText,
  Terminal,
  Cpu,
  Globe,
  CreditCard,
  BarChart3,
  ShieldCheck,
  Plus,
  Trash2,
  Copy,
  History,
  RotateCcw,
  Save,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Flag,
} from 'lucide-react';
import type {
  AdminPharmacyOverviewPayload,
} from '../../services/pharmacyNotesService';
import { PharmacyNotesService } from '../../services/pharmacyNotesService';
import type {
  AcademicProgramLevel,
  PharmacyNoteTemplateConfig,
  PharmacyAIPromptConfig,
  PharmacyAIPromptVersion,
  PharmacyAISettingsConfig,
  PharmacyTrustedSourceConfig,
  PharmacyMembershipTierLimit,
  PharmacyPromptFeatureKey,
} from '../../types/pharmacyNotesTypes';

type SubTab =
  | 'catalogue'
  | 'templates'
  | 'prompts'
  | 'ai-settings'
  | 'sources'
  | 'membership'
  | 'analytics'
  | 'moderation';

const FEATURE_KEYS: Array<{ key: PharmacyPromptFeatureKey; label: string }> = [
  { key: 'note_generation', label: 'Primary Note Generation' },
  { key: 'topic_specific', label: 'Topic-Specific Syllabus Engine' },
  { key: 'inline_explanation', label: 'Inline Text Explanation' },
  { key: 'simple_language', label: 'Beginner / Easy English' },
  { key: 'advanced_explanation', label: 'Deep / Research Explanation' },
  { key: 'diagram_generation', label: 'Interactive Diagram Engine' },
  { key: 'table_generation', label: 'Academic Table Generator' },
  { key: 'mcq_question_generation', label: '9-Format Exam Question Gen' },
  { key: 'flashcard_generation', label: 'SM-2 Flashcard Generator' },
  { key: 'summary_study_tools', label: '10 AI Study Tools' },
  { key: 'numerical_solver', label: 'Pharmaceutical Numerical Solver' },
  { key: 'syllabus_extraction', label: 'PDF/DOCX/Image Syllabus Extractor' },
  { key: 'quality_audit', label: 'Scientific Claim & Quality Audit' },
];

export const AdminPharmacyNotesManager: React.FC<{
  onStatusMessage?: (msg: string) => void;
}> = ({ onStatusMessage }) => {
  const [subTab, setSubTab] = useState<SubTab>('catalogue');
  const [data, setData] = useState<AdminPharmacyOverviewPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Catalogue Add Form States
  const [catEntity, setCatEntity] = useState<
    'courses' | 'boards' | 'regulations' | 'semesters' | 'subjects' | 'units' | 'topics'
  >('courses');
  const [newCourseName, setNewCourseName] = useState('');
  const [newCourseCode, setNewCourseCode] = useState('');
  const [newCourseLevel, setNewCourseLevel] = useState<AcademicProgramLevel>('undergraduate');
  const [newBoardName, setNewBoardName] = useState('');
  const [newBoardCode, setNewBoardCode] = useState('');
  const [newSubjName, setNewSubjName] = useState('');
  const [newSubjCode, setNewSubjCode] = useState('');
  const [newSubjSemId, setNewSubjSemId] = useState('');
  const [newUnitTitle, setNewUnitTitle] = useState('');
  const [newUnitSubjId, setNewUnitSubjId] = useState('');
  const [newTopicName, setNewTopicName] = useState('');
  const [newTopicUnitId, setNewTopicUnitId] = useState('');

  // Template editor
  const [editingTemplate, setEditingTemplate] = useState<Partial<PharmacyNoteTemplateConfig> | null>(null);

  // Prompt editor & history
  const [selectedPrompt, setSelectedPrompt] = useState<PharmacyAIPromptConfig | null>(null);
  const [promptChangeNote, setPromptChangeNote] = useState('');
  const [promptVersions, setPromptVersions] = useState<PharmacyAIPromptVersion[]>([]);

  // AI settings draft
  const [aiDraft, setAiDraft] = useState<PharmacyAISettingsConfig | null>(null);

  // New source draft
  const [newSource, setNewSource] = useState<Partial<PharmacyTrustedSourceConfig>>({
    name: '',
    category: 'biomedical-literature',
    baseUrl: '',
    priority: 10,
    updateFrequency: 'real-time',
    enabled: true,
    requiresApiKey: false,
  });
  const [testingSourceId, setTestingSourceId] = useState<string | null>(null);

  const loadOverview = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const ov = await PharmacyNotesService.adminGetOverview();
      setData(ov);
      setAiDraft(ov.aiSettings);
      if (!selectedPrompt && ov.prompts?.length) {
        setSelectedPrompt(ov.prompts[0]);
      }
      if (ov.catalog?.semesters?.length && !newSubjSemId) {
        setNewSubjSemId(ov.catalog.semesters[0].id);
      }
      if (ov.catalog?.subjects?.length && !newUnitSubjId) {
        setNewUnitSubjId(ov.catalog.subjects[0].id);
      }
      if (ov.catalog?.units?.length && !newTopicUnitId) {
        setNewTopicUnitId(ov.catalog.units[0].id);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to load AI Pharmacy Notes admin console.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOverview();
  }, []);

  const notify = (msg: string) => {
    onStatusMessage?.(msg);
  };

  if (loading && !data) {
    return (
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-10 flex items-center justify-center gap-2 text-xs text-slate-300">
        <Loader2 className="w-4 h-4 animate-spin text-teal-400" />
        Loading AI Pharmacy Notes Admin Control Center...
      </div>
    );
  }

  const tabs: Array<{ id: SubTab; label: string; icon: any }> = [
    { id: 'catalogue', label: 'A. Academic Catalogue', icon: BookOpen },
    { id: 'templates', label: 'B. Note Templates', icon: FileText },
    { id: 'prompts', label: 'C. AI Prompts & Versions', icon: Terminal },
    { id: 'ai-settings', label: 'D. Models & SM-2 Rules', icon: Cpu },
    { id: 'sources', label: 'E. Trusted Sources', icon: Globe },
    { id: 'membership', label: 'F. Membership Quotas', icon: CreditCard },
    { id: 'analytics', label: 'G. Analytics & Logs', icon: BarChart3 },
    { id: 'moderation', label: 'H. Content & Reports', icon: ShieldCheck },
  ];

  return (
    <div className="space-y-5">
      {/* Banner & Navigation */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold text-white">
              AI Pharmacy Notes & Syllabus System — Admin Control
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Dynamically control academic catalogs, templates, versioned Gemini prompts, model routing, SM-2 intervals, trusted sources, quotas, and publication review without source edits.
            </p>
          </div>
          <button
            type="button"
            onClick={loadOverview}
            className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 flex items-center gap-1"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5 pt-3 border-t border-slate-800">
          {tabs.map((t) => {
            const Icon = t.icon;
            const active = subTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 border ${
                  active
                    ? 'bg-rose-600 text-white border-rose-500'
                    : 'bg-slate-950 text-slate-300 border-slate-800 hover:border-slate-700'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {errorMsg && (
        <div className="p-3 rounded-xl bg-rose-950/60 border border-rose-800/60 text-xs text-rose-300 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          {errorMsg}
        </div>
      )}

      {/* A. ACADEMIC CATALOGUE */}
      {subTab === 'catalogue' && data && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-5 text-xs">
          <div className="flex flex-wrap gap-2">
            {(['courses', 'boards', 'subjects', 'units', 'topics'] as const).map((et) => (
              <button
                key={et}
                type="button"
                onClick={() => setCatEntity(et)}
                className={`px-3 py-1.5 rounded-xl font-bold capitalize border ${
                  catEntity === et
                    ? 'bg-teal-500/20 border-teal-400 text-teal-200'
                    : 'bg-slate-950 border-slate-800 text-slate-400'
                }`}
              >
                {et}
              </button>
            ))}
          </div>

          {catEntity === 'courses' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                <input
                  value={newCourseName}
                  onChange={(e) => setNewCourseName(e.target.value)}
                  placeholder="Program Name (e.g., B.Pharm Honors)"
                  className="bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white"
                />
                <input
                  value={newCourseCode}
                  onChange={(e) => setNewCourseCode(e.target.value)}
                  placeholder="Short Code"
                  className="bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white"
                />
                <select
                  value={newCourseLevel}
                  onChange={(e) => setNewCourseLevel(e.target.value as AcademicProgramLevel)}
                  className="bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white"
                >
                  <option value="diploma">Diploma</option>
                  <option value="undergraduate">Undergraduate</option>
                  <option value="postgraduate">Postgraduate</option>
                  <option value="doctoral">Doctoral</option>
                  <option value="competitive">Competitive</option>
                  <option value="general">General</option>
                </select>
                <button
                  type="button"
                  onClick={async () => {
                    if (!newCourseName.trim()) return;
                    await PharmacyNotesService.adminUpsertCatalogItem('courses', {
                      id: `course-${Date.now()}`,
                      name: newCourseName.trim(),
                      shortCode: newCourseCode.trim() || 'RX',
                      level: newCourseLevel,
                      durationYears: 4,
                      description: 'Admin configured academic track',
                      category: 'Pharmaceutical Sciences',
                      enabled: true,
                    });
                    setNewCourseName('');
                    setNewCourseCode('');
                    notify('Course added.');
                    loadOverview();
                  }}
                  className="px-4 py-2 rounded-xl bg-teal-500 text-slate-950 font-bold flex items-center justify-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Program
                </button>
              </div>
              <div className="space-y-2">
                {data.catalog.courses.map((c) => (
                  <div key={c.id} className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-2">
                    <div>
                      <span className="font-bold text-white">{c.name}</span>{' '}
                      <span className="text-teal-300 font-mono">({c.shortCode} • {c.level})</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          await PharmacyNotesService.adminUpsertCatalogItem('courses', {
                            ...c,
                            enabled: c.enabled === false,
                          });
                          loadOverview();
                        }}
                        className={`px-2.5 py-1 rounded-lg font-semibold ${
                          c.enabled === false ? 'bg-slate-800 text-slate-400' : 'bg-emerald-500/20 text-emerald-300'
                        }`}
                      >
                        {c.enabled === false ? 'Disabled' : 'Enabled'}
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await PharmacyNotesService.adminDeleteCatalogItem('courses', c.id);
                          loadOverview();
                        }}
                        className="p-1.5 text-rose-400 hover:text-rose-300"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {catEntity === 'boards' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  value={newBoardName}
                  onChange={(e) => setNewBoardName(e.target.value)}
                  placeholder="University / Regulatory Board Name"
                  className="bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white"
                />
                <input
                  value={newBoardCode}
                  onChange={(e) => setNewBoardCode(e.target.value)}
                  placeholder="Short Code (e.g., AKTU, PCI)"
                  className="bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white"
                />
                <button
                  type="button"
                  onClick={async () => {
                    if (!newBoardName.trim()) return;
                    await PharmacyNotesService.adminUpsertCatalogItem('boards', {
                      id: `board-${Date.now()}`,
                      name: newBoardName.trim(),
                      shortCode: newBoardCode.trim() || 'UNIV',
                      country: 'India',
                      isOfficialRegulatoryBody: false,
                      enabled: true,
                    });
                    setNewBoardName('');
                    setNewBoardCode('');
                    notify('Board/University added.');
                    loadOverview();
                  }}
                  className="px-4 py-2 rounded-xl bg-teal-500 text-slate-950 font-bold"
                >
                  + Add University / Board
                </button>
              </div>
              <div className="space-y-2">
                {data.catalog.boards.map((b) => (
                  <div key={b.id} className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between">
                    <span className="font-bold text-white">{b.name} ({b.shortCode})</span>
                    <button
                      type="button"
                      onClick={async () => {
                        await PharmacyNotesService.adminDeleteCatalogItem('boards', b.id);
                        loadOverview();
                      }}
                      className="p-1.5 text-rose-400"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {catEntity === 'subjects' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                <input
                  value={newSubjCode}
                  onChange={(e) => setNewSubjCode(e.target.value)}
                  placeholder="Code (e.g., BP501T)"
                  className="bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white"
                />
                <input
                  value={newSubjName}
                  onChange={(e) => setNewSubjName(e.target.value)}
                  placeholder="Subject Name"
                  className="bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white"
                />
                <select
                  value={newSubjSemId}
                  onChange={(e) => setNewSubjSemId(e.target.value)}
                  className="bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white"
                >
                  {data.catalog.semesters.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.semesterName}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={async () => {
                    if (!newSubjName.trim()) return;
                    await PharmacyNotesService.adminUpsertCatalogItem('subjects', {
                      id: `subj-${Date.now()}`,
                      semesterId: newSubjSemId || data.catalog.semesters[0]?.id,
                      subjectCode: newSubjCode.trim() || 'RX101',
                      subjectName: newSubjName.trim(),
                      subjectCategory: 'pharmacology',
                      enabled: true,
                    });
                    setNewSubjName('');
                    setNewSubjCode('');
                    notify('Subject added.');
                    loadOverview();
                  }}
                  className="px-4 py-2 rounded-xl bg-teal-500 text-slate-950 font-bold"
                >
                  + Add Subject
                </button>
              </div>
              <div className="space-y-2 max-h-72 overflow-y-auto">
                {data.catalog.subjects.map((s) => (
                  <div key={s.id} className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between">
                    <span className="font-bold text-white">{s.subjectCode} — {s.subjectName}</span>
                    <button
                      type="button"
                      onClick={async () => {
                        await PharmacyNotesService.adminDeleteCatalogItem('subjects', s.id);
                        loadOverview();
                      }}
                      className="p-1.5 text-rose-400"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {catEntity === 'units' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <select
                  value={newUnitSubjId}
                  onChange={(e) => setNewUnitSubjId(e.target.value)}
                  className="bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white"
                >
                  {data.catalog.subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.subjectCode} — {s.subjectName}
                    </option>
                  ))}
                </select>
                <input
                  value={newUnitTitle}
                  onChange={(e) => setNewUnitTitle(e.target.value)}
                  placeholder="Unit Title"
                  className="bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white"
                />
                <button
                  type="button"
                  onClick={async () => {
                    if (!newUnitTitle.trim()) return;
                    await PharmacyNotesService.adminUpsertCatalogItem('units', {
                      id: `unit-${Date.now()}`,
                      subjectId: newUnitSubjId,
                      unitNumber: data.catalog.units.filter((u) => u.subjectId === newUnitSubjId).length + 1,
                      unitTitle: newUnitTitle.trim(),
                      topics: [],
                      enabled: true,
                    });
                    setNewUnitTitle('');
                    notify('Unit added.');
                    loadOverview();
                  }}
                  className="px-4 py-2 rounded-xl bg-teal-500 text-slate-950 font-bold"
                >
                  + Add Unit
                </button>
              </div>
            </div>
          )}

          {catEntity === 'topics' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <select
                  value={newTopicUnitId}
                  onChange={(e) => setNewTopicUnitId(e.target.value)}
                  className="bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white"
                >
                  {data.catalog.units.map((u) => (
                    <option key={u.id} value={u.id}>
                      Unit {u.unitNumber}: {u.unitTitle}
                    </option>
                  ))}
                </select>
                <input
                  value={newTopicName}
                  onChange={(e) => setNewTopicName(e.target.value)}
                  placeholder="Topic Name"
                  className="bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white"
                />
                <button
                  type="button"
                  onClick={async () => {
                    if (!newTopicName.trim()) return;
                    await PharmacyNotesService.adminUpsertCatalogItem('topics', {
                      id: `top-${Date.now()}`,
                      unitId: newTopicUnitId,
                      topicName: newTopicName.trim(),
                      enabled: true,
                    });
                    setNewTopicName('');
                    notify('Topic added.');
                    loadOverview();
                  }}
                  className="px-4 py-2 rounded-xl bg-teal-500 text-slate-950 font-bold"
                >
                  + Add Topic
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* B. NOTE TEMPLATES */}
      {subTab === 'templates' && data && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4 text-xs">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white">Note Format Templates ({data.templates.length})</h3>
            <button
              type="button"
              onClick={() =>
                setEditingTemplate({
                  id: `tmpl-${Date.now()}`,
                  name: 'New Pharmacy Template',
                  description: 'Custom academic template',
                  noteType: 'complete-detailed',
                  applicableLevels: ['undergraduate', 'postgraduate'],
                  applicableSubjects: ['all'],
                  defaultSections: [
                    { type: 'definition', title: '1. Definition & Scope', description: 'Core terms' },
                    { type: 'mechanism', title: '2. Mechanism & Principles', description: 'Pathways' },
                  ],
                  defaultLengthWords: 1200,
                  defaultExplanationLevel: 'standard-academic',
                  formattingInstructions: 'Structured academic markdown with tables and formulas.',
                  enabled: true,
                })
              }
              className="px-3 py-1.5 rounded-xl bg-teal-500 text-slate-950 font-bold flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" /> New Template
            </button>
          </div>

          {editingTemplate && (
            <div className="p-4 rounded-2xl bg-slate-950 border border-teal-500/40 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  value={editingTemplate.name || ''}
                  onChange={(e) => setEditingTemplate({ ...editingTemplate, name: e.target.value })}
                  placeholder="Template Name"
                  className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white"
                />
                <input
                  type="number"
                  value={editingTemplate.defaultLengthWords || 1200}
                  onChange={(e) =>
                    setEditingTemplate({ ...editingTemplate, defaultLengthWords: Number(e.target.value) })
                  }
                  placeholder="Target Words"
                  className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white"
                />
              </div>
              <textarea
                rows={2}
                value={editingTemplate.formattingInstructions || ''}
                onChange={(e) =>
                  setEditingTemplate({ ...editingTemplate, formattingInstructions: e.target.value })
                }
                placeholder="Formatting instructions..."
                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingTemplate(null)}
                  className="px-3 py-1.5 rounded-xl bg-slate-800 text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await PharmacyNotesService.adminSaveTemplate(editingTemplate);
                    setEditingTemplate(null);
                    notify('Template saved.');
                    loadOverview();
                  }}
                  className="px-4 py-1.5 rounded-xl bg-teal-500 text-slate-950 font-bold"
                >
                  Save Template
                </button>
              </div>
            </div>
          )}

          <div className="space-y-2">
            {data.templates.map((t) => (
              <div
                key={t.id}
                className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 flex flex-wrap items-center justify-between gap-3"
              >
                <div>
                  <div className="font-bold text-white">{t.name}</div>
                  <div className="text-[11px] text-slate-400">
                    Type: {t.noteType} • Level: {t.defaultExplanationLevel} • ~{t.defaultLengthWords} words
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingTemplate(t)}
                    className="px-2.5 py-1 rounded-lg bg-slate-800 text-slate-200"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await PharmacyNotesService.adminDuplicateTemplate(t.id);
                      loadOverview();
                    }}
                    className="px-2.5 py-1 rounded-lg bg-slate-800 text-teal-300 flex items-center gap-1"
                  >
                    <Copy className="w-3 h-3" /> Duplicate
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await PharmacyNotesService.adminSaveTemplate({ ...t, enabled: !t.enabled });
                      loadOverview();
                    }}
                    className={`px-2.5 py-1 rounded-lg font-semibold ${
                      t.enabled ? 'bg-emerald-500/20 text-emerald-300' : 'bg-slate-800 text-slate-400'
                    }`}
                  >
                    {t.enabled ? 'Enabled' : 'Disabled'}
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await PharmacyNotesService.adminDeleteTemplate(t.id);
                      loadOverview();
                    }}
                    className="p-1.5 text-rose-400"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* C. AI PROMPTS & VERSIONS */}
      {subTab === 'prompts' && data && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 text-xs">
          <div className="lg:col-span-4 space-y-2">
            {data.prompts.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={async () => {
                  setSelectedPrompt(p);
                  const vers = await PharmacyNotesService.adminGetPromptVersions(p.id);
                  setPromptVersions(vers);
                }}
                className={`w-full text-left p-3 rounded-xl border ${
                  selectedPrompt?.id === p.id
                    ? 'bg-teal-500/15 border-teal-400 text-white'
                    : 'bg-slate-900 border-slate-800 text-slate-300'
                }`}
              >
                <div className="font-bold">{p.name}</div>
                <div className="text-[11px] text-slate-400 font-mono">
                  {p.featureKey} • v{p.currentVersion}
                </div>
              </button>
            ))}
          </div>

          {selectedPrompt && (
            <div className="lg:col-span-8 bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-bold text-white">{selectedPrompt.name}</h4>
                  <p className="text-[11px] text-slate-400">
                    Variables: {selectedPrompt.variables.map((v) => `{{${v}}}`).join(', ')}
                  </p>
                </div>
                <span className="font-mono text-teal-300">Version v{selectedPrompt.currentVersion}</span>
              </div>

              <div>
                <label className="block text-slate-300 font-bold mb-1">System Instruction</label>
                <textarea
                  rows={4}
                  value={selectedPrompt.systemInstruction}
                  onChange={(e) =>
                    setSelectedPrompt({ ...selectedPrompt, systemInstruction: e.target.value })
                  }
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl p-3 text-white font-mono"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-bold mb-1">User Prompt Template</label>
                <textarea
                  rows={6}
                  value={selectedPrompt.userPromptTemplate}
                  onChange={(e) =>
                    setSelectedPrompt({ ...selectedPrompt, userPromptTemplate: e.target.value })
                  }
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl p-3 text-white font-mono"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="text"
                  value={selectedPrompt.modelOverride || ''}
                  onChange={(e) =>
                    setSelectedPrompt({ ...selectedPrompt, modelOverride: e.target.value || null })
                  }
                  placeholder="Model override (blank = use AI Settings)"
                  className="bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white"
                />
                <input
                  type="text"
                  value={promptChangeNote}
                  onChange={(e) => setPromptChangeNote(e.target.value)}
                  placeholder="Version change note..."
                  className="bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white sm:col-span-2"
                />
              </div>

              <button
                type="button"
                disabled={saving}
                onClick={async () => {
                  setSaving(true);
                  try {
                    const updated = await PharmacyNotesService.adminSavePrompt({
                      ...selectedPrompt,
                      changeNote: promptChangeNote || 'Updated prompt in Admin Panel',
                    });
                    setSelectedPrompt(updated);
                    setPromptChangeNote('');
                    const vers = await PharmacyNotesService.adminGetPromptVersions(updated.id);
                    setPromptVersions(vers);
                    notify('Prompt saved with version snapshot.');
                    loadOverview();
                  } finally {
                    setSaving(false);
                  }
                }}
                className="px-4 py-2 rounded-xl bg-teal-500 text-slate-950 font-bold flex items-center gap-1.5"
              >
                <Save className="w-3.5 h-3.5" /> Save New Prompt Version
              </button>

              {promptVersions.length > 0 && (
                <div className="pt-3 border-t border-slate-800 space-y-2">
                  <div className="font-bold text-slate-300 flex items-center gap-1.5">
                    <History className="w-3.5 h-3.5 text-teal-400" />
                    Version History & 1-Click Rollback
                  </div>
                  {promptVersions.map((v) => (
                    <div
                      key={v.id}
                      className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between"
                    >
                      <div>
                        <span className="font-mono font-bold text-white">v{v.versionNumber}</span> —{' '}
                        <span className="text-slate-300">{v.changeNote}</span>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          const rolled = await PharmacyNotesService.adminRollbackPrompt(
                            selectedPrompt.id,
                            v.versionNumber
                          );
                          setSelectedPrompt(rolled);
                          notify(`Rolled back prompt to v${v.versionNumber}`);
                          loadOverview();
                        }}
                        className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-teal-500/20 text-teal-300 font-semibold flex items-center gap-1"
                      >
                        <RotateCcw className="w-3 h-3" /> Rollback
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* D. AI MODELS, PARAMETERS & SM-2 RULES */}
      {subTab === 'ai-settings' && aiDraft && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-5 text-xs">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white">AI Runtime & SM-2 Spaced Repetition Control</h3>
            <label className="flex items-center gap-2 font-bold text-white cursor-pointer">
              <input
                type="checkbox"
                checked={aiDraft.featureEnabled}
                onChange={(e) => setAiDraft({ ...aiDraft, featureEnabled: e.target.checked })}
              />
              Master Feature Enabled
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-slate-300 font-semibold mb-1">Active Primary Model</label>
              <select
                value={aiDraft.activeModel}
                onChange={(e) => setAiDraft({ ...aiDraft, activeModel: e.target.value })}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white"
              >
                {aiDraft.models.map((m) => (
                  <option key={m.modelId} value={m.modelId}>
                    {m.displayName} ({m.modelId})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-slate-300 font-semibold mb-1">Fallback Model</label>
              <select
                value={aiDraft.fallbackModel}
                onChange={(e) => setAiDraft({ ...aiDraft, fallbackModel: e.target.value })}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white"
              >
                {aiDraft.models.map((m) => (
                  <option key={m.modelId} value={m.modelId}>
                    {m.displayName} ({m.modelId})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-slate-300 font-semibold mb-1">Error Behavior</label>
              <select
                value={aiDraft.errorBehavior}
                onChange={(e) => setAiDraft({ ...aiDraft, errorBehavior: e.target.value as any })}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white"
              >
                <option value="retry_then_fallback">Retry then Fallback Model</option>
                <option value="fail_fast_preserve_partial">Fail Fast & Preserve Partial Sections</option>
              </select>
            </div>
            <div>
              <label className="block text-slate-300 font-semibold mb-1">Temperature ({aiDraft.temperature})</label>
              <input
                type="number"
                step="0.05"
                min="0"
                max="1.5"
                value={aiDraft.temperature}
                onChange={(e) => setAiDraft({ ...aiDraft, temperature: Number(e.target.value) })}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white"
              />
            </div>
            <div>
              <label className="block text-slate-300 font-semibold mb-1">Max Output Tokens</label>
              <input
                type="number"
                value={aiDraft.maxOutputTokens}
                onChange={(e) => setAiDraft({ ...aiDraft, maxOutputTokens: Number(e.target.value) })}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white"
              />
            </div>
            <div>
              <label className="block text-slate-300 font-semibold mb-1">Daily Global Request Cap</label>
              <input
                type="number"
                value={aiDraft.dailyGlobalRequestLimit}
                onChange={(e) =>
                  setAiDraft({ ...aiDraft, dailyGlobalRequestLimit: Number(e.target.value) })
                }
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white"
              />
            </div>
          </div>

          <div className="pt-4 border-t border-slate-800 space-y-3">
            <h4 className="font-bold text-white">Per-Feature Model Routing (All 13 Features)</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {FEATURE_KEYS.map((fk) => (
                <div key={fk.key} className="space-y-1">
                  <label className="text-[11px] text-slate-400">{fk.label}</label>
                  <select
                    value={aiDraft.featureModels[fk.key] || aiDraft.activeModel}
                    onChange={(e) =>
                      setAiDraft({
                        ...aiDraft,
                        featureModels: { ...aiDraft.featureModels, [fk.key]: e.target.value },
                      })
                    }
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-2.5 py-1.5 text-white"
                  >
                    {aiDraft.models.map((m) => (
                      <option key={m.modelId} value={m.modelId}>
                        {m.displayName}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-4 border-t border-slate-800 space-y-3">
            <h4 className="font-bold text-white">SM-2 Spaced Repetition Parameters</h4>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              {[
                { key: 'defaultEaseFactor', label: 'Default EF', step: '0.1' },
                { key: 'minEaseFactor', label: 'Min EF', step: '0.1' },
                { key: 'firstIntervalDays', label: '1st Interval (d)', step: '1' },
                { key: 'secondIntervalDays', label: '2nd Interval (d)', step: '1' },
                { key: 'easyBonusMultiplier', label: 'Easy Multiplier', step: '0.1' },
                { key: 'hardIntervalMultiplier', label: 'Hard Multiplier', step: '0.1' },
              ].map((fld) => (
                <div key={fld.key}>
                  <label className="block text-[11px] text-slate-400 mb-1">{fld.label}</label>
                  <input
                    type="number"
                    step={fld.step}
                    value={(aiDraft.spacedRepetition as any)[fld.key]}
                    onChange={(e) =>
                      setAiDraft({
                        ...aiDraft,
                        spacedRepetition: {
                          ...aiDraft.spacedRepetition,
                          [fld.key]: Number(e.target.value),
                        },
                      })
                    }
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-2.5 py-1.5 text-white"
                  />
                </div>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={async () => {
              const saved = await PharmacyNotesService.adminUpdateAISettings(aiDraft);
              setAiDraft(saved);
              notify('AI Models & SM-2 settings updated.');
              loadOverview();
            }}
            className="px-5 py-2.5 rounded-xl bg-teal-500 text-slate-950 font-bold flex items-center gap-1.5"
          >
            <Save className="w-4 h-4" /> Save AI Settings
          </button>
        </div>
      )}

      {/* E. TRUSTED SOURCES */}
      {subTab === 'sources' && data && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
            <input
              value={newSource.name || ''}
              onChange={(e) => setNewSource({ ...newSource, name: e.target.value })}
              placeholder="Source Name (e.g., WHO Essential Medicines)"
              className="bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white"
            />
            <input
              value={newSource.baseUrl || ''}
              onChange={(e) => setNewSource({ ...newSource, baseUrl: e.target.value })}
              placeholder="https://..."
              className="bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white"
            />
            <select
              value={newSource.category}
              onChange={(e) => setNewSource({ ...newSource, category: e.target.value as any })}
              className="bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white"
            >
              <option value="biomedical-literature">Biomedical Literature</option>
              <option value="chemical-structural">Chemical & Structural</option>
              <option value="regulatory-guideline">Regulatory & Pharmacopoeia</option>
              <option value="academic-index">Academic Index</option>
              <option value="custom">Custom</option>
            </select>
            <button
              type="button"
              onClick={async () => {
                if (!newSource.name || !newSource.baseUrl) return;
                await PharmacyNotesService.adminSaveSource({
                  ...newSource,
                  id: `src-${Date.now()}`,
                });
                setNewSource({ ...newSource, name: '', baseUrl: '' });
                notify('Trusted source added.');
                loadOverview();
              }}
              className="px-4 py-2 rounded-xl bg-teal-500 text-slate-950 font-bold"
            >
              + Add Trusted Source
            </button>
          </div>

          <div className="space-y-2">
            {data.sources.map((src) => (
              <div
                key={src.id}
                className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 flex flex-wrap items-center justify-between gap-3"
              >
                <div>
                  <div className="font-bold text-white">{src.name}</div>
                  <div className="text-[11px] text-slate-400">
                    {src.baseUrl} • Priority: {src.priority} • {src.category}
                  </div>
                  {src.lastFailureMessage && (
                    <div className="text-[11px] text-rose-400 mt-0.5">Last error: {src.lastFailureMessage}</div>
                  )}
                  {src.lastSuccessfulAt && (
                    <div className="text-[11px] text-emerald-400 mt-0.5">
                      Last healthy: {new Date(src.lastSuccessfulAt).toLocaleString()}
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={testingSourceId === src.id}
                    onClick={async () => {
                      setTestingSourceId(src.id);
                      try {
                        const res = await PharmacyNotesService.adminTestSource(src.id);
                        notify(`${src.name}: ${res.message}`);
                        loadOverview();
                      } finally {
                        setTestingSourceId(null);
                      }
                    }}
                    className="px-3 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-teal-300 font-semibold"
                  >
                    {testingSourceId === src.id ? 'Testing...' : 'Live Test'}
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await PharmacyNotesService.adminSaveSource({ ...src, enabled: !src.enabled });
                      loadOverview();
                    }}
                    className={`px-2.5 py-1 rounded-lg font-semibold ${
                      src.enabled ? 'bg-emerald-500/20 text-emerald-300' : 'bg-slate-800 text-slate-400'
                    }`}
                  >
                    {src.enabled ? 'Enabled' : 'Disabled'}
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await PharmacyNotesService.adminDeleteSource(src.id);
                      loadOverview();
                    }}
                    className="p-1.5 text-rose-400"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* F. MEMBERSHIP QUOTAS */}
      {subTab === 'membership' && data && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          {data.membershipLimits.map((tier: PharmacyMembershipTierLimit) => (
            <div key={tier.planId} className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-bold text-white">{tier.planName}</h4>
                <span className="font-mono text-teal-300 uppercase">{tier.planId}</span>
              </div>

              {[
                { key: 'dailyNoteGenerations', label: 'Daily Notes Limit' },
                { key: 'monthlyNoteGenerations', label: 'Monthly Notes Limit' },
                { key: 'dailyToolActions', label: 'Daily AI Tool Actions' },
                { key: 'maxSavedNotes', label: 'Max Saved Notes' },
                { key: 'maxUserSyllabi', label: 'Max Custom Syllabi' },
              ].map((numFld) => (
                <div key={numFld.key} className="flex items-center justify-between gap-2">
                  <span className="text-slate-400">{numFld.label}</span>
                  <input
                    type="number"
                    defaultValue={(tier as any)[numFld.key]}
                    onBlur={async (e) => {
                      await PharmacyNotesService.adminUpdateMembership(tier.planId, {
                        [numFld.key]: Number(e.target.value),
                      });
                      notify(`Updated ${tier.planName} ${numFld.label}.`);
                    }}
                    className="w-24 bg-slate-950 border border-slate-700 rounded-lg px-2 py-1 text-white font-mono text-right"
                  />
                </div>
              ))}

              <div className="pt-2 border-t border-slate-800 space-y-1.5">
                {[
                  { key: 'allowAdvancedResearchNotes', label: 'Advanced Research Notes' },
                  { key: 'allowAIExplanations', label: 'Inline AI Explanations' },
                  { key: 'allowDiagramsAndStructures', label: 'Diagrams & PubChem Structures' },
                  { key: 'allowExamPrepGenerator', label: '9-Format Exam Prep' },
                  { key: 'allowFlashcardsSpacedRepetition', label: 'SM-2 Flashcards' },
                  { key: 'allowSyllabusExtraction', label: 'Syllabus Upload Extractor' },
                  { key: 'allowPdfDocxExport', label: 'PDF / DOCX Export' },
                ].map((boolFld) => (
                  <label key={boolFld.key} className="flex items-center justify-between cursor-pointer text-slate-300">
                    <span>{boolFld.label}</span>
                    <input
                      type="checkbox"
                      checked={Boolean((tier as any)[boolFld.key])}
                      onChange={async (e) => {
                        await PharmacyNotesService.adminUpdateMembership(tier.planId, {
                          [boolFld.key]: e.target.checked,
                        });
                        loadOverview();
                      }}
                    />
                  </label>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* G. ANALYTICS & LOGS */}
      {subTab === 'analytics' && data && (
        <div className="space-y-4 text-xs">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: 'Total Notes', val: data.analytics.totalNotes },
              { label: 'Quizzes / Attempts', val: `${data.analytics.totalQuizzes} / ${data.analytics.totalQuizAttempts}` },
              { label: 'AI Success / Total', val: `${data.analytics.aiRequestsSuccess} / ${data.analytics.aiRequestsTotal}` },
              { label: 'Total AI Tokens Used', val: data.analytics.totalTokensUsed.toLocaleString() },
            ].map((m) => (
              <div key={m.label} className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
                <div className="text-slate-400">{m.label}</div>
                <div className="text-xl font-extrabold text-white font-mono tabular-nums mt-1">{m.val}</div>
              </div>
            ))}
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-2">
            <h4 className="text-sm font-bold text-white">Recent AI Usage Audit Logs</h4>
            <div className="space-y-1.5 max-h-80 overflow-y-auto">
              {data.analytics.recentLogs.map((log: any) => (
                <div
                  key={log.id}
                  className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]"
                >
                  <span className={log.success ? 'text-emerald-300' : 'text-rose-400'}>
                    {log.action} ({log.modelUsed})
                  </span>
                  <span className="text-slate-400">
                    {log.totalTokens} tokens • {log.latencyMs}ms • {new Date(log.timestamp).toLocaleTimeString()}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* H. CONTENT MODERATION & FEEDBACK REPORTS */}
      {subTab === 'moderation' && data && (
        <div className="space-y-5 text-xs">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3">
            <h4 className="text-sm font-bold text-white">Publish & Moderate Study Notes ({data.notes.length})</h4>
            <div className="space-y-2 max-h-80 overflow-y-auto">
              {data.notes.map((n) => (
                <div
                  key={n.id}
                  className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex flex-wrap items-center justify-between gap-3"
                >
                  <div>
                    <div className="font-bold text-white">{n.title}</div>
                    <div className="text-[11px] text-slate-400">
                      Origin: {n.originType} • Status: <strong className="text-teal-300">{n.publicationStatus || 'private'}</strong>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {(['approve', 'publish', 'unpublish', 'reject'] as const).map((act) => (
                      <button
                        key={act}
                        type="button"
                        onClick={async () => {
                          await PharmacyNotesService.adminModerateNote(n.id, act);
                          notify(`Note marked as ${act}.`);
                          loadOverview();
                        }}
                        className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-teal-500/20 text-slate-200 capitalize font-semibold"
                      >
                        {act}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3">
            <h4 className="text-sm font-bold text-white flex items-center gap-2">
              <Flag className="w-4 h-4 text-amber-400" />
              User Content Feedback Reports ({data.reports.length})
            </h4>
            {data.reports.length === 0 ? (
              <p className="text-slate-500">No content accuracy reports submitted.</p>
            ) : (
              data.reports.map((rep) => (
                <div
                  key={rep.id}
                  className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex flex-wrap items-center justify-between gap-3"
                >
                  <div>
                    <div className="font-bold text-white">{rep.noteTitle} — {rep.reason}</div>
                    <div className="text-slate-400">{rep.details}</div>
                    <div className="text-[11px] text-amber-300 mt-0.5">Status: {rep.status}</div>
                  </div>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={async () => {
                        await PharmacyNotesService.adminUpdateReport(rep.id, { status: 'resolved' });
                        loadOverview();
                      }}
                      className="px-2.5 py-1 rounded-lg bg-emerald-500/20 text-emerald-300 font-semibold"
                    >
                      Resolve
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await PharmacyNotesService.adminUpdateReport(rep.id, { status: 'dismissed' });
                        loadOverview();
                      }}
                      className="px-2.5 py-1 rounded-lg bg-slate-800 text-slate-300"
                    >
                      Dismiss
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};
