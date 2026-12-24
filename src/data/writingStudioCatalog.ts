import type {
  WritingDocumentTypeDefinition,
  WritingTemplateDefinition,
  WritingPromptConfig,
  WritingSettingsDoc,
  NaturalWritingMode,
  CitationStyleKey,
  WritingCategoryTaxonomy,
} from '../types/writingStudioTypes';

export const RESEARCH_PAPER_19_SECTIONS = [
  { key: 'title', title: '1. Title Page & Running Head', description: 'Concise declarative title, authors, affiliations, and running head.', required: true, targetWords: 60 },
  { key: 'abstract', title: '2. Structured Abstract', description: 'Background, Methods, Results, and Conclusion summary.', required: true, targetWords: 250 },
  { key: 'keywords', title: '3. Keywords / MeSH Terms', description: '5–8 standardized indexing keywords.', required: true, targetWords: 30 },
  { key: 'introduction', title: '4. Introduction', description: 'Disease or formulation context and therapeutic importance.', required: true, targetWords: 500 },
  { key: 'rationale', title: '5. Background & Scientific Rationale', description: 'Physicochemical, pharmacological, or clinical justification.', required: true, targetWords: 350 },
  { key: 'literature-review', title: '6. Literature Review', description: 'Synthesis of peer-reviewed evidence and comparative methods.', required: true, targetWords: 650 },
  { key: 'research-gap', title: '7. Research Gap', description: 'Unresolved scientific, formulation, or clinical evidence barrier.', required: true, targetWords: 200 },
  { key: 'research-question', title: '8. Research Question', description: 'Testable scientific question guiding the study.', required: true, targetWords: 120 },
  { key: 'aim', title: '9. Aim of the Study', description: 'Primary overarching scientific objective.', required: true, targetWords: 100 },
  { key: 'objectives', title: '10. Specific Objectives', description: 'Stepwise SMART experimental or clinical milestones.', required: true, targetWords: 200 },
  { key: 'hypothesis', title: '11. Hypothesis', description: 'Null (H0) and alternative (H1) mechanistic hypotheses.', required: true, targetWords: 150 },
  { key: 'methodology', title: '12. Materials & Methodology', description: 'Reproducible protocol, reagents, instruments, and ethical/study parameters.', required: true, targetWords: 700 },
  { key: 'statistical-plan', title: '13. Statistical & Analytical Plan', description: 'Sample size rationale, software, and inferential tests (no invented results).', required: false, targetWords: 200 },
  { key: 'results', title: '14. Results & Observations', description: 'Observed data tables/figures entered by researcher (never fabricate values).', required: true, targetWords: 500 },
  { key: 'discussion', title: '15. Discussion', description: 'Interpretation of observations against literature and mechanism.', required: true, targetWords: 650 },
  { key: 'conclusion', title: '16. Conclusion', description: 'Direct conclusions grounded strictly in observed findings.', required: true, targetWords: 250 },
  { key: 'limitations', title: '17. Limitations', description: 'Transparent study constraints and bias considerations.', required: true, targetWords: 200 },
  { key: 'future-research', title: '18. Future Research & Declarations', description: 'Next translational steps, Ethics/Funding/COI declarations.', required: true, targetWords: 220 },
  { key: 'references', title: '19. References', description: 'Formatted verified bibliography.', required: true, targetWords: 300 },
];

export const CASE_REPORT_14_SECTIONS = [
  { key: 'title', title: '1. Case Report Title', description: 'Clear clinical title naming presentation, intervention, or ADR and "Case Report".', required: true, targetWords: 30 },
  { key: 'abstract', title: '2. Clinical Abstract', description: 'Background, Case Presentation, Management, and Clinical Takeaway.', required: true, targetWords: 200 },
  { key: 'keywords', title: '3. Clinical Keywords', description: '4–6 clinical & pharmacotherapy MeSH keywords.', required: true, targetWords: 25 },
  { key: 'introduction', title: '4. Introduction', description: 'Why this clinical case is uncommon or instructive.', required: true, targetWords: 300 },
  { key: 'patient-info', title: '5. Patient Information (De-identified)', description: 'Age bracket, sex, chief complaint, comorbidities (no PII).', required: true, targetWords: 250 },
  { key: 'clinical-findings', title: '6. Clinical Findings & Physical Exam', description: 'Baseline vitals, physical exam, and pertinent clinical findings.', required: true, targetWords: 250 },
  { key: 'timeline', title: '7. Clinical Timeline', description: 'Chronological progression of symptoms, dosing, and outcomes.', required: true, targetWords: 200 },
  { key: 'diagnostic-assessment', title: '8. Diagnostic Assessment & Labs', description: 'Diagnostic workup, lab panels, imaging, and differential diagnosis.', required: true, targetWords: 300 },
  { key: 'therapeutic-intervention', title: '9. Therapeutic Intervention', description: 'Pharmacotherapy regimens, dose adjustments, or drug withdrawal.', required: true, targetWords: 300 },
  { key: 'follow-up-outcomes', title: '10. Follow-Up & Outcomes', description: 'Clinician- and patient-assessed recovery, tolerability, and adherence.', required: true, targetWords: 250 },
  { key: 'adr-causality', title: '11. ADR / Causality & Pharmacist Assessment', description: 'Naranjo or WHO-UMC causality notes if adverse reaction suspected.', required: false, targetWords: 200 },
  { key: 'discussion', title: '12. Discussion & Literature Context', description: 'Comparison with published cases and pharmacological mechanism.', required: true, targetWords: 500 },
  { key: 'patient-consent', title: '13. Ethics, Consent & Patient Perspective', description: 'De-identification confirmation and informed consent statement.', required: true, targetWords: 120 },
  { key: 'references', title: '14. Clinical Conclusion & References', description: 'Takeaway clinical pearl and verified references.', required: true, targetWords: 200 },
];

