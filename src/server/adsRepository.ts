import fs from 'fs';
import path from 'path';
import type {
  AdPlacement,
  AdSystemSnapshot,
  AdvertisementItem,
  GlobalAdSettings,
  PlacementSlotConfig,
} from '../types/ads';

const DATA_DIR = path.join(process.cwd(), 'data');
const ADS_DB_FILE = path.join(DATA_DIR, 'rxscholar-ads-db.json');

export const DEFAULT_PLACEMENTS: Record<AdPlacement, PlacementSlotConfig> = {
  'global-top-banner': {
    placement: 'global-top-banner',
    label: 'Global Top Banner',
    description: 'Horizontal strip above the active page content inside the main viewport.',
    recommendedSize: '728×90 / Responsive Leaderboard',
    enabled: true,
    maxAds: 1,
  },
  'home-feed-top': {
    placement: 'home-feed-top',
    label: 'Home Feed Spotlight',
    description: 'Appears on the Home Dashboard between Subject Disciplines and Research Spotlight.',
    recommendedSize: '970×90 / Full-Width Banner',
    enabled: true,
    maxAds: 1,
  },
  'home-sidebar': {
    placement: 'home-sidebar',
    label: 'Home Right Column Card',
    description: 'Compact card in the Home right-side column below Study Statistics.',
    recommendedSize: '300×250 Medium Rectangle',
    enabled: true,
    maxAds: 1,
  },
  'sidebar-card': {
    placement: 'sidebar-card',
    label: 'Navigation Sidebar Promo',
    description: 'Slim promotional card inside the left navigation sidebar.',
    recommendedSize: '220×140 Compact Card',
    enabled: true,
    maxAds: 1,
  },
  'notes-inline': {
    placement: 'notes-inline',
    label: 'Notes & Study Inline Slot',
    description: 'Renders inside the Study Notes directory and monograph reader views.',
    recommendedSize: '728×90 / Native Card',
    enabled: true,
    maxAds: 1,
  },
  'compound-detail': {
    placement: 'compound-detail',
    label: 'Compound Database Slot',
    description: 'Displays within the Chemical Compound Database and compound detail views.',
    recommendedSize: '728×90 / Native Card',
    enabled: true,
    maxAds: 1,
  },
  'medicine-detail': {
    placement: 'medicine-detail',
    label: 'Medicine Database Slot',
    description: 'Displays within the Medicine Database and clinical monograph views.',
    recommendedSize: '728×90 / Native Card',
    enabled: true,
    maxAds: 1,
  },
  'search-results': {
    placement: 'search-results',
    label: 'Universal Search Results Slot',
    description: 'Sponsored placement displayed above or alongside search results.',
    recommendedSize: '728×90 / Sponsored Link Bar',
    enabled: true,
    maxAds: 1,
  },
  'footer-banner': {
    placement: 'footer-banner',
    label: 'Pre-Footer Banner',
    description: 'Full-width banner positioned cleanly above the global site footer.',
    recommendedSize: '970×90 / Responsive Leaderboard',
    enabled: true,
    maxAds: 1,
  },
  'sticky-bottom-bar': {
    placement: 'sticky-bottom-bar',
    label: 'Dismissible Sticky Bottom Bar',
    description: 'Compact floating promotional strip at the bottom of the viewport (<=15% height).',
    recommendedSize: 'Compact Strip (Max 64px height)',
    enabled: false,
    maxAds: 1,
  },
};

export function createDefaultAdSettings(): GlobalAdSettings {
  return {
    id: 'global',
    masterEnabled: true,
    hideForAdmins: false,
    hideOnAuthModals: true,
    maxAdsPerPage: 3,
    rotationStrategy: 'priority',
    defaultDisclosureLabel: 'Sponsored',
    trackImpressions: true,
    trackClicks: true,
    googleAdsenseEnabled: false,
    googleAdClientId: '',
    googleTestMode: true,
    metaAdsEnabled: false,
    metaPixelId: '',
    metaAppId: '',
    metaDefaultPlacementId: '',
    metaAutoTrackEvents: true,
    defaultUtmSource: 'rxscholar',
    defaultUtmMedium: 'display',
    defaultRelAttribute: 'sponsored noopener noreferrer',
    placements: JSON.parse(JSON.stringify(DEFAULT_PLACEMENTS)),
    updatedAt: new Date().toISOString(),
    updatedBy: 'SYSTEM',
  };
}

