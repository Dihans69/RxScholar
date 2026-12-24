import { AIDetectorEngine } from './aiDetectorEngine';
import { AIDetectorRepository, type DetectorActor } from './aiDetectorRepository';
import { validateHttpsUrl } from './integrationConfigService';
import type {
  CalibratedExternalProviderResult,
  DetectorProviderConfig,
  DocumentAnalysisRequest,
  DocumentAnalysisReport,
  PlagiarismCheckResult,
  WritingImprovementGoal,
  WritingImprovementResponse,
} from '../types/aiDetectorTypes';

export class AIDetectorAIService {
  private static instance: AIDetectorAIService;

  private constructor() {}

  public static getInstance(): AIDetectorAIService {
    if (!AIDetectorAIService.instance) {
      AIDetectorAIService.instance = new AIDetectorAIService();
    }
    return AIDetectorAIService.instance;
  }

  public async testExternalProviderConnection(provider: DetectorProviderConfig): Promise<{
    ok: boolean;
    status: 'connected' | 'unconfigured' | 'error' | 'disabled';
    message: string;
    latencyMs: number;
  }> {
    const start = performance.now();
    if (!provider.endpointUrl || provider.endpointUrl.startsWith('internal://')) {
      if (provider.id === 'builtin-statistical-stylometry') {
        return {
          ok: true,
          status: 'connected',
          message: 'Built-in deterministic statistical stylometry engine is healthy and online.',
          latencyMs: 1,
        };
      }
      return {
        ok: false,
        status: 'unconfigured',
        message: 'No external HTTPS endpoint URL is configured for this provider.',
        latencyMs: 0,
      };
    }

    try {
      const parsedUrl = validateHttpsUrl(provider.endpointUrl);
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);
      try {
        const response = await fetch(parsedUrl.toString(), {
          method: 'HEAD',
          signal: controller.signal,
        });
        const latencyMs = Math.round(performance.now() - start);
        if (response.status >= 500) {
          return {
            ok: false,
            status: 'error',
            message: `Provider endpoint returned server HTTP ${response.status}.`,
            latencyMs,
          };
        }
        return {
          ok: true,
          status: 'connected',
          message: `External endpoint reachable (HTTP ${response.status}).`,
          latencyMs,
        };
      } finally {
        clearTimeout(timeout);
      }
    } catch (err: any) {
      return {
        ok: false,
        status: 'error',
        message: err?.message || 'Connection test failed.',
        latencyMs: Math.round(performance.now() - start),
      };
    }
  }

  private async runConfiguredExternalDetector(
    provider: DetectorProviderConfig,
    text: string
  ): Promise<CalibratedExternalProviderResult | null> {
    if (!provider.endpointUrl || provider.endpointUrl.startsWith('internal://')) {
      return null;
    }
    try {
      const parsed = validateHttpsUrl(provider.endpointUrl);
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 12000);
      try {
        const res = await fetch(parsed.toString(), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text: text.slice(0, provider.maxWordsPerRequest * 7),
            modelVersion: provider.modelVersion,
          }),
          signal: controller.signal,
        });
        if (!res.ok) {
          throw new Error(`External provider returned HTTP ${res.status}`);
        }
        const json = (await res.json()) as any;
        return {
          providerId: provider.id,
          providerName: provider.name,
          modelVersion: String(json.modelVersion || provider.modelVersion || 'external-v1'),
          supportedLanguage: String(json.language || provider.supportedLanguages[0] || 'en'),
          scoreLabel: String(json.scoreLabel || json.label || 'Calibrated Provider Result'),
          scoreValue: typeof json.score === 'number' ? json.score : undefined,
          confidenceBand: json.confidenceBand ? String(json.confidenceBand) : undefined,
          calibrationNote: String(
            json.calibrationNote ||
              `Result supplied by calibrated external provider "${provider.name}".`
          ),
          limitations: [provider.limitationsNote],
          checkedAt: new Date().toISOString(),
        };
      } finally {
        clearTimeout(timeout);
      }
    } catch (err: any) {
      throw new Error(
        `External detector provider "${provider.name}" failed: ${err?.message || 'Request error'}`
      );
    }
  }

  public async analyzeDocument(
    req: DocumentAnalysisRequest,
    actor?: DetectorActor
  ): Promise<DocumentAnalysisReport> {
    const resolvedActor: DetectorActor = actor || {
      uid: req.userId || 'anonymous',
      isAdmin: false,
    };
    const config = AIDetectorRepository.getConfiguration();
    const estimatedWords = (req.extractedText?.match(/[A-Za-z0-9\u00C0-\u024F'-]+/g) || []).length;

    AIDetectorRepository.enforceRateAndQuota(resolvedActor, {
      wordCount: estimatedWords,
      isUpload: req.inputSource === 'upload',
      requiresExternalProvider: Boolean(req.externalProviderId),
    });

    const calibratedProvider = req.externalProviderId
      ? AIDetectorRepository.getProvider(req.externalProviderId)
      : AIDetectorRepository.getActiveCalibratedDetectorProvider();

    const { job } = AIDetectorRepository.createJob({
      userId: resolvedActor.uid,
      documentName: req.documentName || 'Untitled_Submission.txt',
      inputSource: req.inputSource || 'paste',
      analysisMode: req.analysisMode,
      wordCount: estimatedWords,
    });
    AIDetectorRepository.updateJob(job.id, { status: 'processing' });

    try {
      const report = await AIDetectorEngine.analyzeDocument(
        { ...req, userId: resolvedActor.uid },
        {
          config,
          calibratedProvider,
          externalProviderRunner: (prov, txt) => this.runConfiguredExternalDetector(prov, txt),
        }
      );

      const saved = AIDetectorRepository.saveReport(report, resolvedActor);
      AIDetectorRepository.updateJob(job.id, {
        status: 'completed',
        reportId: saved.id,
        completedAt: new Date().toISOString(),
      });
      AIDetectorRepository.recordUsage({
        userId: resolvedActor.uid,
        action: 'analyze',
        inputSource: saved.inputSource,
        fileType: saved.fileType,
        wordCount: saved.wordCount,
        methodUsed: saved.analysisMethod,
        providerId: calibratedProvider?.id,
        processingTimeMs: saved.processingTimeMs,
        success: true,
      });

      return saved;
    } catch (err: any) {
      AIDetectorRepository.updateJob(job.id, {
        status: 'failed',
        errorMessage: err?.message || 'Analysis failed',
        completedAt: new Date().toISOString(),
      });
      AIDetectorRepository.recordUsage({
        userId: resolvedActor.uid,
        action: 'analyze',
        inputSource: req.inputSource || 'paste',
        fileType: req.fileType || 'text/plain',
        wordCount: estimatedWords,
        methodUsed: 'statistical-linguistic-only',
        processingTimeMs: 0,
        success: false,
        errorCode: err?.name || 'ANALYSIS_ERROR',
      });
      throw err;
    }
  }

  public async runPlagiarismCheck(params: {
    documentName: string;
    text: string;
    actor?: DetectorActor;
  }): Promise<PlagiarismCheckResult> {
    const provider = AIDetectorRepository.getActiveSimilarityProvider();
    const res = await AIDetectorEngine.runPlagiarismCheck({
      documentName: params.documentName,
      text: params.text,
      similarityProvider: provider,
    });
    if (params.actor) {
      AIDetectorRepository.recordUsage({
        userId: params.actor.uid,
        action: 'plagiarism-check',
        inputSource: 'paste',
        fileType: 'text/plain',
        wordCount: res.wordCount,
        methodUsed: res.status,
        providerId: provider?.id,
        processingTimeMs: 5,
        success: true,
      });
    }
    return res;
  }

  public async improveWriting(
    options: {
      text: string;
      goal: WritingImprovementGoal;
      audience?: string;
    },
    actor?: DetectorActor
  ): Promise<WritingImprovementResponse> {
    const config = AIDetectorRepository.getConfiguration();
    const result = await AIDetectorEngine.improveWritingWithDiff({
      text: options.text,
      goal: options.goal,
      audience: options.audience,
      activeModel: config.activeAiModel,
    });
    if (actor) {
      AIDetectorRepository.recordUsage({
        userId: actor.uid,
        action: 'improve-writing',
        inputSource: 'paste',
        fileType: 'text/plain',
        wordCount: (options.text.match(/[A-Za-z0-9'-]+/g) || []).length,
        methodUsed: result.modelUsed,
        processingTimeMs: 25,
        success: true,
      });
    }
    return result;
  }
}
