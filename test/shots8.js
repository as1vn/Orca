const { execSync } = require('child_process');
module.exports = async c => {
  const z = ms => new Promise(r => setTimeout(r, ms)); c.closeCmd(); c.settings().theme = 'dark';
  c.runAction('sidebar:docked'); await z(1000); c.runAction('podtheme'); await z(1800);
  execSync(`ffmpeg -y -loglevel error -f x11grab -video_size 1280x800 -i ${process.env.DISPLAY} -frames:v 1 /tmp/picker8.png`); c.app.exit(0);
};
