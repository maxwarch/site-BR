# Guide de Contexte : Site Vitrine (`BR`)

Guide de référence pour le site vitrine **CDPA Bassin-Rond** (`www.bassin-rond.net`).
- Source de vérité des données : **`../bassin-rond-api/`** (PostgreSQL 16 + FastAPI, voir [../AGENTS.md](../AGENTS.md) et [../docs/adr/0003-br-astro-ssr-pour-seo-et-agents-ia.md](../docs/adr/0003-br-astro-ssr-pour-seo-et-agents-ia.md)).
- Agent d'administration Slack/CLI (`/editer`, `/video`, gestion tarifs/flotte/club/textes) : **`../bassin-rond-agent/`** (domaine `vitrine`, voir [../bassin-rond-agent/AGENTS.md](../bassin-rond-agent/AGENTS.md)).

### Documentation spécialisée (à lire selon la tâche)

- Pour toute décision produit, offre du club, flotte, ton ou contraintes éditoriales 👉 lire [PRODUCT.md](./PRODUCT.md).
- Pour le système visuel, palette, typographie ou composants UI 👉 lire [DESIGN.md](./DESIGN.md).
- Pour l'architecture détaillée de l'agent unifié 👉 lire [../bassin-rond-agent/AGENTS.md](../bassin-rond-agent/AGENTS.md).

---

## 1. 🌐 Architecture : `BR/`

### Mission & Rôle
Site vitrine `www.bassin-rond.net` du **CDPA Bassin-Rond** (association et école de voile à Bouchain), servi en **Astro SSR** derrière Apache (PM2, `dist/server/entry.mjs`).
Consomme `bassin-rond-api` (`/v1/public/vitrine`, `/v1/public/summary`, `/v1/public/stages`) en SSR avec cache court (`PUBLIC_CACHE_MAX_AGE=30`, `Cache-Control: public, max-age=30, stale-while-revalidate=60`) afin que le HTML brut, le JSON-LD et `/llms.txt` exposent en direct :
- Les tarifs d'adhésion et centres aérés (`vitrine`), la flotte, les vidéos/reportages et les blocs CMS (`textes_vitrine`, photos).
- Les coordonnées, horaires d'accueil et réseaux sociaux partagés (`shared.club_profile`).
- Les prochaines sessions ouvertes de stages (`stages`) et les supports/tarifs/disponibilités de location (`location`).

Aucune vente ni paiement sur ce site : les réservations renvoient vers `stages.bassin-rond.net` et `location.bassin-rond.net`.

### Stack Technique
- **Framework** : Astro SSR (`output: 'server'`, `@astrojs/node` mode `standalone`) + TypeScript.
- **Assets (`scripts/prepare-assets.mjs`)** : génère `public/` depuis `site/` (WebP `480/780/1200/1800` px via `sharp` + manifeste `src/lib/photo-variants.json`, favicons PNG, polices WOFF2, CSS & JS minifiés via `esbuild`).
- **Gestionnaire de paquets** : `pnpm`.
- **Déploiement** : GitHub Actions (`.github/workflows/deploy-vps.yml`) via `rsync` + PM2 (`ecosystem.config.cjs`) sur VPS Contabo.

### Commandes Clés
```bash
cd BR
pnpm run dev           # Prépare public/ si besoin puis lance astro dev
pnpm run build         # Prépare public/ puis astro build -> dist/
pnpm run check:budget  # Vérifie les budgets de poids dans dist/client/
pnpm run preview       # Lance le serveur Node SSR (dist/server/entry.mjs) avec .env
```

### Structure des Fichiers
```text
BR/
├── astro.config.mjs           # Astro SSR (output: 'server', @astrojs/node standalone)
├── ecosystem.config.cjs       # Configuration PM2 pour VPS Contabo
├── package.json
├── .env / .env.example        # HOST, PORT, BASSIN_ROND_API_URL, BASSIN_ROND_VITRINE_TOKEN, VITRINE_MEDIA_DIR, INDEXABLE, PUBLIC_CACHE_MAX_AGE
├── scripts/
│   ├── prepare-assets.mjs     # Génère public/ (WebP, favicons, CSS/JS minifiés) + photo-variants.json
│   └── check-budget.mjs       # Garde-fou anti-régression sur dist/client/
├── site/                      # Sources assets (css/style.css, js/main.js, cms/editor.{js,css}, fonts/, images/)
└── src/
    ├── lib/
    │   ├── api.ts             # Client HTTP bassin-rond-api (TTL cache + valeurs par défaut)
    │   ├── cms.ts             # Résolution des blocs texte/image CMS et valeurs par défaut
    │   ├── cmsAuth.ts         # Session d'édition CMS (/editer) + vérification HMAC/cookie
    │   ├── cmsProxy.ts        # Proxy authentifié vers /v1/internal/* (adhesion, centres-aeres, club, flotte, videos)
    │   ├── format.ts          # Formatage euros, dates FR, attributs srcset WebP
    │   ├── rateLimit.ts       # Rate limiting des endpoints CMS / alertes
    │   └── seo.ts             # JSON-LD @graph, llms.txt, robots.txt, sitemap.xml
    └── pages/
        ├── index.astro        # Page vitrine SSR complète (+ mode édition visuelle, sessions 30 min)
        ├── api/alertes.ts     # Inscription aux alertes stages/location (proxy vers bassin-rond-api)
        ├── api/cms/           # Routes SSR authentifiées (enter, publish, upload, adhesion, centres-aeres, club, flotte, videos, revisions, restore, logout)
        ├── cgv/[slug].ts      # Diffusion PDF CGV & mentions légales
        ├── media/vitrine/[file].ts  # Diffusion des photos WebP uploadées depuis VITRINE_MEDIA_DIR
        ├── llms.txt.ts        # Résumé temps réel pour crawlers / agents IA + liens API
        ├── robots.txt.ts      # Pilote INDEXABLE (pre-launch vs prod)
        ├── sitemap.xml.ts     # Sitemap XML dynamique
        └── maquettes/d-journee/index.ts  # Redirection 301 historique -> /
```

### Règles & Points de Vigilance du Site
- **Sources vs générés** : Éditer le CSS/JS/photos dans `site/` et les pages dans `src/` — ne jamais éditer `public/` ni `dist/`.
- **Pre-launch SEO** : `INDEXABLE=false` dans `.env` injecte `noindex` + `robots.txt` bloquant. Passer `INDEXABLE=true` lors de la mise en ligne définitive.
- **Contraintes métier clés (`PRODUCT.md`)** : Le club ne propose plus de planche à voile (n'en mentionner ni montrer aucune) ; l'adhésion se fait sur contact ; les infos `stages`/`location` affichées proviennent toujours en direct de `bassin-rond-api` (jamais codées en dur).
- **Règle Git stricte** : Ne jamais exécuter `git commit` ou `git push` sans demande explicite de l'utilisateur.
