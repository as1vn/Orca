// Orcword master password. Saved passwords are first encrypted with a key made from the master password
// (scrypt + AES-256-GCM) and then by Windows. The key lives only in memory: it is dropped after idleMs of
// no use, and on quit. The file only holds a random salt and a verifier, never the key.
const fs = require('fs'), path = require('path'), cr = require('crypto');
module.exports = ({ file, idleMs = 10 * 60 * 1000 }) => {
  let key = null, info, idleT = 0, fails = 0;
  const load = () => { if (info === undefined) { try { info = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { info = null; } } return info; };
  const kdf = (pw, salt) => cr.scryptSync(String(pw), salt, 64, { N: 1 << 15, r: 8, p: 1, maxmem: 128 * 1024 * 1024 });
  const configured = () => !!load();
  const locked = () => configured() && !key;
  const lockNow = () => { key = null; clearTimeout(idleT); };
  const touch = () => { clearTimeout(idleT); if (key) { idleT = setTimeout(lockNow, idleMs); if (idleT.unref) idleT.unref(); } };
  return {
    configured, locked, lockNow, fails: () => fails,
    wrap(t) {
      if (!configured()) return t;
      if (!key) throw new Error('Orcword is locked');
      const iv = cr.randomBytes(12), c = cr.createCipheriv('aes-256-gcm', key, iv), ct = Buffer.concat([c.update(String(t), 'utf8'), c.final()]);
      touch(); return 'm1:' + Buffer.concat([iv, c.getAuthTag(), ct]).toString('base64');
    },
    unwrap(s) {
      if (!configured() || !String(s).startsWith('m1:')) return s;
      if (!key) return '';
      try { const b = Buffer.from(s.slice(3), 'base64'), d = cr.createDecipheriv('aes-256-gcm', key, b.subarray(0, 12)); d.setAuthTag(b.subarray(12, 28)); const out = Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8'); touch(); return out; } catch { return ''; }
    },
    unlock(pw) {
      const i = load(); if (!i) return true;
      const k = kdf(pw, Buffer.from(i.salt, 'base64')), ok = cr.timingSafeEqual(k.subarray(32), Buffer.from(i.v, 'base64'));
      if (ok) { key = k.subarray(0, 32); fails = 0; touch(); } else fails++;
      return ok;
    },
    enable(pw) { // turn the lock on (or change the password): writes the file first, then keeps the key in memory
      const salt = cr.randomBytes(16), k = kdf(pw, salt);
      info = { salt: salt.toString('base64'), v: k.subarray(32).toString('base64') }; key = k.subarray(0, 32);
      fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, JSON.stringify(info)); touch();
    },
    disable() { info = null; lockNow(); },
    removeFile() { try { fs.unlinkSync(file); } catch {} },
  };
};
