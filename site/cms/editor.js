(() => {
  if (document.body.dataset.cmsEdit !== 'true') return;

  const originals = new Map();
  const pending = new Map();
  const elements = new Map();

  const bar = document.createElement('div');
  bar.className = 'cms-bar cms-ui';
  bar.innerHTML = `
    <span class="cms-bar__status" data-cms-status>Mode édition</span>
    <button type="button" class="cms-btn cms-btn--primary" data-cms-publish disabled>Publier</button>
    <button type="button" class="cms-btn" data-cms-cancel disabled>Annuler</button>
    <button type="button" class="cms-btn" data-cms-history>Historique</button>
    <button type="button" class="cms-btn cms-btn--danger" data-cms-logout>Quitter</button>
  `;
  document.body.appendChild(bar);

  const statusEl = bar.querySelector('[data-cms-status]');
  const publishBtn = bar.querySelector('[data-cms-publish]');
  const cancelBtn = bar.querySelector('[data-cms-cancel]');
  const historyBtn = bar.querySelector('[data-cms-history]');
  const logoutBtn = bar.querySelector('[data-cms-logout]');

  function refreshBar() {
    const count = pending.size;
    statusEl.textContent = count === 0
      ? 'Mode édition'
      : `Mode édition — ${count} modification${count > 1 ? 's' : ''}`;
    publishBtn.disabled = count === 0;
    cancelBtn.disabled = count === 0;
  }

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

  publishBtn.addEventListener('click', async () => {
    if (pending.size === 0) return;
    publishBtn.disabled = true;
    statusEl.textContent = 'Publication...';
    try {
      const res = await fetch('/api/cms/publish', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ blocks: Object.fromEntries(pending) }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        alert(data.error || 'Erreur lors de la publication.');
        refreshBar();
        return;
      }
      pending.clear();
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
    pending.clear();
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
            `<option value="${r.id}">#${r.id} — ${new Date(r.created_at).toLocaleString('fr-FR')} (${r.actor}) : ${r.summary}</option>`,
        )
        .join('');
      backdrop.innerHTML = `
        <div class="cms-modal">
          <h2>Historique des publications</h2>
          ${
            revs.length
              ? `<div style="display:flex;flex-direction:column;gap:12px;margin-bottom:16px;">
                  <select class="cms-rev-select" style="width:100%;padding:8px;border-radius:6px;border:1px solid #d1d5db;font-size:13px;">${options}</select>
                  <button type="button" class="cms-btn cms-btn--primary" data-restore-selected>Restaurer cette version</button>
                </div>`
              : '<p>Aucune révision enregistrée.</p>'
          }
          <button type="button" class="cms-btn" data-close-modal>Fermer</button>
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
    if (pending.size > 0 && !confirm('Quitter sans publier les modifications en cours ?')) {
      return;
    }
    pending.clear();
    await fetch('/api/cms/logout', { method: 'POST' }).catch(() => undefined);
    window.location.reload();
  });

  window.addEventListener('beforeunload', (e) => {
    if (pending.size > 0) {
      e.preventDefault();
      e.returnValue = '';
    }
  });
})();
