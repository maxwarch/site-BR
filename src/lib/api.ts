export interface AdhesionFormule {
  id: string;
  nom: string;
  cotisation: number;
  licence: number;
  forfait_seances: number;
  total: number;
  prix_seance: number | null;
  supports: string[];
}

export interface AdhesionFamille {
  nom: string;
  condition: string;
  cotisation: number;
  licence_adulte: number;
  licence_jeune: number;
  forfait_seances_base: number;
  forfait_seances_supplementaire: number;
  forfait_seances_precision: string;
  total_precision: string;
}

export interface AdhesionData {
  note: string;
  intro: string;
  licencies: number;
  labels_federaux: number;
  formules: AdhesionFormule[];
  famille: AdhesionFamille | null;
}

export interface CentreAereFormule {
  id: string;
  nom: string;
  prix: number;
  description: string;
  plus_demande: boolean;
}

export interface CentreAereDuree {
  id: string;
  libelle: string;
  formules: CentreAereFormule[];
}

export interface AnnexeTarif {
  id?: string;
  libelle: string;
  prix: number;
  unite: string;
  precision?: string | null;
}

export interface LivretData {
  prix: number;
  prise_en_charge_club: number;
  reste_a_charge: number;
  contenu: string[];
  description: string;
}

export interface CentresAeresData {
  unite: string;
  groupe_minimum: number;
  inclus: string;
  note?: string | null;
  durees: CentreAereDuree[];
  cotisation_groupe: AnnexeTarif;
  camping: AnnexeTarif[];
  forfait_energie: AnnexeTarif;
  livret: LivretData;
}

export interface VitrineVideo {
  id: number;
  categorie: 'presse' | 'vie';
  titre: string;
  description: string;
  url: string;
  media: string | null;
  format: 'video' | 'audio';
  date_tri: string;
  date_libelle: string;
  date_exacte: boolean;
}

export interface ContentImageVariant {
  l: number;
  out: string;
}

export interface ContentBlock {
  kind: 'text' | 'image';
  text?: string | null;
  src?: string | null;
  srcset?: string | null;
  alt?: string | null;
  variants?: ContentImageVariant[] | null;
  object_position?: string | null;
}

export interface FlotteBateau {
  id: string;
  nom: string;
  age_label: string;
  description: string;
  ordre?: number;
}

export const DEFAULT_FLOTTE: FlotteBateau[] = [
  { id: 'optimist', nom: 'Optimist', age_label: 'dès 7 ans', description: 'LE bateau pour découvrir la voile en toute sécurité.', ordre: 0 },
  { id: 'newcat12', nom: 'Catamaran Newcat 12', age_label: 'à deux', description: 'Pour les plus jeunes : à deux, plein de place, plus rigolo.', ordre: 1 },
  { id: 'rsquba', nom: 'RS Quba', age_label: 'solo ou double', description: 'Ultra polyvalent, parfait pour débuter en solo ou en double.', ordre: 2 },
  { id: 'openbic', nom: 'Open Bic', age_label: 'dès 11 ans', description: 'Il faut déjà avoir du niveau pour grimper cette monture.', ordre: 3 },
  { id: 'ilca', nom: 'Ilca', age_label: 'dès 14 ans', description: 'Vif, rapide et adaptable : des sensations assurées.', ordre: 4 },
  { id: '420', nom: '420', age_label: 'à deux', description: 'À deux équipiers, pour débuter et aller jusqu’à la compétition.', ordre: 5 },
  { id: 'ludic', nom: 'Ludic', age_label: 'à plusieurs', description: 'Bateau collectif, pour découvrir la voile tout en douceur.', ordre: 6 },
  { id: 'hansa', nom: 'Hansa', age_label: 'à deux', description: 'Bateau double, adapté au handicap et facile à prendre en main.', ordre: 7 },
];

export interface VitrinePublic {
  adhesion: AdhesionData | null;
  centres_aeres: CentresAeresData | null;
  videos?: VitrineVideo[];
  flotte?: FlotteBateau[];
  content?: Record<string, ContentBlock>;
}

