import { IntegrationConfigService } from './integrationConfigService';
import type {
  LiteratureAIAnalysisRecord,
  LiteraturePaperComparisonResult,
  LiteraturePaperRecord,
} from '../types/literatureCenter';

const MODEL_FAST = 'gemini-helium';
const MODEL_REASONING = 'gemini-4-neon';

function parseJsonBlock(text: string): any | null {
  try {
    const cleaned = text.replace(/```json/gi, '').replace(/```/g, '').trim();
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start < 0 || end <= start) return null;
    return JSON.parse(cleaned.slice(start, end + 1));
  } catch {
    return null;
  }
}

export const LiteratureAIService = {
  async analyzePaper(
    userId: string,
    paper: LiteraturePaperRecord,
    fullTextExcerpt?: string
  ): Promise<Omit<LiteratureAIAnalysisRecord, 'id' | 'version'>> {
    const hasFullText = Boolean(fullTextExcerpt && fullTextExcerpt.trim().length > 400);
    const basis: LiteratureAIAnalysisRecord['basis'] = hasFullText
      ? 'full-text'
      : paper.abstract
        ? 'abstract-only'
        : 'metadata-only';
    const textPayload = hasFullText
      ? `FULL TEXT EXCERPT (truncated to safe context):\n${fullTextExcerpt!.slice(0, 18000)}`
      : paper.abstract
        ? `ABSTRACT ONLY:\n${paper.abstract}`
        : 'NO ABSTRACT OR FULL TEXT AVAILABLE — METADATA ONLY.';

    const now = new Date().toISOString();
    const client = await IntegrationConfigService.getGeminiClient();

    if (client) {
      const prompt = `You are a pharmaceutical research analyst inside RxScholar.
CRITICAL ANTI-FABRICATION RULES:
- Use ONLY the provided paper metadata and text below.
- If a field/value/section is NOT present in the provided text, write "Not reported in available text".
- NEVER invent numerical values, sample sizes, units, particle size, PDI, zeta potential, EE%, PK parameters, or citations.
- Do NOT declare a study high quality based only on an abstract.
- Explicitly distinguish reported facts from AI interpretation.

PAPER:
Title: ${paper.title}
Authors: ${paper.authors.join(', ')}
Journal: ${paper.journal} (${paper.publicationYear ?? 'n.d.'})
DOI: ${paper.doi || 'Not provided'}
PMID: ${paper.pmid || 'Not provided'}
Basis: ${basis}
${textPayload}

Respond with valid JSON ONLY matching:
{
  "summary": {
    "background": "string",
    "problem": "string",
    "objective": "string",
    "hypothesis": "string",
    "methodology": "string",
    "materials": "string",
    "experimentalDesign": "string",
    "populationOrModel": "string",
    "mainFindings": ["string"],
    "statisticalAnalysis": "string",
    "limitations": ["string"],
    "conclusion": "string",
    "futureDirections": ["string"]
  },
  "sections": [
    { "section": "Abstract|Introduction|Literature Review|Materials and Methods|Results|Discussion|Conclusion|References", "status": "analyzed|not-available", "notes": "string" }
  ],
  "pharmaExtraction": {
    "Drug / API": "string",
    "Disease / Indication": "string",
    "Dosage Form": "string",
    "Drug Delivery System": "string",
    "Polymers / Excipients": "string",
    "Analytical Method / Instrument": "string",
    "Particle Size / PDI / Zeta": "string",
    "Entrapment Efficiency / Drug Loading": "string",
    "Dissolution / Stability": "string",
    "PK Parameters / Clinical Endpoints": "string"
  },
  "qualityObservations": {
    "studyDesign": "string",
    "strengths": ["string"],
    "limitations": ["string"],
    "sampleSizeInfo": "string",
    "controlsInfo": "string",
    "biasRisks": ["string"],
    "reproducibilityNotes": "string",
    "evidenceNote": "string"
  }
}`;

      try {
        const res = await client.models.generateContent({
          model: MODEL_FAST,
          contents: prompt,
        });
        const parsed = parseJsonBlock(res.text || '');
        if (parsed?.summary && parsed?.pharmaExtraction) {
          return {
            userId,
            paperId: paper.id,
            basis,
            source: 'gemini',
            model: MODEL_FAST,
            generatedAt: now,
            summary: parsed.summary,
            sections: Array.isArray(parsed.sections) ? parsed.sections : [],
            pharmaExtraction: parsed.pharmaExtraction,
            qualityObservations: {
              ...parsed.qualityObservations,
              evidenceNote:
                basis === 'full-text'
                  ? 'Based on extracted full-text excerpt; verify key values against original PDF.'
                  : 'Based on abstract/metadata only — full-text quality judgment is NOT possible.',
            },
          };
        }
      } catch {
        // Fall through to honest structured fallback
      }
    }

    // Honest Structured-Reference Fallback (no invented values)
    const fallbackSections = [
      'Abstract',
      'Introduction',
      'Literature Review',
      'Materials and Methods',
      'Results',
      'Discussion',
      'Conclusion',
      'References',
    ].map((sec) => ({
      section: sec,
      status: (sec === 'Abstract' && paper.abstract) || hasFullText ? ('analyzed' as const) : ('not-available' as const),
      notes:
        sec === 'Abstract' && paper.abstract
          ? paper.abstract.slice(0, 260)
          : hasFullText
            ? 'Full text available — enable Gemini API key for deep automated section extraction.'
            : 'Section text not present in available record.',
    }));

    return {
      userId,
      paperId: paper.id,
      basis,
      source: 'structured-reference',
      model: 'deterministic-fallback',
      generatedAt: now,
      summary: {
        background: paper.abstract ? paper.abstract.slice(0, 280) : 'Abstract not provided by source database.',
        problem: 'Not automatically extracted without configured Gemini API key.',
        objective: 'See original abstract or full-text PDF.',
        hypothesis: 'Not reported in available metadata.',
        methodology: paper.studyDesign || 'Not specified by source metadata.',
        materials: 'Not reported in available metadata.',
        experimentalDesign: paper.studyDesign || 'Not specified.',
        populationOrModel: paper.species || 'Unspecified',
        mainFindings: paper.abstract
          ? [paper.abstract.slice(0, 320)]
          : ['No abstract available; open original source or attach PDF.'],
        statisticalAnalysis: 'Not reported in available metadata.',
        limitations: ['Gemini AI key not configured — showing structured bibliographic fallback only.'],
        conclusion: paper.journal ? `Indexed in ${paper.journal} (${paper.publicationYear ?? 'n.d.'}).` : 'Verify at original source.',
        futureDirections: ['Attach full-text PDF or configure Gemini API key for detailed analysis.'],
      },
      sections: fallbackSections,
      pharmaExtraction: {
        'Drug / API': 'Not reported in available metadata',
        'Disease / Indication': paper.meshTerms.slice(0, 3).join(', ') || 'Not specified',
        'Dosage Form': 'Not reported in available metadata',
        'Drug Delivery System': 'Not reported in available metadata',
        'Polymers / Excipients': 'Not reported in available metadata',
        'Analytical Method / Instrument': 'Not reported in available metadata',
        'Particle Size / PDI / Zeta': 'Not reported in available metadata',
        'Entrapment Efficiency / Drug Loading': 'Not reported in available metadata',
        'Dissolution / Stability': 'Not reported in available metadata',
        'PK Parameters / Clinical Endpoints': 'Not reported in available metadata',
      },
      qualityObservations: {
        studyDesign: paper.studyDesign || 'Unspecified',
        strengths: paper.doi || paper.pmid ? ['Traceable identifier present (' + [paper.doi, paper.pmid].filter(Boolean).join(' / ') + ').'] : [],
        limitations: ['Automated risk-of-bias scoring is disabled — review full text manually.'],
        sampleSizeInfo: 'Not reported in available metadata.',
        controlsInfo: 'Not reported in available metadata.',
        biasRisks: ['Cannot assess bias from metadata/abstract alone.'],
        reproducibilityNotes: paper.isOpenAccess ? 'Open-access link available for verification.' : 'Full text may be restricted.',
        evidenceNote: `Basis: ${basis}. Structured fallback used (Gemini API key not configured).`,
      },
    };
  },

  async askPaperQuestion(
    paper: LiteraturePaperRecord,
    question: string,
    fullTextExcerpt?: string
  ): Promise<{ answer: string; basis: string; source: 'gemini' | 'structured-reference'; model: string }> {
    const hasFull = Boolean(fullTextExcerpt && fullTextExcerpt.trim().length > 400);
    const basis = hasFull ? 'full-text excerpt' : paper.abstract ? 'abstract only' : 'metadata only';
    const client = await IntegrationConfigService.getGeminiClient();
    if (client) {
      try {
        const res = await client.models.generateContent({
          model: MODEL_REASONING,
          contents: `Answer this question about a scientific paper using ONLY the provided text (${basis}). If the text does not contain enough evidence, say so explicitly. Never invent numbers, citations, or results. Reference section/page when present in the text.

Paper: ${paper.title} (${paper.publicationYear ?? 'n.d.'}) — ${paper.journal}
Text:
${hasFull ? fullTextExcerpt!.slice(0, 20000) : paper.abstract || 'No abstract available.'}

Question: ${question}`,
        });
        if (res.text?.trim()) {
          return { answer: res.text.trim(), basis, source: 'gemini', model: MODEL_REASONING };
        }
      } catch {
        // Fallback below
      }
    }
    return {
      answer: `Automated Q&A requires a configured Gemini API key. Based on ${basis}, please review the paper directly: ${paper.sourceUrl}.`,
      basis,
      source: 'structured-reference',
      model: 'deterministic-fallback',
    };
  },

  async comparePapers(papers: LiteraturePaperRecord[]): Promise<LiteraturePaperComparisonResult> {
    const metaList = papers.map((p) => ({
      id: p.id,
      title: p.title,
      year: p.publicationYear,
      journal: p.journal,
    }));

    const client = await IntegrationConfigService.getGeminiClient();
    if (client) {
      try {
        const prompt = `Compare these ${papers.length} scientific papers using ONLY their provided titles, abstracts, and metadata.
RULES:
- Never fabricate missing numbers or outcomes. Write "Not reported" when absent.
- Never equate incompatible endpoints/models (e.g., in-vitro vs human RCT).
- Identify common findings, conflicting findings, methodological differences, trends, and evidence gaps.

PAPERS:
${papers
  .map(
    (p, i) =>
      `[${i + 1}] ID=${p.id} | Title: ${p.title} | Year: ${p.publicationYear ?? 'n.d.'} | Design: ${p.studyDesign || 'Unspecified'} | Species: ${p.species || 'Unspecified'} | Abstract: ${p.abstract || 'No abstract'}`
  )
  .join('\n\n')}

Respond with valid JSON ONLY:
{
  "matrix": [
    { "dimension": "Research Objective|Study Design|Population / Model|Drug / API|Methodology|Key Outcomes|Limitations", "values": { "<paperId>": "string" } }
  ],
  "commonFindings": ["string"],
  "conflictingFindings": ["string"],
  "methodologicalDifferences": ["string"],
  "researchTrends": ["string"],
  "evidenceGaps": ["string"],
  "compatibilityWarning": "string"
}`;
        const res = await client.models.generateContent({ model: MODEL_REASONING, contents: prompt });
        const parsed = parseJsonBlock(res.text || '');
        if (Array.isArray(parsed?.matrix)) {
          return {
            papers: metaList,
            matrix: parsed.matrix,
            commonFindings: parsed.commonFindings || [],
            conflictingFindings: parsed.conflictingFindings || [],
            methodologicalDifferences: parsed.methodologicalDifferences || [],
            researchTrends: parsed.researchTrends || [],
            evidenceGaps: parsed.evidenceGaps || [],
            compatibilityWarning:
              parsed.compatibilityWarning ||
              'Verify outcome equivalence across study designs (in-vitro, animal, human) before direct synthesis.',
            source: 'gemini',
            model: MODEL_REASONING,
          };
        }
      } catch {
        // Fallback below
      }
    }

    const row = (dim: string, fn: (p: LiteraturePaperRecord) => string) => ({
      dimension: dim,
      values: Object.fromEntries(papers.map((p) => [p.id, fn(p)])),
    });

    return {
      papers: metaList,
      matrix: [
        row('Publication Year', (p) => (p.publicationYear ? String(p.publicationYear) : 'Not specified')),
        row('Journal / Source', (p) => p.journal || 'Not specified'),
        row('Study Design', (p) => p.studyDesign || 'Not specified'),
        row('Population / Model', (p) => p.species || 'Unspecified'),
        row('Citation Count', (p) => (p.citationCount !== null ? String(p.citationCount) : 'Not reported')),
        row('Open Access Status', (p) => p.oaStatus),
        row('DOI / PMID', (p) => [p.doi ? `DOI:${p.doi}` : '', p.pmid ? `PMID:${p.pmid}` : ''].filter(Boolean).join(' · ') || 'Not specified'),
      ],
      commonFindings: ['Configure Gemini API key for automated cross-abstract synthesis.'],
      conflictingFindings: ['Manual full-text review required to identify conflicting findings.'],
      methodologicalDifferences: Array.from(new Set(papers.map((p) => p.studyDesign || 'Unspecified'))).map(
        (d) => `Includes design: ${d}`
      ),
      researchTrends: [],
      evidenceGaps: ['Cannot determine evidence gaps reliably without full-text review or Gemini synthesis.'],
      compatibilityWarning:
        'Automated comparison used bibliographic metadata fallback. Never treat outcomes from different models or designs as directly equivalent.',
      source: 'structured-reference',
      model: 'deterministic-fallback',
    };
  },

  async synthesizeLiteratureReview(
    papers: LiteraturePaperRecord[],
    topic: string,
    style: 'Simple English' | 'Academic English' | 'Advanced Scientific English'
  ): Promise<{ draft: string; source: 'gemini' | 'structured-reference'; model: string }> {
    const client = await IntegrationConfigService.getGeminiClient();
    if (client) {
      try {
        const res = await client.models.generateContent({
          model: MODEL_REASONING,
          contents: `Draft a concise evidence-based literature review section on "${topic}" written in ${style}.
STRICT RULES:
- Cite ONLY the numbered papers listed below using [1], [2], etc. NEVER invent citations.
- Distinguish animal, in-vitro, and human evidence.
- State clearly that synthesis is based on available abstracts only unless full text is provided.
- Preserve study limitations and note conflicting evidence or gaps.

SOURCES:
${papers
  .map(
    (p, i) =>
      `[${i + 1}] ${p.authors[0] || 'Unknown'} (${p.publicationYear ?? 'n.d.'}). "${p.title}". ${p.journal}. ${p.doi ? `DOI:${p.doi}` : ''} ${p.pmid ? `PMID:${p.pmid}` : ''}\nAbstract: ${p.abstract || 'Abstract unavailable'}`
  )
  .join('\n\n')}`,
        });
        if (res.text?.trim()) {
          return { draft: res.text.trim(), source: 'gemini', model: MODEL_REASONING };
        }
      } catch {
        // Fallback below
      }
    }
    const list = papers
      .map((p, i) => `[${i + 1}] ${p.authors[0] || 'Unknown'} (${p.publicationYear ?? 'n.d.'}) — ${p.title} (${p.journal})`)
      .join('\n');
    return {
      draft: `Structured Evidence Outline for "${topic}" (${style}; Gemini key not configured):\n\n${list}\n\nNote: This outline lists verified source records only. Configure a Gemini API key to generate prose synthesis.`,
      source: 'structured-reference',
      model: 'deterministic-fallback',
    };
  },
};
