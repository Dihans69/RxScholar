export interface SystemSettings {
  // 1. Module Feature Flags (Can toggle any module on/off)
  features: {
    lab3D: boolean;
    aiPharmacyNotes: boolean;
    aiWritingStudio: boolean;
    aiDetector: boolean;
    pptStudio: boolean;
    ddiAnalyzer: boolean;
    chemicalStructures: boolean;
    pharmacovigilance: boolean;
    industrialPharmacy: boolean;
    examPrep: boolean;
    pharmaFeed: boolean;
    qaForum: boolean;
    flashcards: boolean;
    careerCenter: boolean;
    researchLab: boolean;
    compendialGlossary: boolean;
    drugMonographs: boolean;
    medicinesDatabase: boolean;
    compoundsDatabase: boolean;
  };

  // 2. Gamification & Monetization Controls (Play with Money, Daily Rewards)
  gamification: {
    playWithMoneyEnabled: boolean; // Toggle cash tournament quizzes / betting mode
    playWithMoneyMinEntry: number; // Minimum stake/entry
    playWithMoneyMaxEntry: number; // Maximum stake/entry
    dailyRewards: number[]; // Day 1 to Day 7 coin/credit amounts
    streakBonusMultiplier: number; // E.g. 1.5x multiplier for 7-day streak
    spinWheelEnabled: boolean;
    leaderboardPrizesEnabled: boolean;
  };

  // 3. Payment Gateway System Settings
  paymentSettings: {
    activeGateway: 'stripe' | 'razorpay' | 'both';
    currency: 'USD' | 'INR' | 'EUR' | 'GBP';
    testMode: boolean; // Sandbox vs Live
    platformFeePercentage: number;
    minimumDeposit: number;
    maximumDeposit: number;
    autoRefundOnDispute: boolean;
    payoutsEnabled: boolean;
  };

  // 4. Global UI & Experience Controls
  uiControls: {
    showSearchGrounding: boolean;
    showPharmacopoeiaBadges: boolean;
    allowStudentNotesPdfExport: boolean;
    allowBookmarksReorder: boolean;
    showLiveResearchTicker: boolean;
    enableDarkThemeToggle: boolean;
  };

  // 5. 3D Laboratory Deep Controls
  lab3DConfig: {
    defaultVisualizationMode: 'realistic' | 'material' | 'exploded' | 'xray' | 'schematic' | 'process';
    forceMaterialView: boolean;
    materialDisclaimerVisible: boolean;
    materialDisclaimerText: string;
    materialPaletteStyle: 'standard' | 'high-contrast' | 'vibrant';
    autoRotateDefault: boolean;
    rotationSpeed: number; // 0.1 to 3.0
    explodedOffsetMultiplier: number; // 0.5 to 2.5
    shadowsEnabled: boolean;
    componentHoverInspectionEnabled: boolean;
    sanitaryEmissiveHighlight: boolean;
    activeLabModelId: string;
  };

  // 6. Global Broadcast & Emergency Alert
  broadcast: {
    active: boolean;
    message: string;
    level: 'info' | 'success' | 'warning' | 'critical';
    dismissible: boolean;
    publishedAt?: string;
  };

  // 7. Platform System State
  systemState: {
    maintenanceMode: boolean;
    maintenanceMessage: string;
    readOnlyMode: boolean;
    quickDevAdminBypass: boolean;
    compactDensityMode: boolean;
  };

  // 8. AI & Detection Engine Controls
  aiEngineConfig: {
    mode: 'gemini-live' | 'hybrid' | 'deterministic-mock';
    temperature: number; // 0.0 to 1.0
    detectorSensitivity: 'lenient' | 'balanced' | 'strict';
    bypassStudioPaywall: boolean;
    maxNotesPerSession: number;
  };
}

const STORAGE_KEY = 'rxscholar_system_control_settings_v1';

