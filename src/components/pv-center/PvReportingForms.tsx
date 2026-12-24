import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  ExternalLink,
  FilePlus2,
  HeartPulse,
  Paperclip,
  Plus,
  Printer,
  Save,
  ShieldAlert,
  Stethoscope,
  Trash2,
  UserRound,
} from 'lucide-react';
import { PvCenterService, type PVBootstrapPayload } from '../../services/pvCenterService';
import { LANGUAGE_LABELS, PATIENT_FORM_TRANSLATIONS } from './pvTranslations';
import type {
  PVAttachmentRecord,
  PVDechallengeRechallenge,
  PVLanguage,
  PVMedicationErrorType,
  PVOutcome,
  PVReportPathway,
  PVReportReceipt,
  PVReportRecord,
  PVReportSpecialDetails,
  PVReporterCategory,
  PVSeriousnessCriterion,
  PVSeverityLevel,
  PVSuspectedProduct,
  PVReactionItem,
  PVDuplicateCandidate,
} from '../../types/pharmacovigilanceCenter';

interface PvReportingFormsProps {
  bootstrap: PVBootstrapPayload;
  initialPathway?: PVReportPathway;
  prefillDrug?: string;
  onSubmitted: (caseId: string) => void;
}

const PATHWAY_OPTIONS: Array<{ id: PVReportPathway; label: string; desc: string }> = [
  { id: 'adr_hcp', label: 'Healthcare Professional ADR', desc: 'Comprehensive 6-section PvPI-oriented clinical report' },
  { id: 'adr_patient', label: 'Patient / Consumer ADR', desc: 'Simplified multilingual form (EN / HI / BN)' },
  { id: 'adverse_event', label: 'Adverse Event (AE)', desc: 'Any untoward medical occurrence after exposure' },
  { id: 'vaccine_aefi', label: 'Vaccine / AEFI', desc: 'Immunization event with lot, dose & site fields' },
  { id: 'pregnancy_lactation', label: 'Pregnancy / Lactation', desc: 'Gestational exposure, maternal/fetal/infant outcome' },
  { id: 'paediatric', label: 'Paediatric Safety', desc: 'Neonate, infant, child or adolescent exposure' },
  { id: 'geriatric', label: 'Geriatric Safety', desc: 'Older adult polypharmacy & comorbidity context' },
  { id: 'medication_error', label: 'Medication Error', desc: 'Prescribing, dispensing, administration or near miss' },
  { id: 'product_quality', label: 'Product Quality Defect', desc: 'Packaging, storage, visual or batch concern' },
  { id: 'lack_of_efficacy', label: 'Lack of Efficacy', desc: 'Unexpected therapeutic failure or resistance' },
];

const SERIOUSNESS_OPTIONS: Array<{ id: PVSeriousnessCriterion; label: string }> = [
  { id: 'death', label: 'Death' },
  { id: 'life_threatening', label: 'Life-threatening' },
  { id: 'hospitalization', label: 'Hospitalization / Prolonged' },
  { id: 'disability_incapacity', label: 'Disability / Incapacity' },
  { id: 'congenital_anomaly', label: 'Congenital anomaly' },
  { id: 'other_medically_important', label: 'Other medically important condition' },
];

const REPORTER_CATEGORIES: PVReporterCategory[] = [
  'Pharmacist',
  'Physician',
  'Nurse',
  'Dentist',
  'Healthcare professional',
  'Patient / Consumer',
  'Caregiver',
  'Pharmaceutical company representative',
  'Authorized pharmacovigilance officer',
  'Other permitted reporter',
];

const MEDICATION_ERROR_TYPES: PVMedicationErrorType[] = [
  'Prescribing error',
  'Dispensing error',
  'Administration error',
  'Wrong dose',
  'Wrong medicine',
  'Wrong route',
  'Wrong patient',
  'Near miss',
  'Prevented error',
];

const newProduct = (genericName = '', classification: PVSuspectedProduct['classification'] = 'suspected'): PVSuspectedProduct => ({
  id: `prod_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
  classification,
  genericName,
  brandName: '',
  strength: '',
  dosageForm: '',
  dose: '',
  route: '',
  frequency: '',
  indication: '',
  startDate: '',
  stopDate: '',
  batchNumber: '',
  manufacturer: '',
  expiryDate: '',
  doseNumber: '',
  administrationSite: '',
});

const newReaction = (): PVReactionItem => ({
  id: `rx_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
  verbatimTerm: '',
  reactionTerm: '',
  onsetDate: '',
  endDate: '',
  durationText: '',
  clinicalFindings: '',
  laboratoryFindings: '',
  treatmentProvided: '',
  outcome: 'unknown',
  dechallenge: 'unknown',
  rechallenge: 'unknown',
});

const inputCls =
  'w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-1 focus:ring-teal-600/30';
const labelCls = 'block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1';