export const THESIS_18_CHAPTERS = [
  { key: 'title-page', title: '1. Title Page & Institutional Cover', description: 'University title, degree program, department, candidate & guide.', required: true, targetWords: 80 },
  { key: 'declaration', title: '2. Candidate Declaration', description: 'Originality and academic ethics declaration.', required: true, targetWords: 120 },
  { key: 'certificate', title: '3. Supervisor & Head Certificate', description: 'Formal supervision certification template.', required: true, targetWords: 120 },
  { key: 'abstract', title: '4. Executive Abstract / Synopsis', description: 'Structured dissertation summary.', required: true, targetWords: 450 },
  { key: 'acknowledgments', title: '5. Acknowledgments', description: 'Institutional, mentor, and funding acknowledgments.', required: false, targetWords: 200 },
  { key: 'abbreviations', title: '6. List of Abbreviations & Symbols', description: 'Alphabetized scientific symbols and acronyms.', required: false, targetWords: 250 },
  { key: 'toc', title: '7. Table of Contents', description: 'Chapter and section hierarchy index.', required: true, targetWords: 150 },
  { key: 'tables-figures-list', title: '8. List of Tables & Figures', description: 'Numbered index of thesis tables and figures.', required: false, targetWords: 150 },
  { key: 'ch1-introduction', title: 'Chapter 1: Introduction & Background', description: 'Disease burden, drug profile, and problem framing.', required: true, targetWords: 1500 },
  { key: 'ch2-literature', title: 'Chapter 2: Comprehensive Literature Review', description: 'Chronological and thematic literature synthesis.', required: true, targetWords: 3000 },
  { key: 'ch3-aim-objectives', title: 'Chapter 3: Research Gap, Aim & Objectives', description: 'Rationalized objectives, hypothesis, and work plan.', required: true, targetWords: 600 },
  { key: 'ch4-methodology', title: 'Chapter 4: Materials & Experimental Methodology', description: 'Detailed drugs, excipients, instruments, DoE, and protocols.', required: true, targetWords: 2200 },
  { key: 'ch5-results', title: 'Chapter 5: Results & Empirical Observations', description: 'Verified experimental outputs, spectra, dissolution tables.', required: true, targetWords: 2000 },
  { key: 'ch6-discussion', title: 'Chapter 6: Mechanistic Discussion', description: 'Interpretation of results against hypotheses and literature.', required: true, targetWords: 1800 },
  { key: 'ch7-conclusion', title: 'Chapter 7: Summary & Conclusion', description: 'Synthesis of validated deliverables and significance.', required: true, targetWords: 700 },
  { key: 'ch8-future', title: 'Chapter 8: Limitations & Future Scope', description: 'Next translational / scale-up / in-vivo studies.', required: true, targetWords: 400 },
  { key: 'references', title: 'Bibliography / References', description: 'Master thesis bibliography.', required: true, targetWords: 800 },
  { key: 'appendices', title: 'Appendices & Ethical Approvals', description: 'Supplementary protocols, spectra, IEC/IAEC letters.', required: false, targetWords: 300 },
];

export const SYNOPSIS_15_SECTIONS = [
  { key: 'title', title: '1. Proposed Study Title', description: 'Concise, approval-ready research title.', required: true, targetWords: 40 },
  { key: 'introduction', title: '2. Introduction (Proposed Context)', description: 'Clinical/pharmaceutical significance of proposed work.', required: true, targetWords: 350 },
  { key: 'rationale', title: '3. Need & Scientific Rationale', description: 'Why this study should be undertaken.', required: true, targetWords: 250 },
  { key: 'literature-summary', title: '4. Brief Review of Literature', description: 'Key prior work supporting the proposed design.', required: true, targetWords: 500 },
  { key: 'research-gap', title: '5. Identified Research Gap', description: 'Specific gap the synopsis targets.', required: true, targetWords: 180 },
  { key: 'research-question', title: '6. Research Question & Hypothesis', description: 'Proposed question and directional hypotheses.', required: true, targetWords: 150 },
  { key: 'aim', title: '7. Proposed Aim', description: 'Overarching objective of the proposed project.', required: true, targetWords: 80 },
  { key: 'objectives', title: '8. Specific Objectives', description: 'Measurable deliverables planned for completion.', required: true, targetWords: 200 },
  { key: 'study-design', title: '9. Proposed Study Design & Setting', description: 'Experimental / observational / clinical architecture.', required: true, targetWords: 300 },
  { key: 'materials-methods', title: '10. Proposed Materials, Participants & Methods', description: 'Inclusion/exclusion criteria or planned formulation materials.', required: true, targetWords: 450 },
  { key: 'sample-stats', title: '11. Sample Size & Proposed Statistical Plan', description: 'Planned statistical software & tests (requires researcher verification).', required: true, targetWords: 180 },
  { key: 'ethics', title: '12. Ethical & Regulatory Considerations', description: 'IEC/IRB/IAEC approvals and confidentiality safeguards.', required: true, targetWords: 150 },
  { key: 'timeline', title: '13. Proposed Work Timeline / Gantt Schedule', description: 'Phase-wise semester/month schedule.', required: true, targetWords: 150 },
  { key: 'expected-outcomes', title: '14. Expected Outcomes (Proposed Only)', description: 'Anticipated scientific deliverables clearly marked as proposed.', required: true, targetWords: 180 },
  { key: 'references', title: '15. Preliminary References', description: 'Verified foundational citations.', required: true, targetWords: 200 },
];

export const SYSTEMATIC_REVIEW_SECTIONS = [
  { key: 'title', title: '1. Review Title (PRISMA Compliant)', description: 'Identifies report as systematic review or scoping review.', required: true, targetWords: 40 },
  { key: 'abstract', title: '2. Structured Abstract', description: 'Objectives, Eligibility Criteria, Sources, Risk of Bias, Synthesis, Limitations.', required: true, targetWords: 250 },
  { key: 'pico', title: '3. PICO / PECO Framework & Review Question', description: 'Population, Intervention/Exposure, Comparator, Outcome.', required: true, targetWords: 200 },
  { key: 'introduction', title: '4. Rationale & Objectives', description: 'Why a systematic synthesis is required now.', required: true, targetWords: 400 },
  { key: 'eligibility', title: '5. Eligibility Criteria', description: 'Explicit inclusion and exclusion criteria.', required: true, targetWords: 250 },
  { key: 'search-strategy', title: '6. Information Sources & Search Strategy', description: 'Databases searched, Boolean queries, date windows.', required: true, targetWords: 300 },
  { key: 'screening-prisma', title: '7. Selection Process & PRISMA Flow Log', description: 'Screening log counts (user-verified, never fabricated).', required: true, targetWords: 250 },
  { key: 'data-extraction', title: '8. Data Collection & Extraction Table', description: 'Extracted study characteristics and outcomes.', required: true, targetWords: 400 },
  { key: 'risk-of-bias', title: '9. Risk of Bias & Quality Assessment', description: 'RoB 2, ROBINS-I, or Newcastle-Ottawa quality appraisal.', required: true, targetWords: 300 },
  { key: 'synthesis', title: '10. Narrative / Quantitative Synthesis of Results', description: 'Synthesis strictly grounded in included studies.', required: true, targetWords: 600 },
  { key: 'discussion', title: '11. Discussion, Limitations & Practice Implications', description: 'Evidence certainty, heterogeneity, and clinical guidance.', required: true, targetWords: 500 },
  { key: 'references', title: '12. Included Studies & References', description: 'Complete bibliography of included records.', required: true, targetWords: 300 },
];

