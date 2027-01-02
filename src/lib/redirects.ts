/**
 * Redirections permanentes (301) et suppressions (410) des anciennes URLs WordPress
 * encore indexées par Google Search Console vers les destinations actuelles.
 */
const LEGACY_REDIRECTS: Record<string, string> = {
  // Redirections vers le sous-domaine Location
  '/locations': 'https://location.bassin-rond.net/',
  '/liste/locations': 'https://location.bassin-rond.net/',
  '/boutique': 'https://location.bassin-rond.net/',
  '/produit/location-bateau': 'https://location.bassin-rond.net/',

  // Redirections vers le sous-domaine Stages
  '/stages-individuels': 'https://stages.bassin-rond.net/',
  '/liste/stages-individuels': 'https://stages.bassin-rond.net/',
  '/produit/stage-de-voile-individuel-jeune': 'https://stages.bassin-rond.net/',

  // Redirections vers les sections du site vitrine
  '/accueil-24h': '/#les-24-heures-du-bassin-rond',
  '/24-heures-du-bassin-rond-2025': '/#les-24-heures-du-bassin-rond',
  '/24-heures-du-bassin-rond-2026': '/#les-24-heures-du-bassin-rond',
  '/les-rendez-vous': '/#les-24-heures-du-bassin-rond',
  '/liste/les-rendez-vous/24-heures': '/#les-24-heures-du-bassin-rond',
  '/produit/soiree-des-24-heures-du-bassin-rond': '/#les-24-heures-du-bassin-rond',

  '/centres-aeres': '/#groupes',
  '/le-club': '/#lieu',
  '/le-club/je-minscris': '/#adhesion-club',
  '/les-extras': '/#adhesion-club',
  '/contact': '/#infos',

  '/vie-du-club': '/#videos',
  '/interview-sur-weo': '/#videos',
  '/reportage-de-france-bleue-nord': '/#videos',
  '/reportages': '/#videos',
  '/les-news/media': '/#videos',
  '/les-news/randeau-nautic': '/#videos',
  '/1ere-randeau-nautic-de-lannee': '/#videos',
  '/produit/rand-eau-nautic': '/#videos',

  '/conditions-generales-de-vente': '/cgv/mentions-legales.pdf',
};

export type LegacyResolution =
  | { status: 301; location: string }
  | { status: 410 };

export function resolveLegacyRedirect(pathname: string): LegacyResolution | null {
  if (pathname === '/' || pathname.startsWith('/api/') || pathname.startsWith('/cms/')) {
    return null;
  }

  const normalized = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;

  if (normalized === '/author' || normalized.startsWith('/author/')) {
    return { status: 410 };
  }

  const target = LEGACY_REDIRECTS[normalized];
  if (target) {
    return { status: 301, location: target };
  }

  return null;
}
