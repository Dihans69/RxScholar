/**
 * React Context consuming the published non-secret Master Platform Configuration.
 * Dynamically applies branding (<title>, favicon), CSS theme tokens, navigation,
 * maintenance banner/gate, and client-side feature flags with graceful offline fallback.
 */

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { DEFAULT_MASTER_PLATFORM_CONFIG } from '../data/masterAdminDefaults';
import { masterAdminClient } from '../services/masterAdminClient';
import type { PublicPlatformConfig } from '../types/masterAdmin';

const CACHE_KEY = 'rxscholar_public_platform_config_v1';
const CLIENT_ID_KEY = 'rxscholar_sync_client_id_v1';
const SYNC_CHANNEL_NAME = 'rxscholar-config-sync';

function getOrCreateClientId(): string {
  try {
    const existing = sessionStorage.getItem(CLIENT_ID_KEY);
    if (existing) return existing;
    const next = `web_${Math.random().toString(36).slice(2, 10)}_${Date.now().toString(36)}`;
    sessionStorage.setItem(CLIENT_ID_KEY, next);
    return next;
  } catch {
    return `web_${Math.random().toString(36).slice(2, 10)}`;
  }
}

function buildFallbackPublicConfig(): PublicPlatformConfig {
  const d = DEFAULT_MASTER_PLATFORM_CONFIG;
  const { presets: _presets, ...themePublic } = d.theme;
  return {
    versionNumber: 1,
    publishedAt: new Date().toISOString(),
    appIdentity: d.appIdentity,
    branding: d.branding,
    theme: themePublic,
    maintenance: d.maintenance,
    features: d.featureRegistry.map((f) => ({
      id: f.id,
      appTabId: f.appTabId,
      systemFeatureKey: f.systemFeatureKey,
      name: f.name,
      description: f.description,
      category: f.category,
      icon: f.icon,
      enabled: f.enabled,
      visible: f.visible,
      maintenanceMode: f.maintenanceMode,
      maintenanceMessage: f.maintenanceMessage,
      accessTier: f.accessTier,
      allowedPlans: f.allowedPlans,
      allowedRoles: f.allowedRoles,
      usageLimitPerMonth: f.usageLimitPerMonth,
      capability: f.capability,
    })),
    navigation: d.navigation,
    pages: d.pages.filter((p) => p.status === 'published'),
    safetyServices: d.safetyServices,
    contentBlocks: d.contentBlocks.filter((c) => c.status === 'published'),
    settingsMap: Object.fromEntries(d.universalSettings.map((s) => [s.id, s.value])),
  };
}

function isSafeImageSrc(url?: string): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/')) return true;
  if (/^data:image\/(png|jpeg|jpg|webp|gif|svg\+xml);base64,/i.test(trimmed)) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function applyBrandingAndThemeToDom(config: PublicPlatformConfig): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.style.setProperty('--rx-primary', config.theme.primaryColor);
  root.style.setProperty('--rx-secondary', config.theme.secondaryColor);
  root.style.setProperty('--rx-accent', config.theme.accentColor);
  root.style.setProperty('--rx-sidebar-bg', config.theme.sidebarBg);
  root.style.setProperty('--rx-radius', `${config.theme.borderRadiusPx}px`);
  root.style.setProperty('--rx-font-family', config.theme.fontFamily);
  root.style.setProperty('--rx-base-font-size', `${config.theme.baseFontSizePx}px`);

  if (config.appIdentity.websiteName) {
    document.title = config.appIdentity.websiteName;
  }

  if (isSafeImageSrc(config.branding.faviconUrl)) {
    let link = document.querySelector("link[rel~='icon']") as HTMLLinkElement | null;
    if (!link) {
      link = document.createElement('link');
      link.rel = 'icon';
      document.head.appendChild(link);
    }
    link.href = config.branding.faviconUrl;
  }
}

interface MasterConfigContextValue {
  config: PublicPlatformConfig;
  refreshConfig: () => Promise<void>;
  getFeatureByTab: (tabId: string) => PublicPlatformConfig['features'][number] | undefined;
  isTabAccessible: (tabId: string) => { allowed: boolean; reason?: string };
}

