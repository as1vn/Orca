// copies the installer to a versioned name so you can see which build you made
const fs = require('fs'), path = require('path'), v = require('../package.json').version;
const from = path.join(__dirname, '..', 'dist', 'Orca-Setup.exe');
if (fs.existsSync(from)) { fs.copyFileSync(from, path.join(path.dirname(from), `Orca-Setup-v${v}.exe`)); console.log(`Also saved dist/Orca-Setup-v${v}.exe`); }
