const { execSync } = require('child_process'), { screen } = require('electron');
module.exports = async c => {
  const z = ms => new Promise(r => setTimeout(r, ms)); const w = c.win(); w.setContentSize(700, 500); w.setPosition(0, 0); await z(800);
  const bb = w.getContentBounds(); let cx = 350, cy = 300; screen.getCursorScreenPoint = () => ({ x: bb.x + cx, y: bb.y + cy }); w.isFocused = () => true;
  const at = async (x, y, ms) => { cx = x; cy = y; for (let i = 0; i < 5; i++) { c.pointer(x, y); await z(60); } await z(ms); };
  execSync('mkdir -p /tmp/s2'); c.closeCmd();
  for (const t of ['Notes', 'Maps', 'Mail']) { c.newTab('data:text/html,<body style="background:%23eef1f7"><h1>' + t); await z(400); }
  await at(350, 300, 800); await at(350, 3, 1300);
  execSync(`ffmpeg -y -loglevel error -f x11grab -video_size 1280x800 -i ${process.env.DISPLAY} -frames:v 1 /tmp/s2/a.png`);
  console.log('BOUNDS', JSON.stringify(c.isleV().getBounds()), JSON.stringify(bb)); c.app.exit(0);
};
