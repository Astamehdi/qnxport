export function toHtml(res) {
  const data = JSON.stringify(res).replace(/</g, '\\u003c');
  const esc = (s) =>
    String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const stamp = String(res.generatedAt).replace('T', ' ').slice(0, 16);
  const band = res.score >= 70 ? 'Portable with focused work' : res.score >= 40 ? 'Needs redesign in places' : 'Event model must change';

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>qnxport — ${esc(res.project)}</title>
<style>
  :root{
    --bg:#080b11; --panel:#0f141c; --panel2:#131a24; --line:#1e2733; --line2:#2a3547;
    --ink:#e8eef6; --dim:#93a1b5; --faint:#5d6b80;
    --accent:#3ddad7; --accent-dim:#1b4a4a;
    --red:#ff6b5e; --orange:#ffa14a; --yellow:#e5c158; --green:#4ec98a;
    --ring:339.29;
  }
  *{box-sizing:border-box}
  html{scroll-behavior:smooth}
  body{
    margin:0;color:var(--ink);
    background:
      radial-gradient(900px 500px at 12% -8%, rgba(61,218,215,.10), transparent 60%),
      radial-gradient(800px 500px at 88% 0%, rgba(120,90,255,.08), transparent 55%),
      var(--bg);
    font:14px/1.6 ui-sans-serif,-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;
    -webkit-font-smoothing:antialiased; padding-bottom:60px;
  }
  .mono{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}
  .wrap{width:min(1120px,100%);margin:0 auto;padding:0 22px}

  /* top bar */
  .topbar{
    position:sticky;top:0;z-index:20;
    backdrop-filter:blur(14px) saturate(140%);
    background:rgba(8,11,17,.72);
    border-bottom:1px solid var(--line);
  }
  .topbar .inner{display:flex;align-items:center;gap:14px;height:56px}
  .brand{display:flex;align-items:center;gap:9px;font-weight:650;letter-spacing:-.01em;font-size:15px}
  .dot{width:9px;height:9px;border-radius:50%;background:var(--accent);box-shadow:0 0 12px rgba(61,218,215,.75);animation:pulse 2.6s ease-in-out infinite}
  @keyframes pulse{0%,100%{opacity:.55;transform:scale(.9)}50%{opacity:1;transform:scale(1.08)}}
  .brand span{color:var(--accent)}
  .sep{color:var(--faint)}
  .crumb{color:var(--dim);font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .stamp{margin-left:auto;color:var(--faint);font-size:12px}

  /* hero */
  .hero{display:grid;grid-template-columns:264px 1fr;gap:18px;margin-top:26px}
  @media(max-width:820px){.hero{grid-template-columns:1fr}}
  .card{
    position:relative;background:linear-gradient(180deg,var(--panel2),var(--panel));
    border:1px solid var(--line);border-radius:16px;padding:20px;
    animation:rise .55s cubic-bezier(.2,.7,.3,1) both;
  }
  .card:nth-child(2){animation-delay:.07s}
  .card:nth-child(3){animation-delay:.14s}
  @keyframes rise{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}

  /* score ring */
  .scorecard{display:flex;flex-direction:column;align-items:center;text-align:center;gap:4px}
  .ringwrap{position:relative;width:176px;height:176px}
  .ringwrap svg{transform:rotate(-90deg)}
  .ring-bg{stroke:#1b2431}
  .ring-fg{
    stroke:url(#grad);stroke-linecap:round;
    stroke-dasharray:var(--ring);stroke-dashoffset:var(--ring);
    transition:stroke-dashoffset 1.35s cubic-bezier(.22,.8,.24,1);
  }
  .ringcenter{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center}
  .scoren{font-size:52px;font-weight:680;line-height:1;letter-spacing:-.035em}
  .scoren small{font-size:15px;font-weight:450;color:var(--faint);letter-spacing:0}
  .band{margin-top:7px;font-size:11.5px;color:var(--dim);max-width:170px}
  .risk{font-size:10.5px;letter-spacing:.09em;text-transform:uppercase;color:var(--faint)}
  .risk b{color:var(--ink);font-weight:600;letter-spacing:.02em;text-transform:none}

  /* metrics */
  .metrics{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}
  @media(max-width:640px){.metrics{grid-template-columns:repeat(2,1fr)}}
  .metric{background:#0c1119;border:1px solid var(--line);border-radius:11px;padding:12px 13px}
  .metric .k{font-size:10.5px;letter-spacing:.08em;text-transform:uppercase;color:var(--faint)}
  .metric .v{font-size:19px;font-weight:600;margin-top:4px;letter-spacing:-.02em}
  .metric .v em{font-style:normal;font-size:12px;color:var(--faint);font-weight:400;margin-left:3px}

  /* chips */
  .chips{display:flex;gap:8px;flex-wrap:wrap;margin:16px 0 2px}
  .chip{
    cursor:pointer;border:1px solid var(--line2);background:#0b1017;color:var(--dim);
    padding:7px 12px;border-radius:999px;font-size:12px;font-weight:500;
    transition:transform .16s ease,border-color .16s ease,background .16s ease,color .16s ease;
  }
  .chip:hover{transform:translateY(-1px);border-color:var(--accent-dim);color:var(--ink)}
  .chip.on{background:rgba(61,218,215,.12);border-color:rgba(61,218,215,.45);color:var(--accent)}
  .chip .n{opacity:.65;margin-left:6px}
  .chip.b.on{background:rgba(255,107,94,.13);border-color:rgba(255,107,94,.45);color:var(--red)}
  .chip.h.on{background:rgba(255,161,74,.13);border-color:rgba(255,161,74,.45);color:var(--orange)}
  .chip.m.on{background:rgba(229,193,88,.13);border-color:rgba(229,193,88,.45);color:var(--yellow)}
  .chip.l.on{background:rgba(78,201,138,.13);border-color:rgba(78,201,138,.45);color:var(--green)}

  /* section title */
  h2.sec{font-size:11.5px;letter-spacing:.14em;text-transform:uppercase;color:var(--faint);font-weight:600;margin:34px 0 12px;display:flex;align-items:center;gap:10px}
  h2.sec:after{content:"";height:1px;flex:1;background:linear-gradient(90deg,var(--line2),transparent)}

  /* architecture */
  .arch{display:grid;gap:12px}
  .acard{
    position:relative;background:linear-gradient(180deg,#101821,#0d131b);
    border:1px solid var(--line);border-radius:14px;padding:16px 18px 16px 20px;overflow:hidden;
    animation:rise .5s cubic-bezier(.2,.7,.3,1) both;
  }
  .acard:before{content:"";position:absolute;left:0;top:0;bottom:0;width:3px;background:linear-gradient(180deg,var(--accent),#2a6fd6)}
  .acard:after{content:"";position:absolute;left:-40px;top:-40px;width:160px;height:160px;background:radial-gradient(circle,rgba(61,218,215,.16),transparent 65%);pointer-events:none}
  .acard h3{margin:0 0 6px;font-size:14.5px;font-weight:600;letter-spacing:-.01em}
  .acard p{margin:0;color:#c3cfdd;font-size:13px}
  .trig{margin-top:10px;display:flex;gap:6px;flex-wrap:wrap;align-items:center;font-size:11px;color:var(--faint)}
  .trig code{background:#0a0f16;border:1px solid var(--line);color:var(--dim);padding:2px 7px;border-radius:6px;font-size:11px}

  /* plan */
  .plan{background:linear-gradient(180deg,#101821,#0c1219);border:1px solid var(--line);border-radius:14px;padding:6px 18px}
  .plan ol{margin:10px 0 14px;padding-left:22px}
  .plan li{margin:9px 0;color:#c3cfdd;font-size:13px}
  .plan li b{color:var(--ink);font-weight:600}
  .plan li span{color:var(--accent)}
  .plan .hint{color:var(--faint);font-size:11.5px;margin:0 0 12px}

  /* findings */
  .filters{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px}
  .item{
    background:linear-gradient(180deg,#101720,#0c1219);
    border:1px solid var(--line);border-radius:13px;padding:16px 18px;margin-bottom:10px;
    transition:border-color .18s ease,transform .18s ease,box-shadow .18s ease;
    animation:rise .45s cubic-bezier(.2,.7,.3,1) both;
  }
  .item:hover{border-color:var(--line2);transform:translateY(-1px);box-shadow:0 10px 30px -18px rgba(0,0,0,.9)}
  .item.hide{display:none}
  .row{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;font-size:11.5px;color:var(--faint)}
  .pill{font-size:10px;font-weight:700;letter-spacing:.08em;padding:3px 8px;border-radius:5px}
  .pill.blocker{background:rgba(255,107,94,.14);color:var(--red)}
  .pill.high{background:rgba(255,161,74,.14);color:var(--orange)}
  .pill.medium{background:rgba(229,193,88,.14);color:var(--yellow)}
  .pill.low{background:rgba(78,201,138,.14);color:var(--green)}
  .tag{border:1px solid var(--line2);border-radius:5px;padding:2px 7px;font-size:10.5px;color:var(--dim)}
  .tag.shared{color:var(--accent);border-color:var(--accent-dim)}
  .sym{background:#080c12;border:1px solid var(--line);border-radius:6px;padding:2px 8px;font-size:11.5px;color:#9fb3c8}
  .item h3{margin:0 0 8px;font-size:15px;font-weight:600;letter-spacing:-.01em}
  .why{margin:0 0 6px;color:#c3cfdd;font-size:13px}
  .qnxline{margin:0;font-size:13px;color:#c3cfdd}
  .qnxline b{color:var(--accent);font-weight:600}
  .locs{margin-top:11px;display:flex;gap:7px;flex-wrap:wrap}
  .locs span{font-size:11px;color:var(--faint);background:#090e14;border:1px solid var(--line);border-radius:5px;padding:2px 7px}
  .doc{margin-top:9px;font-size:11px;color:var(--faint)}
  .empty{color:var(--dim);border:1px dashed var(--line2);border-radius:12px;padding:22px;text-align:center}

  footer{margin-top:36px;padding-top:18px;border-top:1px solid var(--line);color:var(--faint);font-size:11.5px;line-height:1.75}
  footer b{color:var(--dim);font-weight:600}
  @media (prefers-reduced-motion: reduce){
    *{animation:none!important;transition:none!important}
    .ring-fg{stroke-dashoffset:0}
  }
</style>
</head>
<body>
<div class="topbar"><div class="wrap inner">
  <div class="brand"><i class="dot"></i><span>qnxport</span></div>
  <span class="sep">/</span>
  <div class="crumb mono">${esc(res.project)}</div>
  <div class="stamp mono">${esc(stamp)} UTC</div>
</div></div>

<div class="wrap">
  <section class="hero">
    <div class="card scorecard">
      <div class="ringwrap">
        <svg width="176" height="176" viewBox="0 0 176 176">
          <defs>
            <linearGradient id="grad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#3ddad7"/>
              <stop offset="100%" stop-color="${res.score >= 70 ? '#4ec98a' : res.score >= 40 ? '#e5c158' : '#ff6b5e'}"/>
            </linearGradient>
          </defs>
          <circle class="ring-bg" cx="88" cy="88" r="54" fill="none" stroke-width="9"/>
          <circle id="ring" class="ring-fg" cx="88" cy="88" r="54" fill="none" stroke-width="9"/>
        </svg>
        <div class="ringcenter">
          <div class="scoren"><span id="scoreNum">0</span><small>/100</small></div>
        </div>
      </div>
      <div class="band">${esc(band)}</div>
      <div class="risk" style="margin-top:10px"><b>~${res.effortHours} h</b> estimated</div>
    </div>

    <div class="card">
      <div class="metrics">
        <div class="metric"><div class="k">Source files</div><div class="v" data-count="${res.files}">0</div></div>
        <div class="metric"><div class="k">Lines of code</div><div class="v" data-count="${res.loc}">0</div></div>
        <div class="metric"><div class="k">Blockers</div><div class="v" data-count="${res.counts.blocker}">0</div></div>
        <div class="metric"><div class="k">Shared code</div><div class="v" data-count="${res.scopes.shared}">0</div></div>
        <div class="metric"><div class="k">Backend only</div><div class="v" data-count="${res.scopes.backend}">0</div></div>
        <div class="metric"><div class="k">Build files</div><div class="v">${res.buildSystems.length ? esc(res.buildSystems[0]) + (res.buildSystems.length > 1 ? ' <em>+' + (res.buildSystems.length - 1) + '</em>' : '') : '—'}</div></div>
      </div>
      <div class="chips" id="chips">
        <button class="chip on" data-f="all">All<span class="n">${res.rules.length}</span></button>
        <button class="chip b" data-f="blocker">Blocker<span class="n">${res.counts.blocker}</span></button>
        <button class="chip h" data-f="high">High<span class="n">${res.counts.high}</span></button>
        <button class="chip m" data-f="medium">Medium<span class="n">${res.counts.medium}</span></button>
        <button class="chip l" data-f="low">Low<span class="n">${res.counts.low}</span></button>
      </div>
    </div>
  </section>

  <h2 class="sec">Architecture</h2>
  <div class="arch" id="arch"></div>

  <h2 class="sec">Start here</h2>
  <div class="plan" id="plan"></div>

  <h2 class="sec">Findings</h2>
  <div id="items"></div>

  <footer>
    <b>Score</b> = 100 × e<sup>−(severity-weighted shared-code findings per 1k LOC)/40</sup>, smoothed by 500 LOC, capped by the number of distinct blockers in shared code.
    Severity weights: blocker 25, high 10, medium 4, low 1, scaled by log2(hits).
    Findings confined to a platform backend are reported but scored at 30%: a QNX build replaces that backend instead of compiling it.
    Effort is a planning estimate, not a promise.
  </footer>
</div>

<script>
const R = ${data};
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

/* score ring */
const ring = document.getElementById('ring');
const target = ${res.score};
requestAnimationFrame(() => {
  ring.style.strokeDashoffset = String(339.29 - (339.29 * target) / 100);
});

/* count-up */
const ease = (t) => 1 - Math.pow(1 - t, 3);
function countUp(el) {
  const end = Number(el.dataset.count || 0);
  const dur = 900;
  const t0 = performance.now();
  function step(now) {
    const p = Math.min(1, (now - t0) / dur);
    el.textContent = Math.round(end * ease(p)).toLocaleString('en-US');
    if (p < 1) requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
}
const nums = [...document.querySelectorAll('[data-count]')];
nums.forEach(countUp);
const scoreEl = document.getElementById('scoreNum');
(function scoreUp(){
  const t0 = performance.now();
  function step(now){
    const p = Math.min(1, (now - t0) / 1100);
    scoreEl.textContent = Math.round(target * ease(p));
    if (p < 1) requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
})();

/* architecture */
const arch = document.getElementById('arch');
arch.innerHTML = R.arch.length
  ? R.arch.map((a, i) => \`
    <div class="acard" style="animation-delay:\${i * 60}ms">
      <h3>\${esc(a.title)}</h3>
      <p>\${esc(a.detail)}</p>
      <div class="trig">triggered by \${a.matched.map(m => '<code>' + esc(m) + '</code>').join(' ')}</div>
    </div>\`).join('')
  : '<div class="empty">No architecture-level patterns detected.</div>';

/* start here */
const plan = document.getElementById('plan');
const steps = R.rules.filter(r => r.shared > 0 && (r.severity === 'blocker' || r.severity === 'high')).slice(0, 5);
plan.innerHTML = steps.length
  ? '<p class="hint">Ordered by severity. Backend-only findings are excluded: the QNX build replaces that code.</p><ol>' +
    steps.map(s => '<li><b>' + esc(s.title) + '</b> — <span>' + esc(s.qnx) + '</span></li>').join('') + '</ol>'
  : '<p class="hint" style="margin:14px 0">Nothing blocking in shared code. Work through the medium findings when you touch those subsystems.</p>';

/* findings */
const items = document.getElementById('items');
if (!R.rules.length) {
  items.innerHTML = '<div class="empty">No Linux-specific APIs found. This project looks portable to QNX 8.0 as-is.</div>';
} else {
  items.innerHTML = R.rules.map((r, i) => \`
    <div class="item" data-sev="\${r.severity}" style="animation-delay:\${Math.min(i * 35, 350)}ms">
      <div class="row">
        <span class="pill \${r.severity}">\${r.severity.toUpperCase()}</span>
        <span class="tag">\${r.count} hit\${r.count > 1 ? 's' : ''}</span>
        <span class="tag \${r.shared > 0 ? 'shared' : ''}">\${r.shared > 0 ? r.shared + ' in shared code' : 'backend only'}\${r.backend > 0 && r.shared > 0 ? ' · ' + r.backend + ' backend' : ''}</span>
        <span class="sym mono">\${esc(r.symbol)}</span>
        <span class="tag">\${esc(r.confidence)} confidence</span>
      </div>
      <h3>\${esc(r.title)}</h3>
      <p class="why">\${esc(r.why)}</p>
      <p class="qnxline"><b>QNX:</b> \${esc(r.qnx)}</p>
      <div class="locs">\${(r.sharedLocations.length ? r.sharedLocations : r.locations).slice(0, 6).map(l => '<span class="mono">' + esc(l) + '</span>').join('')}</div>
      <div class="doc">\${esc(r.docs)}</div>
    </div>\`).join('');
}

/* filters */
document.getElementById('chips').addEventListener('click', (e) => {
  const btn = e.target.closest('.chip');
  if (!btn) return;
  const f = btn.dataset.f;
  [...document.querySelectorAll('.chip')].forEach(c => c.classList.toggle('on', c === btn));
  [...document.querySelectorAll('.item')].forEach(el => {
    el.classList.toggle('hide', f !== 'all' && el.dataset.sev !== f);
  });
});
</script>
</body></html>`;
}
