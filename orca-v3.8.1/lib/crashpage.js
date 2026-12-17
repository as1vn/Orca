// The page shown when a tab keeps crashing. The URL is escaped and only http(s) gets a "Try again" link.
module.exports = function crashPage(url) {
  const safe = /^https?:\/\//.test(url) ? String(url).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])) : '';
  return '<!doctype html><meta charset=utf-8><title>This page crashed</title><body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#111217;color:#f3f4f7;font:15px system-ui,sans-serif;text-align:center"><div><div style="font-size:44px">🐋</div><h2 style="font-weight:600;margin:8px 0">This page crashed a few times in a row</h2><p style="color:#a2a6b3;margin:0 0 20px">Orca stopped retrying so it wouldn\u2019t loop.</p>' + (safe ? '<a href="' + safe + '" style="background:#fff;color:#111;border-radius:99px;padding:10px 22px;text-decoration:none;font-weight:600">Try again</a>' : '') + '</div>';
};
