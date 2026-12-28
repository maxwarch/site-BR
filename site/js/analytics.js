// CDPA Bassin-Rond — Mesure d'audience Umami (one-page, sans cookie, zéro PII).
(() => {
  const APP_PREFIX = '/vitrine';

  const isBlocked = () => document.body?.dataset?.cmsEdit === 'true';

  const cleanUrl = (raw) => {
    try {
      const u = new URL(raw || window.location.href, window.location.origin);
      const path = u.pathname === '/' ? '' : u.pathname;
      return `${APP_PREFIX}${path}`;
    } catch {
      return APP_PREFIX;
    }
  };

  window.brUmamiBeforeSend = (_type, payload) => {
    if (isBlocked() || !payload) return false;
    return {
      ...payload,
      url: cleanUrl(payload.url),
    };
  };

  const track = (name, data) => {
    if (isBlocked()) return;
    if (typeof window.umami?.track === 'function') {
      try {
        window.umami.track(name, data);
      } catch {
        // Silencieux si le tracker est indisponible
      }
    }
  };

  const getSectionId = (el) => {
    const sec = el?.closest?.('section');
    if (!sec) return 'header_footer';
    if (sec.id) return sec.id;
    if (sec.classList.contains('hero')) return 'hero';
    return 'other';
  };

  // 1. Visibilité et temps d'attention par section (IntersectionObserver)
  const sections = [
    document.querySelector('section.hero'),
    ...document.querySelectorAll('section[data-section][id]'),
  ].filter(Boolean);

  if ('IntersectionObserver' in window && sections.length > 0) {
    const viewed = new Set();
    const currentlyVisible = new Set();
    const enterTimes = new Map();
    const accumulatedMs = new Map();
    const dwellTimers = new Map();
    let lastFlushedKey = '';

    const getId = (sec) => sec.id || (sec.classList.contains('hero') ? 'hero' : 'other');

    const pauseTimers = () => {
      const now = Date.now();
      for (const [id, start] of enterTimes.entries()) {
        const delta = now - start;
        if (delta >= 500) accumulatedMs.set(id, (accumulatedMs.get(id) || 0) + delta);
      }
      enterTimes.clear();
    };

    const observer = new IntersectionObserver(
      (entries) => {
        const now = Date.now();
        for (const entry of entries) {
          const sec = entry.target;
          const id = getId(sec);
          if (entry.isIntersecting && entry.intersectionRatio >= 0.35) {
            currentlyVisible.add(id);
            if (document.visibilityState === 'visible' && !enterTimes.has(id)) {
              enterTimes.set(id, now);
            }
            if (!viewed.has(id) && !dwellTimers.has(id)) {
              const timer = window.setTimeout(() => {
                dwellTimers.delete(id);
                if (currentlyVisible.has(id) && document.visibilityState === 'visible' && !viewed.has(id)) {
                  viewed.add(id);
                  track('vitrine_section_view', { section: id });
                }
              }, 1000);
              dwellTimers.set(id, timer);
            }
          } else {
            currentlyVisible.delete(id);
            if (dwellTimers.has(id)) {
              clearTimeout(dwellTimers.get(id));
              dwellTimers.delete(id);
            }
            if (enterTimes.has(id)) {
              const delta = now - enterTimes.get(id);
              enterTimes.delete(id);
              if (delta >= 500) {
                accumulatedMs.set(id, (accumulatedMs.get(id) || 0) + delta);
              }
            }
          }
        }
      },
      { threshold: [0, 0.35, 0.6] },
    );

    sections.forEach((sec) => observer.observe(sec));

    const flushEngagement = () => {
      pauseTimers();

      let topId = null;
      let topSec = 0;
      for (const [id, ms] of accumulatedMs.entries()) {
        const secs = Math.round(ms / 1000);
        if (secs > topSec) {
          topSec = secs;
          topId = id;
        }
      }
      if (!topId || topSec < 3) return;
      const key = `${topId}:${Math.min(topSec, 600)}:${viewed.size}`;
      if (key === lastFlushedKey) return;
      lastFlushedKey = key;
      track('vitrine_section_engaged', {
        section: topId,
        seconds: Math.min(topSec, 600),
        sections_viewed: viewed.size,
      });
    };

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') {
        flushEngagement();
      } else if (document.visibilityState === 'visible') {
        const now = Date.now();
        for (const id of currentlyVisible) {
          if (!enterTimes.has(id)) enterTimes.set(id, now);
        }
      }
    });
    window.addEventListener('pagehide', flushEngagement);
  }

  // 2. Clics (navigation, CTA vers tunnels, vidéos, contacts, PDF CGV, filtres)
  document.addEventListener(
    'click',
    (e) => {
      const target = e.target;
      if (!target || typeof target.closest !== 'function') return;

      // Ouverture modale vidéo
      const videoTrigger = target.closest('[data-video-modal]');
      if (videoTrigger) {
        track('vitrine_video_open', {
          titre: (videoTrigger.dataset.videoTitre || '').slice(0, 80),
          format: videoTrigger.dataset.videoFormat || 'standard',
        });
        return;
      }

      // Filtre public sur les sessions de stages live
      const filterBtn = target.closest('[data-filter-public]');
      if (filterBtn) {
        track('vitrine_stages_filter', {
          type: 'public',
          valeur: filterBtn.dataset.filterPublic || 'all',
        });
        return;
      }

      const link = target.closest('a[href]');
      if (!link) return;
      const href = link.getAttribute('href') || '';
      const section = getSectionId(link);

      // Navigation interne (menu / rail / ancres)
      if (href.startsWith('#') && href.length > 1) {
        const source = link.closest('.rail')
          ? 'rail'
          : link.closest('.nav')
            ? 'menu'
            : section;
        track('vitrine_nav_click', { target: href.slice(1), source });
        return;
      }

      // Sorties vers les tunnels location / stages
      if (/^https?:\/\/(staging-)?location\.bassin-rond\.net/i.test(href)) {
        track('vitrine_cta_click', { destination: 'location', source_section: section });
        return;
      }
      if (/^https?:\/\/(staging-)?stages\.bassin-rond\.net/i.test(href)) {
        track('vitrine_cta_click', { destination: 'stages', source_section: section });
        return;
      }

      // Contacts & documents légaux
      if (href.startsWith('tel:')) {
        track('vitrine_contact_click', { type: 'telephone', source_section: section });
        return;
      }
      if (href.startsWith('mailto:')) {
        track('vitrine_contact_click', { type: 'email', source_section: section });
        return;
      }
      if (href.startsWith('/cgv/')) {
        track('vitrine_contact_click', {
          type: 'pdf',
          document: href.replace('/cgv/', ''),
        });
        return;
      }
      if (/google\.[^/]+\/maps|maps\.app\.goo\.gl/i.test(href)) {
        track('vitrine_contact_click', { type: 'itineraire', source_section: section });
      }
    },
    true,
  );

  // 3. Filtre saison (select) sur les sessions de stages
  document.addEventListener('change', (e) => {
    const sel = e.target?.closest?.('[data-filter-saison]');
    if (sel) {
      const label = sel.options?.[sel.selectedIndex]?.textContent?.trim() || sel.value;
      track('vitrine_stages_filter', { type: 'saison', valeur: label.slice(0, 60) });
    }
  });

  // 4. Inscription alerte email réussie (émis par main.js, zéro email transmis)
  window.addEventListener('br:alerte-subscribed', (e) => {
    const type = e?.detail?.type || 'unknown';
    track('vitrine_alerte_submit', { type });
  });
})();
