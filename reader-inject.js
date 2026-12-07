(() => {
  const ID = 'orca-reader-host';
  const old = document.getElementById(ID);
  if (old) { if (old.__close) old.__close(); else old.remove(); return 'closed'; }

  const text = n => (n.textContent || '').replace(/\s+/g, ' ').trim();
  let best = null, bestScore = 0;
  for (const c of document.querySelectorAll('article, main, [role=main], section, div')) {
    let s = 0;
    for (const ch of c.children) if (ch.tagName === 'P') { const l = text(ch).length; if (l > 40) s += l; }
    if (c.tagName === 'ARTICLE') s *= 1.5;
    if (/comment|sidebar|footer|menu|related|promo|advert/i.test((c.getAttribute('class') || '') + ' ' + c.id)) s *= 0.3;
    if (s > bestScore) { bestScore = s; best = c; }
  }
  if (!best || bestScore < 300) return 'empty';

  const KEEP = new Set('P H1 H2 H3 H4 UL OL LI BLOCKQUOTE PRE CODE EM STRONG B I A BR FIGURE FIGCAPTION IMG TABLE THEAD TBODY TR TD TH HR SUB SUP'.split(' '));
  const DROP = new Set('SCRIPT STYLE NAV ASIDE FORM IFRAME BUTTON SVG NOSCRIPT FOOTER HEADER INPUT SELECT TEXTAREA VIDEO AUDIO CANVAS OBJECT EMBED DIALOG'.split(' '));
  const JUNK = /(^|[\s_-])(share|social|newsletter|subscribe|advert|ads?|comments?|related|promo|cookie|toc)([\s_-]|$)/i;
  const BLOCKY = new Set('P LI BLOCKQUOTE H2 H3 H4 FIGURE'.split(' '));
  const clean = (src, out) => {
    for (const n of src.childNodes) {
      if (n.nodeType === 3) { out.appendChild(document.createTextNode(n.nodeValue)); continue; }
      if (n.nodeType !== 1) continue;
      const t = n.tagName.toUpperCase();
      if (DROP.has(t) || n.hidden || n.getAttribute('aria-hidden') === 'true') continue;
      if (JUNK.test((n.getAttribute('class') || '') + ' ' + n.id)) continue;
      try { if (getComputedStyle(n).display === 'none') continue; } catch {}
      if (t === 'H1') continue;
      if (!KEEP.has(t)) { clean(n, out); continue; }
      const e = document.createElement(t.toLowerCase());
      if (t === 'A') {
        try { const u = new URL(n.getAttribute('href') || '', location.href); if (/^https?:$/.test(u.protocol)) e.href = u.href; } catch {}
      }
      if (t === 'IMG') {
        const s = n.currentSrc || n.getAttribute('src') || n.getAttribute('data-src') || '';
        try {
          const u = new URL(s, location.href);
          if (!/^https?:$/.test(u.protocol)) continue;
          if (n.naturalWidth && n.naturalWidth < 80) continue;
          e.src = u.href; e.alt = n.getAttribute('alt') || ''; e.loading = 'lazy';
        } catch { continue; }
        out.appendChild(e); continue;
      }
      clean(n, e);
      if (BLOCKY.has(t) && !text(e) && !e.querySelector('img')) continue;
      out.appendChild(e);
    }
  };

  const body = document.createElement('div');
  clean(best, body);
  const words = text(body).split(' ').length;
  if (words < 80) return 'empty';

  const h1 = (best.querySelector('h1') || document.querySelector('h1'));
  const title = (h1 && text(h1)) || document.title || location.hostname;
  const authorEl = document.querySelector('meta[name=author], meta[property="article:author"]');
  const byline = (authorEl && authorEl.content) || text(document.querySelector('[rel=author], [itemprop=author]') || document.createElement('i'));

  const CSS = `
:host{all:initial}
*{box-sizing:border-box}
.wrap{position:fixed;inset:0;overflow:auto;background:var(--bg);color:var(--fg);font-family:var(--ff);font-size:var(--fs)}
.wrap[data-theme=light]{--bg:#fbfbfa;--fg:#24262a;--mut:#80848c;--ac:#2d6cdf;--bd:#e4e4e0;--cd:#f0f0ec}
.wrap[data-theme=sepia]{--bg:#f4ecd8;--fg:#43362a;--mut:#8f7e66;--ac:#9a5b13;--bd:#e0d3b6;--cd:#ebe0c6}
.wrap[data-theme=dark]{--bg:#15171c;--fg:#d9dce2;--mut:#8b919c;--ac:#6ea8ff;--bd:#2a2e36;--cd:#1f232a}
.prog{position:fixed;top:0;left:0;height:3px;width:0;background:var(--ac);z-index:3}
.bar{position:sticky;top:0;z-index:2;display:flex;gap:6px;justify-content:flex-end;align-items:center;padding:12px 18px;background:linear-gradient(var(--bg) 65%,transparent)}
.bar span{margin-right:auto;font:600 12px system-ui,sans-serif;color:var(--mut);letter-spacing:.04em;text-transform:uppercase}
button{font:600 13px system-ui,sans-serif;color:var(--fg);background:var(--cd);border:1px solid var(--bd);border-radius:9px;padding:6px 11px;cursor:pointer}
button:hover{border-color:var(--ac)}
article{max-width:700px;margin:0 auto;padding:18px 24px 140px;line-height:1.75}
h1.t{font:700 2.1em/1.2 system-ui,sans-serif;letter-spacing:-.02em;margin:.2em 0 .3em}
.meta{font:500 .8em system-ui,sans-serif;color:var(--mut);margin-bottom:2em}
article h2,article h3,article h4{font-family:system-ui,sans-serif;line-height:1.3;margin:1.8em 0 .5em}
article p{margin:0 0 1.15em}
article a{color:var(--ac)}
article img{max-width:100%;height:auto;border-radius:10px;display:block;margin:1.4em auto}
article figure{margin:1.4em 0}
article figcaption{font:.8em system-ui,sans-serif;color:var(--mut);text-align:center}
article blockquote{margin:1.4em 0;padding:.2em 1.1em;border-left:3px solid var(--ac);color:var(--mut)}
article pre{overflow:auto;background:var(--cd);border:1px solid var(--bd);border-radius:10px;padding:14px;font-size:.85em;line-height:1.5}
article code{font-family:ui-monospace,Consolas,monospace;font-size:.9em;background:var(--cd);padding:.1em .35em;border-radius:5px}
article pre code{background:none;padding:0}
article table{border-collapse:collapse;display:block;overflow:auto;margin:1.4em 0}
article td,article th{border:1px solid var(--bd);padding:6px 10px}
article hr{border:0;border-top:1px solid var(--bd);margin:2em 0}`;

  const P = { theme: matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light', serif: true, size: 19 };
  try { Object.assign(P, JSON.parse(localStorage.getItem('orca-reader') || '{}')); } catch {}
  const save = () => { try { localStorage.setItem('orca-reader', JSON.stringify(P)); } catch {} };

  const host = document.createElement('div');
  host.id = ID;
  host.style.cssText = 'position:fixed;inset:0;z-index:2147483647';
  const root = host.attachShadow({ mode: 'closed' });
  try { const sh = new CSSStyleSheet(); sh.replaceSync(CSS); root.adoptedStyleSheets = [sh]; }
  catch { const st = document.createElement('style'); st.textContent = CSS; root.appendChild(st); }

  const mk = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const wrap = mk('div', 'wrap'), prog = mk('div', 'prog'), bar = mk('div', 'bar'), art = mk('article');
  const THEMES = ['light', 'sepia', 'dark'];
  const bTheme = mk('button'), bFont = mk('button'), bMinus = mk('button', '', 'A−'), bPlus = mk('button', '', 'A+'), bClose = mk('button', '', '✕');
  bMinus.title = 'Smaller text'; bPlus.title = 'Bigger text'; bClose.title = 'Close reader (Esc)';
  const apply = () => {
    wrap.dataset.theme = P.theme;
    wrap.style.setProperty('--fs', P.size + 'px');
    wrap.style.setProperty('--ff', P.serif ? 'Georgia,"Times New Roman",serif' : 'system-ui,"Segoe UI",sans-serif');
    bTheme.textContent = P.theme[0].toUpperCase() + P.theme.slice(1);
    bFont.textContent = P.serif ? 'Serif' : 'Sans';
  };
  bTheme.onclick = () => { P.theme = THEMES[(THEMES.indexOf(P.theme) + 1) % 3]; apply(); save(); };
  bFont.onclick = () => { P.serif = !P.serif; apply(); save(); };
  bMinus.onclick = () => { P.size = Math.max(14, P.size - 1); apply(); save(); };
  bPlus.onclick = () => { P.size = Math.min(30, P.size + 1); apply(); save(); };

  const meta = mk('div', 'meta', [location.hostname.replace(/^www\./, ''), byline, Math.max(1, Math.round(words / 230)) + ' min read'].filter(Boolean).join(' · '));
  art.append(mk('h1', 't', title), meta, ...body.childNodes);
  bar.append(mk('span', '', 'Reader'), bTheme, bFont, bMinus, bPlus, bClose);
  wrap.append(bar, art);
  root.append(prog, wrap);
  wrap.addEventListener('scroll', () => { prog.style.width = (wrap.scrollTop / Math.max(1, wrap.scrollHeight - wrap.clientHeight) * 100) + '%'; });

  const prevOverflow = document.documentElement.style.overflow;
  const onKey = e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
  const close = () => { window.removeEventListener('keydown', onKey, true); document.documentElement.style.overflow = prevOverflow; host.remove(); };
  host.__close = close;
  bClose.onclick = close;
  window.addEventListener('keydown', onKey, true);
  document.documentElement.style.overflow = 'hidden';
  apply();
  document.documentElement.appendChild(host);
  return 'opened';
})();
