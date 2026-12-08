(() => {
  const list = document.getElementById('xlist'), mb = document.getElementById('xmb');
  const el = (tag, text, cls) => { const n = document.createElement(tag); n.textContent = text || ''; if (cls) n.className = cls; return n; };
  const cap = document.getElementById('xcap');
  orcaSettings.get().then(r => { cap.value = r.settings.xDataCap || ''; });
  cap.onchange = () => orcaSettings.set('xDataCap', Math.max(0, +cap.value || 0));
  const show = async k => {
    const r = await orcaExtras.list(k);
    mb.textContent = r.mb.toFixed(1) + ' MB used today (estimate)';
    list.replaceChildren(...(r.items.length ? r.items.map(x => {
      const row = el('div', '', 'row'), info = el('div');
      info.append(el('b', x.title || x.url), el('small', [new Date(x.t).toLocaleString(), x.url, x.from ? 'from ' + x.from : ''].filter(Boolean).join(' · ')));
      (x.fields || []).forEach(f => info.append(el('small', f[0] + ': ' + f[1])));
      info.style.cssText = 'min-width:0;overflow-wrap:anywhere';
      const b = el('button', 'Open', 'btn'); b.onclick = () => orcaExtras.open(k, x.i);
      row.append(info, b); return row;
    }) : [el('div', 'Nothing here yet.', 'row')]));
  };
  document.querySelectorAll('[data-x]').forEach(b => { b.onclick = () => show(b.dataset.x); });
  document.getElementById('xclear').onclick = async () => { await orcaExtras.clear(); show('receipts'); };
  show('receipts');
  document.querySelector('[data-s="extras"]').addEventListener('click', () => show('receipts'));
})();