export const PROPOSAL_16_SECTIONS = [
  { key: 'title', title: '1. Proposal Title & Investigator Profile', description: 'Project title, PI, department, and institution.', required: true, targetWords: 80 },
  { key: 'executive-summary', title: '2. Executive Summary', description: 'Concise overview for reviewers and funding committees.', required: true, targetWords: 250 },
  { key: 'background', title: '3. Background & Significance', description: 'Clinical or scientific burden addressed.', required: true, targetWords: 450 },
  { key: 'literature', title: '4. Preliminary Evidence & Literature', description: 'Existing work and preliminary pilot rationale.', required: true, targetWords: 500 },
  { key: 'gap-hypothesis', title: '5. Innovation, Research Gap & Hypothesis', description: 'Novelty and testable hypothesis.', required: true, targetWords: 250 },
  { key: 'aim-objectives', title: '6. Specific Aims & Measurable Objectives', description: 'Primary and secondary aims.', required: true, targetWords: 250 },
  { key: 'study-design', title: '7. Proposed Study Design & Experimental Plan', description: 'Arms, groups, formulation matrix, or assay steps.', required: true, targetWords: 500 },
  { key: 'inclusion-exclusion', title: '8. Subject / Sample Selection & Criteria', description: 'Inclusion/exclusion or batch acceptance criteria.', required: true, targetWords: 200 },
  { key: 'outcomes', title: '9. Primary & Secondary Endpoints', description: 'Defined measurable outcome variables.', required: true, targetWords: 200 },
  { key: 'sample-size', title: '10. Sample Size Justification (Requires Verification)', description: 'Power parameters & formula assumptions requiring investigator check.', required: true, targetWords: 180 },
  { key: 'statistical-analysis', title: '11. Statistical Analysis Plan', description: 'Planned tests and significance thresholds.', required: true, targetWords: 200 },
  { key: 'ethics-safety', title: '12. Ethical, Biosafety & Data Privacy Plan', description: 'IRB/IAEC/consent and de-identification compliance.', required: true, targetWords: 200 },
  { key: 'timeline', title: '13. Milestones & Work Plan Timeline', description: 'Quarterly or monthly execution chart.', required: true, targetWords: 180 },
  { key: 'budget', title: '14. Resource & Budget Justification', description: 'Equipment, consumables, analytical instrumentation needs.', required: true, targetWords: 220 },
  { key: 'risks-mitigation', title: '15. Potential Pitfalls & Contingency Plan', description: 'Technical risks and mitigation pathways.', required: true, targetWords: 180 },
  { key: 'references', title: '16. References', description: 'Supporting bibliography.', required: true, targetWords: 250 },
];

const STANDARD_ACADEMIC_SECTIONS = [
  { key: 'overview', title: '1. Topic Overview & Learning Objectives', description: 'Scope, relevance, and core learning outcomes.', required: true, targetWords: 250 },
  { key: 'core-concepts', title: '2. Core Concepts & Mechanisms', description: 'Detailed scientific/pharmacological breakdown.', required: true, targetWords: 600 },
  { key: 'comparative-summary', title: '3. Comparative Summary & Tables', description: 'Structured comparison points and classifications.', required: true, targetWords: 350 },
  { key: 'applications', title: '4. Clinical / Practical Applications', description: 'Real-world relevance, pearls, and takeaways.', required: true, targetWords: 300 },
  { key: 'references', title: '5. References & Further Reading', description: 'Standard textbooks and verified literature.', required: false, targetWords: 150 },
];

const CLINICAL_PRACTICE_SECTIONS = [
  { key: 'summary', title: '1. Clinical Overview (Non-Diagnostic Draft)', description: 'Context, scope, and educational/draft notice.', required: true, targetWords: 220 },
  { key: 'patient-profile', title: '2. Patient / Population Parameters (De-identified)', description: 'Non-identifiable clinical context.', required: true, targetWords: 250 },
  { key: 'assessment', title: '3. Pharmacotherapy Assessment & Analysis', description: 'Drug selection, dosing, DDIs, monitoring targets.', required: true, targetWords: 450 },
  { key: 'recommendations', title: '4. Evidence-Based Considerations & Monitoring', description: 'Safety follow-up and clinician verification checklist.', required: true, targetWords: 300 },
  { key: 'references', title: '5. Guideline & Literature References', description: 'Verified clinical references.', required: true, targetWords: 150 },
];

const PHARMA_REGULATORY_SECTIONS = [
  { key: 'purpose-scope', title: '1. Purpose, Scope & Regulatory Context (Draft)', description: 'Draft disclaimer, intended process/system, applicability.', required: true, targetWords: 250 },
  { key: 'responsibilities', title: '2. Responsibilities & Qualification Prerequisites', description: 'Roles requiring QA/QP sign-off.', required: true, targetWords: 200 },
  { key: 'technical-procedure', title: '3. Technical Summary / Methodology / Execution', description: 'Stepwise technical or analytical framework.', required: true, targetWords: 600 },
  { key: 'acceptance-criteria', title: '4. Critical Quality Attributes & Acceptance Criteria', description: 'Specifications requiring verified lab data.', required: true, targetWords: 300 },
  { key: 'records-references', title: '5. Records, Deviations & Compendial References', description: 'USP/EP/ICH references and QA review sign-off.', required: true, targetWords: 200 },
];

const GENERAL_WRITING_SECTIONS = [
  { key: 'header-context', title: '1. Header, Recipient & Purpose', description: 'Context, audience, and key message.', required: true, targetWords: 150 },
  { key: 'body', title: '2. Core Body & Supporting Details', description: 'Main narrative, structured arguments, or action items.', required: true, targetWords: 500 },
  { key: 'conclusion', title: '3. Closing, Next Steps & Sign-off', description: 'Call to action and closing remarks.', required: true, targetWords: 150 },
];

type RawTypeSeed = {
  id: string;
  label: string;
  category: WritingCategoryTaxonomy;
  icon: string;
  description: string;
  words?: number;
  pages?: number;
  citation?: CitationStyleKey;
  sections?: typeof RESEARCH_PAPER_19_SECTIONS;
  deid?: boolean;
  reg?: boolean;
};

