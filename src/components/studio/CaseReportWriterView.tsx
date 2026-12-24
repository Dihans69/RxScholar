import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Plus,
  ShieldAlert,
  Stethoscope,
  Trash2,
} from 'lucide-react';
import type { CaseReportWorkspaceData, RxDocument } from '../../types/writingStudioTypes';
import { countWordsFromText } from '../../utils/citationFormatter';

interface CaseReportWriterViewProps {
  document: RxDocument;
  onUpdateDocument: (updated: RxDocument) => void;
  onOpenRichEditor: (sectionId?: string) => void;
}

const DEFAULT_CASE_DATA: CaseReportWorkspaceData = {
  deidentificationConfirmed: false,
  consentObtained: false,
  timelineEvents: [
    { id: 'tl_1', dayOrTime: 'Day 0 (Admission)', clinicalEvent: '', intervention: '', outcome: '' },
  ],
  missingInfoChecklist: [
    { id: 'chk_1', item: 'Patient identifiers stripped (names, DOB, MRN, hospital ID removed)', completed: false },
    { id: 'chk_2', item: 'Informed consent & institutional privacy statement documented', completed: false },
    { id: 'chk_3', item: 'Exact drug dose, frequency, route, and duration verified', completed: false },
    { id: 'chk_4', item: 'Objective lab units & baseline reference ranges included', completed: false },
    { id: 'chk_5', item: 'De-challenge / re-challenge / Naranjo causality noted (if ADR)', completed: false },
  ],
};

