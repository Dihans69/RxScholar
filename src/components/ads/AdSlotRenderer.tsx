import React, { useEffect, useRef, useState } from 'react';
import { ExternalLink, Megaphone, X, ArrowUpRight, Code2, Sparkles } from 'lucide-react';
import { adService } from '../../services/adService';
import { adminAuthService } from '../../services/adminAuthService';
import { useAuth } from '../../context/AuthContext';
import type {
  AdPlacement,
  AdSystemSnapshot,
  AdvertisementItem,
  GlobalAdSettings,
} from '../../types/ads';

interface AdSlotRendererProps {
  placement: AdPlacement;
  currentTab?: string;
  onNavigateTab?: (tabId: string) => void;
  previewAd?: AdvertisementItem;
  previewSettings?: GlobalAdSettings;
  isPreview?: boolean;
  className?: string;
}

const DISMISSED_STORAGE_KEY = 'rxscholar_dismissed_ads_v1';

function getDismissedAds(): Set<string> {
  try {
    const raw = sessionStorage.getItem(DISMISSED_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed) : new Set();
  } catch {
    return new Set();
  }
}

function markAdDismissed(adId: string): void {
  try {
    const set = getDismissedAds();
    set.add(adId);
    sessionStorage.setItem(DISMISSED_STORAGE_KEY, JSON.stringify(Array.from(set)));
  } catch {
    // ignore
  }
}