const RAW_SEEDS: RawTypeSeed[] = [
  // SECTION A — Research & Scientific Writing (28)
  { id: 'research-paper', label: 'Research Paper', category: 'research', icon: '🔬', description: 'Full structured IMRAD+ empirical research manuscript.', words: 4500, pages: 12, sections: RESEARCH_PAPER_19_SECTIONS },
  { id: 'original-research-article', label: 'Original Research Article', category: 'research', icon: '🧪', description: 'Primary experimental or clinical investigation manuscript.', words: 4200, pages: 11, sections: RESEARCH_PAPER_19_SECTIONS },
  { id: 'review-article', label: 'Review Article', category: 'research', icon: '📑', description: 'Comprehensive peer-review synthesis of current paradigms.', words: 4000, pages: 10 },
  { id: 'systematic-review', label: 'Systematic Review', category: 'research', icon: '📊', description: 'PRISMA-aligned structured synthesis with PICO & screening log.', words: 5000, pages: 14, sections: SYSTEMATIC_REVIEW_SECTIONS },
  { id: 'scoping-review', label: 'Scoping Review', category: 'research', icon: '🧭', description: 'PRISMA-ScR evidence mapping across broad topics.', words: 4000, pages: 10, sections: SYSTEMATIC_REVIEW_SECTIONS },
  { id: 'meta-analysis-draft', label: 'Meta-Analysis Draft', category: 'research', icon: '📈', description: 'Quantitative evidence synthesis framework (user-verified stats).', words: 4500, pages: 12, sections: SYSTEMATIC_REVIEW_SECTIONS },
  { id: 'narrative-literature-review', label: 'Narrative Literature Review', category: 'research', icon: '📖', description: 'Thematic critical overview of published literature.', words: 3200, pages: 8 },
  { id: 'mini-review', label: 'Mini Review', category: 'research', icon: '📝', description: 'Focused concise review (2,000–3,000 words) on emerging topics.', words: 2500, pages: 6 },
  { id: 'short-communication', label: 'Short Communication', category: 'research', icon: '⚡', description: 'Rapid dissemination of preliminary high-impact findings.', words: 1800, pages: 5 },
  { id: 'brief-report', label: 'Brief Report', category: 'research', icon: '📋', description: 'Concise empirical or clinical observation report.', words: 1600, pages: 4 },
  { id: 'research-synopsis', label: 'Research Synopsis', category: 'research', icon: '🎯', description: 'Pre-approval thesis/doctoral synopsis separating proposed vs completed.', words: 2800, pages: 7, sections: SYNOPSIS_15_SECTIONS },
  { id: 'research-proposal', label: 'Research Proposal', category: 'research', icon: '💡', description: 'Structured academic or IRB research proposal.', words: 3200, pages: 8, sections: PROPOSAL_16_SECTIONS },
  { id: 'grant-proposal', label: 'Grant Proposal', category: 'research', icon: '🏛️', description: 'Funding agency proposal with milestones & budget rationale.', words: 4000, pages: 10, sections: PROPOSAL_16_SECTIONS },
  { id: 'clinical-trial-protocol', label: 'Clinical Trial Protocol', category: 'research', icon: '🩺', description: 'SPIRIT-aligned clinical study protocol draft.', words: 4500, pages: 12, sections: PROPOSAL_16_SECTIONS, deid: true },
  { id: 'study-protocol', label: 'Study Protocol', category: 'research', icon: '📐', description: 'Reproducible laboratory or observational study protocol.', words: 2800, pages: 7, sections: PROPOSAL_16_SECTIONS },
  { id: 'research-methodology-draft', label: 'Research Methodology Draft', category: 'research', icon: '⚙️', description: 'Detailed materials, equipment, and statistical methods draft.', words: 2200, pages: 6 },
  { id: 'abstract-writing', label: 'Abstract Writing', category: 'research', icon: '✂️', description: 'Concise unstructured scientific abstract.', words: 300, pages: 1 },
  { id: 'structured-abstract', label: 'Structured Abstract', category: 'research', icon: '🗂️', description: 'Objective, Methods, Results, Conclusion structured abstract.', words: 350, pages: 1 },
  { id: 'graphical-abstract-text', label: 'Graphical Abstract Text & Concept', category: 'research', icon: '🎨', description: 'Visual layout script, highlights, and diagram prompts.', words: 400, pages: 2 },
  { id: 'conference-abstract', label: 'Conference Abstract', category: 'research', icon: '🎤', description: 'Submission-ready congress or symposium abstract.', words: 350, pages: 1 },
  { id: 'conference-poster-content', label: 'Conference Poster Content', category: 'research', icon: '🖼️', description: 'Columned scientific poster text and figure plan.', words: 1200, pages: 3 },
  { id: 'poster-presentation-script', label: 'Poster Presentation Script', category: 'research', icon: '🗣️', description: '2-minute and 5-minute verbal poster elevator pitches.', words: 700, pages: 2 },
  { id: 'preprint-manuscript', label: 'Preprint Manuscript', category: 'research', icon: '📄', description: 'Pre-submission open repository manuscript draft.', words: 4000, pages: 10, sections: RESEARCH_PAPER_19_SECTIONS },
  { id: 'journal-cover-letter', label: 'Journal Cover Letter', category: 'research', icon: '✉️', description: 'Formal editor cover letter highlighting novelty and declarations.', words: 450, pages: 1 },
  { id: 'reviewer-response-letter', label: 'Reviewer Response Letter', category: 'research', icon: '💬', description: 'Point-by-point itemized response to peer reviewers.', words: 1500, pages: 4 },
  { id: 'rebuttal-letter', label: 'Rebuttal Letter', category: 'research', icon: '⚖️', description: 'Respectful evidence-backed editorial appeal or rebuttal.', words: 1000, pages: 3 },
  { id: 'research-gap-analysis-report', label: 'Research Gap Analysis Report', category: 'research', icon: '🔍', description: 'Comparative matrix identifying unexplored hypotheses.', words: 2200, pages: 6 },
  { id: 'data-interpretation-summary', label: 'Data Interpretation Summary', category: 'research', icon: '📉', description: 'Structured interpretation grounded in researcher-supplied data.', words: 1500, pages: 4 },

  // SECTION B — Academic Writing (19)
  { id: 'phd-thesis', label: 'PhD Thesis / Doctoral Dissertation', category: 'academic', icon: '🎓', description: 'Full multi-chapter doctoral dissertation workspace.', words: 18000, pages: 45, sections: THESIS_18_CHAPTERS },
  { id: 'mpharm-thesis', label: 'M.Pharm Thesis', category: 'academic', icon: '🏛️', description: 'Master of Pharmacy thesis aligned with university formatting.', words: 12000, pages: 30, sections: THESIS_18_CHAPTERS },
  { id: 'masters-dissertation', label: "Master's Dissertation", category: 'academic', icon: '📚', description: 'Multi-chapter postgraduate research dissertation.', words: 10000, pages: 25, sections: THESIS_18_CHAPTERS },
  { id: 'bpharm-project-report', label: 'B.Pharm Project Report', category: 'academic', icon: '🧪', description: 'Undergraduate final-year practice school/research report.', words: 5000, pages: 14, sections: THESIS_18_CHAPTERS },
  { id: 'pharmd-project-report', label: 'Pharm.D Project Report', category: 'academic', icon: '💊', description: 'Doctor of Pharmacy clerkship/clinical research project.', words: 7500, pages: 20, sections: THESIS_18_CHAPTERS, deid: true },
  { id: 'thesis-chapter', label: 'Thesis Chapter', category: 'academic', icon: '📖', description: 'Focused individual dissertation chapter draft.', words: 3500, pages: 9 },
  { id: 'literature-review-chapter', label: 'Literature Review Chapter', category: 'academic', icon: '🔎', description: 'Thematic Chapter 2 dissertation literature synthesis.', words: 4000, pages: 10 },
  { id: 'synopsis-academic', label: 'Academic Synopsis', category: 'academic', icon: '📌', description: 'Departmental approval synopsis draft.', words: 2500, pages: 6, sections: SYNOPSIS_15_SECTIONS },
  { id: 'seminar-report', label: 'Seminar Report', category: 'academic', icon: '🎙️', description: 'Departmental seminar report with references and visuals.', words: 2200, pages: 6 },
  { id: 'assignment-academic', label: 'Academic Assignment', category: 'academic', icon: '📋', description: 'Collegiate coursework assignment with citations.', words: 1800, pages: 5 },
  { id: 'term-paper', label: 'Term Paper', category: 'academic', icon: '📰', description: 'Semester-end analytical academic term paper.', words: 2800, pages: 7 },
  { id: 'academic-essay', label: 'Academic Essay', category: 'academic', icon: '✍️', description: 'Structured scholarly essay with thesis and evidence.', words: 1500, pages: 4 },
  { id: 'critical-appraisal', label: 'Critical Appraisal', category: 'academic', icon: '🧐', description: 'CASP/CONSORT critical evaluation of a published paper.', words: 1600, pages: 4 },
  { id: 'journal-club-summary', label: 'Journal Club Summary', category: 'academic', icon: '🗓️', description: 'Structured journal club critique and clinical applicability.', words: 1200, pages: 3 },
  { id: 'lab-report', label: 'Laboratory Report', category: 'academic', icon: '⚗️', description: 'Aim, Principle, Procedure, Observations, Result & Calculations.', words: 1400, pages: 4 },
  { id: 'practical-record-summary', label: 'Practical Record Summary', category: 'academic', icon: '📓', description: 'Structured pharmacy practical viva & record summary.', words: 1000, pages: 3 },
  { id: 'study-notes-writing', label: 'Study Notes / High-Yield Notes', category: 'academic', icon: '⚡', description: 'Structured academic study notes and exam pearls.', words: 1600, pages: 4 },
  { id: 'academic-handbook-chapter', label: 'Academic Handbook Chapter', category: 'academic', icon: '📘', description: 'Reference handbook chapter with tables and pearls.', words: 3500, pages: 9 },
  { id: 'book-chapter', label: 'Book Chapter', category: 'academic', icon: '📕', description: 'Edited academic volume chapter with scholarly references.', words: 4500, pages: 12 },

  // SECTION C — Clinical & Healthcare Writing (13)
  { id: 'case-report', label: 'Clinical Case Report', category: 'clinical', icon: '🏥', description: 'CARE-compliant patient case report with timeline & ADR checklist.', words: 2500, pages: 6, sections: CASE_REPORT_14_SECTIONS, deid: true },
  { id: 'case-series', label: 'Clinical Case Series', category: 'clinical', icon: '👥', description: 'Multi-patient de-identified clinical series.', words: 3200, pages: 8, sections: CASE_REPORT_14_SECTIONS, deid: true },
  { id: 'clinical-case-study', label: 'Clinical Case Study (Clerkship)', category: 'clinical', icon: '🩺', description: 'SOAP-aligned pharmacotherapy clerkship case workup.', words: 2000, pages: 5, sections: CASE_REPORT_14_SECTIONS, deid: true },
  { id: 'adr-case-summary', label: 'ADR Case Summary', category: 'clinical', icon: '⚠️', description: 'Adverse drug reaction assessment with Naranjo/WHO causality.', words: 1600, pages: 4, sections: CASE_REPORT_14_SECTIONS, deid: true },
  { id: 'medication-therapy-review', label: 'Medication Therapy Review (MTM)', category: 'clinical', icon: '💊', description: 'Comprehensive medication reconciliation and DDI review.', words: 1500, pages: 4, deid: true },
  { id: 'clinical-intervention-note', label: 'Clinical Pharmacist Intervention Note', category: 'clinical', icon: '📝', description: 'Structured SBAR clinical intervention documentation.', words: 900, pages: 2, deid: true },
  { id: 'drug-utilization-review', label: 'Drug Utilization Review (DUE/DUR)', category: 'clinical', icon: '📊', description: 'Hospital prescribing audit and stewardship evaluation.', words: 2200, pages: 6, deid: true },
  { id: 'patient-counseling-sheet', label: 'Patient Counseling Sheet', category: 'clinical', icon: '🗣️', description: 'Plain-language medication guidance and red-flag instructions.', words: 700, pages: 2, citation: 'APA7', deid: true },
  { id: 'patient-education-leaflet', label: 'Patient Education Leaflet', category: 'clinical', icon: '📄', description: 'Readable patient information leaflet (non-diagnostic).', words: 800, pages: 2, citation: 'APA7', deid: true },
  { id: 'drug-information-monograph', label: 'Drug Information Monograph', category: 'clinical', icon: '📘', description: 'P&T monograph covering PK, dosing, renal adjustment, DDIs.', words: 2500, pages: 6 },
  { id: 'formulary-review', label: 'Hospital Formulary Review', category: 'clinical', icon: '📑', description: 'Efficacy, safety, and pharmacoeconomic formulary evaluation.', words: 2400, pages: 6 },
  { id: 'comparative-drug-evaluation', label: 'Comparative Drug Evaluation', category: 'clinical', icon: '⚖️', description: 'Head-to-head comparison of therapeutic alternatives.', words: 2000, pages: 5 },
  { id: 'clinical-audit-report', label: 'Clinical Audit Report', category: 'clinical', icon: '✅', description: 'Standards-based clinical pharmacy quality improvement audit.', words: 2200, pages: 6, deid: true },

  // SECTION D — Pharmaceutical Industry & Professional Writing (20)
  { id: 'sop-draft', label: 'Standard Operating Procedure (SOP) Draft', category: 'pharma', icon: '📐', description: 'GMP/GLP structured SOP template requiring QA review.', words: 1800, pages: 5, reg: true },
  { id: 'validation-protocol-draft', label: 'Validation Protocol Draft (IQ/OQ/PQ)', category: 'pharma', icon: '🛠️', description: 'Process, equipment, or cleaning validation protocol draft.', words: 2500, pages: 7, reg: true },
  { id: 'validation-report-draft', label: 'Validation Summary Report Draft', category: 'pharma', icon: '📋', description: 'Execution summary draft awaiting verified QC values.', words: 2400, pages: 6, reg: true },
  { id: 'deviation-investigation-summary', label: 'Deviation Investigation Summary', category: 'pharma', icon: '🔍', description: 'Root-cause (5-Why / Fishbone) deviation draft.', words: 1800, pages: 5, reg: true },
  { id: 'capa-report-draft', label: 'CAPA Report Draft', category: 'pharma', icon: '🔄', description: 'Corrective and Preventive Action plan draft.', words: 1800, pages: 5, reg: true },
  { id: 'cmc-technical-summary', label: 'CMC Technical Summary', category: 'pharma', icon: '⚗️', description: 'Chemistry, Manufacturing, and Controls module draft.', words: 3000, pages: 8, reg: true },
  { id: 'formulation-development-report', label: 'Formulation Development Report (QbD)', category: 'pharma', icon: '🧪', description: 'ICH Q8 QTPP, CQA, CPP, and excipient compatibility draft.', words: 3200, pages: 8, reg: true },
  { id: 'analytical-method-development-report', label: 'Analytical Method Development Report', category: 'pharma', icon: '📈', description: 'ICH Q2(R1)/(R2) HPLC/LC-MS method validation draft.', words: 2600, pages: 7, reg: true },
  { id: 'stability-study-summary', label: 'Stability Study Summary', category: 'pharma', icon: '🌡️', description: 'ICH Q1A stability matrix and shelf-life summary draft.', words: 2000, pages: 5, reg: true },
  { id: 'bioequivalence-study-summary', label: 'Bioequivalence (BE) Study Summary', category: 'pharma', icon: '💊', description: 'BA/BE PK study synopsis and Cmax/AUC framework.', words: 2400, pages: 6, reg: true },
  { id: 'pharmacovigilance-report-draft', label: 'Pharmacovigilance Signal / Safety Draft', category: 'pharma', icon: '🛡️', description: 'ICSR / aggregate safety review draft.', words: 2200, pages: 6, reg: true },
  { id: 'psur-pbrer-draft', label: 'PSUR / PBRER Section Draft', category: 'pharma', icon: '📑', description: 'ICH E2C(R2) periodic benefit-risk section template.', words: 2800, pages: 7, reg: true },
  { id: 'regulatory-dossier-summary', label: 'Regulatory Dossier Summary', category: 'pharma', icon: '🏛️', description: 'Submission overview for ANDA/NDA/MAA review.', words: 2800, pages: 7, reg: true },
  { id: 'ctd-section-draft', label: 'eCTD Module / Section Draft', category: 'pharma', icon: '🗂️', description: 'ICH M4 Common Technical Document narrative draft.', words: 2600, pages: 7, reg: true },
  { id: 'medical-affairs-brief', label: 'Medical Affairs Scientific Brief', category: 'pharma', icon: '💼', description: 'MSL scientific exchange briefing document.', words: 1600, pages: 4, reg: true },
  { id: 'scientific-whitepaper', label: 'Scientific Whitepaper', category: 'pharma', icon: '📄', description: 'Industry technical whitepaper with verified references.', words: 2500, pages: 6 },
  { id: 'product-monograph', label: 'Product Monograph', category: 'pharma', icon: '📘', description: 'Comprehensive scientific product reference monograph.', words: 3000, pages: 8, reg: true },
  { id: 'medical-communication-article', label: 'Medical Communication Article', category: 'pharma', icon: '🩺', description: 'Evidence-based CME/medical education manuscript.', words: 2000, pages: 5 },
  { id: 'technical-dossier', label: 'Technical Transfer / Process Dossier', category: 'pharma', icon: '🏭', description: 'Manufacturing technology transfer package draft.', words: 2600, pages: 7, reg: true },
  { id: 'qa-qc-documentation-draft', label: 'QA / QC Documentation Draft', category: 'pharma', icon: '✅', description: 'COA/specification/OOS quality documentation draft.', words: 1600, pages: 4, reg: true },

  // SECTION E — General Writing (14)
  { id: 'formal-letter', label: 'Formal Academic / Official Letter', category: 'general', icon: '✉️', description: 'Structured institutional, editorial, or administrative letter.', words: 450, pages: 1 },
  { id: 'email-draft', label: 'Professional Email Draft', category: 'general', icon: '📧', description: 'Clear academic, supervisor, or industry email.', words: 300, pages: 1 },
  { id: 'sop-personal-statement', label: 'Statement of Purpose (SOP)', category: 'general', icon: '🎯', description: 'Graduate school / fellowship admission SOP.', words: 1000, pages: 3 },
  { id: 'recommendation-letter-draft', label: 'Recommendation Letter (LOR) Draft', category: 'general', icon: '🏅', description: 'Faculty or mentor academic reference letter draft.', words: 550, pages: 2 },
  { id: 'cv-resume-academic', label: 'Academic CV / Pharma Resume', category: 'general', icon: '👤', description: 'Structured research, publication, and lab skill CV.', words: 900, pages: 2 },
  { id: 'cover-letter-job', label: 'Job / Fellowship Cover Letter', category: 'general', icon: '💼', description: 'Targeted pharmaceutical or clinical role cover letter.', words: 450, pages: 1 },
  { id: 'meeting-minutes', label: 'Research / Committee Meeting Minutes', category: 'general', icon: '🗒️', description: 'Attendees, agenda decisions, and action owners.', words: 600, pages: 2 },
  { id: 'executive-summary', label: 'Executive Summary', category: 'general', icon: '📊', description: 'Decision-ready briefing summarizing complex reports.', words: 700, pages: 2 },
  { id: 'technical-report', label: 'General Technical Report', category: 'general', icon: '📑', description: 'Structured technical project evaluation report.', words: 2200, pages: 6 },
  { id: 'blog-article-science', label: 'Science Communication Blog Article', category: 'general', icon: '🌐', description: 'Accessible evidence-based public science explainer.', words: 1200, pages: 3 },
  { id: 'educational-article', label: 'Educational Article', category: 'general', icon: '📘', description: 'Structured educational tutorial for pharmacy learners.', words: 1600, pages: 4 },
  { id: 'training-manual', label: 'Training Manual / Lab Guide', category: 'general', icon: '🛠️', description: 'Onboarding manual with learning checkpoints.', words: 2500, pages: 6 },
  { id: 'policy-brief', label: 'Healthcare / Regulatory Policy Brief', category: 'general', icon: '🏛️', description: 'Evidence-backed policy options and recommendations.', words: 1500, pages: 4 },
  { id: 'custom-report', label: 'Custom General Report', category: 'general', icon: '📝', description: 'Flexible multi-section report structure.', words: 1800, pages: 5 },

  // SECTION F — Custom Document Type (1)
  { id: 'custom-document-type', label: 'Custom Document Type', category: 'custom', icon: '✨', description: 'User-defined sections, word targets, and citation format.', words: 2000, pages: 5 },
];

