// Renders docs/codelab.md to a standalone docs/codelab.html for GitHub Pages.
// Handles only the Markdown this repo uses: headings, fenced code, tables,
// lists, blockquotes, rules, and inline code/bold/links.
//
//   node scripts/codelab-html.js
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.join(HERE, '..', 'docs', 'codelab.md');
const OUT = path.join(HERE, '..', 'docs', 'codelab.html');
const REPO = 'https://github.com/Astamehdi/qnxport';

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const escAttr = (s) => esc(s).replace(/"/g, '&quot;');

function link(href) {
  if (/^(https?:|#|mailto:)/.test(href)) return href;
  if (href.startsWith('../')) {
    const rest = href.replace(/^\.\.\//, '');
    return `${REPO}/${/\.[a-z0-9]+$/i.test(rest) ? 'blob' : 'tree'}/main/${rest}`;
  }
  return href;
}

function inline(text) {
  // Links first: their labels may contain `code`, which must not be split away.
  const stash = [];
  const withHoles = text.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, label, href) => {
    stash.push({ label, href });
    return `\u0000${stash.length - 1}\u0000`;
  });

  const rendered = withHoles
    .split(/(`[^`]+`)/g)
    .map((part) => {
      if (part.length > 2 && part.startsWith('`') && part.endsWith('`')) {
        return `<code>${esc(part.slice(1, -1))}</code>`;
      }
      return esc(part).replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    })
    .join('');

  return rendered.replace(/\u0000(\d+)\u0000/g, (_, n) => {
    const { label, href } = stash[Number(n)];
    const url = link(href);
    const ext = /^https?:/.test(url) ? ' class="ext"' : '';
    return `<a href="${escAttr(url)}"${ext}>${inline(label)}</a>`;
  });
}

const slug = (s) =>
  s
    .toLowerCase()
    .replace(/`/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

const md = fs.readFileSync(SRC, 'utf8').replace(/\r\n/g, '\n');
const lines = md.split('\n');

const body = [];
const toc = [];
let i = 0;
let title = 'Codelab';

while (i < lines.length) {
  const line = lines[i];

  if (/^```/.test(line)) {
    const lang = line.slice(3).trim();
    const buf = [];
    i++;
    while (i < lines.length && !/^```/.test(lines[i])) buf.push(lines[i++]);
    i++;
    body.push(
      `<div class="code"><div class="lang">${esc(lang || 'text')}</div>` +
        `<pre><code>${esc(buf.join('\n'))}</code></pre></div>`
    );
    continue;
  }

  const heading = /^(#{1,3})\s+(.*)$/.exec(line);
  if (heading) {
    const level = heading[1].length;
    const text = heading[2];
    if (level === 1) {
      title = text;
      body.push(`<h1>${inline(text)}</h1>`);
    } else {
      const id = slug(text);
      if (level === 2) toc.push({ id, text });
      body.push(`<h${level} id="${id}">${inline(text)}</h${level}>`);
    }
    i++;
    continue;
  }

  if (/^---+\s*$/.test(line)) {
    body.push('<hr>');
    i++;
    continue;
  }

  if (/^\|/.test(line)) {
    const rows = [];
    while (i < lines.length && /^\|/.test(lines[i])) rows.push(lines[i++]);
    const cells = (row) =>
      row
        .replace(/^\|/, '')
        .replace(/\|\s*$/, '')
        .split('|')
        .map((c) => c.trim());
    const head = cells(rows[0]);
    const starts = rows.slice(2);
    body.push('<table><thead><tr>' + head.map((c) => `<th>${inline(c)}</th>`).join('') + '</tr></thead><tbody>');
    for (const row of starts) {
      body.push('<tr>' + cells(row).map((c) => `<td>${inline(c)}</td>`).join('') + '</tr>');
    }
    body.push('</tbody></table>');
    continue;
  }

  if (/^>\s?/.test(line)) {
    const buf = [];
    while (i < lines.length && /^>\s?/.test(lines[i])) buf.push(lines[i++].replace(/^>\s?/, ''));
    body.push(`<blockquote><p>${inline(buf.join(' '))}</p></blockquote>`);
    continue;
  }

  if (/^[-*]\s+/.test(line)) {
    const items = [];
    while (i < lines.length && /^[-*]\s+/.test(lines[i])) {
      let item = lines[i++].replace(/^[-*]\s+/, '');
      while (i < lines.length && /^\s{2,}\S/.test(lines[i])) item += ' ' + lines[i++].trim();
      items.push(`<li>${inline(item)}</li>`);
    }
    body.push(`<ul>${items.join('')}</ul>`);
    continue;
  }

  if (/^\d+\.\s+/.test(line)) {
    const items = [];
    while (i < lines.length && /^\d+\.\s+/.test(lines[i])) {
      let item = lines[i++].replace(/^\d+\.\s+/, '');
      while (i < lines.length && /^\s{2,}\S/.test(lines[i])) item += ' ' + lines[i++].trim();
      items.push(`<li>${inline(item)}</li>`);
    }
    body.push(`<ol>${items.join('')}</ol>`);
    continue;
  }

  if (/^\s*$/.test(line)) {
    i++;
    continue;
  }

  const buf = [];
  while (i < lines.length && !/^\s*$/.test(lines[i]) && !/^(```|#{1,3}\s|>|\||[-*]\s|\d+\.\s|---)/.test(lines[i])) {
    buf.push(lines[i++]);
  }
  if (!buf.length) {
    i++;
    continue;
  }
  body.push(`<p>${inline(buf.join(' '))}</p>`);
}

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="A step-by-step QNX 8.0 porting codelab: epoll to a channel, timerfd to pulses, signalfd to SIGEV_PULSE.">
<style>
  :root{
    --bg:#080b11; --panel:#0f141c; --panel2:#0c1119; --line:#1e2733; --ink:#e8eef6;
    --dim:#93a1b5; --faint:#5d6b80; --accent:#3ddad7; --green:#4ec98a; --amber:#e5c158;
  }
  *{box-sizing:border-box}
  body{
    margin:0; background:var(--bg); color:var(--ink);
    font:17px/1.68 ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;
  }
  .shell{display:grid;grid-template-columns:288px minmax(0,860px);gap:56px;
         max-width:1260px;margin:0 auto;padding:56px 32px 120px}
  nav{position:sticky;top:56px;align-self:start;font-size:14px}
  nav .home{display:flex;align-items:center;gap:9px;margin-bottom:22px;text-decoration:none;color:var(--ink)}
  nav .dot{width:10px;height:10px;border-radius:50%;background:var(--accent);box-shadow:0 0 14px var(--accent)}
  nav .home b{font:600 15px/1 ui-monospace,SFMono-Regular,Menlo,monospace}
  nav ol{list-style:none;margin:0;padding:0;border-left:1px solid var(--line)}
  nav li a{display:block;padding:5px 0 5px 14px;color:var(--dim);text-decoration:none;border-left:2px solid transparent;margin-left:-1px}
  nav li a:hover{color:var(--ink);border-left-color:var(--accent)}
  main{min-width:0}
  h1{font-size:40px;line-height:1.15;letter-spacing:-1.2px;margin:0 0 22px;font-weight:680}
  h2{font-size:25px;letter-spacing:-.5px;margin:52px 0 14px;padding-top:8px;font-weight:640}
  h3{font-size:19px;margin:32px 0 10px}
  p{color:#d3dfea;margin:0 0 18px}
  a{color:var(--accent)}
  strong{color:#fff;font-weight:620}
  code{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:.9em;
       background:#131c26;border:1px solid #1d2733;border-radius:5px;padding:1.5px 5px;color:#cfe6f5}
  .code{background:var(--panel2);border:1px solid var(--line);border-radius:12px;margin:0 0 22px;overflow:hidden}
  .code .lang{font:11px/1 ui-monospace,monospace;letter-spacing:.14em;text-transform:uppercase;
              color:var(--faint);padding:10px 16px;border-bottom:1px solid var(--line);background:#0a0f16}
  .code pre{margin:0;padding:16px 18px;overflow:auto}
  .code pre code{background:none;border:0;padding:0;font-size:14.5px;line-height:1.62;color:#d6e2ee}
  table{border-collapse:collapse;width:100%;margin:0 0 22px;font-size:15.5px}
  th,td{text-align:left;padding:9px 14px;border-bottom:1px solid var(--line)}
  th{color:var(--faint);font-weight:500;font-size:12.5px;letter-spacing:.08em;text-transform:uppercase}
  td{color:#d3dfea}
  blockquote{margin:0 0 22px;padding:14px 18px;border-left:3px solid var(--accent);
             background:#0d1720;border-radius:0 10px 10px 0}
  blockquote p{margin:0;color:#c3d4e2}
  ul,ol{margin:0 0 22px;padding-left:22px;color:#d3dfea}
  li{margin:6px 0}
  hr{border:0;border-top:1px solid var(--line);margin:44px 0}
  @media (max-width:900px){
    .shell{grid-template-columns:1fr;gap:24px;padding:32px 20px 80px}
    nav{position:static}
    nav ol{display:none}
    h1{font-size:31px}
  }
</style>
</head>
<body>
<div class="shell">
  <nav>
    <a class="home" href="index.html"><span class="dot"></span><b>qnxport</b></a>
    <ol>
${toc.map((t) => `      <li><a href="#${t.id}">${inline(t.text)}</a></li>`).join('\n')}
    </ol>
  </nav>
  <main>
${body.join('\n')}
  </main>
</div>
</body>
</html>
`;

fs.writeFileSync(OUT, html, 'utf8');
console.log(`wrote ${path.relative(process.cwd(), OUT)} (${Math.round(html.length / 1024)} KB, ${toc.length} sections)`);