const MasterConfigContext = createContext<MasterConfigContextValue>({
  config: buildFallbackPublicConfig(),
  refreshConfig: async () => {},
  getFeatureByTab: () => undefined,
  isTabAccessible: () => ({ allowed: true }),
});

export const MasterConfigProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [config, setConfig] = useState<PublicPlatformConfig>(() => {
    try {
      const cached = localStorage.getItem(CACHE_KEY);
      if (cached) return JSON.parse(cached) as PublicPlatformConfig;
    } catch {
      // ignore storage errors
    }
    return buildFallbackPublicConfig();
  });

  const refreshConfig = useCallback(async (broadcast = false) => {
    const live = await masterAdminClient.fetchPublicConfig();
    const clientId = getOrCreateClientId();
    const isMobileWeb = typeof window !== 'undefined' && window.innerWidth < 768;
    if (live) {
      setConfig(live);
      applyBrandingAndThemeToDom(live);
      try {
        localStorage.setItem(CACHE_KEY, JSON.stringify(live));
      } catch {
        // ignore storage quota errors
      }
      void masterAdminClient.sendSyncAck({
        clientId,
        platform: isMobileWeb ? 'mobile_web' : 'web',
        appVersion: '2.0.0',
        appliedVersion: live.versionNumber,
        status: 'ok',
      });
      if (broadcast && typeof BroadcastChannel !== 'undefined') {
        try {
          const ch = new BroadcastChannel(SYNC_CHANNEL_NAME);
          ch.postMessage({ type: 'CONFIG_PUBLISHED', versionNumber: live.versionNumber });
          ch.close();
        } catch {
          // ignore
        }
      }
    }
  }, []);

  useEffect(() => {
    applyBrandingAndThemeToDom(config);
  }, [config]);

  useEffect(() => {
    void refreshConfig(false);
    const onPublished = () => {
      void refreshConfig(true);
    };
    window.addEventListener('rxscholar-master-config-updated', onPublished);

    let channel: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        channel = new BroadcastChannel(SYNC_CHANNEL_NAME);
        channel.onmessage = (ev) => {
          if (ev?.data?.type === 'CONFIG_PUBLISHED') {
            void refreshConfig(false);
          }
        };
      } catch {
        channel = null;
      }
    }

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        void refreshConfig(false);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    // Lightweight visibility-aware polling (60s) so remote browser sessions pick up published changes
    const pollId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void refreshConfig(false);
      }
    }, 60_000);

    return () => {
      window.removeEventListener('rxscholar-master-config-updated', onPublished);
      document.removeEventListener('visibilitychange', onVisibility);
      window.clearInterval(pollId);
      if (channel) channel.close();
    };
  }, [refreshConfig]);

  const getFeatureByTab = useCallback(
    (tabId: string) => config.features.find((f) => f.appTabId === tabId || f.id === tabId),
    [config.features]
  );

  const isTabAccessible = useCallback(
    (tabId: string) => {
      if (tabId === 'admin' || tabId === 'home' || tabId === 'custom-page') return { allowed: true };
      const feat = config.features.find((f) => f.appTabId === tabId || f.id === tabId);
      if (!feat) return { allowed: true };
      if (!feat.enabled) {
        return {
          allowed: false,
          reason: `${feat.name} has been disabled by the platform administrator.`,
        };
      }
      if (feat.maintenanceMode) {
        return {
          allowed: false,
          reason: feat.maintenanceMessage || `${feat.name} is temporarily under maintenance.`,
        };
      }
      return { allowed: true };
    },
    [config.features]
  );

  return (
    <MasterConfigContext.Provider value={{ config, refreshConfig, getFeatureByTab, isTabAccessible }}>
      {children}
    </MasterConfigContext.Provider>
  );
};

export function useMasterConfig(): MasterConfigContextValue {
  return useContext(MasterConfigContext);
}