export const WRITING_DOCUMENT_TYPE_CATALOG: WritingDocumentTypeDefinition[] = RAW_SEEDS.map((seed, idx) => {
  const defaultSections =
    seed.sections ||
    (seed.category === 'clinical'
      ? CLINICAL_PRACTICE_SECTIONS
      : seed.category === 'pharma'
      ? PHARMA_REGULATORY_SECTIONS
      : seed.category === 'general'
      ? GENERAL_WRITING_SECTIONS
      : STANDARD_ACADEMIC_SECTIONS);

  const legacyCategory =
    seed.category === 'research'
      ? 'research'
      : seed.category === 'presentation'
      ? 'presentation'
      : seed.category === 'academic'
      ? 'academic'
      : seed.category;

  return {
    id: seed.id,
    label: seed.label,
    category: seed.category,
    legacyCategory,
    icon: seed.icon,
    description: seed.description,
    defaultPages: seed.pages || 5,
    defaultWords: seed.words || 2000,
    defaultSlides: 0,
    recommendedCitationStyle: seed.citation || (seed.category === 'general' ? 'APA7' : 'Vancouver'),
    defaultSections,
    dynamicFields:
      seed.category === 'research'
        ? [
            { key: 'targetJournal', label: 'Target Journal (Optional)', type: 'text', placeholder: 'e.g. Int J Pharm / Eur J Pharm Biopharm' },
            { key: 'studyDesign', label: 'Study Design', type: 'text', placeholder: 'e.g. In vitro DoE / Randomized / Cross-sectional' },
          ]
        : seed.category === 'academic'
        ? [
            { key: 'degreeProgram', label: 'Course / Degree Program', type: 'text', placeholder: 'e.g. M.Pharm Pharmaceutics / Pharm.D' },
            { key: 'supervisorName', label: 'Supervisor / Faculty Name', type: 'text', placeholder: 'e.g. Prof. R. K. Sharma' },
          ]
        : seed.category === 'clinical'
        ? [
            { key: 'clinicalSetting', label: 'Clinical Setting', type: 'text', placeholder: 'e.g. Tertiary Care ICU / Oncology Ward' },
            { key: 'suspectedDrug', label: 'Primary Drug / Therapy', type: 'text', placeholder: 'e.g. Vancomycin / Amiodarone' },
          ]
        : seed.category === 'pharma'
        ? [
            { key: 'regulatoryGuideline', label: 'Regulatory / Compendial Standard', type: 'text', placeholder: 'e.g. ICH Q8(R2), USP <711>, 21 CFR Part 211' },
            { key: 'departmentOwner', label: 'Department', type: 'text', placeholder: 'e.g. Formulation R&D / Quality Assurance' },
          ]
        : [{ key: 'audienceNote', label: 'Primary Recipient / Audience', type: 'text', placeholder: 'e.g. Dean, Selection Committee, Research Team' }],
    requiresDeidentificationBanner: Boolean(seed.deid),
    requiresDraftRegulatoryBanner: Boolean(seed.reg),
    isCustom: seed.id === 'custom-document-type',
    isEnabled: true,
    sortOrder: idx + 1,
  };
});

