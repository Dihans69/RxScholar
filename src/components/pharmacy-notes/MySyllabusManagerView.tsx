import React, { useEffect, useState } from 'react';
import {
  FileUp,
  Sparkles,
  BookOpen,
  Plus,
  Trash2,
  CheckCircle2,
  Loader2,
  GraduationCap,
  ChevronDown,
  ChevronRight,
  AlertTriangle,
  Save,
} from 'lucide-react';
import type {
  AcademicProgramLevel,
  ExtractedSyllabusSubjectNode,
  PharmacyUserSyllabus,
  TopicProgressStatus,
} from '../../types/pharmacyNotesTypes';
import { PharmacyNotesService } from '../../services/pharmacyNotesService';

interface MySyllabusManagerViewProps {
  onGenerateNotesForTopic: (payload: {
    subjectName: string;
    unitTitle: string;
    topicName: string;
    userSyllabusId: string;
    syllabusContextText: string;
  }) => void;
  onSyllabiChanged?: () => void;
}

export const MySyllabusManagerView: React.FC<MySyllabusManagerViewProps> = ({
  onGenerateNotesForTopic,
  onSyllabiChanged,
}) => {
  const [syllabi, setSyllabi] = useState<PharmacyUserSyllabus[]>([]);
  const [loadingList, setLoadingList] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  // Extraction Form
  const [institutionName, setInstitutionName] = useState('');
  const [universityOrBoard, setUniversityOrBoard] = useState('');
  const [courseName, setCourseName] = useState('B.Pharm');
  const [academicLevel, setAcademicLevel] = useState<AcademicProgramLevel>('undergraduate');
  const [academicSession, setAcademicSession] = useState('2025-26');
  const [semesterOrYear, setSemesterOrYear] = useState('Semester 4');
  const [pastedText, setPastedText] = useState('');
  const [selectedFile, setSelectedFile] = useState<{
    name: string;
    mimeType: string;
    base64: string;
  } | null>(null);

  const [extracting, setExtracting] = useState(false);
  const [extractError, setExtractError] = useState<string | null>(null);
  const [draftSyllabus, setDraftSyllabus] = useState<Partial<PharmacyUserSyllabus> | null>(null);
  const [savingDraft, setSavingDraft] = useState(false);

  const loadSyllabi = async () => {
    setLoadingList(true);
    try {
      const list = await PharmacyNotesService.fetchUserSyllabi();
      setSyllabi(list);
      if (list.length > 0 && !expandedId) setExpandedId(list[0].id);
    } catch {
      // Handled gracefully
    } finally {
      setLoadingList(false);
    }
  };

  useEffect(() => {
    loadSyllabi();
  }, []);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const res = String(reader.result || '');
      const base64 = res.includes(',') ? res.split(',')[1] : res;
      setSelectedFile({
        name: file.name,
        mimeType: file.type || 'application/octet-stream',
        base64,
      });
    };
    reader.readAsDataURL(file);
  };

  const handleExtract = async () => {
    if (!selectedFile && !pastedText.trim()) {
      setExtractError('Upload a syllabus file (PDF, DOCX, TXT, PNG/JPG) or paste your syllabus text.');
      return;
    }
    setExtracting(true);
    setExtractError(null);
    try {
      const res = await PharmacyNotesService.extractSyllabus({
        fileBase64: selectedFile?.base64,
        fileName: selectedFile?.name,
        mimeType: selectedFile?.mimeType,
        pastedText: pastedText.trim() || undefined,
        courseName,
        academicLevel,
        institutionName: institutionName.trim() || 'My Pharmacy College',
        universityOrBoard: universityOrBoard.trim() || undefined,
        academicSession,
        semesterOrYear,
      });
      setDraftSyllabus({
        ...res.extracted,
        title: res.extracted.title || `${courseName} ${semesterOrYear} Syllabus`,
        courseName,
        academicLevel,
        institutionName: institutionName.trim() || 'My Pharmacy College',
        universityOrBoard: universityOrBoard.trim() || undefined,
        academicSession,
        semesterOrYear,
        sourceType: res.sourceType,
        sourceFileName: selectedFile?.name,
        rawTextExcerpt: res.rawTextExcerpt,
      });
    } catch (err: any) {
      setExtractError(err?.message || 'Syllabus extraction failed.');
    } finally {
      setExtracting(false);
    }
  };

  const handleAddManualSubject = () => {
    const newSubj: ExtractedSyllabusSubjectNode = {
      id: `sub-${Date.now()}`,
      subjectCode: 'PH-101',
      subjectName: 'New Pharmacy Subject',
      semesterOrYear,
      units: [
        {
          id: `unit-${Date.now()}`,
          unitNumber: 1,
          unitTitle: 'Unit 1: Core Foundations',
          topics: [
            {
              id: `top-${Date.now()}`,
              topicName: 'Introductory Pharmacological Concepts',
              subtopics: [],
            },
          ],
        },
      ],
    };
    setDraftSyllabus((prev) => ({
      ...(prev || {
        title: `${courseName} ${semesterOrYear} Syllabus`,
        courseName,
        academicLevel,
        institutionName: institutionName.trim() || 'My Pharmacy College',
        academicSession,
        semesterOrYear,
        sourceType: 'manual',
      }),
      subjects: [...(prev?.subjects || []), newSubj],
    }));
  };

  const handleSaveDraft = async () => {
    if (!draftSyllabus) return;
    setSavingDraft(true);
    try {
      const saved = await PharmacyNotesService.saveUserSyllabus(draftSyllabus);
      setSyllabi((prev) => [saved, ...prev]);
      setExpandedId(saved.id);
      setDraftSyllabus(null);
      setSelectedFile(null);
      setPastedText('');
      onSyllabiChanged?.();
    } catch (err: any) {
      setExtractError(err?.message || 'Failed to save custom syllabus.');
    } finally {
      setSavingDraft(false);
    }
  };

  const handleDeleteSyllabus = async (id: string) => {
    try {
      await PharmacyNotesService.deleteUserSyllabus(id);
      setSyllabi((prev) => prev.filter((s) => s.id !== id));
      onSyllabiChanged?.();
    } catch (err: any) {
      setExtractError(err?.message || 'Failed to delete syllabus.');
    }
  };

  const handleTopicStatusChange = async (
    sy: PharmacyUserSyllabus,
    subjectId: string,
    subjectName: string,
    topicId: string,
    topicName: string,
    status: TopicProgressStatus
  ) => {
    try {
      await PharmacyNotesService.updateTopicProgressRemote({
        subjectId,
        topicId,
        status,
        subjectName,
        topicName,
        userSyllabusId: sy.id,
      });
      setSyllabi((prev) =>
        prev.map((item) =>
          item.id === sy.id
            ? {
                ...item,
                topicStatuses: {
                  ...item.topicStatuses,
                  [topicId]: status,
                  [topicName]: status,
                },
              }
            : item
        )
      );
      onSyllabiChanged?.();
    } catch (err: any) {
      setExtractError(err?.message || 'Failed to update status.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Upload & AI Extract Card */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <FileUp className="w-5 h-5 text-teal-400" />
              Upload or Build Your Custom College / University Syllabus
            </h3>
            <p className="text-xs text-slate-400 mt-1">
              Supports PDF, DOCX, TXT, Markdown, or Scanned Syllabus Images (PNG/JPG). Extracts subjects, units, and topics into an editable tree.
            </p>
          </div>
          <button
            type="button"
            onClick={handleAddManualSubject}
            className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-teal-300 flex items-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" />
            Create Manual Syllabus
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
          <input
            type="text"
            value={institutionName}
            onChange={(e) => setInstitutionName(e.target.value)}
            placeholder="College / Institution Name (e.g., NIPER / Jamia Hamdard)"
            className="bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white"
          />
          <input
            type="text"
            value={universityOrBoard}
            onChange={(e) => setUniversityOrBoard(e.target.value)}
            placeholder="University / Board (e.g., PCI, AKTU, RGUHS)"
            className="bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white"
          />
          <input
            type="text"
            value={courseName}
            onChange={(e) => setCourseName(e.target.value)}
            placeholder="Course (e.g., B.Pharm, M.Pharm Pharmaceutics)"
            className="bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white"
          />
          <select
            value={academicLevel}
            onChange={(e) => setAcademicLevel(e.target.value as AcademicProgramLevel)}
            className="bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white"
          >
            <option value="diploma">D.Pharm / Diploma</option>
            <option value="undergraduate">B.Pharm / Undergraduate</option>
            <option value="postgraduate">M.Pharm / Postgraduate</option>
            <option value="doctoral">Pharm.D / Ph.D</option>
            <option value="competitive">GPAT / NIPER / Competitive</option>
          </select>
          <input
            type="text"
            value={academicSession}
            onChange={(e) => setAcademicSession(e.target.value)}
            placeholder="Academic Session (e.g., 2025-26)"
            className="bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white"
          />
          <input
            type="text"
            value={semesterOrYear}
            onChange={(e) => setSemesterOrYear(e.target.value)}
            placeholder="Semester / Year (e.g., Sem 4)"
            className="bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <label className="border-2 border-dashed border-slate-700 hover:border-teal-500/50 rounded-2xl p-4 flex flex-col items-center justify-center text-center cursor-pointer bg-slate-950/60">
            <FileUp className="w-6 h-6 text-teal-400 mb-1.5" />
            <span className="font-semibold text-white">
              {selectedFile ? selectedFile.name : 'Click to Upload Syllabus File'}
            </span>
            <span className="text-[11px] text-slate-400 mt-0.5">
              PDF, DOCX, TXT, MD, PNG, JPG
            </span>
            <input
              type="file"
              accept=".pdf,.docx,.txt,.md,.png,.jpg,.jpeg"
              onChange={handleFileChange}
              className="hidden"
            />
          </label>

          <textarea
            rows={4}
            value={pastedText}
            onChange={(e) => setPastedText(e.target.value)}
            placeholder="Or paste raw syllabus text / unit headings directly here..."
            className="bg-slate-950 border border-slate-700 rounded-2xl p-3 text-xs text-white"
          />
        </div>

        {extractError && (
          <div className="p-3 rounded-xl bg-rose-950/60 border border-rose-800/60 text-xs text-rose-300 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            {extractError}
          </div>
        )}

        <button
          type="button"
          onClick={handleExtract}
          disabled={extracting}
          className="px-5 py-2.5 rounded-xl bg-teal-500 hover:bg-teal-400 disabled:opacity-50 text-slate-950 text-xs font-bold flex items-center gap-2"
        >
          {extracting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
          Extract Structured Syllabus Tree with AI
        </button>

        {/* Editable Draft Review Tree */}
        {draftSyllabus && (
          <div className="bg-slate-950 border border-teal-500/40 rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <input
                type="text"
                value={draftSyllabus.title || ''}
                onChange={(e) => setDraftSyllabus((d) => ({ ...d, title: e.target.value }))}
                className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-1.5 text-sm font-bold text-white flex-1 min-w-[220px]"
              />
              <button
                type="button"
                onClick={handleSaveDraft}
                disabled={savingDraft}
                className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold flex items-center gap-1.5"
              >
                {savingDraft ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                Save Extracted Syllabus
              </button>
            </div>

            <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
              {(draftSyllabus.subjects || []).map((subj, sIdx) => (
                <div key={subj.id} className="p-3 rounded-xl bg-slate-900 border border-slate-800 space-y-2 text-xs">
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={subj.subjectCode || ''}
                      onChange={(e) => {
                        const next = [...(draftSyllabus.subjects || [])];
                        next[sIdx] = { ...subj, subjectCode: e.target.value };
                        setDraftSyllabus({ ...draftSyllabus, subjects: next });
                      }}
                      placeholder="Code"
                      className="w-24 bg-slate-950 border border-slate-700 rounded px-2 py-1 text-teal-300 font-mono"
                    />
                    <input
                      type="text"
                      value={subj.subjectName}
                      onChange={(e) => {
                        const next = [...(draftSyllabus.subjects || [])];
                        next[sIdx] = { ...subj, subjectName: e.target.value };
                        setDraftSyllabus({ ...draftSyllabus, subjects: next });
                      }}
                      className="flex-1 bg-slate-950 border border-slate-700 rounded px-2 py-1 text-white font-bold"
                    />
                  </div>
                  {subj.units.map((u, uIdx) => (
                    <div key={u.id} className="pl-3 border-l border-slate-700 space-y-1.5">
                      <input
                        type="text"
                        value={u.unitTitle}
                        onChange={(e) => {
                          const next = [...(draftSyllabus.subjects || [])];
                          const nextUnits = [...subj.units];
                          nextUnits[uIdx] = { ...u, unitTitle: e.target.value };
                          next[sIdx] = { ...subj, units: nextUnits };
                          setDraftSyllabus({ ...draftSyllabus, subjects: next });
                        }}
                        className="w-full bg-slate-950 border border-slate-800 rounded px-2 py-1 text-slate-200 font-semibold"
                      />
                      <div className="space-y-1">
                        {u.topics.map((tp, tIdx) => (
                          <div key={tp.id} className="flex items-center gap-2">
                            <input
                              type="text"
                              value={tp.topicName}
                              onChange={(e) => {
                                const next = [...(draftSyllabus.subjects || [])];
                                const nextUnits = [...subj.units];
                                const nextTopics = [...u.topics];
                                nextTopics[tIdx] = { ...tp, topicName: e.target.value };
                                nextUnits[uIdx] = { ...u, topics: nextTopics };
                                next[sIdx] = { ...subj, units: nextUnits };
                                setDraftSyllabus({ ...draftSyllabus, subjects: next });
                              }}
                              className="flex-1 bg-slate-950 border border-slate-800 rounded px-2 py-1 text-slate-300"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                const next = [...(draftSyllabus.subjects || [])];
                                const nextUnits = [...subj.units];
                                nextUnits[uIdx] = {
                                  ...u,
                                  topics: u.topics.filter((_, idx) => idx !== tIdx),
                                };
                                next[sIdx] = { ...subj, units: nextUnits };
                                setDraftSyllabus({ ...draftSyllabus, subjects: next });
                              }}
                              className="text-rose-400 hover:text-rose-300 p-1"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                        <button
                          type="button"
                          onClick={() => {
                            const next = [...(draftSyllabus.subjects || [])];
                            const nextUnits = [...subj.units];
                            nextUnits[uIdx] = {
                              ...u,
                              topics: [
                                ...u.topics,
                                { id: `top-${Date.now()}`, topicName: 'New Topic', subtopics: [] },
                              ],
                            };
                            next[sIdx] = { ...subj, units: nextUnits };
                            setDraftSyllabus({ ...draftSyllabus, subjects: next });
                          }}
                          className="text-[11px] text-teal-400 hover:underline flex items-center gap-1"
                        >
                          <Plus className="w-3 h-3" /> Add Topic
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Saved User Syllabi */}
      <div className="space-y-3">
        <h4 className="text-sm font-bold text-white flex items-center gap-2">
          <GraduationCap className="w-4 h-4 text-teal-400" />
          My Saved Custom & Institutional Syllabi ({syllabi.length})
        </h4>

        {loadingList ? (
          <div className="p-8 text-center text-xs text-slate-400">Loading your syllabi...</div>
        ) : syllabi.length === 0 ? (
          <div className="p-8 rounded-2xl border border-dashed border-slate-800 text-center text-xs text-slate-400">
            No custom syllabi uploaded yet. Upload your college syllabus above to generate tailored notes and track topic completion.
          </div>
        ) : (
          syllabi.map((sy) => {
            const isOpen = expandedId === sy.id;
            return (
              <div key={sy.id} className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
                <div
                  onClick={() => setExpandedId(isOpen ? null : sy.id)}
                  className="px-5 py-4 flex items-center justify-between gap-3 cursor-pointer hover:bg-slate-800/40"
                >
                  <div className="flex items-center gap-3">
                    {isOpen ? (
                      <ChevronDown className="w-4 h-4 text-teal-400" />
                    ) : (
                      <ChevronRight className="w-4 h-4 text-slate-400" />
                    )}
                    <div>
                      <div className="text-sm font-bold text-white">{sy.title}</div>
                      <div className="text-xs text-slate-400">
                        {sy.institutionName} • {sy.courseName} • {sy.semesterOrYear} • {sy.academicSession}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeleteSyllabus(sy.id);
                    }}
                    className="p-1.5 rounded-lg bg-slate-800 hover:bg-rose-950 text-slate-400 hover:text-rose-300"
                    title="Delete syllabus"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                {isOpen && (
                  <div className="px-5 pb-5 space-y-4 border-t border-slate-800 pt-4">
                    {sy.subjects.map((sub) => (
                      <div key={sub.id} className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-3">
                        <div className="text-xs font-bold text-teal-300">
                          {sub.subjectCode ? `${sub.subjectCode} — ` : ''}{sub.subjectName}
                        </div>
                        {sub.units.map((u) => (
                          <div key={u.id} className="space-y-2">
                            <div className="text-xs font-semibold text-slate-300">
                              Unit {u.unitNumber}: {u.unitTitle}
                            </div>
                            <div className="space-y-1.5">
                              {u.topics.map((tp) => {
                                const st =
                                  sy.topicStatuses?.[tp.id] ||
                                  sy.topicStatuses?.[tp.topicName] ||
                                  'not-started';
                                return (
                                  <div
                                    key={tp.id}
                                    className="flex flex-wrap items-center justify-between gap-2 bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs"
                                  >
                                    <div className="flex items-center gap-2 min-w-0 flex-1">
                                      <CheckCircle2
                                        className={`w-3.5 h-3.5 shrink-0 ${
                                          st === 'completed' ? 'text-emerald-400' : 'text-slate-600'
                                        }`}
                                      />
                                      <span className="text-slate-200 truncate">{tp.topicName}</span>
                                    </div>
                                    <div className="flex items-center gap-2">
                                      <select
                                        value={st}
                                        onChange={(e) =>
                                          handleTopicStatusChange(
                                            sy,
                                            sub.id,
                                            sub.subjectName,
                                            tp.id,
                                            tp.topicName,
                                            e.target.value as TopicProgressStatus
                                          )
                                        }
                                        className="bg-slate-950 border border-slate-700 rounded-lg px-2 py-1 text-[11px] text-slate-200"
                                      >
                                        <option value="not-started">Not Started</option>
                                        <option value="learning">Learning</option>
                                        <option value="completed">Completed</option>
                                        <option value="needs-revision">Needs Revision</option>
                                      </select>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          onGenerateNotesForTopic({
                                            subjectName: sub.subjectName,
                                            unitTitle: u.unitTitle,
                                            topicName: tp.topicName,
                                            userSyllabusId: sy.id,
                                            syllabusContextText: `Syllabus: ${sy.title} (${sy.institutionName}). Subject: ${sub.subjectName}. Unit ${u.unitNumber}: ${u.unitTitle}. Subtopics: ${(tp.subtopics || []).join(', ')}`,
                                          })
                                        }
                                        className="px-2.5 py-1 rounded-lg bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold text-[11px] flex items-center gap-1"
                                      >
                                        <Sparkles className="w-3 h-3" />
                                        Generate Notes
                                      </button>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        ))}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
