(() => {
  const list = document.getElementById('list'), q = document.getElementById('q'); let k = -1;
  const rows = () => [...list.querySelectorAll('.hrow, .dl')];
  const mark = () => { const r = rows(); r.forEach((x, i) => x.classList.toggle('kb', i === k)); if (r[k]) r[k].scrollIntoView({ block: 'nearest' }); };
  new MutationObserver(() => { const n = rows().length; if (k >= n) k = n - 1; mark(); }).observe(list, { childList: true, subtree: true });
  let tt = 0, tel = null;
  window.pageToast = msg => { if (!tel) { tel = document.createElement('div'); tel.className = 'page-toast'; document.body.append(tel); } tel.textContent = msg; tel.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => tel.classList.remove('on'), 2600); };
  const keys = document.createElement('div'); keys.className = 'keys'; keys.innerHTML = '<kbd>/</kbd> search <kbd>\u2191</kbd><kbd>\u2193</kbd> move <kbd>Enter</kbd> open' + (document.body.hasAttribute('data-del') ? ' <kbd>Del</kbd> remove' : '');
  list.after(keys);
  addEventListener('keydown', e => {
    const typing = document.activeElement && ['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName), inQ = document.activeElement === q;
    if ((e.key === '/' && !typing) || (e.ctrlKey && e.key.toLowerCase() === 'f')) { e.preventDefault(); if (q) q.focus(); return; }
    if (e.key === 'Escape' && q) { if (q.value) { q.value = ''; q.dispatchEvent(new Event('input')); } else q.blur(); return; }
    if (typing && !inQ) return;
    const r = rows();
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { if (!r.length) return; e.preventDefault(); k = Math.max(0, Math.min(r.length - 1, k + (e.key === 'ArrowDown' ? 1 : -1))); mark(); }
    else if (e.key === 'Enter' && r[k]) { e.preventDefault(); r[k].classList.contains('dl') ? r[k].dispatchEvent(new MouseEvent('dblclick', { bubbles: true })) : r[k].click(); }
    else if (e.key === 'Delete' && document.body.hasAttribute('data-del') && r[k] && (!inQ || !q.value)) { const b = r[k].querySelector('.del, .ab:last-child'); if (b) b.click(); }
  });
})();
