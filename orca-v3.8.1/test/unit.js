// npm run test:unit: plain Node checks, no Electron needed
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path');
const parseCsv = require('../lib/csv.js'), crashPage = require('../lib/crashpage.js'), makeLock = require('../lib/orcword-lock.js');
let n = 0; const t = (name, fn) => { try { fn(); n++; console.log('  PASS  ' + name); } catch (e) { console.log('  FAIL  ' + name + '\n        ' + e.message); process.exitCode = 1; } };
console.log('Orca unit tests');
t('csv: quotes, commas, CRLF', () => { const r = parseCsv('name,url,user,pw\r\nGH,https://x.com,sam,"p,w""x"\r\n'); assert.deepStrictEqual(r[1], ['GH', 'https://x.com', 'sam', 'p,w"x']); assert.strictEqual(r.length, 2); });
t('csv: empty and blank lines', () => { assert.deepStrictEqual(parseCsv(''), []); assert.strictEqual(parseCsv('a,b\n\n\nc,d').length, 2); });
t('crash page escapes the address', () => { const h = crashPage('https://a.com/?q="><script>alert(1)</script>'); assert(!h.includes('<script>')); assert(h.includes('&lt;script&gt;')); });
t('crash page has no link for non-web addresses', () => { assert(!crashPage('file:///etc/passwd').includes('href=')); });
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'orca-unit-')), file = path.join(dir, 'lock.json');
t('lock: off by default, text passes through', () => { const l = makeLock({ file }); assert(!l.configured()); assert.strictEqual(l.wrap('hunter2'), 'hunter2'); assert.strictEqual(l.unwrap('hunter2'), 'hunter2'); });
t('lock: enable, wrap, unwrap, tricky m1: text', () => { const l = makeLock({ file }); l.enable('correct horse'); const w = l.wrap('m1:tricky'); assert(w.startsWith('m1:') && !w.includes('tricky')); assert.strictEqual(l.unwrap(w), 'm1:tricky'); });
t('lock: locked state hides everything, wrong password refused', () => { const l = makeLock({ file }); assert(l.configured() && l.locked()); assert.throws(() => l.wrap('x')); assert.strictEqual(l.unlock('nope'), false); assert.strictEqual(l.fails(), 1); });
t('lock: right password unlocks and old data reads back', () => { const a = makeLock({ file }); a.unlock('correct horse'); const w = a.wrap('hunter2'); a.lockNow(); const b = makeLock({ file }); assert.strictEqual(b.unwrap(w), ''); assert(b.unlock('correct horse')); assert.strictEqual(b.unwrap(w), 'hunter2'); });
t('lock: tampered data does not decrypt', () => { const l = makeLock({ file }); l.unlock('correct horse'); const w = l.wrap('secret'), bad = w.slice(0, -4) + (w.endsWith('AAAA') ? 'BBBB' : 'AAAA'); assert.strictEqual(l.unwrap(bad), ''); });
t('lock: locks itself after idle time', () => { const l = makeLock({ file, idleMs: 60 }); l.unlock('correct horse'); assert(!l.locked()); const until = Date.now() + 250; while (Date.now() < until) {} /* timers need the loop */ });
t('lock: disable and remove', () => { const l = makeLock({ file }); l.unlock('correct horse'); l.disable(); assert(!l.configured()); l.removeFile(); assert(!fs.existsSync(file)); });
setTimeout(() => { // the idle-lock check needs a turn of the event loop
  const f2 = path.join(dir, 'lock2.json'), l = makeLock({ file: f2, idleMs: 60 }); l.enable('another long one'); assert(!l.locked());
  setTimeout(() => { try { assert(l.locked()); n++; console.log('  PASS  lock: really locks after idle time'); } catch (e) { console.log('  FAIL  lock idle: ' + e.message); process.exitCode = 1; } fs.rmSync(dir, { recursive: true, force: true }); console.log(process.exitCode ? '\nSome unit tests failed\n' : `\nAll ${n} unit tests passed\n`); }, 200);
}, 10);
