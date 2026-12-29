import { optionalEnv, type SiteData } from './api';
import { cmsText } from './cms';
import { euros, formatDateRangeFr, formatPriceRange, formatShortDateFr } from './format';

export const SITE_URL = 'https://www.bassin-rond.net';
export const API_PUBLIC_URL = 'https://api.bassin-rond.net';

/** Calcule le prochain premier week-end de septembre (samedi et dimanche) au format YYYY-MM-DD. */
export function nextFirstWeekendOfSeptember(referenceDate: Date = new Date()): {
  startDate: string;
  endDate: string;
} {
  const formatUtcDate = (d: Date): string => d.toISOString().slice(0, 10);
  const weekendForYear = (year: number) => {
    const septFirst = new Date(Date.UTC(year, 8, 1));
    const offsetToSaturday = (6 - septFirst.getUTCDay() + 7) % 7;
    const saturday = new Date(Date.UTC(year, 8, 1 + offsetToSaturday));
    const sunday = new Date(Date.UTC(year, 8, 2 + offsetToSaturday));
    return { saturday, sunday };
  };

  const currentYear = referenceDate.getUTCFullYear();
  const thisYear = weekendForYear(currentYear);
  const endOfWeekend = new Date(thisYear.sunday.getTime() + 24 * 60 * 60 * 1000 - 1);
  const chosen = referenceDate <= endOfWeekend ? thisYear : weekendForYear(currentYear + 1);

  return {
    startDate: formatUtcDate(chosen.saturday),
    endDate: formatUtcDate(chosen.sunday),
  };
}

export function isIndexable(): boolean {
  return (optionalEnv('INDEXABLE') ?? 'false').toLowerCase() === 'true';
}

export function buildRobotsTxt(indexable: boolean): string {
  if (!indexable) {
    return [
      'User-agent: *',
      'Disallow: /',
      '',
      ...[
        'GPTBot',
        'ChatGPT-User',
        'OAI-SearchBot',
        'ClaudeBot',
        'Claude-Web',
        'anthropic-ai',
        'Google-Extended',
        'PerplexityBot',
        'CCBot',
        'Bytespider',
        'Applebot-Extended',
        'Meta-ExternalAgent',
        'Amazonbot',
        'cohere-ai',
      ].flatMap((bot) => [`User-agent: ${bot}`, 'Disallow: /', '']),
    ].join('\n');
  }
  return [
    'User-agent: *',
    'Allow: /',
    '',
    '# Recherche agentique autorisée',
    ...['OAI-SearchBot', 'PerplexityBot', 'Claude-SearchBot', 'Claude-User'].flatMap((bot) => [
      `User-agent: ${bot}`,
      'Allow: /',
      '',
    ]),
    "# Bots d'entraînement bloqués",
    ...[
      'GPTBot',
      'ClaudeBot',
      'Google-Extended',
      'CCBot',
      'Bytespider',
      'Applebot-Extended',
      'Meta-ExternalAgent',
      'Amazonbot',
      'cohere-ai',
    ].flatMap((bot) => [`User-agent: ${bot}`, 'Disallow: /', '']),
    `Sitemap: ${SITE_URL}/sitemap.xml`,
    '',
  ].join('\n');
}

