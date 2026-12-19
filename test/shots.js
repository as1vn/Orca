// screenshots of the bars: ORCA_SHOTS=1 xvfb-run -a npx electron . --smoke --no-sandbox
const { execSync } = require('child_process'), { screen } = require('electron');
module.exports = async c => {
  const z = ms => new Promise(r => setTimeout(r, ms)), W = () => c.win().getContentSize()[0], H = () => c.win().getContentSize()[1];
  const bb = c.win().getContentBounds(); let cx = 600, cy = 400;
  screen.getCursorScreenPoint = () => ({ x: bb.x + cx, y: bb.y + cy }); c.win().isFocused = () => true;
  const at = async (x, y, ms = 900) => { cx = x; cy = y; for (let i = 0; i < 5; i++) { c.pointer(x, y); await z(60); } await z(ms); };
  const grab = n => execSync(`ffmpeg -y -loglevel error -f x11grab -video_size 1280x800 -i ${process.env.DISPLAY} -frames:v 1 /tmp/shots/${n}.png`);
  const mem = tag => { const m = require('electron').app.getAppMetrics(); console.log('MEM', tag, m.length + ' processes', Math.round(m.reduce((a, p) => a + p.memory.workingSetSize, 0) / 1024) + ' MB'); };
  execSync('mkdir -p /tmp/shots');
  c.closeCmd(); for (const t of ['Notes', 'Maps', 'Mail', 'Docs', 'Music']) { c.newTab('data:text/html,<body style="font:40px system-ui;background:%23eef1f7;padding:80px"><h1>' + t + '</h1>'); await z(500); }
  for (const n of ['Study', 'Work']) { c.runAction('newpod:' + n); await z(500); }
  c.runAction('islandmode:off'); c.runAction('dock:off'); await z(800); mem('bars off');
  c.runAction('islandmode:always'); c.runAction('dock:left'); c.runAction('dockidle:dots'); await at(640, 400, 1200); mem('bars on (compact)'); grab('01-compact-island-and-dock-dots');
  await at(640, 3, 1300); grab('02-island-expanded');
  await at(3, 400, 1300); grab('03-dock-left-expanded');
  const v = () => c.podsV().webContents;
  await v().executeJavaScript(`(()=>{const r=document.getElementById('dock').getBoundingClientRect(),e=new MouseEvent('mousemove',{clientX:20,clientY:r.top+12+52+22,bubbles:true});document.getElementById('dock').dispatchEvent(e)})()`); await z(500); grab('04-dock-left-magnified');
  await v().executeJavaScript(`document.querySelector('.p.add').click()`); await z(900); grab('05-dock-left-creating');
  await v().executeJavaScript(`document.getElementById('in').value='Gym';document.getElementById('go').click()`); await z(1800);
  await at(600, 400, 2800); c.runAction('dock:bottom'); await at(600, 400, 900); grab('06-dock-bottom-dots');
  await at(600, H() - 3, 1300); grab('07-dock-bottom-expanded');
  c.runAction('dock:right'); await at(600, 400, 2800); await at(W() - 3, 400, 1300); grab('08-dock-right-expanded');
  mem('dock open'); c.app.exit(0);
};
