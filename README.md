# Site vitrine du CDPA Bassin-Rond (`www.bassin-rond.net`)

Site vitrine du club de voile **CDPA Bassin-Rond** à Bouchain, servi en **Astro SSR** (`@astrojs/node` standalone + PM2) derrière Apache sur VPS Contabo.

## Architecture & données

- **Source de vérité** : `bassin-rond-api` (`/v1/public/vitrine`, `/v1/public/shared/club`, `/v1/public/summary`, `/v1/public/stages`) avec cache court en mémoire (`PUBLIC_CACHE_MAX_AGE=30`) et valeurs de repli intégrées dans `src/lib/api.ts`.
- **Éditeur visuel (`/editer`)** : activé via un lien magique généré par `bassin-rond-agent` (`/editer` sur Slack, session de 30 min). Permet l'édition en direct des textes, photos (conversion WebP 480/780/1200/1800 px via `sharp`, stockées dans `VITRINE_MEDIA_DIR`), tarifs (`adhesion`, `centres-aeres`), flotte, vidéos et profil club partagé (`shared.club_profile`), avec historique de révisions et restauration.
- **SEO & Agents IA** : `index.astro` (HTML + JSON-LD `@graph`), `llms.txt.ts`, `robots.txt.ts` et `sitemap.xml.ts`.

## Organisation

```text
BR/BR/
├── astro.config.mjs           # Astro SSR (output: 'server', @astrojs/node standalone)
├── ecosystem.config.cjs       # Configuration PM2 (VPS Contabo)
├── scripts/
│   ├── prepare-assets.mjs     # Génère public/ (WebP, favicons, CSS/JS minifiés) + photo-variants.json
│   └── check-budget.mjs       # Garde-fou de poids sur dist/client/
├── site/                      # Sources assets (css/, js/, cms/editor.{js,css}, fonts/, images/)
└── src/
    ├── lib/                   # api.ts, cms.ts, cmsAuth.ts, cmsProxy.ts, format.ts, rateLimit.ts, seo.ts
    └── pages/
        ├── index.astro        # Page vitrine SSR complète
        ├── api/alertes.ts     # Inscription aux alertes stages/location
        ├── api/cms/           # Endpoints authentifiés de l'éditeur visuel
        ├── cgv/[slug].ts      # Diffusion PDF CGV & mentions légales
        ├── media/vitrine/     # Diffusion des photos uploadées depuis VITRINE_MEDIA_DIR
        ├── llms.txt.ts        # Résumé temps réel pour crawlers / agents IA
        ├── robots.txt.ts      # Contrôlé par INDEXABLE (true/false)
        └── sitemap.xml.ts
```

*(Ne jamais éditer `public/` ni `dist/`, qui sont régénérés par `scripts/prepare-assets.mjs` et `astro build`.)*

## Travailler en local

```bash
cp .env.example .env
pnpm install
pnpm run dev           # Prépare public/ si besoin puis lance astro dev
pnpm run build         # Prépare public/ puis build SSR dans dist/
pnpm run check:budget  # Vérifie les budgets de poids dans dist/client/
pnpm run preview       # Lance dist/server/entry.mjs avec .env
```

## Mise en ligne & déploiement

- **Déploiement** : GitHub Actions (`.github/workflows/deploy-vps.yml`) via `rsync` + PM2 sur VPS Contabo (`/var/www/preview.bassin-rond.net`).
- **Médias CMS** : `VITRINE_MEDIA_DIR` doit pointer hors du dossier déployé par `rsync --delete` (sur le VPS : `/var/www/vitrine-media`).
- **Indexation** : laisser `INDEXABLE=false` en pré-lancement (`noindex` + `robots.txt` bloquant) ; passer `INDEXABLE=true` lors de la bascule finale.
