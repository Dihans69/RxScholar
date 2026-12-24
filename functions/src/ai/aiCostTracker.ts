import { adminDb } from '../firebaseAdmin';
import { AIConfigurationDoc, AIUsageLogDoc } from '../types';
import { getAIConfiguration } from './aiConfiguration';

export interface QuotaCheckResult {
  allowed: boolean;
  reason?: string;
  dailyRequests: number;
  monthlyRequests: number;
  dailyTokens: number;
  monthlyTokens: number;
  userDailyRequests: number;
}

export async function checkQuotaAllowance(
  actorUid: string,
  configOverride?: AIConfigurationDoc
): Promise<QuotaCheckResult> {
  const cfg = configOverride || (await getAIConfiguration());
  const now = new Date();
  const dayStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())).toISOString();
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();

  const snap = await adminDb
    .collection('aiUsageLogs')
    .where('timestamp', '>=', monthStart)
    .limit(2000)
    .get();

  let dailyRequests = 0;
  let monthlyRequests = 0;
  let dailyTokens = 0;
  let monthlyTokens = 0;
  let userDailyRequests = 0;

  for (const docSnap of snap.docs) {
    const log = docSnap.data() as AIUsageLogDoc;
    if (!log.success) continue;
    monthlyRequests += 1;
    monthlyTokens += Number(log.totalTokens || 0);
    if (log.timestamp >= dayStart) {
      dailyRequests += 1;
      dailyTokens += Number(log.totalTokens || 0);
      if (log.actorUid === actorUid) {
        userDailyRequests += 1;
      }
    }
  }

  if (cfg.quotas.blockOnBudgetExceeded) {
    if (dailyRequests >= cfg.quotas.dailyRequestLimit) {
      return {
        allowed: false,
        reason: `Daily AI request quota reached (${dailyRequests}/${cfg.quotas.dailyRequestLimit}).`,
        dailyRequests,
        monthlyRequests,
        dailyTokens,
        monthlyTokens,
        userDailyRequests,
      };
    }
    if (monthlyRequests >= cfg.quotas.monthlyRequestLimit) {
      return {
        allowed: false,
        reason: `Monthly AI request quota reached (${monthlyRequests}/${cfg.quotas.monthlyRequestLimit}).`,
        dailyRequests,
        monthlyRequests,
        dailyTokens,
        monthlyTokens,
        userDailyRequests,
      };
    }
    if (dailyTokens >= cfg.quotas.dailyTokenBudget) {
      return {
        allowed: false,
        reason: `Daily token budget reached (${dailyTokens.toLocaleString()}/${cfg.quotas.dailyTokenBudget.toLocaleString()}).`,
        dailyRequests,
        monthlyRequests,
        dailyTokens,
        monthlyTokens,
        userDailyRequests,
      };
    }
    if (monthlyTokens >= cfg.quotas.monthlyTokenBudget) {
      return {
        allowed: false,
        reason: `Monthly token budget reached (${monthlyTokens.toLocaleString()}/${cfg.quotas.monthlyTokenBudget.toLocaleString()}).`,
        dailyRequests,
        monthlyRequests,
        dailyTokens,
        monthlyTokens,
        userDailyRequests,
      };
    }
    if (actorUid !== 'system_scheduler' && userDailyRequests >= cfg.quotas.perUserDailyLimit) {
      return {
        allowed: false,
        reason: `Per-user daily AI limit reached (${userDailyRequests}/${cfg.quotas.perUserDailyLimit}).`,
        dailyRequests,
        monthlyRequests,
        dailyTokens,
        monthlyTokens,
        userDailyRequests,
      };
    }
  }

  return {
    allowed: true,
    dailyRequests,
    monthlyRequests,
    dailyTokens,
    monthlyTokens,
    userDailyRequests,
  };
}

export async function recordAIUsage(
  entry: Omit<AIUsageLogDoc, 'id' | 'logId' | 'timestamp'>
): Promise<AIUsageLogDoc> {
  const logId = `aiu_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const doc: AIUsageLogDoc = {
    id: logId,
    logId,
    ...entry,
    timestamp: new Date().toISOString(),
  };
  await adminDb.collection('aiUsageLogs').doc(logId).set(doc);
  return doc;
}

export async function getAIUsageSummary(limitCount = 150) {
  const now = new Date();
  const dayStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())).toISOString();
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();

  const snap = await adminDb
    .collection('aiUsageLogs')
    .orderBy('timestamp', 'desc')
    .limit(Math.max(50, Math.min(1000, limitCount)))
    .get();

  const logs = snap.docs.map((d) => d.data() as AIUsageLogDoc);
  const byModelMap = new Map<string, { model: string; requests: number; tokens: number; costUsd: number }>();
  const byFeatureMap = new Map<string, { feature: string; requests: number; tokens: number; costUsd: number }>();

  let successfulRequests = 0;
  let failedRequests = 0;
  let fallbackRequests = 0;
  let dailyRequests = 0;
  let monthlyRequests = 0;
  let dailyTokens = 0;
  let monthlyTokens = 0;
  let totalTokens = 0;
  let totalEstimatedCostUsd = 0;
  let latencySum = 0;

  for (const log of logs) {
    if (log.success) successfulRequests += 1;
    else failedRequests += 1;
    if (log.fallbackUsed) fallbackRequests += 1;

    const tok = Number(log.totalTokens || 0);
    const cost = Number(log.estimatedCostUsd || 0);
    totalTokens += tok;
    totalEstimatedCostUsd += cost;
    latencySum += Number(log.latencyMs || 0);

    if (log.timestamp >= monthStart && log.success) {
      monthlyRequests += 1;
      monthlyTokens += tok;
    }
    if (log.timestamp >= dayStart && log.success) {
      dailyRequests += 1;
      dailyTokens += tok;
    }

    const mKey = log.executedModel || log.requestedModel || 'unknown';
    const mAgg = byModelMap.get(mKey) || { model: mKey, requests: 0, tokens: 0, costUsd: 0 };
    mAgg.requests += 1;
    mAgg.tokens += tok;
    mAgg.costUsd = Number((mAgg.costUsd + cost).toFixed(6));
    byModelMap.set(mKey, mAgg);

    const fKey = String(log.featureKey || 'unknown');
    const fAgg = byFeatureMap.get(fKey) || { feature: fKey, requests: 0, tokens: 0, costUsd: 0 };
    fAgg.requests += 1;
    fAgg.tokens += tok;
    fAgg.costUsd = Number((fAgg.costUsd + cost).toFixed(6));
    byFeatureMap.set(fKey, fAgg);
  }

  return {
    totalRequests: logs.length,
    successfulRequests,
    failedRequests,
    fallbackRequests,
    dailyRequests,
    monthlyRequests,
    dailyTokens,
    monthlyTokens,
    totalTokens,
    totalEstimatedCostUsd: Number(totalEstimatedCostUsd.toFixed(6)),
    avgLatencyMs: logs.length > 0 ? Math.round(latencySum / logs.length) : 0,
    byModel: Array.from(byModelMap.values()),
    byFeature: Array.from(byFeatureMap.values()),
    recentLogs: logs.slice(0, 60),
  };
}