export interface VacanceScolaire {
  id: string;
  label: string;
  icone?: string | null;
  annee?: number;
  debut: string;
  fin: string;
}

export interface SessionStage {
  id: string;
  num: number;
  type_id: string;
  debut: string;
  fin: string;
  debut_label: string;
  fin_label: string;
  days: number;
  price: number;
  disponible: number;
  nom: string;
  horaire: string;
  public: 'jeunes' | 'adultes';
  niveaux: string[];
  age_min: number;
  age_max: number;
}

export interface TypeStage {
  id: string;
  nom: string;
  description: string;
  public: 'jeunes' | 'adultes';
  niveaux: string[];
  horaire: string;
  prix_defaut: number | null;
  places_defaut: number | null;
  age_min: number;
  age_max: number;
}

export interface SupportSummary {
  id: string;
  nom: string;
  description?: string;
  prix_min: number | null;
  prix_max: number | null;
  prochaines_dates_ouvertes: string[];
}

export interface ClubAddress {
  street_address: string;
  postal_code: string;
  address_locality: string;
  address_region: string;
  address_country: string;
}

export interface ClubGeo {
  latitude: number;
  longitude: number;
}

export interface ClubOpeningHoursEntry {
  days: string[];
  opens: string;
  closes: string;
  valid_from?: string | null;
  valid_through?: string | null;
}

export interface ClubOpeningHoursDisplayRow {
  label: string;
  horaires: string;
  precision?: string | null;
}

export interface ClubSocialLinks {
  facebook?: string | null;
  youtube?: string | null;
  instagram?: string | null;
}

export interface ClubProfile {
  name: string;
  legal_name: string;
  telephone_display: string;
  telephone_e164: string;
  email: string;
  address: ClubAddress;
  geo: ClubGeo;
  google_maps_url: string;
  area_served: string[];
  opening_hours: ClubOpeningHoursEntry[];
  opening_hours_display: ClubOpeningHoursDisplayRow[];
  opening_hours_text: string;
  social: ClubSocialLinks;
  cgv_url: string;
}

