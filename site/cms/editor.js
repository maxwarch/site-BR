(() => {
  if (document.body.dataset.cmsEdit !== 'true') return;

  const originals = new Map();
  const pending = new Map();
  const resetKeys = new Set();
  const elements = new Map();
  const imgOriginals = new Map();

  let initialData = {};
  try {
    const raw = document.getElementById('cms-initial-data');
    if (raw && raw.textContent) initialData = JSON.parse(raw.textContent);
  } catch {
    initialData = {};
  }

  function esc(val) {
    return String(val ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function slugify(text) {
    return String(text || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || `item-${Date.now()}`;
  }

  // -------------------------------------------------------------------------
  // Barre flottante principale
  // -------------------------------------------------------------------------
  const bar = document.createElement('div');
  bar.className = 'cms-bar cms-ui';
  bar.innerHTML = `
    <span class="cms-bar__status" data-cms-status>Mode édition</span>
    <span class="cms-bar__timer" data-cms-timer hidden></span>
    <button type="button" class="cms-btn cms-btn--primary" data-cms-publish disabled>Publier</button>
    <button type="button" class="cms-btn" data-cms-cancel disabled>Annuler</button>
    <button type="button" class="cms-btn" data-cms-blocks-menu>Blocs structurés</button>
    <button type="button" class="cms-btn" data-cms-history>Historique</button>
    <button type="button" class="cms-btn cms-btn--danger" data-cms-logout>Quitter</button>
  `;
  document.body.appendChild(bar);

  const statusEl = bar.querySelector('[data-cms-status]');
  const timerEl = bar.querySelector('[data-cms-timer]');
  const publishBtn = bar.querySelector('[data-cms-publish]');
  const cancelBtn = bar.querySelector('[data-cms-cancel]');
  const blocksMenuBtn = bar.querySelector('[data-cms-blocks-menu]');
  const historyBtn = bar.querySelector('[data-cms-history]');
  const logoutBtn = bar.querySelector('[data-cms-logout]');

  const expiresAtMs = initialData.sessionExpiresAt ? Date.parse(initialData.sessionExpiresAt) : NaN;
  if (Number.isFinite(expiresAtMs) && timerEl) {
    const endTimeStr = new Date(expiresAtMs).toLocaleTimeString('fr-FR', {
      hour: '2-digit',
      minute: '2-digit',
    });
    let timerId = 0;
    const updateTimer = () => {
      const remainingMs = expiresAtMs - Date.now();
      timerEl.hidden = false;
      if (remainingMs <= 0) {
        timerEl.textContent = `Session expirée (${endTimeStr}) — relancez /editer`;
        timerEl.classList.remove('cms-bar__timer--warn');
        timerEl.classList.add('cms-bar__timer--expired');
        if (timerId) window.clearInterval(timerId);
        return;
      }
      const totalSec = Math.ceil(remainingMs / 1000);
      const mins = Math.floor(totalSec / 60);
      const secs = String(totalSec % 60).padStart(2, '0');
      timerEl.textContent = `Fin ${endTimeStr} (${mins}:${secs})`;
      timerEl.classList.toggle('cms-bar__timer--warn', remainingMs <= 5 * 60 * 1000);
      timerEl.classList.remove('cms-bar__timer--expired');
    };
    updateTimer();
    timerId = window.setInterval(updateTimer, 1000);
  }

  function dirtyCount() {
    return pending.size + resetKeys.size;
  }

  function refreshBar() {
    const count = dirtyCount();
    statusEl.textContent =
      count === 0
        ? 'Mode édition'
        : `Mode édition — ${count} modification${count > 1 ? 's' : ''}`;
    publishBtn.disabled = count === 0;
    cancelBtn.disabled = count === 0;
  }

  // -------------------------------------------------------------------------
  // 1. Textes éditables inline ([data-cms-text])
  // -------------------------------------------------------------------------
  document.querySelectorAll('[data-cms-text]').forEach((el) => {
    const key = el.getAttribute('data-cms-text');
    if (!key) return;
    const initial = (el.textContent || '').trim();
    originals.set(key, initial);
    elements.set(key, el);

    el.addEventListener('click', (e) => {
      if (el.closest('a')) {
        e.preventDefault();
        e.stopPropagation();
      }
      el.contentEditable = 'true';
      el.focus();
    });

    el.addEventListener('paste', (e) => {
      e.preventDefault();
      const plain = (e.clipboardData || window.clipboardData).getData('text/plain');
      document.execCommand('insertText', false, plain);
    });

    el.addEventListener('input', () => {
      const current = (el.textContent || '').trim();
      resetKeys.delete(key);
      if (current && current !== originals.get(key)) {
        pending.set(key, { kind: 'text', text: current });
        el.setAttribute('data-cms-dirty', 'true');
      } else {
        pending.delete(key);
        el.removeAttribute('data-cms-dirty');
      }
      refreshBar();
    });
  });

  // -------------------------------------------------------------------------
  // 2. Badges informatifs sur les zones inter-domaines (stages / location)
  // -------------------------------------------------------------------------
  document.querySelectorAll('[data-cms-managed]').forEach((el) => {
    const msg = el.getAttribute('data-cms-managed');
    if (!msg) return;
    const badge = document.createElement('div');
    badge.className = 'cms-managed-badge cms-ui';
    badge.textContent = `🔒 ${msg}`;
    el.prepend(badge);
  });

  // -------------------------------------------------------------------------
  // 3. Photos éditables (img[data-cms-image]) — Phase 4 WebP + alt + cadrage
  // -------------------------------------------------------------------------
  function openImageModal(img, key) {
    const orig = imgOriginals.get(key);
    const existing = pending.get(key);
    let currentSrc = existing?.src || img.getAttribute('src') || '';
    let currentSrcset = existing?.srcset ?? img.getAttribute('srcset') ?? '';
    let currentVariants = existing?.variants || null;
    let currentAlt = existing?.alt ?? img.getAttribute('alt') ?? '';
    let currentPos = existing?.object_position || img.style.objectPosition || '50% 50%';
    let uploadedCustom = currentSrc.startsWith('/media/vitrine/');

    const backdrop = document.createElement('div');
    backdrop.className = 'cms-modal-backdrop cms-ui';
    backdrop.innerHTML = `
      <div class="cms-modal">
        <h2>Modifier la photo</h2>
        <img class="cms-img-preview" src="${esc(currentSrc)}" alt="${esc(currentAlt)}" style="object-position:${esc(currentPos)}" />
        <div class="cms-card">
          <label class="cms-field">
            Remplacer l'image (JPEG, PNG, WebP ou AVIF — 10 Mo max)
            <input type="file" accept="image/jpeg,image/png,image/webp,image/avif" data-img-file />
          </label>
          <p class="cms-note" data-img-upload-status>${uploadedCustom ? 'Photo personnalisée active.' : 'Image par défaut du thème — uploadez une photo pour la remplacer.'}</p>
          <label class="cms-field">
            Texte alternatif (accessibilité &amp; SEO)
            <input type="text" maxlength="300" data-img-alt value="${esc(currentAlt)}" />
          </label>
          <div class="cms-field">
            <span>Cadrage</span>
            <div class="cms-crop-group">
              <button type="button" class="cms-btn cms-btn--light cms-btn--sm" data-crop="50% 20%">Haut</button>
              <button type="button" class="cms-btn cms-btn--light cms-btn--sm" data-crop="50% 50%">Centre</button>
              <button type="button" class="cms-btn cms-btn--light cms-btn--sm" data-crop="50% 80%">Bas</button>
            </div>
          </div>
        </div>
        <div style="display:flex;justify-content:space-between;gap:8px;margin-top:16px;flex-wrap:wrap;">
          <button type="button" class="cms-btn cms-btn--light" data-img-reset>Réinitialiser par défaut</button>
          <div style="display:flex;gap:8px;">
            <button type="button" class="cms-btn cms-btn--light" data-img-close>Fermer</button>
            <button type="button" class="cms-btn cms-btn--primary" data-img-apply ${uploadedCustom ? '' : 'disabled'}>Appliquer</button>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(backdrop);

    const preview = backdrop.querySelector('.cms-img-preview');
    const fileInput = backdrop.querySelector('[data-img-file]');
    const uploadStatus = backdrop.querySelector('[data-img-upload-status]');
    const altInput = backdrop.querySelector('[data-img-alt]');
    const applyBtn = backdrop.querySelector('[data-img-apply]');

    fileInput.addEventListener('change', async () => {
      const file = fileInput.files && fileInput.files[0];
      if (!file) return;
      uploadStatus.textContent = 'Conversion WebP en cours...';
      applyBtn.disabled = true;
      try {
        const fd = new FormData();
        fd.append('file', file);
        const res = await fetch('/api/cms/upload', { method: 'POST', body: fd });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          uploadStatus.textContent = data.error || `Erreur upload (HTTP ${res.status}).`;
          return;
        }
        currentSrc = data.src;
        currentSrcset = data.srcset;
        currentVariants = data.variants;
        uploadedCustom = true;
        preview.src = currentSrc;
        uploadStatus.textContent = 'Image prête (4 variantes WebP générées). Cliquez sur Appliquer puis Publier.';
        applyBtn.disabled = false;
      } catch {
        uploadStatus.textContent = 'Erreur réseau lors de l’envoi.';
      }
    });

    backdrop.querySelectorAll('[data-crop]').forEach((btn) => {
      btn.addEventListener('click', () => {
        currentPos = btn.getAttribute('data-crop') || '50% 50%';
        preview.style.objectPosition = currentPos;
      });
    });

    applyBtn.addEventListener('click', () => {
      if (!uploadedCustom || !currentSrc.startsWith('/media/vitrine/')) return;
      currentAlt = altInput.value.trim();
      img.setAttribute('src', currentSrc);
      if (currentSrcset) img.setAttribute('srcset', currentSrcset);
      img.setAttribute('alt', currentAlt);
      img.style.objectPosition = currentPos;
      img.setAttribute('data-cms-dirty', 'true');
      resetKeys.delete(key);
      pending.set(key, {
        kind: 'image',
        src: currentSrc,
        srcset: currentSrcset || undefined,
        alt: currentAlt,
        variants: currentVariants || undefined,
        object_position: currentPos,
      });
      refreshBar();
      backdrop.remove();
    });

    backdrop.querySelector('[data-img-reset]').addEventListener('click', () => {
      pending.delete(key);
      resetKeys.add(key);
      if (orig) {
        img.setAttribute('src', orig.src);
        img.setAttribute('srcset', orig.srcset);
        img.setAttribute('alt', orig.alt);
        img.style.objectPosition = orig.pos;
      }
      img.setAttribute('data-cms-dirty', 'true');
      refreshBar();
      backdrop.remove();
    });

    backdrop.querySelector('[data-img-close]').addEventListener('click', () => backdrop.remove());
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) backdrop.remove();
    });
  }

  document.querySelectorAll('img[data-cms-image]').forEach((img) => {
    const key = img.getAttribute('data-cms-image');
    if (!key) return;
    imgOriginals.set(key, {
      img,
      src: img.getAttribute('src') || '',
      srcset: img.getAttribute('srcset') || '',
      alt: img.getAttribute('alt') || '',
      pos: img.style.objectPosition || '',
    });
    const host = img.parentElement;
    if (!host) return;
    host.classList.add('cms-img-host');
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'cms-img-trigger cms-ui';
    btn.textContent = '📷 Photo';
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      openImageModal(img, key);
    });
    host.appendChild(btn);
  });

  // -------------------------------------------------------------------------
  // 4. Tiroirs d'édition structurée (Adhésion, Centres aérés, Flotte, Vidéos, Club)
  // -------------------------------------------------------------------------
  function createDrawer(title, bodyEl, onSave) {
    const backdrop = document.createElement('div');
    backdrop.className = 'cms-drawer-backdrop cms-ui';
    const drawer = document.createElement('div');
    drawer.className = 'cms-drawer';
    drawer.innerHTML = `
      <div class="cms-drawer__head">
        <h2>${esc(title)}</h2>
        <button type="button" class="cms-btn cms-btn--light cms-btn--sm" data-drawer-close>Fermer</button>
      </div>
      <div class="cms-drawer__body"></div>
      <div class="cms-drawer__foot">
        <span class="cms-error" data-drawer-error hidden style="margin-right:auto;"></span>
        <button type="button" class="cms-btn cms-btn--light" data-drawer-cancel>Annuler</button>
        ${onSave ? '<button type="button" class="cms-btn cms-btn--primary" data-drawer-save>Enregistrer</button>' : ''}
      </div>
    `;
    const bodyContainer = drawer.querySelector('.cms-drawer__body');
    bodyContainer.appendChild(bodyEl);
    backdrop.appendChild(drawer);
    document.body.appendChild(backdrop);

    const errBox = drawer.querySelector('[data-drawer-error]');
    const close = () => backdrop.remove();
    drawer.querySelector('[data-drawer-close]').addEventListener('click', close);
    drawer.querySelector('[data-drawer-cancel]').addEventListener('click', close);
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) close();
    });

    const saveBtn = drawer.querySelector('[data-drawer-save]');
    if (saveBtn && onSave) {
      saveBtn.addEventListener('click', async () => {
        errBox.hidden = true;
        saveBtn.disabled = true;
        saveBtn.textContent = 'Enregistrement...';
        try {
          await onSave();
          window.location.reload();
        } catch (err) {
          errBox.textContent = err instanceof Error ? err.message : 'Erreur lors de la sauvegarde.';
          errBox.hidden = false;
          saveBtn.disabled = false;
          saveBtn.textContent = 'Enregistrer';
        }
      });
    }
    return { backdrop, close, errBox };
  }

  async function postCmsJson(url, payload) {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || `Erreur serveur (HTTP ${res.status}).`);
    }
    return data;
  }

  // --- Tiroir 1 : Flotte ---
  function openFlotteDrawer() {
    const items = (initialData.flotte || []).map((b) => ({ ...b }));
    const wrap = document.createElement('div');
    wrap.style.display = 'flex';
    wrap.style.flexDirection = 'column';
    wrap.style.gap = '12px';

    function render() {
      wrap.innerHTML = '';
      items.forEach((b, idx) => {
        const card = document.createElement('div');
        card.className = 'cms-card';
        card.innerHTML = `
          <div class="cms-card__head">
            <span>#${idx + 1} — ${esc(b.nom || 'Nouveau bateau')}</span>
            <div class="cms-row-actions">
              <button type="button" class="cms-btn cms-btn--light cms-btn--sm" data-up ${idx === 0 ? 'disabled' : ''}>↑</button>
              <button type="button" class="cms-btn cms-btn--light cms-btn--sm" data-down ${idx === items.length - 1 ? 'disabled' : ''}>↓</button>
              <button type="button" class="cms-btn cms-btn--danger cms-btn--sm" data-del ${items.length <= 1 ? 'disabled' : ''}>Suppr.</button>
            </div>
          </div>
          <div class="cms-grid">
            <label class="cms-field">Nom<input type="text" data-k="nom" value="${esc(b.nom)}" /></label>
            <label class="cms-field">Public / Âge<input type="text" data-k="age_label" value="${esc(b.age_label)}" /></label>
          </div>
          <label class="cms-field">Description<textarea data-k="description">${esc(b.description)}</textarea></label>
        `;
        card.querySelectorAll('[data-k]').forEach((inp) => {
          inp.addEventListener('input', () => {
            b[inp.getAttribute('data-k')] = inp.value;
          });
        });
        card.querySelector('[data-up]').addEventListener('click', () => {
          [items[idx - 1], items[idx]] = [items[idx], items[idx - 1]];
          render();
        });
        card.querySelector('[data-down]').addEventListener('click', () => {
          [items[idx + 1], items[idx]] = [items[idx], items[idx + 1]];
          render();
        });
        card.querySelector('[data-del]').addEventListener('click', () => {
          items.splice(idx, 1);
          render();
        });
        wrap.appendChild(card);
      });
      const addBtn = document.createElement('button');
      addBtn.type = 'button';
      addBtn.className = 'cms-btn cms-btn--light';
      addBtn.textContent = '+ Ajouter un bateau';
      addBtn.addEventListener('click', () => {
        items.push({ id: `bateau-${Date.now()}`, nom: '', age_label: 'dès 7 ans', description: '' });
        render();
      });
      wrap.appendChild(addBtn);
    }
    render();

    createDrawer('Modifier la flotte du club', wrap, async () => {
      const bateaux = items.map((b) => ({
        id: /^[a-z0-9-]+$/.test(b.id || '') ? b.id : slugify(b.nom),
        nom: (b.nom || '').trim(),
        age_label: (b.age_label || '').trim(),
        description: (b.description || '').trim(),
      }));
      await postCmsJson('/api/cms/flotte', { bateaux });
    });
  }

  // --- Tiroir 2 : Adhésion ---
  function openAdhesionDrawer() {
    const a = JSON.parse(JSON.stringify(initialData.adhesion || {}));
    const wrap = document.createElement('div');
    wrap.style.display = 'flex';
    wrap.style.flexDirection = 'column';
    wrap.style.gap = '14px';

    function render() {
      wrap.innerHTML = '';
      const metaCard = document.createElement('div');
      metaCard.className = 'cms-card';
      metaCard.innerHTML = `
        <div class="cms-card__head">Informations générales</div>
        <label class="cms-field">Introduction<textarea data-m="intro">${esc(a.intro)}</textarea></label>
        <div class="cms-grid">
          <label class="cms-field">Licenciés<input type="number" min="0" data-m="licencies" value="${esc(a.licencies)}" /></label>
          <label class="cms-field">Labels fédéraux<input type="number" min="0" data-m="labels_federaux" value="${esc(a.labels_federaux)}" /></label>
        </div>
      `;
      metaCard.querySelectorAll('[data-m]').forEach((inp) => {
        inp.addEventListener('input', () => {
          const k = inp.getAttribute('data-m');
          a[k] = inp.type === 'number' ? Number(inp.value) : inp.value;
        });
      });
      wrap.appendChild(metaCard);

      (a.formules || []).forEach((f, idx) => {
        const card = document.createElement('div');
        card.className = 'cms-card';
        card.innerHTML = `
          <div class="cms-card__head">
            <span>Formule : ${esc(f.nom || 'Nouvelle')}</span>
            <button type="button" class="cms-btn cms-btn--danger cms-btn--sm" data-del>Suppr.</button>
          </div>
          <div class="cms-grid">
            <label class="cms-field">Nom<input type="text" data-f="nom" value="${esc(f.nom)}" /></label>
            <label class="cms-field">Cotisation (€)<input type="number" step="0.01" min="0" data-f="cotisation" value="${esc(f.cotisation)}" /></label>
            <label class="cms-field">Licence (€)<input type="number" step="0.01" min="0" data-f="licence" value="${esc(f.licence)}" /></label>
            <label class="cms-field">Forfait séances (€)<input type="number" step="0.01" min="0" data-f="forfait_seances" value="${esc(f.forfait_seances)}" /></label>
            <label class="cms-field">Prix / séance (€)<input type="number" step="0.01" min="0" data-f="prix_seance" value="${esc(f.prix_seance)}" /></label>
          </div>
          <label class="cms-field">Supports (séparés par des virgules)<input type="text" data-f="supports" value="${esc((f.supports || []).join(', '))}" /></label>
        `;
        card.querySelectorAll('[data-f]').forEach((inp) => {
          inp.addEventListener('input', () => {
            const k = inp.getAttribute('data-f');
            if (k === 'supports') {
              f.supports = inp.value.split(',').map((s) => s.trim()).filter(Boolean);
            } else if (inp.type === 'number') {
              f[k] = Number(inp.value);
            } else {
              f[k] = inp.value;
            }
          });
        });
        card.querySelector('[data-del]').addEventListener('click', () => {
          a.formules.splice(idx, 1);
          render();
        });
        wrap.appendChild(card);
      });

      const addBtn = document.createElement('button');
      addBtn.type = 'button';
      addBtn.className = 'cms-btn cms-btn--light';
      addBtn.textContent = '+ Ajouter une formule adhésion';
      addBtn.addEventListener('click', () => {
        a.formules = a.formules || [];
        a.formules.push({
          id: `formule-${Date.now()}`,
          nom: 'Nouvelle formule',
          cotisation: 0,
          licence: 0,
          forfait_seances: 0,
          prix_seance: 0,
          supports: [],
        });
        render();
      });
      wrap.appendChild(addBtn);

      if (a.famille) {
        const fam = a.famille;
        const famCard = document.createElement('div');
        famCard.className = 'cms-card';
        famCard.innerHTML = `
          <div class="cms-card__head">Formule Famille</div>
          <div class="cms-grid">
            <label class="cms-field">Nom<input type="text" data-fam="nom" value="${esc(fam.nom)}" /></label>
            <label class="cms-field">Condition<input type="text" data-fam="condition" value="${esc(fam.condition)}" /></label>
            <label class="cms-field">Cotisation (€)<input type="number" step="0.01" min="0" data-fam="cotisation" value="${esc(fam.cotisation)}" /></label>
            <label class="cms-field">Licence adulte (€)<input type="number" step="0.01" min="0" data-fam="licence_adulte" value="${esc(fam.licence_adulte)}" /></label>
            <label class="cms-field">Licence jeune (€)<input type="number" step="0.01" min="0" data-fam="licence_jeune" value="${esc(fam.licence_jeune)}" /></label>
            <label class="cms-field">Forfait base (€)<input type="number" step="0.01" min="0" data-fam="forfait_seances_base" value="${esc(fam.forfait_seances_base)}" /></label>
            <label class="cms-field">Pers. supp. (€)<input type="number" step="0.01" min="0" data-fam="forfait_seances_supplementaire" value="${esc(fam.forfait_seances_supplementaire)}" /></label>
            <label class="cms-field">Précision forfait<input type="text" data-fam="forfait_seances_precision" value="${esc(fam.forfait_seances_precision)}" /></label>
            <label class="cms-field">Précision total<input type="text" data-fam="total_precision" value="${esc(fam.total_precision)}" /></label>
          </div>
        `;
        famCard.querySelectorAll('[data-fam]').forEach((inp) => {
          inp.addEventListener('input', () => {
            const k = inp.getAttribute('data-fam');
            fam[k] = inp.type === 'number' ? Number(inp.value) : inp.value;
          });
        });
        wrap.appendChild(famCard);
      }
    }
    render();

    createDrawer("Modifier tarifs d'adhésion", wrap, async () => {
      const payload = {
        note: a.note || '',
        intro: a.intro || '',
        licencies: Number(a.licencies || 0),
        labels_federaux: Number(a.labels_federaux || 0),
        formules: (a.formules || []).map((f, idx) => ({
          id: /^[a-z0-9-]+$/.test(f.id || '') ? f.id : slugify(f.nom),
          nom: (f.nom || '').trim(),
          cotisation: Number(f.cotisation || 0),
          licence: Number(f.licence || 0),
          forfait_seances: Number(f.forfait_seances || 0),
          prix_seance: Number(f.prix_seance || 0),
          supports: Array.isArray(f.supports) ? f.supports : [],
          ordre: idx,
        })),
        famille: a.famille,
      };
      await postCmsJson('/api/cms/adhesion', payload);
    });
  }

  // --- Tiroir 3 : Centres aérés & Camping ---
  function openCentresAeresDrawer() {
    const ca = JSON.parse(JSON.stringify(initialData.centresAeres || {}));
    const wrap = document.createElement('div');
    wrap.style.display = 'flex';
    wrap.style.flexDirection = 'column';
    wrap.style.gap = '14px';

    function render() {
      wrap.innerHTML = '';
      const meta = document.createElement('div');
      meta.className = 'cms-card';
      meta.innerHTML = `
        <div class="cms-card__head">Paramètres généraux</div>
        <div class="cms-grid">
          <label class="cms-field">Unité tarifaire<input type="text" data-ca="unite" value="${esc(ca.unite)}" /></label>
          <label class="cms-field">Groupe minimum<input type="number" min="1" data-ca="groupe_minimum" value="${esc(ca.groupe_minimum)}" /></label>
        </div>
        <label class="cms-field">Inclus dans les séjours<textarea data-ca="inclus">${esc(ca.inclus)}</textarea></label>
      `;
      meta.querySelectorAll('[data-ca]').forEach((inp) => {
        inp.addEventListener('input', () => {
          const k = inp.getAttribute('data-ca');
          ca[k] = inp.type === 'number' ? Number(inp.value) : inp.value;
        });
      });
      wrap.appendChild(meta);

      (ca.durees || []).forEach((duree) => {
        const dCard = document.createElement('div');
        dCard.className = 'cms-card';
        const head = document.createElement('div');
        head.className = 'cms-card__head';
        head.textContent = `Séjours — ${duree.libelle}`;
        dCard.appendChild(head);

        (duree.formules || []).forEach((f, fIdx) => {
          const sub = document.createElement('div');
          sub.style.borderTop = '1px solid #e2e8f0';
          sub.style.paddingTop = '10px';
          sub.innerHTML = `
            <div class="cms-grid">
              <label class="cms-field">Nom<input type="text" data-df="nom" value="${esc(f.nom)}" /></label>
              <label class="cms-field">Prix (€)<input type="number" step="0.01" min="0" data-df="prix" value="${esc(f.prix)}" /></label>
            </div>
            <label class="cms-field" style="margin-top:6px;">Description<textarea data-df="description">${esc(f.description)}</textarea></label>
            <div style="display:flex;justify-content:space-between;align-items:center;margin-top:6px;">
              <label class="cms-field cms-field--check"><input type="checkbox" data-df="plus_demande" ${f.plus_demande ? 'checked' : ''} />Badge « Le plus demandé »</label>
              <button type="button" class="cms-btn cms-btn--danger cms-btn--sm" data-del-f>Suppr.</button>
            </div>
          `;
          sub.querySelectorAll('[data-df]').forEach((inp) => {
            inp.addEventListener('input', () => {
              const k = inp.getAttribute('data-df');
              f[k] = inp.type === 'checkbox' ? inp.checked : inp.type === 'number' ? Number(inp.value) : inp.value;
            });
          });
          sub.querySelector('[data-del-f]').addEventListener('click', () => {
            duree.formules.splice(fIdx, 1);
            render();
          });
          dCard.appendChild(sub);
        });

        const addF = document.createElement('button');
        addF.type = 'button';
        addF.className = 'cms-btn cms-btn--light cms-btn--sm';
        addF.textContent = `+ Ajouter formule (${duree.libelle})`;
        addF.addEventListener('click', () => {
          duree.formules.push({ id: `f-${Date.now()}`, nom: 'Nouvelle formule', prix: 0, description: '', plus_demande: false });
          render();
        });
        dCard.appendChild(addF);
        wrap.appendChild(dCard);
      });

      const annexCard = document.createElement('div');
      annexCard.className = 'cms-card';
      annexCard.innerHTML = `
        <div class="cms-card__head">Cotisation groupe &amp; Forfait énergie</div>
        <div class="cms-grid">
          <label class="cms-field">Cotisation libellé<input type="text" data-cg="libelle" value="${esc(ca.cotisation_groupe?.libelle)}" /></label>
          <label class="cms-field">Cotisation prix (€)<input type="number" step="0.01" min="0" data-cg="prix" value="${esc(ca.cotisation_groupe?.prix)}" /></label>
          <label class="cms-field">Cotisation unité<input type="text" data-cg="unite" value="${esc(ca.cotisation_groupe?.unite)}" /></label>
        </div>
        <div class="cms-grid">
          <label class="cms-field">Énergie libellé<input type="text" data-fe="libelle" value="${esc(ca.forfait_energie?.libelle)}" /></label>
          <label class="cms-field">Énergie prix (€)<input type="number" step="0.01" min="0" data-fe="prix" value="${esc(ca.forfait_energie?.prix)}" /></label>
          <label class="cms-field">Énergie unité<input type="text" data-fe="unite" value="${esc(ca.forfait_energie?.unite)}" /></label>
        </div>
      `;
      annexCard.querySelectorAll('[data-cg]').forEach((inp) => {
        inp.addEventListener('input', () => {
          const k = inp.getAttribute('data-cg');
          ca.cotisation_groupe[k] = inp.type === 'number' ? Number(inp.value) : inp.value;
        });
      });
      annexCard.querySelectorAll('[data-fe]').forEach((inp) => {
        inp.addEventListener('input', () => {
          const k = inp.getAttribute('data-fe');
          ca.forfait_energie[k] = inp.type === 'number' ? Number(inp.value) : inp.value;
        });
      });
      wrap.appendChild(annexCard);

      const campCard = document.createElement('div');
      campCard.className = 'cms-card';
      const cHead = document.createElement('div');
      cHead.className = 'cms-card__head';
      cHead.textContent = 'Tarifs Camping';
      campCard.appendChild(cHead);
      (ca.camping || []).forEach((c, cIdx) => {
        const row = document.createElement('div');
        row.style.borderTop = '1px solid #e2e8f0';
        row.style.paddingTop = '8px';
        row.innerHTML = `
          <div class="cms-grid">
            <label class="cms-field">Libellé<input type="text" data-cp="libelle" value="${esc(c.libelle)}" /></label>
            <label class="cms-field">Prix (€)<input type="number" step="0.01" min="0" data-cp="prix" value="${esc(c.prix)}" /></label>
            <label class="cms-field">Unité<input type="text" data-cp="unite" value="${esc(c.unite)}" /></label>
            <label class="cms-field">Précision<input type="text" data-cp="precision" value="${esc(c.precision || '')}" /></label>
          </div>
          <div style="margin-top:6px;text-align:right;"><button type="button" class="cms-btn cms-btn--danger cms-btn--sm" data-del-c>Suppr.</button></div>
        `;
        row.querySelectorAll('[data-cp]').forEach((inp) => {
          inp.addEventListener('input', () => {
            const k = inp.getAttribute('data-cp');
            c[k] = inp.type === 'number' ? Number(inp.value) : k === 'precision' ? inp.value.trim() || null : inp.value;
          });
        });
        row.querySelector('[data-del-c]').addEventListener('click', () => {
          ca.camping.splice(cIdx, 1);
          render();
        });
        campCard.appendChild(row);
      });
      const addC = document.createElement('button');
      addC.type = 'button';
      addC.className = 'cms-btn cms-btn--light cms-btn--sm';
      addC.textContent = '+ Ajouter un tarif camping';
      addC.addEventListener('click', () => {
        ca.camping.push({ id: `camp-${Date.now()}`, libelle: 'Nouveau tarif', prix: 0, unite: 'par nuit', precision: null });
        render();
      });
      campCard.appendChild(addC);
      wrap.appendChild(campCard);

      if (ca.livret) {
        const liv = ca.livret;
        const livCard = document.createElement('div');
        livCard.className = 'cms-card';
        livCard.innerHTML = `
          <div class="cms-card__head">Livret de certification FFVoile</div>
          <div class="cms-grid">
            <label class="cms-field">Prix total (€)<input type="number" step="0.01" min="0" data-lv="prix" value="${esc(liv.prix)}" /></label>
            <label class="cms-field">Prise en charge club (€)<input type="number" step="0.01" min="0" data-lv="prise_en_charge_club" value="${esc(liv.prise_en_charge_club)}" /></label>
            <label class="cms-field">Reste à charge (€)<input type="number" step="0.01" min="0" data-lv="reste_a_charge" value="${esc(liv.reste_a_charge)}" /></label>
          </div>
          <label class="cms-field">Contenu (séparé par virgules)<input type="text" data-lv="contenu" value="${esc((liv.contenu || []).join(', '))}" /></label>
          <label class="cms-field">Description<textarea data-lv="description">${esc(liv.description)}</textarea></label>
        `;
        livCard.querySelectorAll('[data-lv]').forEach((inp) => {
          inp.addEventListener('input', () => {
            const k = inp.getAttribute('data-lv');
            if (k === 'contenu') {
              liv.contenu = inp.value.split(',').map((s) => s.trim()).filter(Boolean);
            } else if (inp.type === 'number') {
              liv[k] = Number(inp.value);
            } else {
              liv[k] = inp.value;
            }
          });
        });
        wrap.appendChild(livCard);
      }
    }
    render();

    createDrawer('Modifier tarifs centres aérés & camping', wrap, async () => {
      await postCmsJson('/api/cms/centres-aeres', ca);
    });
  }

  // --- Tiroir 4 : Vidéos ---
  function openVideosDrawer() {
    const videos = (initialData.videos || []).map((v) => ({ ...v }));
    const wrap = document.createElement('div');
    wrap.style.display = 'flex';
    wrap.style.flexDirection = 'column';
    wrap.style.gap = '12px';

    let editing = null; // null = list, { ... } = create/edit form

    function render() {
      wrap.innerHTML = '';
      if (editing) {
        const isNew = !editing.id;
        const form = document.createElement('div');
        form.className = 'cms-card';
        form.innerHTML = `
          <div class="cms-card__head">${isNew ? 'Nouvelle vidéo' : `Modifier #${esc(editing.id)}`}</div>
          <div class="cms-grid">
            <label class="cms-field">Catégorie
              <select data-v="categorie">
                <option value="presse" ${editing.categorie === 'presse' ? 'selected' : ''}>Presse / Reportage</option>
                <option value="vie" ${editing.categorie === 'vie' ? 'selected' : ''}>Vie du club</option>
              </select>
            </label>
            <label class="cms-field">Format
              <select data-v="format">
                <option value="video" ${editing.format !== 'audio' ? 'selected' : ''}>Vidéo</option>
                <option value="audio" ${editing.format === 'audio' ? 'selected' : ''}>Audio</option>
              </select>
            </label>
          </div>
          <label class="cms-field">Titre<input type="text" data-v="titre" value="${esc(editing.titre || '')}" /></label>
          <label class="cms-field">URL (https://)<input type="url" data-v="url" value="${esc(editing.url || '')}" /></label>
          <div class="cms-grid">
            <label class="cms-field">Média (requis pour Presse)<input type="text" data-v="media" value="${esc(editing.media || '')}" /></label>
            <label class="cms-field">Date de tri (AAAA-MM-JJ)<input type="date" data-v="date_tri" value="${esc(editing.date_tri || new Date().toISOString().slice(0, 10))}" /></label>
            <label class="cms-field">Date affichée (ex. Mai 2026)<input type="text" data-v="date_libelle" value="${esc(editing.date_libelle || '')}" /></label>
          </div>
          <label class="cms-field cms-field--check"><input type="checkbox" data-v="date_exacte" ${editing.date_exacte !== false ? 'checked' : ''} />Date exacte</label>
          <label class="cms-field">Description<textarea data-v="description">${esc(editing.description || '')}</textarea></label>
          <div class="cms-error" data-v-err hidden></div>
          <div style="display:flex;gap:8px;justify-content:flex-end;">
            <button type="button" class="cms-btn cms-btn--light" data-v-back>Retour à la liste</button>
            <button type="button" class="cms-btn cms-btn--primary" data-v-submit>${isNew ? 'Ajouter' : 'Enregistrer'}</button>
          </div>
        `;
        form.querySelectorAll('[data-v]').forEach((inp) => {
          inp.addEventListener('input', () => {
            const k = inp.getAttribute('data-v');
            editing[k] = inp.type === 'checkbox' ? inp.checked : inp.value;
          });
        });
        form.querySelector('[data-v-back]').addEventListener('click', () => {
          editing = null;
          render();
        });
        form.querySelector('[data-v-submit]').addEventListener('click', async () => {
          const errEl = form.querySelector('[data-v-err]');
          errEl.hidden = true;
          try {
            const payload = {
              categorie: editing.categorie || 'presse',
              titre: (editing.titre || '').trim(),
              description: (editing.description || '').trim(),
              url: (editing.url || '').trim(),
              media: editing.categorie === 'presse' ? (editing.media || '').trim() || null : null,
              format: editing.categorie === 'presse' ? (editing.format || 'video') : 'video',
              date_tri: editing.date_tri,
              date_libelle: (editing.date_libelle || '').trim(),
              date_exacte: editing.date_exacte !== false,
            };
            await postCmsJson('/api/cms/videos', isNew ? { action: 'create', data: payload } : { action: 'update', id: editing.id, data: payload });
            window.location.reload();
          } catch (err) {
            errEl.textContent = err instanceof Error ? err.message : 'Erreur.';
            errEl.hidden = false;
          }
        });
        wrap.appendChild(form);
        return;
      }

      const addBtn = document.createElement('button');
      addBtn.type = 'button';
      addBtn.className = 'cms-btn cms-btn--primary';
      addBtn.textContent = '+ Ajouter une vidéo ou un reportage';
      addBtn.addEventListener('click', () => {
        editing = { categorie: 'presse', format: 'video', date_tri: new Date().toISOString().slice(0, 10), date_exacte: true };
        render();
      });
      wrap.appendChild(addBtn);

      videos.forEach((v) => {
        const card = document.createElement('div');
        card.className = 'cms-card';
        card.innerHTML = `
          <div class="cms-card__head">
            <span>[${esc(v.categorie)}] ${esc(v.titre)}</span>
            <div class="cms-row-actions">
              <button type="button" class="cms-btn cms-btn--light cms-btn--sm" data-edit>Modifier</button>
              <button type="button" class="cms-btn cms-btn--danger cms-btn--sm" data-del>Suppr.</button>
            </div>
          </div>
          <p class="cms-note">${esc(v.media ? `${v.media} · ` : '')}${esc(v.date_libelle)} — ${esc(v.url)}</p>
        `;
        card.querySelector('[data-edit]').addEventListener('click', () => {
          editing = { ...v };
          render();
        });
        card.querySelector('[data-del]').addEventListener('click', async () => {
          if (!confirm(`Supprimer la vidéo « ${v.titre} » ?`)) return;
          try {
            await postCmsJson('/api/cms/videos', { action: 'delete', id: v.id });
            window.location.reload();
          } catch (err) {
            alert(err instanceof Error ? err.message : 'Erreur lors de la suppression.');
          }
        });
        wrap.appendChild(card);
      });
    }
    render();
    createDrawer('Gérer les vidéos & reportages', wrap, null);
  }

  // --- Tiroir 5 : Coordonnées & Horaires du club (shared.club_profile) ---
  function openClubDrawer() {
    const c = JSON.parse(JSON.stringify(initialData.club || {}));
    const wrap = document.createElement('div');
    wrap.style.display = 'flex';
    wrap.style.flexDirection = 'column';
    wrap.style.gap = '14px';

    function render() {
      wrap.innerHTML = '';
      const idCard = document.createElement('div');
      idCard.className = 'cms-card';
      idCard.innerHTML = `
        <div class="cms-card__head">Identité &amp; Contacts (synchronisés sur les 3 sites)</div>
        <div class="cms-grid">
          <label class="cms-field">Nom du club<input type="text" data-c="name" value="${esc(c.name)}" /></label>
          <label class="cms-field">E-mail<input type="email" data-c="email" value="${esc(c.email)}" /></label>
          <label class="cms-field">Téléphone affiché<input type="text" data-c="telephone_display" value="${esc(c.telephone_display)}" /></label>
          <label class="cms-field">Téléphone E.164<input type="text" data-c="telephone_e164" value="${esc(c.telephone_e164)}" /></label>
        </div>
        <div class="cms-grid">
          <label class="cms-field">Rue<input type="text" data-addr="street_address" value="${esc(c.address?.street_address)}" /></label>
          <label class="cms-field">Code postal<input type="text" data-addr="postal_code" value="${esc(c.address?.postal_code)}" /></label>
          <label class="cms-field">Ville<input type="text" data-addr="address_locality" value="${esc(c.address?.address_locality)}" /></label>
          <label class="cms-field">Région<input type="text" data-addr="address_region" value="${esc(c.address?.address_region)}" /></label>
        </div>
        <label class="cms-field">Lien Google Maps (https://)<input type="url" data-c="google_maps_url" value="${esc(c.google_maps_url)}" /></label>
        <div class="cms-grid">
          <label class="cms-field">Facebook (https://)<input type="url" data-soc="facebook" value="${esc(c.social?.facebook || '')}" /></label>
          <label class="cms-field">YouTube (https://)<input type="url" data-soc="youtube" value="${esc(c.social?.youtube || '')}" /></label>
          <label class="cms-field">Instagram (https://)<input type="url" data-soc="instagram" value="${esc(c.social?.instagram || '')}" /></label>
          <label class="cms-field">Lien CGV<input type="text" data-c="cgv_url" value="${esc(c.cgv_url)}" /></label>
        </div>
      `;
      idCard.querySelectorAll('[data-c]').forEach((inp) => {
        inp.addEventListener('input', () => {
          c[inp.getAttribute('data-c')] = inp.value;
          if (inp.getAttribute('data-c') === 'name') c.legal_name = inp.value;
        });
      });
      idCard.querySelectorAll('[data-addr]').forEach((inp) => {
        inp.addEventListener('input', () => {
          c.address[inp.getAttribute('data-addr')] = inp.value;
        });
      });
      idCard.querySelectorAll('[data-soc]').forEach((inp) => {
        inp.addEventListener('input', () => {
          c.social[inp.getAttribute('data-soc')] = inp.value.trim() || null;
        });
      });
      wrap.appendChild(idCard);

      const hrCard = document.createElement('div');
      hrCard.className = 'cms-card';
      const hHead = document.createElement('div');
      hHead.className = 'cms-card__head';
      hHead.textContent = "Horaires d'accueil affichés";
      hrCard.appendChild(hHead);
      (c.opening_hours_display || []).forEach((row, idx) => {
        const rEl = document.createElement('div');
        rEl.style.borderTop = '1px solid #e2e8f0';
        rEl.style.paddingTop = '8px';
        rEl.innerHTML = `
          <div class="cms-grid">
            <label class="cms-field">Jours<input type="text" data-hd="label" value="${esc(row.label)}" /></label>
            <label class="cms-field">Horaires (séparer par ·)<input type="text" data-hd="horaires" value="${esc(row.horaires)}" /></label>
            <label class="cms-field">Précision saison<input type="text" data-hd="precision" value="${esc(row.precision || '')}" /></label>
          </div>
          <div style="margin-top:6px;text-align:right;"><button type="button" class="cms-btn cms-btn--danger cms-btn--sm" data-del-h>Suppr.</button></div>
        `;
        rEl.querySelectorAll('[data-hd]').forEach((inp) => {
          inp.addEventListener('input', () => {
            const k = inp.getAttribute('data-hd');
            row[k] = k === 'precision' ? inp.value.trim() || null : inp.value;
          });
        });
        rEl.querySelector('[data-del-h]').addEventListener('click', () => {
          c.opening_hours_display.splice(idx, 1);
          render();
        });
        hrCard.appendChild(rEl);
      });
      const addH = document.createElement('button');
      addH.type = 'button';
      addH.className = 'cms-btn cms-btn--light cms-btn--sm';
      addH.textContent = '+ Ajouter une ligne horaire';
      addH.addEventListener('click', () => {
        c.opening_hours_display = c.opening_hours_display || [];
        c.opening_hours_display.push({ label: 'Jour', horaires: '14 h – 18 h', precision: null });
        render();
      });
      hrCard.appendChild(addH);

      const txtField = document.createElement('label');
      txtField.className = 'cms-field';
      txtField.innerHTML = `Résumé horaires (SEO &amp; IA)<textarea data-htxt>${esc(c.opening_hours_text)}</textarea>`;
      txtField.querySelector('[data-htxt]').addEventListener('input', (e) => {
        c.opening_hours_text = e.target.value;
      });
      hrCard.appendChild(txtField);
      wrap.appendChild(hrCard);
    }
    render();

    createDrawer('Coordonnées & Horaires du club', wrap, async () => {
      await postCmsJson('/api/cms/club', c);
    });
  }

  const DRAWERS = {
    adhesion: openAdhesionDrawer,
    'centres-aeres': openCentresAeresDrawer,
    flotte: openFlotteDrawer,
    videos: openVideosDrawer,
    club: openClubDrawer,
  };

  document.querySelectorAll('[data-cms-section]').forEach((sec) => {
    const key = sec.getAttribute('data-cms-section');
    const label = sec.getAttribute('data-cms-section-label') || 'Modifier ce bloc';
    const openFn = key ? DRAWERS[key] : null;
    if (!openFn) return;
    const barEl = document.createElement('div');
    barEl.className = 'cms-section-bar cms-ui';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'cms-section-btn';
    btn.textContent = `⚙ ${label}`;
    btn.addEventListener('click', openFn);
    barEl.appendChild(btn);
    sec.prepend(barEl);
  });

  // Menu rapide "Blocs structurés" dans la barre flottante
  let menuPop = null;
  blocksMenuBtn.addEventListener('click', () => {
    if (menuPop) {
      menuPop.remove();
      menuPop = null;
      return;
    }
    menuPop = document.createElement('div');
    menuPop.className = 'cms-menu-pop cms-ui';
    const items = [
      ['Adhésion', openAdhesionDrawer],
      ['Centres aérés & Camping', openCentresAeresDrawer],
      ['Flotte', openFlotteDrawer],
      ['Vidéos', openVideosDrawer],
      ['Coordonnées & Horaires', openClubDrawer],
    ];
    items.forEach(([label, fn]) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'cms-btn cms-btn--light cms-btn--sm';
      b.textContent = label;
      b.addEventListener('click', () => {
        menuPop?.remove();
        menuPop = null;
        fn();
      });
      menuPop.appendChild(b);
    });
    document.body.appendChild(menuPop);
  });

  // -------------------------------------------------------------------------
  // 5. Actions globales : Publier, Annuler, Historique, Quitter
  // -------------------------------------------------------------------------
  publishBtn.addEventListener('click', async () => {
    if (dirtyCount() === 0) return;
    publishBtn.disabled = true;
    statusEl.textContent = 'Publication...';
    try {
      const res = await fetch('/api/cms/publish', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          blocks: Object.fromEntries(pending),
          reset_keys: Array.from(resetKeys),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        alert(data.error || 'Erreur lors de la publication.');
        refreshBar();
        return;
      }
      pending.clear();
      resetKeys.clear();
      window.location.reload();
    } catch {
      alert('Erreur réseau lors de la publication.');
      refreshBar();
    }
  });

  cancelBtn.addEventListener('click', () => {
    for (const [key, el] of elements.entries()) {
      el.textContent = originals.get(key) ?? '';
      el.removeAttribute('data-cms-dirty');
    }
    for (const [, orig] of imgOriginals.entries()) {
      orig.img.setAttribute('src', orig.src);
      orig.img.setAttribute('srcset', orig.srcset);
      orig.img.setAttribute('alt', orig.alt);
      orig.img.style.objectPosition = orig.pos;
      orig.img.removeAttribute('data-cms-dirty');
    }
    pending.clear();
    resetKeys.clear();
    refreshBar();
  });

  historyBtn.addEventListener('click', async () => {
    try {
      const res = await fetch('/api/cms/revisions');
      const data = await res.json();
      if (!res.ok) {
        alert(data.error || 'Impossible de charger l’historique.');
        return;
      }
      const revs = data.revisions || [];
      const backdrop = document.createElement('div');
      backdrop.className = 'cms-modal-backdrop cms-ui';
      const options = revs
        .map(
          (r) =>
            `<option value="${esc(r.id)}">#${esc(r.id)} — ${esc(new Date(r.created_at).toLocaleString('fr-FR'))} (${esc(r.actor)}) : ${esc(r.summary)}</option>`,
        )
        .join('');
      backdrop.innerHTML = `
        <div class="cms-modal">
          <h2>Historique des publications (textes &amp; photos)</h2>
          ${
            revs.length
              ? `<div style="display:flex;flex-direction:column;gap:12px;margin-bottom:16px;">
                  <select class="cms-rev-select" style="width:100%;padding:8px;border-radius:6px;border:1px solid #d1d5db;font-size:13px;">${options}</select>
                  <button type="button" class="cms-btn cms-btn--primary" data-restore-selected>Restaurer cette version</button>
                </div>`
              : '<p>Aucune révision enregistrée.</p>'
          }
          <button type="button" class="cms-btn cms-btn--light" data-close-modal>Fermer</button>
        </div>
      `;
      document.body.appendChild(backdrop);

      backdrop.querySelector('[data-close-modal]').addEventListener('click', () => backdrop.remove());
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) backdrop.remove();
      });
      const restoreBtn = backdrop.querySelector('[data-restore-selected]');
      if (restoreBtn) {
        restoreBtn.addEventListener('click', async () => {
          const select = backdrop.querySelector('.cms-rev-select');
          const revId = Number(select.value);
          if (!confirm(`Restaurer la révision #${revId} ?`)) return;
          restoreBtn.disabled = true;
          const rRes = await fetch('/api/cms/restore', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ revision_id: revId }),
          });
          if (rRes.ok) {
            pending.clear();
            resetKeys.clear();
            window.location.reload();
          } else {
            const err = await rRes.json().catch(() => ({}));
            alert(err.error || `Erreur lors de la restauration (HTTP ${rRes.status}).`);
            restoreBtn.disabled = false;
          }
        });
      }
    } catch {
      alert('Erreur réseau.');
    }
  });

  logoutBtn.addEventListener('click', async () => {
    if (dirtyCount() > 0 && !confirm('Quitter sans publier les modifications en cours ?')) {
      return;
    }
    pending.clear();
    resetKeys.clear();
    await fetch('/api/cms/logout', { method: 'POST' }).catch(() => undefined);
    window.location.reload();
  });

  window.addEventListener('beforeunload', (e) => {
    if (dirtyCount() > 0) {
      e.preventDefault();
      e.returnValue = '';
    }
  });
})();
