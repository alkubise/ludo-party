// Trial cosmetics are device-only and never enter room:skin or the wallet.
(() => {
  const key = 'crownix.stable.trial.v1';
  let fallback, memoryOnly = false;
  const trial = () => {
    if (memoryOnly) return fallback;
    try { return localStorage.getItem(key); }
    catch { return fallback; }
  };
  function equip(id) {
    fallback = id;
    try {
      if (id) localStorage.setItem(key, id);
      else localStorage.removeItem(key);
      memoryOnly = false;
      return true;
    } catch { memoryOnly = true; return false; }
  }
  window.CrownixStable = { trial, equip };
  let opening = false;
  document.addEventListener('click', async e => {
    const button = e.target.closest('[data-open-stable]');
    if (!button || opening || document.getElementById('cx-stable')) return;
    opening = true;
    button.setAttribute('aria-busy', 'true');
    try {
      const { openStable } = await import('./stable.js');
      openStable({ trial, equip });
    } catch (error) {
      console.warn('Stable', error);
      alert(document.documentElement.lang === 'en' ? 'Unable to load the stable. Retry.' : 'تعذّر تحميل الإسطبل. حاول مجددًا.');
    } finally {
      opening = false;
      button.removeAttribute('aria-busy');
    }
  });
})();
