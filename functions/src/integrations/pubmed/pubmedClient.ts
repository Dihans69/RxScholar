import { resolveIntegrationRuntimeConfig } from '../../integrations';
import { validateHttpsUrl } from '../../integrationVault';

export interface PubMedClientRuntimeConfig {
  isEnabled: boolean;
  endpoint: string;
  email: string;
  toolName: string;
  apiKey?: string;
  requestsPerSecond: number;
  defaultRetmax: number;
  overlapHours: number;
}

export class PubMedClientError extends Error {
  public readonly code:
    | 'PUBMED_DISABLED'
    | 'INVALID_CONFIG'
    | 'RATE_LIMITED'
    | 'TIMEOUT'
    | 'UPSTREAM_ERROR'
    | 'INVALID_RESPONSE';
  public readonly statusCode?: number;
  public readonly retryable: boolean;

  constructor(
    message: string,
    code: PubMedClientError['code'],
    options?: { statusCode?: number; retryable?: boolean }
  ) {
    super(message);
    this.name = 'PubMedClientError';
    this.code = code;
    this.statusCode = options?.statusCode;
    this.retryable = Boolean(options?.retryable);
  }
}

const DEFAULT_EUTILS_ENDPOINT = 'https://eutils.ncbi.nlm.nih.gov/entrez/eutils';
const RETRYABLE_HTTP_CODES = new Set([429, 500, 502, 503, 504]);

export function sanitizePubMedErrorMessage(raw: string, apiKey?: string): string {
  let cleaned = raw || 'PubMed request failed.';
  if (apiKey && apiKey.trim()) {
    cleaned = cleaned.split(apiKey.trim()).join('[REDACTED]');
  }
  cleaned = cleaned.replace(/api_key=[^&\s]+/gi, 'api_key=[REDACTED]');
  return cleaned;
}

class AdaptivePubMedClient {
  private lastRequestAt = 0;
  private queue: Promise<void> = Promise.resolve();
  private readonly inflightRequests = new Map<string, Promise<string>>();

  public async getRuntimeConfig(apiKeyOverride?: string): Promise<PubMedClientRuntimeConfig> {
    const cfg = await resolveIntegrationRuntimeConfig('pubmed');
    if (!cfg.isEnabled) {
      throw new PubMedClientError(
        'PubMed / NCBI integration is disabled in Settings → API & Integrations.',
        'PUBMED_DISABLED',
        { retryable: false }
      );
    }

    const endpoint = (cfg.publicConfig.endpoint || DEFAULT_EUTILS_ENDPOINT).replace(/\/+$/, '');
    try {
      validateHttpsUrl(endpoint);
    } catch (err: any) {
      throw new PubMedClientError(
        err?.message || 'Configured PubMed endpoint is invalid.',
        'INVALID_CONFIG',
        { retryable: false }
      );
    }

    const apiKey = (cfg.secrets.apiKey || apiKeyOverride || process.env.NCBI_API_KEY || '').trim() || undefined;
    const maxAllowedRps = apiKey ? 10 : 3;
    const configuredRps = Number(cfg.publicConfig.other?.requestsPerSecond || maxAllowedRps);
    const requestsPerSecond = Math.max(
      1,
      Math.min(maxAllowedRps, Number.isFinite(configuredRps) ? configuredRps : maxAllowedRps)
    );

    const defaultRetmaxRaw = Number(cfg.publicConfig.other?.defaultRetmax || 20);
    const defaultRetmax = Math.max(5, Math.min(100, Number.isFinite(defaultRetmaxRaw) ? defaultRetmaxRaw : 20));

    const overlapRaw = Number(cfg.publicConfig.other?.overlapHours || 24);
    const overlapHours = Math.max(1, Math.min(168, Number.isFinite(overlapRaw) ? overlapRaw : 24));

    return {
      isEnabled: true,
      endpoint,
      email: (cfg.publicConfig.email || process.env.CROSSREF_MAILTO || 'research@rxscholar.edu').trim(),
      toolName: (cfg.publicConfig.toolName || 'RxScholar').trim(),
      apiKey,
      requestsPerSecond,
      defaultRetmax,
      overlapHours,
    };
  }

  private scheduleRateSlot(requestsPerSecond: number): Promise<void> {
    // Keep a small safety buffer above theoretical gap (e.g. 360ms for 3 rps, 115ms for 10 rps)
    const minGapMs = Math.ceil(1000 / Math.max(1, requestsPerSecond)) + 15;
    const run = this.queue.then(async () => {
      const now = Date.now();
      const waitMs = Math.max(0, this.lastRequestAt + minGapMs - now);
      if (waitMs > 0) {
        await new Promise((resolve) => setTimeout(resolve, waitMs));
      }
      this.lastRequestAt = Date.now();
    });
    this.queue = run.catch(() => undefined);
    return run;
  }

