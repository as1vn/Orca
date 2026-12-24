const { execSync } = require('child_process'), { screen } = require('electron');
module.exports = async c => {
  const z = ms => new Promise(r => setTimeout(r, ms)), bb = c.win().getContentBounds(); let cx = 700, cy = 500;
  screen.getCursorScreenPoint = () => ({ x: bb.x + cx, y: bb.y + cy }); c.win().isFocused = () => true;
  const grab = n => execSync(`ffmpeg -y -loglevel error -f x11grab -video_size 1280x800 -i ${process.env.DISPLAY} -frames:v 1 /tmp/s7/${n}.png`);
  execSync('mkdir -p /tmp/s7'); c.closeCmd(); c.settings().theme = 'light'; c.runAction('islandmode:always'); c.runAction('dock:off');
  for (const t of ['Notes', 'Maps', 'YouTube']) { const x = c.newTab('data:text/html,<title>' + t + '</title><body style="background:%23dfe3ec">'); await z(500); }
  await z(1200); grab('compact'); cx = 640; cy = 3; await z(1600); grab('island');
  cx = 700; cy = 500; await z(800); c.runAction('sidebar:docked'); await z(1200);
  await c.sbV().webContents.executeJavaScript('document.getElementById("bnew").click()'); await z(900); grab('form'); c.app.exit(0);
};
