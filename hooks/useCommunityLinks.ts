import { useEffect, useState } from 'react';
import {
  DEFAULT_COMMUNITY_LINKS,
  type CommunityLinksConfig,
} from '@/constants/CommunityDefaults';
import { isAllowedExternalUrl } from '@/lib/openExternalUrl';
import { supabase } from '@/lib/supabase';

export type { CommunityLinksConfig, CommunityWhatsAppLink } from '@/constants/CommunityDefaults';

const SETTINGS_KEY = 'community_links';

/** Caché entre pestañas (igual que useTrustScore). */
let cachedCommunityLinks: CommunityLinksConfig | null = null;
let fetchInFlight: Promise<CommunityLinksConfig> | null = null;

function normalizeConfig(raw: unknown): CommunityLinksConfig {
  const base = { ...DEFAULT_COMMUNITY_LINKS };
  if (!raw || typeof raw !== 'object') return base;

  const obj = raw as Record<string, unknown>;
  const wa = (obj.whatsapp ?? {}) as Record<string, unknown>;
  const waUrl = typeof wa.url === 'string' ? wa.url.trim() : base.whatsapp.url;

  return {
    enabled: obj.enabled !== false,
    section_title:
      typeof obj.section_title === 'string' && obj.section_title.trim()
        ? obj.section_title.trim()
        : base.section_title,
    card_title:
      typeof obj.card_title === 'string' && obj.card_title.trim()
        ? obj.card_title.trim()
        : base.card_title,
    card_subtitle:
      typeof obj.card_subtitle === 'string' && obj.card_subtitle.trim()
        ? obj.card_subtitle.trim()
        : base.card_subtitle,
    whatsapp: {
      enabled: wa.enabled !== false,
      label:
        typeof wa.label === 'string' && wa.label.trim()
          ? wa.label.trim()
          : base.whatsapp.label,
      url: isAllowedExternalUrl(waUrl) ? waUrl : base.whatsapp.url,
    },
  };
}

async function fetchCommunityLinks(): Promise<CommunityLinksConfig> {
  if (fetchInFlight) return fetchInFlight;

  fetchInFlight = (async () => {
    try {
      const { data, error } = await (supabase.from('app_settings') as any)
        .select('value')
        .eq('key', SETTINGS_KEY)
        .maybeSingle();

      if (error) throw error;
      const next = data?.value
        ? normalizeConfig(data.value)
        : DEFAULT_COMMUNITY_LINKS;
      cachedCommunityLinks = next;
      return next;
    } catch (err) {
      if (__DEV__) console.warn('[useCommunityLinks]', err);
      return cachedCommunityLinks ?? DEFAULT_COMMUNITY_LINKS;
    } finally {
      fetchInFlight = null;
    }
  })();

  return fetchInFlight;
}

export function useCommunityLinks() {
  // Defaults o caché al instante: sin spinner vacío al abrir "Más"
  const [config, setConfig] = useState<CommunityLinksConfig>(
    cachedCommunityLinks ?? DEFAULT_COMMUNITY_LINKS,
  );
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let mounted = true;

    const apply = (next: CommunityLinksConfig) => {
      if (mounted) setConfig(next);
    };

    // Si ya hay caché, refrescar en silencio; si no, fetch (UI ya muestra defaults)
    if (cachedCommunityLinks) {
      apply(cachedCommunityLinks);
      void fetchCommunityLinks().then(apply);
    } else {
      setLoading(true);
      void fetchCommunityLinks().then((next) => {
        apply(next);
        if (mounted) setLoading(false);
      });
    }

    const channel = supabase
      .channel('app_settings_community_links')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'app_settings',
          filter: `key=eq.${SETTINGS_KEY}`,
        },
        (payload) => {
          const next = payload.new as { value?: unknown } | null;
          if (next?.value) {
            const normalized = normalizeConfig(next.value);
            cachedCommunityLinks = normalized;
            apply(normalized);
          }
        },
      )
      .subscribe();

    return () => {
      mounted = false;
      supabase.removeChannel(channel);
    };
  }, []);

  const showCommunity =
    config.enabled &&
    config.whatsapp.enabled &&
    isAllowedExternalUrl(config.whatsapp.url);

  return { config, loading, showCommunity };
}