export const CITATION_STYLES_CATALOG: Array<{ id: CitationStyleKey; label: string; description: string }> = [
  { id: 'Vancouver', label: 'Vancouver (ICMJE)', description: 'Numbered biomedical & pharmacy journal standard.' },
  { id: 'APA7', label: 'APA 7th Edition', description: 'Author-date clinical psychology, nursing & pharmacy education.' },
  { id: 'Harvard', label: 'Harvard', description: 'Author-year standard for UK/Commonwealth pharmacy theses.' },
  { id: 'MLA', label: 'MLA 9th Edition', description: 'Author-page humanities and interdisciplinary essays.' },
  { id: 'Chicago', label: 'Chicago (Notes/Author-Date)', description: 'University press monographs and policy briefs.' },
  { id: 'IEEE', label: 'IEEE', description: 'Bracketed numbered format for biotech, instrumentation & ML.' },
  { id: 'AMA', label: 'AMA 11th Edition', description: 'American Medical Association superscript clinical format.' },
  { id: 'Nature', label: 'Nature Portfolio', description: 'Concise numbered journal reference style.' },
  { id: 'ACS', label: 'ACS (Chemistry)', description: 'American Chemical Society medicinal chemistry style.' },
  { id: 'NLM', label: 'NLM / PubMed', description: 'National Library of Medicine standardized catalog style.' },
  { id: 'Custom', label: 'Custom Template Format', description: 'User-customizable bibliography pattern.' },
];