export function buildSitemapXml(): string {
  const today = new Date().toISOString().slice(0, 10);
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${SITE_URL}/</loc>
    <lastmod>${today}</lastmod>
    <changefreq>daily</changefreq>
    <priority>1.0</priority>
  </url>
</urlset>
`;
}

export interface ClubFaqLink {
  prefix?: string;
  href: string;
  label: string;
  external?: boolean;
}

export interface ClubFaqItem {
  questionKey: string;
  answerKey: string;
  question: string;
  answer: string;
  links?: ClubFaqLink[];
}

export function buildClubFaq(data: SiteData): ClubFaqItem[] {
  const { club, content } = data;
  const raw = [
    {
      questionKey: 'faq.q1.question',
      answerKey: 'faq.q1.reponse',
      question: `Où se trouve le ${club.name} et comment y accéder ?`,
      answer: `Le club est situé au ${club.address.street_address}, ${club.address.postal_code} ${club.address.address_locality} (${club.address.address_region}), au centre du triangle Valenciennes, Douai et Cambrai.`,
    },
    {
      questionKey: 'faq.q2.question',
      answerKey: 'faq.q2.reponse',
      question: "Faut-il posséder son propre bateau pour adhérer à l'année ?",
      answer:
        "Non, les adhésions annuelles donnent accès aux bateaux et au matériel du club. L'adhésion se fait sur contact auprès du club.",
      links: [{ href: '#adhesion-club', label: "Voir les tarifs d'adhésion" }],
    },
    {
      questionKey: 'faq.q3.question',
      answerKey: 'faq.q3.reponse',
      question: 'Peut-on réserver pour un centre aéré, une école ou un groupe ?',
      answer:
        "Oui, le club accueille les centres aérés, les écoles, les comités d'entreprise et les journées d'intégration sur réservation. Pour les écoles, comités d'entreprise et journées d'intégration, contactez directement le club.",
      links: [
        { href: '#groupes', label: 'Voir les formules groupes et centres aérés' },
        { href: '#infos', label: 'Contacter le club' },
      ],
    },
    {
      questionKey: 'faq.q4.question',
      answerKey: 'faq.q4.reponse',
      question: 'Comment réserver un stage de voile ou une location de canoë / paddle ?',
      answer: 'Les réservations se font directement en ligne :',
      links: [
        {
          prefix: 'Stages de voile (jeunes et adultes) : ',
          href: 'https://stages.bassin-rond.net/',
          label: 'stages.bassin-rond.net',
          external: true,
        },
        {
          prefix: 'Location (canoë, kayak, paddle, paddle géant et Hansa) : ',
          href: 'https://location.bassin-rond.net/',
          label: 'location.bassin-rond.net',
          external: true,
        },
      ],
    },
    {
      questionKey: 'faq.q5.question',
      answerKey: 'faq.q5.reponse',
      question: "Qu'est-ce que les 24 heures du Bassin-Rond ?",
      answer:
        "Chaque année le premier week-end de septembre, le club organise les 24 heures du Bassin-Rond : baptêmes nautiques gratuits, animations, concert et petite restauration ouverts à tous.",
    },
  ];

  return raw.map((item) => ({
    ...item,
    question: cmsText(content, item.questionKey, item.question),
    answer: cmsText(content, item.answerKey, item.answer),
  }));
}

export function buildJsonLd(data: SiteData): Record<string, unknown> {
  const { adhesion, centresAeres: d, summary, club, content } = data;
  const sameAs = [club.social.facebook, club.social.youtube, club.social.instagram].filter(
    (url): url is string => Boolean(url),
  );
  const currentYear = new Date().getFullYear();
  const openingHoursSpecification = club.opening_hours.map((entry) => ({
    '@type': 'OpeningHoursSpecification',
    dayOfWeek: entry.days.length === 1 ? entry.days[0] : entry.days,
    opens: entry.opens,
    closes: entry.closes,
    ...(entry.valid_from && entry.valid_through
      ? {
          validFrom: `${currentYear}-${entry.valid_from}`,
          validThrough: `${currentYear}-${entry.valid_through}`,
        }
      : {}),
  }));

  const offersAdhesion: Record<string, unknown>[] = adhesion.formules.map((f) => ({
    '@type': 'Offer',
    name: `Adhésion annuelle ${f.nom}`,
    price: String(f.total),
    priceCurrency: 'EUR',
    description: `Cotisation (${euros(f.cotisation)}) + licence (${euros(f.licence)}) + forfait séances (${euros(f.forfait_seances)})${f.prix_seance ? `, soit ${euros(f.prix_seance)} la séance` : ''}. Supports : ${f.supports.join(', ')}.`,
    url: `${SITE_URL}/#adhesion-club`,
  }));

  if (adhesion.famille) {
    const fam = adhesion.famille;
    offersAdhesion.push({
      '@type': 'Offer',
      name: `Adhésion annuelle ${fam.nom}`,
      description: `${fam.condition} : cotisation famille ${euros(fam.cotisation)}, licence adulte ${euros(fam.licence_adulte)}, licence jeune ${euros(fam.licence_jeune)}, forfait séances ${euros(fam.forfait_seances_base)} (${fam.forfait_seances_precision}), personne supplémentaire ${euros(fam.forfait_seances_supplementaire)}.`,
      url: `${SITE_URL}/#adhesion-club`,
    });
  }

  const offersGroupes: Record<string, unknown>[] = [
    ...d.durees.flatMap((duree) =>
      duree.formules.map((f) => ({
        '@type': 'Offer',
        name: `Centres aérés — ${duree.libelle} : ${f.nom}`,
        price: String(f.prix),
        priceCurrency: 'EUR',
        description: `${f.description} (${d.unite}).`,
        url: `${SITE_URL}/#groupes`,
      })),
    ),
    ...[d.cotisation_groupe, ...d.camping, d.forfait_energie].map((item) => ({
      '@type': 'Offer',
      name: `Groupes & centres aérés — ${item.libelle}`,
      price: String(item.prix),
      priceCurrency: 'EUR',
      description: `${item.unite}${item.precision ? ` (${item.precision})` : ''}.`,
      url: `${SITE_URL}/#groupes`,
    })),
    {
      '@type': 'Offer',
      name: 'Centres aérés — Livret de certification FFVoile',
      price: String(d.livret.reste_a_charge),
      priceCurrency: 'EUR',
      description: `Reste à charge par livret (${euros(d.livret.prix)} au total, dont ${euros(d.livret.prise_en_charge_club)} pris en charge par le club).`,
      url: `${SITE_URL}/#groupes`,
    },
    {
      '@type': 'Service',
      name: "Accueil de groupes (centres aérés, comités d'entreprise, journées d'intégration, écoles)",
      description:
        "Formules centres aérés (séjours 4 ou 5 jours, camping, cotisation groupe) et accueil sur contact de comités d'entreprise, journées d'intégration et autres groupes.",
      url: `${SITE_URL}/#groupes`,
    },
  ];

  const offersLocation: Record<string, unknown>[] =
    summary && summary.supports_location.length > 0
      ? summary.supports_location.map((s) => {
          const base: Record<string, unknown> = {
            '@type': s.prix_min != null && s.prix_max != null && s.prix_min !== s.prix_max ? 'AggregateOffer' : 'Offer',
            name: `Location ${s.nom}`,
            priceCurrency: 'EUR',
            availability:
              s.prochaines_dates_ouvertes.length > 0
                ? 'https://schema.org/InStock'
                : 'https://schema.org/OutOfStock',
            url: `https://location.bassin-rond.net/reservation/${s.id}`,
          };
          if (base['@type'] === 'AggregateOffer') {
            base.lowPrice = String(s.prix_min);
            base.highPrice = String(s.prix_max);
          } else if (s.prix_min != null) {
            base.price = String(s.prix_min);
          }
          return base;
        })
      : [];

  const stageEvents: Record<string, unknown>[] =
    summary && summary.prochaines_sessions_stage.length > 0
      ? summary.prochaines_sessions_stage.slice(0, 6).map((s) => ({
          '@type': 'Event',
          name: `${s.nom} — ${formatDateRangeFr(s.debut, s.fin)}`,
          startDate: s.debut,
          endDate: s.fin,
          eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
          eventStatus: 'https://schema.org/EventScheduled',
          location: { '@id': `${SITE_URL}/#club` },
          organizer: { '@id': `${SITE_URL}/#club` },
          performer: {
            '@type': 'PerformingGroup',
            name: club.name,
            url: `${SITE_URL}/`,
          },
          offers: {
            '@type': 'Offer',
            price: String(s.price),
            priceCurrency: 'EUR',
            availability: s.disponible > 0 ? 'https://schema.org/InStock' : 'https://schema.org/SoldOut',
            url: 'https://stages.bassin-rond.net/',
          },
        }))
      : [];

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        '@id': `${SITE_URL}/#website`,
        url: `${SITE_URL}/`,
        name: club.name,
        inLanguage: 'fr',
      },
      {
        '@type': 'SportsActivityLocation',
        '@id': `${SITE_URL}/#club`,
        name: club.name,
        description: cmsText(
          content,
          'lieu.p1',
          "Association et école de voile sur le plan d'eau intérieur du Bassin-Rond à Bouchain : stages de voile jeunes et adultes, location de canoë, kayak, paddle et Hansa, adhésion à l'année, formules centres aérés et les 24 heures du Bassin-Rond.",
        ),
        url: `${SITE_URL}/`,
        logo: `${SITE_URL}/images/logo/BR-logo.png`,
        image: `${SITE_URL}/images/photos/club-voile-bassin-rond-bouchain-1200.webp`,
        telephone: club.telephone_e164,
        email: club.email,
        address: {
          '@type': 'PostalAddress',
          streetAddress: club.address.street_address,
          postalCode: club.address.postal_code,
          addressLocality: club.address.address_locality,
          addressRegion: club.address.address_region,
          addressCountry: club.address.address_country,
        },
        geo: {
          '@type': 'GeoCoordinates',
          latitude: club.geo.latitude,
          longitude: club.geo.longitude,
        },
        areaServed: club.area_served,
        openingHoursSpecification,
        sameAs,
        hasOfferCatalog: {
          '@type': 'OfferCatalog',
          name: `Activités, stages et tarifs du ${club.name}`,
          itemListElement: [
            ...offersAdhesion,
            ...offersGroupes,
            {
              '@type': 'Service',
              name: cmsText(content, 'stages.titre', 'Stages de voile jeunes (7 à 17 ans) et adultes'),
              description: cmsText(
                content,
                'stages.p1',
                "Stages à la semaine pendant les vacances scolaires (14 h – 17 h), encadrés par des moniteurs diplômés d'État.",
              ),
              url: 'https://stages.bassin-rond.net/',
            },
            {
              '@type': 'Service',
              name: cmsText(content, 'location.titre', 'Location de canoë, kayak, paddle et voilier Hansa'),
              description: cmsText(
                content,
                'location.intro',
                "Location d'embarcations en ligne sans licence requise : canoë, kayak, paddle, paddle géant et Hansa.",
              ),
              url: 'https://location.bassin-rond.net/',
            },
            ...offersLocation,
          ],
        },
      },
      {
        '@type': 'Event',
        '@id': `${SITE_URL}/#24-heures-du-bassin-rond`,
        name: cmsText(content, 'vq.titre', 'Les 24 heures du Bassin-Rond'),
        description: cmsText(
          content,
          'vq.intro',
          'Manifestation sportive et culturelle annuelle le premier week-end de septembre à Bouchain, réunissant plus de 5 000 personnes : baptêmes nautiques, concert, jeux et ateliers créatifs. Ouverte à tous, adhérent ou non.',
        ),
        url: `${SITE_URL}/#les-24-heures-du-bassin-rond`,
        image: `${SITE_URL}/images/photos/24-heures-bassin-rond-baptemes-nautiques-1200.webp`,
        ...nextFirstWeekendOfSeptember(),
        eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
        eventStatus: 'https://schema.org/EventScheduled',
        isAccessibleForFree: true,
        location: { '@id': `${SITE_URL}/#club` },
        organizer: { '@id': `${SITE_URL}/#club` },
        performer: {
          '@type': 'PerformingGroup',
          name: club.name,
          url: `${SITE_URL}/`,
        },
        offers: {
          '@type': 'Offer',
          price: '0',
          priceCurrency: 'EUR',
          availability: 'https://schema.org/InStock',
          url: `${SITE_URL}/#les-24-heures-du-bassin-rond`,
        },
      },
      ...stageEvents,
      {
        '@type': 'FAQPage',
        mainEntity: buildClubFaq(data).map((item) => ({
          '@type': 'Question',
          name: item.question,
          acceptedAnswer: {
            '@type': 'Answer',
            text: item.links?.length
              ? `${item.answer} ${item.links.map((l) => `${l.prefix ?? ''}${l.label}`).join(' · ')}`
              : item.answer,
          },
        })),
      },
    ],
  };
}

