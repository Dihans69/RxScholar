import { DDIAnalysisResult, DDIPresetScenario, MedicineProduct } from '../types';
import { DDI_PRESET_SCENARIOS } from '../data/ddiInteractionRules';

export class DdiService {
  private static clientCache = new Map<string, DDIAnalysisResult>();

  /**
   * Request server-side DDI analysis with cached response
   */
  public static async analyzeMedicines(
    medicineIds: string[],
    fallbackCatalog?: MedicineProduct[]
  ): Promise<DDIAnalysisResult> {
    if (!medicineIds || medicineIds.length === 0) {
      throw new Error('Please select at least one medicine to analyze.');
    }

    const sortedKey = medicineIds.slice().sort().join('::');

    // 1. Try server-side cached query API
    try {
      const response = await fetch('/api/ddi/analyze', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ medicineIds }),
      });

      if (response.ok) {
        const result: DDIAnalysisResult = await response.json();
        // Update client cache
        this.clientCache.set(sortedKey, result);
        return result;
      }
    } catch (err) {
      console.warn('Server DDI API unavailable, utilizing client fallback:', err);
    }

    // 2. Client Cache Hit Check
    if (this.clientCache.has(sortedKey)) {
      const cached = this.clientCache.get(sortedKey)!;
      return {
        ...cached,
        cached: true,
        cacheHit: true,
      };
    }

    // 3. Fallback Client-side calculation if offline
    return this.fallbackClientAnalysis(medicineIds, fallbackCatalog || []);
  }

  /**
   * Fetch Server Cache Diagnostics
   */
  public static async getServerCacheStats(): Promise<{
    totalRequests: number;
    cacheHits: number;
    cacheMisses: number;
    hitRatio: string;
    activeEntriesCount: number;
    maxCapacity: number;
    ttlMinutes: number;
    cachedKeys: string[];
  } | null> {
    try {
      const res = await fetch('/api/ddi/cache-stats');
      if (res.ok) {
        return await res.json();
      }
    } catch {
      // Ignored in offline
    }
    return null;
  }

  /**
   * Clear Server DDI Cache
   */
  public static async clearServerCache(): Promise<boolean> {
    try {
      const res = await fetch('/api/ddi/cache-clear', { method: 'POST' });
      if (res.ok) {
        this.clientCache.clear();
        return true;
      }
    } catch {}
    return false;
  }

  /**
   * Retrieve Preset Scenarios
   */
  public static getPresets(): DDIPresetScenario[] {
    return DDI_PRESET_SCENARIOS;
  }

  /**
   * Fallback client-side calculation
   */
  private static fallbackClientAnalysis(
    medicineIds: string[],
    catalog: MedicineProduct[]
  ): DDIAnalysisResult {
    const startTime = performance.now();
    const resolved = medicineIds.map((id) => {
      const found = catalog.find((m) => m.id === id);
      return {
        id,
        name: found ? found.genericName : id,
        brandNames: found ? found.brandNames : [],
        drugClass: found ? found.drugClass : 'Pharmaceutical Product',
        therapeuticClass: found ? found.therapeuticClass : 'General Agent',
        cypEnzymes: found?.pharmacokinetics?.cypEnzymes || [],
      };
    });

    const elapsed = parseFloat((performance.now() - startTime).toFixed(2));
    return {
      analyzedMedicineIds: medicineIds,
      analyzedMedicines: resolved,
      totalMedicines: resolved.length,
      totalInteractions: 0,
      contraindicatedCount: 0,
      majorCount: 0,
      moderateCount: 0,
      minorCount: 0,
      polypharmacyRiskScore: Math.min(medicineIds.length * 6, 20),
      polypharmacyRiskLevel: 'Low',
      riskInterpretation: 'Baseline evaluation. Connect to online server for complete cross-referenced monograph network.',
      interactions: [],
      systemImpacts: [],
      cypMatrix: [],
      cached: false,
      cacheKey: medicineIds.slice().sort().join('::'),
      analysisTimeMs: elapsed,
      serverTimestamp: new Date().toISOString(),
    };
  }
}
