import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { DDI_INTERACTION_RULES, DDI_PRESET_SCENARIOS } from './src/data/ddiInteractionRules';
import { INITIAL_MEDICINES } from './src/data/initialMedicines';
import {
  DDIAnalysisResult,
  DDIInteractionPair,
  DDISystemImpact,
  DDICypMatrixItem,
  DDIMedicineSummary,
  DDIOrganSystem,
  DDIInteractionSeverity,
} from './src/types';
import { AICompoundService } from './src/server/aiCompoundService';
import { AIMoleculeGeneratorService } from './src/server/aiMoleculeGeneratorService';
import { aiMonographService } from './src/server/aiMonographService';
import {
  generateCustomPresentation,
  refineSinglePresentationSlide,
  generateChemicalSynthesisRoute,
} from './src/server/pptGeneratorService';
import { AdsRepository } from './src/server/adsRepository';
import { ResearchAIService } from './src/server/researchAIService';
import { WritingStudioAIService } from './src/server/writingStudioAIService';
import { PharmacyNotesAIService } from './src/server/pharmacyNotesAIService';
import { AIDetectorAIService } from './src/server/aiDetectorAIService';
import { AIDetectorEngine } from './src/server/aiDetectorEngine';
import {
  AIDetectorRepository,
  DetectorAccessError,
  DetectorNotFoundError,
  DetectorQuotaError,
  DetectorRateLimitError,
  DetectorValidationError,
} from './src/server/aiDetectorRepository';
import { ServerPaymentEngine } from './src/server/paymentEngine';
import { AdminSecurityEngine } from './src/server/adminSecurityEngine';
import { IntegrationConfigService } from './src/server/integrationConfigService';
import { LiveResearchEngine } from './src/server/liveResearchEngine';
import { SearchGroundingService } from './src/server/searchGroundingService';
import { KnowledgeExpansionEngine } from './src/server/knowledgeExpansionEngine';
import { ResearchDiscoveryService } from './src/server/researchDiscoveryService';
import { KnowledgeRepository } from './src/server/knowledgeRepository';
import { ResearchPipelineService } from './src/server/researchPipelineService';
import { ResearchScheduler } from './src/server/researchScheduler';
import { PubMedService } from './src/server/pubmedService';
import { PubMedPhase2Service } from './src/server/pubmedPhase2Service';
import { AIPhase3Service } from './src/server/aiPhase3Service';
import {
  WritingStudioService,
  RevisionConflictError,
  QuotaExceededError,
  StudioAccessError,
} from './src/server/writingStudioService';
import { DocumentExportImportService } from './src/server/documentExportImportService';
import {
  PharmacyNotesRepository,
  PharmacyQuotaError,
  PharmacyAccessError,
  PharmacyNotFoundError,
} from './src/server/pharmacyNotesRepository';
import { PharmacyNotesEngine } from './src/server/pharmacyNotesEngine';
import type { AdminPermissionKey } from './src/types/firebasePhase1';
import { CrossrefOpenAlexService } from './src/server/crossrefOpenAlexService';
import {
  PresentationAccessError,
  PresentationNotFoundError,
  PresentationQuotaError,
  PresentationRepository,
  PresentationValidationError,
} from './src/server/presentationRepository';
import { PresentationAIService } from './src/server/presentationAIService';
import {
  GeminiKnowledgeEngine,
  BudgetExceededError,
  GeminiUnavailableError,
} from './src/server/geminiKnowledgeEngine';
import {
  Lab3DAccessError,
  Lab3DNotFoundError,
  Lab3DQuotaError,
  Lab3DRepository,
  Lab3DValidationError,
} from './src/server/lab3dRepository';
import { Lab3DAIService } from './src/server/lab3dAIService';
import {
  AcademyAccessError,
  AcademyNotFoundError,
  AcademyQuotaError,
  AcademyValidationError,
  ResearchAcademyRepository,
} from './src/server/researchAcademyRepository';
import { ResearchAcademyAIService } from './src/server/researchAcademyAIService';
import { registerResearchDrugLabRoutes } from './src/server/registerResearchDrugLabRoutes';
import { registerPvCenterRoutes } from './src/server/registerPvCenterRoutes';
import { registerIndustrialPharmacyRoutes } from './src/server/registerIndustrialPharmacyRoutes';
import { registerPharmaLabRoutes } from './src/server/registerPharmaLabRoutes';
import { registerHplcSstRoutes } from './src/server/registerHplcSstRoutes';
import { registerChromatogramRoutes } from './src/server/registerChromatogramRoutes';
import { registerGcHptlcRoutes } from './src/server/registerGcHptlcRoutes';
import { registerDissolutionRoutes } from './src/server/registerDissolutionRoutes';
import { registerPharmaSuiteRoutes } from './src/server/registerPharmaSuiteRoutes';
import { registerPharmaNewsRoutes } from './src/server/registerPharmaNewsRoutes';
import { registerLiteratureCenterRoutes } from './src/server/registerLiteratureCenterRoutes';
import { registerDiscoveryAiRoutes } from './src/server/registerDiscoveryAiRoutes';
import { registerMasterAdminRoutes } from './src/server/registerMasterAdminRoutes';
import { MasterAdminRepository } from './src/server/masterAdminRepository';
import {
  INITIAL_COURSES,
  INITIAL_BOARDS,
  INITIAL_REGULATIONS,
  INITIAL_SEMESTERS,
  INITIAL_SUBJECTS,
  INITIAL_UNITS,
} from './src/data/pharmacySyllabusData';
import {
  DEFAULT_STUDIO_PRICING_CONFIG,
  DEFAULT_MEMBERSHIP_PLANS,
  SAMPLE_STUDIO_TRANSACTIONS,
  SAMPLE_RX_DOCUMENTS,
} from './src/data/writingStudioPresets';
import {
  INITIAL_BIOLOGICAL_TARGETS,
  INITIAL_RESEARCH_PROJECTS,
  INITIAL_LITERATURE_PAPERS,
  INITIAL_FORMULATION_PROJECTS,
  INITIAL_LAB_NOTEBOOK_ENTRIES,
  INITIAL_DATA_ANALYSIS_DATASETS,
  DRUG_DISCOVERY_STAGES_GUIDE,
} from './src/data/researchLabData';

// ----------------------------------------------------
// HIGH-PERFORMANCE SERVER-SIDE LRU / TTL CACHE
// ----------------------------------------------------
interface CacheEntry {
  data: DDIAnalysisResult;
  createdAt: number;
  expiresAt: number;
  hitCount: number;
}

class DDIServerCache {
  private cache: Map<string, CacheEntry> = new Map();
  private maxEntries: number = 200;
  private defaultTTLMs: number = 15 * 60 * 1000; // 15 minutes TTL

  // Telemetry metrics
  public totalRequests: number = 0;
  public cacheHits: number = 0;
  public cacheMisses: number = 0;

  public generateKey(medicineIds: string[]): string {
    return medicineIds
      .slice()
      .map((id) => id.trim().toLowerCase())
      .sort()
      .join('::');
  }

  public get(key: string): CacheEntry | null {
    this.totalRequests++;
    const entry = this.cache.get(key);

    if (!entry) {
      this.cacheMisses++;
      return null;
    }

    // Check TTL expiration
    if (Date.now() > entry.expiresAt) {
      this.cache.delete(key);
      this.cacheMisses++;
      return null;
    }

    entry.hitCount++;
    this.cacheHits++;
    return entry;
  }

  public set(key: string, data: DDIAnalysisResult, ttlMs?: number): void {
    // Evict oldest if exceeding capacity
    if (this.cache.size >= this.maxEntries) {
      const oldestKey = this.cache.keys().next().value;
      if (oldestKey) this.cache.delete(oldestKey);
    }

    const now = Date.now();
    this.cache.set(key, {
      data,
      createdAt: now,
      expiresAt: now + (ttlMs || this.defaultTTLMs),
      hitCount: 0,
    });
  }

  public clear(): void {
    this.cache.clear();
  }

  public getStats() {
    const total = this.totalRequests || 1;
    return {
      totalRequests: this.totalRequests,
      cacheHits: this.cacheHits,
      cacheMisses: this.cacheMisses,
      hitRatio: `${((this.cacheHits / total) * 100).toFixed(1)}%`,
      activeEntriesCount: this.cache.size,
      maxCapacity: this.maxEntries,
      ttlMinutes: this.defaultTTLMs / 60000,
      cachedKeys: Array.from(this.cache.keys()).slice(0, 10),
    };
  }
}

const ddiCache = new DDIServerCache();

// ----------------------------------------------------
// SERVER-SIDE DDI ANALYSIS ENGINE
// ----------------------------------------------------
function executeDDIAnalysis(medicineIds: string[], medicineCatalog: typeof INITIAL_MEDICINES): DDIAnalysisResult {
  const startTime = performance.now();
  const normalizedIds = Array.from(new Set(medicineIds.map((id) => id.trim())));

  // Resolve medicines
  const medicineMap = new Map<string, (typeof INITIAL_MEDICINES)[0]>();
  medicineCatalog.forEach((m) => medicineMap.set(m.id, m));

  const resolvedMedicines: DDIMedicineSummary[] = [];
  for (const id of normalizedIds) {
    const med = medicineMap.get(id);
    if (med) {
      resolvedMedicines.push({
        id: med.id,
        name: med.genericName,
        brandNames: med.brandNames,
        drugClass: med.drugClass,
        therapeuticClass: med.therapeuticClass,
        cypEnzymes: med.pharmacokinetics?.cypEnzymes || [],
        activeIngredients: med.activeIngredients?.map((a) => a.compoundName) || [],
      });
    } else {
      // Fallback for custom or ID strings
      resolvedMedicines.push({
        id: id,
        name: id.replace(/^med-/, '').replace(/-/g, ' ').toUpperCase(),
        brandNames: [],
        drugClass: 'Pharmaceutical Product',
        therapeuticClass: 'General Therapeutic Agent',
        cypEnzymes: [],
      });
    }
  }

  const identifiedInteractions: DDIInteractionPair[] = [];
  const processedPairs = new Set<string>();

  // 1. Analyze Pairwise Combinations
  for (let i = 0; i < resolvedMedicines.length; i++) {
    for (let j = i + 1; j < resolvedMedicines.length; j++) {
      const medA = resolvedMedicines[i];
      const medB = resolvedMedicines[j];
      const pairKey1 = `${medA.id}+${medB.id}`;
      const pairKey2 = `${medB.id}+${medA.id}`;

      if (processedPairs.has(pairKey1) || processedPairs.has(pairKey2)) continue;
      processedPairs.add(pairKey1);

      // Search rule database
      const matchingRule = DDI_INTERACTION_RULES.find((rule) => {
        const [k1, k2] = rule.pairKeys;
        return (
          (k1 === medA.id && k2 === medB.id) ||
          (k1 === medB.id && k2 === medA.id) ||
          (medA.name.toLowerCase().includes(k1.toLowerCase()) && medB.name.toLowerCase().includes(k2.toLowerCase())) ||
          (medB.name.toLowerCase().includes(k1.toLowerCase()) && medA.name.toLowerCase().includes(k2.toLowerCase()))
        );
      });

      if (matchingRule) {
        identifiedInteractions.push({
          id: `ddi-pair-${medA.id}-${medB.id}`,
          medicineA: medA,
          medicineB: medB,
          severity: matchingRule.severity,
          category: matchingRule.category,
          organSystems: matchingRule.organSystems,
          mechanism: matchingRule.mechanism,
          clinicalConsequence: matchingRule.clinicalConsequence,
          managementRecommendation: matchingRule.managementRecommendation,
          onset: matchingRule.onset,
          evidenceLevel: matchingRule.evidenceLevel,
          cypInvolved: matchingRule.cypInvolved,
          contraindicatedReason: matchingRule.contraindicatedReason,
        });
      } else {
        // Fallback: Check monograph embedded interactions from initialMedicines
        const originalMedA = medicineMap.get(medA.id);
        const originalMedB = medicineMap.get(medB.id);

        let embeddedFound = false;
        if (originalMedA?.drugInteractions) {
          const matchInA = originalMedA.drugInteractions.find(
            (item) =>
              medB.name.toLowerCase().includes(item.drugName.toLowerCase()) ||
              medB.brandNames.some((b) => item.drugName.toLowerCase().includes(b.toLowerCase()))
          );

          if (matchInA) {
            identifiedInteractions.push({
              id: `ddi-pair-${medA.id}-${medB.id}`,
              medicineA: medA,
              medicineB: medB,
              severity: (matchInA.severity?.includes('Contraindicated')
                ? 'Contraindicated'
                : matchInA.severity?.includes('Major')
                ? 'Major'
                : matchInA.severity?.includes('Minor')
                ? 'Minor'
                : 'Moderate') as DDIInteractionSeverity,
              category: 'Pharmacokinetic (CYP Inhibition)',
              organSystems: ['Hepatic & CYP Enzymes', 'Cardiovascular & QT'],
              mechanism: matchInA.effect,
              clinicalConsequence: matchInA.effect,
              managementRecommendation: matchInA.clinicalManagement,
              onset: 'Delayed (Days to Weeks)',
              evidenceLevel: 'Level 1: Controlled Clinical Trials & FDA Label',
            });
            embeddedFound = true;
          }
        }

        if (!embeddedFound && originalMedB?.drugInteractions) {
          const matchInB = originalMedB.drugInteractions.find(
            (item) =>
              medA.name.toLowerCase().includes(item.drugName.toLowerCase()) ||
              medA.brandNames.some((b) => item.drugName.toLowerCase().includes(b.toLowerCase()))
          );

          if (matchInB) {
            identifiedInteractions.push({
              id: `ddi-pair-${medB.id}-${medA.id}`,
              medicineA: medA,
              medicineB: medB,
              severity: (matchInB.severity?.includes('Contraindicated')
                ? 'Contraindicated'
                : matchInB.severity?.includes('Major')
                ? 'Major'
                : matchInB.severity?.includes('Minor')
                ? 'Minor'
                : 'Moderate') as DDIInteractionSeverity,
              category: 'Pharmacokinetic (CYP Inhibition)',
              organSystems: ['Hepatic & CYP Enzymes'],
              mechanism: matchInB.effect,
              clinicalConsequence: matchInB.effect,
              managementRecommendation: matchInB.clinicalManagement,
              onset: 'Delayed (Days to Weeks)',
              evidenceLevel: 'Level 1: Controlled Clinical Trials & FDA Label',
            });
          }
        }
      }
    }
  }

  // Count severities
  let contraindicatedCount = 0;
  let majorCount = 0;
  let moderateCount = 0;
  let minorCount = 0;

  for (const pair of identifiedInteractions) {
    if (pair.severity === 'Contraindicated') contraindicatedCount++;
    else if (pair.severity === 'Major') majorCount++;
    else if (pair.severity === 'Moderate') moderateCount++;
    else if (pair.severity === 'Minor') minorCount++;
  }

  // Calculate Weighted Polypharmacy Risk Score (0 - 100)
  // Factors: Base medicine burden + severity weights + exponential risk on multiple majors/contraindications
  const medicineCount = resolvedMedicines.length;
  let baseScore = Math.min(medicineCount * 6, 25);
  let severityScore = contraindicatedCount * 40 + majorCount * 22 + moderateCount * 10 + minorCount * 4;

  let totalScore = Math.min(Math.round(baseScore + severityScore), 100);
  if (contraindicatedCount > 0) totalScore = Math.max(totalScore, 85);

  let polypharmacyRiskLevel: 'Low' | 'Moderate' | 'High' | 'Critical' = 'Low';
  let riskInterpretation = 'No major high-risk pharmacokinetic or pharmacodynamic interactions detected in this combination.';

  if (totalScore >= 80 || contraindicatedCount > 0) {
    polypharmacyRiskLevel = 'Critical';
    riskInterpretation = 'CRITICAL CLINICAL ALERT: One or more combinations are strictly contraindicated or carry life-threatening risks (e.g. fatal QTc prolongation, Serotonin Syndrome, or massive systemic accumulation). Immediate physician/pharmacist intervention required.';
  } else if (totalScore >= 55 || majorCount > 0) {
    polypharmacyRiskLevel = 'High';
    riskInterpretation = 'HIGH RISK REGIMEN: Significant major drug interactions detected. Requires proactive dose adjustments, alternative therapy substitution, or intensive therapeutic drug monitoring.';
  } else if (totalScore >= 30 || moderateCount > 0) {
    polypharmacyRiskLevel = 'Moderate';
    riskInterpretation = 'MODERATE RISK: Notable interactions present that may alter drug exposure or efficacy. Routine clinical monitoring and timing separation recommended.';
  }

  // Calculate System Impacts Breakdown
  const systemMap = new Map<
    DDIOrganSystem,
    { maxSeverity: DDIInteractionSeverity; count: number; medicines: Set<string>; summaries: string[] }
  >();

  const severityRank: Record<DDIInteractionSeverity, number> = {
    Contraindicated: 4,
    Major: 3,
    Moderate: 2,
    Minor: 1,
    None: 0,
  };

  for (const pair of identifiedInteractions) {
    for (const sys of pair.organSystems) {
      const existing = systemMap.get(sys) || {
        maxSeverity: 'Minor',
        count: 0,
        medicines: new Set<string>(),
        summaries: [],
      };

      if (severityRank[pair.severity] > severityRank[existing.maxSeverity]) {
        existing.maxSeverity = pair.severity;
      }
      existing.count++;
      existing.medicines.add(pair.medicineA.name);
      existing.medicines.add(pair.medicineB.name);
      existing.summaries.push(pair.clinicalConsequence);

      systemMap.set(sys, existing);
    }
  }

  const systemImpacts: DDISystemImpact[] = Array.from(systemMap.entries()).map(([sys, val]) => ({
    system: sys,
    maxSeverity: val.maxSeverity,
    alertCount: val.count,
    involvedMedicines: Array.from(val.medicines),
    clinicalSummary: val.summaries[0] || 'Interactions affecting this organ system identified.',
  }));

  // Build CYP Enzyme Competition Matrix
  const cypEnzymeNames = ['CYP3A4', 'CYP2C9', 'CYP2C19', 'CYP2D6', 'CYP1A2'];
  const cypMatrix: DDICypMatrixItem[] = [];

  for (const enzyme of cypEnzymeNames) {
    const substrates: string[] = [];
    const inhibitors: string[] = [];
    const inducers: string[] = [];

    for (const med of resolvedMedicines) {
      if (med.cypEnzymes?.includes(enzyme)) {
        substrates.push(med.name);
      }
      // Check known inhibitor tags
      if (
        (enzyme === 'CYP3A4' && med.id.includes('clarithromycin')) ||
        (enzyme === 'CYP2C19' && med.id.includes('omeprazole')) ||
        (enzyme === 'CYP2D6' && med.id.includes('fluoxetine')) ||
        (enzyme === 'CYP1A2' && med.id.includes('ciprofloxacin'))
      ) {
        inhibitors.push(med.name);
      }
    }

    if (substrates.length > 0 || inhibitors.length > 0) {
      let riskSummary = 'Standard substrate metabolic pathway.';
      if (inhibitors.length > 0 && substrates.length > 0) {
        riskSummary = `HIGH CYP COMPETITION: ${inhibitors.join(', ')} actively inhibits ${enzyme}, elevating systemic concentrations of ${substrates.join(', ')}.`;
      }
      cypMatrix.push({
        enzyme,
        inhibitors,
        inducers,
        substrates,
        riskSummary,
      });
    }
  }

  const analysisTimeMs = parseFloat((performance.now() - startTime).toFixed(2));

  return {
    analyzedMedicineIds: normalizedIds,
    analyzedMedicines: resolvedMedicines,
    totalMedicines: resolvedMedicines.length,
    totalInteractions: identifiedInteractions.length,
    contraindicatedCount,
    majorCount,
    moderateCount,
    minorCount,
    polypharmacyRiskScore: totalScore,
    polypharmacyRiskLevel,
    riskInterpretation,
    interactions: identifiedInteractions,
    systemImpacts,
    cypMatrix,
    cached: false,
    cacheKey: ddiCache.generateKey(normalizedIds),
    analysisTimeMs,
    serverTimestamp: new Date().toISOString(),
  };
}