export const DEFAULT_SYSTEM_SETTINGS: SystemSettings = {
  features: {
    lab3D: true,
    aiPharmacyNotes: true,
    aiWritingStudio: true,
    aiDetector: true,
    pptStudio: true,
    ddiAnalyzer: true,
    chemicalStructures: true,
    pharmacovigilance: true,
    industrialPharmacy: true,
    examPrep: true,
    pharmaFeed: true,
    qaForum: true,
    flashcards: true,
    careerCenter: true,
    researchLab: true,
    compendialGlossary: true,
    drugMonographs: true,
    medicinesDatabase: true,
    compoundsDatabase: true,
  },
  gamification: {
    playWithMoneyEnabled: false,
    playWithMoneyMinEntry: 5,
    playWithMoneyMaxEntry: 50,
    dailyRewards: [50, 100, 150, 200, 300, 500, 1000],
    streakBonusMultiplier: 1.5,
    spinWheelEnabled: true,
    leaderboardPrizesEnabled: true,
  },
  paymentSettings: {
    activeGateway: 'stripe',
    currency: 'USD',
    testMode: true,
    platformFeePercentage: 2.5,
    minimumDeposit: 10,
    maximumDeposit: 500,
    autoRefundOnDispute: true,
    payoutsEnabled: true,
  },
  uiControls: {
    showSearchGrounding: true,
    showPharmacopoeiaBadges: true,
    allowStudentNotesPdfExport: true,
    allowBookmarksReorder: true,
    showLiveResearchTicker: true,
    enableDarkThemeToggle: true,
  },
  lab3DConfig: {
    defaultVisualizationMode: 'realistic',
    forceMaterialView: false,
    materialDisclaimerVisible: true,
    materialDisclaimerText:
      'Typical/representative material — verify against specific manufacturer model.',
    materialPaletteStyle: 'standard',
    autoRotateDefault: false,
    rotationSpeed: 1.0,
    explodedOffsetMultiplier: 1.0,
    shadowsEnabled: true,
    componentHoverInspectionEnabled: true,
    sanitaryEmissiveHighlight: true,
    activeLabModelId: 'single-punch-press',
  },
  broadcast: {
    active: false,
    message: 'Welcome to RxScholar. All clinical databases and 3D simulation modules are operating nominally.',
    level: 'info',
    dismissible: true,
  },
  systemState: {
    maintenanceMode: false,
    maintenanceMessage: 'RxScholar is currently undergoing scheduled compendial database synchronization. Please check back shortly.',
    readOnlyMode: false,
    quickDevAdminBypass: true,
    compactDensityMode: false,
  },
  aiEngineConfig: {
    mode: 'hybrid',
    temperature: 0.7,
    detectorSensitivity: 'balanced',
    bypassStudioPaywall: true,
    maxNotesPerSession: 50,
  },
};

type SettingsListener = (settings: SystemSettings) => void;

class SystemControlService {
  private settings: SystemSettings;
  private listeners: Set<SettingsListener> = new Set();

  constructor() {
    this.settings = this.loadSettings();
  }