export function createDefaultCampaigns(): AdvertisementItem[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'ad-custom-gpat-prep',
      name: 'GPAT & NAPLEX High-Yield Clinical Compendium',
      type: 'custom-banner',
      status: 'active',
      placements: ['home-feed-top', 'notes-inline'],
      targetTabs: ['all'],
      targetRoles: ['all'],
      priority: 90,
      weight: 5,
      dismissible: true,
      openInNewTab: false,
      disclosureLabel: 'Featured Partner',
      headline: 'Accelerate GPAT & NAPLEX Mastery with Live Compendial Case Drills',
      description: 'Explore high-yield clinical pharmacology decks, USP/BP monographs, and interactive DDI screening simulations curated for pharmacy scholars.',
      ctaText: 'Launch Exam Prep',
      destinationUrl: '#exam-prep',
      iconEmoji: '🎓',
      layoutVariant: 'banner',
      backgroundColor: '#0f172a',
      textColor: '#f8fafc',
      accentColor: '#2563eb',
      borderColor: '#1e3a8a',
      linkId: 'RX-GPAT-2026',
      relAttribute: 'sponsored noopener noreferrer',
      utmSource: 'rxscholar',
      utmMedium: 'banner',
      utmCampaign: 'gpat_prep_spotlight',
      impressions: 0,
      clicks: 0,
      createdAt: now,
      updatedAt: now,
      createdBy: 'SYSTEM',
    },
    {
      id: 'ad-link-medchem-reference',
      name: 'Sponsored Link: PubChem & USP Reference Directory',
      type: 'link-ad',
      status: 'active',
      placements: ['search-results', 'compound-detail', 'medicine-detail'],
      targetTabs: ['all'],
      targetRoles: ['all'],
      priority: 80,
      weight: 4,
      dismissible: true,
      openInNewTab: true,
      disclosureLabel: 'Sponsored Link',
      headline: 'Official PubChem PUG & USP-NF Molecular Monograph Lookup',
      description: 'Verify canonical SMILES, exact mass, and compendial assay limits directly from authoritative chemical registries.',
      ctaText: 'Open Registry →',
      destinationUrl: 'https://pubchem.ncbi.nlm.nih.gov/',
      iconEmoji: '🧪',
      layoutVariant: 'compact',
      backgroundColor: '#eff6ff',
      textColor: '#0f172a',
      accentColor: '#1d4ed8',
      borderColor: '#bfdbfe',
      linkId: 'LNK-PUBCHEM-REF',
      relAttribute: 'sponsored noopener noreferrer',
      utmSource: 'rxscholar',
      utmMedium: 'text_link',
      utmCampaign: 'compendial_lookup',
      impressions: 0,
      clicks: 0,
      createdAt: now,
      updatedAt: now,
      createdBy: 'SYSTEM',
    },
    {
      id: 'ad-google-adsense-leaderboard',
      name: 'Google AdSense — Responsive Leaderboard Template',
      type: 'google-ads',
      status: 'paused',
      placements: ['global-top-banner', 'footer-banner'],
      targetTabs: ['all'],
      targetRoles: ['all'],
      priority: 70,
      weight: 5,
      dismissible: true,
      openInNewTab: true,
      disclosureLabel: 'Advertisement',
      headline: 'Google AdSense Display Unit',
      description: 'Configure your ca-pub Publisher ID and Slot ID in the editor to serve live Google Ads.',
      ctaText: 'Learn More',
      destinationUrl: '',
      layoutVariant: 'banner',
      googleAdClientId: '',
      googleAdSlotId: '',
      googleAdFormat: 'auto',
      googleFullWidthResponsive: true,
      impressions: 0,
      clicks: 0,
      createdAt: now,
      updatedAt: now,
      createdBy: 'SYSTEM',
    },
    {
      id: 'ad-meta-audience-card',
      name: 'Meta Ads — Sidebar Audience Network Template',
      type: 'meta-ads',
      status: 'paused',
      placements: ['home-sidebar', 'sidebar-card'],
      targetTabs: ['all'],
      targetRoles: ['all'],
      priority: 65,
      weight: 4,
      dismissible: true,
      openInNewTab: true,
      disclosureLabel: 'Sponsored',
      headline: 'Meta Audience Network Placement',
      description: 'Enter your Meta Pixel ID and Placement ID to activate Meta Ads delivery & conversion tracking.',
      ctaText: 'Explore Offer',
      destinationUrl: '',
      layoutVariant: 'standard',
      metaPixelId: '',
      metaAppId: '',
      metaPlacementId: '',
      metaAdFormat: 'native',
      metaEventName: 'ViewContent',
      impressions: 0,
      clicks: 0,
      createdAt: now,
      updatedAt: now,
      createdBy: 'SYSTEM',
    },
  ];
}