  public async requestText(
    eutilPath: 'esearch.fcgi' | 'efetch.fcgi' | 'esummary.fcgi' | 'elink.fcgi',
    paramsInput: Record<string, string>,
    options?: {
      timeoutMs?: number;
      maxRetries?: number;
      apiKeyOverride?: string;
      dedupeKey?: string;
    }
  ): Promise<{ text: string; config: PubMedClientRuntimeConfig }> {
    const config = await this.getRuntimeConfig(options?.apiKeyOverride);
    const params = new URLSearchParams(paramsInput);
    params.set('tool', config.toolName);
    if (config.email) params.set('email', config.email);
    if (config.apiKey) params.set('api_key', config.apiKey);

    const requestUrl = `${config.endpoint}/${eutilPath}?${params.toString()}`;
    const dedupeKey = options?.dedupeKey || `${eutilPath}:${new URLSearchParams(paramsInput).toString()}`;

    const existingInflight = this.inflightRequests.get(dedupeKey);
    if (existingInflight) {
      const text = await existingInflight;
      return { text, config };
    }

    const execute = async (): Promise<string> => {
      const maxRetries = options?.maxRetries ?? 3;
      const timeoutMs = options?.timeoutMs ?? 20000;
      let lastError: PubMedClientError | null = null;

      for (let attempt = 0; attempt <= maxRetries; attempt++) {
        await this.scheduleRateSlot(config.requestsPerSecond);
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), timeoutMs);

        try {
          const response = await fetch(requestUrl, {
            method: 'GET',
            headers: {
              'User-Agent': `${config.toolName}/2.0 (mailto:${config.email})`,
              Accept: 'application/json, application/xml, text/xml, */*',
            },
            signal: controller.signal,
          });

          if (!response.ok) {
            const retryable = RETRYABLE_HTTP_CODES.has(response.status);
            const code: PubMedClientError['code'] =
              response.status === 429 ? 'RATE_LIMITED' : 'UPSTREAM_ERROR';
            const err = new PubMedClientError(
              `NCBI ${eutilPath} returned HTTP ${response.status}`,
              code,
              { statusCode: response.status, retryable }
            );
            if (retryable && attempt < maxRetries) {
              lastError = err;
              const retryAfterHeader = Number(response.headers.get('retry-after') || '0');
              const backoffMs =
                retryAfterHeader > 0
                  ? Math.min(10000, retryAfterHeader * 1000)
                  : Math.min(8000, 450 * Math.pow(2, attempt)) + Math.floor(Math.random() * 150);
              await new Promise((resolve) => setTimeout(resolve, backoffMs));
              continue;
            }
            throw err;
          }

          return await response.text();
        } catch (err: any) {
          if (err instanceof PubMedClientError) {
            if (!err.retryable || attempt >= maxRetries) {
              throw err;
            }
            lastError = err;
          } else {
            const isAbort = err?.name === 'AbortError';
            const wrapped = new PubMedClientError(
              sanitizePubMedErrorMessage(
                isAbort ? `NCBI ${eutilPath} timed out after ${timeoutMs}ms` : err?.message || 'Network error',
                config.apiKey
              ),
              isAbort ? 'TIMEOUT' : 'UPSTREAM_ERROR',
              { retryable: true }
            );
            if (attempt >= maxRetries) {
              throw wrapped;
            }
            lastError = wrapped;
            const backoffMs = Math.min(8000, 450 * Math.pow(2, attempt)) + Math.floor(Math.random() * 150);
            await new Promise((resolve) => setTimeout(resolve, backoffMs));
          }
        } finally {
          clearTimeout(timer);
        }
      }

      throw lastError || new PubMedClientError('PubMed request exhausted retries.', 'UPSTREAM_ERROR');
    };

    const promise = execute().finally(() => {
      this.inflightRequests.delete(dedupeKey);
    });
    this.inflightRequests.set(dedupeKey, promise);

    const text = await promise;
    return { text, config };
  }

  public async requestJson<T = any>(
    eutilPath: 'esearch.fcgi' | 'esummary.fcgi' | 'elink.fcgi',
    paramsInput: Record<string, string>,
    options?: {
      timeoutMs?: number;
      maxRetries?: number;
      apiKeyOverride?: string;
      dedupeKey?: string;
    }
  ): Promise<{ json: T; config: PubMedClientRuntimeConfig }> {
    const { text, config } = await this.requestText(eutilPath, paramsInput, options);
    try {
      const json = JSON.parse(text) as T;
      return { json, config };
    } catch {
      throw new PubMedClientError(
        `NCBI ${eutilPath} returned malformed JSON response.`,
        'INVALID_RESPONSE',
        { retryable: false }
      );
    }
  }
}

export const pubmedClient = new AdaptivePubMedClient();
export { AdaptivePubMedClient };
