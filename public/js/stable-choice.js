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
  function status(failed) {
    const box = document.getElementById('toasts');
    if (!box) return;
    box.querySelector('[data-ride-status]')?.remove();
    const msg = document.createElement('div');
    const en = document.documentElement.lang.startsWith('en');
    msg.className = 'toast';
    msg.dataset.rideStatus = failed ? 'error' : 'loading';
    msg.setAttribute('role', 'status');
    msg.textContent = failed
      ? (en ? 'Horse unavailable. Your choice is saved. Reload to retry.' : 'تعذّر تحميل الحصان. اختيارك محفوظ، أعد تحميل الصفحة للمحاولة مجددًا.')
      : (en ? 'Loading your horse and rider…' : 'جارٍ تحميل حصانك مع الفارس…');
    box.append(msg);
    setTimeout(() => msg.remove(), failed ? 5000 : 2500);
  }
  window.CrownixStable = { trial, equip, status };
  let opening = false;
  document.addEventListener('click', async e => {
    const button = e.target.closest('[data-open-stable]');
    if (!button || opening || document.getElementById('cx-stable')) return;
    opening = true;
    button.setAttribute('aria-busy', 'true');
    try {
      const { openStable } = await import('./stable.js?stable=4');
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
