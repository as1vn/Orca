// Runs inside Orca when started with --smoke (see scripts/smoke.js)
module.exports = async c => {
  if (process.env.ORCA_SHOTS2) return require('./shots2.js')(c);
  if (process.env.ORCA_SHOTS7) return require('./shots7.js')(c);
  if (process.env.ORCA_SHOTS8) return require('./shots8.js')(c);
  if (process.env.ORCA_DIAG) return require('./diag.js')(c);
  if (process.env.ORCA_SHOTS4) return require('./shots4.js')(c);
  if (process.env.ORCA_SHOTS3) return require('./shots3.js')(c);
  if (process.env.ORCA_SHOTS) return require('./shots.js')(c);
  const z = ms => new Promise(r => setTimeout(r, ms)), results = [];
  const ex = js => c.cmdV().webContents.executeJavaScript(js);
  const esc = () => c.activeWC().emit('before-input-event', { preventDefault() {} }, { type: 'keyDown', key: 'Escape' });
  const check = async (name, fn) => { try { const r = await fn(); results.push([name, r !== false, r === true || r === undefined || r === false ? '' : r]); } catch (e) { results.push([name, false, e.message]); } };
  await check('window is visible', () => c.win().isVisible());
  await check('window shell loads (no sidebar page)', () => /shell\.html/.test(c.win().webContents.getURL()));
  await check('toast appears above the page', async () => { c.toast('Smoke test'); await z(900); const v = c.win().contentView.children.find(v => v.webContents && /hud\.html/.test(v.webContents.getURL()) && v.getVisible()); return !!v && await v.webContents.executeJavaScript('t.classList.contains("on") && t.textContent === "Smoke test"'); });
  await check('startup time (ms)', () => (global.__readyMs ? String(global.__readyMs) : false));
  c.newTab('data:text/html,<title>Smoke</title>hello'); await z(1200);
  await check('Spotlight opens as just a bar', async () => { c.openCmd('cmd'); await z(900); return (await ex('document.querySelectorAll(".it").length')) === 0; });
  await check('Ctrl+3 opens the Actions grid', async () => { c.cmdV().webContents.focus(); c.cmdV().webContents.sendInputEvent({ type: 'keyDown', keyCode: '3', modifiers: ['control'] }); await z(400); return await ex('!head.hidden && list.classList.contains("grid")'); });
  await check('selected tile paints its own highlight', async () => { await ex('setCat("tabs");0'); await z(900); return await ex('!document.getElementById("glide") && getComputedStyle(rowEls[sel]).boxShadow !== "none"'); });
  await check('X on a favicon closes the tab, Spotlight stays', async () => { const n = c.S.tabs.length; await ex('document.querySelector(".kill").click();0'); await z(700); return c.S.tabs.length === n - 1 && await ex('!!document.querySelector("#head b")'); });
  await check('typing shows grey autocomplete', async () => { await ex('setCat("all");q.value="new p";q.dispatchEvent(new Event("input"));0'); await z(300); return await ex('document.getElementById("ghost").lastChild.textContent.length > 0'); });
  await check('quick key np finds New pod', async () => { await ex('q.value="np";q.dispatchEvent(new Event("input"));0'); await z(250); return /New pod/.test(await ex('document.querySelector(".it b").textContent')); });
  await check('calculator answers', async () => { await ex('q.value="2+2*3";q.dispatchEvent(new Event("input"));0'); await z(250); return (await ex('document.querySelector(".it b").textContent')) === '8'; });
  await check('Esc clears then closes', async () => { esc(); await z(300); const cleared = (await ex('q.value')) === ''; esc(); await z(500); return cleared && !c.cmdOpen(); });
  await check('create pod and set colour', async () => { const n = c.S.spaces.length; c.runAction('newpod:Smoke'); c.runAction('podcolor:#e5484d'); const s = c.S.spaces.at(-1); return c.S.spaces.length === n + 1 && s.color === '#e5484d'; });
  await check('close a tab from Spotlight action', async () => { c.newTab('data:text/html,two'); await z(700); const id = c.S.activeTab; c.runAction('closetabid:' + id); await z(300); return !c.S.tabs.some(t => t.id === id); });
  await check('favourite and unfavourite a tab', async () => { c.runAction('favcur'); const t = c.findTab(c.S.activeTab); const ok = t.kind === 'fav'; c.runAction('unpin:' + t.id); return ok && t.kind === 'tab'; });
  await check('Orca Hunt loads', async () => { c.newTab(c.OFFLINE_URL + '#play'); await z(1500); return (await c.activeWC().executeJavaScript('window.__g && window.__g.state')) === 'wheel'; });
  await check('welcome tour loads', async () => { c.newTab(c.TOUR_URL + '#tour'); await z(1200); return /Welcome/.test(c.activeWC().getTitle()); });
  await check('settings page opens', async () => { c.openSettings(); await z(1500); return c.S.tabs.some(t => /settings\.html/.test(t.url)); });
  await check('tab cap keeps history and typed text', async () => {
    const srv = require('http').createServer((q, r) => { r.setHeader('content-type', 'text/html'); r.end('<title>' + q.url + '</title><input>'); });
    await new Promise(r => srv.listen(0, '127.0.0.1', r));
    const page = n => 'http://127.0.0.1:' + srv.address().port + '/' + n;
    c.settings().liveTabs = 2;
    c.newTab(page('a')); await z(700); const a = c.S.activeTab; c.activeWC().loadURL(page('a2')); await z(700);
    c.newTab(page('typed')); await z(700); const k = c.S.activeTab; await c.activeWC().executeJavaScript('document.querySelector("input").value="draft";0');
    for (const n of ['b', 'c', 'd']) { c.newTab(page(n)); await z(700); }
    await c.trimTabs(); await z(500);
    const slept = !c.views.has(a), kept = c.views.has(k);
    c.runAction('closetabid:none'); c.activate(a); await z(1200);
    const ok = slept && kept && c.activeWC().navigationHistory.canGoBack(); srv.close(); return ok;
  });
  await check('hidden overlays are freed and reopen', async () => { c.closeCmd(); for (let i = 0; i < 3; i++) c.reapOverlays(); await z(300); const gone = !c.cmdV(); c.openCmd(); await z(1200); const ok = await c.cmdV().webContents.executeJavaScript('!!document.querySelector("#q")'); c.closeCmd(); return gone && ok; });
  await check('minimised nap keeps only the current page, Orca pages included', async () => { c.settings().liveTabs = 0; c.openSettings(); await z(1200); c.newTab('data:text/html,front'); await z(900); await c.napAll(); await z(500); return c.views.size <= 2 && c.views.has(c.S.activeTab); });
  await check('light-effects mode still animates Spotlight', async () => { c.settings().effects = 'off'; c.closeCmd(); c.openCmd(); await z(1200); const n = await c.cmdV().webContents.executeJavaScript('getComputedStyle(wrap).animationName + "|" + getComputedStyle(bar).transitionDuration'); c.closeCmd(); return n.startsWith('popLite|0.32'); });
  await check('new tab shows clock and continue cards', async () => { c.S.history.unshift({ url: 'https://example.com/', title: 'Example', spaceId: c.S.activeSpace }); c.newTab(); await z(1500); return await c.activeWC().executeJavaScript('clock.textContent.length > 3 && recent.children.length > 0'); });
  await check('focus mode pauses a listed site and releases it', async () => {
    const srv = require('http').createServer((q, r) => r.end('<title>site</title>')); await new Promise(r => srv.listen(0, '127.0.0.1', r));
    c.settings().focusSites = ['127.0.0.1']; c.setFocus(5); c.newTab('http://127.0.0.1:' + srv.address().port + '/'); await z(1800);
    const held = c.activeWC().getURL().includes('focus.html'); c.setFocus(0); await z(1500);
    const free = c.activeWC().getURL().startsWith('http://127.0.0.1'); srv.close(); return held && free;
  });
  await c.newTab(); await z(1500); require('fs').writeFileSync('/tmp/newtab.png', (await c.activeWC().capturePage()).toPNG());
  await check('window buttons stay loaded and reach the app', async () => {
    c.settings().hideControls = false; require('electron').nativeTheme.emit('updated'); await z(1200); for (let i = 0; i < 4; i++) c.reapOverlays(); await z(500);
    const v = c.win().contentView.children.find(v => v.webContents && v.webContents.getURL().endsWith('chrome.html#cluster')); if (!v) return false;
    const w = c.win(), real = w.maximize; let hit = false; w.maximize = () => { hit = true; };
    await v.webContents.executeJavaScript('document.getElementById("max").click()'); await z(500); w.maximize = real; return hit;
  });
  const isle = () => c.win().contentView.children.find(v => v.webContents && v.webContents.getURL().endsWith('island.html'));
  await check('top pill opens, lists tabs, switches and closes', async () => {
    c.closeCmd(); c.newTab('data:text/html,one'); await z(700); c.newTab('data:text/html,two'); await z(700);
    const { screen } = require('electron'), realCur = screen.getCursorScreenPoint, realFocus = c.win().isFocused, W = c.win().getContentSize()[0], bb = c.win().getContentBounds();
    screen.getCursorScreenPoint = () => ({ x: bb.x + Math.round(W / 2), y: bb.y + 3 }); c.win().isFocused = () => true;
    c.pointer(W / 2, 2); c.pointer(W / 2, 2); await z(1200);
    const v = isle(); if (!v) return false; const js = s => v.webContents.executeJavaScript(s);
    require('fs').writeFileSync('/tmp/isle.png', (await v.webContents.capturePage()).toPNG());
    const before = c.S.activeTab; await js('[...document.querySelectorAll(".t:not(.act)")][0].click()'); await z(600);
    const switched = c.S.activeTab !== before, n = c.S.tabs.length; await js('document.querySelector(".t i").click()'); await z(800);
    screen.getCursorScreenPoint = realCur; c.win().isFocused = realFocus;
    return switched && c.S.tabs.length === n - 1;
  });
  await check('top-left corner opens Spotlight on tabs', async () => { c.pointer(500, 400); c.pointer(2, 2); c.pointer(2, 2); await z(1500); const ok = await c.cmdV().webContents.executeJavaScript('document.querySelector("#head b")?.textContent === "Tabs"'); c.closeCmd(); return ok; });
  await check('tab bar shows three tabs, dots reveal the rest', async () => {
    const { screen } = require('electron'), realCur = screen.getCursorScreenPoint, realFocus = c.win().isFocused, W = c.win().getContentSize()[0], bb = c.win().getContentBounds();
    screen.getCursorScreenPoint = () => ({ x: bb.x + Math.round(W / 2), y: bb.y + 3 }); c.win().isFocused = () => true;
    for (let i = 0; i < 6; i++) { c.newTab('data:text/html,more' + i); await z(500); }
    c.pointer(W / 2, 2); c.pointer(W / 2, 2); await z(1300);
    const v = isle(), js = s => v.webContents.executeJavaScript(s);
    const bar = await js('document.querySelectorAll("#row .t").length'), h0 = v.getBounds().height;
    await js('document.querySelector(".t.dots").click()'); await z(900);
    const extra = await js('document.querySelectorAll("#more .t").length'), h1 = v.getBounds().height;
    screen.getCursorScreenPoint = realCur; c.win().isFocused = realFocus; c.closeCmd();
    return bar <= 5 && extra > 0 && h1 > h0;
  });
  const cursorAt = (x, y) => { const { screen } = require('electron'), bb = c.win().getContentBounds(), real = screen.getCursorScreenPoint, rf = c.win().isFocused; screen.getCursorScreenPoint = () => ({ x: bb.x + Math.round(x), y: bb.y + Math.round(y) }); c.win().isFocused = () => true; return () => { screen.getCursorScreenPoint = real; c.win().isFocused = rf; }; };
  await check('pod dock opens on the left edge, switches pods and makes a new one', async () => {
    const [W, H] = c.win().getContentSize(), back = cursorAt(3, H / 2);
    c.pointer(3, H / 2); c.pointer(3, H / 2); await z(1300);
    const v = c.podsV(); if (!v) return false; const js = s => v.webContents.executeJavaScript(s), before = c.S.spaces.length;
    await js('document.querySelector(".p.add").click()'); await z(700);
    await js('document.getElementById("in").value="Study";document.getElementById("go").click()'); await z(900);
    back(); return c.S.spaces.length === before + 1 && c.S.spaces.at(-1).name === 'Study' && c.S.activeSpace === c.S.spaces.at(-1).id;
  });
  await check('dock keeps 4 pods and puts the rest behind a ··· list', async () => {
    for (let i = 0; i < 5; i++) c.runAction('newpod:More' + i); await z(700);
    const [W, H] = c.win().getContentSize(), back = cursorAt(3, H / 2); c.pointer(3, H / 2); c.pointer(3, H / 2); await z(1300);
    const v = c.podsV(); if (!v) return false; const js = s => v.webContents.executeJavaScript(s);
    const shown = await js('document.querySelectorAll(".p:not(.more):not(.add)").length'), hasMore = await js('!!document.querySelector(".p.more")');
    await js('document.querySelector(".p.more").click()'); await z(700);
    const rows = await js('document.querySelectorAll(".r").length'), open = await js('document.body.classList.contains("mo")');
    await js('document.querySelector(".r").click()'); await z(600); back();
    return shown === 4 && hasMore && rows >= 3 && open && c.S.spaces.some(s => s.id === c.S.activeSpace);
  });
  await check('sidebar docks and shifts the page, auto-hides, peeks on the edge, turns off', async () => {
    const [W, H] = c.win().getContentSize(); c.runAction('sidebar:docked'); await z(1000);
    const v = c.sbV(); if (!v) return false; const js = s => v.webContents.executeJavaScript(s), w = v.getBounds().width;
    const rows = await js('document.querySelectorAll(".tab").length'), pods = await js('document.querySelectorAll(".pd").length');
    const tb = c.tbV(), docked = c.pageBounds().x === w && c.pageBounds().y === 36 && !!tb && tb.getBounds().height === 36 && tb.getBounds().x === w && v.getBounds().x === 0 && c.sbS() === 1 && rows > 0 && pods > 0;
    await js('document.querySelector(".tab").dispatchEvent(new MouseEvent("mouseenter"))'); await z(900); const tip = !!c.tipV() && c.tipV().getVisible(); await js('document.querySelector(".tab").dispatchEvent(new MouseEvent("mouseleave"))');
    c.runAction('sidebarside:right'); await z(500); const right = c.pageBounds().x === 8 && v.getBounds().x === W - w && c.tbV().getBounds().x === 0; c.runAction('sidebarside:left');
    c.runAction('sidebar:auto'); await z(600); const auto = c.pageBounds().x === 0 && c.sbS() === 0;
    const back = cursorAt(1, H / 2); await z(900); const peek = c.sbS() === 2; back();
    c.runAction('sidebar:off'); await z(600); return tip && docked && right && auto && peek && c.sbS() === 0 && c.pageBounds().x === 0;
  });
  await check('drag reorders tabs, pins one and moves one to another pod', async () => {
    c.runAction('sidebar:docked'); c.newTab('data:text/html,<title>one</title>'); await z(300); c.newTab('data:text/html,<title>two</title>'); await z(900);
    const js = s => c.sbV().webContents.executeJavaScript(s), list = () => c.S.tabs.filter(t => t.kind === 'tab' && t.spaceId === c.S.activeSpace && !t.folderId);
    const drag = (from, sel, fy) => js(`(()=>{const a=document.querySelector('#tabs [data-id="${from}"]'),o=a.getBoundingClientRect(),ev=(t,el,x,y)=>el.dispatchEvent(new PointerEvent(t,{bubbles:true,button:0,pointerId:1,clientX:x,clientY:y}));document.body.setPointerCapture=()=>{};ev('pointerdown',a,o.x+40,o.y+8);ev('pointermove',document,o.x+50,o.y+18);const r=document.querySelector('${sel}').getBoundingClientRect();ev('pointermove',document,r.x+r.width/2,r.y+r.height*${fy});ev('pointerup',document,0,0)})()`);
    const [a, b] = list().slice(-2).map(t => t.id); await drag(b, `#tabs [data-id="${a}"]`, 0.2); await z(600);
    const order = list().slice(-2).map(t => t.id).join() === [b, a].join();
    await drag(b, '#head', 0.5); await z(600); const pinned = c.S.tabs.find(t => t.id === b).kind === 'pinned';
    const other = c.S.spaces.find(s => s.id !== c.S.activeSpace); let moved = true;
    if (other) { await drag(a, `.pd[data-pod="${other.id}"]`, 0.5); await z(900); const mt = c.S.tabs.find(t => t.id === a); moved = !!mt && mt.spaceId === other.id; }
    c.runAction('sidebar:off'); await z(500); return order && pinned && moved && !!other;
  });
  await check('favourites and tabs stay in their pod; start page tiles can be removed', async () => {
    const home = c.S.activeSpace, other = c.S.spaces.find(s => s.id !== home); if (!other) return false;
    const t = c.newTab('data:text/html,<title>fav</title>'); await z(400); t.kind = 'fav';
    const here = c.S.tabs.filter(x => x.spaceId === home).map(x => x.id);
    c.runAction('sidebar:docked'); c.runAction('space:' + other.id); await z(1200);
    const n = await c.sbV().webContents.executeJavaScript(`[...document.querySelectorAll('#ess [data-id],#tabs [data-id],#pins [data-id]')].map(e=>e.dataset.id)`);
    const apart = !n.some(id => here.includes(id));
    c.runAction('space:' + home); c.runAction('sidebar:off'); await z(500); c.closeTab(t.id); t.kind = 'tab'; c.closeTab(t.id);
    c.S.history.unshift({ url: 'https://example.com/', title: 'Example', at: Date.now(), space: home });
    c.newTab(); await z(1800); const w = c.activeWC(), js = s => w.executeJavaScript(s);
    const had = await js(`[...document.querySelectorAll('#recent small')].some(e=>e.textContent==='example.com')`);
    await js(`[...document.querySelectorAll('#recent a')].find(a=>a.textContent.includes('example.com')).querySelector('button').click()`); await z(1500);
    return apart && had && !c.S.history.some(h => h.url === 'https://example.com/' && h.space === home);
  });
  await check('live activity shows a note while the sidebar is docked', async () => {
    c.runAction('sidebar:docked'); await z(900); c.toast('Link copied'); await z(900);
    const v = c.win().contentView.children.find(x => x.webContents && /live\.html/.test(x.webContents.getURL()));
    const ok = !!v && await v.webContents.executeJavaScript(`document.body.classList.contains('on') && document.getElementById('t').textContent === 'Link copied'`);
    c.runAction('sidebar:off'); await z(500); return ok;
  });
  await check('App color and the pod theme picker drive the gradient', async () => {
    const st = c.settings(), before = c.tint().css, app0 = st.appColor;
    st.appColor = '#ff3366'; c.runAction('sidebarside:left'); c.runAction('sidebar:off'); await z(300);
    const viaApp = c.tint().color === '#ff3366' && c.tint().css !== before; st.appColor = app0 || '';
    c.runAction('podtheme'); await z(1200); const v = c.tpV(); if (!v) return false; const js = s => v.webContents.executeJavaScript(s);
    const open = await js('document.querySelectorAll(".dot").length === 2 && !!document.getElementById("wheel")');
    await js('document.querySelectorAll("#pre button")[1].click()'); await z(500); const prev = c.tint().color === '#ff8a5c';
    await js('document.getElementById("x").click()'); await z(500); const cancelled = c.tint().color !== '#ff8a5c' && !c.tpV().getVisible();
    c.runAction('podtheme'); await z(900); await js('document.querySelectorAll("#pre button")[2].click()'); await z(400); await js('document.getElementById("done").click()'); await z(500);
    const sp = c.S.spaces.find(s => s.id === c.S.activeSpace), kept = !!sp.theme && sp.theme.a === '#2f9bff' && sp.color === '#2f9bff' && c.tint().color === '#2f9bff';
    delete sp.theme; sp.color = '#3b6df6';
    return viaApp && open && prev && cancelled && kept;
  });
  await check('picker sets a pod emoji; sidebar Clear and mini player work', async () => {
    c.runAction('sidebar:docked'); await z(900); c.runAction('podtheme'); await z(1200); const p = s => c.tpV().webContents.executeJavaScript(s);
    await p('document.querySelector(\'#emo button[data-e="🎮"]\').click()'); await z(300); await p('document.getElementById("done").click()'); await z(600);
    const sp = c.S.spaces.find(s => s.id === c.S.activeSpace), emo = sp.icon === '🎮'; sp.icon = '';
    c.newTab('data:text/html,<title>a</title>'); await z(300); c.newTab('data:text/html,<title>b</title>'); await z(500);
    const mine = () => c.S.tabs.filter(t => t.kind === 'tab' && t.spaceId === c.S.activeSpace && !t.folderId).length, js = s => c.sbV().webContents.executeJavaScript(s);
    await js('document.getElementById("clear").click()'); await z(900); const cleared = mine() === 1;
    c.mediaFake(c.S.activeTab, { next: true, prev: true }); await z(2000);
    const player = await js('document.body.classList.contains("pl-on") && !!document.getElementById("plt").textContent');
    c.runAction('sidebar:off'); await z(500); return emo && cleared && player;
  });
  await check('sidebar + creates a pod, and the menu path edits it', async () => {
    c.runAction('sidebar:docked'); await z(1000); const js = s => c.sbV().webContents.executeJavaScript(s), n = c.S.spaces.length;
    await js('document.getElementById("bnew").click()'); await z(700);
    const shown = await js('document.body.classList.contains("pf")');
    await js('document.getElementById("pfn").value="Gym";document.getElementById("pfs").click()'); await z(900);
    const made = c.S.spaces.length === n + 1 && c.S.spaces.at(-1).name === 'Gym';
    c.runAction('sidebar:off'); await z(500); return shown && made;
  });
  await check('island has quick actions and follows light mode', async () => {
    const [W] = c.win().getContentSize(), th = c.settings().theme; c.settings().theme = 'light'; c.runAction('islandmode:always'); c.runAction('dock:left');
    const back = cursorAt(W / 2, 3); await z(1500); const v = c.isleV(); if (!v) { back(); return false; }
    const ok = await v.webContents.executeJavaScript('document.body.classList.contains("lt") && document.querySelectorAll("#acts button").length === 9 && getComputedStyle(document.getElementById("pill")).backgroundColor === "rgb(255, 255, 255)"');
    back(); c.settings().theme = th; c.runAction('islandmode:always'); return ok;
  });
  await check('compact capsule shows without hover, stays small, hides for Spotlight', async () => {
    const [W, H] = c.win().getContentSize(), back = cursorAt(W / 2, 400); c.runAction('islandmode:always'); await z(300);
    c.pointer(W / 2, 400); await z(900);
    const v = isle(); if (!v || c.isleS() !== 1) return false; const bnd = v.getBounds(); const small = bnd.height <= 40 && bnd.width <= 280;
    c.openCmd('cmd'); c.pointer(W / 2, 400); await z(500); const hid = c.isleS() === 0; c.closeCmd(); c.pointer(W / 2, 400); await z(500); const back1 = c.isleS() === 1;
    c.runAction('islandmode:hover'); await z(500); const hov = c.isleS() === 0; c.runAction('islandmode:always'); back(); return small && hid && back1 && hov;
  });
  await check('pod dock follows its side and idle settings', async () => {
    const [W, H] = c.win().getContentSize(), back = cursorAt(W / 2, 400); c.runAction('dock:right'); c.runAction('dockidle:dots'); c.pointer(W / 2, 400); await z(300);
    for (let i = 0; i < 6; i++) { c.pointer(W / 2, 400); await z(150); }
    let v = c.podsV(), onRight = !!v && v.getBounds().x > W / 2;
    c.runAction('dock:bottom'); await z(400); v = c.podsV(); const onBottom = !!v && v.getBounds().y > H / 2 && v.getBounds().height <= 30;
    c.runAction('dockidle:hidden'); await z(400); const hidden = c.podsS() === 0;
    c.runAction('dock:off'); await z(300); const off = c.podsS() === 0; c.runAction('dock:left'); c.runAction('dockidle:dots'); back(); return onRight && onBottom && hidden && off;
  });
  const bad = results.filter(r => !r[1]);
  console.log('\nOrca smoke test'); for (const [n, ok, note] of results) console.log((ok ? '  PASS  ' : '  FAIL  ') + n + (note ? '  ' + note : ''));
  console.log(bad.length ? `\n${bad.length} failed\n` : '\nAll passed\n');
  c.app.exit(bad.length ? 1 : 0);
};