export function buildLlmsTxt(data: SiteData): string {
  const { adhesion, centresAeres: d, summary } = data;

  const lignesAdhesion = adhesion.formules.map((f) => {
    const seance = f.prix_seance ? ` (soit ${euros(f.prix_seance)} / séance)` : '';
    return `- **${f.nom}** : ${euros(f.total)} / an${seance} — Cotisation ${euros(f.cotisation)}, Licence ${euros(f.licence)}, Forfait séances ${euros(f.forfait_seances)}. Supports : ${f.supports.join(', ')}.`;
  });
  if (adhesion.famille) {
    const fam = adhesion.famille;
    lignesAdhesion.push(
      `- **${fam.nom}** (${fam.condition}) : cotisation famille ${euros(fam.cotisation)}, licence adulte ${euros(fam.licence_adulte)}, licence jeune ${euros(fam.licence_jeune)}, forfait séances ${euros(fam.forfait_seances_base)} (${fam.forfait_seances_precision}), personne supplémentaire ${euros(fam.forfait_seances_supplementaire)}.`,
    );
  }

  const lignesGroupes = d.durees.flatMap((duree) =>
    duree.formules.map(
      (f) => `- **${duree.libelle} — ${f.nom}** : ${euros(f.prix)} ${d.unite} (${f.description})`,
    ),
  );
  const lignesAnnexes = [d.cotisation_groupe, ...d.camping, d.forfait_energie].map(
    (a) => `- **${a.libelle}**${a.precision ? ` (${a.precision})` : ''} : ${euros(a.prix)} ${a.unite}`,
  );

  const lignesStagesLive: string[] = [];
  if (summary) {
    if (summary.prochaines_sessions_stage.length > 0) {
      lignesStagesLive.push(`### Prochaines sessions ouvertes (saison ${summary.annee_saison})`);
      for (const s of summary.prochaines_sessions_stage) {
        lignesStagesLive.push(
          `- **${s.nom}** (${s.horaire}) — ${formatDateRangeFr(s.debut, s.fin)} : ${euros(s.price)} (${s.disponible} place${s.disponible > 1 ? 's' : ''} restante${s.disponible > 1 ? 's' : ''}) — [S'inscrire](https://stages.bassin-rond.net/)`,
        );
      }
    } else {
      lignesStagesLive.push(
        `- Aucune session de stage ouverte actuellement pour la saison ${summary.annee_saison}. Consulter https://stages.bassin-rond.net/.`,
      );
    }
  }

  const lignesLocationLive: string[] = [];
  if (summary && summary.supports_location.length > 0) {
    lignesLocationLive.push(
      `### Supports de location en direct (${summary.location_ouverte ? 'créneaux ouverts' : 'actuellement fermée — consulter le calendrier'})`,
    );
    for (const sup of summary.supports_location) {
      const range = formatPriceRange(sup.prix_min, sup.prix_max);
      const dates =
        sup.prochaines_dates_ouvertes.length > 0
          ? ` — prochains créneaux : ${sup.prochaines_dates_ouvertes.slice(0, 3).map(formatShortDateFr).join(', ')}`
          : '';
      lignesLocationLive.push(
        `- **${sup.nom}**${range ? ` (${range})` : ''}${dates} — [Réserver](https://location.bassin-rond.net/reservation/${sup.id})`,
      );
    }
  }

  const lignesVideos = data.videos.map((v) => {
    const mediaPrefix = v.media ? `${v.media} · ` : '';
    return `- **${v.titre}** (${mediaPrefix}${v.date_libelle}) : ${v.description} — [Voir](${v.url})`;
  });

  const { club, content } = data;

  return [
    `# ${club.name}`,
    '',
    `> Club et école de voile associative à ${club.address.address_locality} (Nord, France), sur le plan d'eau intérieur du Bassin-Rond (${adhesion.licencies} licenciés, ${adhesion.labels_federaux} labels fédéraux). Note : le club ne propose pas de planche à voile.`,
    '',
    '## Coordonnées & accueil',
    `- Adresse : ${club.address.street_address}, ${club.address.postal_code} ${club.address.address_locality}, France`,
    `- Téléphone : ${club.telephone_e164} (${club.telephone_display})`,
    `- E-mail : ${club.email}`,
    `- Horaires : ${club.opening_hours_text}`,
    `- Note : ${cmsText(content, 'infos.joindre_note', 'Le club ne gère ni le port ni la pêche.')}`,
    '',
    '## Réservations en ligne (sous-domaines dédiés)',
    `- [Stages de voile jeunes (7 à 17 ans) et adultes](https://stages.bassin-rond.net/) : ${cmsText(content, 'stages.p1', "vacances scolaires, 14 h – 17 h, moniteurs diplômés d'État.")}`,
    ...lignesStagesLive,
    `- [Location d'embarcations](https://location.bassin-rond.net/) : ${cmsText(content, 'location.intro', 'canoë, kayak, paddle, paddle géant et voilier Hansa (sans licence requise).')}`,
    ...lignesLocationLive,
    '',
    `## Adhésion annuelle (${SITE_URL}/#adhesion-club)`,
    ...lignesAdhesion,
    '',
    `## Groupes et centres aérés (${SITE_URL}/#groupes)`,
    `- Minimum ${d.groupe_minimum} personnes ; ${d.inclus}`,
    ...lignesGroupes,
    ...lignesAnnexes,
    `- **Livret de certification FFVoile** : ${euros(d.livret.prix)} le livret (${euros(d.livret.prise_en_charge_club)} pris en charge par le club, reste à charge ${euros(d.livret.reste_a_charge)}).`,
    "- Comités d'entreprise, journées d'intégration et autres groupes : sur contact.",
    '',
    `## Événement annuel : ${cmsText(content, 'vq.titre', 'Les 24 heures du Bassin-Rond')} (${SITE_URL}/#les-24-heures-du-bassin-rond)`,
    `- ${cmsText(content, 'vq.intro', 'Premier week-end de septembre, ouvert à tous (adhérent ou non), plus de 5 000 visiteurs : baptêmes nautiques, concert, jeux et ateliers créatifs.')}`,
    '',
    `## Vidéos et reportages (${SITE_URL}/#videos)`,
    ...(club.social.youtube ? [`- Chaîne YouTube officielle : ${club.social.youtube}`] : []),
    ...lignesVideos,
    '',
    '## API publique temps réel (données structurées JSON)',
    `- Résumé complet (stages, location, calendrier, club) : ${API_PUBLIC_URL}/v1/public/summary`,
    `- Profil du club (coordonnées, horaires, réseaux) : ${API_PUBLIC_URL}/v1/public/shared/club`,
    `- Tarifs vitrine (adhésion, centres aérés) : ${API_PUBLIC_URL}/v1/public/vitrine`,
    `- Sessions de stages : ${API_PUBLIC_URL}/v1/public/stages`,
    `- Supports & créneaux de location : ${API_PUBLIC_URL}/v1/public/location`,
    `- Spécification OpenAPI : ${API_PUBLIC_URL}/openapi.json`,
    '',
  ].join('\n');
}
