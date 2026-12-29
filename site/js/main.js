// CDPA Bassin-Rond — le fond de page change progressivement d'une section à l'autre.
(() => {
  // Listes de vidéos : replier avant la première mesure pour éviter une double passe de mise en page
  const toggles = [];
  document.querySelectorAll('[data-plie]').forEach((liste) => {
    const max = Number(liste.dataset.plie);
    const extra = [...liste.children].slice(max);
    const bouton = document.querySelector(`.voir-plus[aria-controls="${liste.id}"]`);
    if (!extra.length || !bouton) return;
    const plus = bouton.textContent;
    const moins = plus.replace('Voir plus', 'Voir moins');
    const regler = (ouvert) => {
      extra.forEach((li) => { li.hidden = !ouvert; });
      bouton.setAttribute('aria-expanded', String(ouvert));
      bouton.textContent = ouvert ? moins : plus;
    };
    regler(false);
    bouton.hidden = false;
    toggles.push({ bouton, regler });
  });

  const root = document.documentElement;
  const header = document.querySelector('.top');
  const rail = document.querySelector('.rail');
  const railLinks = [...document.querySelectorAll('.rail a')];
  const navLinks = [...document.querySelectorAll('.nav a')];
  const sun = document.querySelector('.rail__sun');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');

  // Teinte de fond propre à chaque section (jamais crème, jamais nuit)
  const GROUND = {
    lieu: '#dbe7ef',
    stages: '#e6f2f8',
    groupes: '#e1efe3',
    location: '#d6ecf6',
    'adhesion-club': '#ffe6a0',
    'les-24-heures-du-bassin-rond': '#cfe8f7',
    videos: '#e4eef8',
    infos: '#e9f1f4',
  };
  const ORDER = Object.keys(GROUND);
  const sections = ORDER.map((id) => document.getElementById(id));

  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const GROUND_RGB = ORDER.map((k) => hex(GROUND[k]));
  const mix = (a, b, t) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(' ')})`;

  let tops = [];
  let dots = [];
  let headerH = 0;
  let scrollBottomThreshold = 0;
  let prevHeaderReal = '';
  const prevMargins = new Array(sections.length).fill('');

  const measure = () => {
    // Phase de lecture groupée (zéro reflow forcé entre lectures et écritures)
    const sy = scrollY;
    const nextHeaderH = header.offsetHeight;
    const nextScrollBottom = document.documentElement.scrollHeight - 2;
    const marginPlans = sections.map((sec) => {
      if (!sec || sec.firstElementChild?.matches('.plein')) return null;
      const debut = sec.getBoundingClientRect().top;
      const reperes = [...sec.querySelectorAll('h2, figure')].slice(0, 3).map((el) => el.getBoundingClientRect().top - debut);
      if (!reperes.length) return null;
      return `${-Math.max(0, Math.min(...reperes) - 32)}px`;
    });
    const nextTops = sections.map((el) => (el ? el.getBoundingClientRect().top + sy : 0));
    const box = rail.getBoundingClientRect();
    const dotWidth = railLinks[0] ? (parseFloat(getComputedStyle(railLinks[0], '::after').width) || 16) : 16;
    const vertical = box.height > box.width;
    const nextDots = railLinks.map((a) => {
      const r = a.getBoundingClientRect();
      return vertical
        ? { x: r.right - box.left - dotWidth / 2, y: r.top - box.top + r.height / 2 }
        : { x: r.left - box.left + r.width / 2, y: r.top - box.top + r.height / 2 };
    });

    // Phase d'écriture groupée (uniquement si la valeur a changé)
    headerH = nextHeaderH;
    scrollBottomThreshold = nextScrollBottom;
    tops = nextTops;
    dots = nextDots;

    const nextHeaderReal = `${nextHeaderH}px`;
    if (nextHeaderReal !== prevHeaderReal) {
      prevHeaderReal = nextHeaderReal;
      root.style.setProperty('--header-real', nextHeaderReal);
    }
    sections.forEach((sec, idx) => {
      const val = marginPlans[idx];
      if (val !== null && val !== prevMargins[idx]) {
        prevMargins[idx] = val;
        sec.style.scrollMarginTop = val;
      }
    });
  };

  let prevSunX = '';
  let prevSunY = '';
  let prevSunTurn = '';
  // Le soleil se pose sur le point de la section courante et glisse vers le suivant
  const placeSun = (f, sy) => {
    if (!dots.length) return;
    const i = Math.min(Math.floor(f), dots.length - 1);
    const t = reduce.matches || i >= dots.length - 1 ? 0 : f - i;
    const a = dots[i], b = dots[Math.min(i + 1, dots.length - 1)];
    const x = `${(a.x + (b.x - a.x) * t).toFixed(1)}px`;
    const y = `${(a.y + (b.y - a.y) * t).toFixed(1)}px`;
    if (x !== prevSunX) { prevSunX = x; sun.style.setProperty('--sun-x', x); }
    if (y !== prevSunY) { prevSunY = y; sun.style.setProperty('--sun-y', y); }
    if (!reduce.matches) {
      const turn = `${(sy / 6) % 360}deg`;
      if (turn !== prevSunTurn) { prevSunTurn = turn; sun.style.setProperty('--sun-turn', turn); }
    }
  };

  // Indice fractionnaire de y dans la liste croissante des débuts de section
  const progress = (y) => {
    if (y <= tops[0]) return 0;
    for (let i = 0; i < tops.length - 1; i++) {
      if (y < tops[i + 1]) return i + (y - tops[i]) / (tops[i + 1] - tops[i]);
    }
    return tops.length - 1;
  };

  let ticking = false;
  let prevGround = '';
  let prevProgress = '';
  let prevCurrent = -1;
  let prevRailOn = null;
  let prevHeaderScrolled = null;

  const paint = () => {
    ticking = false;
    const sy = scrollY;
    // Même repère que l'ancrage des liens (en-tête + marge de défilement)
    // +2 px de tolérance : un ancrage tombe parfois une fraction de pixel avant le début de section
    const y = sy + headerH + 2;
    let f = progress(y);
    if (sy + innerHeight >= scrollBottomThreshold) f = ORDER.length - 1;
    if (reduce.matches) f = Math.floor(f);
    const i = Math.min(Math.floor(f), ORDER.length - 2);
    const t = Math.min(Math.max(f - i, 0), 1);
    // La couleur glisse pendant la seconde moitié de chaque section
    const eased = t < 0.5 ? 0 : (t - 0.5) * 2;
    const nextGround = mix(GROUND_RGB[i], GROUND_RGB[i + 1], eased);
    if (nextGround !== prevGround) {
      prevGround = nextGround;
      root.style.setProperty('--ground', nextGround);
    }
    const nextProgress = (f / (ORDER.length - 1)).toFixed(2);
    if (nextProgress !== prevProgress) {
      prevProgress = nextProgress;
      root.style.setProperty('--progress', nextProgress);
    }
    placeSun(f, sy);

    // L'étiquette suit le point le plus proche du soleil, pour qu'ils ne se contredisent jamais
    const current = y >= tops[0] ? Math.min(Math.round(f), ORDER.length - 1) : -1;
    if (current !== prevCurrent) {
      prevCurrent = current;
      railLinks.forEach((a, k) => a.setAttribute('aria-current', k === current ? 'true' : 'false'));
      const activeHref = current >= 0 ? `#${ORDER[current]}` : '';
      navLinks.forEach((a) => a.setAttribute('aria-current', a.getAttribute('href') === activeHref ? 'true' : 'false'));
    }
    const railOn = sy > innerHeight * 0.6;
    if (railOn !== prevRailOn) {
      prevRailOn = railOn;
      rail.classList.toggle('is-on', railOn);
    }
    const headerScrolled = sy > 24;
    if (headerScrolled !== prevHeaderScrolled) {
      prevHeaderScrolled = headerScrolled;
      header.classList.toggle('is-scrolled', headerScrolled);
    }
  };
  const request = () => { if (!ticking) { ticking = true; requestAnimationFrame(paint); } };

  measure();
  paint();
  addEventListener('scroll', request, { passive: true });
  const remeasure = () => { measure(); request(); };
  addEventListener('resize', remeasure);
  rail.addEventListener('transitionend', remeasure);
  addEventListener('load', remeasure);
  reduce.addEventListener?.('change', request);
  if ('ResizeObserver' in window) {
    let roSkip = true;
    new ResizeObserver(() => {
      if (roSkip) { roSkip = false; return; }
      remeasure();
    }).observe(document.body);
  }

  // Menu mobile
  const menu = document.querySelector('.menu');
  const nav = document.querySelector('.nav');
  const close = () => { menu.setAttribute('aria-expanded', 'false'); nav.classList.remove('is-open'); };
  menu?.addEventListener('click', () => {
    const open = menu.getAttribute('aria-expanded') !== 'true';
    menu.setAttribute('aria-expanded', String(open));
    nav.classList.toggle('is-open', open);
  });
  nav?.addEventListener('click', (e) => { if (e.target.closest('a')) close(); });
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && nav.classList.contains('is-open')) { close(); menu.focus(); }
  });

  // Clic sur « Voir plus » : déplie sans faire bouger la page
  toggles.forEach(({ bouton, regler }) => {
    bouton.addEventListener('click', () => {
      const ouvrir = bouton.getAttribute('aria-expanded') !== 'true';
      const avant = bouton.getBoundingClientRect().top;
      regler(ouvrir);
      if (!ouvrir) {
        const ecart = bouton.getBoundingClientRect().top - avant;
        if (ecart) window.scrollTo({ top: window.scrollY + ecart, behavior: 'instant' });
      }
      remeasure();
    });
  });
})();