class AdsRepositoryClass {
  private state: AdSystemSnapshot;

  constructor() {
    this.state = this.loadFromDisk();
  }

  private ensureDataDir(): void {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
  }

  private loadFromDisk(): AdSystemSnapshot {
    try {
      this.ensureDataDir();
      if (fs.existsSync(ADS_DB_FILE)) {
        const raw = fs.readFileSync(ADS_DB_FILE, 'utf-8');
        const parsed = JSON.parse(raw) as Partial<AdSystemSnapshot>;
        const defaults = createDefaultAdSettings();
        const mergedPlacements: Record<AdPlacement, PlacementSlotConfig> = {
          ...defaults.placements,
          ...(parsed.settings?.placements || {}),
        };
        const settings: GlobalAdSettings = {
          ...defaults,
          ...(parsed.settings || {}),
          placements: mergedPlacements,
        };
        const campaigns = Array.isArray(parsed.campaigns)
          ? parsed.campaigns
          : createDefaultCampaigns();
        return { settings, campaigns };
      }
    } catch (err) {
      console.warn('AdsRepository failed to read disk DB, initializing defaults:', err);
    }

    const initial: AdSystemSnapshot = {
      settings: createDefaultAdSettings(),
      campaigns: createDefaultCampaigns(),
    };
    this.saveToDisk(initial);
    return initial;
  }

  private saveToDisk(snapshot: AdSystemSnapshot = this.state): void {
    try {
      this.ensureDataDir();
      fs.writeFileSync(ADS_DB_FILE, JSON.stringify(snapshot, null, 2), 'utf-8');
    } catch (err) {
      console.error('AdsRepository failed to persist DB:', err);
    }
  }

  public getFullState(): AdSystemSnapshot {
    return {
      settings: {
        ...this.state.settings,
        placements: { ...this.state.settings.placements },
      },
      campaigns: this.state.campaigns.map((c) => ({ ...c })),
    };
  }

  public getPublicState(): AdSystemSnapshot {
    const now = Date.now();
    const activeCampaigns = this.state.campaigns
      .filter((c) => {
        if (c.status === 'paused') return false;
        if (c.startDate) {
          const start = new Date(c.startDate).getTime();
          if (!Number.isNaN(start) && now < start) return false;
        }
        if (c.endDate) {
          const end = new Date(c.endDate).getTime();
          if (!Number.isNaN(end) && now > end) return false;
        }
        return true;
      })
      .map((c) => ({ ...c }));

    return {
      settings: {
        ...this.state.settings,
        placements: { ...this.state.settings.placements },
      },
      campaigns: activeCampaigns,
    };
  }

