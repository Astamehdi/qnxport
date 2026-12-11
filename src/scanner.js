import fs from 'node:fs';
import path from 'node:path';
import {
  RULES,
  SKIP_DIRS,
  SOURCE_EXT,
  SEVERITY_WEIGHT,
  SEVERITY_ORDER,
  ARCH_PATTERNS,
  scopeOf,
} from './rules.js';

const SMOOTH_LOC = 500;
const BACKEND_WEIGHT = 0.3;

const TEST_DIRS = new Set(['test', 'tests', 'testing', 'fixtures', 'samples', 'examples']);

function walk(dir, root, opts, out = []) {
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const e of entries) {
    if (e.isDirectory()) {
      if (SKIP_DIRS.has(e.name)) continue;
      if (!opts.includeTests && TEST_DIRS.has(e.name)) continue;
      walk(path.join(dir, e.name), root, opts, out);
    } else if (e.isFile()) {
      out.push(path.join(dir, e.name));
    }
  }
  return out;
}

const BUILD_FILES = ['Makefile', 'makefile', 'GNUmakefile', 'CMakeLists.txt', 'meson.build', 'configure.ac', 'configure'];

// Blank out comments without moving a single byte, so line numbers and match
// offsets stay valid. String literals are kept: rules such as "/proc/" need the
// quotes that make them recognisable, and a path in a string is a real finding.
function stripComments(src) {
  const out = src.split('');
  const n = src.length;
  let i = 0;
  let state = 'code';
  while (i < n) {
    const c = src[i];
    const d = i + 1 < n ? src[i + 1] : '';
    if (state === 'code') {
      if (c === '/' && d === '/') {
        out[i] = ' ';
        out[i + 1] = ' ';
        i += 2;
        state = 'line';
        continue;
      }
      if (c === '/' && d === '*') {
        out[i] = ' ';
        out[i + 1] = ' ';
        i += 2;
        state = 'block';
        continue;
      }
      i += 1;
      continue;
    }
    if (state === 'line') {
      if (c === '\n') state = 'code';
      else out[i] = ' ';
      i += 1;
      continue;
    }
    // block comment
    if (c === '*' && d === '/') {
      out[i] = ' ';
      out[i + 1] = ' ';
      i += 2;
      state = 'code';
      continue;
    }
    if (c !== '\n') out[i] = ' ';
    i += 1;
  }
  return out.join('');
}

