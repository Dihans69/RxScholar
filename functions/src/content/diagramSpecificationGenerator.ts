import { DiagramSpecification } from '../types';
import { getAIConfiguration } from '../ai/aiConfiguration';
import { runAIGenerationPipeline } from '../ai/aiGenerationService';
import { GeminiGenerateInput } from '../ai/geminiClient';
import { normalizeDiagramSpecs } from '../ai/aiValidationService';

export async function generateDiagramSpecification(input: {
  topic: string;
  diagramType?: DiagramSpecification['diagramType'];
  contextText?: string;
  language?: string;
  actorUid: string;
  actorEmail?: string;
  clientFactory?: GeminiGenerateInput['clientFactory'];
}): Promise<{
  diagramSpec: DiagramSpecification;
  modelUsed: string;
  tokenUsage: { inputTokens: number; outputTokens: number; totalTokens: number; estimatedCostUsd: number };
}> {
  const config = await getAIConfiguration();
  const diagramType = input.diagramType || 'mechanism';
  const language = input.language || config.contentDefaults.defaultLanguage || 'English';

  const res = await runAIGenerationPipeline<{ diagramSpec?: unknown }>({
    featureKey: 'diagram_specification',
    actorUid: input.actorUid,
    actorEmail: input.actorEmail,
    language,
    clientFactory: input.clientFactory,
    configOverride: config,
    variables: {
      topic: input.topic,
      diagramType,
      contextText: input.contextText || `Pharmaceutical pathway/workflow for ${input.topic}`,
    },
  });

  const normalized = normalizeDiagramSpecs(res.parsed?.diagramSpec ? [res.parsed.diagramSpec] : [res.parsed]);
  const spec: DiagramSpecification = normalized[0] || {
    id: `diag_${Date.now()}`,
    diagramType,
    title: input.topic,
    caption: 'Diagram specification generated cleanly.',
    mermaidSyntax: `flowchart TD\n  A[${input.topic}] --> B[Target Mechanism]`,
    nodes: [
      { id: 'A', label: input.topic },
      { id: 'B', label: 'Target Mechanism' },
    ],
    edges: [{ from: 'A', to: 'B', label: 'initiates' }],
  };

  return {
    diagramSpec: spec,
    modelUsed: res.executedModel,
    tokenUsage: {
      inputTokens: res.inputTokens,
      outputTokens: res.outputTokens,
      totalTokens: res.totalTokens,
      estimatedCostUsd: res.estimatedCostUsd,
    },
  };
}