export const PvReportingForms: React.FC<PvReportingFormsProps> = ({
  bootstrap,
  initialPathway = 'adr_hcp',
  prefillDrug = '',
  onSubmitted,
}) => {
  const [pathway, setPathway] = useState<PVReportPathway>(initialPathway);
  const [language, setLanguage] = useState<PVLanguage>('en');
  const [draftId, setDraftId] = useState<string | undefined>(undefined);
  const [isEducationalSimulation, setIsEducationalSimulation] = useState(false);

  const [codedIdentifier, setCodedIdentifier] = useState('');
  const [initials, setInitials] = useState('');
  const [ageYears, setAgeYears] = useState('');
  const [ageGroup, setAgeGroup] = useState<NonNullable<PVReportRecord['patient']['ageGroup']>>('adult');
  const [sex, setSex] = useState<NonNullable<PVReportRecord['patient']['sex']>>('unknown');
  const [weightKg, setWeightKg] = useState('');
  const [medicalHistory, setMedicalHistory] = useState('');
  const [comorbidities, setComorbidities] = useState('');
  const [pregnancyStatus, setPregnancyStatus] = useState<NonNullable<PVReportRecord['patient']['pregnancyStatus']>>('not_applicable');
  const [lactationStatus, setLactationStatus] = useState<NonNullable<PVReportRecord['patient']['lactationStatus']>>('not_applicable');

  const [products, setProducts] = useState<PVSuspectedProduct[]>([newProduct(prefillDrug, 'suspected')]);
  const [concomitants, setConcomitants] = useState<PVSuspectedProduct[]>([]);
  const [reactions, setReactions] = useState<PVReactionItem[]>([newReaction()]);

  const [reporterCategory, setReporterCategory] = useState<PVReporterCategory>(
    initialPathway === 'adr_patient' ? 'Patient / Consumer' : 'Pharmacist'
  );
  const [reporterName, setReporterName] = useState('');
  const [institution, setInstitution] = useState('');
  const [department, setDepartment] = useState('');
  const [contactEmail, setContactEmail] = useState(bootstrap.actor.email || '');
  const [country, setCountry] = useState('India');
  const [stateRegion, setStateRegion] = useState('');

  const [seriousnessCriteria, setSeriousnessCriteria] = useState<PVSeriousnessCriterion[]>([]);
  const [severity, setSeverity] = useState<PVSeverityLevel>('not_assessed');
  const [overallOutcome, setOverallOutcome] = useState<PVOutcome>('unknown');
  const [narrative, setNarrative] = useState('');
  const [specialDetails, setSpecialDetails] = useState<PVReportSpecialDetails>({});
  const [attachments, setAttachments] = useState<PVAttachmentRecord[]>([]);

  const [consentAcknowledged, setConsentAcknowledged] = useState(false);
  const [privacyNoticeAccepted, setPrivacyNoticeAccepted] = useState(false);

  const [previewOpen, setPreviewOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [receiptData, setReceiptData] = useState<{
    receipt: PVReportReceipt;
    report: PVReportRecord;
    duplicates: PVDuplicateCandidate[];
  } | null>(null);

  const t = PATIENT_FORM_TRANSLATIONS[language];
  const isPatientMode = pathway === 'adr_patient';

  const enabledPathways = useMemo(() => {
    const allowed = new Set(bootstrap.settings.enabledPathways || PATHWAY_OPTIONS.map((p) => p.id));
    return PATHWAY_OPTIONS.filter((p) => allowed.has(p.id));
  }, [bootstrap.settings.enabledPathways]);

  const toggleSeriousness = (id: PVSeriousnessCriterion) => {
    setSeriousnessCriteria((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleAttachmentSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    const maxBytes = (bootstrap.settings.maxAttachmentSizeMb || 15) * 1024 * 1024;
    const allowedTypes = new Set(bootstrap.settings.allowedAttachmentMimeTypes || []);
    const added: PVAttachmentRecord[] = [];
    for (const file of files) {
      if (file.size > maxBytes) {
        setError(`File "${file.name}" exceeds the ${bootstrap.settings.maxAttachmentSizeMb || 15} MB limit.`);
        continue;
      }
      if (allowedTypes.size > 0 && file.type && !allowedTypes.has(file.type)) {
        setError(`File type "${file.type}" for "${file.name}" is not permitted.`);
        continue;
      }
      added.push({
        id: `att_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        reportId: draftId || 'pending',
        fileName: file.name,
        mimeType: file.type || 'application/octet-stream',
        sizeBytes: file.size,
        category: 'clinical_note',
        storagePath: `pvAttachments/${bootstrap.actor.uid}/${draftId || 'pending'}/${file.name}`,
        uploadedBy: bootstrap.actor.uid,
        uploadedAt: new Date().toISOString(),
        accessRestricted: true,
      });
    }
    if (added.length) setAttachments((prev) => [...prev, ...added]);
    e.target.value = '';
  };

  const buildPayload = (): Partial<PVReportRecord> => ({
    id: draftId,
    pathway,
    language,
    reporterCategory: isPatientMode && reporterCategory === 'Pharmacist' ? 'Patient / Consumer' : reporterCategory,
    patient: {
      codedIdentifier: codedIdentifier.trim() || initials.trim() || 'PSEUDONYM',
      initials: initials.trim() || undefined,
      ageYears: ageYears ? Number(ageYears) : null,
      ageGroup,
      sex,
      weightKg: weightKg ? Number(weightKg) : null,
      medicalHistory: medicalHistory.trim() || undefined,
      comorbidities: comorbidities.trim() || undefined,
      pregnancyStatus,
      lactationStatus,
    },
    products: products.filter((p) => p.genericName.trim() || p.brandName?.trim()).map((p) => ({
      ...p,
      genericName: p.genericName.trim() || p.brandName?.trim() || 'Unspecified',
    })),
    concomitantMedicines: concomitants.filter((p) => p.genericName.trim() || p.brandName?.trim()),
    reactions: reactions.filter((r) => r.reactionTerm.trim() || r.verbatimTerm.trim()).map((r) => ({
      ...r,
      verbatimTerm: r.verbatimTerm.trim() || r.reactionTerm.trim(),
      reactionTerm: r.reactionTerm.trim() || r.verbatimTerm.trim(),
    })),
    reporter: {
      nameOrIdentifier: reporterName.trim() || contactEmail.trim() || 'Anonymous Reporter',
      category: isPatientMode ? 'Patient / Consumer' : reporterCategory,
      institution: institution.trim() || undefined,
      department: department.trim() || undefined,
      contactEmail: contactEmail.trim() || undefined,
      country: country.trim() || 'India',
      state: stateRegion.trim() || undefined,
      reportingDate: new Date().toISOString().slice(0, 10),
      isContactProvided: Boolean(contactEmail.trim()),
    },
    seriousnessCriteria,
    severity,
    overallOutcome,
    narrative: narrative.trim(),
    specialDetails: Object.keys(specialDetails).length ? specialDetails : undefined,
    attachments,
    consentAcknowledged,
    privacyNoticeAccepted,
    isEducationalSimulation,
  });

  const handleSaveDraft = async () => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await PvCenterService.saveDraft(buildPayload());
      setDraftId(res.report.id);
      setNotice(`Draft saved securely (${res.report.internalCaseId}). You may resume or submit when ready.`);
    } catch (err: any) {
      setError(err?.message || 'Could not save draft.');
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = async () => {
    if (!consentAcknowledged || !privacyNoticeAccepted) {
      setError('Please acknowledge both the consent statement and privacy notice before saving.');
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await PvCenterService.submitReport(buildPayload());
      setReceiptData({
        receipt: res.receipt,
        report: res.report,
        duplicates: res.duplicates,
      });
      setPreviewOpen(false);
    } catch (err: any) {
      setError(err?.message || 'Report submission failed.');
    } finally {
      setBusy(false);
    }
  };

  if (receiptData) {
    return (
      <div className="space-y-5">
        <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/30 p-5">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" />
            <div className="space-y-2 flex-1">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Report Saved in RxScholar
              </h3>
              <p className="text-sm font-medium text-amber-900 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/50 rounded-lg px-3 py-2">
                {receiptData.receipt.regulatoryNotice}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 text-xs">
                <div>
                  <span className="text-slate-500 dark:text-slate-400 block">Internal Case ID (NOT PvPI)</span>
                  <span className="font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                    {receiptData.receipt.internalCaseId}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400 block">Receipt Reference</span>
                  <span className="font-mono text-slate-900 dark:text-slate-100 tabular-nums">
                    {receiptData.receipt.receiptId}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400 block">Record Classification</span>
                  <span className="font-medium text-slate-900 dark:text-slate-100">
                    {receiptData.report.isEducationalSimulation ? 'Educational Simulation' : 'Live Internal Record'}
                  </span>
                </div>
              </div>
              {receiptData.duplicates.length > 0 && (
                <p className="text-xs text-amber-800 dark:text-amber-300 pt-1">
                  {receiptData.duplicates.length} potential duplicate candidate(s) flagged for human reviewer triage (nothing was merged or deleted).
                </p>
              )}
              {receiptData.receipt.emergencyGuidance && (
                <div className="rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50/80 dark:bg-red-950/30 p-3 text-xs text-red-900 dark:text-red-200 mt-2">
                  <strong className="block mb-0.5">Emergency Guidance</strong>
                  {receiptData.receipt.emergencyGuidance}
                </div>
              )}
              <div className="flex flex-wrap gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => PvCenterService.downloadReceiptPdf(receiptData.receipt, receiptData.report)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white px-3.5 py-2 text-xs font-medium"
                >
                  <Download className="w-3.5 h-3.5" /> Download Receipt & Printable Form (PDF)
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <Printer className="w-3.5 h-3.5" /> Print Summary
                </button>
                <button
                  type="button"
                  onClick={() => onSubmitted(receiptData.report.id)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  Open in Case Workspace
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setReceiptData(null);
                    setDraftId(undefined);
                    setProducts([newProduct('', 'suspected')]);
                    setReactions([newReaction()]);
                    setNarrative('');
                    setSeriousnessCriteria([]);
                    setConsentAcknowledged(false);
                    setPrivacyNoticeAccepted(false);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg text-teal-700 dark:text-teal-400 px-3 py-2 text-xs font-medium hover:underline"
                >
                  <FilePlus2 className="w-3.5 h-3.5" /> Start Another Report
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Official PvPI reference block */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2">
          <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Official Regulatory Reporting Channels (External)
          </h4>
          <p className="text-xs text-slate-600 dark:text-slate-300">
            {bootstrap.settings.pvpiContactNotice}
          </p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2 pt-1">
            {bootstrap.settings.pvpiOfficialReferences.map((ref) => (
              <a
                key={ref.url}
                href={ref.url}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-lg border border-slate-200 dark:border-slate-800 p-3 hover:border-teal-500 transition-colors"
              >
                <div className="flex items-center justify-between gap-2 text-xs font-semibold text-teal-700 dark:text-teal-400">
                  <span>{ref.title}</span>
                  <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">{ref.description}</p>
              </a>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Emergency & Regulatory Honesty Bar */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        <div className="rounded-xl border border-amber-200 dark:border-amber-900/50 bg-amber-50/60 dark:bg-amber-950/25 p-3.5 flex gap-2.5 text-xs text-amber-950 dark:text-amber-200">
          <ShieldAlert className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">Not an Official Regulatory Submission Portal</p>
            <p className="mt-0.5 text-amber-900/90 dark:text-amber-200/90">
              {bootstrap.unsubmittedNotice} To submit officially under PvPI (India), visit{' '}
              <a
                href="https://www.ipc.gov.in/PvPI/adr.html"
                target="_blank"
                rel="noopener noreferrer"
                className="underline font-medium"
              >
                ipc.gov.in/PvPI/adr.html
              </a>.
            </p>
          </div>
        </div>
        <div className="rounded-xl border border-red-200 dark:border-red-900/50 bg-red-50/60 dark:bg-red-950/25 p-3.5 flex gap-2.5 text-xs text-red-950 dark:text-red-200">
          <HeartPulse className="w-4 h-4 text-red-700 dark:text-red-400 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">{t.emergencyHeading}</p>
            <p className="mt-0.5 text-red-900/90 dark:text-red-200/90">{bootstrap.emergencyGuidance}</p>
          </div>
        </div>
      </div>

      {/* Pathway Selector & Language */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Reporting Pathway & Mode
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Select the appropriate workflow. Real reports and educational simulations are stored strictly separately.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {isPatientMode && (
              <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                <span>{t.languageLabel}:</span>
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value as PVLanguage)}
                  className="rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1 text-xs"
                >
                  {(bootstrap.settings.enabledLanguages || ['en', 'hi', 'bn']).map((lang) => (
                    <option key={lang} value={lang}>
                      {LANGUAGE_LABELS[lang]}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={isEducationalSimulation}
                onChange={(e) => setIsEducationalSimulation(e.target.checked)}
                className="rounded border-slate-300 text-teal-700 focus:ring-teal-600"
              />
              Mark as Educational Simulation (excluded from real analytics)
            </label>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
          {enabledPathways.map((opt) => {
            const active = pathway === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setPathway(opt.id);
                  if (opt.id === 'adr_patient') setReporterCategory('Patient / Consumer');
                }}
                className={`text-left rounded-lg border px-3 py-2 transition-colors ${
                  active
                    ? 'border-teal-600 bg-teal-50/80 dark:bg-teal-950/40 text-teal-900 dark:text-teal-200'
                    : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 text-slate-700 dark:text-slate-300'
                }`}
              >
                <div className="text-xs font-semibold flex items-center gap-1.5">
                  {opt.id === 'adr_patient' ? (
                    <UserRound className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <Stethoscope className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <span className="truncate">{opt.label}</span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">{opt.desc}</p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Form Body */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-6">
        <div className="border-b border-slate-100 dark:border-slate-800 pb-3">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            {isPatientMode ? t.heading : PATHWAY_OPTIONS.find((p) => p.id === pathway)?.label}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {isPatientMode
              ? t.subtitle
              : 'All sections follow ICH E2A / PvPI documentation structure. Incomplete genuine reports are flagged rather than discarded.'}
          </p>
        </div>

        {error && (
          <div className="rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 px-3 py-2 text-xs text-red-800 dark:text-red-300 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" /> {error}
          </div>
        )}
        {notice && (
          <div className="rounded-lg border border-teal-200 dark:border-teal-900/60 bg-teal-50 dark:bg-teal-950/30 px-3 py-2 text-xs text-teal-900 dark:text-teal-200">
            {notice}
          </div>
        )}

        {/* Section 1: Patient Information */}
        <section className="space-y-3">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {isPatientMode ? t.patientInfo : 'Section 1 — Patient / Subject Information (De-Identified)'}
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className={labelCls}>{isPatientMode ? t.codedIdLabel : 'Pseudonymous / Coded ID'}</label>
              <input
                value={codedIdentifier}
                onChange={(e) => setCodedIdentifier(e.target.value)}
                placeholder={t.codedIdHint}
                className={inputCls}
              />
            </div>
            {!isPatientMode && (
              <div>
                <label className={labelCls}>Initials (optional)</label>
                <input value={initials} onChange={(e) => setInitials(e.target.value)} placeholder="e.g., A.B." className={inputCls} />
              </div>
            )}
            <div>
              <label className={labelCls}>{isPatientMode ? t.ageLabel : 'Age (years)'}</label>
              <input type="number" min={0} max={130} value={ageYears} onChange={(e) => setAgeYears(e.target.value)} placeholder="e.g., 42" className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>{isPatientMode ? t.sexLabel : 'Sex'}</label>
              <select value={sex} onChange={(e) => setSex(e.target.value as any)} className={inputCls}>
                <option value="unknown">Unknown / Not specified</option>
                <option value="female">Female</option>
                <option value="male">Male</option>
                <option value="intersex">Intersex</option>
                <option value="other">Other</option>
                <option value="prefer_not_to_say">Prefer not to say</option>
              </select>
            </div>
            {!isPatientMode && (
              <>
                <div>
                  <label className={labelCls}>Age Group</label>
                  <select value={ageGroup} onChange={(e) => setAgeGroup(e.target.value as any)} className={inputCls}>
                    <option value="neonate">Neonate (0–28d)</option>
                    <option value="infant">Infant (1–12m)</option>
                    <option value="child">Child (1–11y)</option>
                    <option value="adolescent">Adolescent (12–17y)</option>
                    <option value="adult">Adult (18–64y)</option>
                    <option value="elderly">Elderly (65+y)</option>
                    <option value="unknown">Unknown</option>
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Weight (kg)</label>
                  <input type="number" min={0} value={weightKg} onChange={(e) => setWeightKg(e.target.value)} placeholder="e.g., 65" className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>Pregnancy Status</label>
                  <select value={pregnancyStatus} onChange={(e) => setPregnancyStatus(e.target.value as any)} className={inputCls}>
                    <option value="not_applicable">Not applicable</option>
                    <option value="pregnant">Pregnant</option>
                    <option value="not_pregnant">Not pregnant</option>
                    <option value="unknown">Unknown</option>
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Lactation Status</label>
                  <select value={lactationStatus} onChange={(e) => setLactationStatus(e.target.value as any)} className={inputCls}>
                    <option value="not_applicable">Not applicable</option>
                    <option value="lactating">Lactating</option>
                    <option value="not_lactating">Not lactating</option>
                    <option value="unknown">Unknown</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className={labelCls}>Relevant Medical History / Allergies</label>
                  <input value={medicalHistory} onChange={(e) => setMedicalHistory(e.target.value)} placeholder="e.g., penicillin allergy, renal impairment" className={inputCls} />
                </div>
                <div className="sm:col-span-2">
                  <label className={labelCls}>Comorbidities</label>
                  <input value={comorbidities} onChange={(e) => setComorbidities(e.target.value)} placeholder="e.g., hypertension, type 2 diabetes" className={inputCls} />
                </div>
              </>
            )}
          </div>
        </section>

        {/* Section 2: Suspected Product(s) */}
        <section className="space-y-3 border-t border-slate-100 dark:border-slate-800 pt-5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {isPatientMode ? '2. Suspected Medicine(s)' : 'Section 2 — Suspected Medicinal Product(s) / Vaccine'}
            </h3>
            <button
              type="button"
              onClick={() => setProducts((prev) => [...prev, newProduct('', 'suspected')])}
              className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline"
            >
              <Plus className="w-3.5 h-3.5" /> {isPatientMode ? t.addMedicine : 'Add Suspected Product'}
            </button>
          </div>
          {products.map((prod, idx) => (
            <div key={prod.id} className="rounded-lg border border-slate-200 dark:border-slate-800 p-3 space-y-3 bg-slate-50/40 dark:bg-slate-950/30">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">Product #{idx + 1}</span>
                {products.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setProducts((prev) => prev.filter((x) => x.id !== prod.id))}
                    className="text-red-600 hover:text-red-700 text-xs inline-flex items-center gap-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Remove
                  </button>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className={labelCls}>{isPatientMode ? t.medicineLabel : 'Generic / INN Name'}</label>
                  <input
                    value={prod.genericName}
                    onChange={(e) => setProducts((p) => p.map((x) => (x.id === prod.id ? { ...x, genericName: e.target.value } : x)))}
                    placeholder={t.medicinePlaceholder}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Brand Name</label>
                  <input
                    value={prod.brandName || ''}
                    onChange={(e) => setProducts((p) => p.map((x) => (x.id === prod.id ? { ...x, brandName: e.target.value } : x)))}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>{isPatientMode ? t.doseLabel : 'Dose / Strength / Frequency'}</label>
                  <input
                    value={prod.dose || ''}
                    onChange={(e) => setProducts((p) => p.map((x) => (x.id === prod.id ? { ...x, dose: e.target.value } : x)))}
                    placeholder="e.g., 500 mg BD"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Route</label>
                  <input
                    value={prod.route || ''}
                    onChange={(e) => setProducts((p) => p.map((x) => (x.id === prod.id ? { ...x, route: e.target.value } : x)))}
                    placeholder="e.g., Oral, IV, IM"
                    className={inputCls}
                  />
                </div>
                {!isPatientMode && (
                  <>
                    <div>
                      <label className={labelCls}>Indication</label>
                      <input
                        value={prod.indication || ''}
                        onChange={(e) => setProducts((p) => p.map((x) => (x.id === prod.id ? { ...x, indication: e.target.value } : x)))}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Start Date</label>
                      <input
                        type="date"
                        value={prod.startDate || ''}
                        onChange={(e) => setProducts((p) => p.map((x) => (x.id === prod.id ? { ...x, startDate: e.target.value } : x)))}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Stop Date</label>
                      <input
                        type="date"
                        value={prod.stopDate || ''}
                        onChange={(e) => setProducts((p) => p.map((x) => (x.id === prod.id ? { ...x, stopDate: e.target.value } : x)))}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Batch / Lot Number</label>
                      <input
                        value={prod.batchNumber || ''}
                        onChange={(e) => setProducts((p) => p.map((x) => (x.id === prod.id ? { ...x, batchNumber: e.target.value } : x)))}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Manufacturer</label>
                      <input
                        value={prod.manufacturer || ''}
                        onChange={(e) => setProducts((p) => p.map((x) => (x.id === prod.id ? { ...x, manufacturer: e.target.value } : x)))}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Expiry Date</label>
                      <input
                        type="date"
                        value={prod.expiryDate || ''}
                        onChange={(e) => setProducts((p) => p.map((x) => (x.id === prod.id ? { ...x, expiryDate: e.target.value } : x)))}
                        className={inputCls}
                      />
                    </div>
                  </>
                )}
              </div>
            </div>
          ))}

          {!isPatientMode && (
            <div className="pt-1 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-600 dark:text-slate-400">Concomitant / Interacting Medicines (Optional)</span>
                <button
                  type="button"
                  onClick={() => setConcomitants((prev) => [...prev, newProduct('', 'concomitant')])}
                  className="text-xs text-teal-700 dark:text-teal-400 hover:underline"
                >
                  + Add Concomitant Medicine
                </button>
              </div>
              {concomitants.map((cm) => (
                <div key={cm.id} className="grid grid-cols-1 sm:grid-cols-4 gap-2 items-end">
                  <input
                    placeholder="Generic name"
                    value={cm.genericName}
                    onChange={(e) => setConcomitants((p) => p.map((x) => (x.id === cm.id ? { ...x, genericName: e.target.value } : x)))}
                    className={inputCls}
                  />
                  <input
                    placeholder="Dose"
                    value={cm.dose || ''}
                    onChange={(e) => setConcomitants((p) => p.map((x) => (x.id === cm.id ? { ...x, dose: e.target.value } : x)))}
                    className={inputCls}
                  />
                  <input
                    placeholder="Indication"
                    value={cm.indication || ''}
                    onChange={(e) => setConcomitants((p) => p.map((x) => (x.id === cm.id ? { ...x, indication: e.target.value } : x)))}
                    className={inputCls}
                  />
                  <button
                    type="button"
                    onClick={() => setConcomitants((prev) => prev.filter((x) => x.id !== cm.id))}
                    className="text-xs text-red-600 py-2 text-left"
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Special Pathway Fields */}
        {['vaccine_aefi', 'pregnancy_lactation', 'medication_error', 'product_quality', 'lack_of_efficacy'].includes(pathway) && (
          <section className="space-y-3 border-t border-slate-100 dark:border-slate-800 pt-5">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Pathway-Specific Details ({PATHWAY_OPTIONS.find((p) => p.id === pathway)?.label})
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {pathway === 'vaccine_aefi' && (
                <>
                  <div>
                    <label className={labelCls}>Vaccine Name</label>
                    <input value={specialDetails.vaccineName || ''} onChange={(e) => setSpecialDetails((s) => ({ ...s, vaccineName: e.target.value }))} className={inputCls} />
                  </div>
                  <div>
                    <label className={labelCls}>Vaccine Lot / Batch</label>
                    <input value={specialDetails.vaccineLotNumber || ''} onChange={(e) => setSpecialDetails((s) => ({ ...s, vaccineLotNumber: e.target.value }))} className={inputCls} />
                  </div>
                  <div>
                    <label className={labelCls}>Dose Number (e.g., 1st, Booster)</label>
                    <input value={specialDetails.vaccineDoseNumber || ''} onChange={(e) => setSpecialDetails((s) => ({ ...s, vaccineDoseNumber: e.target.value }))} className={inputCls} />
                  </div>
                </>
              )}
              {pathway === 'pregnancy_lactation' && (
                <>
                  <div>
                    <label className={labelCls}>Gestational Week at Exposure</label>
                    <input type="number" min={1} max={44} value={specialDetails.gestationalWeekAtExposure ?? ''} onChange={(e) => setSpecialDetails((s) => ({ ...s, gestationalWeekAtExposure: e.target.value ? Number(e.target.value) : null }))} className={inputCls} />
                  </div>
                  <div>
                    <label className={labelCls}>Maternal Outcome</label>
                    <input value={specialDetails.maternalOutcome || ''} onChange={(e) => setSpecialDetails((s) => ({ ...s, maternalOutcome: e.target.value }))} className={inputCls} />
                  </div>
                  <div>
                    <label className={labelCls}>Fetal / Infant Outcome</label>
                    <input value={specialDetails.fetalOutcome || ''} onChange={(e) => setSpecialDetails((s) => ({ ...s, fetalOutcome: e.target.value }))} className={inputCls} />
                  </div>
                </>
              )}
              {pathway === 'medication_error' && (
                <>
                  <div>
                    <label className={labelCls}>Error Category</label>
                    <select value={specialDetails.errorType || ''} onChange={(e) => setSpecialDetails((s) => ({ ...s, errorType: e.target.value as PVMedicationErrorType }))} className={inputCls}>
                      <option value="">Select category…</option>
                      {MEDICATION_ERROR_TYPES.map((et) => <option key={et} value={et}>{et}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className={labelCls}>Stage Occurred</label>
                    <input value={specialDetails.errorStage || ''} onChange={(e) => setSpecialDetails((s) => ({ ...s, errorStage: e.target.value }))} placeholder="e.g., Ward dispensing" className={inputCls} />
                  </div>
                  <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 pt-6">
                    <input type="checkbox" checked={Boolean(specialDetails.reachedPatient)} onChange={(e) => setSpecialDetails((s) => ({ ...s, reachedPatient: e.target.checked }))} />
                    Error reached patient
                  </label>
                </>
              )}
              {pathway === 'product_quality' && (
                <>
                  <div>
                    <label className={labelCls}>Packaging Issue</label>
                    <input value={specialDetails.packagingIssue || ''} onChange={(e) => setSpecialDetails((s) => ({ ...s, packagingIssue: e.target.value }))} className={inputCls} />
                  </div>
                  <div>
                    <label className={labelCls}>Storage Conditions</label>
                    <input value={specialDetails.storageConditions || ''} onChange={(e) => setSpecialDetails((s) => ({ ...s, storageConditions: e.target.value }))} className={inputCls} />
                  </div>
                  <div>
                    <label className={labelCls}>Defect Description</label>
                    <input value={specialDetails.defectDescription || ''} onChange={(e) => setSpecialDetails((s) => ({ ...s, defectDescription: e.target.value }))} className={inputCls} />
                  </div>
                </>
              )}
              {pathway === 'lack_of_efficacy' && (
                <>
                  <div>
                    <label className={labelCls}>Prescribed Duration</label>
                    <input value={specialDetails.prescribedDuration || ''} onChange={(e) => setSpecialDetails((s) => ({ ...s, prescribedDuration: e.target.value }))} className={inputCls} />
                  </div>
                  <div className="sm:col-span-2">
                    <label className={labelCls}>Potential Confounding Factors (adherence, storage, resistance)</label>
                    <input value={specialDetails.confoundingFactors || ''} onChange={(e) => setSpecialDetails((s) => ({ ...s, confoundingFactors: e.target.value }))} className={inputCls} />
                  </div>
                </>
              )}
            </div>
          </section>
        )}

        {/* Section 3: Adverse Reaction(s) */}
        <section className="space-y-3 border-t border-slate-100 dark:border-slate-800 pt-5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {isPatientMode ? '3. Side Effect / Reaction Details' : 'Section 3 — Adverse Reaction(s) & Dechallenge / Rechallenge'}
            </h3>
            <button
              type="button"
              onClick={() => setReactions((prev) => [...prev, newReaction()])}
              className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline"
            >
              <Plus className="w-3.5 h-3.5" /> {isPatientMode ? t.addReaction : 'Add Reaction'}
            </button>
          </div>
          {reactions.map((rx, idx) => (
            <div key={rx.id} className="rounded-lg border border-slate-200 dark:border-slate-800 p-3 space-y-3 bg-slate-50/40 dark:bg-slate-950/30">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">Reaction #{idx + 1}</span>
                {reactions.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setReactions((prev) => prev.filter((x) => x.id !== rx.id))}
                    className="text-red-600 text-xs inline-flex items-center gap-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Remove
                  </button>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="sm:col-span-2">
                  <label className={labelCls}>{isPatientMode ? t.reactionLabel : 'Reaction Term / Verbatim Description'}</label>
                  <input
                    value={rx.reactionTerm}
                    onChange={(e) => setReactions((r) => r.map((x) => (x.id === rx.id ? { ...x, reactionTerm: e.target.value, verbatimTerm: e.target.value } : x)))}
                    placeholder={t.reactionPlaceholder}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>{isPatientMode ? t.onsetLabel : 'Onset Date'}</label>
                  <input
                    type="date"
                    value={rx.onsetDate || ''}
                    onChange={(e) => setReactions((r) => r.map((x) => (x.id === rx.id ? { ...x, onsetDate: e.target.value } : x)))}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>{isPatientMode ? t.stoppedMedicine : 'Dechallenge (Improved on stop?)'}</label>
                  <select
                    value={rx.dechallenge}
                    onChange={(e) => setReactions((r) => r.map((x) => (x.id === rx.id ? { ...x, dechallenge: e.target.value as PVDechallengeRechallenge } : x)))}
                    className={inputCls}
                  >
                    <option value="unknown">Unknown</option>
                    <option value="yes">Yes</option>
                    <option value="no">No</option>
                    <option value="not_applicable">Not applicable</option>
                  </select>
                </div>
                {!isPatientMode && (
                  <>
                    <div>
                      <label className={labelCls}>Rechallenge (Recurred on re-exposure?)</label>
                      <select
                        value={rx.rechallenge}
                        onChange={(e) => setReactions((r) => r.map((x) => (x.id === rx.id ? { ...x, rechallenge: e.target.value as PVDechallengeRechallenge } : x)))}
                        className={inputCls}
                      >
                        <option value="unknown">Unknown</option>
                        <option value="yes">Yes</option>
                        <option value="no">No</option>
                        <option value="not_applicable">Not applicable</option>
                      </select>
                    </div>
                    <div>
                      <label className={labelCls}>Reaction Outcome</label>
                      <select
                        value={rx.outcome}
                        onChange={(e) => setReactions((r) => r.map((x) => (x.id === rx.id ? { ...x, outcome: e.target.value as PVOutcome } : x)))}
                        className={inputCls}
                      >
                        <option value="unknown">Unknown</option>
                        <option value="recovered">Recovered</option>
                        <option value="recovering">Recovering</option>
                        <option value="not_recovered">Not recovered</option>
                        <option value="recovered_with_sequelae">Recovered with sequelae</option>
                        <option value="fatal">Fatal</option>
                      </select>
                    </div>
                    <div>
                      <label className={labelCls}>Relevant Labs / Clinical Findings</label>
                      <input
                        value={rx.laboratoryFindings || ''}
                        onChange={(e) => setReactions((r) => r.map((x) => (x.id === rx.id ? { ...x, laboratoryFindings: e.target.value } : x)))}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Treatment Provided</label>
                      <input
                        value={rx.treatmentProvided || ''}
                        onChange={(e) => setReactions((r) => r.map((x) => (x.id === rx.id ? { ...x, treatmentProvided: e.target.value } : x)))}
                        className={inputCls}
                      />
                    </div>
                  </>
                )}
              </div>
            </div>
          ))}
        </section>

        {/* Section 4: Seriousness (ICH E2A) vs Clinical Severity — Strictly Separated */}
        <section className="space-y-3 border-t border-slate-100 dark:border-slate-800 pt-5">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Section 4 — Seriousness (Regulatory ICH E2A) vs Clinical Severity (Intensity)
          </h3>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Note: A severe headache may be non-serious, while a mild birth defect is serious. Keep these two dimensions separate.
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <span className={labelCls}>{isPatientMode ? t.seriousnessLabel : 'ICH E2A Seriousness Criteria (leave unchecked if non-serious)'}</span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {SERIOUSNESS_OPTIONS.map((opt) => (
                  <label key={opt.id} className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 rounded-md border border-slate-200 dark:border-slate-800 px-2.5 py-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={seriousnessCriteria.includes(opt.id)}
                      onChange={() => toggleSeriousness(opt.id)}
                      className="rounded border-slate-300 text-red-700 focus:ring-red-600"
                    />
                    {opt.label}
                  </label>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 content-start">
              <div>
                <label className={labelCls}>{isPatientMode ? t.severityLabel : 'Clinical Severity (Intensity)'}</label>
                <select value={severity} onChange={(e) => setSeverity(e.target.value as PVSeverityLevel)} className={inputCls}>
                  <option value="not_assessed">Not assessed</option>
                  <option value="mild">Mild</option>
                  <option value="moderate">Moderate</option>
                  <option value="severe">Severe</option>
                </select>
              </div>
              <div>
                <label className={labelCls}>{isPatientMode ? t.outcomeLabel : 'Overall Outcome'}</label>
                <select value={overallOutcome} onChange={(e) => setOverallOutcome(e.target.value as PVOutcome)} className={inputCls}>
                  <option value="unknown">Unknown</option>
                  <option value="recovered">Recovered</option>
                  <option value="recovering">Recovering</option>
                  <option value="not_recovered">Not recovered</option>
                  <option value="recovered_with_sequelae">Recovered with sequelae</option>
                  <option value="fatal">Fatal</option>
                </select>
              </div>
            </div>
          </div>
        </section>

        {/* Section 5: Reporter & Attachments */}
        <section className="space-y-3 border-t border-slate-100 dark:border-slate-800 pt-5">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Section 5 — Reporter Details & Narrative
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {!isPatientMode && (
              <div>
                <label className={labelCls}>Reporter Category</label>
                <select value={reporterCategory} onChange={(e) => setReporterCategory(e.target.value as PVReporterCategory)} className={inputCls}>
                  {REPORTER_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
            )}
            <div>
              <label className={labelCls}>Reporter Name / Identifier</label>
              <input value={reporterName} onChange={(e) => setReporterName(e.target.value)} placeholder="Optional if anonymous" className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Contact Email (for follow-up)</label>
              <input type="email" value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} placeholder="name@institution.edu" className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Country / State</label>
              <div className="flex gap-2">
                <input value={country} onChange={(e) => setCountry(e.target.value)} placeholder="India" className={inputCls} />
                <input value={stateRegion} onChange={(e) => setStateRegion(e.target.value)} placeholder="State" className={inputCls} />
              </div>
            </div>
            {!isPatientMode && (
              <>
                <div className="sm:col-span-2">
                  <label className={labelCls}>Hospital / Institution / Pharmacy</label>
                  <input value={institution} onChange={(e) => setInstitution(e.target.value)} className={inputCls} />
                </div>
                <div className="sm:col-span-2">
                  <label className={labelCls}>Department</label>
                  <input value={department} onChange={(e) => setDepartment(e.target.value)} className={inputCls} />
                </div>
              </>
            )}
          </div>
          <div>
            <label className={labelCls}>{isPatientMode ? t.storyLabel : 'Clinical Case Narrative (chronological summary)'}</label>
            <textarea
              rows={4}
              value={narrative}
              onChange={(e) => setNarrative(e.target.value)}
              placeholder={t.storyPlaceholder}
              className={inputCls}
            />
          </div>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800">
              <Paperclip className="w-3.5 h-3.5" /> Add Supporting File Metadata (max {bootstrap.settings.maxAttachmentSizeMb || 15} MB)
              <input type="file" multiple className="sr-only" onChange={handleAttachmentSelect} accept=".pdf,.docx,.txt,.csv,.png,.jpg,.jpeg,.webp" />
            </label>
            {attachments.length > 0 && (
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {attachments.map((a) => a.fileName).join(' · ')}
              </span>
            )}
          </div>
        </section>

        {/* Section 6: Consent, Privacy & Submit */}
        <section className="space-y-3 border-t border-slate-100 dark:border-slate-800 pt-5">
          <div className="space-y-2 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 p-3.5 text-xs text-slate-700 dark:text-slate-300">
            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={consentAcknowledged}
                onChange={(e) => setConsentAcknowledged(e.target.checked)}
                className="mt-0.5 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
              />
              <span>{isPatientMode ? t.consentLabel : bootstrap.settings.consentText}</span>
            </label>
            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={privacyNoticeAccepted}
                onChange={(e) => setPrivacyNoticeAccepted(e.target.checked)}
                className="mt-0.5 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
              />
              <span>{isPatientMode ? t.privacyLabel : bootstrap.settings.privacyNoticeText}</span>
            </label>
          </div>

          {previewOpen && (
            <div className="rounded-lg border border-teal-200 dark:border-teal-900 bg-teal-50/40 dark:bg-teal-950/20 p-4 text-xs space-y-1.5">
              <p className="font-semibold text-slate-900 dark:text-slate-100">Report Preview (Before Saving)</p>
              <p>Pathway: <strong>{pathway}</strong> · Simulation: <strong>{isEducationalSimulation ? 'Yes' : 'No (Real)'}</strong></p>
              <p>Patient: {codedIdentifier || 'PSEUDONYM'} · {ageYears || ageGroup} · {sex}</p>
              <p>Suspected Products: {products.map((p) => p.genericName || p.brandName).filter(Boolean).join(', ') || 'None entered'}</p>
              <p>Reactions: {reactions.map((r) => r.reactionTerm).filter(Boolean).join(', ') || 'None entered'}</p>
              <p>Seriousness: {seriousnessCriteria.length ? seriousnessCriteria.join(', ') : 'Non-Serious'} · Severity: {severity}</p>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={busy}
              onClick={handleSaveDraft}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60"
            >
              <Save className="w-3.5 h-3.5" /> {t.saveDraft}
            </button>
            <button
              type="button"
              onClick={() => setPreviewOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              {previewOpen ? 'Hide Preview' : t.preview}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={handleSubmit}
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white px-4 py-2 text-xs font-semibold disabled:opacity-60"
            >
              {busy ? 'Saving…' : t.submit}
            </button>
          </div>
        </section>
      </div>
    </div>
  );
};