export function scanProject(root, options = {}) {
  const opts = { includeTests: false, ...options };
  const rootAbs = path.resolve(root);
  const files = walk(rootAbs, rootAbs, opts);
  const sources = files.filter((f) => SOURCE_EXT.has(path.extname(f).toLowerCase()));

  let loc = 0;
  const findings = [];
  const seen = new Set();

  for (const file of sources) {
    let text;
    try {
      text = fs.readFileSync(file, 'utf8');
    } catch {
      continue;
    }
    const rel = path.relative(rootAbs, file).replace(/\\/g, '/');
    const scope = scopeOf(rel);
    const lines = text.split(/\r?\n/);
    loc += lines.filter((l) => l.trim().length > 0).length;

    const code = stripComments(text);

    for (const rule of RULES) {
      rule.match.lastIndex = 0;
      let m;
      while ((m = rule.match.exec(code)) !== null) {
        const lineNo = code.slice(0, m.index).split('\n').length;
        const key = `${rule.id}:${rel}:${m.index}`;
        if (seen.has(key)) continue;
        seen.add(key);
        findings.push({
          rule: rule.id,
          severity: rule.severity,
          confidence: rule.confidence,
          title: rule.title,
          qnx: rule.qnx,
          why: rule.why,
          docs: rule.docs,
          symbol: m[0].replace(/\s+/g, ' ').replace(/^[<"']+|[>"']+$/g, '').trim().slice(0, 60),
          file: rel,
          line: lineNo,
          scope,
          snippet: (lines[lineNo - 1] || '').trim().slice(0, 140),
        });
      }
    }
  }

  const builds = files
    .filter((f) => BUILD_FILES.includes(path.basename(f)) && path.dirname(f) === rootAbs)
    .map((f) => path.basename(f));

  // Group by rule, keeping the backend/shared split. A rule that only fires in
  // src/unix/linux.c is a backend you replace, not shared code you rewrite.
  const byRule = new Map();
  for (const f of findings) {
    const cur =
      byRule.get(f.rule) ||
      { ...f, count: 0, shared: 0, backend: 0, locations: [], sharedLocations: [], locationSet: new Set(), sharedSet: new Set() };
    cur.count += 1;
    cur[f.scope] += 1;
    const loc = `${f.file}:${f.line}`;
    if (!cur.locationSet.has(loc)) {
      cur.locationSet.add(loc);
      if (cur.locations.length < 8) cur.locations.push(loc);
      if (f.scope === 'shared' && cur.sharedLocations.length < 8) cur.sharedLocations.push(loc);
    }
    byRule.set(f.rule, cur);
  }

  const rules = [...byRule.values()]
    .map(({ locationSet, sharedSet, ...rest }) => rest)
    .sort(
      (a, b) => SEVERITY_ORDER.indexOf(a.severity) - SEVERITY_ORDER.indexOf(b.severity) || b.count - a.count
    );

  const counts = { blocker: 0, high: 0, medium: 0, low: 0 };
  for (const r of rules) counts[r.severity] += 1;

  const scopes = { shared: 0, backend: 0 };
  for (const f of findings) scopes[f.scope] += 1;

  // Weight only shared-code findings for the headline score: code that would be
  // swapped out wholesale for a QNX backend does not measure porting difficulty
  // of the code you keep. Backend findings still count, at a discount, because
  // writing that new backend is real work.
  const weighted = rules.reduce((sum, r) => {
    const hits = r.shared + BACKEND_WEIGHT * r.backend;
    if (hits === 0) return sum;
    return sum + SEVERITY_WEIGHT[r.severity] * (1 + Math.log2(hits));
  }, 0);

  // Density, not raw count: a 200-line file and a 200k-line tree with the same
  // habits should not be scored on total hits. SMOOTH is additive smoothing so a
  // small project is not driven to zero purely for being small.
  const perKloc = (weighted / (loc + SMOOTH_LOC)) * 1000;
  const density = Math.max(1, Math.min(100, Math.round(100 * Math.exp(-perKloc / 40))));

  // Density alone flatters large trees: 40 findings in 200k lines still reads as
  // "99% fine". Each distinct blocker in shared code caps the score, because it
  // is an architectural problem, not a line count.
  const sharedBlockers = rules.filter((r) => r.severity === 'blocker' && r.shared > 0).length;
  const sharedHigh = rules.filter((r) => r.severity === 'high' && r.shared > 0).length;
  const cap = 100 - sharedBlockers * 15 - sharedHigh * 5;
  const score = Math.max(1, Math.min(density, Math.max(5, cap)));

  const arch = ARCH_PATTERNS.map((p) => {
    const hit = p.needs.filter((n) => byRule.has(n));
    return hit.length >= p.threshold ? { ...p, matched: hit } : null;
  }).filter(Boolean);

  const effortHours =
    Math.round(
      rules.reduce((s, r) => s + severityEffort(r.severity) * (r.shared > 0 ? 1 : 0.4), 0) * 2
    ) / 2;

  return {
    project: path.basename(rootAbs),
    root: rootAbs,
    generatedAt: new Date().toISOString(),
    files: sources.length,
    loc,
    buildSystems: builds,
    score,
    effortHours,
    counts,
    scopes,
    arch,
    rules,
    findings,
  };
}

function severityEffort(sev) {
  return { blocker: 12, high: 6, medium: 2, low: 0.5 }[sev] || 0;
}
