export type AdType =
  | 'custom-banner'
  | 'link-ad'
  | 'google-ads'
  | 'meta-ads'
  | 'html-embed';

export type AdPlacement =
  | 'global-top-banner'
  | 'home-feed-top'
  | 'home-sidebar'
  | 'sidebar-card'
  | 'notes-inline'
  | 'compound-detail'
  | 'medicine-detail'
  | 'search-results'
  | 'footer-banner'
  | 'sticky-bottom-bar';

export type AdRotationStrategy = 'priority' | 'weighted' | 'round-robin';

export type AdLayoutVariant = 'compact' | 'standard' | 'banner' | 'featured';

export interface AdvertisementItem {
  id: string;
  name: string;
  type: AdType;
  status: 'active' | 'paused' | 'scheduled';
  placements: AdPlacement[];
  targetTabs: string[];
  targetRoles: string[];
  priority: number;
  weight: number;

  // Schedule & Behavior
  startDate?: string;
  endDate?: string;
  dismissible: boolean;
  openInNewTab: boolean;
  disclosureLabel: string;

  // Custom Banner / Link Creative Fields
  headline: string;
  description?: string;
  ctaText?: string;
  destinationUrl?: string;
  imageUrl?: string;
  iconEmoji?: string;
  layoutVariant: AdLayoutVariant;

  // Color & Visual Customization
  backgroundColor?: string;
  textColor?: string;
  accentColor?: string;
  borderColor?: string;

  // Link & Tracking / Affiliate Fields
  linkId?: string;
  relAttribute?: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  utmContent?: string;

  // Google Ads (AdSense) Fields
  googleAdClientId?: string;
  googleAdSlotId?: string;
  googleAdFormat?: 'auto' | 'horizontal' | 'rectangle' | 'vertical' | 'fluid';
  googleFullWidthResponsive?: boolean;
  googleLayoutKey?: string;

  // Meta Ads (Audience Network / Pixel) Fields
  metaPixelId?: string;
  metaAppId?: string;
  metaPlacementId?: string;
  metaAdFormat?: 'banner' | 'native' | 'rectangle' | 'interstitial-card';
  metaEventName?: string;

  // Custom HTML / Third-Party Embed
  customHtml?: string;
  customHeightPx?: number;

  // Real Impression & Click Counters
  impressions: number;
  clicks: number;
  createdAt: string;
  updatedAt: string;
  createdBy?: string;
}

export interface PlacementSlotConfig {
  placement: AdPlacement;
  label: string;
  description: string;
  recommendedSize: string;
  enabled: boolean;
  maxAds: number;
}

export interface GlobalAdSettings {
  id: 'global';
  masterEnabled: boolean;
  hideForAdmins: boolean;
  hideOnAuthModals: boolean;
  maxAdsPerPage: number;
  rotationStrategy: AdRotationStrategy;
  defaultDisclosureLabel: string;
  trackImpressions: boolean;
  trackClicks: boolean;

  // Global Google Ads (AdSense) Settings
  googleAdsenseEnabled: boolean;
  googleAdClientId: string;
  googleTestMode: boolean;

  // Global Meta Ads (Pixel & Audience Network) Settings
  metaAdsEnabled: boolean;
  metaPixelId: string;
  metaAppId: string;
  metaDefaultPlacementId: string;
  metaAutoTrackEvents: boolean;

  // Default Link & UTM Settings
  defaultUtmSource: string;
  defaultUtmMedium: string;
  defaultRelAttribute: string;

  // Per-Placement Slot Controls
  placements: Record<AdPlacement, PlacementSlotConfig>;
  updatedAt: string;
  updatedBy?: string;
}

export interface AdSystemSnapshot {
  settings: GlobalAdSettings;
  campaigns: AdvertisementItem[];
}
