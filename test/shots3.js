const { execSync } = require('child_process'), { screen } = require('electron');
module.exports = async c => {
  const z = ms => new Promise(r => setTimeout(r, ms)), W = () => c.win().getContentSize()[0], H = () => c.win().getContentSize()[1];
  const bb = c.win().getContentBounds(); let cx = 640, cy = 400;
  screen.getCursorScreenPoint = () => ({ x: bb.x + cx, y: bb.y + cy }); c.win().isFocused = () => true;
  const at = async (x, y, ms = 900) => { cx = x; cy = y; for (let i = 0; i < 5; i++) { c.pointer(x, y); await z(60); } await z(ms); };
  const grab = n => execSync(`ffmpeg -y -loglevel error -f x11grab -video_size 1280x800 -i ${process.env.DISPLAY} -frames:v 1 /tmp/s3/${n}.png`);
  execSync('mkdir -p /tmp/s3'); c.closeCmd();
  for (const n of ['Study', 'Work', 'Gym', 'Music', 'Travel', 'Art', 'Side']) { c.runAction('newpod:' + n); await z(450); }
  c.runAction('dock:left'); await at(3, 400, 1300); grab('1-dock-more-closed');
  await c.podsV().webContents.executeJavaScript(`document.querySelector('.p.more').click()`); await z(900); grab('2-dock-more-open');
  await at(640, 400, 3000);
  c.S.downloads.unshift({ id: 'x', name: 'movie.zip', state: 'progress', received: 62, total: 100, at: Date.now(), space: c.S.activeSpace });
  c.runAction('dive'); await z(500);
  c.mediaFake(c.S.activeTab, { next: true, prev: true });
  await at(640, 400, 1500); grab('3-pill-compact-rings');
  await at(640, 3, 1500); grab('4-pill-expanded-extras');
  c.app.exit(0);
};