export const DEFAULT_CLUB_PROFILE: ClubProfile = {
  name: 'CDPA Bassin-Rond',
  legal_name: 'CDPA Bassin-Rond',
  telephone_display: '03 27 35 72 28',
  telephone_e164: '+33327357228',
  email: 'directeur@bassin-rond.net',
  address: {
    street_address: '403 rue Henri Deshays',
    postal_code: '59111',
    address_locality: 'Bouchain',
    address_region: 'Hauts-de-France',
    address_country: 'FR',
  },
  geo: {
    latitude: 50.25496950094556,
    longitude: 3.2955715531685406,
  },
  google_maps_url: 'https://www.google.com/maps/search/?api=1&query=403+rue+Henri+Deshays+59111+Bouchain',
  area_served: ['Bouchain', 'Denain', 'Valenciennes', 'Douai', 'Cambrai', 'Nord', 'Hauts-de-France'],
  opening_hours: [
    { days: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'], opens: '09:00', closes: '12:00' },
    { days: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'], opens: '14:00', closes: '18:00' },
    { days: ['Saturday'], opens: '14:00', closes: '18:00', valid_from: '03-01', valid_through: '06-30' },
    { days: ['Saturday'], opens: '14:00', closes: '18:00', valid_from: '09-01', valid_through: '10-31' },
  ],
  opening_hours_display: [
    { label: 'Du lundi au vendredi', horaires: '9 h – 12 h · 14 h – 18 h', precision: null },
    { label: 'Le samedi', horaires: '14 h – 18 h', precision: 'de mars à fin juin et de septembre à fin octobre' },
  ],
  opening_hours_text:
    "Du lundi au vendredi de 9 h à 12 h et de 14 h à 18 h, toute l'année. Le samedi de 14 h à 18 h de mars à fin juin et de septembre à fin octobre.",
  social: {
    facebook: 'https://www.facebook.com/bassin.rond',
    youtube: 'https://www.youtube.com/@cdpabassin-rond6198',
    instagram: null,
  },
  cgv_url: '/conditions-generales-de-vente/',
};

export interface ClubSummary {
  annee_saison: number;
  vacances_scolaires: VacanceScolaire[];
  prochaines_sessions_stage: SessionStage[];
  location_ouverte: boolean;
  supports_location: SupportSummary[];
  licencies: number | null;
  labels_federaux: number | null;
  club?: ClubProfile | null;
}

export interface SiteData {
  adhesion: AdhesionData;
  centresAeres: CentresAeresData;
  videos: VitrineVideo[];
  flotte: FlotteBateau[];
  content: Record<string, ContentBlock>;
  summary: ClubSummary | null;
  club: ClubProfile;
  source: 'api' | 'fallback';
}

const REQUEST_TIMEOUT_MS = 4000;

let cachedData: { value: SiteData; expiresAt: number } | null = null;

export function optionalEnv(key: string): string | undefined {
  const fromProcess = typeof process !== 'undefined' ? process.env?.[key] : undefined;
  const fromImportMeta = (import.meta as unknown as { env?: Record<string, string | undefined> }).env?.[key];
  const value = fromProcess ?? fromImportMeta;
  return typeof value === 'string' ? value.trim() || undefined : undefined;
}

function isDevMode(): boolean {
  return Boolean((import.meta as unknown as { env?: { DEV?: boolean } }).env?.DEV);
}

export function getCacheMaxAge(): number {
  if (isDevMode()) return 0;
  const raw = Number(optionalEnv('PUBLIC_CACHE_MAX_AGE') ?? '30');
  return Number.isFinite(raw) && raw >= 0 ? Math.floor(raw) : 30;
}

export function getCacheControlHeader(): string {
  const maxAge = getCacheMaxAge();
  if (maxAge <= 0) return 'no-store';
  return `public, max-age=${maxAge}, stale-while-revalidate=${Math.max(maxAge * 2, 60)}`;
}

function getApiBaseUrl(): string {
  return (optionalEnv('BASSIN_ROND_API_URL') ?? '').replace(/\/+$/, '');
}

async function fetchJson<T>(url: string): Promise<T> {
  const res = await fetch(url, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} on ${url}`);
  }
  return (await res.json()) as T;
}

function normalizeLocalAdhesion(raw: Record<string, any>): AdhesionData {
  const formules: AdhesionFormule[] = (raw.formules ?? []).map((f: Record<string, any>) => {
    const cotisation = Number(f.cotisation);
    const licence = Number(f.licence);
    const forfait_seances = Number(f.forfaitSeances ?? f.forfait_seances ?? 0);
    const prixRaw = f.prixSeance ?? f.prix_seance;
    return {
      id: String(f.id),
      nom: String(f.nom),
      cotisation,
      licence,
      forfait_seances,
      total: Number((cotisation + licence + forfait_seances).toFixed(2)),
      prix_seance: prixRaw ? Number(prixRaw) : null,
      supports: Array.isArray(f.supports) ? f.supports.map(String) : [],
    };
  });
  const fam = raw.famille;
  return {
    note: String(raw.note ?? ''),
    intro: String(raw.intro ?? ''),
    licencies: Number(raw.licencies ?? 0),
    labels_federaux: Number(raw.labelsFederaux ?? raw.labels_federaux ?? 0),
    formules,
    famille: fam
      ? {
          nom: String(fam.nom),
          condition: String(fam.condition),
          cotisation: Number(fam.cotisation),
          licence_adulte: Number(fam.licenceAdulte ?? fam.licence_adulte),
          licence_jeune: Number(fam.licenceJeune ?? fam.licence_jeune),
          forfait_seances_base: Number(fam.forfaitSeancesBase ?? fam.forfait_seances_base),
          forfait_seances_supplementaire: Number(
            fam.forfaitSeancesSupplementaire ?? fam.forfait_seances_supplementaire,
          ),
          forfait_seances_precision: String(
            fam.forfaitSeancesPrecision ?? fam.forfait_seances_precision ?? '',
          ),
          total_precision: String(fam.totalPrecision ?? fam.total_precision ?? ''),
        }
      : null,
  };
}

function normalizeLocalCentresAeres(raw: Record<string, any>): CentresAeresData {
  const liv = raw.livret ?? {};
  const cot = raw.cotisationGroupe ?? raw.cotisation_groupe ?? {};
  const nrj = raw.forfaitEnergie ?? raw.forfait_energie ?? {};
  return {
    unite: String(raw.unite ?? 'par personne'),
    groupe_minimum: Number(raw.groupeMinimum ?? raw.groupe_minimum ?? 6),
    inclus: String(raw.inclus ?? ''),
    note: raw.note ?? null,
    durees: (raw.durees ?? []).map((d: Record<string, any>) => ({
      id: String(d.id),
      libelle: String(d.libelle),
      formules: (d.formules ?? []).map((f: Record<string, any>) => ({
        id: String(f.id),
        nom: String(f.nom),
        prix: Number(f.prix),
        description: String(f.description),
        plus_demande: Boolean(f.plusDemande ?? f.plus_demande ?? false),
      })),
    })),
    cotisation_groupe: {
      libelle: String(cot.libelle ?? 'Cotisation groupe'),
      prix: Number(cot.prix ?? 0),
      unite: String(cot.unite ?? ''),
      precision: cot.precision ?? null,
    },
    camping: (raw.camping ?? []).map((c: Record<string, any>) => ({
      id: String(c.id),
      libelle: String(c.libelle),
      prix: Number(c.prix),
      unite: String(c.unite),
      precision: c.precision ?? null,
    })),
    forfait_energie: {
      libelle: String(nrj.libelle ?? 'Forfait énergie'),
      prix: Number(nrj.prix ?? 0),
      unite: String(nrj.unite ?? ''),
      precision: nrj.precision ?? null,
    },
    livret: {
      prix: Number(liv.prix ?? 0),
      prise_en_charge_club: Number(liv.priseEnChargeClub ?? liv.prise_en_charge_club ?? 0),
      reste_a_charge: Number(liv.resteACharge ?? liv.reste_a_charge ?? 0),
      contenu: Array.isArray(liv.contenu) ? liv.contenu.map(String) : [],
      description: String(liv.description ?? ''),
    },
  };
}

export function invalidateSiteDataCache(): void {
  cachedData = null;
}

export async function getSiteData(bypassCache = false): Promise<SiteData> {
  const maxAgeMs = getCacheMaxAge() * 1000;
  const now = Date.now();
  if (!bypassCache && maxAgeMs > 0 && cachedData && cachedData.expiresAt > now) {
    return cachedData.value;
  }

  const baseUrl = getApiBaseUrl();
  if (!baseUrl) {
    throw new Error('BASSIN_ROND_API_URL est requis pour charger les données du site.');
  }

  const [vitrineRes, summaryRes] = await Promise.allSettled([
    fetchJson<VitrinePublic>(`${baseUrl}/v1/public/vitrine`),
    fetchJson<ClubSummary>(`${baseUrl}/v1/public/summary`),
  ]);

  const vitrine = vitrineRes.status === 'fulfilled' ? vitrineRes.value : null;
  const summary = summaryRes.status === 'fulfilled' ? summaryRes.value : null;

  if (!vitrine?.adhesion || !vitrine?.centres_aeres) {
    throw new Error('Impossible de charger les données vitrine depuis bassin-rond-api.');
  }

  const value: SiteData = {
    adhesion: vitrine.adhesion,
    centresAeres: vitrine.centres_aeres,
    videos: vitrine.videos ?? [],
    flotte: vitrine.flotte && vitrine.flotte.length > 0 ? vitrine.flotte : DEFAULT_FLOTTE,
    content: vitrine.content ?? {},
    summary,
    club: summary?.club ?? DEFAULT_CLUB_PROFILE,
    source: 'api',
  };
  if (!bypassCache && maxAgeMs > 0) {
    cachedData = { value, expiresAt: now + maxAgeMs };
  }
  return value;
}