  private loadSettings(): SystemSettings {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        const lab3D = { ...DEFAULT_SYSTEM_SETTINGS.lab3DConfig, ...(parsed.lab3DConfig || {}) };
        if (!lab3D.materialDisclaimerText || lab3D.materialDisclaimerText.includes('ASME BPE & USP')) {
          lab3D.materialDisclaimerText = DEFAULT_SYSTEM_SETTINGS.lab3DConfig.materialDisclaimerText;
        }
        return {
          ...DEFAULT_SYSTEM_SETTINGS,
          ...parsed,
          features: { ...DEFAULT_SYSTEM_SETTINGS.features, ...(parsed.features || {}) },
          gamification: { ...DEFAULT_SYSTEM_SETTINGS.gamification, ...(parsed.gamification || {}) },
          paymentSettings: { ...DEFAULT_SYSTEM_SETTINGS.paymentSettings, ...(parsed.paymentSettings || {}) },
          uiControls: { ...DEFAULT_SYSTEM_SETTINGS.uiControls, ...(parsed.uiControls || {}) },
          lab3DConfig: lab3D,
          broadcast: { ...DEFAULT_SYSTEM_SETTINGS.broadcast, ...(parsed.broadcast || {}) },
          systemState: { ...DEFAULT_SYSTEM_SETTINGS.systemState, ...(parsed.systemState || {}) },
          aiEngineConfig: { ...DEFAULT_SYSTEM_SETTINGS.aiEngineConfig, ...(parsed.aiEngineConfig || {}) },
        };
      }
    } catch (e) {
      console.warn('Failed to load system control settings from storage, using defaults:', e);
    }
    return JSON.parse(JSON.stringify(DEFAULT_SYSTEM_SETTINGS));
  }

  private saveSettings(): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.settings));
      this.notify();
    } catch (e) {
      console.error('Failed to save system control settings:', e);
    }
  }

  private notify(): void {
    this.listeners.forEach((listener) => {
      try {
        listener(this.settings);
      } catch (err) {
        console.error('Error in settings listener:', err);
      }
    });
  }

  public subscribe(listener: SettingsListener): () => void {
    this.listeners.add(listener);
    listener(this.settings);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public getSettings(): SystemSettings {
    return { ...this.settings };
  }

  public updateSettings(partial: Partial<SystemSettings>): SystemSettings {
    this.settings = {
      ...this.settings,
      ...partial,
    };
    this.saveSettings();
    return this.settings;
  }

  public updateFeatures(partialFeatures: Partial<SystemSettings['features']>): SystemSettings {
    this.settings.features = {
      ...this.settings.features,
      ...partialFeatures,
    };
    this.saveSettings();
    return this.settings;
  }

  public toggleFeature(featureKey: keyof SystemSettings['features']): boolean {
    const newVal = !this.settings.features[featureKey];
    this.settings.features[featureKey] = newVal;
    this.saveSettings();
    return newVal;
  }

  public updateGamification(partial: Partial<SystemSettings['gamification']>): SystemSettings {
    this.settings.gamification = {
      ...this.settings.gamification,
      ...partial,
    };
    this.saveSettings();
    return this.settings;
  }

  public updatePaymentSettings(partial: Partial<SystemSettings['paymentSettings']>): SystemSettings {
    this.settings.paymentSettings = {
      ...this.settings.paymentSettings,
      ...partial,
    };
    this.saveSettings();
    return this.settings;
  }

  public updateUiControls(partial: Partial<SystemSettings['uiControls']>): SystemSettings {
    this.settings.uiControls = {
      ...this.settings.uiControls,
      ...partial,
    };
    this.saveSettings();
    return this.settings;
  }

  public update3DConfig(partial3D: Partial<SystemSettings['lab3DConfig']>): SystemSettings {
    this.settings.lab3DConfig = {
      ...this.settings.lab3DConfig,
      ...partial3D,
    };
    this.saveSettings();
    return this.settings;
  }

  public updateAIEngineConfig(partialAI: Partial<SystemSettings['aiEngineConfig']>): SystemSettings {
    this.settings.aiEngineConfig = {
      ...this.settings.aiEngineConfig,
      ...partialAI,
    };
    this.saveSettings();
    return this.settings;
  }

  public setBroadcast(broadcast: Partial<SystemSettings['broadcast']>): SystemSettings {
    this.settings.broadcast = {
      ...this.settings.broadcast,
      ...broadcast,
      publishedAt: new Date().toISOString(),
    };
    this.saveSettings();
    return this.settings;
  }

  public dismissBroadcast(): void {
    this.settings.broadcast.active = false;
    this.saveSettings();
  }

  public setMaintenanceMode(enabled: boolean, message?: string): SystemSettings {
    this.settings.systemState.maintenanceMode = enabled;
    if (message) {
      this.settings.systemState.maintenanceMessage = message;
    }
    this.saveSettings();
    return this.settings;
  }

  public resetToDefaults(): SystemSettings {
    this.settings = JSON.parse(JSON.stringify(DEFAULT_SYSTEM_SETTINGS));
    this.saveSettings();
    return this.settings;
  }

  public async exportAllDatabaseJSON(): Promise<string> {
    const snapshot = {
      exportTimestamp: new Date().toISOString(),
      version: '1.0',
      systemSettings: this.settings,
      localStorageDump: { ...localStorage },
    };
    return JSON.stringify(snapshot, null, 2);
  }

  public async importDatabaseJSON(jsonStr: string): Promise<boolean> {
    try {
      const parsed = JSON.parse(jsonStr);
      if (parsed.systemSettings) {
        this.settings = parsed.systemSettings;
        this.saveSettings();
      }
      if (parsed.localStorageDump) {
        Object.entries(parsed.localStorageDump).forEach(([key, val]) => {
          if (typeof val === 'string') {
            localStorage.setItem(key, val);
          }
        });
      }
      return true;
    } catch (e) {
      console.error('Failed to import database JSON:', e);
      return false;
    }
  }

  public purgeAllClientCache(): void {
    const adminSession = sessionStorage.getItem('rxscholar_admin_session_v1');
    localStorage.clear();
    sessionStorage.clear();
    if (adminSession) {
      sessionStorage.setItem('rxscholar_admin_session_v1', adminSession);
    }
    this.resetToDefaults();
  }
}

export const systemControlService = new SystemControlService();