  public updateSettings(
    partial: Partial<GlobalAdSettings>,
    adminUsername?: string
  ): GlobalAdSettings {
    const current = this.state.settings;
    const mergedPlacements: Record<AdPlacement, PlacementSlotConfig> = {
      ...current.placements,
    };
    if (partial.placements) {
      (Object.keys(partial.placements) as AdPlacement[]).forEach((key) => {
        if (mergedPlacements[key]) {
          mergedPlacements[key] = {
            ...mergedPlacements[key],
            ...partial.placements![key],
          };
        }
      });
    }

    this.state.settings = {
      ...current,
      ...partial,
      id: 'global',
      placements: mergedPlacements,
      updatedAt: new Date().toISOString(),
      updatedBy: adminUsername || current.updatedBy,
    };
    this.saveToDisk();
    return { ...this.state.settings };
  }

  public createCampaign(
    payload: Omit<AdvertisementItem, 'id' | 'impressions' | 'clicks' | 'createdAt' | 'updatedAt'> & {
      id?: string;
    },
    adminUsername?: string
  ): AdvertisementItem {
    const now = new Date().toISOString();
    const cleanId =
      payload.id && /^[a-zA-Z0-9_-]{3,80}$/.test(payload.id)
        ? payload.id
        : `ad_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;

    const item: AdvertisementItem = {
      ...payload,
      id: cleanId,
      impressions: 0,
      clicks: 0,
      createdAt: now,
      updatedAt: now,
      createdBy: adminUsername || 'ADMIN',
    };
    this.state.campaigns.unshift(item);
    this.saveToDisk();
    return { ...item };
  }

  public updateCampaign(
    id: string,
    updates: Partial<AdvertisementItem>
  ): AdvertisementItem | null {
    const idx = this.state.campaigns.findIndex((c) => c.id === id);
    if (idx === -1) return null;
    const current = this.state.campaigns[idx];
    const updated: AdvertisementItem = {
      ...current,
      ...updates,
      id: current.id,
      createdAt: current.createdAt,
      updatedAt: new Date().toISOString(),
    };
    this.state.campaigns[idx] = updated;
    this.saveToDisk();
    return { ...updated };
  }

  public deleteCampaign(id: string): boolean {
    const before = this.state.campaigns.length;
    this.state.campaigns = this.state.campaigns.filter((c) => c.id !== id);
    if (this.state.campaigns.length !== before) {
      this.saveToDisk();
      return true;
    }
    return false;
  }

  public resetCampaignStats(id: string): AdvertisementItem | null {
    const idx = this.state.campaigns.findIndex((c) => c.id === id);
    if (idx === -1) return null;
    this.state.campaigns[idx] = {
      ...this.state.campaigns[idx],
      impressions: 0,
      clicks: 0,
      updatedAt: new Date().toISOString(),
    };
    this.saveToDisk();
    return { ...this.state.campaigns[idx] };
  }

  public trackEvent(
    id: string,
    event: 'impression' | 'click'
  ): { impressions: number; clicks: number } | null {
    const idx = this.state.campaigns.findIndex((c) => c.id === id);
    if (idx === -1) return null;
    const item = this.state.campaigns[idx];
    if (event === 'impression' && this.state.settings.trackImpressions) {
      item.impressions = (item.impressions || 0) + 1;
    } else if (event === 'click' && this.state.settings.trackClicks) {
      item.clicks = (item.clicks || 0) + 1;
    }
    this.saveToDisk();
    return { impressions: item.impressions, clicks: item.clicks };
  }

  public resetDefaults(adminUsername?: string): AdSystemSnapshot {
    this.state = {
      settings: {
        ...createDefaultAdSettings(),
        updatedAt: new Date().toISOString(),
        updatedBy: adminUsername || 'ADMIN',
      },
      campaigns: createDefaultCampaigns(),
    };
    this.saveToDisk();
    return this.getFullState();
  }
}

export const AdsRepository = new AdsRepositoryClass();
