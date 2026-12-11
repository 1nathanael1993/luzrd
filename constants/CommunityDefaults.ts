export interface CommunityWhatsAppLink {
  enabled: boolean;
  label: string;
  url: string;
}

export interface CommunityLinksConfig {
  enabled: boolean;
  section_title: string;
  card_title: string;
  card_subtitle: string;
  whatsapp: CommunityWhatsAppLink;
}

/** Valores por defecto si Supabase no responde (misma comunidad beta). */
export const DEFAULT_COMMUNITY_LINKS: CommunityLinksConfig = {
  enabled: true,
  section_title: 'Comunidad',
  card_title: 'Comunidad LuzRD',
  card_subtitle:
    'Avisos de actualizaciones, novedades y conversación con otros usuarios sobre apagones en tu zona.',
  whatsapp: {
    enabled: true,
    label: 'Unirme en WhatsApp',
    url: 'https://chat.whatsapp.com/BQrm5WIK4aRC1imgEwhyny',
  },
};
