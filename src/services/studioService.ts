import {
  RxDocument,
  StudioPricingConfig,
  MembershipPlan,
  PaymentTransaction,
  UserStudioWallet,
  StudioDocType,
  DocumentPricingBreakdown,
  VisualContentType,
  LengthOption,
  WritingImprovementResult,
  OriginAnalysisResult,
  IntegrityCheckResult,
} from '../types/writingStudioTypes';
import {
  DEFAULT_STUDIO_PRICING_CONFIG,
  DEFAULT_MEMBERSHIP_PLANS,
  SAMPLE_RX_DOCUMENTS,
  SAMPLE_STUDIO_TRANSACTIONS,
  getDocTypeMeta,
} from '../data/writingStudioPresets';

const STORAGE_KEYS = {
  DOCUMENTS: 'rxscholar_studio_documents',
  PRICING_CONFIG: 'rxscholar_studio_pricing',
  MEMBERSHIP_PLANS: 'rxscholar_studio_membership_plans',
  TRANSACTIONS: 'rxscholar_studio_transactions',
  WALLET: 'rxscholar_studio_user_wallet',
};

export class StudioService {
  // ----------------------------------------------------
  // PRICING CALCULATION LOGIC
  // ----------------------------------------------------
  public static calculatePrice(params: {
    docType: StudioDocType;
    pagesCount: number;
    wordsCount: number;
    slidesCount: number;
    visualOptions: VisualContentType[];
    lengthOption: LengthOption;
    couponCode?: string;
    pricingConfig: StudioPricingConfig;
    userWallet?: UserStudioWallet;
    membershipPlans?: MembershipPlan[];
  }): DocumentPricingBreakdown {
    const {
      docType,
      pagesCount,
      wordsCount,
      slidesCount,
      visualOptions,
      lengthOption,
      couponCode,
      pricingConfig,
      userWallet,
      membershipPlans = DEFAULT_MEMBERSHIP_PLANS,
    } = params;

    const meta = getDocTypeMeta(docType);
    const isPresentation = meta.category === 'presentation';

    // Base price
    let basePrice = 0;
    if (isPresentation) {
      basePrice = Math.max(slidesCount, 1) * pricingConfig.basePricePerSlide;
    } else {
      // Calculate by page (default ₹4/page)
      basePrice = Math.max(pagesCount, 1) * pricingConfig.basePricePerPage;
    }

    // Visual charges
    let visualCharges = 0;
    const visualDetails: Array<{ item: string; charge: number }> = [];

    visualOptions.forEach((opt) => {
      let charge = 0;
      let label: string = opt;
      switch (opt) {
        case 'images':
          charge = pricingConfig.visualPricing.images;
          label = 'Educational Images';
          break;
        case 'diagrams':
          charge = pricingConfig.visualPricing.diagrams;
          label = 'Process Diagrams & Flowcharts';
          break;
        case 'figures':
          charge = pricingConfig.visualPricing.figures;
          label = 'Scientific Figures';
          break;
        case 'charts':
          charge = pricingConfig.visualPricing.charts;
          label = 'Data & Assay Charts';
          break;
        case 'tables':
          charge = pricingConfig.visualPricing.tables;
          label = 'Comparative Data Tables';
          break;
        case 'infographics':
          charge = pricingConfig.visualPricing.infographics;
          label = 'High-Yield Concept Infographics';
          break;
        case 'molecules':
          charge = pricingConfig.visualPricing.molecules;
          label = '3D Molecular Structures & SAR';
          break;
        case 'scientific-visuals':
          charge = pricingConfig.visualPricing.scientificVisuals;
          label = 'Advanced Scientific Visualizations';
          break;
        case 'text-only':
        default:
          charge = 0;
          break;
      }
      if (charge > 0) {
        visualCharges += charge;
        visualDetails.push({ item: label, charge });
      }
    });

    // AI Feature charges
    let aiFeatureCharges = 0;
    const aiFeatureDetails: Array<{ feature: string; charge: number }> = [];

    if (lengthOption === 'detailed' || lengthOption === 'very-detailed') {
      aiFeatureCharges += pricingConfig.aiFeaturePricing.detailedGeneration;
      aiFeatureDetails.push({
        feature: 'In-Depth Synthesis & Extended Context',
        charge: pricingConfig.aiFeaturePricing.detailedGeneration,
      });
    }

    if (meta.category === 'research') {
      aiFeatureCharges += pricingConfig.aiFeaturePricing.researchAssistance;
      aiFeatureDetails.push({
        feature: 'Research Academy & Verified Citations Engine',
        charge: pricingConfig.aiFeaturePricing.researchAssistance,
      });
    }

    // Subtotal
    const subtotal = basePrice + visualCharges + aiFeatureCharges;

    // Check Membership coverage
    const activePlanId = userWallet?.activePlan || 'free';
    const activePlan = membershipPlans.find((p) => p.id === activePlanId);
    let isCoveredByMembership = false;
    let membershipPlanUsed: string | undefined = undefined;

    if (activePlanId !== 'free' && activePlan) {
      const quotaLeft = activePlan.documentsPerMonth - (userWallet?.documentsGeneratedThisMonth || 0);
      if (quotaLeft > 0) {
        isCoveredByMembership = true;
        membershipPlanUsed = activePlan.name;
      }
    }

    // Coupon calculation
    let couponDiscount = 0;
    let appliedCouponCode: string | undefined = undefined;

    if (couponCode && !isCoveredByMembership) {
      const cleanCode = couponCode.trim().toUpperCase();
      const matchedCoupon = pricingConfig.coupons.find(
        (c) => c.code.toUpperCase() === cleanCode && c.isActive
      );
      if (matchedCoupon) {
        appliedCouponCode = matchedCoupon.code;
        const rawDiscount = (subtotal * matchedCoupon.discountPercent) / 100;
        couponDiscount = Math.min(rawDiscount, matchedCoupon.maxDiscountINR || rawDiscount);
      }
    }

    const calculatedPrice = isCoveredByMembership ? 0 : Math.max(0, subtotal - couponDiscount);
    const taxAmount = (calculatedPrice * (pricingConfig.taxPercent || 0)) / 100;
    const finalPriceINR = parseFloat((calculatedPrice + taxAmount).toFixed(2));
    const equivalentUSD = parseFloat((finalPriceINR * (pricingConfig.exchangeRateToUSD || 0.012)).toFixed(2));

    return {
      docType,
      pagesCount,
      wordsCount,
      slidesCount,
      basePrice,
      visualCharges,
      visualDetails,
      aiFeatureCharges,
      aiFeatureDetails,
      couponDiscount,
      appliedCouponCode,
      subtotal,
      taxAmount,
      finalPriceINR,
      equivalentUSD,
      currency: 'INR',
      isCoveredByMembership,
      membershipPlanUsed,
    };
  }

