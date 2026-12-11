export function toHtml(res) {
  const data = JSON.stringify(res).replace(/</g, '\\u003c');
  const esc = (s) =>
    String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>qnxport — ${esc(res.project)}</title>
<style>
  :root{--bg:#0d1117;--panel:#151b23;--line:#232b36;--ink:#e6edf3;--muted:#8b949e;--accent:#4fd1c5;--red:#f85149;--orange:#f0883e;--yellow:#d29922;--green:#3fb950}
  *{box-sizing:border-box}
  body{margin:0;background:var(--bg);color:var(--ink);font:14px/1.55 ui-sans-serif,-apple-system,'Segoe UI',Roboto,sans-serif;padding:32px 20px 80px}
  .wrap{width:min(1080px,100%);margin:0 auto}
  header{display:flex;align-items:baseline;justify-content:space-between;gap:16px;flex-wrap:wrap;margin-bottom:6px}
  h1{margin:0;font-size:22px;font-weight:600;letter-spacing:-.01em}
  h1 span{color:var(--accent)}
  .sub{color:var(--muted);font-size:12.5px;margin:0 0 26px}
  .grid{display:grid;grid-template-columns:220px 1fr;gap:18px;align-items:start}
  @media(max-width:760px){.grid{grid-template-columns:1fr}}
  .card{background:var(--panel);border:1px solid var(--line);border-radius:10px;padding:16px}
  .score{font-size:56px;font-weight:600;line-height:1;letter-spacing:-.03em}
  .score small{font-size:16px;color:var(--muted);font-weight:400}
  .bar{height:6px;background:#21262d;border-radius:99px;overflow:hidden;margin:12px 0 16px}
  .bar i{display:block;height:100%;background:linear-gradient(90deg,var(--red),var(--yellow),var(--green))}
  .kv{display:flex;justify-content:space-between;font-size:12.5px;padding:4px 0;border-top:1px solid var(--line)}
  .kv:first-child{border-top:0}
  .kv b{font-weight:500;color:var(--muted)}
  .chips{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px}
  .chip{font-size:11.5px;letter-spacing:.04em;text-transform:uppercase;padding:4px 9px;border-radius:99px;border:1px solid var(--line);color:var(--muted)}
  .chip.b{color:var(--red);border-color:#5a1d1d;background:#2d1112}
  .chip.h{color:var(--orange);border-color:#5a3418;background:#2b1a10}
  .chip.m{color:var(--yellow);border-color:#4d3c10;background:#231d0b}
  .chip.l{color:var(--green);border-color:#1d4126;background:#0f2416}
  .arch{margin-top:18px}
  .arch h2,.findings h2{font-size:13px;text-transform:uppercase;letter-spacing:.08em;color:var(--muted);margin:24px 0 10px;font-weight:600}
  .acard{background:var(--panel);border:1px solid var(--line);border-left:3px solid var(--accent);border-radius:8px;padding:14px 16px;margin-bottom:10px}
  .acard h3{margin:0 0 6px;font-size:14px}
  .acard p{margin:0;color:#c9d1d9;font-size:13px}
  .acard .trig{margin-top:8px;font-size:11.5px;color:var(--muted)}
  .item{border-top:1px solid var(--line);padding:14px 0}
  .item:first-child{border-top:0;padding-top:0}
  .item h3{margin:0 0 6px;font-size:14.5px;font-weight:600}
  .tags{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:8px;font-size:11.5px;color:var(--muted)}
  .sev{font-size:10.5px;font-weight:600;letter-spacing:.06em;padding:2px 7px;border-radius:4px}
  .sev.blocker{background:#3d1416;color:var(--red)}
  .sev.high{background:#3a2312;color:var(--orange)}
  .sev.medium{background:#332c10;color:var(--yellow)}
  .sev.low{background:#12291a;color:var(--green)}
  .scope{font-size:10.5px;padding:2px 7px;border-radius:4px;border:1px solid var(--line)}
  .scope.backend{color:var(--muted)}
  .scope.shared{color:var(--accent);border-color:#1d4440}
  code{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:12px;background:#0b1017;border:1px solid var(--line);padding:1px 5px;border-radius:4px}
  .qnx{color:var(--accent)}
  .why{color:#c9d1d9;font-size:13px;margin:6px 0}
  .doc{color:var(--muted);font-size:11.5px}
  .locs{margin-top:8px;font-size:11.5px;color:var(--muted);font-family:ui-monospace,monospace;display:flex;gap:10px;flex-wrap:wrap}
  .empty{color:var(--muted)}
  footer{margin-top:30px;color:var(--muted);font-size:11.5px;line-height:1.7}
</style>
</head>
<body><div class="wrap">
<header><h1><span>qnxport</span> — ${esc(res.project)}</h1>
<span class="sub" style="margin:0">${esc(String(res.generatedAt).replace('T', ' ').slice(0, 16))} UTC</span></header>
<p class="sub">Linux → QNX 8.0 portability report. Scanned ${res.files} source files, ${res.loc} lines.</p>
<div class="grid">
  <div class="card">
    <div class="score">${res.score}<small>/100</small></div>
    <div class="bar"><i style="width:${res.score}%"></i></div>
    <div class="kv"><b>Effort</b><span>~${res.effortHours} h</span></div>
    <div class="kv"><b>Files</b><span>${res.files}</span></div>
    <div class="kv"><b>LOC</b><span>${res.loc}</span></div>
    <div class="kv"><b>Build</b><span title="${esc(res.buildSystems.join(', ') || 'none')}">${res.buildSystems.length ? res.buildSystems[0] + (res.buildSystems.length > 1 ? ` +${res.buildSystems.length - 1}` : '') : 'none'}</span></div>
    <div class="kv"><b>Shared findings</b><span>${res.scopes.shared}</span></div>
    <div class="kv"><b>Backend only</b><span>${res.scopes.backend}</span></div>
  </div>
  <div class="card">
    <div class="chips">
      <span class="chip b">${res.counts.blocker} blocker</span>
      <span class="chip h">${res.counts.high} high</span>
      <span class="chip m">${res.counts.medium} medium</span>
      <span class="chip l">${res.counts.low} low</span>
    </div>
    <div id="items"></div>
  </div>
</div>
<div class="arch"><h2>Architecture</h2><div id="arch"></div></div>
<footer>Score = 100 × e<sup>−(severity-weighted shared-code findings per 1k LOC)/40</sup>, smoothed by 2k LOC. Severity weights: blocker 25, high 10, medium 4, low 1, scaled by log2(hits). Findings confined to a platform backend are reported but not scored: a QNX build replaces that backend instead of compiling it. Effort is a planning estimate.</footer>
</div>
<script>
const R = ${data};
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const items = document.getElementById('items');
if (!R.rules.length) {
  items.innerHTML = '<p class="empty">No Linux-specific APIs found. This project looks portable to QNX 8.0 as-is.</p>';
} else {
  items.innerHTML = R.rules.map(r => \`
    <div class="item">
      <div class="tags">
        <span class="sev \${r.severity}">\${r.severity.toUpperCase()}</span>
        <span>\${r.count} hit\${r.count > 1 ? 's' : ''}</span>
        <span class="scope \${r.shared > 0 ? 'shared' : 'backend'}">\${r.shared > 0 ? r.shared + ' shared' : 'backend only'}\${r.backend > 0 && r.shared > 0 ? ' · ' + r.backend + ' backend' : ''}</span>
        <code>\${esc(r.symbol)}</code>
      </div>
      <h3>\${esc(r.title)}</h3>
      <p class="why">\${esc(r.why)}</p>
      <p class="why">QNX: <span class="qnx">\${esc(r.qnx)}</span></p>
      <div class="locs">\${(r.sharedLocations.length ? r.sharedLocations : r.locations).slice(0,6).map(l => '<span>' + esc(l) + '</span>').join('')}</div>
      <div class="doc">\${esc(r.docs)}</div>
    </div>\`).join('');
}
const arch = document.getElementById('arch');
arch.innerHTML = R.arch.length
  ? R.arch.map(a => \`<div class="acard"><h3>\${esc(a.title)}</h3><p>\${esc(a.detail)}</p><div class="trig">triggered by \${a.matched.map(m => '<code>' + esc(m) + '</code>').join(' ')}</div></div>\`).join('')
  : '<p class="empty">No architecture-level patterns detected.</p>';
</script>
</body></html>`;
}