export const NATURAL_WRITING_MODES_META: Array<{
  id: NaturalWritingMode;
  label: string;
  description: string;
}> = [
  {
    id: 'natural-human-flow',
    label: 'Natural & Human-like Flow',
    description: 'Smooths stiff phrasing and varies sentence cadence while retaining scientific accuracy.',
  },
  {
    id: 'academic-formal',
    label: 'Academic & Formal',
    description: 'Elevates clarity, objective third-person voice, and scholarly structure.',
  },
  {
    id: 'concise-crisp',
    label: 'Concise & Crisp',
    description: 'Eliminates wordy filler and tightens word budgets for abstracts and strict page limits.',
  },
  {
    id: 'simple-readable',
    label: 'Simple & Readable',
    description: 'Clarifies dense prose for accessible study notes and patient-facing communication.',
  },
  {
    id: 'clinical-medical',
    label: 'Clinical & Medical Tone',
    description: 'Aligns terminology with hospital pharmacotherapy, CARE, and clinical documentation standards.',
  },
  {
    id: 'research-publication',
    label: 'Research Publication Tone',
    description: 'Matches peer-reviewed pharmaceutical journal precision without overclaiming.',
  },
  {
    id: 'reduce-repetition',
    label: 'Reduce Repetition & Robotic Phrasing',
    description: 'Replaces overused transition crutches and repetitive sentence openers.',
  },
];

export const DEFAULT_WRITING_TEMPLATES: WritingTemplateDefinition[] = [
  {
    id: 'tpl-imrad-journal',
    name: 'IMRAD Pharmaceutical Journal Manuscript',
    description: 'Standard peer-reviewed pharmaceutical & clinical research article template.',
    category: 'research',
    documentType: 'research-paper',
    formatKind: 'journal-manuscript',
    institutionOrJournal: 'International Journal of Pharmaceutics Style',
    citationStyle: 'Vancouver',
    pageLayout: { fontFamily: 'Times New Roman', fontSize: '12pt', lineSpacing: '2.0', margins: '1 inch', showToc: false, showPageNumbers: true },
    sections: RESEARCH_PAPER_19_SECTIONS.map((s) => ({
      key: s.key,
      title: s.title,
      subtitle: s.description,
      starterContent: `<p><em>${s.description}</em></p><p></p>`,
      targetWords: s.targetWords,
    })),
    isActive: true,
    isDefault: true,
  },
  {
    id: 'tpl-pci-mpharm-thesis',
    name: 'University M.Pharm / PhD Thesis Format',
    description: 'Standard Indian/Commonwealth pharmacy university multi-chapter dissertation format.',
    category: 'academic',
    documentType: 'mpharm-thesis',
    formatKind: 'university-thesis',
    institutionOrJournal: 'PCI / University Thesis Standard',
    citationStyle: 'Vancouver',
    pageLayout: { fontFamily: 'Times New Roman', fontSize: '12pt', lineSpacing: '1.5', margins: '1.25 inch left, 1 inch other', showToc: true, showPageNumbers: true },
    sections: THESIS_18_CHAPTERS.map((s) => ({
      key: s.key,
      title: s.title,
      subtitle: s.description,
      starterContent: `<p><em>${s.description}</em></p><p></p>`,
      targetWords: s.targetWords,
    })),
    isActive: true,
    isDefault: false,
  },
  {
    id: 'tpl-care-case-report',
    name: 'CARE Guidelines Clinical Case Report',
    description: 'Structured clinical & ADR case report complying with CARE checklist & de-identification rules.',
    category: 'clinical',
    documentType: 'case-report',
    formatKind: 'clinical-case',
    institutionOrJournal: 'CARE Case Report Guidelines',
    citationStyle: 'AMA',
    pageLayout: { fontFamily: 'Georgia', fontSize: '11pt', lineSpacing: '1.5', margins: '1 inch', showToc: false, showPageNumbers: true },
    sections: CASE_REPORT_14_SECTIONS.map((s) => ({
      key: s.key,
      title: s.title,
      subtitle: s.description,
      starterContent: `<p><em>${s.description}</em></p><p></p>`,
      targetWords: s.targetWords,
    })),
    isActive: true,
    isDefault: false,
  },
  {
    id: 'tpl-prisma-systematic-review',
    name: 'PRISMA 2020 Systematic Review',
    description: 'PICO framing, database search documentation, screening flow & extraction matrix.',
    category: 'research',
    documentType: 'systematic-review',
    formatKind: 'journal-manuscript',
    institutionOrJournal: 'PRISMA 2020 Statement',
    citationStyle: 'Vancouver',
    pageLayout: { fontFamily: 'Times New Roman', fontSize: '12pt', lineSpacing: '1.5', margins: '1 inch', showToc: true, showPageNumbers: true },
    sections: SYSTEMATIC_REVIEW_SECTIONS.map((s) => ({
      key: s.key,
      title: s.title,
      subtitle: s.description,
      starterContent: `<p><em>${s.description}</em></p><p></p>`,
      targetWords: s.targetWords,
    })),
    isActive: true,
    isDefault: false,
  },
  {
    id: 'tpl-ich-q8-formulation',
    name: 'ICH Q8(R2) Pharmaceutical Development Report',
    description: 'Industry CMC & QbD formulation development draft template.',
    category: 'pharma',
    documentType: 'formulation-development-report',
    formatKind: 'regulatory-sop',
    institutionOrJournal: 'ICH Q8(R2) Draft Framework',
    citationStyle: 'ACS',
    pageLayout: { fontFamily: 'Calibri', fontSize: '11pt', lineSpacing: '1.15', margins: '1 inch', showToc: true, showPageNumbers: true },
    sections: PHARMA_REGULATORY_SECTIONS.map((s) => ({
      key: s.key,
      title: s.title,
      subtitle: s.description,
      starterContent: `<p><em>[DRAFT FOR QUALIFIED PERSON / QA REVIEW] ${s.description}</em></p><p></p>`,
      targetWords: s.targetWords,
    })),
    isActive: true,
    isDefault: false,
  },
];