export const CaseReportWriterView: React.FC<CaseReportWriterViewProps> = ({
  document,
  onUpdateDocument,
  onOpenRichEditor,
}) => {
  const [activeSecId, setActiveSecId] = useState(document.sections[0]?.id || '');

  const caseData: CaseReportWorkspaceData = useMemo(
    () => ({
      ...DEFAULT_CASE_DATA,
      ...(document.metadata?.caseReport || {}),
      timelineEvents: document.metadata?.caseReport?.timelineEvents || DEFAULT_CASE_DATA.timelineEvents,
      missingInfoChecklist:
        document.metadata?.caseReport?.missingInfoChecklist || DEFAULT_CASE_DATA.missingInfoChecklist,
    }),
    [document.metadata?.caseReport]
  );

  const updateCaseData = (patch: Partial<CaseReportWorkspaceData>) => {
    onUpdateDocument({
      ...document,
      metadata: {
        ...(document.metadata || {}),
        caseReport: { ...caseData, ...patch },
      },
      updatedAt: new Date().toISOString(),
    });
  };

  const activeSection = document.sections.find((s) => s.id === activeSecId) || document.sections[0];

  const handleSectionText = (text: string) => {
    const sections = document.sections.map((s) =>
      s.id === activeSection?.id
        ? { ...s, content: text, wordCount: countWordsFromText(text), status: text.trim() ? 'draft' as const : 'not-started' as const }
        : s
    );
    onUpdateDocument({ ...document, sections, updatedAt: new Date().toISOString() });
  };

  const addTimelineRow = () => {
    updateCaseData({
      timelineEvents: [
        ...caseData.timelineEvents,
        { id: `tl_${Date.now()}`, dayOrTime: '', clinicalEvent: '', intervention: '', outcome: '' },
      ],
    });
  };

  const syncTimelineToSection = () => {
    const tableMd =
      `| Day / Time | Clinical Event | Intervention / Drug Regimen | Outcome |\n| --- | --- | --- | --- |\n` +
      caseData.timelineEvents
        .map((e) => `| ${e.dayOrTime || '-'} | ${e.clinicalEvent || '-'} | ${e.intervention || '-'} | ${e.outcome || '-'} |`)
        .join('\n');

    const timelineSec = document.sections.find((s) => /timeline/i.test(s.title) || s.key === 'timeline') || activeSection;
    if (!timelineSec) return;
    const sections = document.sections.map((s) =>
      s.id === timelineSec.id ? { ...s, content: tableMd, wordCount: countWordsFromText(tableMd), status: 'draft' as const } : s
    );
    onUpdateDocument({ ...document, sections, updatedAt: new Date().toISOString() });
    setActiveSecId(timelineSec.id);
  };

  return (
    <div className="space-y-5 pb-12">
      {/* Clinical & De-identification Safety Notice */}
      <div className="bg-amber-50 border border-amber-300 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <ShieldAlert className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
          <div className="text-xs text-amber-950">
            <div className="font-bold">CARE Clinical Case Report Workspace — De-Identification & Non-Diagnostic Notice</div>
            <p className="mt-0.5 text-amber-900">
              Never enter real patient names, birthdates, hospital MRNs, or identifying photos. All clinical figures and lab values must come from verified anonymized records. RxScholar provides manuscript drafting support, not diagnostic medical advice.
            </p>
          </div>
        </div>
        <div className="flex flex-col gap-1.5 text-xs shrink-0">
          <label className="flex items-center gap-2 font-semibold text-amber-950 cursor-pointer">
            <input
              type="checkbox"
              checked={caseData.deidentificationConfirmed}
              onChange={(e) => updateCaseData({ deidentificationConfirmed: e.target.checked })}
            />
            De-identification Verified
          </label>
          <label className="flex items-center gap-2 font-semibold text-amber-950 cursor-pointer">
            <input
              type="checkbox"
              checked={caseData.consentObtained}
              onChange={(e) => updateCaseData({ consentObtained: e.target.checked })}
            />
            Patient Consent Confirmed
          </label>
        </div>
      </div>

      {/* Main Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: 14 Sections + CARE Checklist */}
        <div className="lg:col-span-4 space-y-4">
          <div className="bg-white rounded-2xl p-4 border border-slate-200 space-y-2.5">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <Stethoscope className="w-4 h-4 text-blue-600" />
                Case Report Sections ({document.sections.length})
              </span>
              <button
                type="button"
                onClick={() => onOpenRichEditor(activeSection?.id)}
                className="text-[11px] font-semibold text-blue-600 hover:underline cursor-pointer"
              >
                Open Rich Editor
              </button>
            </div>
            <div className="space-y-1 max-h-80 overflow-y-auto pr-1">
              {document.sections.map((sec, idx) => (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => setActiveSecId(sec.id)}
                  className={`w-full px-3 py-2 rounded-xl border text-left text-xs flex items-center justify-between cursor-pointer ${
                    sec.id === activeSection?.id
                      ? 'bg-blue-50 border-blue-500 text-blue-900 font-semibold'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <span className="truncate">{idx + 1}. {sec.title}</span>
                  <span className="tabular-nums text-[11px] opacity-75 ml-2 shrink-0">{sec.wordCount || 0}w</span>
                </button>
              ))}
            </div>
          </div>

          {/* Checklist */}
          <div className="bg-white rounded-2xl p-4 border border-slate-200 space-y-2.5">
            <div className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
              <ClipboardCheck className="w-4 h-4 text-emerald-600" />
              Clinical Completeness Checklist
            </div>
            <div className="space-y-2">
              {caseData.missingInfoChecklist.map((c) => (
                <label key={c.id} className="flex items-start gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={c.completed}
                    onChange={(e) => {
                      updateCaseData({
                        missingInfoChecklist: caseData.missingInfoChecklist.map((x) =>
                          x.id === c.id ? { ...x, completed: e.target.checked } : x
                        ),
                      });
                    }}
                    className="mt-0.5"
                  />
                  <span className={c.completed ? 'line-through text-slate-400' : ''}>{c.item}</span>
                </label>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Structured Case Fields, Timeline Builder & Section Draft */}
        <div className="lg:col-span-8 space-y-5">
          {/* Patient & ADR Snapshot */}
          <div className="bg-white rounded-2xl p-5 border border-slate-200 space-y-3">
            <h3 className="text-sm font-bold text-slate-900">De-identified Patient & Pharmacotherapy Metadata</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <input
                type="text"
                value={caseData.patientAgeGroup || ''}
                onChange={(e) => updateCaseData({ patientAgeGroup: e.target.value })}
                placeholder="Age bracket (e.g. 58-year-old)"
                className="px-3 py-2 border border-slate-200 rounded-xl"
              />
              <input
                type="text"
                value={caseData.patientSex || ''}
                onChange={(e) => updateCaseData({ patientSex: e.target.value })}
                placeholder="Sex (e.g. Female / Male)"
                className="px-3 py-2 border border-slate-200 rounded-xl"
              />
              <input
                type="text"
                value={caseData.suspectedDrugOrIntervention || ''}
                onChange={(e) => updateCaseData({ suspectedDrugOrIntervention: e.target.value })}
                placeholder="Primary Drug / Intervention"
                className="px-3 py-2 border border-slate-200 rounded-xl"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <input
                type="text"
                value={caseData.presentingComplaint || ''}
                onChange={(e) => updateCaseData({ presentingComplaint: e.target.value })}
                placeholder="Chief presenting complaint & baseline diagnosis"
                className="px-3 py-2 border border-slate-200 rounded-xl"
              />
              <input
                type="text"
                value={caseData.naranjoScoreNote || ''}
                onChange={(e) => updateCaseData({ naranjoScoreNote: e.target.value })}
                placeholder="ADR Causality / Naranjo / WHO-UMC note (optional)"
                className="px-3 py-2 border border-slate-200 rounded-xl"
              />
            </div>
          </div>

          {/* Interactive Case Timeline Builder */}
          <div className="bg-white rounded-2xl p-5 border border-slate-200 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <CalendarClock className="w-4 h-4 text-blue-600" />
                Chronological Clinical Timeline
              </h3>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={addTimelineRow}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Event
                </button>
                <button
                  type="button"
                  onClick={syncTimelineToSection}
                  className="px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer"
                >
                  Insert Table into Timeline Section
                </button>
              </div>
            </div>

            <div className="space-y-2">
              {caseData.timelineEvents.map((ev, idx) => (
                <div key={ev.id} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center text-xs">
                  <input
                    type="text"
                    value={ev.dayOrTime}
                    onChange={(e) => {
                      const next = [...caseData.timelineEvents];
                      next[idx] = { ...next[idx], dayOrTime: e.target.value };
                      updateCaseData({ timelineEvents: next });
                    }}
                    placeholder="Day / Time"
                    className="sm:col-span-2 px-2.5 py-1.5 border border-slate-200 rounded-lg"
                  />
                  <input
                    type="text"
                    value={ev.clinicalEvent}
                    onChange={(e) => {
                      const next = [...caseData.timelineEvents];
                      next[idx] = { ...next[idx], clinicalEvent: e.target.value };
                      updateCaseData({ timelineEvents: next });
                    }}
                    placeholder="Clinical presentation / Lab finding"
                    className="sm:col-span-4 px-2.5 py-1.5 border border-slate-200 rounded-lg"
                  />
                  <input
                    type="text"
                    value={ev.intervention}
                    onChange={(e) => {
                      const next = [...caseData.timelineEvents];
                      next[idx] = { ...next[idx], intervention: e.target.value };
                      updateCaseData({ timelineEvents: next });
                    }}
                    placeholder="Medication / Dose / Action"
                    className="sm:col-span-3 px-2.5 py-1.5 border border-slate-200 rounded-lg"
                  />
                  <input
                    type="text"
                    value={ev.outcome}
                    onChange={(e) => {
                      const next = [...caseData.timelineEvents];
                      next[idx] = { ...next[idx], outcome: e.target.value };
                      updateCaseData({ timelineEvents: next });
                    }}
                    placeholder="Outcome"
                    className="sm:col-span-2 px-2.5 py-1.5 border border-slate-200 rounded-lg"
                  />
                  <button
                    type="button"
                    onClick={() => updateCaseData({ timelineEvents: caseData.timelineEvents.filter((x) => x.id !== ev.id) })}
                    className="sm:col-span-1 p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Section Draft Box */}
          {activeSection && (
            <div className="bg-white rounded-2xl p-5 border border-slate-200 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900">{activeSection.title}</h3>
                <button
                  type="button"
                  onClick={() => onOpenRichEditor(activeSection.id)}
                  className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold cursor-pointer"
                >
                  Edit in Full Rich Editor
                </button>
              </div>
              <textarea
                rows={9}
                value={activeSection.content}
                onChange={(e) => handleSectionText(e.target.value)}
                placeholder="Draft section clinical details cleanly (no patient-identifying PII)..."
                className="w-full p-3 text-xs border border-slate-200 rounded-xl font-serif leading-relaxed focus:outline-hidden focus:border-blue-500"
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
