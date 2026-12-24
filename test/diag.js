const { Menu } = require('electron');
module.exports = async c => {
  const z = ms => new Promise(r => setTimeout(r, ms)); let menu = null; Menu.prototype.popup = function () { menu = this; };
  const snap = () => { const t = c.S.tabs.find(x => x.id === c.S.activeTab) || {}; const ov = c.win().contentView.children.filter(v => v.getVisible && v.getVisible() && v.webContents).map(v => (v.webContents.getURL().match(/ui\/(\w+)\.html/) || [])[1]).filter(x => x && !/sidebar|topbar|shell|chrome|hud/.test(x)).join(',');
    return JSON.stringify([t.url && t.url.slice(-22), c.S.tabs.length, c.S.spaces.length, ov, c.win().isFullScreen(), c.settings().sidebarMode, c.S.activeSpace]); };
  const reset = async () => { c.closeCmd(); menu = null; if (c.settings().sidebarMode !== 'docked') c.runAction('sidebar:docked'); await z(500); };
  c.closeCmd(); c.newTab('data:text/html,<title>one</title>'); await z(500); c.newTab('data:text/html,<title>two</title>'); await z(500);
  await reset(); const js = s => c.sbV().webContents.executeJavaScript(s);
  for (const id of ['newtab', 'url', 'bnew', 'hpal', 'bhome', 'bside', 'barch']) {
    await reset(); const a = snap(); await js(`document.getElementById('${id}').click()`); await z(1000);
    const extra = id === 'barch' ? await js('document.body.classList.contains("ar")') : ''; console.log('BTN', id, a !== snap() ? 'works' : menu ? 'menu' : 'NOTHING', extra, snap());
    if (id === 'hpal' && c.tpV()) { await c.tpV().webContents.executeJavaScript('document.getElementById("x").click()'); await z(400); }
  }
  for (const id of ['bmenu', 'hmore']) {
    await reset(); await js(`document.getElementById('${id}').click()`); await z(500); const items = menu ? menu.items.filter(i => i.type !== 'separator') : [];
    console.log('MENU', id, items.length);
    for (const it of items) { if (/Delete/.test(it.label)) continue; await reset(); const a = snap(); it.click(); await z(1100); console.log('ITEM', it.label, a !== snap() ? 'works' : 'NOTHING', snap()); if (c.win().isFullScreen()) c.win().setFullScreen(false); if (c.tpV() && c.tpV().getVisible()) await c.tpV().webContents.executeJavaScript('document.getElementById("x").click()'); }
  }
  c.app.exit(0);
};