export const DEFAULT_WRITING_PROMPTS: WritingPromptConfig[] = [
  {
    id: 'prompt-auto-write',
    toolKey: 'auto_write',
    name: 'Academic Section & Draft Auto-Writer',
    description: 'Writes or continues sections grounded in document outline and attached sources.',
    systemInstruction:
      'You are an expert pharmaceutical and medical academic writer. Never fabricate citations, PMIDs, DOIs, patient details, experimental values, or statistical sample sizes. Explicitly distinguish verified facts from draft suggestions.',
    userPromptTemplate: 'Document Type: {{documentType}}\nTitle: {{title}}\nAction: {{action}}\nSection: {{sectionTitle}}\nContext: {{context}}\nAttached Sources:\n{{sources}}',
    variables: ['documentType', 'title', 'action', 'sectionTitle', 'context', 'sources'],
    outputFormat: 'structured_json',
    isActive: true,
    currentVersion: 1,
    updatedBy: 'system',
    updatedAt: '2026-12-08T00:00:00Z',
  },
  {
    id: 'prompt-natural-writing',
    toolKey: 'natural_writing',
    name: 'Natural Writing Style & Readability Coach',
    description: 'Refines clarity, sentence variation, and academic readability without altering verified claims or citations.',
    systemInstruction:
      'Refine the provided scientific text according to the selected readability mode. Preserve technical accuracy, quantitative values, and in-text citations exactly. Do not claim to bypass AI detectors.',
    userPromptTemplate: 'Mode: {{mode}}\nLanguage Level: {{languageLevel}}\nOriginal Text:\n{{text}}',
    variables: ['mode', 'languageLevel', 'text'],
    outputFormat: 'structured_json',
    isActive: true,
    currentVersion: 1,
    updatedBy: 'system',
    updatedAt: '2026-12-08T00:00:00Z',
  },
  {
    id: 'prompt-quality-review',
    toolKey: 'quality_review',
    name: 'AI Manuscript Quality & Integrity Reviewer',
    description: 'Audits structure, flow, missing citations, table/figure callouts, and objective alignment.',
    systemInstruction:
      'Analyze the manuscript critically for structural completeness, clarity, citation-claim alignment, and missing sections. Never fabricate plagiarism scores or AI detection percentages.',
    userPromptTemplate: 'Document Type: {{documentType}}\nTitle: {{title}}\nReferences Count: {{referencesCount}}\nSections:\n{{sectionsJson}}',
    variables: ['documentType', 'title', 'referencesCount', 'sectionsJson'],
    outputFormat: 'structured_json',
    isActive: true,
    currentVersion: 1,
    updatedBy: 'system',
    updatedAt: '2026-12-08T00:00:00Z',
  },
  {
    id: 'prompt-research-qa',
    toolKey: 'research_assistant_qa',
    name: 'Grounded Document & Source Q&A',
    description: 'Answers questions strictly from the current document and attached research sources.',
    systemInstruction:
      'Answer the question using ONLY the attached paper abstracts/full texts and current document sections. Label direct findings vs author interpretation vs unverified gaps.',
    userPromptTemplate: 'Question: {{question}}\nDocument Excerpt:\n{{documentText}}\nAttached Sources:\n{{sources}}',
    variables: ['question', 'documentText', 'sources'],
    outputFormat: 'structured_json',
    isActive: true,
    currentVersion: 1,
    updatedBy: 'system',
    updatedAt: '2026-12-08T00:00:00Z',
  },
];

export const DEFAULT_WRITING_SETTINGS: WritingSettingsDoc = {
  id: 'global',
  studioEnabled: true,
  defaultModel: 'gemini-4-hydrogen',
  fallbackModel: 'gemini-3.1-flash-lite',
  naturalWritingModesEnabled: [
    'natural-human-flow',
    'academic-formal',
    'concise-crisp',
    'simple-readable',
    'clinical-medical',
    'research-publication',
    'reduce-repetition',
  ],
  enabledTools: {
    autoWrite: true,
    naturalWriting: true,
    paraphrase: true,
    grammarProofread: true,
    expandShorten: true,
    researchAssistantQa: true,
    qualityReview: true,
    visualsAndCharts: true,
    referenceManager: true,
    documentImport: true,
    documentExport: true,
  },
  allowedCitationStyles: ['Vancouver', 'APA7', 'Harvard', 'MLA', 'Chicago', 'IEEE', 'AMA', 'Nature', 'ACS', 'NLM', 'Custom'],
  tierLimits: {
    free: {
      dailyAiRequests: 15,
      maxDocuments: 10,
      maxExportFormats: ['txt', 'md', 'html', 'ris', 'bibtex'],
      allowDocxExport: true,
      allowPdfExport: true,
    },
    premium: {
      dailyAiRequests: 150,
      maxDocuments: 100,
      maxExportFormats: ['docx', 'pdf', 'txt', 'md', 'html', 'ris', 'bibtex'],
      allowDocxExport: true,
      allowPdfExport: true,
    },
    professional: {
      dailyAiRequests: 1000,
      maxDocuments: 1000,
      maxExportFormats: ['docx', 'pdf', 'txt', 'md', 'html', 'ris', 'bibtex'],
      allowDocxExport: true,
      allowPdfExport: true,
    },
  },
  requireMedicalDisclaimer: true,
  requireRegulatoryDraftBanner: true,
  updatedBy: 'system',
  updatedAt: '2026-12-08T00:00:00Z',
};

export function findDocTypeDefinition(docTypeId: string): WritingDocumentTypeDefinition {
  return (
    WRITING_DOCUMENT_TYPE_CATALOG.find((t) => t.id === docTypeId) || {
      id: docTypeId,
      label: docTypeId.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
      category: 'custom',
      legacyCategory: 'research',
      icon: '📄',
      description: 'Custom structured writing document.',
      defaultPages: 5,
      defaultWords: 2000,
      defaultSlides: 0,
      recommendedCitationStyle: 'Vancouver',
      defaultSections: STANDARD_ACADEMIC_SECTIONS,
      dynamicFields: [],
      isCustom: true,
      isEnabled: true,
      sortOrder: 999,
    }
  );
}
