// Runs inside Orca when started with --smoke (see scripts/smoke.js)
module.exports = async c => {
  const z = ms => new Promise(r => setTimeout(r, ms)), results = [];
  const ex = js => c.cmdV().webContents.executeJavaScript(js);
  const esc = () => c.activeWC().emit('before-input-event', { preventDefault() {} }, { type: 'keyDown', key: 'Escape' });
  const check = async (name, fn) => { try { const r = await fn(); results.push([name, r !== false, r === true || r === undefined || r === false ? '' : r]); } catch (e) { results.push([name, false, e.message]); } };
  await check('window is visible', () => c.win().isVisible());
  await check('window shell loads (no sidebar page)', () => /shell\.html/.test(c.win().webContents.getURL()));
  await check('toast appears', async () => { c.toast('Smoke test'); await z(500); return await c.win().webContents.executeJavaScript('document.getElementById("toast").classList.contains("show") && document.getElementById("toast").textContent === "Smoke test"'); });
  await check('startup time (ms)', () => (global.__readyMs ? String(global.__readyMs) : false));
  c.newTab('data:text/html,<title>Smoke</title>hello'); await z(1200);
  await check('Spotlight opens as just a bar', async () => { c.openCmd('cmd'); await z(900); return (await ex('document.querySelectorAll(".it").length')) === 0; });
  await check('quick key np finds New pod', async () => { await ex('q.value="np";q.dispatchEvent(new Event("input"));0'); await z(250); return /New pod/.test(await ex('document.querySelector(".it b").textContent')); });
  await check('calculator answers', async () => { await ex('q.value="2+2*3";q.dispatchEvent(new Event("input"));0'); await z(250); return (await ex('document.querySelector(".it b").textContent')) === '8'; });
  await check('Esc clears then closes', async () => { esc(); await z(300); const cleared = (await ex('q.value')) === ''; esc(); await z(500); return cleared && !c.cmdOpen(); });
  await check('create pod and set colour', async () => { const n = c.S.spaces.length; c.runAction('newpod:Smoke'); c.runAction('podcolor:#e5484d'); const s = c.S.spaces.at(-1); return c.S.spaces.length === n + 1 && s.color === '#e5484d'; });
  await check('close a tab from Spotlight action', async () => { c.newTab('data:text/html,two'); await z(700); const id = c.S.activeTab; c.runAction('closetabid:' + id); await z(300); return !c.S.tabs.some(t => t.id === id); });
  await check('favourite and unfavourite a tab', async () => { c.runAction('favcur'); const t = c.findTab(c.S.activeTab); const ok = t.kind === 'fav'; c.runAction('unpin:' + t.id); return ok && t.kind === 'tab'; });
  await check('Orca Hunt loads', async () => { c.newTab(c.OFFLINE_URL + '#play'); await z(1500); return (await c.activeWC().executeJavaScript('window.__g && window.__g.state')) === 'wheel'; });
  await check('welcome tour loads', async () => { c.newTab(c.TOUR_URL + '#tour'); await z(1200); return /Welcome/.test(c.activeWC().getTitle()); });
  await check('settings page opens', async () => { c.openSettings(); await z(1500); return c.S.tabs.some(t => /settings\.html/.test(t.url)); });
  const bad = results.filter(r => !r[1]);
  console.log('\nOrca smoke test'); for (const [n, ok, note] of results) console.log((ok ? '  PASS  ' : '  FAIL  ') + n + (note ? '  ' + note : ''));
  console.log(bad.length ? `\n${bad.length} failed\n` : '\nAll passed\n');
  c.app.exit(bad.length ? 1 : 0);
};
