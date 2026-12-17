// npm test: starts Orca in a throwaway profile and checks the main flows
const { spawn } = require('child_process'), os = require('os'), path = require('path'), fs = require('fs');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'orca-smoke-'));
const args = ['.', '--smoke', '--user-data-dir=' + path.join(tmp, 'ud')];
if (process.getuid && process.getuid() === 0) args.push('--no-sandbox');
const p = spawn(require('electron'), args, { stdio: 'inherit', env: { ...process.env, APPDATA: tmp, HOME: tmp } });
p.on('exit', c => { try { fs.rmSync(tmp, { recursive: true, force: true }); } catch {} process.exit(c == null ? 1 : c); });