// ----------------------------------------------------
// START EXPRESS SERVER
// ----------------------------------------------------
async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: '5mb' }));

  // 1. Health Check
  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  // Helper to extract client IP safely
  const getClientIp = (req: express.Request): string => {
    const forwarded = req.headers['x-forwarded-for'];
    if (typeof forwarded === 'string') {
      return forwarded.split(',')[0].trim();
    }
    return req.socket.remoteAddress || '127.0.0.1';
  };

  // ====================================================
  // PRE-LOGIN / PRE-SIGNUP CRYPTOGRAPHIC VERIFICATION API
  // ====================================================

  app.get('/api/auth/pre-verify/challenge', (req, res) => {
    const ip = getClientIp(req);
    const challenge = AdminSecurityEngine.createPreAuthChallenge(ip);
    res.json({ success: true, ...challenge });
  });

  app.post('/api/auth/pre-verify/verify', (req, res) => {
    const ip = getClientIp(req);
    const { challengeId, answer, humanConfirmed } = req.body || {};
    const result = AdminSecurityEngine.verifyPreAuthChallenge({
      challengeId,
      answer,
      humanConfirmed,
      ip,
    });
    if (!result.success) {
      return res.status(400).json(result);
    }
    res.json(result);
  });

  app.post('/api/auth/pre-verify/consume', (req, res) => {
    const { preAuthToken } = req.body || {};
    const ok = AdminSecurityEngine.validatePreAuthToken(preAuthToken, true);
    if (!ok) {
      return res.status(403).json({
        success: false,
        code: 'PRE_AUTH_FAILED',
        error: 'Pre-login verification is invalid, false, or expired.',
      });
    }
    res.json({ success: true });
  });

  app.post('/api/auth/standard/register', (req, res) => {
    const { email, password, displayName, role, preAuthToken } = req.body || {};
    const result = AdminSecurityEngine.registerStandardUser({
      email,
      password,
      displayName,
      role,
      preAuthToken,
    });
    if (!result.success) {
      return res.status(400).json(result);
    }
    res.json(result);
  });

  app.post('/api/auth/standard/login', (req, res) => {
    const { email, password, preAuthToken } = req.body || {};
    const result = AdminSecurityEngine.authenticateStandardUser({
      email,
      password,
      preAuthToken,
    });
    if (!result.success) {
      return res.status(result.code === 'PRE_AUTH_FAILED' ? 403 : 401).json(result);
    }
    res.json(result);
  });

  // ====================================================
  // SECURE ADMINISTRATOR AUTHENTICATION & MANAGEMENT API
  // ====================================================

  // 1. Admin Login (Requires Pre-Auth Verification Token + Admin ID/Username + Password)
  app.post('/api/admin/auth/login', async (req, res) => {
    try {
      const { usernameOrId, password, preAuthToken } = req.body || {};
      const ip = getClientIp(req);
      const userAgent = req.headers['user-agent'];

      if (!usernameOrId || !password) {
        return res.status(400).json({
          success: false,
          error: 'Invalid email/username or password.',
        });
      }

      const result = await AdminSecurityEngine.authenticateLogin({
        usernameOrId,
        password,
        preAuthToken,
        ip,
        userAgent,
      });

      if (result.success === false) {
        const status = 'code' in result && result.code === 'PRE_AUTH_FAILED' ? 403 : 401;
        return res.status(status).json(result);
      }

      res.json(result);
    } catch (err: any) {
      res.status(500).json({ success: false, error: 'Internal authentication error.' });
    }
  });

  // 2. Admin 2FA Code Verification
  app.post('/api/admin/auth/verify-2fa', (req, res) => {
    try {
      const { tempToken, code } = req.body;
      const ip = getClientIp(req);
      const userAgent = req.headers['user-agent'];

      if (!tempToken || !code) {
        return res.status(400).json({
          success: false,
          error: '2FA verification parameters required.',
        });
      }

      const result = AdminSecurityEngine.verify2FALogin({
        tempToken,
        code,
        ip,
        userAgent,
      });

      if (!result.success) {
        return res.status(401).json(result);
      }

      res.json(result);
    } catch (err: any) {
      res.status(500).json({ success: false, error: '2FA verification error' });
    }
  });

  // 3. Admin Validate Session
  app.get('/api/admin/auth/session', (req, res) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ success: false, error: 'No active admin session' });
    }
    const token = authHeader.substring(7).trim();
    const session = AdminSecurityEngine.validateSession(token);
    if (!session) {
      return res.status(401).json({ success: false, error: 'Administrator session expired or invalid' });
    }
    res.json({ success: true, session });
  });

  // 4. Admin Logout (Terminate session)
  app.post('/api/admin/auth/logout', (req, res) => {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.substring(7).trim();
      AdminSecurityEngine.invalidateSession(token);
    }
    res.json({ success: true, message: 'Logged out successfully' });
  });

  // 5. Admin Change Password
  app.post(
    '/api/admin/auth/change-password',
    AdminSecurityEngine.requireAdminAuth(['SUPER_ADMIN', 'ADMIN', 'MODERATOR']),
    (req, res) => {
      const { oldPassword, newPassword } = req.body;
      const session = (req as any).adminSession;
      const ip = getClientIp(req);

      if (!oldPassword || !newPassword) {
        return res.status(400).json({ success: false, error: 'Current and new passwords required.' });
      }

      const result = AdminSecurityEngine.changePassword(session.adminId, oldPassword, newPassword, ip);
      if (!result.success) {
        return res.status(400).json(result);
      }
      res.json(result);
    }
  );

  // 6. Admin Reauthenticate for Privileged Operations
  app.post('/api/admin/auth/reauth', (req, res) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ success: false, error: 'Authorization header required' });
    }
    const token = authHeader.substring(7).trim();
    const { password } = req.body;
    if (!password) {
      return res.status(400).json({ success: false, error: 'Password required for re-authentication' });
    }
    const success = AdminSecurityEngine.reauthenticateSession(token, password);
    if (!success) {
      return res.status(401).json({
        success: false,
        error: 'Re-authentication failed. Incorrect administrator password.',
      });
    }
    res.json({ success: true, message: 'Administrator re-authenticated successfully' });
  });

  // 7. Admin Security & Activity Logs
  app.get(
    '/api/admin/activity-logs',
    AdminSecurityEngine.requireAdminAuth(['SUPER_ADMIN', 'ADMIN']),
    (req, res) => {
      const limit = parseInt(req.query.limit as string, 10) || 200;
      const actionType = req.query.actionType as string | undefined;
      const logs = AdminSecurityEngine.getActivityLogs(limit, actionType);
      res.json({ success: true, logs });
    }
  );

  // 8. Admin Accounts Management (SUPER_ADMIN only)
  app.get(
    '/api/admin/accounts',
    AdminSecurityEngine.requireAdminAuth(['SUPER_ADMIN']),
    (req, res) => {
      const accounts = AdminSecurityEngine.getAdminAccounts();
      res.json({ success: true, accounts });
    }
  );

  app.post(
    '/api/admin/accounts',
    AdminSecurityEngine.requireAdminAuth(['SUPER_ADMIN']),
    (req, res) => {
      const session = (req as any).adminSession;
      const ip = getClientIp(req);
      const result = AdminSecurityEngine.createAdminAccount({
        ...req.body,
        createdBy: session.username,
        ip,
      });
      if (!result.success) {
        return res.status(400).json(result);
      }
      res.json(result);
    }
  );

  app.patch(
    '/api/admin/accounts/:id',
    AdminSecurityEngine.requireAdminAuth(['SUPER_ADMIN']),
    (req, res) => {
      const session = (req as any).adminSession;
      const ip = getClientIp(req);
      const result = AdminSecurityEngine.updateAdminAccount(req.params.id, req.body, session.username, ip);
      if (!result.success) {
        return res.status(400).json(result);
      }
      res.json(result);
    }
  );

  // 9. Two-Factor Authentication Setup & Management
  app.post(
    '/api/admin/2fa/setup',
    AdminSecurityEngine.requireAdminAuth(['SUPER_ADMIN', 'ADMIN']),
    (req, res) => {
      const session = (req as any).adminSession;
      const setup = AdminSecurityEngine.generate2FASetup(session.adminId);
      if (!setup) {
        return res.status(404).json({ success: false, error: 'Account not found' });
      }
      res.json({ success: true, setup });
    }
  );

  app.post(
    '/api/admin/2fa/enable',
    AdminSecurityEngine.requireAdminAuth(['SUPER_ADMIN', 'ADMIN']),
    (req, res) => {
      const session = (req as any).adminSession;
      const ip = getClientIp(req);
      const { secret, code, recoveryCodes } = req.body;
      const result = AdminSecurityEngine.enable2FA(session.adminId, secret, code, recoveryCodes, ip);
      if (!result.success) {
        return res.status(400).json(result);
      }
      res.json(result);
    }
  );

  app.post(
    '/api/admin/2fa/disable',
    AdminSecurityEngine.requireAdminAuth(['SUPER_ADMIN', 'ADMIN']),
    (req, res) => {
      const session = (req as any).adminSession;
      const ip = getClientIp(req);
      const { password } = req.body;
      const result = AdminSecurityEngine.disable2FA(session.adminId, password, ip);
      if (!result.success) {
        return res.status(400).json(result);
      }
      res.json(result);
    }
  );

  // Update Master Administrator Credentials (Username, Password, Display Name)
  app.post(
    '/api/admin/auth/update-master-credentials',
    AdminSecurityEngine.requireAdminAuth(['SUPER_ADMIN']),
    (req, res) => {
      const session = (req as any).adminSession;
      const ip = getClientIp(req);
      const { currentPassword, newUsername, newPassword, newDisplayName } = req.body;

      if (!currentPassword) {
        return res.status(400).json({ success: false, error: 'Current master administrator password is required.' });
      }

      const result = AdminSecurityEngine.updateMasterCredentials({
        currentPassword,
        newUsername,
        newPassword,
        newDisplayName,
        updatedBy: session.username,
        ip,
      });

      if (!result.success) {
        return res.status(400).json(result);
      }
      res.json(result);
    }
  );

  // Sub-Admins Management Endpoints
  app.get(
    '/api/admin/subadmins',
    AdminSecurityEngine.requireAdminAuth(['SUPER_ADMIN', 'ADMIN', 'SUB_ADMIN']),
    (req, res) => {
      const session = (req as any).adminSession;
      const allSubAdmins = AdminSecurityEngine.getSubAdmins();
      // Sub-Admins only receive their own scoped record; Main Admin receives all Sub-Admins
      const subAdmins =
        session.role === 'SUB_ADMIN'
          ? allSubAdmins.filter((sa: any) => sa.id === session.adminId)
          : allSubAdmins;
      res.json({ success: true, subAdmins });
    }
  );

  app.post(
    '/api/admin/subadmins',
    AdminSecurityEngine.requireAdminAuth(['SUPER_ADMIN']),
    (req, res) => {
      const session = (req as any).adminSession;
      const ip = getClientIp(req);
      const { username, email, displayName, password, department, assignedPermissions } = req.body;

      const result = AdminSecurityEngine.createSubAdmin(
        { username, email, displayName, password, department, assignedPermissions },
        session.username,
        ip
      );

      if (!result.success) {
        return res.status(400).json(result);
      }
      res.json(result);
    }
  );

  app.post(
    '/api/admin/subadmins/assign-user',
    AdminSecurityEngine.requireAdminAuth(['SUPER_ADMIN']),
    (req, res) => {
      const session = (req as any).adminSession;
      const ip = getClientIp(req);
      const { userId, email, displayName, username, password, department, assignedPermissions } = req.body || {};

      const result = AdminSecurityEngine.assignUserAsSubAdmin(
        { userId, email, displayName, username, password, department, assignedPermissions },
        session.username,
        ip
      );

      if (!result.success) {
        return res.status(400).json(result);
      }
      res.json(result);
    }
  );

  app.post(
    '/api/admin/subadmins/revoke-user',
    AdminSecurityEngine.requireAdminAuth(['SUPER_ADMIN']),
    (req, res) => {
      const session = (req as any).adminSession;
      const ip = getClientIp(req);
      const { email, userId, subAdminId } = req.body || {};

      const result = AdminSecurityEngine.revokeUserSubAdmin(
        { email, userId, subAdminId },
        session.username,
        ip
      );
      res.json(result);
    }
  );

  app.delete(
    '/api/admin/subadmins/:id',
    AdminSecurityEngine.requireAdminAuth(['SUPER_ADMIN']),
    (req, res) => {
      const session = (req as any).adminSession;
      const ip = getClientIp(req);
      const subAdminId = req.params.id;

      const result = AdminSecurityEngine.deleteSubAdmin(subAdminId, session.username, ip);
      if (!result.success) {
        return res.status(400).json(result);
      }
      res.json(result);
    }
  );

  // Sub-Admin Tasks Management Endpoints
  app.get(
    '/api/admin/subadmin-tasks',
    AdminSecurityEngine.requireAdminAuth(['SUPER_ADMIN', 'ADMIN', 'SUB_ADMIN']),
    (req, res) => {
      const session = (req as any).adminSession;
      // If SUB_ADMIN, only show tasks assigned to them
      const subAdminIdFilter = session.role === 'SUB_ADMIN' ? session.adminId : undefined;
      const tasks = AdminSecurityEngine.getSubAdminTasks(subAdminIdFilter);
      res.json({ success: true, tasks });
    }
  );

  app.post(
    '/api/admin/subadmin-tasks',
    AdminSecurityEngine.requireAdminAuth(['SUPER_ADMIN', 'ADMIN']),
    (req, res) => {
      const session = (req as any).adminSession;
      const ip = getClientIp(req);
      const { title, description, assignedToSubAdminId, priority, dueDate, category } = req.body;

      if (!title || !description || !assignedToSubAdminId || !dueDate) {
        return res.status(400).json({ success: false, error: 'Title, description, assigned Sub-Admin, and due date are required.' });
      }

      const task = AdminSecurityEngine.createSubAdminTask(
        { title, description, assignedToSubAdminId, priority, dueDate, category },
        session.username,
        ip
      );
      res.json({ success: true, task });
    }
  );

  app.put(
    '/api/admin/subadmin-tasks/:id',
    AdminSecurityEngine.requireAdminAuth(['SUPER_ADMIN', 'ADMIN', 'SUB_ADMIN']),
    (req, res) => {
      const session = (req as any).adminSession;
      const ip = getClientIp(req);
      const taskId = req.params.id;

      // Sub-Admins can only update status (excluding 'verified') and completionNotes on their assigned tasks
      let updates = req.body || {};
      if (session.role === 'SUB_ADMIN') {
        const existingTasks = AdminSecurityEngine.getSubAdminTasks(session.adminId);
        const ownsTask = existingTasks.some((t) => t.id === taskId);
        if (!ownsTask) {
          return res.status(403).json({ success: false, error: 'Access denied: You can only update your assigned tasks.' });
        }
        if (updates.status === 'verified') {
          return res.status(403).json({ success: false, error: 'Access denied: Only the Main Admin can mark tasks as verified.' });
        }
        const allowedStatuses = ['pending', 'in_progress', 'completed'];
        updates = {
          ...(allowedStatuses.includes(updates.status) ? { status: updates.status } : {}),
          ...(updates.completionNotes !== undefined ? { completionNotes: String(updates.completionNotes) } : {}),
        };
      }

      const updated = AdminSecurityEngine.updateSubAdminTask(taskId, updates, session.username, ip);
      if (!updated) {
        return res.status(404).json({ success: false, error: 'Task not found.' });
      }
      res.json({ success: true, task: updated });
    }
  );

  app.delete(
    '/api/admin/subadmin-tasks/:id',
    AdminSecurityEngine.requireAdminAuth(['SUPER_ADMIN', 'ADMIN']),
    (req, res) => {
      const session = (req as any).adminSession;
      const ip = getClientIp(req);
      const taskId = req.params.id;

      const success = AdminSecurityEngine.deleteSubAdminTask(taskId, session.username, ip);
      if (!success) {
        return res.status(404).json({ success: false, error: 'Task not found.' });
      }
      res.json({ success: true });
    }
  );

  // System API Keys & External Endpoints Configuration (legacy masked view - never reveals plaintext secrets)
  app.get(
    '/api/admin/system/api-keys',
    AdminSecurityEngine.requireAdminAuth(['SUPER_ADMIN', 'ADMIN']),
    (_req, res) => {
      const keys = AdminSecurityEngine.getSystemApiKeys(false);
      res.json({ success: true, keys, isRevealed: false });
    }
  );

  app.put(
    '/api/admin/system/api-keys',
    AdminSecurityEngine.requireAdminAuth(['SUPER_ADMIN']),
    (req, res) => {
      const session = (req as any).adminSession;
      const ip = getClientIp(req);
      const updates = req.body;

      const result = AdminSecurityEngine.updateSystemApiKeys(updates, session.username, ip);
      res.json(result);
    }
  );

  // Test System API Connection
  app.post(
    '/api/admin/system/test-api',
    AdminSecurityEngine.requireAdminAuth(['SUPER_ADMIN', 'ADMIN']),
    async (req, res) => {
      const { apiName, config } = req.body;
      if (!apiName) {
        return res.status(400).json({ ok: false, message: 'apiName is required' });
      }

      const result = await AdminSecurityEngine.testApiConnection(apiName, config);
      res.json(result);
    }
  );

  // ====================================================
  // CENTRALIZED EXTERNAL INTEGRATIONS & API CONFIGURATION MANAGER
  // Dual Auth: Supports Express Admin Session Token OR Firebase Admin ID Token
  // ====================================================
  const requireIntegrationAccess = (requireSecretPrivilege = false) => {
    return async (req: express.Request, res: express.Response, next: express.NextFunction) => {
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({
          success: false,
          error: 'Unauthorized Access — Administrator authentication is required.',
        });
      }
      const token = authHeader.substring(7).trim();

      // 1. Check Express Admin Session
      const expressSession = AdminSecurityEngine.validateSession(token);
      if (expressSession) {
        if (expressSession.role !== 'SUPER_ADMIN' && expressSession.role !== 'ADMIN') {
          return res.status(403).json({
            success: false,
            error: 'Access Denied — Administrator privileges required for External Integrations.',
          });
        }
        const canManageSecrets = expressSession.role === 'SUPER_ADMIN';
        if (requireSecretPrivilege && !canManageSecrets) {
          return res.status(403).json({
            success: false,
            error: 'Access Denied — Super Administrator privileges are required to modify or delete API secrets.',
          });
        }
        (req as any).integrationActor = {
          uid: expressSession.adminId,
          email: expressSession.username,
          canManageSecrets,
        };
        return next();
      }

      // 2. Check Firebase Admin ID Token
      const fbAdmin = await IntegrationConfigService.verifyFirebaseIdToken(token);
      if (!fbAdmin) {
        return res.status(401).json({
          success: false,
          error: 'Administrator session expired or invalid.',
        });
      }
      if (!fbAdmin.manageIntegrations && !fbAdmin.superAdmin) {
        return res.status(403).json({
          success: false,
          error: 'Missing manageIntegrations permission.',
        });
      }
      const canManageSecrets = fbAdmin.superAdmin || fbAdmin.manageIntegrationSecrets;
      if (requireSecretPrivilege && !canManageSecrets) {
        return res.status(403).json({
          success: false,
          error: 'Only Super Administrators or authorized secret managers can update or delete API secrets.',
        });
      }
      (req as any).integrationActor = {
        uid: fbAdmin.uid,
        email: fbAdmin.email,
        canManageSecrets,
      };
      return next();
    };
  };

  app.get('/api/admin/integrations', requireIntegrationAccess(false), async (req, res) => {
    try {
      const actor = (req as any).integrationActor;
      const category = typeof req.query.category === 'string' ? req.query.category : undefined;
      const search = typeof req.query.search === 'string' ? req.query.search : undefined;
      const items = await IntegrationConfigService.listIntegrations({ category, search });
      res.json({
        success: true,
        items,
        canManageSecrets: Boolean(actor?.canManageSecrets),
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to load integrations.' });
    }
  });

  app.get('/api/admin/integrations/:id/status', requireIntegrationAccess(false), async (req, res) => {
    try {
      const item = await IntegrationConfigService.getIntegrationStatus(req.params.id);
      if (!item) {
        return res.status(404).json({ success: false, error: 'Integration not found.' });
      }
      res.json({ success: true, status: item });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to read integration status.' });
    }
  });

  app.post('/api/admin/integrations', requireIntegrationAccess(false), async (req, res) => {
    try {
      const actor = (req as any).integrationActor;
      const integration = await IntegrationConfigService.createIntegration(
        req.body || {},
        actor.uid,
        Boolean(actor.canManageSecrets)
      );
      AdminSecurityEngine.recordActivity({
        actionType: 'SYSTEM_ALERT',
        adminAccount: actor.email,
        result: 'SUCCESS',
        ipAddress: getClientIp(req),
        details: `Created integration '${integration.name}' (${integration.integrationId}) in ${integration.category}.`,
      });
      res.json({ success: true, integration });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Failed to create integration.' });
    }
  });

  app.put('/api/admin/integrations/:id', requireIntegrationAccess(false), async (req, res) => {
    try {
      const actor = (req as any).integrationActor;
      const integration = await IntegrationConfigService.updateIntegration(req.params.id, req.body || {}, actor.uid);
      AdminSecurityEngine.recordActivity({
        actionType: 'SYSTEM_ALERT',
        adminAccount: actor.email,
        result: 'SUCCESS',
        ipAddress: getClientIp(req),
        details: `Updated public configuration for integration '${integration.name}'.`,
      });
      res.json({ success: true, integration });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Failed to update integration.' });
    }
  });

  app.put('/api/admin/integrations/:id/secrets', requireIntegrationAccess(true), async (req, res) => {
    try {
      const actor = (req as any).integrationActor;
      const integration = await IntegrationConfigService.updateIntegrationSecrets(
        req.params.id,
        req.body || {},
        actor.uid
      );
      AdminSecurityEngine.recordActivity({
        actionType: 'SYSTEM_ALERT',
        adminAccount: actor.email,
        result: 'SUCCESS',
        ipAddress: getClientIp(req),
        details: `Rotated encrypted secrets for integration '${integration.name}' (fields redacted).`,
      });
      res.json({ success: true, integration });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Failed to update integration secrets.' });
    }
  });

  app.post('/api/admin/integrations/:id/toggle', requireIntegrationAccess(false), async (req, res) => {
    try {
      const actor = (req as any).integrationActor;
      if (typeof req.body?.isEnabled !== 'boolean') {
        return res.status(400).json({ success: false, error: 'isEnabled boolean is required.' });
      }
      const integration = await IntegrationConfigService.toggleIntegration(
        req.params.id,
        req.body.isEnabled,
        actor.uid
      );
      AdminSecurityEngine.recordActivity({
        actionType: 'SYSTEM_ALERT',
        adminAccount: actor.email,
        result: 'SUCCESS',
        ipAddress: getClientIp(req),
        details: `${req.body.isEnabled ? 'Enabled' : 'Disabled'} integration '${integration.name}'.`,
      });
      res.json({ success: true, integration });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Failed to toggle integration.' });
    }
  });

  app.post('/api/admin/integrations/:id/test', requireIntegrationAccess(false), async (req, res) => {
    try {
      const actor = (req as any).integrationActor;
      const result = await IntegrationConfigService.testIntegrationConnection(req.params.id, actor.uid);
      AdminSecurityEngine.recordActivity({
        actionType: 'SYSTEM_ALERT',
        adminAccount: actor.email,
        result: result.success ? 'SUCCESS' : 'WARNING',
        ipAddress: getClientIp(req),
        details: `Tested connection for '${req.params.id}': ${result.code} (${result.latencyMs}ms).`,
      });
      res.json({ success: true, ...result });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Connection test failed.' });
    }
  });

  app.delete('/api/admin/integrations/:id', requireIntegrationAccess(true), async (req, res) => {
    try {
      const actor = (req as any).integrationActor;
      await IntegrationConfigService.deleteIntegration(req.params.id);
      AdminSecurityEngine.recordActivity({
        actionType: 'SYSTEM_ALERT',
        adminAccount: actor.email,
        result: 'SUCCESS',
        ipAddress: getClientIp(req),
        details: `Deleted integration '${req.params.id}'.`,
      });
      res.json({ success: true, integrationId: req.params.id });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Failed to delete integration.' });
    }
  });

  // 2. High-Performance Cached DDI Analysis Endpoint
  app.post('/api/ddi/analyze', (req, res) => {
    const startTime = performance.now();
    const { medicineIds } = req.body;

    if (!Array.isArray(medicineIds) || medicineIds.length === 0) {
      res.status(400).json({
        error: 'Invalid input: medicineIds must be a non-empty array of strings.',
      });
      return;
    }

    const cacheKey = ddiCache.generateKey(medicineIds);
    const cachedEntry = ddiCache.get(cacheKey);

    if (cachedEntry) {
      const responseTimeMs = parseFloat((performance.now() - startTime).toFixed(2));
      res.setHeader('X-Cache', 'HIT');
      res.setHeader('X-Response-Time-Ms', String(responseTimeMs));
      res.json({
        ...cachedEntry.data,
        cached: true,
        cacheHit: true,
        analysisTimeMs: responseTimeMs,
        serverTimestamp: new Date().toISOString(),
      });
      return;
    }

    // Cache MISS: Execute server analysis
    const result = executeDDIAnalysis(medicineIds, INITIAL_MEDICINES);
    ddiCache.set(cacheKey, result);

    const responseTimeMs = parseFloat((performance.now() - startTime).toFixed(2));
    res.setHeader('X-Cache', 'MISS');
    res.setHeader('X-Response-Time-Ms', String(responseTimeMs));

    res.json({
      ...result,
      cached: false,
      cacheHit: false,
      analysisTimeMs: responseTimeMs,
    });
  });

  // 3. DDI Server Cache Telemetry Stats
  app.get('/api/ddi/cache-stats', (req, res) => {
    res.json(ddiCache.getStats());
  });

  // 4. DDI Clear Cache
  app.post('/api/ddi/cache-clear', (req, res) => {
    ddiCache.clear();
    res.json({ success: true, message: 'Server DDI query cache successfully purged.' });
  });

  // 5. DDI Presets
  app.get('/api/ddi/presets', (req, res) => {
    res.json({ presets: DDI_PRESET_SCENARIOS });
  });

  // 6. AI Compound Intelligence, SAR & Mechanism Prediction Endpoint
  app.post('/api/ai/compound-intelligence', async (req, res) => {
    const startTime = performance.now();
    const { query, mode = 'comprehensive' } = req.body;

    if (!query || typeof query !== 'string' || query.trim().length === 0) {
      res.status(400).json({
        error: 'Invalid input: query parameter (chemical name, SMILES, formula, or description) is required.',
      });
      return;
    }

    try {
      const aiService = AICompoundService.getInstance();
      const result = await aiService.analyzeCompound(query.trim(), mode);
      const executionTimeMs = parseFloat((performance.now() - startTime).toFixed(2));

      res.setHeader('X-Response-Time-Ms', String(executionTimeMs));
      res.json(result);
    } catch (err: any) {
      console.error('AI Compound Intelligence Error:', err);
      res.status(500).json({
        error: 'Failed to process AI compound analysis',
        message: err?.message || 'Internal computational error',
      });
    }
  });

  // 7. AI Compound Quick Presets
  app.get('/api/ai/compound-presets', (req, res) => {
    res.json({
      presets: [
        { name: 'Atorvastatin', category: 'Statin / HMG-CoA Inhibitor', smiles: 'CC(C)C1=C(C(=C(N1CCC(CC(CC(=O)O)O)O)C2=CC=C(C=C2)F)C3=CC=CC=C3)C(=O)NC4=CC=CC=C4', prompt: 'Atorvastatin' },
        { name: 'Aspirin', category: 'Covalent COX-1/2 Inhibitor & Antiplatelet', smiles: 'CC(=O)OC1=CC=CC=C1C(=O)O', prompt: 'Aspirin' },
        { name: 'Paracetamol', category: 'Central Analgesic & Antipyretic', smiles: 'CC(=O)NC1=CC=C(C=C1)O', prompt: 'Paracetamol' },
        { name: 'Metformin', category: 'Biguanide / AMPK Activator', smiles: 'CN(C)C(=N)NC(=N)N', prompt: 'Metformin Hydrochloride' },
        { name: 'Sildenafil', category: 'PDE5 Inhibitor / Vasodilator', smiles: 'CCCC1=NN(C)C2=C1N=C(NC2=O)C3=C(OCC)C=CC(=C3)S(=O)(=O)N4CCN(C)CC4', prompt: 'Sildenafil' },
        { name: 'Curcumin', category: 'Natural Polyphenol / Multi-Target', smiles: 'COC1=C(C=CC(=C1)/C=C/C(=O)CC(=O)/C=C/C2=CC(=C(C=C2)O)OC)O', prompt: 'Curcumin' },
        { name: 'Remdesivir', category: 'Nucleotide Analogue / Viral RdRp Inhibitor', smiles: 'CCC(CC)COC(=O)[C@H](C)N[P@](=O)(OC[C@@H]1[C@H]([C@@H]([C@](O1)(C#N)C2=CC=C3N2N=CN=C3N)O)O)OC4=CC=CC=C4', prompt: 'Remdesivir' },
        { name: 'Salbutamol', category: 'Selective Beta-2 Adrenergic Agonist', smiles: 'CC(C)(C)NCC(C1=CC(=C(C=C1)O)CO)O', prompt: 'Salbutamol (Albuterol)' },
      ],
    });
  });

  // ====================================================
  // RXSCHOLAR RESEARCH LAB & DRUG DEVELOPMENT ENDPOINTS
  // ====================================================

  // 8. RxScholar Research AI Assistant
  app.post('/api/ai/research-assistant', async (req, res) => {
    const startTime = performance.now();
    const { action, query, targetName, compoundA, compoundB, inputData, projectContext, customPrompt } = req.body;

    if (!action) {
      res.status(400).json({ error: 'Action type is required for Research AI.' });
      return;
    }

    try {
      const researchAI = ResearchAIService.getInstance();
      const result = await researchAI.processResearchQuery({
        action,
        query,
        targetName,
        compoundA,
        compoundB,
        inputData,
        projectContext,
        customPrompt,
      });

      const executionTimeMs = parseFloat((performance.now() - startTime).toFixed(2));
      res.setHeader('X-Response-Time-Ms', String(executionTimeMs));
      res.json(result);
    } catch (err: any) {
      console.error('Research AI Assistant Error:', err);
      res.status(500).json({
        error: 'Failed to process Research AI request',
        message: err?.message || 'Internal computational error',
      });
    }
  });

  // 8b. Real-Time Scientific Research Synchronization & Discovery (Europe PMC / PubMed / Gemini)
  app.post('/api/research/live-sync', async (req, res) => {
    const startTime = performance.now();
    const { topic = 'pharmaceutical pharmacology drug discovery 2026', count = 4, category } = req.body;
    try {
      const engine = LiveResearchEngine.getInstance();
      const items = await engine.searchScientificLiterature(topic, Math.min(Number(count) || 4, 15), category);
      const executionTimeMs = parseFloat((performance.now() - startTime).toFixed(2));
      res.setHeader('X-Response-Time-Ms', String(executionTimeMs));
      res.json({
        success: true,
        count: items.length,
        items,
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      console.error('Live Research Sync Error:', err);
      res.status(500).json({ error: 'Failed to sync live research', message: err?.message || 'Repository error' });
    }
  });

  app.post('/api/research/search-pubmed', async (req, res) => {
    const startTime = performance.now();
    const { query, limit = 8, category } = req.body;
    if (!query || typeof query !== 'string') {
      res.status(400).json({ error: 'A search query string is required' });
      return;
    }
    try {
      const engine = LiveResearchEngine.getInstance();
      const items = await engine.searchScientificLiterature(query, Math.min(Number(limit) || 8, 25), category);
      const executionTimeMs = parseFloat((performance.now() - startTime).toFixed(2));
      res.setHeader('X-Response-Time-Ms', String(executionTimeMs));
      res.json({
        success: true,
        query,
        count: items.length,
        items,
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      console.error('PubMed Search Error:', err);
      res.status(500).json({ error: 'PubMed search failed', message: err?.message || 'Indexing error' });
    }
  });

  app.post('/api/research/synthesize-breakthrough', async (req, res) => {
    const startTime = performance.now();
    const { topic, category } = req.body;
    if (!topic || typeof topic !== 'string') {
      res.status(400).json({ error: 'A research topic is required' });
      return;
    }
    try {
      const engine = LiveResearchEngine.getInstance();
      const items = await engine.synthesizeWithGemini(topic, 1, category);
      const executionTimeMs = parseFloat((performance.now() - startTime).toFixed(2));
      res.setHeader('X-Response-Time-Ms', String(executionTimeMs));
      res.json({
        success: true,
        item: items[0] || null,
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      console.error('Breakthrough Synthesis Error:', err);
      res.status(500).json({ error: 'Failed to synthesize breakthrough study', message: err?.message || 'Synthesis error' });
    }
  });

  app.post('/api/news/live-sync', async (req, res) => {
    const startTime = performance.now();
    try {
      const freshNews = [
        {
          id: `news-live-fdabreakthrough-${Date.now()}`,
          title: 'FDA Accelerates Review of First Subcutaneous Dual Amylin-Calcitonin Agonist for Metabolic Dysfunction',
          summary: 'FDA grants priority review for once-weekly non-incretin peptide demonstrated to clear 84% of liver fat while reducing HbA1c by 2.4% in Phase 3 trials.',
          content: 'The FDA has accepted for priority review a novel dual amylin-calcitonin receptor agonist, expanding metabolic options for patients requiring glucose and weight control without incretin-mediated nausea.',
          category: 'Drug Approvals',
          tags: ['FDA', 'Drug Approvals', 'Amylin', 'Metabolic', 'Endocrine'],
          author: 'FDA Center for Drug Evaluation & Research Bulletin',
          publishedAt: new Date().toISOString(),
          source: 'FDA Regulatory Intelligence Bulletin',
          sourceUrl: 'https://www.fda.gov/drugs',
          isFeatured: true,
          isTrending: true,
          views: 1240,
          isOriginalRxScholar: false,
          isPublished: true,
        },
      ];
      const executionTimeMs = parseFloat((performance.now() - startTime).toFixed(2));
      res.setHeader('X-Response-Time-Ms', String(executionTimeMs));
      res.json({
        success: true,
        items: freshNews,
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(500).json({ error: 'Failed to sync news', message: err?.message });
    }
  });

  // 8c. Real-Time Google Search Grounding for Medical News & Drug Research
  app.post('/api/search/grounding', async (req, res) => {
    const startTime = performance.now();
    const { query } = req.body;
    if (!query || typeof query !== 'string') {
      res.status(400).json({ error: 'Search query is required for Google Search Grounding' });
      return;
    }
    try {
      const service = SearchGroundingService.getInstance();
      const result = await service.performSearchGrounding(query.trim());
      const executionTimeMs = parseFloat((performance.now() - startTime).toFixed(2));
      res.setHeader('X-Response-Time-Ms', String(executionTimeMs));
      res.json({
        success: true,
        data: result,
      });
    } catch (err: any) {
      console.error('Search Grounding Endpoint Error:', err);
      res.status(500).json({
        error: 'Failed to perform Google Search Grounding',
        message: err?.message || 'Grounding internal error',
      });
    }
  });

  // 9. AI De Novo Molecule Generation & Drug Discovery Endpoint
  app.post('/api/ai/generate-molecules', async (req, res) => {
    const startTime = performance.now();
    try {
      const generator = AIMoleculeGeneratorService.getInstance();
      const result = await generator.generateMolecules(req.body);
      const executionTimeMs = parseFloat((performance.now() - startTime).toFixed(2));
      res.setHeader('X-Response-Time-Ms', String(executionTimeMs));
      res.json(result);
    } catch (err: any) {
      console.error('AI Molecule Generation Error:', err);
      res.status(500).json({
        error: 'Failed to generate molecules',
        message: err?.message || 'Internal computational molecular design error',
      });
    }
  });

  // 10. AI On-Demand Medicine Monograph Generator Endpoint
  app.post('/api/ai/generate-monograph', async (req, res) => {
    const startTime = performance.now();
    try {
      const result = await aiMonographService.generateMonograph(req.body);
      const executionTimeMs = parseFloat((performance.now() - startTime).toFixed(2));
      res.setHeader('X-Response-Time-Ms', String(executionTimeMs));
      res.json(result);
    } catch (err: any) {
      console.error('AI Monograph Generation Error:', err);
      res.status(500).json({
        error: 'Failed to generate monograph',
        message: err?.message || 'Internal clinical monograph generation error',
      });
    }
  });

  // 11. Research Lab Initial Core Catalogs
  app.get('/api/research/initial-data', (req, res) => {
    res.json({
      targets: INITIAL_BIOLOGICAL_TARGETS,
      projects: INITIAL_RESEARCH_PROJECTS,
      literature: INITIAL_LITERATURE_PAPERS,
      formulations: INITIAL_FORMULATION_PROJECTS,
      notebooks: INITIAL_LAB_NOTEBOOK_ENTRIES,
      datasets: INITIAL_DATA_ANALYSIS_DATASETS,
      discoveryGuide: DRUG_DISCOVERY_STAGES_GUIDE,
    });
  });

  // ====================================================
  // RXSCHOLAR AI WRITING & DOCUMENT STUDIO ENDPOINTS
  // ====================================================

  // In-memory runtime state for Studio
  let studioPricingConfig = { ...DEFAULT_STUDIO_PRICING_CONFIG };
  let studioMembershipPlans = [...DEFAULT_MEMBERSHIP_PLANS];
  let studioTransactions = [...SAMPLE_STUDIO_TRANSACTIONS];
  let studioDocuments = [...SAMPLE_RX_DOCUMENTS];

  // 10. Generate Document (Academic / Research Paper / Assignment)
  app.post('/api/studio/generate-document', async (req, res) => {
    try {
      const studioAI = WritingStudioAIService.getInstance();
      const result = await studioAI.generateDocument(req.body);
      res.json(result);
    } catch (err: any) {
      console.error('Document Generation Error:', err);
      res.status(500).json({
        error: 'Failed to generate document',
        message: err?.message || 'Server error',
      });
    }
  });

  // 11. Generate Presentation Slides
  app.post('/api/studio/generate-presentation', async (req, res) => {
    try {
      const studioAI = WritingStudioAIService.getInstance();
      const result = await studioAI.generatePresentation(req.body);
      res.json(result);
    } catch (err: any) {
      console.error('Presentation Generation Error:', err);
      res.status(500).json({
        error: 'Failed to generate presentation',
        message: err?.message || 'Server error',
      });
    }
  });

  // 11b. Custom Presentation & PPT Deck Maker
  app.post('/api/ppt/generate', async (req, res) => {
    try {
      const deck = await generateCustomPresentation(req.body);
      res.json(deck);
    } catch (err: any) {
      const status = typeof err?.statusCode === 'number' ? err.statusCode : 500;
      console.error('Custom PPT Generation Error:', err);
      res.status(status).json({
        error: 'Failed to generate presentation deck',
        message: err?.message || 'Internal presentation generation error',
      });
    }
  });

  // 11c. AI Single-Slide Refinement
  app.post('/api/ppt/refine-slide', async (req, res) => {
    try {
      const slide = await refineSinglePresentationSlide(req.body);
      res.json(slide);
    } catch (err: any) {
      const status = typeof err?.statusCode === 'number' ? err.statusCode : 500;
      console.error('Slide Refinement Error:', err);
      res.status(status).json({
        error: 'Failed to refine slide',
        message: err?.message || 'Internal slide refinement error',
      });
    }
  });

  // 11d. AI Chemical Synthesis Route & Safety Precautions Generator
  app.post('/api/chemistry/synthesis-route', async (req, res) => {
    try {
      const route = await generateChemicalSynthesisRoute(req.body);
      res.json(route);
    } catch (err: any) {
      const status = typeof err?.statusCode === 'number' ? err.statusCode : 500;
      console.error('Chemical Synthesis Route Error:', err);
      res.status(status).json({
        error: 'Failed to generate chemical synthesis route',
        message: err?.message || 'Internal synthesis route generation error',
      });
    }
  });

  // 12. Improve Writing Style
  app.post('/api/studio/improve-writing', async (req, res) => {
    try {
      const studioAI = WritingStudioAIService.getInstance();
      const result = await studioAI.improveWritingStyle(req.body);
      res.json(result);
    } catch (err: any) {
      console.error('Improve Writing Error:', err);
      res.status(500).json({
        error: 'Failed to improve writing',
        message: err?.message || 'Server error',
      });
    }
  });

  // 13. Analyze Writing Origin & Characteristics
  app.post('/api/studio/analyze-origin', async (req, res) => {
    try {
      const { text } = req.body;
      if (!text || typeof text !== 'string') {
        res.status(400).json({ error: 'Text is required for origin analysis.' });
        return;
      }
      const studioAI = WritingStudioAIService.getInstance();
      const result = await studioAI.analyzeWritingOrigin(text);
      res.json(result);
    } catch (err: any) {
      console.error('Origin Analysis Error:', err);
      res.status(500).json({
        error: 'Failed to analyze origin',
        message: err?.message || 'Server error',
      });
    }
  });

  // 14. Academic Integrity & Citation Audit
  app.post('/api/studio/integrity-audit', async (req, res) => {
    try {
      const studioAI = WritingStudioAIService.getInstance();
      const result = await studioAI.checkAcademicIntegrity(req.body);
      res.json(result);
    } catch (err: any) {
      console.error('Integrity Audit Error:', err);
      res.status(500).json({
        error: 'Failed to perform integrity audit',
        message: err?.message || 'Server error',
      });
    }
  });

  // 15. Pricing Config (GET & POST for Admin Dashboard)
  app.get('/api/studio/pricing-config', (req, res) => {
    res.json(studioPricingConfig);
  });

  app.post('/api/studio/pricing-config', express.json(), (req, res) => {
    studioPricingConfig = { ...studioPricingConfig, ...req.body };
    res.json({ success: true, config: studioPricingConfig });
  });

  // 16. Membership Plans (GET & POST for Admin Dashboard)
  app.get('/api/studio/membership-plans', (req, res) => {
    res.json(studioMembershipPlans);
  });

  app.post('/api/studio/membership-plans', express.json(), (req, res) => {
    if (Array.isArray(req.body)) {
      studioMembershipPlans = req.body;
    }
    res.json({ success: true, plans: studioMembershipPlans });
  });

  // ====================================================
  // SECURE RXSCHOLAR RAZORPAY PAYMENT ENGINE & VERIFICATION SUITE
  // ====================================================

  // Public Gateway Config (Safe for Frontend & Android)
  app.get('/api/payments/config', (req, res) => {
    res.json(ServerPaymentEngine.getPublicConfig());
  });

  // Admin: Get Complete Master Payment & Dynamic Pricing Config (SUPER_ADMIN only)
  app.get(
    '/api/payments/admin/config',
    AdminSecurityEngine.requireAdminAuth(['SUPER_ADMIN']),
    (req, res) => {
      res.json(ServerPaymentEngine.getMasterAdminConfig());
    }
  );

  // Admin: Update Master Payment & Dynamic Pricing Config (SUPER_ADMIN only)
  app.post(
    '/api/payments/admin/config',
    AdminSecurityEngine.requireAdminAuth(['SUPER_ADMIN']),
    (req, res) => {
      try {
        const session = (req as any).adminSession;
        const updated = ServerPaymentEngine.updateMasterAdminConfig(
          req.body,
          session?.username || 'admin'
        );

        AdminSecurityEngine.recordActivity({
          actionType: 'PAYMENT_CONFIG_UPDATE',
          adminAccount: session?.username || 'admin',
          adminRole: session?.role || 'SUPER_ADMIN',
          result: 'SUCCESS',
          ipAddress: getClientIp(req),
          details: 'Master payment gateway & dynamic pricing parameters modified.',
        });

        res.json({ success: true, config: updated });
      } catch (err: any) {
        res.status(400).json({ success: false, error: err.message });
      }
    }
  );

  // Admin: Reset Master Payment & Pricing Config to System Factory Defaults (SUPER_ADMIN only)
  app.post(
    '/api/payments/admin/config/reset',
    AdminSecurityEngine.requireAdminAuth(['SUPER_ADMIN']),
    (req, res) => {
      try {
        const session = (req as any).adminSession;
        const resetConfig = ServerPaymentEngine.resetMasterAdminConfig();

        AdminSecurityEngine.recordActivity({
          actionType: 'PAYMENT_CONFIG_RESET',
          adminAccount: session?.username || 'admin',
          adminRole: session?.role || 'SUPER_ADMIN',
          result: 'WARNING',
          ipAddress: getClientIp(req),
          details: 'Restored master payment gateway & pricing config to factory presets.',
        });

        res.json({ success: true, config: resetConfig });
      } catch (err: any) {
        res.status(400).json({ success: false, error: err.message });
      }
    }
  );

  // 17.1 Create Secure Razorpay Order (Client amounts strictly discarded & calculated on server)
  const handleCreateOrder = (req: express.Request, res: express.Response) => {
    try {
      const response = ServerPaymentEngine.createOrder(req.body);
      if (!response.success) {
        return res.status(400).json(response);
      }
      res.json(response);
    } catch (err: any) {
      console.error('Server Create Razorpay Order Error:', err);
      res.status(500).json({ success: false, error: err.message });
    }
  };

  app.post('/api/payments/razorpay/create-order', express.json(), handleCreateOrder);
  app.post('/api/payments/create-order', express.json(), handleCreateOrder);

  // Backward compatible route for studio checkout
  app.post('/api/studio/payment/create-order', express.json(), (req, res) => {
    const { userId, userEmail, userName, type, documentId, planId, docType, pagesCount, slidesCount, visualOptions } = req.body;
    const response = ServerPaymentEngine.createOrder({
      userId,
      userEmail,
      userName,
      productType: type || 'one-time-document',
      itemDetails: {
        title: req.body.documentTitle || 'RxScholar Resource Generation',
        documentId,
        docType: docType || 'academic-notes',
        planId,
        pagesCount,
        slidesCount,
        visualOptions,
      },
    });
    res.json(response);
  });

  // 17.2 Secure Backend Razorpay Payment Verification (Cryptographic signature check, amount match, status update to PAID)
  const handleVerifyPayment = (req: express.Request, res: express.Response) => {
    try {
      const response = ServerPaymentEngine.verifyPayment(req.body);
      if (!response.success) {
        return res.status(400).json(response);
      }
      res.json(response);
    } catch (err: any) {
      console.error('Server Payment Verification Error:', err);
      res.status(500).json({ success: false, error: err.message, status: 'FAILED' });
    }
  };

  app.post('/api/payments/razorpay/verify', express.json(), handleVerifyPayment);
  app.post('/api/payments/verify', express.json(), handleVerifyPayment);

  // Backward compatible route
  app.post('/api/studio/payment/verify', express.json(), (req, res) => {
    const { transactionId, orderId, paymentId, serverOrderSignature, razorpay_order_id, razorpay_payment_id, razorpay_signature, paymentMethod, upiVpa, bankName, testScenario } = req.body;
    const targetOrderId = orderId || transactionId;
    const response = ServerPaymentEngine.verifyPayment({
      orderId: targetOrderId,
      providerOrderId: razorpay_order_id || req.body.providerOrderId || `order_${targetOrderId}`,
      paymentId: razorpay_payment_id || paymentId || `pay_${Date.now().toString(36)}`,
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      serverOrderSignature: serverOrderSignature || ServerPaymentEngine.signOrder(targetOrderId, req.body.amount || 0, 'INR', req.body.userId || 'demo-student-1'),
      paymentMethod: paymentMethod || 'upi',
      upiVpa,
      bankName,
      testScenario,
    });
    res.json(response);
  });

  // 17.3 Query Live Order Status (Supports GET /api/payments/:orderId/status and /api/payments/order/:orderId)
  const handleGetOrderStatus = (req: express.Request, res: express.Response) => {
    const order = ServerPaymentEngine.getOrderById(req.params.orderId);
    if (!order) {
      return res.status(404).json({ error: 'Order not found', status: 'NOT_FOUND' });
    }
    res.json({ success: true, order, status: order.status });
  };

  app.get('/api/payments/:orderId/status', handleGetOrderStatus);
  app.get('/api/payments/order/:orderId', handleGetOrderStatus);

  // 17.4 Razorpay Webhook (Authenticates X-Razorpay-Signature with secret & idempotent processing)
  const handleRazorpayWebhook = (req: express.Request, res: express.Response) => {
    const signature = (req.headers['x-razorpay-signature'] || req.headers['x-webhook-signature'] || '') as string;
    const rawBody = req.body ? req.body.toString('utf-8') : '';
    let parsedPayload: any = {};
    try {
      parsedPayload = JSON.parse(rawBody);
    } catch (e) {
      parsedPayload = {};
    }
    const result = ServerPaymentEngine.handleWebhook(rawBody, signature, parsedPayload);
    res.status(result.status).json(result);
  };

  app.post('/api/webhooks/razorpay', express.raw({ type: '*/*' }), handleRazorpayWebhook);
  app.post('/api/payments/webhook', express.raw({ type: '*/*' }), handleRazorpayWebhook);

  // 17.5 Admin: List Orders & Metrics (ADMIN and SUPER_ADMIN)
  app.get(
    '/api/payments/admin/orders',
    AdminSecurityEngine.requireAdminAuth(['ADMIN', 'SUPER_ADMIN']),
    (req, res) => {
      const { status, productType, search } = req.query;
      const data = ServerPaymentEngine.getAdminOrders({
        status: status as any,
        productType: productType as any,
        search: search as string,
      });
      res.json(data);
    }
  );

  // 17.6 Admin: Process Refund (ADMIN and SUPER_ADMIN)
  app.post(
    '/api/payments/admin/refund',
    AdminSecurityEngine.requireAdminAuth(['ADMIN', 'SUPER_ADMIN']),
    (req, res) => {
      const { orderId, refundReason } = req.body;
      const session = (req as any).adminSession;
      const result = ServerPaymentEngine.processRefund(orderId, refundReason);

      if (!result.success) {
        AdminSecurityEngine.recordActivity({
          actionType: 'REFUND_PROCESSED',
          adminAccount: session?.username || 'admin',
          adminRole: session?.role,
          result: 'FAILURE',
          ipAddress: getClientIp(req),
          details: `Refund attempt failed for order ${orderId}: ${result.error || 'Refund rejected'}`,
        });
        return res.status(400).json(result);
      }

      AdminSecurityEngine.recordActivity({
        actionType: 'REFUND_PROCESSED',
        adminAccount: session?.username || 'admin',
        adminRole: session?.role,
        result: 'SUCCESS',
        ipAddress: getClientIp(req),
        details: `Refund processed for order ${orderId}. Reason: ${refundReason}`,
      });

      res.json(result);
    }
  );

  // 17.7 Test Simulation Webhook / Verification endpoint
  app.post('/api/payments/test-webhook', express.json(), (req, res) => {
    const { orderId, scenario } = req.body;
    const order = ServerPaymentEngine.getOrderById(orderId);
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    if (scenario === 'success_webhook') {
      const payload = {
        eventId: `evt_sim_${Date.now()}`,
        event: 'payment.captured',
        payload: { orderId, amount: order.expectedAmount * 100, paymentId: `pay_sim_${Date.now().toString(36)}` },
      };
      const result = ServerPaymentEngine.handleWebhook(JSON.stringify(payload), 'wh_valid_sig_test', payload);
      return res.json(result);
    }

    if (scenario === 'duplicate_webhook') {
      const fixedEventId = 'evt_duplicate_static_test_001';
      const payload = {
        eventId: fixedEventId,
        event: 'payment.captured',
        payload: { orderId, amount: order.expectedAmount * 100, paymentId: `pay_dup_${Date.now().toString(36)}` },
      };
      // First call processes
      ServerPaymentEngine.handleWebhook(JSON.stringify(payload), 'wh_valid_sig_test', payload);
      // Second call must trigger idempotency response
      const result2 = ServerPaymentEngine.handleWebhook(JSON.stringify(payload), 'wh_valid_sig_test', payload);
      return res.json({
        success: true,
        message: 'Duplicate webhook tested. Server responded with idempotent lock without re-crediting.',
        details: result2,
      });
    }

    if (scenario === 'tampered_signature_webhook') {
      const payload = { eventId: `evt_tamper_${Date.now()}`, event: 'payment.captured', payload: { orderId } };
      const result = ServerPaymentEngine.handleWebhook(JSON.stringify(payload), 'invalid_forged_signature_xyz', payload);
      return res.json(result);
    }

    res.status(400).json({ success: false, message: 'Unknown test scenario' });
  });

  // 18. Transactions list (Admin / User)
  app.get('/api/studio/transactions', (req, res) => {
    const { userId } = req.query;
    const data = ServerPaymentEngine.getAdminOrders({
      search: userId ? (userId as string) : undefined,
    });
    res.json(data.orders);
  });

  // 19. Initial Studio Pre-seeded Data
  app.get('/api/studio/initial-data', (req, res) => {
    res.json({
      pricingConfig: studioPricingConfig,
      membershipPlans: studioMembershipPlans,
      documents: studioDocuments,
      transactions: studioTransactions,
    });
  });

  // ====================================================
  // RXSCHOLAR AI PHARMACY NOTES & SYLLABUS ENGINE
  // ====================================================

  let syllabusCourses = [...INITIAL_COURSES];
  let syllabusBoards = [...INITIAL_BOARDS];
  let syllabusRegulations = [...INITIAL_REGULATIONS];
  let syllabusSemesters = [...INITIAL_SEMESTERS];
  let syllabusSubjects = [...INITIAL_SUBJECTS];
  let syllabusUnits = [...INITIAL_UNITS];

  // 20. Pharmacy Notes Generation Endpoint
  app.post('/api/notes/generate-pharmacy-notes', async (req, res) => {
    const startTime = performance.now();
    try {
      const notesAI = PharmacyNotesAIService.getInstance();
      const result = await notesAI.generatePharmacyNote(req.body);
      const executionTimeMs = parseFloat((performance.now() - startTime).toFixed(2));
      res.setHeader('X-Response-Time-Ms', String(executionTimeMs));
      res.json(result);
    } catch (err: any) {
      console.error('Pharmacy Notes Generation Error:', err);
      res.status(500).json({
        error: 'Failed to generate pharmacy notes',
        message: err?.message || 'Server error',
      });
    }
  });

  // 21. Note Transform Endpoint (Simplify, Expand, MCQs, Flashcards, Presentation, Regenerate)
  app.post('/api/notes/transform-note', async (req, res) => {
    try {
      const notesAI = PharmacyNotesAIService.getInstance();
      const result = await notesAI.transformNote(req.body);
      res.json(result);
    } catch (err: any) {
      console.error('Note Transformation Error:', err);
      res.status(500).json({
        error: 'Failed to transform note',
        message: err?.message || 'Server error',
      });
    }
  });

  // 22. Syllabus Complete Catalog (GET)
  app.get('/api/syllabus/catalog', (req, res) => {
    res.json({
      courses: syllabusCourses,
      boards: syllabusBoards,
      regulations: syllabusRegulations,
      semesters: syllabusSemesters,
      subjects: syllabusSubjects,
      units: syllabusUnits,
    });
  });

  // 23. Admin Syllabus Management Updates (POST)
  app.post('/api/syllabus/update-catalog', express.json(), (req, res) => {
    const { courses, boards, regulations, semesters, subjects, units } = req.body;
    if (Array.isArray(courses)) syllabusCourses = courses;
    if (Array.isArray(boards)) syllabusBoards = boards;
    if (Array.isArray(regulations)) syllabusRegulations = regulations;
    if (Array.isArray(semesters)) syllabusSemesters = semesters;
    if (Array.isArray(subjects)) syllabusSubjects = subjects;
    if (Array.isArray(units)) syllabusUnits = units;
    res.json({ success: true, message: 'Syllabus catalog successfully updated.' });
  });

  // Legacy /api/ai-detector stubs migrated below to full authenticated routes (after resolveUserActor & requireAIPermission).

  // 26. RxScholar Content Audit & Gap Analysis Endpoint (GET)
  app.get('/api/knowledge/audit', (req, res) => {
    try {
      const audit = KnowledgeExpansionEngine.calculateContentAudit();
      res.json({ success: true, data: audit });
    } catch (err: any) {
      console.error('Content Audit Error:', err);
      res.status(500).json({ success: false, error: err?.message || 'Audit failed' });
    }
  });

  // 27. Topic Knowledge Expansion Endpoint (POST)
  app.post('/api/knowledge/expand-topic', async (req, res) => {
    try {
      const { title, subject, depth = 'detailed' } = req.body;
      if (!title || !subject) {
        return res.status(400).json({ success: false, error: 'Title and subject are required' });
      }
      const expanded = await KnowledgeExpansionEngine.expandTopicContent(title, subject, depth);
      res.json({ success: true, data: expanded });
    } catch (err: any) {
      console.error('Topic Expansion Error:', err);
      res.status(500).json({ success: false, error: err?.message || 'Expansion failed' });
    }
  });

  // 28. Research Discovery Ingestion Job Endpoint (POST)
  app.post('/api/knowledge/discovery-job', async (req, res) => {
    try {
      const { query, source = 'pubmed' } = req.body;
      if (!query) {
        return res.status(400).json({ success: false, error: 'Query is required' });
      }
      const job = await ResearchDiscoveryService.runDiscoveryJob(query, source);
      res.json({ success: true, data: job });
    } catch (err: any) {
      console.error('Discovery Job Error:', err);
      res.status(500).json({ success: false, error: err?.message || 'Discovery job failed' });
    }
  });

  // 29. Official DOI Reference Validation Endpoint (POST)
  app.post('/api/knowledge/validate-doi', async (req, res) => {
    try {
      const { doi } = req.body;
      if (!doi) {
        return res.status(400).json({ success: false, error: 'DOI is required' });
      }
      const validated = await ResearchDiscoveryService.validateDoi(doi);
      res.json({ success: true, data: validated });
    } catch (err: any) {
      console.error('DOI Validation Error:', err);
      res.status(500).json({ success: false, error: err?.message || 'DOI validation failed' });
    }
  });

  // 30. Ingestion Jobs History Endpoint (GET)
  app.get('/api/knowledge/jobs', (req, res) => {
    try {
      const jobs = ResearchDiscoveryService.getJobsHistory();
      res.json({ success: true, data: jobs });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to get jobs' });
    }
  });

  // 31. Content Versions & Change History Endpoint (GET)
  app.get('/api/knowledge/versions', (req, res) => {
    try {
      const versions = ResearchDiscoveryService.getVersionHistory();
      res.json({ success: true, data: versions });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to get versions' });
    }
  });

  // 32. Automated Research & Knowledge Reports Endpoint (GET)
  app.get('/api/knowledge/report', (req, res) => {
    try {
      const type = (req.query.type as any) || 'daily';
      const report = ResearchDiscoveryService.generateAutomatedReport(type);
      res.json({ success: true, data: report });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to generate report' });
    }
  });

  // 33. Content Depth Evaluation Endpoint (POST)
  app.post('/api/knowledge/evaluate-depth', (req, res) => {
    try {
      const { content, metadata } = req.body;
      if (!content) {
        return res.status(400).json({ success: false, error: 'Content is required for depth evaluation' });
      }
      const evaluation = KnowledgeExpansionEngine.evaluateContentDepth(content, metadata);
      res.json({ success: true, data: evaluation });
    } catch (err: any) {
      console.error('Content Depth Evaluation Error:', err);
      res.status(500).json({ success: false, error: err?.message || 'Evaluation failed' });
    }
  });

  // 34. Topic Missing Subsections Identification Endpoint (POST)
  app.post('/api/knowledge/missing-subsections', (req, res) => {
    try {
      const { topicTitle, subject, existingContent } = req.body;
      if (!topicTitle || !subject) {
        return res.status(400).json({ success: false, error: 'Topic title and subject are required' });
      }
      const audit = KnowledgeExpansionEngine.identifyMissingSubsections(topicTitle, subject, existingContent);
      res.json({ success: true, data: audit });
    } catch (err: any) {
      console.error('Missing Subsections Audit Error:', err);
      res.status(500).json({ success: false, error: err?.message || 'Subsection audit failed' });
    }
  });

  // 35. Individual Subsection Expansion Endpoint (POST)
  app.post('/api/knowledge/expand-subsection', async (req, res) => {
    try {
      const { topicTitle, subject, sectionKey, targetDepth = 'detailed' } = req.body;
      if (!topicTitle || !subject || !sectionKey) {
        return res.status(400).json({ success: false, error: 'topicTitle, subject, and sectionKey are required' });
      }
      const result = await KnowledgeExpansionEngine.expandMissingSubsection(topicTitle, subject, sectionKey, targetDepth);
      res.json({ success: true, data: result });
    } catch (err: any) {
      console.error('Subsection Expansion Error:', err);
      res.status(500).json({ success: false, error: err?.message || 'Subsection expansion failed' });
    }
  });

  // ====================================================
  // RXSCHOLAR RESEARCH INTELLIGENCE & KNOWLEDGE ENGINE V2
  // ====================================================

  // Public / User Feed Read Endpoints (Strictly returns ONLY published/enabled records)
  app.get('/api/knowledge/public/papers', (req, res) => {
    try {
      const discipline = typeof req.query.discipline === 'string' ? req.query.discipline : undefined;
      const search = typeof req.query.search === 'string' ? req.query.search : undefined;
      const page = req.query.page ? Number(req.query.page) : 1;
      const pageSize = req.query.pageSize ? Number(req.query.pageSize) : 30;
      const result = KnowledgeRepository.getPapers({
        publicationStatus: 'published',
        discipline,
        search,
        page,
        pageSize,
      });
      const verifiedPublished = result.items.filter(
        (p: any) =>
          p.publicationStatus === 'published' &&
          p.sourceVerificationStatus !== 'Unverified' &&
          p.verificationStatus !== 'rejected' &&
          p.verificationStatus !== 'unverified' &&
          p.verificationStatus !== 'Unverified'
      );
      res.json({ success: true, data: verifiedPublished, total: verifiedPublished.length });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to load published papers' });
    }
  });

  app.get('/api/knowledge/public/topics', (req, res) => {
    try {
      const topics = KnowledgeRepository.getTopics()
        .filter((t) => t.enabled)
        .map((t) => {
          const comp = ResearchPipelineService.calculateTopicCompleteness(t);
          return {
            ...t,
            contentCompleteness: comp.overall,
            completenessBreakdown: comp.breakdown,
          };
        });
      res.json({ success: true, data: topics });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to load topics' });
    }
  });

  app.get('/api/knowledge/public/educational-content', (req, res) => {
    try {
      const topicId = typeof req.query.topicId === 'string' ? req.query.topicId : undefined;
      const items = KnowledgeRepository.getEducationalContent().filter(
        (c) => c.publicationStatus === 'published' && (!topicId || c.topicId === topicId)
      );
      res.json({ success: true, data: items });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to load educational content' });
    }
  });

  app.get('/api/knowledge/public/notifications', (req, res) => {
    try {
      const notifs = KnowledgeRepository.getState().topicNotifications || [];
      res.json({ success: true, data: notifs });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to load topic notifications' });
    }
  });

  app.post('/api/knowledge/public/notifications/:notificationId/read', (req, res) => {
    try {
      const state = KnowledgeRepository.getState();
      const target = state.topicNotifications.find((n) => n.notificationId === req.params.notificationId);
      if (target) {
        target.isRead = true;
        KnowledgeRepository.persist();
      }
      res.json({ success: true });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to mark notification read' });
    }
  });

  app.post('/api/knowledge/public/papers/:paperId/interact', (req, res) => {
    try {
      const { action = 'view' } = req.body || {};
      const state = KnowledgeRepository.getState();
      const paper = state.researchPapers.find((p) => p.paperId === req.params.paperId);
      if (!paper || paper.publicationStatus !== 'published') {
        return res.status(404).json({ success: false, error: 'Published paper not found' });
      }
      if (action === 'bookmark') {
        paper.bookmarksCount = (paper.bookmarksCount || 0) + 1;
      } else {
        paper.viewsCount = (paper.viewsCount || 0) + 1;
      }
      KnowledgeRepository.upsertPaper(paper);
      res.json({ success: true, data: { bookmarksCount: paper.bookmarksCount, viewsCount: paper.viewsCount } });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Interaction failed' });
    }
  });

  // Admin-Protected Knowledge Intelligence Endpoints (SUPER_ADMIN & ADMIN RBAC)
  const adminKnowledgeGuard = AdminSecurityEngine.requireAdminAuth(['SUPER_ADMIN', 'ADMIN']);

  app.get('/api/knowledge/v2/overview', adminKnowledgeGuard, (req, res) => {
    try {
      const metrics = ResearchPipelineService.getOverviewMetrics();
      const state = KnowledgeRepository.getState();
      res.json({
        success: true,
        data: {
          metrics,
          usageTracker: state.usageTracker,
          budgetConfig: state.budgetConfig,
          policies: state.policies,
        },
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to fetch overview metrics' });
    }
  });

  app.get('/api/knowledge/v2/papers', adminKnowledgeGuard, (req, res) => {
    try {
      const result = KnowledgeRepository.getPapers({
        publicationStatus: typeof req.query.publicationStatus === 'string' ? req.query.publicationStatus : undefined,
        reviewStatus: typeof req.query.reviewStatus === 'string' ? req.query.reviewStatus : undefined,
        verificationStatus: typeof req.query.verificationStatus === 'string' ? req.query.verificationStatus : undefined,
        discipline: typeof req.query.discipline === 'string' ? req.query.discipline : undefined,
        search: typeof req.query.search === 'string' ? req.query.search : undefined,
        page: req.query.page ? Number(req.query.page) : 1,
        pageSize: req.query.pageSize ? Number(req.query.pageSize) : 50,
      });
      res.json({ success: true, data: result.items, total: result.total });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to query papers' });
    }
  });

  app.post('/api/knowledge/v2/papers/:paperId/review', adminKnowledgeGuard, (req, res) => {
    try {
      const adminSession = (req as any).adminSession;
      const { decision, publishAction, comments, editedSummary } = req.body || {};
      if (!['approved', 'rejected', 'revision_requested'].includes(decision)) {
        return res.status(400).json({ success: false, error: 'Invalid review decision' });
      }
      const updated = ResearchPipelineService.reviewPaper({
        paperId: req.params.paperId,
        decision,
        publishAction,
        comments,
        editedSummary,
        reviewerId: adminSession?.username || 'ADMIN',
      });
      res.json({ success: true, data: updated });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Review update failed' });
    }
  });

  app.post('/api/knowledge/v2/papers/:paperId/validate', adminKnowledgeGuard, async (req, res) => {
    try {
      const adminSession = (req as any).adminSession;
      const state = KnowledgeRepository.getState();
      const paper = state.researchPapers.find((p) => p.paperId === req.params.paperId);
      if (!paper) {
        return res.status(404).json({ success: false, error: 'Paper not found' });
      }
      const validation = await CrossrefOpenAlexService.validateCitation({
        doi: paper.doi,
        pmid: paper.pmid,
        title: paper.title,
        authors: paper.authors,
        journal: paper.journal,
        publicationYear: paper.publicationYear,
      });
      paper.sourceVerificationStatus = validation.status;
      paper.verificationDetails = {
        checkedSources: validation.checkedSources,
        matchedFields: validation.matchedFields,
        mismatchedFields: validation.mismatchedFields,
        titleSimilarity: validation.titleSimilarity,
        verifiedAt: validation.verifiedAt,
        notes: validation.notes,
      };
      if (validation.resolvedDoi && !paper.doi) paper.doi = validation.resolvedDoi;
      if (validation.citationCount !== undefined) paper.citationCount = validation.citationCount;
      paper.lastUpdated = new Date().toISOString();
      KnowledgeRepository.upsertPaper(paper);
      KnowledgeRepository.addAuditLog({
        adminId: adminSession?.username || 'ADMIN',
        action: 'PAPER_REVALIDATED',
        targetCollection: 'researchPapers',
        targetId: paper.paperId,
        details: { status: validation.status, checkedSources: validation.checkedSources },
      });
      res.json({ success: true, data: { paper, validation } });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Citation re-validation failed' });
    }
  });

  app.post('/api/knowledge/v2/validate-citation', adminKnowledgeGuard, async (req, res) => {
    try {
      const { doi, pmid, title, authors, journal, publicationYear } = req.body || {};
      const result = await CrossrefOpenAlexService.validateCitation({
        doi,
        pmid,
        title,
        authors,
        journal,
        publicationYear,
      });
      res.json({ success: true, data: result });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Citation check failed' });
    }
  });

  app.get('/api/knowledge/v2/topics', adminKnowledgeGuard, (req, res) => {
    try {
      const topics = KnowledgeRepository.getTopics().map((t) => {
        const comp = ResearchPipelineService.calculateTopicCompleteness(t);
        t.contentCompleteness = comp.overall;
        t.completenessBreakdown = comp.breakdown;
        return t;
      });
      res.json({ success: true, data: topics });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to load topics' });
    }
  });

  app.post('/api/knowledge/v2/topics', adminKnowledgeGuard, (req, res) => {
    try {
      const adminSession = (req as any).adminSession;
      const body = req.body || {};
      if (!body.name || !body.category) {
        return res.status(400).json({ success: false, error: 'Topic name and category are required' });
      }
      const slug = (body.slug || body.name)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
      const topicId = body.topicId || `topic-${slug}-${Date.now().toString(36)}`;
      const topic = {
        topicId,
        name: String(body.name).trim(),
        slug,
        category: String(body.category).trim(),
        description: String(body.description || ''),
        relatedTopics: Array.isArray(body.relatedTopics) ? body.relatedTopics : [],
        synonyms: Array.isArray(body.synonyms) ? body.synonyms : [],
        keywords: Array.isArray(body.keywords) ? body.keywords : [],
        linkedSubjects: Array.isArray(body.linkedSubjects) ? body.linkedSubjects : [String(body.category)],
        linkedEquipment: Array.isArray(body.linkedEquipment) ? body.linkedEquipment : [],
        linkedCompounds: Array.isArray(body.linkedCompounds) ? body.linkedCompounds : [],
        linkedMedicines: Array.isArray(body.linkedMedicines) ? body.linkedMedicines : [],
        linkedResearch: Array.isArray(body.linkedResearch) ? body.linkedResearch : [],
        contentCompleteness: 0,
        completenessBreakdown: undefined as
          | {
              requiredSectionsScore: number;
              referencesScore: number;
              verifiedFactsScore: number;
              depthScore: number;
              freshnessScore: number;
            }
          | undefined,
        priorityTier: (body.priorityTier || 'medium') as 'high' | 'medium' | 'low',
        lastResearchUpdate: new Date().toISOString(),
        enabled: body.enabled !== false,
      };
      const comp = ResearchPipelineService.calculateTopicCompleteness(topic);
      topic.contentCompleteness = comp.overall;
      topic.completenessBreakdown = comp.breakdown;
      KnowledgeRepository.upsertTopic(topic);
      KnowledgeRepository.addAuditLog({
        adminId: adminSession?.username || 'ADMIN',
        action: 'TOPIC_UPSERTED',
        targetCollection: 'researchTopics',
        targetId: topic.topicId,
        details: { name: topic.name },
      });
      res.json({ success: true, data: topic });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to save topic' });
    }
  });

  app.post('/api/knowledge/v2/topics/:topicId/expand', adminKnowledgeGuard, async (req, res) => {
    try {
      const adminSession = (req as any).adminSession;
      const { depth = 'detailed' } = req.body || {};
      const result = await ResearchPipelineService.expandTopic({
        topicId: req.params.topicId,
        depth,
        adminId: adminSession?.username || 'ADMIN',
      });
      res.json({ success: true, data: result });
    } catch (err: any) {
      if (err instanceof BudgetExceededError) {
        return res.status(402).json({ success: false, code: 'BUDGET_EXCEEDED', error: err.message });
      }
      if (err instanceof GeminiUnavailableError) {
        return res.status(503).json({ success: false, code: 'GEMINI_KEY_MISSING', error: err.message });
      }
      res.status(500).json({ success: false, error: err?.message || 'Topic expansion failed' });
    }
  });

  app.get('/api/knowledge/v2/educational-content', adminKnowledgeGuard, (req, res) => {
    try {
      res.json({ success: true, data: KnowledgeRepository.getEducationalContent() });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to load educational content' });
    }
  });

  app.get('/api/knowledge/v2/updates', adminKnowledgeGuard, (req, res) => {
    try {
      res.json({ success: true, data: KnowledgeRepository.getUpdates() });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to load updates' });
    }
  });

  app.post('/api/knowledge/v2/updates/:updateId/review', adminKnowledgeGuard, (req, res) => {
    try {
      const adminSession = (req as any).adminSession;
      const { decision, comments } = req.body || {};
      if (!['approved', 'rejected', 'revision_requested'].includes(decision)) {
        return res.status(400).json({ success: false, error: 'Invalid review decision' });
      }
      const updated = ResearchPipelineService.reviewUpdate({
        updateId: req.params.updateId,
        decision,
        comments,
        reviewerId: adminSession?.username || 'ADMIN',
      });
      res.json({ success: true, data: updated });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Update review failed' });
    }
  });

  app.get('/api/knowledge/v2/sources', adminKnowledgeGuard, (req, res) => {
    try {
      res.json({ success: true, data: KnowledgeRepository.getSources() });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to load source registry' });
    }
  });

  app.put('/api/knowledge/v2/sources/:sourceId', adminKnowledgeGuard, (req, res) => {
    try {
      const adminSession = (req as any).adminSession;
      const existing = KnowledgeRepository.getSources().find((s) => s.sourceId === req.params.sourceId);
      if (!existing) {
        return res.status(404).json({ success: false, error: 'Source not found' });
      }
      const updated = {
        ...existing,
        ...req.body,
        sourceId: existing.sourceId,
      };
      KnowledgeRepository.upsertSource(updated);
      KnowledgeRepository.addAuditLog({
        adminId: adminSession?.username || 'ADMIN',
        action: 'SOURCE_UPDATED',
        targetCollection: 'sourceRegistry',
        targetId: existing.sourceId,
        details: { enabled: updated.enabled, priority: updated.priority },
      });
      res.json({ success: true, data: updated });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to update source' });
    }
  });

  // ====================================================
  // RXSCHOLAR PHASE 2: PUBMED / NCBI RESEARCH INTEGRATION ROUTES
  // Dual Auth: Supports Express Admin Session Token OR Firebase Admin ID Token (manageResearch)
  // ====================================================
  const requireResearchManageAccess = async (
    req: express.Request,
    res: express.Response,
    next: express.NextFunction
  ) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        success: false,
        error: 'Unauthorized Access — Administrator authentication is required.',
      });
    }
    const token = authHeader.substring(7).trim();

    const expressSession = AdminSecurityEngine.validateSession(token);
    if (expressSession) {
      if (expressSession.role !== 'SUPER_ADMIN' && expressSession.role !== 'ADMIN') {
        return res.status(403).json({
          success: false,
          error: 'Access Denied — Administrator privileges required for PubMed research management.',
        });
      }
      (req as any).researchActor = {
        uid: expressSession.adminId,
        email: expressSession.username,
      };
      return next();
    }

    const fbAdmin = await IntegrationConfigService.verifyFirebaseIdToken(token);
    if (!fbAdmin) {
      return res.status(401).json({
        success: false,
        error: 'Administrator session expired or invalid.',
      });
    }
    if (!fbAdmin.manageResearch && !fbAdmin.superAdmin) {
      return res.status(403).json({
        success: false,
        error: 'Access Denied — Missing manageResearch permission.',
      });
    }
    (req as any).researchActor = {
      uid: fbAdmin.uid,
      email: fbAdmin.email,
    };
    return next();
  };

  app.post('/api/admin/research/pubmed/search', requireResearchManageAccess, async (req, res) => {
    const actor = (req as any).researchActor;
    try {
      const result = await PubMedPhase2Service.searchPubMed(req.body || {});
      KnowledgeRepository.addAuditLog({
        adminId: actor?.email || actor?.uid || 'ADMIN',
        action: 'PUBMED_SEARCH_EXECUTED',
        targetCollection: 'researchPapers',
        targetId: 'pubmed_search',
        details: {
          queryUsed: result.queryUsed,
          totalCount: result.totalCount,
          returned: result.items.length,
        },
      });
      res.json({ success: true, ...result });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'PubMed search failed' });
    }
  });

  app.post('/api/admin/research/pubmed/import', requireResearchManageAccess, async (req, res) => {
    const actor = (req as any).researchActor;
    try {
      const body = req.body || {};
      const summary = await PubMedPhase2Service.importPapers({
        pmids: Array.isArray(body.pmids) ? body.pmids : undefined,
        articles: Array.isArray(body.articles) ? body.articles : undefined,
        topicId: body.topicId,
        researchArea: body.researchArea,
        queryUsed: body.queryUsed,
        actorId: actor?.uid || actor?.email || 'ADMIN',
        defaultPublicationStatus: body.defaultPublicationStatus || 'pending_review',
      });
      KnowledgeRepository.addAuditLog({
        adminId: actor?.email || actor?.uid || 'ADMIN',
        action: 'PUBMED_PAPERS_IMPORTED',
        targetCollection: 'researchPapers',
        targetId: summary.jobId,
        details: {
          discovered: summary.discovered,
          imported: summary.imported,
          skippedDuplicates: summary.skippedDuplicates,
          failed: summary.failed,
        },
      });
      res.json({ success: true, summary });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'PubMed import failed' });
    }
  });

  app.post('/api/admin/research/pubmed/import-all', requireResearchManageAccess, async (req, res) => {
    const actor = (req as any).researchActor;
    try {
      const body = req.body || {};
      if (!body.searchInput) {
        return res.status(400).json({ success: false, error: 'searchInput is required.' });
      }
      const summary = await PubMedPhase2Service.importAllByQuery({
        searchInput: body.searchInput,
        topicId: body.topicId,
        researchArea: body.researchArea,
        maxImportCap: body.maxImportCap || 50,
        defaultPublicationStatus: body.defaultPublicationStatus || 'pending_review',
        actorId: actor?.uid || actor?.email || 'ADMIN',
      });
      KnowledgeRepository.addAuditLog({
        adminId: actor?.email || actor?.uid || 'ADMIN',
        action: 'PUBMED_BATCH_IMPORT_COMPLETED',
        targetCollection: 'researchPapers',
        targetId: summary.jobId,
        details: {
          discovered: summary.discovered,
          imported: summary.imported,
          skippedDuplicates: summary.skippedDuplicates,
        },
      });
      res.json({ success: true, summary });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'PubMed batch import failed' });
    }
  });

  app.get('/api/admin/research/pubmed/related/:pmid', requireResearchManageAccess, async (req, res) => {
    try {
      const pmid = String(req.params.pmid || '').trim();
      if (!/^\d+$/.test(pmid)) {
        return res.status(400).json({ success: false, error: 'Invalid PMID.' });
      }
      const relatedIds = await PubMedService.fetchRelatedPMIDs(pmid, 6);
      const articles =
        relatedIds.length > 0
          ? await PubMedService.fetchArticlesByPMIDs(relatedIds, { verifyPmcLinkouts: false })
          : [];
      res.json({ success: true, items: articles.map((a) => PubMedService.toPhase2Record(a)) });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to fetch related records' });
    }
  });

  app.get('/api/admin/research/pubmed/papers', requireResearchManageAccess, (req, res) => {
    try {
      const result = PubMedPhase2Service.listPapers({
        search: typeof req.query.search === 'string' ? req.query.search : undefined,
        category: typeof req.query.category === 'string' ? req.query.category : undefined,
        publicationStatus: typeof req.query.publicationStatus === 'string' ? req.query.publicationStatus : undefined,
        verificationStatus: typeof req.query.verificationStatus === 'string' ? req.query.verificationStatus : undefined,
        fullTextAvailability: typeof req.query.fullTextAvailability === 'string' ? req.query.fullTextAvailability : undefined,
        journal: typeof req.query.journal === 'string' ? req.query.journal : undefined,
        topicId: typeof req.query.topicId === 'string' ? req.query.topicId : undefined,
        limitCount: req.query.limitCount ? Number(req.query.limitCount) : 50,
      });
      res.json({ success: true, ...result });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to list research papers' });
    }
  });

  app.patch('/api/admin/research/pubmed/papers/:paperId/metadata', requireResearchManageAccess, (req, res) => {
    const actor = (req as any).researchActor;
    try {
      const paper = PubMedPhase2Service.updatePaperMetadata({
        paperId: req.params.paperId,
        researchArea: req.body?.researchArea,
        keywords: req.body?.keywords,
        topicIds: req.body?.topicIds,
        editorialNotes: req.body?.editorialNotes,
      });
      KnowledgeRepository.addAuditLog({
        adminId: actor?.email || actor?.uid || 'ADMIN',
        action: 'RESEARCH_PAPER_METADATA_UPDATED',
        targetCollection: 'researchPapers',
        targetId: req.params.paperId,
        details: { researchArea: paper.researchArea, topicIds: paper.topicIds },
      });
      res.json({ success: true, paper });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Failed to update metadata' });
    }
  });

  app.post('/api/admin/research/pubmed/papers/:paperId/review', requireResearchManageAccess, (req, res) => {
    const actor = (req as any).researchActor;
    try {
      const { action, editorialNotes } = req.body || {};
      if (!['approve_publish', 'mark_pending_review', 'archive', 'reject'].includes(action)) {
        return res.status(400).json({ success: false, error: 'Invalid review action.' });
      }
      const paper = PubMedPhase2Service.reviewPaper({
        paperId: req.params.paperId,
        action,
        editorialNotes,
        actorId: actor?.uid || actor?.email || 'ADMIN',
      });
      KnowledgeRepository.addAuditLog({
        adminId: actor?.email || actor?.uid || 'ADMIN',
        action: `RESEARCH_PAPER_${String(action).toUpperCase()}`,
        targetCollection: 'researchPapers',
        targetId: req.params.paperId,
        details: { publicationStatus: paper.publicationStatus },
      });
      res.json({ success: true, paper });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Paper review action failed' });
    }
  });

  app.get('/api/admin/research/pubmed/topics', requireResearchManageAccess, (_req, res) => {
    try {
      res.json({ success: true, items: PubMedPhase2Service.listTopics() });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to load topics' });
    }
  });

  app.post('/api/admin/research/pubmed/topics', requireResearchManageAccess, (req, res) => {
    const actor = (req as any).researchActor;
    try {
      const body = req.body || {};
      if (!body.topicName?.trim()) {
        return res.status(400).json({ success: false, error: 'Topic name is required.' });
      }
      const topic = PubMedPhase2Service.upsertTopic({
        id: body.id,
        topicName: body.topicName,
        description: body.description,
        category: body.category || 'Pharmacology',
        keywords: Array.isArray(body.keywords) ? body.keywords : [],
        searchQuery: body.searchQuery || body.topicName,
        updateFrequency: body.updateFrequency || 'weekly',
        isActive: body.isActive !== false,
        autoDiscoveryEnabled: body.autoDiscoveryEnabled !== false,
        dateWindowDays: body.dateWindowDays,
        overlapHours: body.overlapHours,
        maxResultsPerRun: body.maxResultsPerRun,
        sortBy: body.sortBy,
        actorId: actor?.uid || actor?.email || 'ADMIN',
      });
      KnowledgeRepository.addAuditLog({
        adminId: actor?.email || actor?.uid || 'ADMIN',
        action: body.id ? 'RESEARCH_TOPIC_UPDATED' : 'RESEARCH_TOPIC_CREATED',
        targetCollection: 'researchTopics',
        targetId: topic.id || topic.topicName,
        details: { topicName: topic.topicName, updateFrequency: topic.updateFrequency },
      });
      res.json({ success: true, topic });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Failed to save topic' });
    }
  });

  app.delete('/api/admin/research/pubmed/topics/:topicId', requireResearchManageAccess, (req, res) => {
    const actor = (req as any).researchActor;
    try {
      PubMedPhase2Service.deleteTopic(req.params.topicId);
      KnowledgeRepository.addAuditLog({
        adminId: actor?.email || actor?.uid || 'ADMIN',
        action: 'RESEARCH_TOPIC_DELETED',
        targetCollection: 'researchTopics',
        targetId: req.params.topicId,
        details: {},
      });
      res.json({ success: true, topicId: req.params.topicId });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to delete topic' });
    }
  });

  app.post('/api/admin/research/pubmed/topics/:topicId/run', requireResearchManageAccess, async (req, res) => {
    const actor = (req as any).researchActor;
    try {
      const summary = await PubMedPhase2Service.runTopicDiscoveryNow(
        req.params.topicId,
        actor?.uid || actor?.email || 'ADMIN'
      );
      KnowledgeRepository.addAuditLog({
        adminId: actor?.email || actor?.uid || 'ADMIN',
        action: 'RESEARCH_TOPIC_DISCOVERY_RUN',
        targetCollection: 'researchTopics',
        targetId: req.params.topicId,
        details: { jobId: summary.jobId, imported: summary.imported, skippedDuplicates: summary.skippedDuplicates },
      });
      res.json({ success: true, summary });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Topic discovery run failed' });
    }
  });

  app.get('/api/admin/research/pubmed/jobs', requireResearchManageAccess, (req, res) => {
    try {
      const items = PubMedPhase2Service.listJobs({
        status: typeof req.query.status === 'string' ? req.query.status : undefined,
        topicId: typeof req.query.topicId === 'string' ? req.query.topicId : undefined,
        limitCount: req.query.limitCount ? Number(req.query.limitCount) : 40,
      });
      res.json({ success: true, items });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to load research jobs' });
    }
  });

  app.post('/api/admin/research/pubmed/jobs/:jobId/cancel', requireResearchManageAccess, (req, res) => {
    const actor = (req as any).researchActor;
    try {
      const job = PubMedPhase2Service.cancelJob(req.params.jobId, actor?.uid || actor?.email || 'ADMIN');
      res.json({ success: true, job });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Failed to cancel job' });
    }
  });

  app.post('/api/admin/research/pubmed/jobs/:jobId/retry', requireResearchManageAccess, async (req, res) => {
    const actor = (req as any).researchActor;
    try {
      const summary = await PubMedPhase2Service.retryJob(
        req.params.jobId,
        actor?.uid || actor?.email || 'ADMIN'
      );
      res.json({ success: true, summary });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Failed to retry job' });
    }
  });

  // ====================================================
  // RXSCHOLAR PHASE 3: ADMIN-CONTROLLED GEMINI AI RESEARCH & CONTENT ENGINE
  // ====================================================
  const requireAIPermission =
    (requiredAny: AdminPermissionKey[]) =>
    async (req: express.Request, res: express.Response, next: express.NextFunction) => {
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({
          success: false,
          error: 'Unauthorized Access — Administrator authentication required.',
        });
      }
      const token = authHeader.substring(7).trim();

      const expressSession = AdminSecurityEngine.validateSession(token);
      if (expressSession) {
        if (expressSession.role !== 'SUPER_ADMIN' && expressSession.role !== 'ADMIN') {
          return res.status(403).json({
            success: false,
            error: 'Access Denied — Elevated administrator clearance required.',
          });
        }
        (req as any).aiActor = {
          uid: expressSession.adminId,
          email: expressSession.username,
          isSuperAdmin: expressSession.role === 'SUPER_ADMIN',
          canApprove: true,
          canPublish: true,
        };
        return next();
      }

      const fbAdmin = await IntegrationConfigService.verifyFirebaseIdToken(token);
      if (!fbAdmin) {
        return res.status(401).json({
          success: false,
          error: 'Administrator session expired or invalid.',
        });
      }
      const perms = fbAdmin.permissions || {};
      const hasPerm =
        fbAdmin.superAdmin ||
        requiredAny.some((p) => (fbAdmin as Record<string, unknown>)[p] === true || perms[p] === true);
      if (!hasPerm) {
        return res.status(403).json({
          success: false,
          error: `Access Denied — Missing required permission (${requiredAny.join(' or ')}).`,
        });
      }
      (req as any).aiActor = {
        uid: fbAdmin.uid,
        email: fbAdmin.email,
        isSuperAdmin: fbAdmin.superAdmin,
        canApprove: fbAdmin.superAdmin || perms.approveAIContent === true,
        canPublish: fbAdmin.superAdmin || perms.publishAIContent === true,
      };
      return next();
    };

  const resolveUserActor = async (req: express.Request) => {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.substring(7).trim();
      const expressSession = AdminSecurityEngine.validateSession(token);
      if (expressSession) {
        return { uid: expressSession.adminId, email: expressSession.username, isAdmin: true };
      }
      const fbUser = await IntegrationConfigService.verifyFirebaseUserToken(token);
      if (fbUser) {
        return { uid: fbUser.uid, email: fbUser.email, isAdmin: fbUser.admin || fbUser.superAdmin };
      }
    }
    const rawIp = (req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'anon').toString();
    const safeIp = rawIp.split(',')[0].trim().replace(/[^a-zA-Z0-9._-]/g, '_');
    return { uid: `guest_${safeIp}`, email: undefined, isAdmin: false };
  };

  app.get(
    '/api/admin/ai/config',
    requireAIPermission(['manageAIConfigurations', 'manageAIModels', 'manageAIPrompts', 'manageAIUsage']),
    (_req, res) => {
      res.json({ success: true, config: AIPhase3Service.getConfiguration() });
    }
  );

  app.put('/api/admin/ai/config', requireAIPermission(['manageAIConfigurations']), (req, res) => {
    const actor = (req as any).aiActor;
    try {
      const config = AIPhase3Service.updateConfiguration(req.body || {}, actor.uid);
      KnowledgeRepository.addAuditLog({
        adminId: actor.email || actor.uid,
        action: 'AI_CONFIGURATION_UPDATED',
        targetCollection: 'aiConfigurations',
        targetId: 'global',
        details: { version: config.version, activeModel: config.activeModel, aiEnabled: config.aiEnabled },
      });
      res.json({ success: true, config });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Failed to update AI configuration' });
    }
  });

  app.get('/api/admin/ai/models', requireAIPermission(['manageAIModels', 'manageAIConfigurations']), (_req, res) => {
    res.json({ success: true, ...AIPhase3Service.listModels() });
  });

  app.post('/api/admin/ai/models', requireAIPermission(['manageAIModels']), (req, res) => {
    const actor = (req as any).aiActor;
    try {
      const config = AIPhase3Service.upsertModel(req.body || {}, actor.uid);
      KnowledgeRepository.addAuditLog({
        adminId: actor.email || actor.uid,
        action: 'AI_MODEL_UPSERTED',
        targetCollection: 'aiConfigurations',
        targetId: String(req.body?.modelId || ''),
        details: { activeModel: config.activeModel, fallbackModel: config.fallbackModel },
      });
      res.json({ success: true, config });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Failed to save AI model' });
    }
  });

  app.put('/api/admin/ai/models/routing', requireAIPermission(['manageAIModels']), (req, res) => {
    const actor = (req as any).aiActor;
    try {
      const body = req.body || {};
      const config = AIPhase3Service.setDefaultAndFallbackModel(
        body.activeModel,
        body.fallbackModel,
        body.fallbackChain,
        body.featureModels,
        actor.uid
      );
      KnowledgeRepository.addAuditLog({
        adminId: actor.email || actor.uid,
        action: 'AI_MODEL_ROUTING_UPDATED',
        targetCollection: 'aiConfigurations',
        targetId: 'global',
        details: { activeModel: config.activeModel, fallbackModel: config.fallbackModel },
      });
      res.json({ success: true, config });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Failed to update model routing' });
    }
  });

  app.get('/api/admin/ai/prompts', requireAIPermission(['manageAIPrompts', 'manageAIConfigurations']), (req, res) => {
    const featureKey = typeof req.query.featureKey === 'string' ? req.query.featureKey : undefined;
    res.json({ success: true, items: AIPhase3Service.listPrompts(featureKey) });
  });

  app.post('/api/admin/ai/prompts', requireAIPermission(['manageAIPrompts']), (req, res) => {
    const actor = (req as any).aiActor;
    try {
      const prompt = AIPhase3Service.createPrompt(req.body || {}, actor.uid);
      KnowledgeRepository.addAuditLog({
        adminId: actor.email || actor.uid,
        action: 'AI_PROMPT_CREATED',
        targetCollection: 'aiPromptTemplates',
        targetId: prompt.promptId,
        details: { featureKey: prompt.featureKey, name: prompt.name },
      });
      res.json({ success: true, prompt });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Failed to create prompt template' });
    }
  });

  app.put('/api/admin/ai/prompts/:promptId', requireAIPermission(['manageAIPrompts']), (req, res) => {
    const actor = (req as any).aiActor;
    try {
      const updates = req.body?.updates || req.body || {};
      const prompt = AIPhase3Service.updatePrompt(req.params.promptId, updates, actor.uid);
      KnowledgeRepository.addAuditLog({
        adminId: actor.email || actor.uid,
        action: 'AI_PROMPT_UPDATED',
        targetCollection: 'aiPromptTemplates',
        targetId: prompt.promptId,
        details: { version: prompt.currentVersion, name: prompt.name },
      });
      res.json({ success: true, prompt });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Failed to update prompt template' });
    }
  });

  app.get('/api/admin/ai/prompts/:promptId/versions', requireAIPermission(['manageAIPrompts']), (req, res) => {
    res.json({ success: true, versions: AIPhase3Service.getPromptVersions(req.params.promptId) });
  });

  app.post('/api/admin/ai/prompts/:promptId/rollback', requireAIPermission(['manageAIPrompts']), (req, res) => {
    const actor = (req as any).aiActor;
    try {
      const ver = Number(req.body?.versionNumber || 0);
      const prompt = AIPhase3Service.rollbackPromptVersion(req.params.promptId, ver, actor.uid);
      KnowledgeRepository.addAuditLog({
        adminId: actor.email || actor.uid,
        action: 'AI_PROMPT_ROLLED_BACK',
        targetCollection: 'aiPromptTemplates',
        targetId: prompt.promptId,
        details: { restoredVersion: ver, newVersion: prompt.currentVersion },
      });
      res.json({ success: true, prompt });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Rollback failed' });
    }
  });

  app.delete('/api/admin/ai/prompts/:promptId', requireAIPermission(['manageAIPrompts']), (req, res) => {
    const actor = (req as any).aiActor;
    try {
      AIPhase3Service.deletePrompt(req.params.promptId);
      KnowledgeRepository.addAuditLog({
        adminId: actor.email || actor.uid,
        action: 'AI_PROMPT_DELETED',
        targetCollection: 'aiPromptTemplates',
        targetId: req.params.promptId,
        details: {},
      });
      res.json({ success: true, promptId: req.params.promptId });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Delete failed' });
    }
  });

  app.post('/api/admin/ai/prompts/test', requireAIPermission(['manageAIPrompts']), async (req, res) => {
    const actor = (req as any).aiActor;
    try {
      const result = await AIPhase3Service.testPrompt({ ...(req.body || {}), actorUid: actor.uid });
      res.json({ success: true, ...result });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Prompt sandbox test failed' });
    }
  });

  app.get('/api/admin/ai/output-templates', requireAIPermission(['manageAIPrompts', 'manageAIConfigurations']), (req, res) => {
    const featureKey = typeof req.query.featureKey === 'string' ? req.query.featureKey : undefined;
    res.json({ success: true, items: AIPhase3Service.listOutputTemplates(featureKey) });
  });

  app.post('/api/admin/ai/output-templates', requireAIPermission(['manageAIPrompts']), (req, res) => {
    const actor = (req as any).aiActor;
    try {
      const template = AIPhase3Service.upsertOutputTemplate(req.body || {}, actor.uid);
      res.json({ success: true, template });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Failed to save output template' });
    }
  });

  app.delete('/api/admin/ai/output-templates/:templateId', requireAIPermission(['manageAIPrompts']), (req, res) => {
    try {
      AIPhase3Service.deleteOutputTemplate(req.params.templateId);
      res.json({ success: true, templateId: req.params.templateId });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Failed to delete output template' });
    }
  });

  app.get('/api/admin/ai/usage', requireAIPermission(['manageAIUsage']), (req, res) => {
    const limitCount = req.query.limitCount ? Number(req.query.limitCount) : 150;
    res.json({ success: true, ...AIPhase3Service.getUsageSummary(limitCount) });
  });

  app.get('/api/admin/ai/analyses', requireAIPermission(['manageResearchAnalysis']), (_req, res) => {
    res.json({ success: true, items: AIPhase3Service.listAnalyses() });
  });

  app.get('/api/admin/ai/gap-reports', requireAIPermission(['manageResearchAnalysis']), (_req, res) => {
    res.json({ success: true, items: AIPhase3Service.listGapReports() });
  });

  app.get('/api/admin/ai/content', requireAIPermission(['manageGeneratedContent']), (req, res) => {
    const items = AIPhase3Service.listGeneratedContent({
      contentType: typeof req.query.contentType === 'string' ? req.query.contentType : undefined,
      publicationStatus: typeof req.query.publicationStatus === 'string' ? req.query.publicationStatus : undefined,
      category: typeof req.query.category === 'string' ? req.query.category : undefined,
    });
    res.json({ success: true, items });
  });

  app.post('/api/admin/ai/content/generate', requireAIPermission(['manageGeneratedContent']), async (req, res) => {
    const actor = (req as any).aiActor;
    try {
      const content = await AIPhase3Service.generateStudyContent({ ...(req.body || {}), actorUid: actor.uid });
      KnowledgeRepository.addAuditLog({
        adminId: actor.email || actor.uid,
        action: 'AI_CONTENT_GENERATED',
        targetCollection: 'aiGeneratedContent',
        targetId: content.contentId,
        details: { contentType: content.contentType, modelUsed: content.modelUsed },
      });
      res.json({ success: true, content });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'AI content generation failed' });
    }
  });

  app.post('/api/admin/ai/content/:contentId/review', requireAIPermission(['manageGeneratedContent']), (req, res) => {
    const actor = (req as any).aiActor;
    try {
      const content = AIPhase3Service.reviewGeneratedContent({
        contentId: req.params.contentId,
        action: req.body?.action,
        reviewComments: req.body?.reviewComments,
        title: req.body?.title,
        markdownBody: req.body?.markdownBody,
        structuredBody: req.body?.structuredBody,
        actorUid: actor.uid,
        canApprove: Boolean(actor.canApprove),
        canPublish: Boolean(actor.canPublish),
      });
      KnowledgeRepository.addAuditLog({
        adminId: actor.email || actor.uid,
        action: `AI_CONTENT_${String(req.body?.action || 'REVIEW').toUpperCase()}`,
        targetCollection: 'aiGeneratedContent',
        targetId: content.contentId,
        details: { publicationStatus: content.publicationStatus, version: content.version },
      });
      res.json({ success: true, content });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Content review action failed' });
    }
  });

  app.post('/api/admin/ai/content/:contentId/restore', requireAIPermission(['manageGeneratedContent']), (req, res) => {
    const actor = (req as any).aiActor;
    try {
      const content = AIPhase3Service.restoreContentVersion(
        req.params.contentId,
        Number(req.body?.targetVersion || 0),
        actor.uid
      );
      res.json({ success: true, content });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Restore failed' });
    }
  });

  app.post('/api/admin/ai/batch', requireAIPermission(['manageGeneratedContent']), async (req, res) => {
    const actor = (req as any).aiActor;
    try {
      const job = await AIPhase3Service.runBatchPapers({ ...(req.body || {}), actorUid: actor.uid });
      KnowledgeRepository.addAuditLog({
        adminId: actor.email || actor.uid,
        action: 'AI_BATCH_JOB_EXECUTED',
        targetCollection: 'aiGenerationJobs',
        targetId: job.jobId,
        details: { processedItems: job.processedItems, failedItems: job.failedItems },
      });
      res.json({ success: true, job });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Batch job failed' });
    }
  });

  app.get('/api/admin/ai/jobs', requireAIPermission(['manageGeneratedContent']), (_req, res) => {
    res.json({ success: true, items: AIPhase3Service.listJobs() });
  });

  // Public / Authenticated Research & Study AI Endpoints (never expose API keys or internal admin prompts)
  app.get('/api/ai/phase3/public-options', (_req, res) => {
    const cfg = AIPhase3Service.getConfiguration();
    res.json({
      success: true,
      aiEnabled: cfg.aiEnabled,
      enabledFeatures: cfg.enabledFeatures,
      activeModelDisplay:
        cfg.models.find((m) => m.modelId === cfg.activeModel)?.displayName || cfg.activeModel,
      educationLevels: cfg.contentDefaults.educationLevels,
      researchCategories: cfg.contentDefaults.researchCategories,
      difficultyLevels: cfg.contentDefaults.difficultyLevels,
      supportedLanguages: cfg.contentDefaults.supportedLanguages,
      writingStyles: ['academic', 'concise', 'detailed', 'clinical', 'exam-oriented', 'beginner-friendly'],
      allowAbstractOnlyAnalysis: cfg.contentDefaults.allowAbstractOnlyAnalysis,
      enableDiagramSpecification: cfg.contentDefaults.enableDiagramSpecification,
    });
  });

  app.post('/api/ai/phase3/research/analyze', async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      const analysis = await AIPhase3Service.analyzeResearchPaper({
        ...(req.body || {}),
        actorUid: actor.uid,
        actorEmail: actor.email,
      });
      res.json({ success: true, analysis });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Research paper analysis failed' });
    }
  });

  app.post('/api/ai/phase3/research/qa', async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      const result = await AIPhase3Service.askPaperQuestion({
        ...(req.body || {}),
        actorUid: actor.uid,
      });
      res.json({ success: true, ...result });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Paper Q&A failed' });
    }
  });

  app.post('/api/ai/phase3/research/literature-review', async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      const content = await AIPhase3Service.generateLiteratureReview({
        ...(req.body || {}),
        actorUid: actor.uid,
      });
      res.json({ success: true, content });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Literature review generation failed' });
    }
  });

  app.post('/api/ai/phase3/research/gaps', async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      const report = await AIPhase3Service.analyzeResearchGaps({
        ...(req.body || {}),
        actorUid: actor.uid,
      });
      res.json({ success: true, report });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Research gap analysis failed' });
    }
  });

  app.get('/api/ai/phase3/research/gap-reports', async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      const items = AIPhase3Service.listGapReports().filter(
        (r) => actor.isAdmin || r.isPublic || r.createdBy === actor.uid
      );
      res.json({ success: true, items });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to load gap reports' });
    }
  });

  app.post('/api/ai/phase3/research/questions', async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      const result = await AIPhase3Service.generateResearchQuestions({
        ...(req.body || {}),
        actorUid: actor.uid,
      });
      res.json({ success: true, ...result });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Research question generation failed' });
    }
  });

  app.post('/api/ai/phase3/research/compare', async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      const result = await AIPhase3Service.compareResearchPapers({
        ...(req.body || {}),
        actorUid: actor.uid,
      });
      res.json({ success: true, ...result });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Paper comparison failed' });
    }
  });

  app.post('/api/ai/phase3/study/generate', async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      const content = await AIPhase3Service.generateStudyContent({
        ...(req.body || {}),
        actorUid: actor.uid,
      });
      res.json({ success: true, content });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Study content generation failed' });
    }
  });

  app.post('/api/ai/phase3/study/diagram-spec', async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      const result = await AIPhase3Service.generateDiagramSpec({
        ...(req.body || {}),
        actorUid: actor.uid,
      });
      res.json({ success: true, ...result });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Diagram generation failed' });
    }
  });

  app.post('/api/knowledge/v2/sources/:sourceId/test', adminKnowledgeGuard, async (req, res) => {
    try {
      const source = KnowledgeRepository.getSources().find((s) => s.sourceId === req.params.sourceId);
      if (!source) {
        return res.status(404).json({ success: false, error: 'Source not found' });
      }
      const start = Date.now();
      let pingUrl = source.apiEndpoint;
      const mailto = encodeURIComponent(process.env.CROSSREF_MAILTO || 'research@rxscholar.edu');
      if (source.sourceId === 'src_pubmed' || source.sourceId === 'pubmed') {
        pingUrl = 'https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi?db=pubmed&id=32000000&retmode=json';
      } else if (source.sourceId === 'src_crossref' || source.sourceId === 'crossref') {
        pingUrl = `https://api.crossref.org/works/10.1038/s41586-020-2649-2?mailto=${mailto}`;
      } else if (source.sourceId === 'src_openalex' || source.sourceId === 'openalex') {
        pingUrl = `https://api.openalex.org/works?search=pharmacology&per-page=1&mailto=${mailto}`;
      } else if (source.sourceId === 'src_europepmc' || source.sourceId === 'europepmc') {
        pingUrl = 'https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=aspirin&format=json&pageSize=1';
      } else if (source.sourceId === 'src_pubchem' || source.sourceId === 'pubchem') {
        pingUrl = 'https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/name/aspirin/property/MolecularFormula/JSON';
      } else if (source.sourceId === 'src_openfda' || source.sourceId === 'openfda') {
        pingUrl = 'https://api.fda.gov/drug/event.json?limit=1';
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 8000);
      const r = await fetch(pingUrl, {
        headers: { 'User-Agent': 'RxScholar/2.0 (mailto:research@rxscholar.edu)' },
        signal: controller.signal,
      });
      clearTimeout(timer);
      const latencyMs = Date.now() - start;
      if (r.ok) {
        source.lastSuccessfulFetch = new Date().toISOString();
        delete source.lastFailure;
      } else {
        source.lastFailure = { timestamp: new Date().toISOString(), message: `HTTP ${r.status}` };
      }
      KnowledgeRepository.upsertSource(source);
      res.json({
        success: true,
        data: { ok: r.ok, status: r.status, latencyMs, source },
      });
    } catch (err: any) {
      res.status(200).json({
        success: true,
        data: { ok: false, status: 0, latencyMs: 0, error: err?.message || 'Connection failed' },
      });
    }
  });

  app.get('/api/knowledge/v2/queries', adminKnowledgeGuard, (req, res) => {
    try {
      res.json({ success: true, data: KnowledgeRepository.getQueries() });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to load queries' });
    }
  });

  app.post('/api/knowledge/v2/queries', adminKnowledgeGuard, (req, res) => {
    try {
      const adminSession = (req as any).adminSession;
      const body = req.body || {};
      if (!body.name || !body.queryString) {
        return res.status(400).json({ success: false, error: 'Query name and queryString are required' });
      }
      const queryObj = {
        queryId: body.queryId || `q_${Date.now().toString(36)}`,
        name: String(body.name).trim(),
        queryString: String(body.queryString).trim(),
        discipline: body.discipline || 'Pharmacology',
        maxResults: Math.min(25, Math.max(1, Number(body.maxResults || 6))),
        minYear: body.minYear ? Number(body.minYear) : undefined,
        enabled: body.enabled !== false,
        createdAt: new Date().toISOString(),
      };
      KnowledgeRepository.upsertQuery(queryObj);
      KnowledgeRepository.addAuditLog({
        adminId: adminSession?.username || 'ADMIN',
        action: 'PUBMED_QUERY_CREATED',
        targetCollection: 'pubmedQueries',
        targetId: queryObj.queryId,
        details: { name: queryObj.name, discipline: queryObj.discipline },
      });
      res.json({ success: true, data: queryObj });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to create query' });
    }
  });

  app.put('/api/knowledge/v2/queries/:queryId', adminKnowledgeGuard, (req, res) => {
    try {
      const existing = KnowledgeRepository.getQueries().find((q) => q.queryId === req.params.queryId);
      if (!existing) {
        return res.status(404).json({ success: false, error: 'Query not found' });
      }
      const updated = { ...existing, ...req.body, queryId: existing.queryId };
      KnowledgeRepository.upsertQuery(updated);
      res.json({ success: true, data: updated });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to update query' });
    }
  });

  app.delete('/api/knowledge/v2/queries/:queryId', adminKnowledgeGuard, (req, res) => {
    try {
      const ok = KnowledgeRepository.deleteQuery(req.params.queryId);
      res.json({ success: ok });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to delete query' });
    }
  });

  app.post('/api/knowledge/v2/queries/test-pubmed', adminKnowledgeGuard, async (req, res) => {
    try {
      const { queryString, maxResults = 5, minYear } = req.body || {};
      if (!queryString || !String(queryString).trim()) {
        return res.status(400).json({ success: false, error: 'queryString is required' });
      }
      const search = await PubMedService.searchPMIDs(String(queryString), Math.min(10, Number(maxResults)), minYear ? Number(minYear) : undefined);
      const articles = search.pmids.length > 0 ? await PubMedService.fetchArticlesByPMIDs(search.pmids) : [];
      res.json({
        success: true,
        data: {
          totalCount: search.totalCount,
          pmids: search.pmids,
          queryTranslation: search.queryTranslation,
          articles,
        },
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'PubMed query test failed' });
    }
  });

  app.get('/api/knowledge/v2/jobs', adminKnowledgeGuard, (req, res) => {
    try {
      res.json({ success: true, data: KnowledgeRepository.getJobs() });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to load jobs' });
    }
  });

  app.post('/api/knowledge/v2/jobs/discover', adminKnowledgeGuard, async (req, res) => {
    try {
      const adminSession = (req as any).adminSession;
      const { query, discipline = 'Pharmacology', maxResults = 6, minYear, useAiEnrichment = true } = req.body || {};
      if (!query || !String(query).trim()) {
        return res.status(400).json({ success: false, error: 'Discovery query is required' });
      }
      const job = await ResearchPipelineService.discoverResearch({
        query: String(query),
        discipline,
        maxResults: Number(maxResults),
        minYear: minYear ? Number(minYear) : undefined,
        useAiEnrichment: Boolean(useAiEnrichment),
        triggeredBy: adminSession?.username || 'ADMIN',
      });
      res.json({ success: true, data: job });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Discovery job execution failed' });
    }
  });

  app.post('/api/knowledge/v2/jobs/:jobId/control', adminKnowledgeGuard, async (req, res) => {
    try {
      const adminSession = (req as any).adminSession;
      const { action } = req.body || {};
      if (!['pause', 'stop', 'resume', 'retry'].includes(action)) {
        return res.status(400).json({ success: false, error: 'Invalid job control action' });
      }
      const job = await ResearchPipelineService.controlJob(req.params.jobId, action, adminSession?.username || 'ADMIN');
      res.json({ success: true, data: job });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Job control failed' });
    }
  });

  app.get('/api/knowledge/v2/versions', adminKnowledgeGuard, (req, res) => {
    try {
      const contentId = typeof req.query.contentId === 'string' ? req.query.contentId : undefined;
      res.json({ success: true, data: KnowledgeRepository.getVersions(contentId) });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to load versions' });
    }
  });

  app.post('/api/knowledge/v2/versions/:versionId/action', adminKnowledgeGuard, (req, res) => {
    try {
      const adminSession = (req as any).adminSession;
      const { action } = req.body || {};
      if (!['approve', 'reject', 'restore'].includes(action)) {
        return res.status(400).json({ success: false, error: 'Invalid version action' });
      }
      const version = ResearchPipelineService.reviewVersion({
        versionId: req.params.versionId,
        action,
        adminId: adminSession?.username || 'ADMIN',
      });
      res.json({ success: true, data: version });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Version action failed' });
    }
  });

  app.get('/api/knowledge/v2/freshness', adminKnowledgeGuard, (req, res) => {
    try {
      res.json({ success: true, data: KnowledgeRepository.getState().freshnessAlerts || [] });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to load freshness alerts' });
    }
  });

  app.post('/api/knowledge/v2/freshness/run', adminKnowledgeGuard, (req, res) => {
    try {
      const adminSession = (req as any).adminSession;
      const alerts = ResearchPipelineService.runFreshnessAudit(adminSession?.username || 'ADMIN');
      res.json({ success: true, data: alerts });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Freshness audit failed' });
    }
  });

  app.get('/api/knowledge/v2/schedules', adminKnowledgeGuard, (req, res) => {
    try {
      res.json({ success: true, data: KnowledgeRepository.getState().schedules });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to load schedules' });
    }
  });

  app.put('/api/knowledge/v2/schedules/:scheduleId', adminKnowledgeGuard, (req, res) => {
    try {
      const adminSession = (req as any).adminSession;
      const state = KnowledgeRepository.getState();
      const sched = state.schedules.find((s) => s.scheduleId === req.params.scheduleId);
      if (!sched) return res.status(404).json({ success: false, error: 'Schedule not found' });

      if (typeof req.body.enabled === 'boolean') sched.enabled = req.body.enabled;
      if (typeof req.body.utcHour === 'number') sched.utcHour = Math.min(23, Math.max(0, req.body.utcHour));
      if (typeof req.body.utcMinute === 'number') sched.utcMinute = Math.min(59, Math.max(0, req.body.utcMinute));
      if (typeof req.body.dayOfWeek === 'number') sched.dayOfWeek = Math.min(6, Math.max(0, req.body.dayOfWeek));
      if (typeof req.body.dayOfMonth === 'number') sched.dayOfMonth = Math.min(28, Math.max(1, req.body.dayOfMonth));
      sched.nextRunAt = KnowledgeRepository.computeNextRunForSchedule(sched);
      KnowledgeRepository.persist();
      KnowledgeRepository.addAuditLog({
        adminId: adminSession?.username || 'ADMIN',
        action: 'SCHEDULE_UPDATED',
        targetCollection: 'schedules',
        targetId: sched.scheduleId,
        details: { enabled: sched.enabled, utcHour: sched.utcHour, utcMinute: sched.utcMinute },
      });
      res.json({ success: true, data: sched });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to update schedule' });
    }
  });

  app.post('/api/knowledge/v2/schedules/:scheduleId/run', adminKnowledgeGuard, async (req, res) => {
    try {
      const adminSession = (req as any).adminSession;
      const out = await ResearchScheduler.executeSchedule(
        req.params.scheduleId as any,
        adminSession?.username || 'ADMIN'
      );
      res.json({ success: true, data: out });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Manual schedule run failed' });
    }
  });

  app.get('/api/knowledge/v2/policies', adminKnowledgeGuard, (req, res) => {
    try {
      res.json({ success: true, data: KnowledgeRepository.getState().policies });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to load policies' });
    }
  });

  app.put('/api/knowledge/v2/policies', adminKnowledgeGuard, (req, res) => {
    try {
      const adminSession = (req as any).adminSession;
      const state = KnowledgeRepository.getState();
      state.policies = { ...state.policies, ...(req.body || {}) };
      KnowledgeRepository.persist();
      KnowledgeRepository.addAuditLog({
        adminId: adminSession?.username || 'ADMIN',
        action: 'POLICIES_UPDATED',
        targetCollection: 'policies',
        targetId: 'global',
        details: state.policies,
      });
      res.json({ success: true, data: state.policies });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to update policies' });
    }
  });

  app.get('/api/knowledge/v2/budget', adminKnowledgeGuard, (req, res) => {
    try {
      const state = KnowledgeRepository.getState();
      res.json({
        success: true,
        data: {
          budgetConfig: state.budgetConfig,
          usageTracker: state.usageTracker,
          geminiConfigured: GeminiKnowledgeEngine.isConfigured(),
        },
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to load budget settings' });
    }
  });

  app.put('/api/knowledge/v2/budget', adminKnowledgeGuard, (req, res) => {
    try {
      const adminSession = (req as any).adminSession;
      const state = KnowledgeRepository.getState();
      const body = req.body || {};
      state.budgetConfig = {
        ...state.budgetConfig,
        ...(typeof body.dailyUsdBudget === 'number' ? { dailyUsdBudget: Math.max(0.1, body.dailyUsdBudget) } : {}),
        ...(typeof body.monthlyUsdBudget === 'number' ? { monthlyUsdBudget: Math.max(1, body.monthlyUsdBudget) } : {}),
        ...(typeof body.maxPapersPerDay === 'number' ? { maxPapersPerDay: Math.max(1, body.maxPapersPerDay) } : {}),
        ...(typeof body.maxAiSummariesPerDay === 'number' ? { maxAiSummariesPerDay: Math.max(1, body.maxAiSummariesPerDay) } : {}),
        ...(typeof body.maxTopicExpansionsPerWeek === 'number' ? { maxTopicExpansionsPerWeek: Math.max(1, body.maxTopicExpansionsPerWeek) } : {}),
        ...(typeof body.maxBatchSize === 'number' ? { maxBatchSize: Math.min(25, Math.max(1, body.maxBatchSize)) } : {}),
        ...(typeof body.maxConcurrency === 'number' ? { maxConcurrency: Math.min(5, Math.max(1, body.maxConcurrency)) } : {}),
        ...(typeof body.autoPauseOnBudgetExhausted === 'boolean' ? { autoPauseOnBudgetExhausted: body.autoPauseOnBudgetExhausted } : {}),
      };
      KnowledgeRepository.persist();
      KnowledgeRepository.addAuditLog({
        adminId: adminSession?.username || 'ADMIN',
        action: 'BUDGET_CONFIG_UPDATED',
        targetCollection: 'budgetConfig',
        targetId: 'global',
        details: state.budgetConfig,
      });
      res.json({ success: true, data: { budgetConfig: state.budgetConfig, usageTracker: state.usageTracker } });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to update budget settings' });
    }
  });

  app.post('/api/knowledge/v2/budget/reset-pause', adminKnowledgeGuard, (req, res) => {
    try {
      const adminSession = (req as any).adminSession;
      const state = KnowledgeRepository.getState();
      state.usageTracker.budgetPaused = false;
      KnowledgeRepository.persist();
      KnowledgeRepository.addAuditLog({
        adminId: adminSession?.username || 'ADMIN',
        action: 'BUDGET_PAUSE_CLEARED',
        targetCollection: 'usageTracker',
        targetId: 'global',
        details: { dateKey: state.usageTracker.dateKey },
      });
      res.json({ success: true, data: state.usageTracker });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to reset budget pause' });
    }
  });

  app.get('/api/knowledge/v2/audit-logs', adminKnowledgeGuard, (req, res) => {
    try {
      const limit = req.query.limit ? Number(req.query.limit) : 100;
      res.json({ success: true, data: KnowledgeRepository.getAuditLogs(limit) });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to load audit logs' });
    }
  });

  app.post('/api/knowledge/v2/ai/action', adminKnowledgeGuard, async (req, res) => {
    try {
      const { action, payload = {} } = req.body || {};
      if (!action) return res.status(400).json({ success: false, error: 'AI action is required' });
      let result: any;
      switch (action) {
        case 'classifyResearch':
          result = await GeminiKnowledgeEngine.classifyResearch(payload);
          break;
        case 'summarizeResearch':
          result = await GeminiKnowledgeEngine.summarizeResearch(payload);
          break;
        case 'extractEvidence':
          result = await GeminiKnowledgeEngine.extractEvidence(payload);
          break;
        case 'expandTopic':
          result = await GeminiKnowledgeEngine.expandTopic(payload);
          break;
        case 'generateEducationalNotes':
          result = await GeminiKnowledgeEngine.generateEducationalNotes(payload);
          break;
        case 'generateMCQs':
          result = await GeminiKnowledgeEngine.generateMCQs(payload);
          break;
        case 'generateResearchQuestions':
          result = await GeminiKnowledgeEngine.generateResearchQuestions(payload);
          break;
        case 'generateResearchGapAnalysis':
          result = await GeminiKnowledgeEngine.generateResearchGapAnalysis(payload);
          break;
        case 'compareResearchPapers':
          result = await GeminiKnowledgeEngine.compareResearchPapers(payload.papers || []);
          break;
        case 'generateResearchUpdate':
          result = await GeminiKnowledgeEngine.generateResearchUpdate(payload);
          break;
        case 'generateEquipmentLearningContent':
          result = await GeminiKnowledgeEngine.generateEquipmentLearningContent(payload);
          break;
        case 'generateCompoundInformation':
          result = await GeminiKnowledgeEngine.generateCompoundInformation(payload);
          break;
        case 'generateMedicineInformation':
          result = await GeminiKnowledgeEngine.generateMedicineInformation(payload);
          break;
        default:
          return res.status(400).json({ success: false, error: `Unsupported AI action: ${action}` });
      }
      res.json({ success: true, data: result });
    } catch (err: any) {
      if (err instanceof BudgetExceededError) {
        return res.status(402).json({ success: false, code: 'BUDGET_EXCEEDED', error: err.message });
      }
      if (err instanceof GeminiUnavailableError) {
        return res.status(503).json({ success: false, code: 'GEMINI_KEY_MISSING', error: err.message });
      }
      res.status(500).json({ success: false, error: err?.message || 'AI action failed' });
    }
  });

  // ====================================================
  // ADVERTISEMENT MANAGEMENT & TRACKING SYSTEM ENDPOINTS
  // ====================================================

  app.get('/api/ads/public', (_req, res) => {
    try {
      res.json({ success: true, data: AdsRepository.getPublicState() });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to load public ad configuration' });
    }
  });

  app.post('/api/ads/:adId/track', (req, res) => {
    try {
      const event = req.body?.event;
      if (event !== 'impression' && event !== 'click') {
        return res.status(400).json({ success: false, error: 'Event must be impression or click' });
      }
      const stats = AdsRepository.trackEvent(req.params.adId, event);
      if (!stats) {
        return res.status(404).json({ success: false, error: 'Ad campaign not found' });
      }
      res.json({ success: true, stats });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to track ad event' });
    }
  });

  app.get(
    '/api/admin/ads',
    AdminSecurityEngine.requireAdminAuth(['SUPER_ADMIN', 'ADMIN']),
    (_req, res) => {
      try {
        res.json({ success: true, data: AdsRepository.getFullState() });
      } catch (err: any) {
        res.status(500).json({ success: false, error: err?.message || 'Failed to load admin ad configuration' });
      }
    }
  );

  app.put(
    '/api/admin/ads/settings',
    AdminSecurityEngine.requireAdminAuth(['SUPER_ADMIN', 'ADMIN']),
    (req, res) => {
      try {
        const session = (req as any).adminSession;
        const updated = AdsRepository.updateSettings(req.body || {}, session?.username || 'ADMIN');
        KnowledgeRepository.addAuditLog({
          adminId: session?.username || 'ADMIN',
          action: 'AD_SETTINGS_UPDATED',
          targetCollection: 'adSettings',
          targetId: 'global',
          details: { masterEnabled: updated.masterEnabled, googleAdsenseEnabled: updated.googleAdsenseEnabled, metaAdsEnabled: updated.metaAdsEnabled },
        });
        res.json({ success: true, settings: updated });
      } catch (err: any) {
        res.status(500).json({ success: false, error: err?.message || 'Failed to update global ad settings' });
      }
    }
  );

  app.post(
    '/api/admin/ads/campaigns',
    AdminSecurityEngine.requireAdminAuth(['SUPER_ADMIN', 'ADMIN']),
    (req, res) => {
      try {
        const session = (req as any).adminSession;
        const body = req.body || {};
        if (!body.name || !body.type || !Array.isArray(body.placements) || body.placements.length === 0) {
          return res.status(400).json({ success: false, error: 'Campaign name, type, and at least one placement are required.' });
        }
        const created = AdsRepository.createCampaign(body, session?.username || 'ADMIN');
        KnowledgeRepository.addAuditLog({
          adminId: session?.username || 'ADMIN',
          action: 'AD_CAMPAIGN_CREATED',
          targetCollection: 'adCampaigns',
          targetId: created.id,
          details: { name: created.name, type: created.type, placements: created.placements },
        });
        res.json({ success: true, campaign: created });
      } catch (err: any) {
        res.status(500).json({ success: false, error: err?.message || 'Failed to create ad campaign' });
      }
    }
  );

  app.put(
    '/api/admin/ads/campaigns/:id',
    AdminSecurityEngine.requireAdminAuth(['SUPER_ADMIN', 'ADMIN']),
    (req, res) => {
      try {
        const session = (req as any).adminSession;
        const updated = AdsRepository.updateCampaign(req.params.id, req.body || {});
        if (!updated) {
          return res.status(404).json({ success: false, error: 'Advertisement campaign not found.' });
        }
        KnowledgeRepository.addAuditLog({
          adminId: session?.username || 'ADMIN',
          action: 'AD_CAMPAIGN_UPDATED',
          targetCollection: 'adCampaigns',
          targetId: updated.id,
          details: { name: updated.name, status: updated.status, type: updated.type },
        });
        res.json({ success: true, campaign: updated });
      } catch (err: any) {
        res.status(500).json({ success: false, error: err?.message || 'Failed to update ad campaign' });
      }
    }
  );

  app.delete(
    '/api/admin/ads/campaigns/:id',
    AdminSecurityEngine.requireAdminAuth(['SUPER_ADMIN', 'ADMIN']),
    (req, res) => {
      try {
        const session = (req as any).adminSession;
        const ok = AdsRepository.deleteCampaign(req.params.id);
        if (!ok) {
          return res.status(404).json({ success: false, error: 'Advertisement campaign not found.' });
        }
        KnowledgeRepository.addAuditLog({
          adminId: session?.username || 'ADMIN',
          action: 'AD_CAMPAIGN_DELETED',
          targetCollection: 'adCampaigns',
          targetId: req.params.id,
          details: {},
        });
        res.json({ success: true });
      } catch (err: any) {
        res.status(500).json({ success: false, error: err?.message || 'Failed to delete ad campaign' });
      }
    }
  );

  app.post(
    '/api/admin/ads/campaigns/:id/reset-stats',
    AdminSecurityEngine.requireAdminAuth(['SUPER_ADMIN', 'ADMIN']),
    (req, res) => {
      try {
        const updated = AdsRepository.resetCampaignStats(req.params.id);
        if (!updated) {
          return res.status(404).json({ success: false, error: 'Advertisement campaign not found.' });
        }
        res.json({ success: true, campaign: updated });
      } catch (err: any) {
        res.status(500).json({ success: false, error: err?.message || 'Failed to reset campaign metrics' });
      }
    }
  );

  app.post(
    '/api/admin/ads/reset-defaults',
    AdminSecurityEngine.requireAdminAuth(['SUPER_ADMIN']),
    (req, res) => {
      try {
        const session = (req as any).adminSession;
        const snapshot = AdsRepository.resetDefaults(session?.username || 'ADMIN');
        res.json({ success: true, data: snapshot });
      } catch (err: any) {
        res.status(500).json({ success: false, error: err?.message || 'Failed to reset advertisement defaults' });
      }
    }
  );

  // ====================================================
  // WRITING STUDIO COMPLETE FULL-STACK API
  // ====================================================
  app.get('/api/writing-studio/bootstrap', async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      const settings = WritingStudioService.getSettings();
      const docTypes = WritingStudioService.listDocumentTypes(actor.isAdmin);
      const templates = WritingStudioService.listTemplates(actor.isAdmin);
      const documents = WritingStudioService.listDocuments(actor.uid, actor.isAdmin, {
        includeDeleted: true,
        includeArchived: true,
      });
      const references = WritingStudioService.listReferences(actor.uid);
      res.json({ success: true, settings, docTypes, templates, documents, references });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to load Writing Studio data' });
    }
  });

  app.get('/api/writing-studio/documents', async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      const includeDeleted = req.query.includeDeleted === 'true';
      const documents = WritingStudioService.listDocuments(actor.uid, actor.isAdmin, {
        includeDeleted,
        includeArchived: true,
      });
      res.json({ success: true, documents });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to list documents' });
    }
  });

  app.post('/api/writing-studio/documents', express.json({ limit: '12mb' }), async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      const doc = WritingStudioService.createDocument(req.body || {}, actor.uid, actor.email, actor.isAdmin);
      res.json({ success: true, document: doc });
    } catch (err: any) {
      const code = err instanceof QuotaExceededError ? 429 : 400;
      res.status(code).json({ success: false, error: err?.message || 'Failed to create document' });
    }
  });

  app.get('/api/writing-studio/documents/:docId', async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      const doc = WritingStudioService.getDocument(req.params.docId, actor.uid, actor.isAdmin);
      if (!doc) return res.status(404).json({ success: false, error: 'Document not found' });
      res.json({ success: true, document: doc });
    } catch (err: any) {
      const code = err instanceof StudioAccessError ? 403 : 500;
      res.status(code).json({ success: false, error: err?.message || 'Failed to load document' });
    }
  });

  app.put('/api/writing-studio/documents/:docId', express.json({ limit: '15mb' }), async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      const body = req.body || {};
      const document = WritingStudioService.updateDocument({
        docId: req.params.docId,
        updates: body.updates || body,
        expectedRevision: typeof body.expectedRevision === 'number' ? body.expectedRevision : undefined,
        createSnapshot: Boolean(body.createSnapshot),
        snapshotLabel: body.snapshotLabel,
        snapshotType: body.snapshotType,
        changeSummary: body.changeSummary,
        actorUid: actor.uid,
        isAdmin: actor.isAdmin,
      });
      res.json({ success: true, document, revisionNumber: document.revisionNumber });
    } catch (err: any) {
      const code =
        err instanceof RevisionConflictError
          ? 409
          : err instanceof StudioAccessError
          ? 403
          : err?.message?.includes('not found')
          ? 404
          : 500;
      res.status(code).json({
        success: false,
        code: err instanceof RevisionConflictError ? 'REVISION_CONFLICT' : undefined,
        currentRevision: err instanceof RevisionConflictError ? err.currentRevision : undefined,
        error: err?.message || 'Failed to save document',
      });
    }
  });

  app.delete('/api/writing-studio/documents/:docId', async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      const permanent = req.query.permanent === 'true';
      WritingStudioService.softDeleteDocument(req.params.docId, actor.uid, permanent, actor.isAdmin);
      res.json({ success: true });
    } catch (err: any) {
      res.status(err instanceof StudioAccessError ? 403 : 404).json({ success: false, error: err?.message });
    }
  });

  app.post('/api/writing-studio/documents/:docId/restore', async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      const document = WritingStudioService.restoreDeletedDocument(req.params.docId, actor.uid, actor.isAdmin);
      res.json({ success: true, document });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message });
    }
  });

  app.get('/api/writing-studio/documents/:docId/versions', async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      const versions = WritingStudioService.listVersions(req.params.docId, actor.uid, actor.isAdmin);
      res.json({ success: true, versions });
    } catch (err: any) {
      res.status(403).json({ success: false, error: err?.message });
    }
  });

  app.post('/api/writing-studio/documents/:docId/versions/restore', express.json(), async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      const document = WritingStudioService.restoreVersion(req.params.docId, req.body?.versionId, actor.uid, actor.isAdmin);
      res.json({ success: true, document });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message });
    }
  });

  app.get('/api/writing-studio/documents/:docId/comments', async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      const comments = WritingStudioService.listComments(req.params.docId, actor.uid, actor.isAdmin);
      res.json({ success: true, comments });
    } catch (err: any) {
      res.status(403).json({ success: false, error: err?.message });
    }
  });

  app.post('/api/writing-studio/documents/:docId/comments', express.json(), async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      const comment = WritingStudioService.addComment({
        docId: req.params.docId,
        sectionId: req.body?.sectionId,
        sectionTitle: req.body?.sectionTitle,
        body: req.body?.body || '',
        quotedText: req.body?.quotedText,
        authorId: actor.uid,
        authorName: req.body?.authorName || actor.email || 'Author',
        authorEmail: actor.email,
      });
      res.json({ success: true, comment });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message });
    }
  });

  app.put('/api/writing-studio/documents/:docId/comments/:commentId', express.json(), async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      const status = req.body?.status === 'resolved' ? 'resolved' : 'open';
      const comment = WritingStudioService.resolveComment(req.params.docId, req.params.commentId, status, actor.uid);
      res.json({ success: true, comment });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message });
    }
  });

  app.post('/api/writing-studio/documents/:docId/share', express.json(), async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      const permission = req.body?.permission || 'private';
      const shareSettings = WritingStudioService.manageShareLink(req.params.docId, permission, actor.uid, actor.isAdmin);
      res.json({ success: true, shareSettings });
    } catch (err: any) {
      res.status(403).json({ success: false, error: err?.message });
    }
  });

  app.get('/api/writing-studio/share/:token', (req, res) => {
    try {
      const resolved = WritingStudioService.resolveShareToken(req.params.token);
      res.json({ success: true, ...resolved });
    } catch (err: any) {
      res.status(err instanceof StudioAccessError ? 403 : 404).json({ success: false, error: err?.message });
    }
  });

  app.get('/api/writing-studio/references', async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      const references = WritingStudioService.listReferences(actor.uid, req.query.documentId as string | undefined);
      res.json({ success: true, references });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message });
    }
  });

  app.post('/api/writing-studio/references', express.json(), async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      const reference = WritingStudioService.upsertReference(req.body || {}, actor.uid);
      res.json({ success: true, reference });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message });
    }
  });

  app.post('/api/writing-studio/references/lookup', express.json(), async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      const reference = await WritingStudioService.lookupReferenceByIdentifier(req.body || {}, actor.uid);
      res.json({ success: true, reference });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Identifier lookup failed' });
    }
  });

  app.delete('/api/writing-studio/references/:refId', (req, res) => {
    WritingStudioService.deleteReference(req.params.refId);
    res.json({ success: true });
  });

  app.post('/api/writing-studio/sources/search', express.json(), async (req, res) => {
    try {
      const out = await WritingStudioService.searchAcademicDatabases(req.body || {});
      res.json({ success: true, ...out });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Database search failed' });
    }
  });

  app.post('/api/writing-studio/ai', express.json({ limit: '10mb' }), async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      const result = await WritingStudioService.runAIWritingAction({
        ...(req.body || {}),
        userId: actor.uid,
        userEmail: actor.email,
        isAdmin: actor.isAdmin,
      });
      res.json(result);
    } catch (err: any) {
      const code =
        err instanceof QuotaExceededError ? 429 : err instanceof StudioAccessError ? 403 : 500;
      res.status(code).json({ success: false, error: err?.message || 'Writing AI request failed' });
    }
  });

  app.post('/api/writing-studio/quality-check', express.json({ limit: '10mb' }), (req, res) => {
    try {
      const doc = req.body?.document;
      if (!doc) return res.status(400).json({ success: false, error: 'Document payload is required' });
      const review = WritingStudioService.runDeterministicQualityCheck(doc);
      res.json({ success: true, review });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message });
    }
  });

  app.post('/api/writing-studio/import', express.json({ limit: '25mb' }), async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      const imported = await DocumentExportImportService.importUploadedFile({
        ...(req.body || {}),
        ownerId: actor.uid,
      });
      res.json({ success: true, imported });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'File import failed' });
    }
  });

  app.post('/api/writing-studio/export', express.json({ limit: '15mb' }), async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      const { document, format } = req.body || {};
      if (!document || !format) return res.status(400).json({ success: false, error: 'document and format required' });
      const ent = WritingStudioService.checkEntitlement({
        userId: actor.uid,
        isAdmin: actor.isAdmin,
        action: 'export',
        format,
      });
      if (!ent.allowed) return res.status(403).json({ success: false, error: ent.reason });
      const exported = await DocumentExportImportService.exportDocument(document, format);
      res.json({ success: true, ...exported });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Document export failed' });
    }
  });

  // Admin Writing Studio Endpoints
  app.get(
    '/api/admin/writing-studio/overview',
    requireAIPermission([
      'manageWritingStudio',
      'manageDocumentTypes',
      'manageTemplates',
      'manageWritingPrompts',
      'manageAIWritingSettings',
      'manageWritingMembership',
      'viewWritingAnalytics',
      'manageWritingContent',
    ]),
    (_req, res) => {
      res.json({
        success: true,
        settings: WritingStudioService.getSettings(),
        documentTypes: WritingStudioService.listDocumentTypes(true),
        templates: WritingStudioService.listTemplates(true),
        prompts: WritingStudioService.listPrompts(),
        analytics: WritingStudioService.getAnalytics(),
      });
    }
  );

  app.put(
    '/api/admin/writing-studio/settings',
    requireAIPermission(['manageWritingStudio', 'manageAIWritingSettings', 'manageWritingMembership']),
    (req, res) => {
      const actor = (req as any).aiActor;
      const settings = WritingStudioService.updateSettings(req.body || {}, actor?.uid || 'admin');
      res.json({ success: true, settings });
    }
  );

  app.post(
    '/api/admin/writing-studio/document-types',
    requireAIPermission(['manageWritingStudio', 'manageDocumentTypes']),
    (req, res) => {
      try {
        const docType = WritingStudioService.upsertDocumentType(req.body || {});
        res.json({ success: true, documentType: docType });
      } catch (err: any) {
        res.status(400).json({ success: false, error: err?.message });
      }
    }
  );

  app.post(
    '/api/admin/writing-studio/templates',
    requireAIPermission(['manageWritingStudio', 'manageTemplates']),
    (req, res) => {
      try {
        const actor = (req as any).aiActor;
        const template = WritingStudioService.upsertTemplate(req.body || {}, actor?.uid || 'admin');
        res.json({ success: true, template });
      } catch (err: any) {
        res.status(400).json({ success: false, error: err?.message });
      }
    }
  );

  app.delete(
    '/api/admin/writing-studio/templates/:id',
    requireAIPermission(['manageWritingStudio', 'manageTemplates']),
    (req, res) => {
      WritingStudioService.deleteTemplate(req.params.id);
      res.json({ success: true });
    }
  );

  app.post(
    '/api/admin/writing-studio/prompts',
    requireAIPermission(['manageWritingStudio', 'manageWritingPrompts']),
    (req, res) => {
      try {
        const actor = (req as any).aiActor;
        const prompt = WritingStudioService.upsertPrompt(req.body || {}, actor?.uid || 'admin');
        res.json({ success: true, prompt });
      } catch (err: any) {
        res.status(400).json({ success: false, error: err?.message });
      }
    }
  );

  app.get(
    '/api/admin/writing-studio/prompts/:id/versions',
    requireAIPermission(['manageWritingStudio', 'manageWritingPrompts']),
    (req, res) => {
      res.json({ success: true, versions: WritingStudioService.listPromptVersions(req.params.id) });
    }
  );

  app.post(
    '/api/admin/writing-studio/prompts/:id/rollback',
    requireAIPermission(['manageWritingStudio', 'manageWritingPrompts']),
    (req, res) => {
      try {
        const actor = (req as any).aiActor;
        const prompt = WritingStudioService.rollbackPrompt(req.params.id, Number(req.body?.version), actor?.uid || 'admin');
        res.json({ success: true, prompt });
      } catch (err: any) {
        res.status(400).json({ success: false, error: err?.message });
      }
    }
  );

  // ====================================================
  // AI PHARMACY NOTES & LEARNING STUDIO API ROUTES
  // ====================================================
  const handlePharmacyError = (res: express.Response, err: any, fallbackMsg: string) => {
    const status =
      err instanceof PharmacyQuotaError
        ? 429
        : err instanceof PharmacyAccessError
        ? 403
        : err instanceof PharmacyNotFoundError
        ? 404
        : 400;
    return res.status(status).json({ success: false, error: err?.message || fallbackMsg });
  };

  app.get('/api/pharmacy-notes/bootstrap', async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      const settings = PharmacyNotesRepository.getAISettings();
      res.json({
        success: true,
        actor,
        catalog: PharmacyNotesRepository.getPublicCatalog(),
        templates: PharmacyNotesRepository.listTemplates(true),
        sources: PharmacyNotesRepository.listSources(true),
        tier: PharmacyNotesRepository.getTierForActor(actor),
        aiSettingsPublic: {
          featureEnabled: settings.featureEnabled,
          activeModel: settings.activeModel,
          spacedRepetition: settings.spacedRepetition,
        },
        progress: PharmacyNotesRepository.getLearningProgressSummary(actor),
        topicProgress: PharmacyNotesRepository.getTopicProgress(actor),
      });
    } catch (err: any) {
      handlePharmacyError(res, err, 'Failed to bootstrap Pharmacy Notes Studio');
    }
  });

  app.get('/api/pharmacy-notes/notes', async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      const notes = PharmacyNotesRepository.listNotesForUser(actor, {
        search: typeof req.query.search === 'string' ? req.query.search : undefined,
        originType: typeof req.query.originType === 'string' ? req.query.originType : undefined,
        academicLevel: typeof req.query.academicLevel === 'string' ? req.query.academicLevel : undefined,
        subjectName: typeof req.query.subjectName === 'string' ? req.query.subjectName : undefined,
        bookmarkedOnly: req.query.bookmarkedOnly === 'true',
        archivedOnly: req.query.archivedOnly === 'true',
        folderName: typeof req.query.folderName === 'string' ? req.query.folderName : undefined,
      });
      res.json({ success: true, notes });
    } catch (err: any) {
      handlePharmacyError(res, err, 'Failed to fetch study notes');
    }
  });

  app.post('/api/pharmacy-notes/notes', express.json({ limit: '10mb' }), async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      const note = PharmacyNotesRepository.createNote(
        {
          ...(req.body || {}),
          originType: req.body?.originType || 'user-created',
          publicationStatus: 'private',
        },
        actor
      );
      res.json({ success: true, note });
    } catch (err: any) {
      handlePharmacyError(res, err, 'Failed to save study note');
    }
  });

  app.get('/api/pharmacy-notes/notes/:noteId', async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      const note = PharmacyNotesRepository.getNoteForUser(req.params.noteId, actor);
      PharmacyNotesRepository.recordNoteView(req.params.noteId, actor);
      res.json({
        success: true,
        note,
        versions: PharmacyNotesRepository.listNoteVersions(req.params.noteId, actor),
        annotations: PharmacyNotesRepository.listAnnotations(req.params.noteId, actor),
      });
    } catch (err: any) {
      handlePharmacyError(res, err, 'Study note not found');
    }
  });

  app.put('/api/pharmacy-notes/notes/:noteId', express.json({ limit: '10mb' }), async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      const { versionLabel, ...patch } = req.body || {};
      const note = PharmacyNotesRepository.updateNote(req.params.noteId, patch, actor, versionLabel);
      res.json({
        success: true,
        note,
        versions: PharmacyNotesRepository.listNoteVersions(req.params.noteId, actor),
      });
    } catch (err: any) {
      handlePharmacyError(res, err, 'Failed to update study note');
    }
  });

  app.post('/api/pharmacy-notes/notes/:noteId/duplicate', async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      const note = PharmacyNotesRepository.duplicateNote(req.params.noteId, actor);
      res.json({ success: true, note });
    } catch (err: any) {
      handlePharmacyError(res, err, 'Failed to duplicate note');
    }
  });

  app.delete('/api/pharmacy-notes/notes/:noteId', async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      PharmacyNotesRepository.deleteNote(req.params.noteId, actor);
      res.json({ success: true });
    } catch (err: any) {
      handlePharmacyError(res, err, 'Failed to delete study note');
    }
  });

  app.get('/api/pharmacy-notes/notes/:noteId/versions', async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      res.json({ success: true, versions: PharmacyNotesRepository.listNoteVersions(req.params.noteId, actor) });
    } catch (err: any) {
      handlePharmacyError(res, err, 'Failed to fetch note versions');
    }
  });

  app.post('/api/pharmacy-notes/notes/:noteId/versions/restore', express.json(), async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      const note = PharmacyNotesRepository.restoreNoteVersion(
        req.params.noteId,
        Number(req.body?.versionNumber),
        actor
      );
      res.json({ success: true, note });
    } catch (err: any) {
      handlePharmacyError(res, err, 'Failed to restore note version');
    }
  });

  app.get('/api/pharmacy-notes/notes/:noteId/annotations', async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      res.json({ success: true, annotations: PharmacyNotesRepository.listAnnotations(req.params.noteId, actor) });
    } catch (err: any) {
      handlePharmacyError(res, err, 'Failed to fetch annotations');
    }
  });

  app.post('/api/pharmacy-notes/notes/:noteId/annotations', express.json(), async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      const annotation = PharmacyNotesRepository.addAnnotation(req.params.noteId, req.body || {}, actor);
      res.json({ success: true, annotation });
    } catch (err: any) {
      handlePharmacyError(res, err, 'Failed to add annotation');
    }
  });

  app.delete('/api/pharmacy-notes/notes/:noteId/annotations/:annotationId', async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      PharmacyNotesRepository.deleteAnnotation(req.params.noteId, req.params.annotationId, actor);
      res.json({ success: true });
    } catch (err: any) {
      handlePharmacyError(res, err, 'Failed to delete annotation');
    }
  });

  app.post('/api/pharmacy-notes/generate/start', express.json({ limit: '5mb' }), async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      const result = await PharmacyNotesEngine.startGenerationJob(req.body || {}, actor);
      res.json({ success: true, ...result });
    } catch (err: any) {
      handlePharmacyError(res, err, 'Failed to generate pharmacy notes');
    }
  });

  app.post('/api/pharmacy-notes/generate/resume/:jobId', async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      const result = await PharmacyNotesEngine.resumeGenerationJob(req.params.jobId, actor);
      res.json({ success: true, ...result });
    } catch (err: any) {
      handlePharmacyError(res, err, 'Failed to resume note generation');
    }
  });

  app.get('/api/pharmacy-notes/jobs/:jobId', async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      const job = PharmacyNotesRepository.getAIJob(req.params.jobId, actor);
      res.json({ success: true, job });
    } catch (err: any) {
      handlePharmacyError(res, err, 'Failed to load job status');
    }
  });

  app.post('/api/pharmacy-notes/inline-ai', express.json({ limit: '5mb' }), async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      const result = await PharmacyNotesEngine.runInlineAIAction(req.body || {}, actor);
      res.json({ success: true, ...result });
    } catch (err: any) {
      handlePharmacyError(res, err, 'Inline AI explanation failed');
    }
  });

  app.post('/api/pharmacy-notes/study-tools', express.json({ limit: '5mb' }), async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      const result = await PharmacyNotesEngine.runStudyTool(req.body || {}, actor);
      res.json({ success: true, ...result });
    } catch (err: any) {
      handlePharmacyError(res, err, 'AI Study tool failed');
    }
  });

  app.post('/api/pharmacy-notes/diagrams', express.json({ limit: '5mb' }), async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      const diagram = await PharmacyNotesEngine.generateDiagramSpec(req.body || {}, actor);
      res.json({ success: true, diagram });
    } catch (err: any) {
      handlePharmacyError(res, err, 'Diagram generation failed');
    }
  });

  app.post('/api/pharmacy-notes/tables', express.json({ limit: '5mb' }), async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      const table = await PharmacyNotesEngine.generateTableSpec(req.body || {}, actor);
      res.json({ success: true, table });
    } catch (err: any) {
      handlePharmacyError(res, err, 'Table generation failed');
    }
  });

  app.post('/api/pharmacy-notes/pubchem/lookup', express.json(), async (req, res) => {
    try {
      const name = String(req.body?.compoundName || '').trim();
      if (!name) return res.status(400).json({ success: false, error: 'compoundName is required' });
      const compound = await PharmacyNotesEngine.lookupPubChemCompound(name);
      res.json({ success: true, found: Boolean(compound), compound });
    } catch (err: any) {
      handlePharmacyError(res, err, 'PubChem lookup failed');
    }
  });

  app.get('/api/pharmacy-notes/quizzes', async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      res.json({
        success: true,
        quizzes: PharmacyNotesRepository.listQuizzes(actor),
        attempts: PharmacyNotesRepository.listQuizAttempts(actor),
      });
    } catch (err: any) {
      handlePharmacyError(res, err, 'Failed to load quizzes');
    }
  });

  app.post('/api/pharmacy-notes/quizzes/generate', express.json({ limit: '5mb' }), async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      const quiz = await PharmacyNotesEngine.generateQuestionsSet(req.body || {}, actor);
      res.json({ success: true, quiz });
    } catch (err: any) {
      handlePharmacyError(res, err, 'Failed to generate practice questions');
    }
  });

  app.post('/api/pharmacy-notes/quizzes/:quizId/attempt', express.json({ limit: '3mb' }), async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      const attempt = PharmacyNotesRepository.submitQuizAttempt(
        req.params.quizId,
        req.body?.answers || [],
        Number(req.body?.timeTakenSeconds || 0),
        actor
      );
      res.json({
        success: true,
        attempt,
        progress: PharmacyNotesRepository.getLearningProgressSummary(actor),
      });
    } catch (err: any) {
      handlePharmacyError(res, err, 'Failed to grade quiz attempt');
    }
  });

  app.get('/api/pharmacy-notes/flashcards', async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      const cards = PharmacyNotesRepository.listFlashcards(actor, {
        noteId: typeof req.query.noteId === 'string' ? req.query.noteId : undefined,
        topicName: typeof req.query.topicName === 'string' ? req.query.topicName : undefined,
        dueOnly: req.query.dueOnly === 'true',
        difficultOnly: req.query.difficultOnly === 'true',
      });
      res.json({ success: true, flashcards: cards });
    } catch (err: any) {
      handlePharmacyError(res, err, 'Failed to fetch flashcards');
    }
  });

  app.post('/api/pharmacy-notes/flashcards/generate', express.json({ limit: '5mb' }), async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      const flashcards = await PharmacyNotesEngine.generateFlashcardsDeck(req.body || {}, actor);
      res.json({ success: true, flashcards });
    } catch (err: any) {
      handlePharmacyError(res, err, 'Failed to generate flashcards');
    }
  });

  app.post('/api/pharmacy-notes/flashcards/:cardId/review', express.json(), async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      const card = PharmacyNotesRepository.reviewFlashcard(
        req.params.cardId,
        req.body?.rating || 'good',
        actor,
        req.body?.flags
      );
      res.json({
        success: true,
        flashcard: card,
        progress: PharmacyNotesRepository.getLearningProgressSummary(actor),
      });
    } catch (err: any) {
      handlePharmacyError(res, err, 'Failed to record flashcard review');
    }
  });

  app.get('/api/pharmacy-notes/syllabi', async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      res.json({ success: true, syllabi: PharmacyNotesRepository.listUserSyllabi(actor) });
    } catch (err: any) {
      handlePharmacyError(res, err, 'Failed to list syllabi');
    }
  });

  app.post('/api/pharmacy-notes/syllabi/extract', express.json({ limit: '25mb' }), async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      const extracted = await PharmacyNotesEngine.extractSyllabusFromUpload(req.body || {}, actor);
      res.json({ success: true, ...extracted });
    } catch (err: any) {
      handlePharmacyError(res, err, 'Syllabus extraction failed');
    }
  });

  app.post('/api/pharmacy-notes/syllabi', express.json({ limit: '5mb' }), async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      const syllabus = PharmacyNotesRepository.saveUserSyllabus(req.body || {}, actor);
      res.json({ success: true, syllabus });
    } catch (err: any) {
      handlePharmacyError(res, err, 'Failed to save custom syllabus');
    }
  });

  app.delete('/api/pharmacy-notes/syllabi/:syllabusId', async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      PharmacyNotesRepository.deleteUserSyllabus(req.params.syllabusId, actor);
      res.json({ success: true });
    } catch (err: any) {
      handlePharmacyError(res, err, 'Failed to delete syllabus');
    }
  });

  app.post('/api/pharmacy-notes/progress/topic', express.json(), async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      const { subjectId, topicId, status, subjectName, topicName, userSyllabusId } = req.body || {};
      const topicProgress = PharmacyNotesRepository.setTopicProgress(
        actor,
        String(subjectId || ''),
        String(topicId || ''),
        status || 'learning',
        subjectName,
        topicName,
        userSyllabusId
      );
      res.json({
        success: true,
        topicProgress,
        progress: PharmacyNotesRepository.getLearningProgressSummary(actor),
      });
    } catch (err: any) {
      handlePharmacyError(res, err, 'Failed to update topic progress');
    }
  });

  app.post('/api/pharmacy-notes/progress/goals', express.json(), async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      const goal = PharmacyNotesRepository.addStudyGoal(actor, req.body || {});
      res.json({
        success: true,
        goal,
        progress: PharmacyNotesRepository.getLearningProgressSummary(actor),
      });
    } catch (err: any) {
      handlePharmacyError(res, err, 'Failed to add study goal');
    }
  });

  app.delete('/api/pharmacy-notes/progress/goals/:goalId', async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      PharmacyNotesRepository.deleteStudyGoal(actor, req.params.goalId);
      res.json({
        success: true,
        progress: PharmacyNotesRepository.getLearningProgressSummary(actor),
      });
    } catch (err: any) {
      handlePharmacyError(res, err, 'Failed to delete study goal');
    }
  });

  app.post('/api/pharmacy-notes/progress/clear', express.json(), async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      const progress = PharmacyNotesRepository.clearUserLearningHistory(
        actor,
        req.body?.scope === 'all_progress' ? 'all_progress' : 'activity_and_quizzes'
      );
      res.json({ success: true, progress });
    } catch (err: any) {
      handlePharmacyError(res, err, 'Failed to clear learning history');
    }
  });

  app.post('/api/pharmacy-notes/quality-audit', express.json({ limit: '5mb' }), async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      const note = req.body?.noteId
        ? PharmacyNotesRepository.getNoteForUser(req.body.noteId, actor)
        : req.body?.note;
      if (!note) return res.status(400).json({ success: false, error: 'note or noteId required' });
      const qualityAudit = await PharmacyNotesEngine.auditNoteQuality(note, actor);
      if (req.body?.noteId) {
        PharmacyNotesRepository.updateNote(req.body.noteId, { qualityAudit }, actor);
      }
      res.json({ success: true, qualityAudit });
    } catch (err: any) {
      handlePharmacyError(res, err, 'Quality audit failed');
    }
  });

  app.post('/api/pharmacy-notes/export', express.json({ limit: '15mb' }), async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      const tier = PharmacyNotesRepository.getTierForActor(actor);
      if (!actor.isAdmin && tier.allowPdfDocxExport === false) {
        return res.status(403).json({ success: false, error: 'Export feature is disabled on your current plan.' });
      }
      const { note, noteId, format } = req.body || {};
      const resolvedNote = noteId ? PharmacyNotesRepository.getNoteForUser(noteId, actor) : note;
      if (!resolvedNote) return res.status(400).json({ success: false, error: 'note or noteId is required' });
      const exported = await PharmacyNotesEngine.exportPharmacyNote(resolvedNote, format || 'docx');
      res.json({ success: true, ...exported });
    } catch (err: any) {
      handlePharmacyError(res, err, 'Export failed');
    }
  });

  app.post('/api/pharmacy-notes/reports', express.json(), async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      const report = PharmacyNotesRepository.submitFeedbackReport(req.body || {}, actor);
      res.json({ success: true, report });
    } catch (err: any) {
      handlePharmacyError(res, err, 'Failed to submit note report');
    }
  });

  // ====================================================
  // ADMIN PANEL -> AI PHARMACY NOTES MANAGEMENT ENDPOINTS
  // ====================================================
  const ADMIN_PHARMACY_PERMS: AdminPermissionKey[] = [
    'managePharmacyNotes',
    'managePharmacyCatalogue',
    'managePharmacyTemplates',
    'managePharmacyPrompts',
    'managePharmacyAISettings',
    'managePharmacySources',
    'managePharmacyMembership',
    'viewPharmacyAnalytics',
    'publishPharmacyNotes',
  ];

  app.get('/api/admin/pharmacy-notes/overview', requireAIPermission(ADMIN_PHARMACY_PERMS), (_req, res) => {
    res.json({
      success: true,
      catalog: PharmacyNotesRepository.getAdminCatalog(),
      templates: PharmacyNotesRepository.listTemplates(false),
      prompts: PharmacyNotesRepository.listPrompts(),
      aiSettings: PharmacyNotesRepository.getAISettings(),
      sources: PharmacyNotesRepository.listSources(false),
      membershipLimits: PharmacyNotesRepository.listMembershipLimits(),
      analytics: PharmacyNotesRepository.getAdminAnalytics(),
      notes: PharmacyNotesRepository.listAllNotesForAdmin(),
      reports: PharmacyNotesRepository.listFeedbackReports(),
    });
  });

  app.post(
    '/api/admin/pharmacy-notes/catalogue/:entityType',
    requireAIPermission(['managePharmacyNotes', 'managePharmacyCatalogue']),
    express.json({ limit: '5mb' }),
    (req, res) => {
      try {
        const entityType = req.params.entityType as any;
        const catalog = PharmacyNotesRepository.upsertCatalogItem(entityType, req.body || {});
        res.json({ success: true, catalog });
      } catch (err: any) {
        handlePharmacyError(res, err, 'Failed to update academic catalog');
      }
    }
  );

  app.delete(
    '/api/admin/pharmacy-notes/catalogue/:entityType/:id',
    requireAIPermission(['managePharmacyNotes', 'managePharmacyCatalogue']),
    (req, res) => {
      try {
        const entityType = req.params.entityType as any;
        const unitId = typeof req.query.unitId === 'string' ? req.query.unitId : undefined;
        const catalog = PharmacyNotesRepository.deleteCatalogItem(entityType, req.params.id, unitId);
        res.json({ success: true, catalog });
      } catch (err: any) {
        handlePharmacyError(res, err, 'Failed to delete catalog entry');
      }
    }
  );

  app.post(
    '/api/admin/pharmacy-notes/templates',
    requireAIPermission(['managePharmacyNotes', 'managePharmacyTemplates']),
    express.json({ limit: '5mb' }),
    (req, res) => {
      try {
        const actor = (req as any).aiActor;
        const template = PharmacyNotesRepository.upsertTemplate(req.body || {}, actor?.uid || 'admin');
        res.json({ success: true, template });
      } catch (err: any) {
        handlePharmacyError(res, err, 'Failed to save template');
      }
    }
  );

  app.post(
    '/api/admin/pharmacy-notes/templates/:id/duplicate',
    requireAIPermission(['managePharmacyNotes', 'managePharmacyTemplates']),
    (req, res) => {
      try {
        const actor = (req as any).aiActor;
        const template = PharmacyNotesRepository.duplicateTemplate(req.params.id, actor?.uid || 'admin');
        res.json({ success: true, template });
      } catch (err: any) {
        handlePharmacyError(res, err, 'Failed to duplicate template');
      }
    }
  );

  app.delete(
    '/api/admin/pharmacy-notes/templates/:id',
    requireAIPermission(['managePharmacyNotes', 'managePharmacyTemplates']),
    (req, res) => {
      PharmacyNotesRepository.deleteTemplate(req.params.id);
      res.json({ success: true });
    }
  );

  app.post(
    '/api/admin/pharmacy-notes/prompts',
    requireAIPermission(['managePharmacyNotes', 'managePharmacyPrompts']),
    express.json({ limit: '5mb' }),
    (req, res) => {
      try {
        const actor = (req as any).aiActor;
        const prompt = PharmacyNotesRepository.upsertPrompt(req.body || {}, actor?.uid || 'admin');
        res.json({ success: true, prompt });
      } catch (err: any) {
        handlePharmacyError(res, err, 'Failed to save prompt');
      }
    }
  );

  app.get(
    '/api/admin/pharmacy-notes/prompts/:id/versions',
    requireAIPermission(['managePharmacyNotes', 'managePharmacyPrompts']),
    (req, res) => {
      res.json({ success: true, versions: PharmacyNotesRepository.getPromptVersions(req.params.id) });
    }
  );

  app.post(
    '/api/admin/pharmacy-notes/prompts/:id/rollback',
    requireAIPermission(['managePharmacyNotes', 'managePharmacyPrompts']),
    express.json(),
    (req, res) => {
      try {
        const actor = (req as any).aiActor;
        const prompt = PharmacyNotesRepository.rollbackPromptVersion(
          req.params.id,
          Number(req.body?.versionNumber),
          actor?.uid || 'admin'
        );
        res.json({ success: true, prompt });
      } catch (err: any) {
        handlePharmacyError(res, err, 'Failed to rollback prompt');
      }
    }
  );

  app.put(
    '/api/admin/pharmacy-notes/ai-settings',
    requireAIPermission(['managePharmacyNotes', 'managePharmacyAISettings']),
    express.json(),
    (req, res) => {
      try {
        const actor = (req as any).aiActor;
        const aiSettings = PharmacyNotesRepository.updateAISettings(req.body || {}, actor?.uid || 'admin');
        res.json({ success: true, aiSettings });
      } catch (err: any) {
        handlePharmacyError(res, err, 'Failed to update AI settings');
      }
    }
  );

  app.post(
    '/api/admin/pharmacy-notes/sources',
    requireAIPermission(['managePharmacyNotes', 'managePharmacySources']),
    express.json(),
    (req, res) => {
      try {
        const source = PharmacyNotesRepository.upsertSource(req.body || {});
        res.json({ success: true, source });
      } catch (err: any) {
        handlePharmacyError(res, err, 'Failed to save trusted source');
      }
    }
  );

  app.post(
    '/api/admin/pharmacy-notes/sources/:id/test',
    requireAIPermission(['managePharmacyNotes', 'managePharmacySources']),
    async (req, res) => {
      try {
        const result = await PharmacyNotesEngine.testTrustedSourceConnection(req.params.id);
        res.json({ success: true, ...result });
      } catch (err: any) {
        handlePharmacyError(res, err, 'Source test failed');
      }
    }
  );

  app.delete(
    '/api/admin/pharmacy-notes/sources/:id',
    requireAIPermission(['managePharmacyNotes', 'managePharmacySources']),
    (req, res) => {
      PharmacyNotesRepository.deleteSource(req.params.id);
      res.json({ success: true });
    }
  );

  app.put(
    '/api/admin/pharmacy-notes/membership/:planId',
    requireAIPermission(['managePharmacyNotes', 'managePharmacyMembership']),
    express.json(),
    (req, res) => {
      try {
        const limit = PharmacyNotesRepository.updateMembershipLimit(req.params.planId, req.body || {});
        res.json({ success: true, limit });
      } catch (err: any) {
        handlePharmacyError(res, err, 'Failed to update membership tier limits');
      }
    }
  );

  app.post(
    '/api/admin/pharmacy-notes/content/:noteId/moderate',
    requireAIPermission(['managePharmacyNotes', 'publishPharmacyNotes']),
    express.json({ limit: '5mb' }),
    (req, res) => {
      try {
        const actor = (req as any).aiActor;
        const note = PharmacyNotesRepository.moderateNotePublication(
          req.params.noteId,
          req.body?.action || 'publish',
          actor?.email || actor?.uid || 'admin',
          req.body?.reviewNotes,
          req.body?.edits
        );
        res.json({ success: true, note });
      } catch (err: any) {
        handlePharmacyError(res, err, 'Failed to moderate note');
      }
    }
  );

  app.put(
    '/api/admin/pharmacy-notes/reports/:reportId',
    requireAIPermission(['managePharmacyNotes', 'publishPharmacyNotes']),
    express.json(),
    (req, res) => {
      try {
        const report = PharmacyNotesRepository.updateFeedbackReport(req.params.reportId, req.body || {});
        res.json({ success: true, report });
      } catch (err: any) {
        handlePharmacyError(res, err, 'Failed to update report');
      }
    }
  );

  // ====================================================
  // AI WRITING DETECTOR COMPLETE API (USER & ADMIN)
  // ====================================================
  const resolveDetectorActorStrict = async (
    req: express.Request,
    res: express.Response
  ): Promise<{ uid: string; email?: string; isAdmin: boolean } | null> => {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.substring(7).trim();
      const expressSession = AdminSecurityEngine.validateSession(token);
      if (expressSession) {
        return { uid: expressSession.adminId, email: expressSession.username, isAdmin: true };
      }
      const fbUser = await IntegrationConfigService.verifyFirebaseUserToken(token);
      if (fbUser) {
        return { uid: fbUser.uid, email: fbUser.email, isAdmin: fbUser.admin || fbUser.superAdmin };
      }
      res.status(401).json({ success: false, error: 'Invalid or expired authentication token.' });
      return null;
    }
    return resolveUserActor(req);
  };

  const handleDetectorError = (res: express.Response, err: any, fallback: string) => {
    const status =
      err instanceof DetectorAccessError
        ? 403
        : err instanceof DetectorNotFoundError
        ? 404
        : err instanceof DetectorQuotaError || err instanceof DetectorRateLimitError
        ? 429
        : err instanceof DetectorValidationError
        ? 400
        : err?.statusCode || 400;
    res.status(status).json({
      success: false,
      error: err?.message || fallback,
      code: err?.name || 'DETECTOR_ERROR',
    });
  };

  app.get('/api/ai-detector/bootstrap', async (req, res) => {
    try {
      const actor = await resolveDetectorActorStrict(req, res);
      if (!actor) return;
      const config = AIDetectorRepository.getConfiguration();
      const usage = AIDetectorRepository.getUserUsageSummary(actor);
      const reports = AIDetectorRepository.listUserReports(actor);
      const providers = AIDetectorRepository.listProviders().map((p) => ({
        id: p.id,
        name: p.name,
        providerType: p.providerType,
        modelVersion: p.modelVersion,
        supportedLanguages: p.supportedLanguages,
        supportedFileTypes: p.supportedFileTypes,
        isEnabled: p.isEnabled,
        isCalibrated: p.isCalibrated,
        connectionStatus: p.connectionStatus,
        limitationsNote: p.limitationsNote,
      }));
      res.json({
        success: true,
        actor,
        config,
        usage,
        providers,
        reports,
      });
    } catch (err: any) {
      handleDetectorError(res, err, 'Failed to load AI Detector configuration');
    }
  });

  app.post(
    '/api/ai-detector/extract-document',
    express.json({ limit: '25mb' }),
    async (req, res) => {
      try {
        const actor = await resolveDetectorActorStrict(req, res);
        if (!actor) return;
        const config = AIDetectorRepository.getConfiguration();
        const extraction = await AIDetectorEngine.extractDocumentFromUpload(req.body || {}, config);
        AIDetectorRepository.recordUsage({
          userId: actor.uid,
          action: 'extract-document',
          inputSource: 'upload',
          fileType: extraction.fileType,
          wordCount: extraction.wordCount,
          methodUsed: extraction.extractionMethod,
          processingTimeMs: 10,
          success: true,
        });
        res.json({ success: true, extraction });
      } catch (err: any) {
        res.status(400).json({
          success: false,
          error: err?.message || 'Document extraction failed',
        });
      }
    }
  );

  app.post('/api/ai-detector/jobs', express.json({ limit: '2mb' }), async (req, res) => {
    try {
      const actor = await resolveDetectorActorStrict(req, res);
      if (!actor) return;
      const created = AIDetectorRepository.createJob({
        userId: actor.uid,
        documentName: String(req.body?.documentName || 'Untitled_Submission.txt'),
        inputSource: req.body?.inputSource || 'paste',
        analysisMode: req.body?.analysisMode || 'general',
        wordCount: Number(req.body?.wordCount || 0),
        idempotencyKey: req.body?.idempotencyKey,
      });
      res.json({ success: true, ...created });
    } catch (err: any) {
      handleDetectorError(res, err, 'Failed to create detector job');
    }
  });

  app.get('/api/ai-detector/jobs/:jobId', async (req, res) => {
    try {
      const actor = await resolveDetectorActorStrict(req, res);
      if (!actor) return;
      const job = AIDetectorRepository.getJob(req.params.jobId, actor);
      res.json({ success: true, job });
    } catch (err: any) {
      handleDetectorError(res, err, 'Failed to load detector job');
    }
  });

  app.post('/api/ai-detector/jobs/:jobId/cancel', async (req, res) => {
    try {
      const actor = await resolveDetectorActorStrict(req, res);
      if (!actor) return;
      const job = AIDetectorRepository.cancelJob(req.params.jobId, actor);
      res.json({ success: true, job });
    } catch (err: any) {
      handleDetectorError(res, err, 'Failed to cancel detector job');
    }
  });

  app.post('/api/ai-detector/analyze', express.json({ limit: '15mb' }), async (req, res) => {
    const startTime = performance.now();
    try {
      const actor = await resolveDetectorActorStrict(req, res);
      if (!actor) return;
      const detectorAI = AIDetectorAIService.getInstance();
      const result = await detectorAI.analyzeDocument(req.body || {}, actor);
      const executionTimeMs = parseFloat((performance.now() - startTime).toFixed(2));
      res.setHeader('X-Response-Time-Ms', String(executionTimeMs));
      res.json({ success: true, report: result, ...result });
    } catch (err: any) {
      handleDetectorError(res, err, 'Failed to analyze document writing characteristics');
    }
  });

  app.post('/api/ai-detector/plagiarism-check', express.json({ limit: '10mb' }), async (req, res) => {
    try {
      const actor = await resolveDetectorActorStrict(req, res);
      if (!actor) return;
      const detectorAI = AIDetectorAIService.getInstance();
      const result = await detectorAI.runPlagiarismCheck({
        documentName: String(req.body?.documentName || 'Untitled_Document.txt'),
        text: String(req.body?.text || ''),
        actor,
      });
      res.json({ success: true, result });
    } catch (err: any) {
      handleDetectorError(res, err, 'Similarity check failed');
    }
  });

  app.post('/api/ai-detector/improve-writing', express.json({ limit: '5mb' }), async (req, res) => {
    try {
      const actor = await resolveDetectorActorStrict(req, res);
      if (!actor) return;
      const detectorAI = AIDetectorAIService.getInstance();
      const result = await detectorAI.improveWriting(req.body || {}, actor);
      res.json({ success: true, ...result });
    } catch (err: any) {
      handleDetectorError(res, err, 'Failed to generate writing improvements');
    }
  });

  app.get('/api/ai-detector/reports', async (req, res) => {
    try {
      const actor = await resolveDetectorActorStrict(req, res);
      if (!actor) return;
      const reports = AIDetectorRepository.listUserReports(actor);
      res.json({ success: true, reports });
    } catch (err: any) {
      handleDetectorError(res, err, 'Failed to list detection history');
    }
  });

  app.get('/api/ai-detector/reports/:reportId', async (req, res) => {
    try {
      const actor = await resolveDetectorActorStrict(req, res);
      if (!actor) return;
      const report = AIDetectorRepository.getReportForUser(req.params.reportId, actor);
      res.json({ success: true, report });
    } catch (err: any) {
      handleDetectorError(res, err, 'Failed to load detection report');
    }
  });

  app.delete('/api/ai-detector/reports/:reportId', async (req, res) => {
    try {
      const actor = await resolveDetectorActorStrict(req, res);
      if (!actor) return;
      AIDetectorRepository.deleteReport(req.params.reportId, actor);
      res.json({ success: true });
    } catch (err: any) {
      handleDetectorError(res, err, 'Failed to delete detection report');
    }
  });

  app.get('/api/ai-detector/usage', async (req, res) => {
    try {
      const actor = await resolveDetectorActorStrict(req, res);
      if (!actor) return;
      res.json({ success: true, usage: AIDetectorRepository.getUserUsageSummary(actor) });
    } catch (err: any) {
      handleDetectorError(res, err, 'Failed to load usage summary');
    }
  });

  // ====================================================
  // ADMIN PANEL -> WRITING STUDIO -> AI DETECTOR MANAGEMENT
  // ====================================================
  const ADMIN_DETECTOR_PERMS: AdminPermissionKey[] = [
    'manageWritingStudio',
    'manageAIWritingSettings',
    'manageWritingMembership',
    'viewWritingAnalytics',
    'manageIntegrations',
  ];

  app.get('/api/admin/ai-detector/overview', requireAIPermission(ADMIN_DETECTOR_PERMS), (_req, res) => {
    res.json({
      success: true,
      config: AIDetectorRepository.getConfiguration(),
      providers: AIDetectorRepository.listProviders(),
      analytics: AIDetectorRepository.getAdminAnalytics(),
    });
  });

  app.put(
    '/api/admin/ai-detector/config',
    requireAIPermission(['manageWritingStudio', 'manageAIWritingSettings']),
    express.json(),
    (req, res) => {
      try {
        const actor = (req as any).aiActor;
        const updated = AIDetectorRepository.updateConfiguration(req.body || {}, {
          uid: actor?.uid || 'admin',
          email: actor?.email,
          isAdmin: true,
        });
        res.json({ success: true, config: updated });
      } catch (err: any) {
        handleDetectorError(res, err, 'Failed to save AI Detector configuration');
      }
    }
  );

  app.post(
    '/api/admin/ai-detector/providers',
    requireAIPermission(['manageWritingStudio', 'manageIntegrations']),
    express.json(),
    (req, res) => {
      try {
        const actor = (req as any).aiActor;
        const provider = AIDetectorRepository.upsertProvider(req.body || {}, {
          uid: actor?.uid || 'admin',
          email: actor?.email,
          isAdmin: true,
        });
        res.json({ success: true, provider });
      } catch (err: any) {
        handleDetectorError(res, err, 'Failed to save detector provider');
      }
    }
  );

  app.post(
    '/api/admin/ai-detector/providers/:providerId/test',
    requireAIPermission(['manageWritingStudio', 'manageIntegrations']),
    async (req, res) => {
      try {
        const actor = (req as any).aiActor;
        const provider = AIDetectorRepository.getProvider(req.params.providerId);
        if (!provider) {
          return res.status(404).json({ success: false, error: 'Detector provider not found.' });
        }
        const testRes = await AIDetectorAIService.getInstance().testExternalProviderConnection(provider);
        const updated = AIDetectorRepository.upsertProvider(
          {
            ...provider,
            connectionStatus: testRes.status,
            lastTestedAt: new Date().toISOString(),
            lastErrorMessage: testRes.ok ? null : testRes.message,
          },
          { uid: actor?.uid || 'admin', email: actor?.email, isAdmin: true }
        );
        res.json({ success: true, testResult: testRes, provider: updated });
      } catch (err: any) {
        handleDetectorError(res, err, 'Provider connection test failed');
      }
    }
  );

  app.delete(
    '/api/admin/ai-detector/providers/:providerId',
    requireAIPermission(['manageWritingStudio', 'manageIntegrations']),
    (req, res) => {
      try {
        const actor = (req as any).aiActor;
        AIDetectorRepository.deleteProvider(req.params.providerId, {
          uid: actor?.uid || 'admin',
          email: actor?.email,
          isAdmin: true,
        });
        res.json({ success: true });
      } catch (err: any) {
        handleDetectorError(res, err, 'Failed to delete provider');
      }
    }
  );

  app.put(
    '/api/admin/ai-detector/membership/:planId',
    requireAIPermission(['manageWritingStudio', 'manageWritingMembership']),
    express.json(),
    (req, res) => {
      try {
        const actor = (req as any).aiActor;
        const planId = req.params.planId as 'free' | 'premium' | 'professional';
        const cfg = AIDetectorRepository.getConfiguration();
        const existingTier = cfg.membershipTiers[planId];
        if (!existingTier) {
          return res.status(404).json({ success: false, error: `Plan "${planId}" not found.` });
        }
        const updated = AIDetectorRepository.updateConfiguration(
          {
            membershipTiers: {
              ...cfg.membershipTiers,
              [planId]: { ...existingTier, ...(req.body || {}), planId },
            },
          },
          { uid: actor?.uid || 'admin', email: actor?.email, isAdmin: true }
        );
        res.json({ success: true, config: updated });
      } catch (err: any) {
        handleDetectorError(res, err, 'Failed to update membership detector tier');
      }
    }
  );

  // ====================================================
  // AI PPT, ANIMATION & 3D PRESENTATION STUDIO API
  // ====================================================
  const resolvePresentationActorStrict = async (
    req: express.Request,
    res: express.Response
  ): Promise<{ uid: string; email?: string; isAdmin: boolean } | null> => {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.substring(7).trim();
      const expressSession = AdminSecurityEngine.validateSession(token);
      if (expressSession) {
        return { uid: expressSession.adminId, email: expressSession.username, isAdmin: true };
      }
      const fbUser = await IntegrationConfigService.verifyFirebaseUserToken(token);
      if (fbUser) {
        return { uid: fbUser.uid, email: fbUser.email, isAdmin: fbUser.admin || fbUser.superAdmin };
      }
      res.status(401).json({ success: false, error: 'Invalid or expired authentication token.' });
      return null;
    }
    return resolveUserActor(req);
  };

  const handlePresentationError = (res: express.Response, err: any, fallback: string) => {
    const status =
      err instanceof PresentationAccessError
        ? 403
        : err instanceof PresentationNotFoundError
        ? 404
        : err instanceof PresentationQuotaError
        ? 429
        : err instanceof PresentationValidationError
        ? 400
        : err?.statusCode || 400;
    res.status(status).json({
      success: false,
      error: err?.message || fallback,
      code: err?.name || 'PRESENTATION_ERROR',
    });
  };

  app.get('/api/presentations/bootstrap', async (req, res) => {
    try {
      const actor = await resolvePresentationActorStrict(req, res);
      if (!actor) return;
      const settings = PresentationRepository.getSettings();
      const usage = PresentationRepository.getUserUsageSummary(actor);
      const templates = PresentationRepository.listTemplates(false);
      const models3D = PresentationRepository.list3DModels(actor, false);
      const includeDeleted = req.query.includeDeleted === 'true';
      const presentations = PresentationRepository.listUserPresentations(actor, { includeDeleted });

      // Expose user's own Writing Studio docs, Pharmacy notes, and library papers for instant import
      const writingDocs = WritingStudioService.listDocuments(actor.uid, actor.isAdmin, {
        includeDeleted: false,
      }).map((d) => ({
        id: d.id,
        title: d.title,
        docCategory: d.docCategory,
        wordCount: d.sections?.reduce((acc, s) => acc + (s.wordCount || 0), 0) || d.targetWords || 0,
      }));
      const pharmacyNotes = PharmacyNotesRepository.listNotesForUser(actor)
        .slice(0, 30)
        .map((n) => ({ id: n.id, title: n.title, subjectName: n.subjectName }));
      const researchPapers = (KnowledgeRepository.getPapers({ pageSize: 30 }).items || [])
        .slice(0, 30)
        .map((p) => ({ paperId: p.paperId, title: p.title, journal: p.journal, year: p.publicationYear }));

      res.json({
        success: true,
        actor,
        settings: {
          featureEnabled: settings.featureEnabled,
          allowStaticMode: settings.allowStaticMode,
          allowAnimatedMode: settings.allowAnimatedMode,
          allow3DMode: settings.allow3DMode,
          allowCustom3DUploads: settings.allowCustom3DUploads,
          allowPptxImport: settings.allowPptxImport,
          allowUrlIngestion: settings.allowUrlIngestion,
          allowVideoRecording: settings.allowVideoRecording,
          maxSlidesHardLimit: settings.maxSlidesHardLimit,
          maxUploadFileSizeMb: settings.maxUploadFileSizeMb,
          allowed3DFormats: settings.allowed3DFormats,
          enabledPurposes: settings.enabledPurposes,
          enabledThemes: settings.enabledThemes,
        },
        usage,
        templates,
        models3D,
        presentations,
        sourcesCatalog: { writingDocs, pharmacyNotes, researchPapers },
      });
    } catch (err: any) {
      handlePresentationError(res, err, 'Failed to load Presentation Studio bootstrap');
    }
  });

  app.get('/api/presentations', async (req, res) => {
    try {
      const actor = await resolvePresentationActorStrict(req, res);
      if (!actor) return;
      const presentations = PresentationRepository.listUserPresentations(actor, {
        includeDeleted: req.query.includeDeleted === 'true',
        search: typeof req.query.search === 'string' ? req.query.search : undefined,
        purpose: typeof req.query.purpose === 'string' ? req.query.purpose : undefined,
        sortBy: (req.query.sortBy as any) || 'updatedAt',
      });
      res.json({ success: true, presentations });
    } catch (err: any) {
      handlePresentationError(res, err, 'Failed to list presentations');
    }
  });

  app.get('/api/presentations/share/:token', (req, res) => {
    try {
      const presentation = PresentationRepository.getSharedPresentationByToken(req.params.token);
      res.json({ success: true, presentation });
    } catch (err: any) {
      handlePresentationError(res, err, 'Shared presentation not available');
    }
  });

  app.get('/api/presentations/:id', async (req, res) => {
    try {
      const actor = await resolvePresentationActorStrict(req, res);
      if (!actor) return;
      const presentation = PresentationRepository.getPresentation(req.params.id, actor);
      res.json({ success: true, presentation });
    } catch (err: any) {
      handlePresentationError(res, err, 'Failed to load presentation');
    }
  });

  app.post('/api/presentations', express.json({ limit: '30mb' }), async (req, res) => {
    try {
      const actor = await resolvePresentationActorStrict(req, res);
      if (!actor) return;
      const presentation = PresentationRepository.createOrSavePresentation(
        req.body?.presentation || req.body || {},
        actor,
        req.body?.versionLabel || 'Manual save'
      );
      res.json({ success: true, presentation });
    } catch (err: any) {
      handlePresentationError(res, err, 'Failed to create presentation');
    }
  });

  app.put('/api/presentations/:id', express.json({ limit: '30mb' }), async (req, res) => {
    try {
      const actor = await resolvePresentationActorStrict(req, res);
      if (!actor) return;
      const payload = req.body?.presentation || req.body || {};
      const presentation = PresentationRepository.createOrSavePresentation(
        { ...payload, id: req.params.id },
        actor,
        req.body?.versionLabel || 'Updated slides'
      );
      res.json({ success: true, presentation });
    } catch (err: any) {
      handlePresentationError(res, err, 'Failed to save presentation');
    }
  });

  app.post('/api/presentations/:id/duplicate', async (req, res) => {
    try {
      const actor = await resolvePresentationActorStrict(req, res);
      if (!actor) return;
      const presentation = PresentationRepository.duplicatePresentation(req.params.id, actor);
      res.json({ success: true, presentation });
    } catch (err: any) {
      handlePresentationError(res, err, 'Failed to duplicate presentation');
    }
  });

  app.post('/api/presentations/:id/restore', async (req, res) => {
    try {
      const actor = await resolvePresentationActorStrict(req, res);
      if (!actor) return;
      const presentation = PresentationRepository.restoreDeletedPresentation(req.params.id, actor);
      res.json({ success: true, presentation });
    } catch (err: any) {
      handlePresentationError(res, err, 'Failed to restore presentation');
    }
  });

  app.delete('/api/presentations/:id', async (req, res) => {
    try {
      const actor = await resolvePresentationActorStrict(req, res);
      if (!actor) return;
      const permanent = req.query.permanent === 'true';
      PresentationRepository.softDeletePresentation(req.params.id, actor, permanent);
      res.json({ success: true });
    } catch (err: any) {
      handlePresentationError(res, err, 'Failed to delete presentation');
    }
  });

  app.post('/api/presentations/:id/share', express.json(), async (req, res) => {
    try {
      const actor = await resolvePresentationActorStrict(req, res);
      if (!actor) return;
      const visibility = req.body?.visibility === 'shared' ? 'shared' : 'private';
      const presentation = PresentationRepository.updateShareSettings(req.params.id, visibility, actor);
      res.json({ success: true, presentation });
    } catch (err: any) {
      handlePresentationError(res, err, 'Failed to update share settings');
    }
  });

  app.get('/api/presentations/:id/versions', async (req, res) => {
    try {
      const actor = await resolvePresentationActorStrict(req, res);
      if (!actor) return;
      const versions = PresentationRepository.listVersions(req.params.id, actor);
      res.json({ success: true, versions });
    } catch (err: any) {
      handlePresentationError(res, err, 'Failed to load version history');
    }
  });

  app.post('/api/presentations/:id/versions/restore', express.json(), async (req, res) => {
    try {
      const actor = await resolvePresentationActorStrict(req, res);
      if (!actor) return;
      const presentation = PresentationRepository.restoreVersion(
        req.params.id,
        String(req.body?.versionId || ''),
        actor
      );
      res.json({ success: true, presentation });
    } catch (err: any) {
      handlePresentationError(res, err, 'Failed to restore version');
    }
  });

  app.post('/api/presentations/extract-source', express.json({ limit: '25mb' }), async (req, res) => {
    try {
      const actor = await resolvePresentationActorStrict(req, res);
      if (!actor) return;
      const result = await PresentationAIService.extractSourceMaterial(req.body || {}, actor);
      res.json({ success: true, ...result });
    } catch (err: any) {
      handlePresentationError(res, err, 'Source material extraction failed');
    }
  });

  app.post('/api/presentations/generate', express.json({ limit: '15mb' }), async (req, res) => {
    try {
      const actor = await resolvePresentationActorStrict(req, res);
      if (!actor) return;
      const result = await PresentationAIService.generatePresentationDeck(req.body || {}, actor);
      res.json({ success: true, ...result });
    } catch (err: any) {
      handlePresentationError(res, err, 'AI Presentation generation failed');
    }
  });

  app.post('/api/presentations/ai-slide-action', express.json({ limit: '10mb' }), async (req, res) => {
    try {
      const actor = await resolvePresentationActorStrict(req, res);
      if (!actor) return;
      const result = await PresentationAIService.runAISlideAction(req.body || {}, actor);
      res.json({ success: true, ...result });
    } catch (err: any) {
      handlePresentationError(res, err, 'AI Slide Designer action failed');
    }
  });

  app.post('/api/presentations/quality-check', express.json({ limit: '15mb' }), async (req, res) => {
    try {
      const actor = await resolvePresentationActorStrict(req, res);
      if (!actor) return;
      const deck = req.body?.presentation;
      if (!deck) {
        return res.status(400).json({ success: false, error: 'Presentation payload required.' });
      }
      const report = PresentationAIService.evaluatePresentationQuality(deck);
      res.json({ success: true, report });
    } catch (err: any) {
      handlePresentationError(res, err, 'Quality check failed');
    }
  });

  app.get('/api/presentations/3d-models/list', async (req, res) => {
    try {
      const actor = await resolvePresentationActorStrict(req, res);
      if (!actor) return;
      const models = PresentationRepository.list3DModels(actor, false);
      res.json({ success: true, models });
    } catch (err: any) {
      handlePresentationError(res, err, 'Failed to load 3D models');
    }
  });

  app.post('/api/presentations/3d-models', express.json({ limit: '30mb' }), async (req, res) => {
    try {
      const actor = await resolvePresentationActorStrict(req, res);
      if (!actor) return;
      const model = PresentationRepository.validateAndRegister3DModel(req.body || {}, actor);
      res.json({ success: true, model });
    } catch (err: any) {
      handlePresentationError(res, err, '3D model upload validation failed');
    }
  });

  app.post('/api/presentations/3d-models/explain', express.json(), async (req, res) => {
    try {
      const actor = await resolvePresentationActorStrict(req, res);
      if (!actor) return;
      const result = await PresentationAIService.explain3DComponent(req.body || {}, actor);
      res.json({ success: true, ...result });
    } catch (err: any) {
      handlePresentationError(res, err, 'Failed to explain 3D component');
    }
  });

  app.post('/api/presentations/exports/log', express.json(), async (req, res) => {
    try {
      const actor = await resolvePresentationActorStrict(req, res);
      if (!actor) return;
      const record = PresentationRepository.recordExport({
        presentationId: String(req.body?.presentationId || 'unknown'),
        userId: actor.uid,
        format: req.body?.format || 'pptx',
        slideCount: Number(req.body?.slideCount || 0),
        includedAnimations: Boolean(req.body?.includedAnimations),
        included3DSnapshots: Boolean(req.body?.included3DSnapshots),
        compatibilityNotes: String(req.body?.compatibilityNotes || ''),
      });
      res.json({ success: true, record });
    } catch (err: any) {
      handlePresentationError(res, err, 'Failed to log presentation export');
    }
  });

  // ====================================================
  // ADMIN PANEL -> PPT & SLIDE MAKER MANAGEMENT
  // ====================================================
  const ADMIN_PPT_PERMS: AdminPermissionKey[] = [
    'manageWritingStudio',
    'manageAIWritingSettings',
    'manageWritingMembership',
    'viewWritingAnalytics',
    'manageIntegrations',
    'manageContent',
  ];

  app.get('/api/admin/presentations/overview', requireAIPermission(ADMIN_PPT_PERMS), async (req, res) => {
    const actor = (req as any).aiActor;
    res.json({
      success: true,
      settings: PresentationRepository.getSettings(),
      templates: PresentationRepository.listTemplates(true),
      models3D: PresentationRepository.list3DModels({ uid: actor?.uid || 'admin', isAdmin: true }, true),
      analytics: await PresentationRepository.getAdminOverviewAnalytics(),
    });
  });

  app.put(
    '/api/admin/presentations/settings',
    requireAIPermission(['manageWritingStudio', 'manageAIWritingSettings', 'manageContent']),
    express.json(),
    (req, res) => {
      try {
        const actor = (req as any).aiActor;
        const settings = PresentationRepository.updateSettings(req.body || {}, {
          uid: actor?.uid || 'admin',
          email: actor?.email,
          isAdmin: true,
        });
        res.json({ success: true, settings });
      } catch (err: any) {
        handlePresentationError(res, err, 'Failed to save presentation studio settings');
      }
    }
  );

  app.post(
    '/api/admin/presentations/templates',
    requireAIPermission(['manageWritingStudio', 'manageContent']),
    express.json(),
    (req, res) => {
      try {
        const actor = (req as any).aiActor;
        const template = PresentationRepository.upsertTemplate(req.body || {}, {
          uid: actor?.uid || 'admin',
          email: actor?.email,
          isAdmin: true,
        });
        res.json({ success: true, template });
      } catch (err: any) {
        handlePresentationError(res, err, 'Failed to save presentation template');
      }
    }
  );

  app.delete(
    '/api/admin/presentations/templates/:templateId',
    requireAIPermission(['manageWritingStudio', 'manageContent']),
    (req, res) => {
      try {
        const actor = (req as any).aiActor;
        PresentationRepository.deleteTemplate(req.params.templateId, {
          uid: actor?.uid || 'admin',
          email: actor?.email,
          isAdmin: true,
        });
        res.json({ success: true });
      } catch (err: any) {
        handlePresentationError(res, err, 'Failed to delete presentation template');
      }
    }
  );

  app.put(
    '/api/admin/presentations/3d-models/:modelId',
    requireAIPermission(['manageWritingStudio', 'manageContent', 'manageEquipment']),
    express.json(),
    (req, res) => {
      try {
        const actor = (req as any).aiActor;
        const model = PresentationRepository.update3DModelAdmin(req.params.modelId, req.body || {}, {
          uid: actor?.uid || 'admin',
          email: actor?.email,
          isAdmin: true,
        });
        res.json({ success: true, model });
      } catch (err: any) {
        handlePresentationError(res, err, 'Failed to update 3D model entry');
      }
    }
  );

  // ====================================================
  // RXSCHOLAR 3D PHARMACEUTICAL EQUIPMENT LAB API
  // ====================================================
  const handleLab3DError = (res: express.Response, err: any, fallback: string) => {
    const status =
      err instanceof Lab3DAccessError
        ? 403
        : err instanceof Lab3DNotFoundError
        ? 404
        : err instanceof Lab3DQuotaError
        ? 429
        : err instanceof Lab3DValidationError
        ? 400
        : err?.statusCode || 400;
    res.status(status).json({
      success: false,
      error: err?.message || fallback,
      code: err?.name || 'LAB3D_ERROR',
    });
  };

  app.get('/api/lab3d/bootstrap', async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      const settings = Lab3DRepository.getSettings();
      const equipment = Lab3DRepository.listEquipment({ includeDisabled: Boolean(actor.isAdmin) });
      const materials = Lab3DRepository.listMaterials();
      const progress = Lab3DRepository.getUserProgress(actor.uid);
      const favorites = Lab3DRepository.listUserFavorites(actor.uid);
      res.json({
        success: true,
        actor,
        settings,
        categories: Lab3DRepository.listCategories(),
        equipment,
        materials,
        progress,
        favorites,
      });
    } catch (err: any) {
      handleLab3DError(res, err, 'Failed to load 3D Equipment Lab');
    }
  });

  app.get('/api/lab3d/models/:assetId', (req, res) => {
    try {
      const asset = Lab3DRepository.getModelAsset(req.params.assetId);
      res.setHeader('Content-Type', asset.mimeType);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.send(asset.buffer);
    } catch (err: any) {
      handleLab3DError(res, err, '3D model asset not found');
    }
  });

  app.post('/api/lab3d/progress/view', express.json(), async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      const progress = Lab3DRepository.recordEquipmentView(actor.uid, String(req.body?.equipmentId || ''));
      res.json({ success: true, progress });
    } catch (err: any) {
      handleLab3DError(res, err, 'Failed to record view');
    }
  });

  app.post('/api/lab3d/progress/inspect', express.json(), async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      const progress = Lab3DRepository.recordComponentInspect(
        actor.uid,
        String(req.body?.equipmentId || ''),
        String(req.body?.componentId || '')
      );
      res.json({ success: true, progress });
    } catch (err: any) {
      handleLab3DError(res, err, 'Failed to record component inspection');
    }
  });

  app.post('/api/lab3d/progress/practical', express.json(), async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      const progress = Lab3DRepository.recordPracticalRun(
        actor.uid,
        String(req.body?.practicalId || ''),
        req.body?.apparatusId ? String(req.body.apparatusId) : undefined
      );
      res.json({ success: true, progress });
    } catch (err: any) {
      handleLab3DError(res, err, 'Failed to record practical experiment run');
    }
  });

  app.post('/api/lab3d/progress/quiz', express.json(), async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      const progress = Lab3DRepository.recordQuizResult(
        actor.uid,
        String(req.body?.equipmentId || ''),
        Number(req.body?.score || 0),
        Number(req.body?.total || 1)
      );
      res.json({ success: true, progress });
    } catch (err: any) {
      handleLab3DError(res, err, 'Failed to save quiz score');
    }
  });

  app.post('/api/lab3d/progress/assembly', express.json(), async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      const progress = Lab3DRepository.recordAssemblyComplete(actor.uid, String(req.body?.equipmentId || ''));
      res.json({ success: true, progress });
    } catch (err: any) {
      handleLab3DError(res, err, 'Failed to record assembly pass');
    }
  });

  app.post('/api/lab3d/favorites/toggle', express.json(), async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      const result = Lab3DRepository.toggleFavorite(actor.uid, String(req.body?.equipmentId || ''));
      res.json({ success: true, ...result });
    } catch (err: any) {
      handleLab3DError(res, err, 'Failed to toggle bookmark');
    }
  });

  app.post('/api/lab3d/logs/model-error', express.json(), async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      Lab3DRepository.logModelLoadError(
        actor.uid,
        String(req.body?.equipmentId || 'unknown'),
        String(req.body?.detail || 'Unknown 3D model load error')
      );
      res.json({ success: true });
    } catch (err: any) {
      handleLab3DError(res, err, 'Failed to log error');
    }
  });

  app.post('/api/lab3d/assistant', express.json({ limit: '2mb' }), async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      const result = await Lab3DAIService.answerEquipmentQuestion(req.body || {}, actor);
      res.json({ success: true, ...result });
    } catch (err: any) {
      handleLab3DError(res, err, '3D Lab AI Assistant failed to respond');
    }
  });

  // ADMIN -> 3D LAB MANAGEMENT
  const ADMIN_LAB3D_PERMS: AdminPermissionKey[] = ['manageEquipment', 'manageContent', 'manageAIWritingSettings'];

  app.get('/api/admin/lab3d/overview', requireAIPermission(ADMIN_LAB3D_PERMS), (_req, res) => {
    try {
      res.json({
        success: true,
        equipment: Lab3DRepository.listEquipment({ includeDisabled: true }),
        materials: Lab3DRepository.listMaterials(),
        settings: Lab3DRepository.getSettings(),
        analytics: Lab3DRepository.getAdminAnalytics(),
      });
    } catch (err: any) {
      handleLab3DError(res, err, 'Failed to load 3D Lab admin overview');
    }
  });

  app.post(
    '/api/admin/lab3d/equipment',
    requireAIPermission(['manageEquipment', 'manageContent']),
    express.json({ limit: '10mb' }),
    (req, res) => {
      try {
        const actor = (req as any).aiActor;
        const equipment = Lab3DRepository.upsertEquipment(req.body || {}, {
          uid: actor?.uid || 'admin',
          email: actor?.email,
          isAdmin: true,
        });
        res.json({ success: true, equipment });
      } catch (err: any) {
        handleLab3DError(res, err, 'Failed to save equipment');
      }
    }
  );

  app.put(
    '/api/admin/lab3d/equipment/:id',
    requireAIPermission(['manageEquipment', 'manageContent']),
    express.json({ limit: '10mb' }),
    (req, res) => {
      try {
        const actor = (req as any).aiActor;
        const equipment = Lab3DRepository.upsertEquipment(
          { ...(req.body || {}), id: req.params.id },
          { uid: actor?.uid || 'admin', email: actor?.email, isAdmin: true }
        );
        res.json({ success: true, equipment });
      } catch (err: any) {
        handleLab3DError(res, err, 'Failed to update equipment');
      }
    }
  );

  app.delete(
    '/api/admin/lab3d/equipment/:id',
    requireAIPermission(['manageEquipment', 'manageContent']),
    (req, res) => {
      try {
        const actor = (req as any).aiActor;
        Lab3DRepository.deleteEquipment(req.params.id, {
          uid: actor?.uid || 'admin',
          email: actor?.email,
          isAdmin: true,
        });
        res.json({ success: true });
      } catch (err: any) {
        handleLab3DError(res, err, 'Failed to delete equipment');
      }
    }
  );

  app.post(
    '/api/admin/lab3d/upload-model',
    requireAIPermission(['manageEquipment', 'manageContent']),
    express.json({ limit: '70mb' }),
    (req, res) => {
      try {
        const actor = (req as any).aiActor;
        const uploaded = Lab3DRepository.uploadModelAsset(req.body || {}, {
          uid: actor?.uid || 'admin',
          email: actor?.email,
          isAdmin: true,
        });
        res.json({ success: true, ...uploaded });
      } catch (err: any) {
        handleLab3DError(res, err, '3D model upload validation failed');
      }
    }
  );

  app.put(
    '/api/admin/lab3d/settings',
    requireAIPermission(['manageEquipment', 'manageAIWritingSettings', 'manageContent']),
    express.json(),
    (req, res) => {
      try {
        const actor = (req as any).aiActor;
        const settings = Lab3DRepository.updateSettings(req.body || {}, {
          uid: actor?.uid || 'admin',
          email: actor?.email,
          isAdmin: true,
        });
        res.json({ success: true, settings });
      } catch (err: any) {
        handleLab3DError(res, err, 'Failed to update 3D Lab settings');
      }
    }
  );

  app.post(
    '/api/admin/lab3d/materials',
    requireAIPermission(['manageEquipment', 'manageContent']),
    express.json(),
    (req, res) => {
      try {
        const actor = (req as any).aiActor;
        const material = Lab3DRepository.upsertMaterial(req.body || {}, {
          uid: actor?.uid || 'admin',
          email: actor?.email,
          isAdmin: true,
        });
        res.json({ success: true, material });
      } catch (err: any) {
        handleLab3DError(res, err, 'Failed to save material');
      }
    }
  );

  app.get('/api/admin/lab3d/analytics', requireAIPermission(ADMIN_LAB3D_PERMS), (_req, res) => {
    try {
      res.json({ success: true, analytics: Lab3DRepository.getAdminAnalytics() });
    } catch (err: any) {
      handleLab3DError(res, err, 'Failed to load 3D Lab analytics');
    }
  });

  // ====================================================
  // RXSCHOLAR ADVANCED AI RESEARCH ACADEMY ROUTES
  // ====================================================
  const handleAcademyError = (res: express.Response, err: any, fallback: string) => {
    const status =
      err instanceof AcademyValidationError ||
      err instanceof AcademyAccessError ||
      err instanceof AcademyNotFoundError ||
      err instanceof AcademyQuotaError
        ? err.statusCode
        : 500;
    res.status(status).json({
      success: false,
      error: err?.message || fallback,
      code: err?.name || 'ACADEMY_ERROR',
    });
  };

  app.get('/api/academy/bootstrap', async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      const payload = await ResearchAcademyRepository.getBootstrap(actor);
      res.json({ success: true, ...payload });
    } catch (err: any) {
      handleAcademyError(res, err, 'Failed to load Research Academy');
    }
  });

  app.get('/api/academy/courses/:courseId', async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      const course = ResearchAcademyRepository.getCourse(req.params.courseId, {
        includeUnpublished: Boolean(actor.isAdmin),
      });
      res.json({ success: true, course });
    } catch (err: any) {
      handleAcademyError(res, err, 'Failed to load course details');
    }
  });

  app.post('/api/academy/enroll', express.json(), async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      const enrollments = await ResearchAcademyRepository.enrollCourse(
        actor,
        String(req.body?.courseId || '')
      );
      res.json({ success: true, enrollments });
    } catch (err: any) {
      handleAcademyError(res, err, 'Failed to enroll in course');
    }
  });

  app.post('/api/academy/progress', express.json(), async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      const progress = ResearchAcademyRepository.recordLessonActivity(actor, {
        courseId: String(req.body?.courseId || ''),
        lessonId: req.body?.lessonId ? String(req.body.lessonId) : undefined,
        markComplete: req.body?.markComplete,
        completed: req.body?.completed,
        studyMinutesDelta:
          typeof req.body?.studyMinutesDelta === 'number' ? req.body.studyMinutesDelta : undefined,
        projectTrackId: req.body?.projectTrackId ? String(req.body.projectTrackId) : undefined,
      });
      res.json({ success: true, progress });
    } catch (err: any) {
      handleAcademyError(res, err, 'Failed to update learning progress');
    }
  });

  app.post('/api/academy/bookmarks/toggle', express.json(), async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      const result = ResearchAcademyRepository.toggleBookmark(actor, req.body || {});
      res.json({ success: true, ...result });
    } catch (err: any) {
      handleAcademyError(res, err, 'Failed to toggle bookmark');
    }
  });

  app.post('/api/academy/notes', express.json(), async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      const notes = ResearchAcademyRepository.saveLessonNote(actor, req.body || {});
      res.json({ success: true, notes });
    } catch (err: any) {
      handleAcademyError(res, err, 'Failed to save lesson notes');
    }
  });

  app.post('/api/academy/roadmaps', express.json(), async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      const roadmaps = ResearchAcademyRepository.saveRoadmap(actor, req.body || {});
      res.json({ success: true, roadmaps });
    } catch (err: any) {
      handleAcademyError(res, err, 'Failed to save research roadmap');
    }
  });

  app.delete('/api/academy/roadmaps/:roadmapId', async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      const roadmaps = ResearchAcademyRepository.deleteRoadmap(actor, req.params.roadmapId);
      res.json({ success: true, roadmaps });
    } catch (err: any) {
      handleAcademyError(res, err, 'Failed to delete research roadmap');
    }
  });

  app.post('/api/academy/assessments/submit', express.json(), async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      const result = ResearchAcademyRepository.submitAssessment(actor, req.body || {});
      res.json({ success: true, ...result });
    } catch (err: any) {
      handleAcademyError(res, err, 'Failed to grade assessment');
    }
  });

  app.post('/api/academy/certificates/issue', express.json(), async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      const certificate = ResearchAcademyRepository.issueCertificate(actor, req.body || {});
      res.json({ success: true, certificate });
    } catch (err: any) {
      handleAcademyError(res, err, 'Certificate requirements not met');
    }
  });

  // Public Certificate Verification Lookup Endpoint
  app.get('/api/academy/certificates/verify/:certificateId', (req, res) => {
    try {
      const certificate = ResearchAcademyRepository.verifyCertificate(req.params.certificateId);
      res.json({ success: true, verified: certificate.status === 'valid', certificate });
    } catch (err: any) {
      handleAcademyError(res, err, 'Certificate verification lookup failed');
    }
  });

  app.get('/api/academy/analytics/export', async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      const summary = ResearchAcademyRepository.exportUserProgressSummary(actor);
      res.json({ success: true, ...summary });
    } catch (err: any) {
      handleAcademyError(res, err, 'Failed to export progress report');
    }
  });

  app.post('/api/academy/mentor', express.json({ limit: '2mb' }), async (req, res) => {
    try {
      const actor = await resolveUserActor(req);
      const response = await ResearchAcademyAIService.answerMentorQuestion(req.body || {}, actor);
      res.json({ success: true, ...response });
    } catch (err: any) {
      handleAcademyError(res, err, 'AI Research Mentor failed to respond');
    }
  });

  // ADMIN -> RESEARCH ACADEMY MANAGEMENT
  const ADMIN_ACADEMY_PERMS: AdminPermissionKey[] = [
    'manageAcademyContent',
    'manageAcademySettings',
    'viewAcademyAnalytics',
    'manageResearch',
    'manageContent',
  ];

  app.get('/api/admin/academy/overview', requireAIPermission(ADMIN_ACADEMY_PERMS), (_req, res) => {
    try {
      res.json({ success: true, ...ResearchAcademyRepository.getAdminOverview() });
    } catch (err: any) {
      handleAcademyError(res, err, 'Failed to load Research Academy admin overview');
    }
  });

  app.post(
    '/api/admin/academy/courses',
    requireAIPermission(['manageAcademyContent', 'manageResearch', 'manageContent']),
    express.json({ limit: '5mb' }),
    (req, res) => {
      try {
        const actor = (req as any).aiActor;
        const course = ResearchAcademyRepository.upsertCourse(req.body || {}, {
          uid: actor?.uid || 'admin',
          email: actor?.email,
          isAdmin: true,
        });
        res.json({ success: true, course });
      } catch (err: any) {
        handleAcademyError(res, err, 'Failed to save academy course');
      }
    }
  );

  app.delete(
    '/api/admin/academy/courses/:courseId',
    requireAIPermission(['manageAcademyContent', 'manageResearch', 'manageContent']),
    (req, res) => {
      try {
        const actor = (req as any).aiActor;
        ResearchAcademyRepository.deleteCourse(req.params.courseId, {
          uid: actor?.uid || 'admin',
          email: actor?.email,
          isAdmin: true,
        });
        res.json({ success: true });
      } catch (err: any) {
        handleAcademyError(res, err, 'Failed to delete academy course');
      }
    }
  );

  app.post(
    '/api/admin/academy/resources',
    requireAIPermission(['manageAcademyContent', 'manageResearch', 'manageContent']),
    express.json({ limit: '2mb' }),
    (req, res) => {
      try {
        const actor = (req as any).aiActor;
        const resource = ResearchAcademyRepository.upsertResource(req.body || {}, {
          uid: actor?.uid || 'admin',
          email: actor?.email,
          isAdmin: true,
        });
        res.json({ success: true, resource });
      } catch (err: any) {
        handleAcademyError(res, err, 'Failed to save academy resource');
      }
    }
  );

  app.put(
    '/api/admin/academy/settings',
    requireAIPermission(['manageAcademySettings', 'manageSystemSettings', 'manageAIModels']),
    express.json(),
    (req, res) => {
      try {
        const actor = (req as any).aiActor;
        const settings = ResearchAcademyRepository.updateSettings(req.body || {}, {
          uid: actor?.uid || 'admin',
          email: actor?.email,
          isAdmin: true,
        });
        res.json({ success: true, settings });
      } catch (err: any) {
        handleAcademyError(res, err, 'Failed to update Research Academy settings');
      }
    }
  );

  app.post(
    '/api/admin/academy/ai-generate',
    requireAIPermission(['manageAcademyContent', 'manageGeneratedContent', 'manageResearch']),
    express.json(),
    async (req, res) => {
      try {
        const actor = (req as any).aiActor;
        const draft = await ResearchAcademyAIService.generateAdminDraft(req.body || {}, {
          uid: actor?.uid || 'admin',
          email: actor?.email,
          isAdmin: true,
        });
        res.json({ success: true, draft });
      } catch (err: any) {
        handleAcademyError(res, err, 'AI draft generation failed');
      }
    }
  );

  app.post(
    '/api/admin/academy/ai-drafts/:draftId/review',
    requireAIPermission(['manageAcademyContent', 'approveAIContent', 'manageResearch']),
    express.json(),
    (req, res) => {
      try {
        const actor = (req as any).aiActor;
        const decision = req.body?.decision === 'rejected' ? 'rejected' : 'approved';
        const draft = ResearchAcademyRepository.reviewAIDraft(req.params.draftId, decision, {
          uid: actor?.uid || 'admin',
          email: actor?.email,
          isAdmin: true,
        });
        res.json({ success: true, draft });
      } catch (err: any) {
        handleAcademyError(res, err, 'Failed to review AI draft');
      }
    }
  );

  // Real server-side enforcement for Master Admin feature toggles & maintenance mode
  const apiFeatureGates: Array<{ prefix: string; featureId: string }> = [
    { prefix: '/api/discovery-ai', featureId: 'discoveryAi' },
    { prefix: '/api/pharmacy-notes', featureId: 'aiPharmacyNotes' },
    { prefix: '/api/ai-detector', featureId: 'aiDetector' },
    { prefix: '/api/writing-studio', featureId: 'aiWritingStudio' },
    { prefix: '/api/presentations', featureId: 'pptStudio' },
    { prefix: '/api/lab3d', featureId: 'lab3D' },
    { prefix: '/api/research-drug-lab', featureId: 'researchLab' },
    { prefix: '/api/pv-center', featureId: 'pharmacovigilance' },
    { prefix: '/api/industrial-pharmacy', featureId: 'industrialPharmacy' },
    { prefix: '/api/pharma-lab', featureId: 'pharmaLab' },
    { prefix: '/api/hplc-sst', featureId: 'pharmaLab' },
    { prefix: '/api/pharma-news', featureId: 'pharmaNews' },
    { prefix: '/api/literature', featureId: 'literatureCenter' },
    { prefix: '/api/ddi', featureId: 'ddiAnalyzer' },
  ];
  for (const gate of apiFeatureGates) {
    app.use(gate.prefix, (req, res, next) => {
      // Allow read-only status probes for health checks
      if (req.path === '/tools/status' || req.path === '/status') return next();
      const check = MasterAdminRepository.checkFeatureAccess(gate.featureId);
      if (!check.allowed) {
        return res.status(check.status || 403).json({
          success: false,
          code: check.status === 503 ? 'FEATURE_MAINTENANCE' : 'FEATURE_DISABLED',
          error: check.reason || 'This module is currently unavailable.',
        });
      }
      next();
    });
  }

  registerResearchDrugLabRoutes(app, resolveUserActor, requireAIPermission);
  registerPvCenterRoutes(app, resolveUserActor, requireAIPermission);
  registerIndustrialPharmacyRoutes(app, resolveUserActor, requireAIPermission);
  registerPharmaLabRoutes(app, resolveUserActor, requireAIPermission);
  registerHplcSstRoutes(app, resolveUserActor, requireAIPermission);
  registerChromatogramRoutes(app, resolveUserActor, requireAIPermission);
  registerGcHptlcRoutes(app, resolveUserActor, requireAIPermission);
  registerDissolutionRoutes(app, resolveUserActor, requireAIPermission);
  registerPharmaSuiteRoutes(app, resolveUserActor, requireAIPermission);
  registerPharmaNewsRoutes(app, resolveUserActor, requireAIPermission);
  registerLiteratureCenterRoutes(app, resolveUserActor, requireAIPermission);
  registerDiscoveryAiRoutes(app, resolveUserActor, requireAIPermission);
  registerMasterAdminRoutes(app, requireAIPermission);

  // ----------------------------------------------------
  // VITE MIDDLEWARE (DEV) & STATIC FILES (PROD)
  // ----------------------------------------------------
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    ResearchScheduler.start();
    console.log(`RxScholar Full-Stack Server running on http://0.0.0.0:${PORT}`);
  });
}

process.on('unhandledRejection', (reason) => {
  console.warn('Unhandled async rejection in RxScholar server (non-fatal):', reason);
});

process.on('uncaughtException', (err) => {
  console.error('Uncaught server exception:', err);
});

startServer().catch((err) => {
  console.error('Fatal Server Boot Error:', err);
  process.exit(1);
});
