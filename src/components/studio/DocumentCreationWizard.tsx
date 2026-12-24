import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Compass,
  FilePlus2,
  FileText,
  FlaskConical,
  GraduationCap,
  Loader2,
  Plus,
  Search,
  Sparkles,
  Stethoscope,
  Upload,
} from 'lucide-react';
import type {
  CitationStyleKey,
  DocumentPricingBreakdown,
  DocumentSection,
  EnglishLanguageLevel,
  ExplanationStyle,
  LengthOption,
  MembershipPlan,
  RxDocument,
  StudioDocType,
  StudioPricingConfig,
  UserStudioWallet,
  VisualContentType,
  WritingCategoryTaxonomy,
  WritingDocumentTypeDefinition,
  WritingTemplateDefinition,
} from '../../types/writingStudioTypes';
import {
  CITATION_STYLES_CATALOG,
  DEFAULT_WRITING_TEMPLATES,
  WRITING_DOCUMENT_TYPE_CATALOG,
  findDocTypeDefinition,
} from '../../data/writingStudioCatalog';
import { StudioService } from '../../services/studioService';
import { WritingStudioClientService } from '../../services/writingStudioFirestoreService';
import { countWordsFromText } from '../../utils/citationFormatter';

interface DocumentCreationWizardProps {
  onStartGeneration: (params: any) => void;
  onCreatedDirectDocument?: (doc: RxDocument) => void;
  docTypes?: WritingDocumentTypeDefinition[];
  templates?: WritingTemplateDefinition[];
  pricingConfig: StudioPricingConfig;
  userWallet: UserStudioWallet;
  membershipPlans: MembershipPlan[];
  initialProjectContext?: any;
}

const TAXONOMY_TABS: Array<{ id: WritingCategoryTaxonomy; label: string; countHint: string }> = [
  { id: 'research', label: 'Research Documents', countHint: '28+ types' },
  { id: 'academic', label: 'Academic & Thesis', countHint: '19+ types' },
  { id: 'clinical', label: 'Clinical & Healthcare', countHint: '13 types' },
  { id: 'pharma', label: 'Pharma Industry & QA', countHint: '20 types' },
  { id: 'general', label: 'General & Formal', countHint: '14 types' },
  { id: 'presentation', label: 'Presentations & Posters', countHint: 'Decks' },
  { id: 'custom', label: 'Custom Builder', countHint: 'Define Own' },
];