// Ancres internes : défilement doux pour un saut court, saut direct quand la cible est loin
(() => {
  document.addEventListener('click', (e) => {
    const lien = e.target.closest('a[href^="#"]');
    if (!lien || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const id = decodeURIComponent(lien.getAttribute('href').slice(1));
    const cible = id ? document.getElementById(id) : null;
    if (!cible) return;
    const depart = window.scrollY;
    // Position d'arrivée exacte (marges d'ancrage comprises), mesurée sans peindre
    if (id === 'top') window.scrollTo({ top: 0, behavior: 'instant' });
    else cible.scrollIntoView({ behavior: 'instant', block: 'start' });
    const arrivee = window.scrollY;
    window.scrollTo({ top: depart, behavior: 'instant' });
    const elan = window.innerHeight * 0.9;
    if (Math.abs(arrivee - depart) <= elan * 1.5) return; // court : le défilement doux natif suffit
    e.preventDefault();
    // L'entrée d'historique est créée AVANT de bouger : le navigateur y mémorise la position
    // de départ, et le bouton « Retour » ramène bien à la section d'où l'on vient
    history.pushState(null, '', `#${id}`);
    // Long : saut direct jusqu'à un écran de la cible, puis la fin du trajet en douceur
    const sens = arrivee > depart ? 1 : -1;
    window.scrollTo({ top: arrivee - sens * elan, behavior: 'instant' });
    window.scrollTo({ top: arrivee, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  });
})();

// Modale vidéo/audio : lecture intégrée sans quitter le site
(() => {
  const dialog = document.getElementById('modale-video');
  if (!(dialog instanceof HTMLDialogElement)) return;
  const titreEl = document.getElementById('modale-video-titre');
  const metaEl = document.getElementById('modale-video-meta');
  const descEl = document.getElementById('modale-video-desc');
  const sceneEl = document.getElementById('modale-video-scene');
  const externeEl = document.getElementById('modale-video-externe');
  const fermerBtn = dialog.querySelector('[data-modale-fermer]');
  let declencheur = null;

  const extraireMedia = (rawUrl, format) => {
    let u;
    try {
      u = new URL(rawUrl, location.href);
    } catch {
      return null;
    }
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
    const host = u.hostname.replace(/^www\./, '').toLowerCase();
    const path = u.pathname;

    if (host === 'youtu.be') {
      const id = path.slice(1).split('/')[0];
      if (id) return { kind: 'iframe', src: `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?autoplay=1&rel=0`, audio: false };
    }
    if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com') {
      let id = u.searchParams.get('v');
      if (!id) {
        const m = path.match(/^\/(?:embed|shorts|live)\/([^/?#]+)/);
        if (m) id = m[1];
      }
      if (id) return { kind: 'iframe', src: `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?autoplay=1&rel=0`, audio: false };
    }
    if ((host === 'ultimedia.com' || host.endsWith('.ultimedia.com')) && path.includes('/iframe/')) {
      return { kind: 'iframe', src: u.href, audio: false };
    }
    if (host === 'vimeo.com' || host === 'player.vimeo.com') {
      const m = path.match(/(?:\/video)?\/(\d+)/);
      if (m) return { kind: 'iframe', src: `https://player.vimeo.com/video/${m[1]}?autoplay=1`, audio: false };
    }
    if (host === 'dailymotion.com' || host === 'dai.ly') {
      const m = host === 'dai.ly' ? path.match(/^\/([^/?#]+)/) : path.match(/\/video\/([^_/?#]+)/);
      if (m) return { kind: 'iframe', src: `https://geo.dailymotion.com/player.html?video=${encodeURIComponent(m[1])}`, audio: false };
    }
    if (host === 'w.soundcloud.com' && path.includes('/player/')) {
      const sc = new URL(u.href);
      if (!sc.searchParams.has('visual')) sc.searchParams.set('visual', 'true');
      if (!sc.searchParams.has('show_artwork')) sc.searchParams.set('show_artwork', 'true');
      sc.searchParams.set('auto_play', 'true');
      return { kind: 'iframe', src: sc.href, audio: true };
    }
    if (host === 'soundcloud.com' || host === 'm.soundcloud.com') {
      return {
        kind: 'iframe',
        src: `https://w.soundcloud.com/player/?url=${encodeURIComponent(u.href)}&visual=true&show_artwork=true&auto_play=true`,
        audio: true,
      };
    }
    if (/\.(mp4|webm|mov)(?:$|\?)/i.test(path)) {
      return { kind: 'video', src: u.href, audio: false };
    }
    if (/\.(mp3|ogg|wav|m4a)(?:$|\?)/i.test(path)) {
      return { kind: 'audio', src: u.href, audio: true };
    }
    return { kind: 'fallback', host, href: u.href, audio: format === 'audio' };
  };

  const ouvrir = (lien) => {
    const href = lien.getAttribute('href');
    if (!href) return;
    const titre = lien.dataset.videoTitre || 'Vidéo';
    const meta = lien.dataset.videoMeta || '';
    const desc = lien.dataset.videoDesc || '';
    const format = lien.dataset.videoFormat || 'video';

    titreEl.textContent = titre;
    if (meta) {
      metaEl.textContent = meta;
      metaEl.hidden = false;
    } else {
      metaEl.textContent = '';
      metaEl.hidden = true;
    }
    descEl.textContent = desc;

    sceneEl.className = 'modale-video__scene';
    sceneEl.replaceChildren();

    const media = extraireMedia(href, format);
    if (!media) {
      externeEl.hidden = true;
      externeEl.removeAttribute('href');
      sceneEl.classList.add('is-fallback');
      const p = document.createElement('p');
      p.textContent = 'Lien média invalide ou non pris en charge.';
      sceneEl.append(p);
    } else if (media.kind === 'fallback') {
      externeEl.hidden = false;
      externeEl.href = media.href;
      sceneEl.classList.add('is-fallback');
      const p = document.createElement('p');
      p.textContent = "Ce contenu s'ouvre sur sa plateforme d'origine.";
      const a = document.createElement('a');
      a.className = 'bouton bouton--plein';
      a.href = media.href;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.textContent = media.host ? `Ouvrir sur ${media.host}` : 'Ouvrir le média';
      sceneEl.append(p, a);
    } else if (media.kind === 'iframe') {
      externeEl.hidden = false;
      externeEl.href = media.src;
      if (media.audio) sceneEl.classList.add('is-audio');
      const iframe = document.createElement('iframe');
      iframe.src = media.src;
      iframe.title = titre;
      iframe.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
      iframe.sandbox = 'allow-scripts allow-same-origin allow-presentation allow-popups';
      iframe.allowFullscreen = true;
      iframe.referrerPolicy = 'strict-origin-when-cross-origin';
      sceneEl.append(iframe);
    } else if (media.kind === 'video') {
      externeEl.hidden = false;
      externeEl.href = media.src;
      const video = document.createElement('video');
      video.src = media.src;
      video.controls = true;
      video.autoplay = true;
      video.playsInline = true;
      sceneEl.append(video);
    } else if (media.kind === 'audio') {
      sceneEl.classList.add('is-audio');
      const audio = document.createElement('audio');
      audio.src = media.src;
      audio.controls = true;
      audio.autoplay = true;
      sceneEl.append(audio);
    }

    declencheur = lien;
    dialog.showModal();
  };

  document.addEventListener('click', (e) => {
    if (!(e.target instanceof Element)) return;
    const lien = e.target.closest('a[data-video-modal]');
    if (!lien || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    ouvrir(lien);
  });

  fermerBtn?.addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) dialog.close();
  });
  dialog.addEventListener('close', () => {
    sceneEl.replaceChildren();
    sceneEl.className = 'modale-video__scene';
    if (declencheur && typeof declencheur.focus === 'function') {
      declencheur.focus();
    }
    declencheur = null;
  });
})();

// Formulaires d'alerte e-mail (stages & location)
(() => {
  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const RESET_DELAY_MS = 5000;

  document.querySelectorAll('[data-alerte-form]').forEach((form) => {
    const box = form.closest('[data-alerte-box]');
    const input = form.querySelector('input[type="email"]');
    const btn = form.querySelector('button[type="submit"]');
    const btnLabel = btn?.querySelector('[data-alerte-btn-label]');
    const errEl = box?.querySelector('[data-alerte-erreur]');
    const okEl = box?.querySelector('[data-alerte-succes]');
    const okMsgEl = okEl?.querySelector('[data-alerte-succes-msg]');
    const mentionEl = box?.querySelector('[data-alerte-mention]');
    const type = form.dataset.alerteForm;
    if (!input || !btn || !type) return;

    const idleLabel = (btnLabel?.textContent || btn.textContent || 'Me prévenir').trim();
    let resetTimer = null;

    const setLabel = (txt) => {
      if (btnLabel) btnLabel.textContent = txt;
      else btn.textContent = txt;
    };

    const showError = (msg) => {
      if (!errEl) return;
      errEl.textContent = msg;
      errEl.hidden = false;
    };

    const resetForm = () => {
      if (resetTimer) {
        clearTimeout(resetTimer);
        resetTimer = null;
      }
      input.value = '';
      input.disabled = false;
      btn.disabled = false;
      setLabel(idleLabel);
      if (errEl) errEl.hidden = true;
      if (okEl) okEl.hidden = true;
      form.hidden = false;
      if (mentionEl) mentionEl.hidden = false;
    };

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (errEl) errEl.hidden = true;

      const email = input.value.trim();
      if (!EMAIL_RE.test(email)) {
        showError('Merci de saisir une adresse email valide.');
        input.focus();
        return;
      }

      input.disabled = true;
      btn.disabled = true;
      setLabel('Inscription…');

      try {
        const hpInput = form.querySelector('input[name="website"]');
        const website = hpInput ? hpInput.value : '';
        const res = await fetch('/api/alertes', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ type, email, website }),
        });
        const data = await res.json().catch(() => null);
        if (!res.ok || !data?.ok) {
          throw new Error(data?.error || "Une erreur est survenue, réessayez plus tard.");
        }

        input.disabled = false;
        btn.disabled = false;
        setLabel(idleLabel);
        form.hidden = true;
        if (mentionEl) mentionEl.hidden = true;
        if (okEl) {
          const msg = data.message || 'Votre adresse email est bien inscrite.';
          if (okMsgEl) okMsgEl.textContent = msg;
          else okEl.textContent = msg;
          okEl.hidden = false;
        }
        window.dispatchEvent(new CustomEvent('br:alerte-subscribed', { detail: { type } }));
        resetTimer = window.setTimeout(resetForm, RESET_DELAY_MS);
      } catch (err) {
        showError(
          err instanceof Error && err.message
            ? err.message
            : 'Une erreur est survenue, réessayez plus tard.'
        );
        input.disabled = false;
        btn.disabled = false;
        setLabel(idleLabel);
      }
    });
  });
})();

(() => {
  document.querySelectorAll('[data-live-stages]').forEach((root) => {
    const list = root.querySelector('.live-sessions__liste');
    const items = Array.from(root.querySelectorAll('.live-sessions__liste > li'));
    const publicBtns = root.querySelectorAll('[data-filter-public]');
    const saisonSelect = root.querySelector('[data-filter-saison]');
    if (!list) return;
    let currentPublic = 'all';
    let currentSaison = 'all';
    let emptyMsg = null;

    const apply = () => {
      let shown = 0;
      items.forEach((li) => {
        const matchPublic = currentPublic === 'all' || li.dataset.public === currentPublic;
        let matchSaison = true;
        if (currentSaison !== 'all') {
          const [sDebut, sFin] = currentSaison.split('|');
          const d = li.dataset.debut || '';
          const f = li.dataset.fin || '';
          matchSaison = d <= sFin && f >= sDebut;
        }
        const visible = matchPublic && matchSaison && shown < 4;
        li.classList.toggle('is-filtered-out', !visible);
        if (visible) shown += 1;
      });
      if (shown === 0) {
        if (!emptyMsg) {
          emptyMsg = document.createElement('p');
          emptyMsg.className = 'live-sessions__vide';
          emptyMsg.textContent = 'Aucune session ouverte pour cette sélection.';
          list.after(emptyMsg);
        }
        emptyMsg.hidden = false;
      } else if (emptyMsg) {
        emptyMsg.hidden = true;
      }
    };

    apply();

    publicBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        currentPublic = btn.dataset.filterPublic || 'all';
        publicBtns.forEach((b) => b.classList.toggle('is-active', b === btn));
        apply();
      });
    });
    if (saisonSelect) {
      saisonSelect.addEventListener('change', () => {
        currentSaison = saisonSelect.value;
        apply();
      });
    }
  });
})();