const SingleAdUnit: React.FC<{
  ad: AdvertisementItem;
  settings: GlobalAdSettings;
  placement: AdPlacement;
  onNavigateTab?: (tabId: string) => void;
  onDismiss: (id: string) => void;
  isPreview?: boolean;
}> = ({ ad, settings, placement, onNavigateTab, onDismiss, isPreview = false }) => {
  const impressionTrackedRef = useRef<string | null>(null);
  const adsbygoogleRef = useRef<HTMLModElement | null>(null);
  const [imageFailed, setImageFailed] = useState(false);

  const isCompactSidebar = placement === 'sidebar-card' || ad.layoutVariant === 'compact';
  const isStickyBar = placement === 'sticky-bottom-bar';
  const resolvedGoogleClient = (ad.googleAdClientId || settings.googleAdClientId || '').trim();
  const resolvedGoogleSlot = (ad.googleAdSlotId || '').trim();
  const resolvedMetaPixel = (ad.metaPixelId || settings.metaPixelId || '').trim();
  const resolvedMetaPlacement = (ad.metaPlacementId || settings.metaDefaultPlacementId || '').trim();

  // Track real impression once per mounted campaign ID in live mode
  useEffect(() => {
    if (isPreview) return;
    if (impressionTrackedRef.current === `${placement}:${ad.id}`) return;
    impressionTrackedRef.current = `${placement}:${ad.id}`;
    adService.trackEvent(ad.id, 'impression');
  }, [ad.id, placement, isPreview]);

  // Inject Google AdSense script & push slot when live Google Ad unit is rendered
  useEffect(() => {
    if (ad.type !== 'google-ads' || isPreview) return;
    if (!resolvedGoogleClient || !resolvedGoogleSlot) return;
    adService.ensureGoogleAdsenseScript(resolvedGoogleClient);
    try {
      const win = window as any;
      win.adsbygoogle = win.adsbygoogle || [];
      win.adsbygoogle.push({});
    } catch {
      // AdSense script not ready or blocked by browser extension
    }
  }, [ad.type, ad.id, resolvedGoogleClient, resolvedGoogleSlot, isPreview]);

  // Initialize Meta Pixel when Meta Ad unit is mounted
  useEffect(() => {
    if (ad.type !== 'meta-ads' || isPreview) return;
    if (resolvedMetaPixel) {
      adService.ensureMetaPixel(resolvedMetaPixel);
      if (ad.metaEventName) {
        adService.fireMetaCustomEvent(ad.metaEventName, {
          placement,
          adId: ad.id,
          placementId: resolvedMetaPlacement,
        });
      }
    }
  }, [ad.type, ad.id, ad.metaEventName, placement, resolvedMetaPixel, resolvedMetaPlacement, isPreview]);

  const destinationUrl = adService.buildDestinationUrl(ad);
  const disclosureText =
    ad.disclosureLabel || settings.defaultDisclosureLabel || 'Sponsored';
  const relAttr = ad.relAttribute || settings.defaultRelAttribute || 'sponsored noopener noreferrer';

  const handleAdClick = (e: React.MouseEvent) => {
    if (!isPreview) {
      adService.trackEvent(ad.id, 'click');
      if (ad.type === 'meta-ads' && resolvedMetaPixel) {
        adService.fireMetaCustomEvent('AdClick', {
          adId: ad.id,
          placement,
          placementId: resolvedMetaPlacement,
          linkId: ad.linkId,
        });
      }
    }

    if (destinationUrl.startsWith('#') && onNavigateTab) {
      e.preventDefault();
      const targetTab = destinationUrl.replace(/^#\/?/, '');
      if (targetTab) {
        onNavigateTab(targetTab);
      }
    }
  };

  // Custom inline style overrides only when explicitly set by admin
  const containerStyle: React.CSSProperties = {
    ...(ad.backgroundColor ? { backgroundColor: ad.backgroundColor } : {}),
    ...(ad.textColor ? { color: ad.textColor } : {}),
    ...(ad.borderColor ? { borderColor: ad.borderColor } : {}),
  };

  const accentStyle: React.CSSProperties = ad.accentColor
    ? { backgroundColor: ad.accentColor, color: '#ffffff' }
    : {};

  // 1. GOOGLE ADSENSE RENDERER
  if (ad.type === 'google-ads') {
    const hasIds = Boolean(resolvedGoogleClient && resolvedGoogleSlot);
    if (!hasIds && !isPreview) {
      return null;
    }

    return (
      <div
        data-ad-id={ad.id}
        data-ad-placement={placement}
        className={`relative rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden ${
          isCompactSidebar ? 'p-2.5' : 'p-3'
        }`}
      >
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
            {disclosureText} · Google Ads
          </span>
          {ad.dismissible && !isPreview && (
            <button
              type="button"
              onClick={() => onDismiss(ad.id)}
              aria-label="Close advertisement"
              className="p-0.5 rounded text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {isPreview || !hasIds ? (
          <div className="rounded-lg border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 px-3 py-3 text-xs space-y-1">
            <div className="font-semibold text-slate-700 dark:text-slate-200 flex items-center justify-between gap-2">
              <span>Google AdSense Slot Preview</span>
              <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                {ad.googleAdFormat || 'auto'}
              </span>
            </div>
            <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 break-all">
              Client: {resolvedGoogleClient || 'Not set (ca-pub-...)'} · Slot:{' '}
              {resolvedGoogleSlot || 'Not set'}
            </div>
            {settings.googleTestMode && (
              <div className="text-[10px] text-amber-600 dark:text-amber-400 font-medium">
                data-adtest="on" (Test Mode enabled)
              </div>
            )}
          </div>
        ) : (
          <ins
            ref={adsbygoogleRef}
            className="adsbygoogle"
            style={{ display: 'block', minHeight: isCompactSidebar ? '90px' : '72px' }}
            data-ad-client={resolvedGoogleClient}
            data-ad-slot={resolvedGoogleSlot}
            data-ad-format={ad.googleAdFormat || 'auto'}
            data-full-width-responsive={
              ad.googleFullWidthResponsive !== false ? 'true' : 'false'
            }
            {...(ad.googleLayoutKey ? { 'data-ad-layout-key': ad.googleLayoutKey } : {})}
            {...(settings.googleTestMode ? { 'data-adtest': 'on' } : {})}
          />
        )}
      </div>
    );
  }

  // 2. META ADS (AUDIENCE NETWORK / PIXEL + NATIVE FALLBACK CREATIVE)
  if (ad.type === 'meta-ads') {
    const hasMetaId = Boolean(resolvedMetaPlacement || resolvedMetaPixel || ad.headline);
    if (!hasMetaId && !isPreview) return null;

    return (
      <div
        data-ad-id={ad.id}
        data-ad-placement={placement}
        style={containerStyle}
        className={`relative rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden transition-colors ${
          isCompactSidebar ? 'p-3 space-y-2' : 'p-3.5 sm:px-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3'
        }`}
      >
        <div
          className="fb-ad-placement hidden"
          data-placementid={resolvedMetaPlacement}
          data-format={ad.metaAdFormat || 'native'}
          data-appid={ad.metaAppId || settings.metaAppId || ''}
        />

        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider opacity-75">
              <span>{disclosureText}</span>
              <span aria-hidden="true">·</span>
              <span>Meta Ads</span>
              {resolvedMetaPlacement && isPreview && (
                <span className="font-mono text-[10px] opacity-80">
                  ({resolvedMetaPlacement})
                </span>
              )}
            </span>
            {ad.dismissible && !isPreview && (
              <button
                type="button"
                onClick={() => onDismiss(ad.id)}
                aria-label="Dismiss advertisement"
                className="p-0.5 rounded opacity-60 hover:opacity-100 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-start gap-2.5">
            {ad.imageUrl && !imageFailed && (
              <img
                src={ad.imageUrl}
                alt={ad.headline}
                onError={() => setImageFailed(true)}
                className={`${
                  isCompactSidebar ? 'w-11 h-11' : 'w-12 h-12'
                } rounded-lg object-cover shrink-0 border border-slate-200 dark:border-slate-700`}
              />
            )}
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold leading-snug line-clamp-2">
                {ad.headline || 'Meta Audience Network Ad'}
              </p>
              {ad.description && !isStickyBar && (
                <p className="text-[11px] opacity-80 leading-relaxed line-clamp-2 mt-0.5">
                  {ad.description}
                </p>
              )}
              {isPreview && (
                <p className="text-[10px] font-mono opacity-70 mt-1 truncate">
                  Pixel: {resolvedMetaPixel || '—'} · Placement: {resolvedMetaPlacement || '—'}
                </p>
              )}
            </div>
          </div>
        </div>

        {destinationUrl && (
          <a
            href={destinationUrl}
            target={ad.openInNewTab && !destinationUrl.startsWith('#') ? '_blank' : undefined}
            rel={ad.openInNewTab && !destinationUrl.startsWith('#') ? relAttr : undefined}
            onClick={handleAdClick}
            style={accentStyle}
            className={`inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold shrink-0 whitespace-nowrap transition ${
              !ad.accentColor ? 'bg-blue-600 hover:bg-blue-500 text-white' : 'hover:opacity-90'
            } ${isCompactSidebar ? 'w-full mt-1' : ''}`}
          >
            <span>{ad.ctaText || 'Learn More'}</span>
            {ad.openInNewTab && !destinationUrl.startsWith('#') && (
              <ExternalLink className="w-3 h-3" />
            )}
          </a>
        )}
      </div>
    );
  }

  // 3. CUSTOM HTML / EMBED SCRIPT RENDERER
  if (ad.type === 'html-embed') {
    const html = (ad.customHtml || '').trim();
    if (!html && !isPreview) return null;
    const height = isStickyBar
      ? Math.min(64, Math.max(40, ad.customHeightPx || 56))
      : Math.min(420, Math.max(60, ad.customHeightPx || 110));

    return (
      <div
        data-ad-id={ad.id}
        data-ad-placement={placement}
        className="relative rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-2.5 overflow-hidden"
      >
        <div className="flex items-center justify-between gap-2 mb-1.5 px-1">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500 flex items-center gap-1">
            <Code2 className="w-3 h-3" />
            <span>{disclosureText}</span>
          </span>
          {ad.dismissible && !isPreview && (
            <button
              type="button"
              onClick={() => onDismiss(ad.id)}
              aria-label="Close advertisement"
              className="p-0.5 rounded text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
        {html ? (
          <iframe
            title={ad.name}
            sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox"
            srcDoc={`<!doctype html><html><body style="margin:0;padding:0;overflow:hidden;font-family:system-ui,-apple-system,sans-serif;">${html}</body></html>`}
            style={{ width: '100%', height: `${height}px`, border: 'none' }}
          />
        ) : (
          <div className="rounded-lg border border-dashed border-slate-300 dark:border-slate-700 p-4 text-center text-xs text-slate-400">
            Custom HTML / Ad Tag Embed Preview ({height}px)
          </div>
        )}
      </div>
    );
  }

  // 4. LINK / SPONSORED TEXT AD RENDERER
  if (ad.type === 'link-ad') {
    const hasCustomColors = Boolean(ad.backgroundColor || ad.textColor);
    return (
      <div
        data-ad-id={ad.id}
        data-ad-placement={placement}
        style={containerStyle}
        className={`relative rounded-xl border transition-all ${
          !hasCustomColors
            ? 'bg-slate-50 dark:bg-slate-900/90 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100'
            : ''
        } ${isCompactSidebar ? 'p-3 space-y-1.5' : 'px-4 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5'}`}
      >
        <div className="flex items-start sm:items-center gap-2.5 min-w-0 flex-1">
          {ad.iconEmoji && (
            <span className="text-base shrink-0 select-none" aria-hidden="true">
              {ad.iconEmoji}
            </span>
          )}
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[10px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded border border-current/20 opacity-75 shrink-0">
                {disclosureText}
              </span>
              {ad.linkId && (
                <span className="text-[10px] font-mono opacity-60 shrink-0">
                  #{ad.linkId}
                </span>
              )}
              {destinationUrl ? (
                <a
                  href={destinationUrl}
                  target={ad.openInNewTab && !destinationUrl.startsWith('#') ? '_blank' : undefined}
                  rel={ad.openInNewTab && !destinationUrl.startsWith('#') ? relAttr : undefined}
                  onClick={handleAdClick}
                  className="text-xs font-bold hover:underline truncate"
                >
                  {ad.headline}
                </a>
              ) : (
                <span className="text-xs font-bold truncate">{ad.headline}</span>
              )}
            </div>
            {ad.description && !isStickyBar && (
              <p className="text-[11px] opacity-80 mt-0.5 line-clamp-1">
                {ad.description}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {destinationUrl && (
            <a
              href={destinationUrl}
              target={ad.openInNewTab && !destinationUrl.startsWith('#') ? '_blank' : undefined}
              rel={ad.openInNewTab && !destinationUrl.startsWith('#') ? relAttr : undefined}
              onClick={handleAdClick}
              style={ad.accentColor ? { color: ad.accentColor } : undefined}
              className={`inline-flex items-center gap-1 text-xs font-bold whitespace-nowrap hover:underline ${
                !ad.accentColor ? 'text-blue-600 dark:text-blue-400' : ''
              }`}
            >
              <span>{ad.ctaText || 'Visit Link'}</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </a>
          )}
          {ad.dismissible && !isPreview && (
            <button
              type="button"
              onClick={() => onDismiss(ad.id)}
              aria-label="Dismiss sponsored link"
              className="p-1 rounded opacity-60 hover:opacity-100 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    );
  }

  // 5. CUSTOM BANNER / DISPLAY CARD AD RENDERER (default)
  const hasCustomColors = Boolean(ad.backgroundColor || ad.textColor);
  return (
    <div
      data-ad-id={ad.id}
      data-ad-placement={placement}
      style={containerStyle}
      className={`relative rounded-xl border overflow-hidden transition-all ${
        !hasCustomColors
          ? 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100'
          : ''
      } ${
        isCompactSidebar
          ? 'p-3 space-y-2.5'
          : isStickyBar
          ? 'px-4 py-2 flex items-center justify-between gap-3'
          : 'p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4'
      }`}
    >
      <div className={`flex ${isCompactSidebar ? 'flex-col' : 'items-center'} gap-3 min-w-0 flex-1`}>
        {ad.imageUrl && !imageFailed ? (
          <img
            src={ad.imageUrl}
            alt={ad.headline}
            onError={() => setImageFailed(true)}
            className={`${
              isCompactSidebar
                ? 'w-full h-24 object-cover rounded-lg'
                : isStickyBar
                ? 'w-9 h-9 object-cover rounded-lg shrink-0'
                : 'w-14 h-14 object-cover rounded-xl shrink-0'
            } border border-current/10`}
          />
        ) : (
          ad.iconEmoji &&
          !isCompactSidebar && (
            <div className="w-10 h-10 rounded-xl bg-white/10 border border-current/15 flex items-center justify-center text-lg shrink-0">
              {ad.iconEmoji}
            </div>
          )
        )}

        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider opacity-75">
              <Sparkles className="w-3 h-3" />
              <span>{disclosureText}</span>
            </span>
            {ad.dismissible && !isPreview && isCompactSidebar && (
              <button
                type="button"
                onClick={() => onDismiss(ad.id)}
                aria-label="Dismiss advertisement"
                className="p-0.5 rounded opacity-60 hover:opacity-100 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <h4
            className={`font-bold leading-snug ${
              isCompactSidebar ? 'text-xs' : 'text-xs sm:text-sm'
            } ${isStickyBar ? 'line-clamp-1' : 'line-clamp-2'}`}
          >
            {ad.headline}
          </h4>

          {ad.description && !isStickyBar && (
            <p
              className={`opacity-80 leading-relaxed ${
                isCompactSidebar ? 'text-[11px] line-clamp-2' : 'text-xs line-clamp-2'
              }`}
            >
              {ad.description}
            </p>
          )}
        </div>
      </div>

      <div className={`flex items-center gap-2 shrink-0 ${isCompactSidebar ? 'w-full' : ''}`}>
        {destinationUrl && (
          <a
            href={destinationUrl}
            target={ad.openInNewTab && !destinationUrl.startsWith('#') ? '_blank' : undefined}
            rel={ad.openInNewTab && !destinationUrl.startsWith('#') ? relAttr : undefined}
            onClick={handleAdClick}
            style={accentStyle}
            className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold whitespace-nowrap transition ${
              !ad.accentColor
                ? 'bg-blue-600 hover:bg-blue-500 text-white'
                : 'hover:opacity-90'
            } ${isCompactSidebar ? 'w-full' : ''}`}
          >
            <span>{ad.ctaText || 'Learn More'}</span>
            {ad.openInNewTab && !destinationUrl.startsWith('#') && (
              <ExternalLink className="w-3 h-3" />
            )}
          </a>
        )}
        {ad.dismissible && !isPreview && !isCompactSidebar && (
          <button
            type="button"
            onClick={() => onDismiss(ad.id)}
            aria-label="Dismiss advertisement"
            className="p-1.5 rounded-lg opacity-60 hover:opacity-100 hover:bg-black/10 transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );
};

export const AdSlotRenderer: React.FC<AdSlotRendererProps> = ({
  placement,
  currentTab = 'home',
  onNavigateTab,
  previewAd,
  previewSettings,
  isPreview = false,
  className = '',
}) => {
  const { user } = useAuth();
  const [snapshot, setSnapshot] = useState<AdSystemSnapshot>(() =>
    adService.getSnapshot()
  );
  const [dismissedIds, setDismissedIds] = useState<Set<string>>(() =>
    getDismissedAds()
  );
  const [isAdminSession, setIsAdminSession] = useState<boolean>(() =>
    adminAuthService.isAuthenticated()
  );

  useEffect(() => {
    const unsubAds = adService.subscribe(setSnapshot);
    const unsubAuth = adminAuthService.subscribe((s) => setIsAdminSession(Boolean(s)));
    return () => {
      unsubAds();
      unsubAuth();
    };
  }, []);

  const handleDismiss = (adId: string) => {
    markAdDismissed(adId);
    setDismissedIds((prev) => {
      const next = new Set(prev);
      next.add(adId);
      return next;
    });
  };

  if (isPreview && previewAd) {
    return (
      <div className={className}>
        <SingleAdUnit
          ad={previewAd}
          settings={previewSettings || snapshot.settings}
          placement={placement}
          onNavigateTab={onNavigateTab}
          onDismiss={() => {}}
          isPreview={true}
        />
      </div>
    );
  }

  const eligible = adService
    .getEligibleAdsForPlacement(
      placement,
      currentTab,
      user?.role || 'student',
      isAdminSession
    )
    .filter((ad) => !dismissedIds.has(ad.id));

  if (eligible.length === 0) return null;

  return (
    <div
      className={`space-y-3 ${className}`}
      aria-label={`Advertisement slot ${placement}`}
    >
      {eligible.map((ad) => (
        <SingleAdUnit
          key={`${placement}-${ad.id}`}
          ad={ad}
          settings={snapshot.settings}
          placement={placement}
          onNavigateTab={onNavigateTab}
          onDismiss={handleDismiss}
        />
      ))}
    </div>
  );
};

export const StickyBottomAdBar: React.FC<{
  currentTab: string;
  onNavigateTab?: (tabId: string) => void;
}> = ({ currentTab, onNavigateTab }) => {
  const { user } = useAuth();
  const [snapshot, setSnapshot] = useState<AdSystemSnapshot>(() =>
    adService.getSnapshot()
  );
  const [dismissedIds, setDismissedIds] = useState<Set<string>>(() =>
    getDismissedAds()
  );
  const [isAdminSession, setIsAdminSession] = useState<boolean>(() =>
    adminAuthService.isAuthenticated()
  );

  useEffect(() => {
    const unsubAds = adService.subscribe(setSnapshot);
    const unsubAuth = adminAuthService.subscribe((s) => setIsAdminSession(Boolean(s)));
    return () => {
      unsubAds();
      unsubAuth();
    };
  }, []);

  const eligible = adService
    .getEligibleAdsForPlacement(
      'sticky-bottom-bar',
      currentTab,
      user?.role || 'student',
      isAdminSession
    )
    .filter((ad) => !dismissedIds.has(ad.id));

  if (eligible.length === 0) return null;

  return (
    <div className="fixed bottom-16 lg:bottom-3 left-3 right-3 lg:left-68 z-30 pointer-events-none">
      <div className="max-w-4xl mx-auto pointer-events-auto max-h-[84px] overflow-hidden shadow-xl rounded-xl">
        <SingleAdUnit
          ad={eligible[0]}
          settings={snapshot.settings}
          placement="sticky-bottom-bar"
          onNavigateTab={onNavigateTab}
          onDismiss={(id) => {
            markAdDismissed(id);
            setDismissedIds((prev) => {
              const next = new Set(prev);
              next.add(id);
              return next;
            });
          }}
        />
      </div>
    </div>
  );
};