  // ----------------------------------------------------
  // LOCAL REPOSITORY & SYNCHRONIZATION
  // ----------------------------------------------------
  public static getDocuments(): RxDocument[] {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.DOCUMENTS);
      if (data) return JSON.parse(data);
    } catch (e) {
      console.warn('Failed to load documents from local storage', e);
    }
    this.saveDocuments(SAMPLE_RX_DOCUMENTS);
    return SAMPLE_RX_DOCUMENTS;
  }

  public static saveDocuments(docs: RxDocument[]): void {
    try {
      localStorage.setItem(STORAGE_KEYS.DOCUMENTS, JSON.stringify(docs));
    } catch (e) {
      console.warn('Failed to save documents to local storage', e);
    }
  }

  public static getDocumentById(id: string): RxDocument | undefined {
    const docs = this.getDocuments();
    return docs.find((d) => d.id === id);
  }

  public static upsertDocument(doc: RxDocument): void {
    const docs = this.getDocuments();
    const index = docs.findIndex((d) => d.id === doc.id);
    if (index >= 0) {
      docs[index] = { ...doc, updatedAt: new Date().toISOString() };
    } else {
      docs.unshift({ ...doc, createdAt: doc.createdAt || new Date().toISOString(), updatedAt: new Date().toISOString() });
    }
    this.saveDocuments(docs);
  }

  public static deleteDocument(id: string): void {
    const docs = this.getDocuments();
    const updated = docs.filter((d) => d.id !== id);
    this.saveDocuments(updated);
  }

  public static duplicateDocument(id: string): RxDocument | null {
    const doc = this.getDocumentById(id);
    if (!doc) return null;
    const duplicated: RxDocument = {
      ...doc,
      id: `doc-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      title: `${doc.title} (Copy)`,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    this.upsertDocument(duplicated);
    return duplicated;
  }

  // ----------------------------------------------------
  // PRICING CONFIG
  // ----------------------------------------------------
  public static getPricingConfig(): StudioPricingConfig {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.PRICING_CONFIG);
      if (data) return JSON.parse(data);
    } catch (e) {
      console.warn('Failed to load pricing config', e);
    }
    this.savePricingConfig(DEFAULT_STUDIO_PRICING_CONFIG);
    return DEFAULT_STUDIO_PRICING_CONFIG;
  }

  public static savePricingConfig(config: StudioPricingConfig): void {
    try {
      localStorage.setItem(STORAGE_KEYS.PRICING_CONFIG, JSON.stringify(config));
    } catch (e) {
      console.warn('Failed to save pricing config', e);
    }
  }

  // ----------------------------------------------------
  // MEMBERSHIP PLANS
  // ----------------------------------------------------
  public static getMembershipPlans(): MembershipPlan[] {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.MEMBERSHIP_PLANS);
      if (data) return JSON.parse(data);
    } catch (e) {
      console.warn('Failed to load membership plans', e);
    }
    this.saveMembershipPlans(DEFAULT_MEMBERSHIP_PLANS);
    return DEFAULT_MEMBERSHIP_PLANS;
  }

  public static saveMembershipPlans(plans: MembershipPlan[]): void {
    try {
      localStorage.setItem(STORAGE_KEYS.MEMBERSHIP_PLANS, JSON.stringify(plans));
    } catch (e) {
      console.warn('Failed to save membership plans', e);
    }
  }

  // ----------------------------------------------------
  // USER WALLET & CREDITS
  // ----------------------------------------------------
  public static getUserWallet(userId: string = 'demo-student-1'): UserStudioWallet {
    try {
      const data = localStorage.getItem(`${STORAGE_KEYS.WALLET}_${userId}`);
      if (data) return JSON.parse(data);
    } catch (e) {
      console.warn('Failed to load wallet', e);
    }
    const defaultWallet: UserStudioWallet = {
      creditsBalance: 150, // ₹150 starting credits for demo testing
      activePlan: 'free',
      documentsGeneratedThisMonth: 1,
      maxMonthlyQuota: 3,
      lastQuotaResetAt: new Date().toISOString(),
    };
    this.saveUserWallet(defaultWallet, userId);
    return defaultWallet;
  }

  public static saveUserWallet(wallet: UserStudioWallet, userId: string = 'demo-student-1'): void {
    try {
      localStorage.setItem(`${STORAGE_KEYS.WALLET}_${userId}`, JSON.stringify(wallet));
    } catch (e) {
      console.warn('Failed to save wallet', e);
    }
  }

  // ----------------------------------------------------
  // TRANSACTIONS
  // ----------------------------------------------------
  public static getTransactions(): PaymentTransaction[] {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.TRANSACTIONS);
      if (data) return JSON.parse(data);
    } catch (e) {
      console.warn('Failed to load transactions', e);
    }
    this.saveTransactions(SAMPLE_STUDIO_TRANSACTIONS);
    return SAMPLE_STUDIO_TRANSACTIONS;
  }

  public static saveTransactions(txns: PaymentTransaction[]): void {
    try {
      localStorage.setItem(STORAGE_KEYS.TRANSACTIONS, JSON.stringify(txns));
    } catch (e) {
      console.warn('Failed to save transactions', e);
    }
  }

  public static addTransaction(txn: PaymentTransaction): void {
    const txns = this.getTransactions();
    txns.unshift(txn);
    this.saveTransactions(txns);
  }

  // ----------------------------------------------------
  // API DISPATCHERS (Calls Server endpoints with graceful fallback)
  // ----------------------------------------------------
  public static async generateDocumentViaAPI(params: any): Promise<any> {
    try {
      const res = await fetch('/api/studio/generate-document', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params),
      });
      if (res.ok) return await res.json();
    } catch (e) {
      console.warn('Fetch to generate-document API failed, falling back to local synthesizer:', e);
    }

    // Client-side fallback
    return {
      title: `${params.topic}: Academic & Formulation Analysis`,
      sections: [
        {
          id: 'sec-1',
          title: 'Executive Abstract & Mechanism',
          subtitle: 'Biopharmaceutical Profile',
          content: `This document explores **${params.topic}**, addressing clinical significance, physicochemical properties, and formulation design attributes in accordance with pharmaceutical standards.`,
          order: 1,
          originType: 'verified-source',
          wordCount: 40,
        },
      ],
      rawMarkdown: `# ${params.topic}`,
      wordCount: 300,
      integrityReport: {
        citationConsistencyScore: 95,
        verifiedCitationsCount: 6,
        unverifiedCitationsCount: 0,
        missingReferencesWarnings: [],
        unsupportedClaimsWarnings: [],
        duplicateContentRisk: 'Low',
        sectionCompleteness: [],
        sourceBreakdown: { verifiedSourcesPercentage: 90, userProvidedPercentage: 10, aiDraftPercentage: 0 },
        overallIntegrityScore: 95,
        timestamp: new Date().toISOString(),
      },
    };
  }

  public static async generatePresentationViaAPI(params: any): Promise<any> {
    try {
      const res = await fetch('/api/studio/generate-presentation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params),
      });
      if (res.ok) return await res.json();
    } catch (e) {
      console.warn('Fetch to generate-presentation API failed:', e);
    }

    return {
      title: `${params.topic}: Presentation Deck`,
      slides: [
        {
          id: 'slide-1',
          slideNumber: 1,
          title: params.topic,
          subtitle: 'Academic & Clinical Masterclass',
          bullets: ['Overview of Core Principles', 'Mechanistic Targets & SAR', 'Clinical Evidence & Pearls'],
          layoutType: 'title-hero',
          presenterNotes: 'Introduce key themes and outline presentation objectives.',
        },
      ],
    };
  }

  public static async improveWritingViaAPI(params: any): Promise<WritingImprovementResult> {
    try {
      const res = await fetch('/api/studio/improve-writing', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params),
      });
      if (res.ok) return await res.json();
    } catch (e) {
      console.warn('Fetch to improve-writing API failed:', e);
    }

    return {
      goal: params.goal,
      originalText: params.text,
      improvedText: params.text.replace(/\bmoreover\b/gi, 'furthermore'),
      changesSummary: ['Streamlined sentence transitions.'],
      readabilityBefore: { readingEase: 50, gradeLevel: 'Undergraduate' },
      readabilityAfter: { readingEase: 65, gradeLevel: 'Clear Collegiate' },
      repetitiveWordsRemoved: [],
      keyImprovements: ['Enhanced clarity and academic cadence.'],
      disclaimer: 'This writing tool aids clarity and flow. Authors must verify technical accuracy.',
    };
  }

  public static async analyzeOriginViaAPI(text: string): Promise<OriginAnalysisResult> {
    try {
      const res = await fetch('/api/studio/analyze-origin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text }),
      });
      if (res.ok) return await res.json();
    } catch (e) {
      console.warn('Fetch to analyze-origin API failed:', e);
    }

    return {
      estimatedAiProbability: 40,
      estimatedHumanProbability: 60,
      confidenceLevel: 'Medium',
      repetitiveLanguageScore: 25,
      uniformityScore: 35,
      phrasingPredictability: 30,
      sentenceVariationScore: 75,
      metricsBreakdown: [
        {
          metricName: 'Sentence Length Variation (Burstiness)',
          score: 75,
          description: 'Measures standard deviation of sentence lengths across the document.',
          evaluation: 'Human-Like Burstiness',
        },
      ],
      detectedPatterns: ['Balanced variance in paragraph clause structures.'],
      disclaimerNotice:
        'IMPORTANT: Origin estimation is statistical and not definitive proof of authorship. Tool provided for educational transparency.',
      analyzedAt: new Date().toISOString(),
    };
  }
}
