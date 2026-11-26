declare global {
  interface Window {
    dataLayer?: Array<Record<string, unknown>>;
    gtag?: (...args: unknown[]) => void;
    fbq?: (...args: unknown[]) => void;
  }
}

let initialized = false;

export function initAnalytics(): void {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;
  window.dataLayer = window.dataLayer || [];

  const gaId = import.meta.env?.VITE_GA_MEASUREMENT_ID?.trim() || 'G-FHG5LRG8R9';
  if (gaId && !document.querySelector(`script[data-ga-id="${gaId}"]`)) {
    const script = document.createElement('script');
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(gaId)}`;
    script.dataset.gaId = gaId;
    document.head.appendChild(script);

    if (typeof window.gtag !== 'function') {
      window.gtag = function gtag() {
        // eslint-disable-next-line prefer-rest-params
        window.dataLayer?.push(arguments as unknown as Record<string, unknown>);
      };
      window.gtag('js', new Date());
    }
    window.gtag('config', gaId);
  }

  const pixelId = import.meta.env?.VITE_META_PIXEL_ID?.trim() || '2079766132822347';
  if (pixelId && !window.fbq) {
    const fbqFn = function (...args: unknown[]) {
      (fbqFn as unknown as { queue: unknown[] }).queue.push(args);
    } as unknown as ((...args: unknown[]) => void) & {
      queue: unknown[];
      loaded: boolean;
      version: string;
    };
    fbqFn.queue = [];
    fbqFn.loaded = true;
    fbqFn.version = '2.0';
    window.fbq = fbqFn;

    const script = document.createElement('script');
    script.async = true;
    script.src = 'https://connect.facebook.net/en_US/fbevents.js';
    document.head.appendChild(script);

    window.fbq('init', pixelId);
    window.fbq('track', 'PageView');
  }
}

export function parseGaClientIdFromCookie(cookieHeader: string): string | undefined {
  const match = cookieHeader.match(/(?:^|;\s*)_ga=([^;]+)/);
  if (!match?.[1]) return undefined;
  const decoded = decodeURIComponent(match[1]).trim();
  const parts = decoded.split('.');
  if (parts.length >= 4 && parts[0].startsWith('GA')) {
    const candidate = `${parts[2]}.${parts[3]}`;
    return /^[a-zA-Z0-9._-]{4,80}$/.test(candidate) ? candidate : undefined;
  }
  return undefined;
}

export function getGaClientId(): string | undefined {
  if (typeof document === 'undefined') return undefined;
  return parseGaClientIdFromCookie(document.cookie || '');
}

export function createEventId(prefix = 'np'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export function trackEvent(
  eventName: string,
  params: Record<string, unknown> = {},
  metaEventName?: string,
  eventId?: string
): void {
  if (typeof window === 'undefined') return;
  window.dataLayer = window.dataLayer || [];
  window.dataLayer.push({
    event: eventName,
    event_id: eventId,
    ...params,
  });

  if (typeof window.gtag === 'function') {
    window.gtag('event', eventName, params);
  }

  if (typeof window.fbq === 'function' && metaEventName) {
    if (eventId) {
      window.fbq('track', metaEventName, params, { eventID: eventId });
    } else {
      window.fbq('track', metaEventName, params);
    }
  }
}
