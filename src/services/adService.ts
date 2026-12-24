import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  where,
} from 'firebase/firestore';
import { auth, db } from '../firebase/config';
import { handleFirestoreError, OperationType } from '../firebase/firestoreService';
import { adminAuthService } from './adminAuthService';
import type {
  AdPlacement,
  AdSystemSnapshot,
  AdvertisementItem,
  GlobalAdSettings,
  PlacementSlotConfig,
} from '../types/ads';

const LOCAL_ADS_STORAGE_KEY = 'rxscholar_ads_system_v1';

export const PLACEMENT_METADATA: Record<AdPlacement, PlacementSlotConfig> = {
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
    description: 'Sponsored placement displayed above search results.',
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

export const DEFAULT_GLOBAL_AD_SETTINGS: GlobalAdSettings = {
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
  placements: JSON.parse(JSON.stringify(PLACEMENT_METADATA)),
  updatedAt: new Date().toISOString(),
  updatedBy: 'SYSTEM',
};

type AdStateListener = (snapshot: AdSystemSnapshot) => void;

class AdServiceClass {
  private state: AdSystemSnapshot;
  private listeners: Set<AdStateListener> = new Set();
  private loadedAdsenseClients: Set<string> = new Set();
  private initializedMetaPixels: Set<string> = new Set();
  private roundRobinCounter = 0;

  constructor() {
    this.state = this.loadLocal();
    if (typeof window !== 'undefined') {
      this.refreshPublicAds().catch(() => {});
    }
  }

  private loadLocal(): AdSystemSnapshot {
    try {
      const raw = localStorage.getItem(LOCAL_ADS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<AdSystemSnapshot>;
        return {
          settings: {
            ...DEFAULT_GLOBAL_AD_SETTINGS,
            ...(parsed.settings || {}),
            placements: {
              ...DEFAULT_GLOBAL_AD_SETTINGS.placements,
              ...(parsed.settings?.placements || {}),
            },
          },
          campaigns: Array.isArray(parsed.campaigns) ? parsed.campaigns : [],
        };
      }
    } catch {
      // ignore storage errors
    }
    return {
      settings: JSON.parse(JSON.stringify(DEFAULT_GLOBAL_AD_SETTINGS)),
      campaigns: [],
    };
  }

  private saveLocal(): void {
    try {
      localStorage.setItem(LOCAL_ADS_STORAGE_KEY, JSON.stringify(this.state));
    } catch {
      // ignore quota errors
    }
  }

  private notify(): void {
    const snap = this.getSnapshot();
    this.listeners.forEach((listener) => {
      try {
        listener(snap);
      } catch (err) {
        console.error('AdService listener error:', err);
      }
    });
  }

  public getSnapshot(): AdSystemSnapshot {
    return {
      settings: {
        ...this.state.settings,
        placements: { ...this.state.settings.placements },
      },
      campaigns: this.state.campaigns.map((c) => ({ ...c })),
    };
  }

  public subscribe(listener: AdStateListener): () => void {
    this.listeners.add(listener);
    listener(this.getSnapshot());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private getAdminHeaders(): HeadersInit {
    const token = adminAuthService.getToken();
    return {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
  }

  public async refreshPublicAds(): Promise<AdSystemSnapshot> {
    try {
      const res = await fetch('/api/ads/public');
      if (res.ok) {
        const json = await res.json();
        if (json.success && json.data) {
          this.state = {
            settings: {
              ...DEFAULT_GLOBAL_AD_SETTINGS,
              ...(json.data.settings || {}),
              placements: {
                ...DEFAULT_GLOBAL_AD_SETTINGS.placements,
                ...(json.data.settings?.placements || {}),
              },
            },
            campaigns: Array.isArray(json.data.campaigns) ? json.data.campaigns : [],
          };
          this.saveLocal();
          this.notify();
          return this.getSnapshot();
        }
      }
    } catch {
      // Fallback to Firestore if backend unreachable
      await this.trySyncPublicFromFirestore();
    }
    return this.getSnapshot();
  }

  private async trySyncPublicFromFirestore(): Promise<void> {
    try {
      const settingsSnap = await getDoc(doc(db, 'adSettings', 'global'));
      const campaignsSnap = await getDocs(
        query(collection(db, 'adCampaigns'), where('status', '==', 'active'))
      );
      if (settingsSnap.exists() || !campaignsSnap.empty) {
        const fsSettings = settingsSnap.exists()
          ? (settingsSnap.data() as GlobalAdSettings)
          : this.state.settings;
        const fsCampaigns = !campaignsSnap.empty
          ? campaignsSnap.docs.map((d) => d.data() as AdvertisementItem)
          : this.state.campaigns;
        this.state = {
          settings: {
            ...DEFAULT_GLOBAL_AD_SETTINGS,
            ...fsSettings,
            placements: {
              ...DEFAULT_GLOBAL_AD_SETTINGS.placements,
              ...(fsSettings.placements || {}),
            },
          },
          campaigns: fsCampaigns,
        };
        this.saveLocal();
        this.notify();
      }
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.GET, 'adSettings/global');
      } catch {
        // Keep local cache silently if unauthenticated/offline
      }
    }
  }

  public async loadAdminAds(): Promise<AdSystemSnapshot> {
    try {
      const res = await fetch('/api/admin/ads', {
        headers: this.getAdminHeaders(),
      });
      if (res.ok) {
        const json = await res.json();
        if (json.success && json.data) {
          this.state = {
            settings: {
              ...DEFAULT_GLOBAL_AD_SETTINGS,
              ...(json.data.settings || {}),
              placements: {
                ...DEFAULT_GLOBAL_AD_SETTINGS.placements,
                ...(json.data.settings?.placements || {}),
              },
            },
            campaigns: Array.isArray(json.data.campaigns) ? json.data.campaigns : [],
          };
          this.saveLocal();
          this.notify();
          return this.getSnapshot();
        }
      }
    } catch (err) {
      console.warn('Failed to fetch admin ad configuration:', err);
    }
    return this.getSnapshot();
  }

  private async syncSettingsToFirestore(settings: GlobalAdSettings): Promise<void> {
    if (!auth.currentUser) return;
    try {
      await setDoc(doc(db, 'adSettings', 'global'), settings);
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.WRITE, 'adSettings/global');
      } catch {
        // Admin console session uses Express backend; only surface if Firebase admin write fails visibly
      }
    }
  }

  private async syncCampaignToFirestore(campaign: AdvertisementItem): Promise<void> {
    if (!auth.currentUser) return;
    const path = `adCampaigns/${campaign.id}`;
    try {
      await setDoc(doc(db, 'adCampaigns', campaign.id), campaign);
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.WRITE, path);
      } catch {
        // Backend already persisted authoritatively
      }
    }
  }

  private async deleteCampaignFromFirestore(id: string): Promise<void> {
    if (!auth.currentUser) return;
    const path = `adCampaigns/${id}`;
    try {
      await deleteDoc(doc(db, 'adCampaigns', id));
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.DELETE, path);
      } catch {
        // Backend already persisted authoritatively
      }
    }
  }

  public async updateSettings(
    partial: Partial<GlobalAdSettings>
  ): Promise<{ success: boolean; settings?: GlobalAdSettings; error?: string }> {
    try {
      const res = await fetch('/api/admin/ads/settings', {
        method: 'PUT',
        headers: this.getAdminHeaders(),
        body: JSON.stringify(partial),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        return { success: false, error: json.error || 'Failed to update ad settings' };
      }
      this.state.settings = {
        ...DEFAULT_GLOBAL_AD_SETTINGS,
        ...json.settings,
        placements: {
          ...DEFAULT_GLOBAL_AD_SETTINGS.placements,
          ...(json.settings.placements || {}),
        },
      };
      this.saveLocal();
      this.notify();
      await this.syncSettingsToFirestore(this.state.settings);
      return { success: true, settings: this.state.settings };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Network error saving ad settings' };
    }
  }

  public async createCampaign(
    payload: Omit<AdvertisementItem, 'id' | 'impressions' | 'clicks' | 'createdAt' | 'updatedAt'> & {
      id?: string;
    }
  ): Promise<{ success: boolean; campaign?: AdvertisementItem; error?: string }> {
    try {
      const res = await fetch('/api/admin/ads/campaigns', {
        method: 'POST',
        headers: this.getAdminHeaders(),
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        return { success: false, error: json.error || 'Failed to create advertisement campaign' };
      }
      this.state.campaigns = [json.campaign, ...this.state.campaigns];
      this.saveLocal();
      this.notify();
      await this.syncCampaignToFirestore(json.campaign);
      return { success: true, campaign: json.campaign };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Network error creating ad campaign' };
    }
  }

  public async updateCampaign(
    id: string,
    updates: Partial<AdvertisementItem>
  ): Promise<{ success: boolean; campaign?: AdvertisementItem; error?: string }> {
    try {
      const res = await fetch(`/api/admin/ads/campaigns/${encodeURIComponent(id)}`, {
        method: 'PUT',
        headers: this.getAdminHeaders(),
        body: JSON.stringify(updates),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        return { success: false, error: json.error || 'Failed to update advertisement campaign' };
      }
      this.state.campaigns = this.state.campaigns.map((c) =>
        c.id === id ? json.campaign : c
      );
      this.saveLocal();
      this.notify();
      await this.syncCampaignToFirestore(json.campaign);
      return { success: true, campaign: json.campaign };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Network error updating ad campaign' };
    }
  }

  public async deleteCampaign(
    id: string
  ): Promise<{ success: boolean; error?: string }> {
    try {
      const res = await fetch(`/api/admin/ads/campaigns/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: this.getAdminHeaders(),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        return { success: false, error: json.error || 'Failed to delete advertisement campaign' };
      }
      this.state.campaigns = this.state.campaigns.filter((c) => c.id !== id);
      this.saveLocal();
      this.notify();
      await this.deleteCampaignFromFirestore(id);
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Network error deleting ad campaign' };
    }
  }

  public async resetCampaignStats(
    id: string
  ): Promise<{ success: boolean; campaign?: AdvertisementItem; error?: string }> {
    try {
      const res = await fetch(
        `/api/admin/ads/campaigns/${encodeURIComponent(id)}/reset-stats`,
        {
          method: 'POST',
          headers: this.getAdminHeaders(),
        }
      );
      const json = await res.json();
      if (!res.ok || !json.success) {
        return { success: false, error: json.error || 'Failed to reset campaign counters' };
      }
      this.state.campaigns = this.state.campaigns.map((c) =>
        c.id === id ? json.campaign : c
      );
      this.saveLocal();
      this.notify();
      return { success: true, campaign: json.campaign };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Network error resetting stats' };
    }
  }

  public async resetDefaults(): Promise<{ success: boolean; error?: string }> {
    try {
      const res = await fetch('/api/admin/ads/reset-defaults', {
        method: 'POST',
        headers: this.getAdminHeaders(),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        return { success: false, error: json.error || 'Failed to reset defaults' };
      }
      this.state = json.data;
      this.saveLocal();
      this.notify();
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Network error resetting defaults' };
    }
  }

  public async trackEvent(adId: string, event: 'impression' | 'click'): Promise<void> {
    try {
      const res = await fetch(`/api/ads/${encodeURIComponent(adId)}/track`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ event }),
      });
      if (res.ok) {
        const json = await res.json();
        if (json.success && json.stats) {
          this.state.campaigns = this.state.campaigns.map((c) =>
            c.id === adId
              ? { ...c, impressions: json.stats.impressions, clicks: json.stats.clicks }
              : c
          );
          this.saveLocal();
          this.notify();
        }
      }
    } catch {
      // Non-blocking telemetry
    }
  }

  public getEligibleAdsForPlacement(
    placement: AdPlacement,
    currentTab: string = 'home',
    userRole: string = 'student',
    isAdminSession: boolean = false
  ): AdvertisementItem[] {
    const { settings, campaigns } = this.state;
    if (!settings.masterEnabled) return [];
    if (settings.hideForAdmins && isAdminSession) return [];
    if (currentTab === 'admin') return [];

    const slotConfig = settings.placements[placement];
    if (!slotConfig || !slotConfig.enabled) return [];

    const now = Date.now();
    const eligible = campaigns.filter((ad) => {
      if (ad.status === 'paused') return false;
      if (!ad.placements.includes(placement)) return false;

      if (ad.startDate) {
        const start = new Date(ad.startDate).getTime();
        if (!Number.isNaN(start) && now < start) return false;
      }
      if (ad.endDate) {
        const end = new Date(ad.endDate).getTime();
        if (!Number.isNaN(end) && now > end) return false;
      }

      if (
        ad.targetTabs.length > 0 &&
        !ad.targetTabs.includes('all') &&
        !ad.targetTabs.includes(currentTab)
      ) {
        return false;
      }

      if (
        ad.targetRoles.length > 0 &&
        !ad.targetRoles.includes('all') &&
        !ad.targetRoles.includes(userRole)
      ) {
        return false;
      }

      return true;
    });

    if (eligible.length <= 1) return eligible.slice(0, slotConfig.maxAds);

    let ordered = [...eligible];
    if (settings.rotationStrategy === 'priority') {
      ordered.sort((a, b) => (b.priority || 0) - (a.priority || 0));
    } else if (settings.rotationStrategy === 'weighted') {
      ordered.sort(
        (a, b) =>
          (b.weight || 1) * Math.random() - (a.weight || 1) * Math.random()
      );
    } else if (settings.rotationStrategy === 'round-robin') {
      const offset = this.roundRobinCounter % ordered.length;
      this.roundRobinCounter++;
      ordered = [...ordered.slice(offset), ...ordered.slice(0, offset)];
    }

    return ordered.slice(0, Math.max(1, slotConfig.maxAds || 1));
  }

  public buildDestinationUrl(ad: AdvertisementItem): string {
    const raw = (ad.destinationUrl || '').trim();
    if (!raw) return '';
    if (raw.startsWith('#')) return raw;

    try {
      const url = new URL(raw.startsWith('http') ? raw : `https://${raw}`);
      const utmSource = ad.utmSource || this.state.settings.defaultUtmSource;
      const utmMedium = ad.utmMedium || this.state.settings.defaultUtmMedium;
      if (utmSource && !url.searchParams.has('utm_source')) {
        url.searchParams.set('utm_source', utmSource);
      }
      if (utmMedium && !url.searchParams.has('utm_medium')) {
        url.searchParams.set('utm_medium', utmMedium);
      }
      if (ad.utmCampaign && !url.searchParams.has('utm_campaign')) {
        url.searchParams.set('utm_campaign', ad.utmCampaign);
      }
      if (ad.utmContent && !url.searchParams.has('utm_content')) {
        url.searchParams.set('utm_content', ad.utmContent);
      }
      if (ad.linkId && !url.searchParams.has('rx_link_id')) {
        url.searchParams.set('rx_link_id', ad.linkId);
      }
      return url.toString();
    } catch {
      return raw;
    }
  }

  public ensureGoogleAdsenseScript(clientId?: string): void {
    if (typeof document === 'undefined') return;
    const id = (clientId || this.state.settings.googleAdClientId || '').trim();
    if (!id || !id.startsWith('ca-pub-')) return;
    if (this.loadedAdsenseClients.has(id)) return;

    const existing = document.querySelector(
      `script[src*="pagead2.googlesyndication.com/pagead/js/adsbygoogle.js"][src*="${id}"]`
    );
    if (existing) {
      this.loadedAdsenseClients.add(id);
      return;
    }

    const script = document.createElement('script');
    script.async = true;
    script.crossOrigin = 'anonymous';
    script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(id)}`;
    document.head.appendChild(script);
    this.loadedAdsenseClients.add(id);
  }

  public ensureMetaPixel(pixelId?: string): void {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    const id = (pixelId || this.state.settings.metaPixelId || '').trim();
    if (!id) return;
    if (this.initializedMetaPixels.has(id)) return;

    const win = window as any;
    if (!win.fbq) {
      const fbqFn: any = function (...args: any[]) {
        if (fbqFn.callMethod) {
          fbqFn.callMethod(...args);
        } else {
          fbqFn.queue.push(args);
        }
      };
      win.fbq = fbqFn;
      if (!win._fbq) win._fbq = fbqFn;
      fbqFn.push = fbqFn;
      fbqFn.loaded = true;
      fbqFn.version = '2.0';
      fbqFn.queue = [];

      const script = document.createElement('script');
      script.async = true;
      script.src = 'https://connect.facebook.net/en_US/fbevents.js';
      document.head.appendChild(script);
    }

    try {
      win.fbq('init', id);
      if (this.state.settings.metaAutoTrackEvents) {
        win.fbq('track', 'PageView');
      }
      this.initializedMetaPixels.add(id);
    } catch {
      // Ignore if blocked by strict privacy/ad-block extensions
    }
  }

  public fireMetaCustomEvent(eventName: string, params?: Record<string, any>): void {
    if (typeof window === 'undefined') return;
    const win = window as any;
    if (typeof win.fbq === 'function' && this.state.settings.metaAutoTrackEvents) {
      try {
        win.fbq('trackCustom', eventName, params || {});
      } catch {
        // ignore
      }
    }
  }
}

export const adService = new AdServiceClass();
