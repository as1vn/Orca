const { execSync } = require('child_process'), { screen, nativeTheme } = require('electron');
module.exports = async c => {
  const z = ms => new Promise(r => setTimeout(r, ms)), bb = c.win().getContentBounds(); let cx = 700, cy = 500;
  screen.getCursorScreenPoint = () => ({ x: bb.x + cx, y: bb.y + cy }); c.win().isFocused = () => true;
  const grab = n => execSync(`ffmpeg -y -loglevel error -f x11grab -video_size 1280x800 -i ${process.env.DISPLAY} -frames:v 1 /tmp/s4/${n}.png`);
  execSync('mkdir -p /tmp/s4'); c.closeCmd();
  const fs = require('fs'), slug = { M: 'gmail', '▶': 'youtube', G: 'github', R: 'reddit', F: 'figma', N: 'notion', L: 'linear', D: 'googledocs', Y: 'ycombinator', V: 'theverge', A: 'arstechnica', '♪': 'tiktok', e: '', GG: 'google' };
  const svg = x => 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">${x}</svg>`);
  const L = (bg, fg, t, fs = 14) => svg(`<rect width="24" height="24" rx="6" fill="${bg}"/><text x="12" y="${12 + fs * .36}" font-size="${fs}" font-family="Arial" font-weight="700" text-anchor="middle" fill="${fg}">${t}</text>`);
  const ICON = { Gmail: svg('<rect width="24" height="24" rx="5" fill="#fff"/><path d="M3 7l9 6 9-6v11H3z" fill="#ea4335"/><path d="M3 7l9 6 9-6" fill="none" stroke="#fff" stroke-width="1.4"/><path d="M3 7v11h3V10zM21 7v11h-3V10z" fill="#c5221f"/>'),
    Notion: L('#fff', '#111', 'N', 15), Reddit: svg('<circle cx="12" cy="12" r="12" fill="#ff4500"/><ellipse cx="12" cy="13.5" rx="6" ry="4.2" fill="#fff"/><circle cx="9.5" cy="13" r="1.1" fill="#ff4500"/><circle cx="14.5" cy="13" r="1.1" fill="#ff4500"/><circle cx="17" cy="8" r="1.4" fill="#fff"/>'),
    Figma: svg('<rect width="24" height="24" rx="6" fill="#1e1e1e"/><circle cx="14" cy="12" r="3" fill="#1abcfe"/><rect x="8" y="3.5" width="6" height="5.5" rx="2.7" fill="#f24e1e"/><rect x="8" y="9" width="6" height="6" rx="3" fill="#a259ff"/><rect x="8" y="15" width="6" height="5.5" rx="2.7" fill="#0acf83"/>'),
    GitHub: svg('<circle cx="12" cy="12" r="12" fill="#fff"/><path d="M12 3a9 9 0 00-2.8 17.5c.45.08.6-.2.6-.43v-1.6c-2.5.55-3-1.2-3-1.2-.4-1-1-1.3-1-1.3-.8-.55.06-.54.06-.54.9.06 1.4.93 1.4.93.8 1.4 2.1 1 2.6.76.08-.6.3-1 .57-1.25-2-.23-4.1-1-4.1-4.45 0-1 .35-1.8.93-2.4-.1-.23-.4-1.15.09-2.4 0 0 .76-.24 2.5.92a8.6 8.6 0 014.5 0c1.7-1.16 2.5-.92 2.5-.92.5 1.25.18 2.17.09 2.4.58.6.93 1.4.93 2.4 0 3.45-2.1 4.2-4.1 4.43.3.27.6.8.6 1.6v2.4c0 .25.15.52.6.43A9 9 0 0012 3z" fill="#111"/>'),
    YouTube: svg('<rect y="4" width="24" height="16" rx="5" fill="#ff0000"/><path d="M10 8.5v7l6-3.5z" fill="#fff"/>'),
    Linear: svg('<rect width="24" height="24" rx="6" fill="#5e6ad2"/><path d="M5 13.5L10.5 19M5 10l9 9M6.5 7.2L16.8 17.5M9.5 5.2l9.3 9.3M13.5 5l5.5 5.5" stroke="#fff" stroke-width="1.5" stroke-linecap="round"/>'),
    Docs: svg('<path d="M6 2h8l5 5v15H6z" fill="#4285f4"/><path d="M14 2l5 5h-5z" fill="#a1c2fa"/><path d="M9 12h7M9 15h7M9 18h5" stroke="#fff" stroke-width="1.3"/>'),
    HN: L('#ff6600', '#fff', 'Y', 15), Verge: L('#fff', '#5200ff', 'V', 15), Ars: L('#ff4e00', '#fff', 'A', 15),
    TikTok: svg('<rect width="24" height="24" rx="6" fill="#000"/><path d="M13 5v9.5a2.7 2.7 0 11-2.7-2.7M13 5c.3 2 1.6 3.3 3.8 3.5" fill="none" stroke="#25f4ee" stroke-width="2" transform="translate(-.8 0)"/><path d="M13 5v9.5a2.7 2.7 0 11-2.7-2.7M13 5c.3 2 1.6 3.3 3.8 3.5" fill="none" stroke="#fe2c55" stroke-width="2" transform="translate(.8 0)"/>'),
    Emote: L('#12b886', '#fff', 'e', 15), Google: svg('<rect width="24" height="24" rx="12" fill="#fff"/><text x="12" y="17.5" font-size="16" font-family="Arial" font-weight="700" text-anchor="middle" fill="#4285f4">G</text>') };
  const page = (t, bg) => 'data:text/html,' + encodeURIComponent(`<title>${t}</title><body style="margin:0;background:${bg};font:700 46px system-ui;padding:90px 60px;color:#222">${t}`);
  for (const n of ['Work', 'Study', 'Aslam']) { c.runAction('newpod:' + n); await z(450); }
  const mk = (title, key, kind, extra = {}) => { const t = c.newTab(page(title, '#f4f5f9')); t.title = title; t.favicon = ICON[key]; if (kind) { t.kind = kind; t.pinUrl = t.url; } Object.assign(t, extra); return t; };
  mk('Gmail', 'Gmail', 'fav'); mk('Notion', 'Notion', 'fav'); mk('Reddit', 'Reddit', 'fav'); mk('Figma', 'Figma', 'fav'); mk('GitHub', 'GitHub', 'fav'); mk('YouTube', 'YouTube', 'fav');
  mk('Linear - Sprint 42', 'Linear', 'pinned'); mk('Docs - Q4 plan', 'Docs', 'pinned');
  c.S.folders = [{ id: 'f1', spaceId: c.S.activeSpace, kind: 'tab', name: 'to read', open: true }];
  mk('Hacker News', 'HN', null, { folderId: 'f1' }); mk('The Verge', 'Verge', null, { folderId: 'f1' }); mk('Ars Technica', 'Ars', null, { folderId: 'f1' });
  mk('TikTok - Make Your Day', 'TikTok'); mk('emote2ss - animated WEBP', 'Emote'); const cur = mk('007 - Google Search', 'Google'); c.activate(cur.id);
  await z(800);
  c.settings().theme = 'dark'; c.runAction('sidebar:docked'); await z(1500); grab('1-docked-dark'); c.runAction('podtheme'); await z(1500); grab('5-picker'); await c.tpV().webContents.executeJavaScript("document.getElementById('x').click()"); await z(600);
  c.settings().theme = 'light'; c.runAction('sidebar:docked'); await z(1500); grab('2-docked-light');
  await c.sbV().webContents.executeJavaScript(`document.querySelectorAll('.tab')[2].dispatchEvent(new MouseEvent('mouseenter'))`); await z(900); grab('5-hover-card-light');
  await c.sbV().webContents.executeJavaScript(`document.querySelectorAll('.tab')[2].dispatchEvent(new MouseEvent('mouseleave'))`); await z(400); c.settings().theme = 'dark'; c.runAction('sidebar:docked'); await z(1200);
  await c.sbV().webContents.executeJavaScript(`document.querySelectorAll('.tab')[3].dispatchEvent(new MouseEvent('mouseenter'))`); await z(900); grab('6-hover-card-dark');
  await c.sbV().webContents.executeJavaScript(`document.querySelectorAll('.tab')[3].dispatchEvent(new MouseEvent('mouseleave'))`); await z(400);
  c.settings().theme = 'dark'; c.runAction('sidebarside:right'); await z(1200); grab('3-right');
  c.runAction('sidebarside:left'); c.runAction('sidebar:auto'); await z(900); cx = 1; cy = 400; await z(1500); grab('4-auto-peek');
  c.runAction('sidebar:off'); c.runAction('dock:left'); await z(600); cx = 3; cy = 400; await z(1500);
  await c.podsV().webContents.executeJavaScript(`(()=>{const r=document.getElementById('dock').getBoundingClientRect(),e=new MouseEvent('mousemove',{clientX:20,clientY:r.top+12+52*1+22,bubbles:true});document.getElementById('dock').dispatchEvent(e)})()`); await z(600); grab('6-dock-tip');
  c.app.exit(0);
};