export const DocumentCreationWizard: React.FC<DocumentCreationWizardProps> = ({
  onStartGeneration,
  onCreatedDirectDocument,
  docTypes = WRITING_DOCUMENT_TYPE_CATALOG,
  templates = DEFAULT_WRITING_TEMPLATES,
  pricingConfig,
  userWallet,
  membershipPlans,
  initialProjectContext,
}) => {
  const [category, setCategory] = useState<WritingCategoryTaxonomy>('research');
  const [typeSearch, setTypeSearch] = useState('');
  const [selectedTypeId, setSelectedTypeId] = useState<StudioDocType>('research-paper');
  const [creationMode, setCreationMode] = useState<'blank' | 'template' | 'ai-outline' | 'ai-draft' | 'import'>('blank');

  // Form Metadata
  const [title, setTitle] = useState(initialProjectContext?.title || '');
  const [subject, setSubject] = useState(initialProjectContext?.discipline || 'Pharmaceutical Sciences');
  const [authorsText, setAuthorsText] = useState('');
  const [affiliation, setAffiliation] = useState('');
  const [citationStyle, setCitationStyle] = useState<CitationStyleKey>('Vancouver');
  const [languageLevel, setLanguageLevel] = useState<EnglishLanguageLevel>('advanced');
  const [explanationStyle, setExplanationStyle] = useState<ExplanationStyle>('research-oriented');
  const [lengthOption, setLengthOption] = useState<LengthOption>('detailed');
  const [selectedTemplateId, setSelectedTemplateId] = useState(templates[0]?.id || '');
  const [customFields, setCustomFields] = useState<Record<string, string>>({});
  const [customTypeName, setCustomTypeName] = useState('');
  const [customSectionList, setCustomSectionList] = useState('Title, Background, Objectives, Methodology, Analysis, Conclusion, References');

  const [isCreating, setIsCreating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const visibleTypes = useMemo(() => {
    const q = typeSearch.trim().toLowerCase();
    return docTypes.filter((t) => {
      if (!t.isEnabled) return false;
      if (q) {
        return t.label.toLowerCase().includes(q) || t.description.toLowerCase().includes(q);
      }
      return t.category === category;
    });
  }, [docTypes, category, typeSearch]);

  const activeTypeDef = useMemo(() => findDocTypeDefinition(selectedTypeId), [selectedTypeId]);

  const pricingBreakdown: DocumentPricingBreakdown = useMemo(
    () =>
      StudioService.calculatePrice({
        docType: selectedTypeId,
        pagesCount: activeTypeDef.defaultPages,
        wordsCount: activeTypeDef.defaultWords,
        slidesCount: activeTypeDef.defaultSlides,
        visualOptions: ['tables'] as VisualContentType[],
        lengthOption,
        pricingConfig,
        userWallet,
        membershipPlans,
      }),
    [selectedTypeId, activeTypeDef, lengthOption, pricingConfig, userWallet, membershipPlans]
  );

  const buildSectionsFromDefinition = (def: WritingDocumentTypeDefinition): DocumentSection[] => {
    if (selectedTypeId === 'custom-document-type' && customSectionList.trim()) {
      return customSectionList
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .map((name, idx) => ({
          id: `sec_cust_${idx + 1}_${Date.now()}`,
          title: `${idx + 1}. ${name}`,
          content: '',
          order: idx + 1,
          originType: 'user-provided' as const,
          status: 'not-started' as const,
          enabled: true,
          wordCount: 0,
        }));
    }
    return def.defaultSections.map((s, idx) => ({
      id: `sec_${s.key}_${idx + 1}`,
      key: s.key,
      title: s.title,
      subtitle: s.description,
      content: '',
      order: idx + 1,
      originType: s.key === 'results' ? ('user-provided' as const) : ('ai-draft' as const),
      status: 'not-started' as const,
      targetWords: s.targetWords,
      enabled: true,
      wordCount: 0,
    }));
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsCreating(true);
    setErrorMsg(null);
    try {
      const isBinary = /\.(docx|pdf)$/i.test(file.name);
      let payload: any = { fileName: file.name, mimeType: file.type };
      if (isBinary) {
        const buf = await file.arrayBuffer();
        const bytes = new Uint8Array(buf);
        let bin = '';
        for (let i = 0; i < bytes.byteLength; i++) bin += String.fromCharCode(bytes[i]);
        payload.contentBase64 = btoa(bin);
      } else {
        payload.textContent = await file.text();
      }
      const imported = await WritingStudioClientService.importFile(payload);
      const created = await WritingStudioClientService.createDocument({
        title: title.trim() || imported.title,
        docCategory: activeTypeDef.legacyCategory,
        docType: selectedTypeId,
        topic: title.trim() || imported.title,
        subject,
        citationStyle,
        languageLevel,
        explanationStyle,
        sections: imported.sections.length > 0 ? imported.sections : buildSectionsFromDefinition(activeTypeDef),
        references: imported.references,
        contentHtml: imported.htmlContent || '',
        rawMarkdownContent: imported.rawText,
        targetWords: countWordsFromText(imported.rawText),
        targetPages: Math.max(1, Math.ceil(countWordsFromText(imported.rawText) / 350)),
        metadata: { authors: authorsText ? authorsText.split(',').map((a) => a.trim()) : [], affiliation, customFields },
      });
      if (imported.warnings?.length) {
        setErrorMsg(`Imported with notes: ${imported.warnings.join(' | ')}`);
      }
      if (onCreatedDirectDocument) onCreatedDirectDocument(created);
    } catch (err: any) {
      setErrorMsg(err?.message || 'File import failed.');
    } finally {
      setIsCreating(false);
    }
  };

  const handleCreate = async () => {
    setErrorMsg(null);
    const effectiveTitle =
      title.trim() ||
      (selectedTypeId === 'custom-document-type' && customTypeName.trim() ? customTypeName.trim() : '') ||
      `${activeTypeDef.label} Draft`;

    if (creationMode === 'ai-draft') {
      onStartGeneration({
        docType: selectedTypeId,
        topic: effectiveTitle,
        subject,
        keywords: [],
        researchArea: subject,
        learningObjective: customFields.studyAim || '',
        languageLevel,
        explanationStyle,
        visualOptions: ['tables'] as VisualContentType[],
        lengthOption,
        targetWords: activeTypeDef.defaultWords,
        targetPages: activeTypeDef.defaultPages,
        targetSlides: activeTypeDef.defaultSlides,
        pricingBreakdown,
      });
      return;
    }

    setIsCreating(true);
    try {
      let sections = buildSectionsFromDefinition(activeTypeDef);
      let tplMeta: any = {};

      if (creationMode === 'template') {
        const tpl = templates.find((t) => t.id === selectedTemplateId) || templates[0];
        if (tpl) {
          sections = tpl.sections.map((s, idx) => ({
            id: `sec_tpl_${s.key}_${idx + 1}`,
            key: s.key,
            title: s.title,
            subtitle: s.subtitle,
            content: s.starterContent,
            htmlContent: s.starterContent,
            order: idx + 1,
            originType: 'user-provided' as const,
            status: 'draft' as const,
            targetWords: s.targetWords,
            enabled: true,
            wordCount: countWordsFromText(s.starterContent),
          }));
          tplMeta = {
            templateId: tpl.id,
            targetJournalOrUniversity: tpl.institutionOrJournal,
            fontFamily: tpl.pageLayout.fontFamily,
            fontSize: tpl.pageLayout.fontSize,
            lineSpacing: tpl.pageLayout.lineSpacing,
            showToc: tpl.pageLayout.showToc,
            showPageNumbers: tpl.pageLayout.showPageNumbers,
          };
        }
      } else if (creationMode === 'ai-outline') {
        try {
          const aiRes = await WritingStudioClientService.runAIAction({
            action: 'outline',
            documentType: selectedTypeId,
            title: effectiveTitle,
            text: `Generate a structured academic outline for ${activeTypeDef.label}: ${effectiveTitle}. Subject: ${subject}`,
            languageLevel,
          });
          if (aiRes.result?.generatedText) {
            sections[0] = {
              ...sections[0],
              content: String(aiRes.result.generatedText),
              wordCount: countWordsFromText(String(aiRes.result.generatedText)),
            };
          }
        } catch (err: any) {
          setErrorMsg(err?.message || 'AI outline skipped; created blank structured manuscript instead.');
        }
      }

      const created = await WritingStudioClientService.createDocument({
        title: effectiveTitle,
        docCategory: activeTypeDef.legacyCategory,
        docType: selectedTypeId,
        topic: effectiveTitle,
        subject,
        citationStyle,
        languageLevel,
        explanationStyle,
        lengthOption,
        targetWords: activeTypeDef.defaultWords,
        targetPages: activeTypeDef.defaultPages,
        targetSlides: activeTypeDef.defaultSlides,
        sections,
        metadata: {
          ...tplMeta,
          authors: authorsText ? authorsText.split(',').map((a) => a.trim()).filter(Boolean) : [],
          affiliation,
          customFields,
        },
        pricingBreakdown,
      });

      if (onCreatedDirectDocument) onCreatedDirectDocument(created);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not create document.');
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Banner */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-slate-900 font-serif">Create Academic, Clinical or Regulatory Manuscript</h2>
            <p className="text-xs text-slate-500 mt-1">
              Select from {docTypes.length}+ specialized scientific, thesis, case report, SOP, and publication document architectures.
            </p>
          </div>
          <div className="relative w-full lg:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={typeSearch}
              onChange={(e) => setTypeSearch(e.target.value)}
              placeholder="Search 95+ document types..."
              className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-hidden focus:border-blue-500"
            />
          </div>
        </div>

        {/* Category Selector */}
        {!typeSearch.trim() && (
          <div className="flex flex-wrap gap-1.5 mt-4 pt-4 border-t border-slate-100">
            {TAXONOMY_TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setCategory(t.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                  category === t.id
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {t.label} <span className="opacity-70 font-normal">({t.countHint})</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Main Split: Document Type Grid + Configuration */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Type Selector */}
        <div className="lg:col-span-6 bg-white rounded-2xl p-5 border border-slate-200 space-y-3">
          <div className="text-xs font-bold text-slate-700 uppercase tracking-wider">
            1. Document Type ({visibleTypes.length})
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[520px] overflow-y-auto pr-1">
            {visibleTypes.map((t) => {
              const selected = selectedTypeId === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setSelectedTypeId(t.id);
                    setCitationStyle(t.recommendedCitationStyle);
                  }}
                  className={`p-3 rounded-xl border text-left transition cursor-pointer space-y-1 ${
                    selected
                      ? 'border-blue-600 bg-blue-50/70 ring-1 ring-blue-500/20'
                      : 'border-slate-200 hover:border-slate-300 bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5 truncate">
                      <span>{t.icon}</span>
                      <span className="truncate">{t.label}</span>
                    </span>
                    <span className="text-[10px] text-slate-500 tabular-nums shrink-0">
                      {t.defaultSections.length} sec
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 line-clamp-2">{t.description}</p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Dynamic Details & Start Mode */}
        <div className="lg:col-span-6 space-y-4">
          {/* Mandatory Disclaimers if clinical/pharma */}
          {activeTypeDef.requiresDeidentificationBanner && (
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-300 text-xs text-amber-950 flex items-start gap-2">
              <Stethoscope className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <span>
                <strong>Clinical Safety Notice:</strong> De-identify all patient records before entering case details. Outputs are drafting aids, not diagnostic medical advice.
              </span>
            </div>
          )}
          {activeTypeDef.requiresDraftRegulatoryBanner && (
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-300 text-xs text-amber-950 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <span>
                <strong>Draft Regulatory / QA Document:</strong> Must undergo Qualified Person / Quality Assurance verification and site SOP sign-off prior to official use.
              </span>
            </div>
          )}

          <div className="bg-white rounded-2xl p-5 border border-slate-200 space-y-4">
            <div className="text-xs font-bold text-slate-700 uppercase tracking-wider">
              2. Manuscript Details — {activeTypeDef.label}
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Working Document Title</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={`e.g. ${activeTypeDef.label} on Metformin Sustained-Release Matrix`}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-hidden focus:border-blue-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Discipline / Subject</label>
                  <input
                    type="text"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Citation Style</label>
                  <select
                    value={citationStyle}
                    onChange={(e) => setCitationStyle(e.target.value as CitationStyleKey)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white"
                  >
                    {CITATION_STYLES_CATALOG.map((cs) => (
                      <option key={cs.id} value={cs.id}>
                        {cs.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  value={authorsText}
                  onChange={(e) => setAuthorsText(e.target.value)}
                  placeholder="Authors (comma-separated)"
                  className="px-3 py-2 border border-slate-200 rounded-xl"
                />
                <input
                  type="text"
                  value={affiliation}
                  onChange={(e) => setAffiliation(e.target.value)}
                  placeholder="Institution / Department"
                  className="px-3 py-2 border border-slate-200 rounded-xl"
                />
              </div>

              {/* Dynamic Fields from activeTypeDef */}
              {activeTypeDef.dynamicFields.length > 0 && (
                <div className="pt-2 border-t border-slate-100 space-y-2.5">
                  {activeTypeDef.dynamicFields.map((field) => (
                    <div key={field.key}>
                      <label className="block font-semibold text-slate-700 mb-1">{field.label}</label>
                      {field.type === 'select' ? (
                        <select
                          value={customFields[field.key] || ''}
                          onChange={(e) => setCustomFields({ ...customFields, [field.key]: e.target.value })}
                          className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white"
                        >
                          <option value="">Select…</option>
                          {(field.options || []).map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <input
                          type="text"
                          value={customFields[field.key] || ''}
                          onChange={(e) => setCustomFields({ ...customFields, [field.key]: e.target.value })}
                          placeholder={field.placeholder || ''}
                          className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                        />
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* Custom Document Builder Fields */}
              {selectedTypeId === 'custom-document-type' && (
                <div className="pt-2 border-t border-slate-100 space-y-2">
                  <input
                    type="text"
                    value={customTypeName}
                    onChange={(e) => setCustomTypeName(e.target.value)}
                    placeholder="Custom document format name"
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                  />
                  <input
                    type="text"
                    value={customSectionList}
                    onChange={(e) => setCustomSectionList(e.target.value)}
                    placeholder="Comma-separated section titles"
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                  />
                </div>
              )}
            </div>

            {/* 3. Creation Method */}
            <div className="pt-3 border-t border-slate-100 space-y-3">
              <div className="text-xs font-bold text-slate-700 uppercase tracking-wider">3. Creation Method</div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
                {[
                  { id: 'blank', label: 'Structured Blank' },
                  { id: 'template', label: 'From Template' },
                  { id: 'ai-outline', label: 'AI Outline' },
                  { id: 'ai-draft', label: 'AI Full Draft' },
                  { id: 'import', label: 'Import File' },
                ].map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setCreationMode(m.id as any)}
                    className={`py-2 px-2 rounded-xl border font-semibold cursor-pointer text-center ${
                      creationMode === m.id
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              {creationMode === 'template' && (
                <select
                  aria-label="Choose starting template"
                  value={selectedTemplateId}
                  onChange={(e) => setSelectedTemplateId(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white"
                >
                  {templates.map((tpl) => (
                    <option key={tpl.id} value={tpl.id}>
                      {tpl.name} — {tpl.institutionOrJournal} ({tpl.citationStyle})
                    </option>
                  ))}
                </select>
              )}

              {errorMsg && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
                  {errorMsg}
                </div>
              )}

              {creationMode === 'import' ? (
                <div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".docx,.pdf,.txt,.md,.html,.csv,.ris,.bib,.bibtex"
                    onChange={handleImportFile}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={isCreating}
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {isCreating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                    <span>Select DOCX, PDF, TXT, MD, CSV, RIS or BibTeX File</span>
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={isCreating}
                  onClick={handleCreate}
                  className="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer"
                >
                  {isCreating ? <Loader2 className="w-4 h-4 animate-spin" /> : <FilePlus2 className="w-4 h-4" />}
                  <span>
                    {creationMode === 'ai-draft'
                      ? 'Proceed to AI Draft Synthesis'
                      : `Create ${activeTypeDef.label} Workspace`}
                  </span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
