import { DiagramSpecification } from '../types';

export interface ValidatedMCQItem {
  question: string;
  options: Array<{ id: 'A' | 'B' | 'C' | 'D'; text: string }>;
  correctOptionId: 'A' | 'B' | 'C' | 'D';
  explanation: string;
  difficulty: string;
  topic: string;
  bloomLevel: string;
  citations?: string[];
}

export function extractAndParseJson<T = Record<string, unknown>>(rawText: string): T {
  const trimmed = (rawText || '').trim();
  if (!trimmed) {
    throw new Error('AI returned an empty response when JSON was required.');
  }

  // Strip optional markdown code fences
  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  const candidate = fenceMatch ? fenceMatch[1].trim() : trimmed;

  try {
    return JSON.parse(candidate) as T;
  } catch {
    // Fallback: locate outer JSON object or array
    const firstBrace = candidate.indexOf('{');
    const firstBracket = candidate.indexOf('[');
    const start =
      firstBrace === -1
        ? firstBracket
        : firstBracket === -1
        ? firstBrace
        : Math.min(firstBrace, firstBracket);
    if (start >= 0) {
      const endBrace = candidate.lastIndexOf('}');
      const endBracket = candidate.lastIndexOf(']');
      const end = Math.max(endBrace, endBracket);
      if (end > start) {
        const sliced = candidate.slice(start, end + 1);
        return JSON.parse(sliced) as T;
      }
    }
    throw new Error('AI output could not be parsed as valid JSON.');
  }
}

export function validateMcqSet(rawItems: unknown): {
  validMcqs: ValidatedMCQItem[];
  rejectedReasons: string[];
} {
  if (!Array.isArray(rawItems)) {
    return {
      validMcqs: [],
      rejectedReasons: ['MCQ output must be an array of question objects.'],
    };
  }

  const validMcqs: ValidatedMCQItem[] = [];
  const rejectedReasons: string[] = [];
  const expectedIds: Array<'A' | 'B' | 'C' | 'D'> = ['A', 'B', 'C', 'D'];

  rawItems.forEach((raw, idx) => {
    if (!raw || typeof raw !== 'object') {
      rejectedReasons.push(`MCQ #${idx + 1}: Invalid object.`);
      return;
    }
    const item = raw as Record<string, unknown>;
    const question = typeof item.question === 'string' ? item.question.trim() : '';
    const explanation = typeof item.explanation === 'string' ? item.explanation.trim() : '';
    if (!question || question.length < 10) {
      rejectedReasons.push(`MCQ #${idx + 1}: Missing or too-short question stem.`);
      return;
    }
    if (!explanation || explanation.length < 10) {
      rejectedReasons.push(`MCQ #${idx + 1}: Missing explanatory rationale.`);
      return;
    }

    const rawOptions = Array.isArray(item.options) ? item.options : [];
    const normalizedOptions: Array<{ id: 'A' | 'B' | 'C' | 'D'; text: string }> = [];
    const seenText = new Set<string>();

    for (let i = 0; i < Math.min(4, rawOptions.length); i++) {
      const opt = rawOptions[i];
      const expectedId = expectedIds[i];
      let text = '';
      if (typeof opt === 'string') {
        text = opt.replace(/^[A-D][).:\s]+/, '').trim();
      } else if (opt && typeof opt === 'object') {
        text = String((opt as Record<string, unknown>).text || '').trim();
      }
      if (text && !seenText.has(text.toLowerCase())) {
        seenText.add(text.toLowerCase());
        normalizedOptions.push({ id: expectedId, text });
      }
    }

    if (normalizedOptions.length !== 4) {
      rejectedReasons.push(`MCQ #${idx + 1}: Must contain 4 distinct non-empty options.`);
      return;
    }

    const rawCorrect = String(item.correctOptionId || item.correctAnswer || '')
      .trim()
      .toUpperCase()
      .slice(0, 1);

    if (!['A', 'B', 'C', 'D'].includes(rawCorrect)) {
      rejectedReasons.push(`MCQ #${idx + 1}: Invalid correctOptionId '${rawCorrect}'.`);
      return;
    }

    validMcqs.push({
      question,
      options: normalizedOptions,
      correctOptionId: rawCorrect as 'A' | 'B' | 'C' | 'D',
      explanation,
      difficulty: typeof item.difficulty === 'string' ? item.difficulty : 'Intermediate',
      topic: typeof item.topic === 'string' ? item.topic : 'Pharmacy Sciences',
      bloomLevel: typeof item.bloomLevel === 'string' ? item.bloomLevel : 'Application',
      citations: Array.isArray(item.citations)
        ? item.citations.filter((c): c is string => typeof c === 'string')
        : undefined,
    });
  });

  return { validMcqs, rejectedReasons };
}

export function normalizeDiagramSpecs(rawDiagrams: unknown): DiagramSpecification[] {
  if (!Array.isArray(rawDiagrams)) return [];
  const validTypes = new Set(['pathway', 'workflow', 'flowchart', 'mechanism', 'comparison_matrix']);
  return rawDiagrams
    .filter((d): d is Record<string, unknown> => Boolean(d && typeof d === 'object'))
    .slice(0, 5)
    .map((d, idx) => {
      const nodes = Array.isArray(d.nodes)
        ? d.nodes
            .filter((n): n is Record<string, unknown> => Boolean(n && typeof n === 'object'))
            .map((n, nIdx) => ({
              id: String(n.id || `n${nIdx + 1}`),
              label: String(n.label || `Step ${nIdx + 1}`).slice(0, 120),
              group: typeof n.group === 'string' ? n.group : undefined,
              detail: typeof n.detail === 'string' ? n.detail.slice(0, 240) : undefined,
            }))
        : [];
      const edges = Array.isArray(d.edges)
        ? d.edges
            .filter((e): e is Record<string, unknown> => Boolean(e && typeof e === 'object'))
            .map((e) => ({
              from: String(e.from || ''),
              to: String(e.to || ''),
              label: typeof e.label === 'string' ? e.label.slice(0, 80) : undefined,
            }))
            .filter((e) => e.from && e.to)
        : [];
      const mermaidSyntax =
        typeof d.mermaidSyntax === 'string' && d.mermaidSyntax.trim()
          ? d.mermaidSyntax.trim()
          : nodes.length > 0
          ? `flowchart TD\n${edges.map((e) => `  ${e.from}-->${e.label ? `|${e.label}|` : ''}${e.to}`).join('\n')}`
          : '';
      return {
        id: String(d.id || `diag_${idx + 1}`),
        diagramType: (validTypes.has(String(d.diagramType))
          ? String(d.diagramType)
          : 'workflow') as DiagramSpecification['diagramType'],
        title: String(d.title || 'Pharmaceutical Mechanism & Workflow'),
        caption: String(d.caption || 'Structured scientific diagram specification.'),
        mermaidSyntax,
        nodes,
        edges,
      };
    });
}
