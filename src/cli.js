#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { scanProject } from './scanner.js';
import { toMarkdown } from './report.js';
import { toHtml } from './html.js';
import { makefile, buildFile, readme, slug } from './gen.js';

const HELP = `qnxport — Linux → QNX 8.0 portability scanner

Usage:
  qnxport <path> [options]

Options:
  -o, --out <dir>     write reports here (default: <path>/qnxport-out)
      --gen           also write a qcc Makefile, .build fragment and porting README
      --name <name>   project name used for generated artifacts
      --arch <arch>   target architecture for --gen (default: aarch64le)
      --tests         include test/, sample/ and fixture directories
      --no-html       skip the HTML report
      --quiet         only print the score line
  -h, --help          show this help

Exit codes:
  0  scan completed
  1  blocking findings found (useful in CI)
  2  bad usage
`;

function parse(argv) {
  const opts = { out: null, gen: false, name: null, arch: 'aarch64le', html: true, quiet: false, target: null, tests: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '-h' || a === '--help') return { help: true };
    else if (a === '-o' || a === '--out') opts.out = argv[++i];
    else if (a === '--gen') opts.gen = true;
    else if (a === '--name') opts.name = argv[++i];
    else if (a === '--arch') opts.arch = argv[++i];
    else if (a === '--tests') opts.tests = true;
    else if (a === '--no-html') opts.html = false;
    else if (a === '--quiet') opts.quiet = true;
    else if (a.startsWith('-')) throw new Error(`unknown option ${a}`);
    else if (!opts.target) opts.target = a;
    else throw new Error(`unexpected argument ${a}`);
  }
  return opts;
}

function pad(s, n) {
  s = String(s);
  return s.length >= n ? s : s + ' '.repeat(n - s.length);
}

function main() {
  let opts;
  try {
    opts = parse(process.argv.slice(2));
  } catch (e) {
    console.error(`qnxport: ${e.message}\n`);
    console.error(HELP);
    process.exit(2);
  }
  if (opts.help || !opts.target) {
    console.log(HELP);
    process.exit(opts.help ? 0 : 2);
  }

  const root = path.resolve(opts.target);
  if (!fs.existsSync(root)) {
    console.error(`qnxport: no such path: ${root}`);
    process.exit(2);
  }

  const res = scanProject(root, { includeTests: opts.tests });
  const outDir = path.resolve(opts.out || path.join(root, 'qnxport-out'));
  fs.mkdirSync(outDir, { recursive: true });

  const base = slug(opts.name || res.project);
  const files = {
    json: path.join(outDir, `${base}-qnxport.json`),
    md: path.join(outDir, `${base}-qnxport.md`),
    html: path.join(outDir, `${base}-qnxport.html`),
  };
  fs.writeFileSync(files.json, JSON.stringify(res, null, 2));
  fs.writeFileSync(files.md, toMarkdown(res));
  if (opts.html) fs.writeFileSync(files.html, toHtml(res));

  if (opts.gen) {
    const sources = [...new Set(res.findings.map((f) => f.file))].filter((f) => f.endsWith('.c'));
    const genDir = path.join(outDir, 'qnx');
    fs.mkdirSync(genDir, { recursive: true });
    fs.writeFileSync(path.join(genDir, 'Makefile'), makefile({ name: posix(res.project), sources: sources.length ? sources : ['main.c'], arch: opts.arch }));
    fs.writeFileSync(path.join(genDir, `${base}.build`), buildFile({ name: posix(res.project), arch: opts.arch }));
    fs.writeFileSync(
      path.join(genDir, 'README-QNX.md'),
      readme({ name: posix(res.project), plan: res.rules.filter((r) => r.severity === 'blocker' || r.severity === 'high').slice(0, 8) })
    );
  }

  if (opts.quiet) {
    console.log(`${res.project}: ${res.score}/100, ${res.counts.blocker} blockers`);
  } else {
    console.log('');
    console.log(`  ${res.project} → QNX 8.0 readiness`);
    console.log('');
    console.log(`  score            ${res.score}/100`);
    console.log(`  estimated effort ~${res.effortHours} h`);
    console.log(`  files / loc      ${res.files} / ${res.loc}`);
    console.log(`  build system     ${res.buildSystems.join(', ') || 'none detected'}`);
    console.log(`  findings         ${res.counts.blocker} blocker, ${res.counts.high} high, ${res.counts.medium} medium, ${res.counts.low} low`);
    console.log(`  split            ${res.scopes.shared} in shared code, ${res.scopes.backend} isolated in a platform backend`);
    console.log('');
    if (res.arch.length) {
      console.log('  ARCHITECTURE');
      for (const a of res.arch) {
        console.log(`  • ${a.title}`);
        console.log(`    ${a.detail.slice(0, 150)}${a.detail.length > 150 ? '…' : ''}`);
      }
      console.log('');
    }
    if (res.rules.length) {
      console.log(`  ${pad('SEVERITY', 9)}${pad('HITS', 6)}${pad('SYMBOL', 26)}QNX EQUIVALENT`);
      for (const r of res.rules.slice(0, 14)) {
        console.log(`  ${pad(r.severity.toUpperCase(), 9)}${pad(r.count, 6)}${pad(r.symbol.slice(0, 24), 26)}${r.qnx.slice(0, 60)}`);
      }
      if (res.rules.length > 14) console.log(`  … ${res.rules.length - 14} more in the report`);
      console.log('');
    }
    console.log(`  reports: ${path.relative(process.cwd(), outDir) || outDir}`);
  }

  process.exit(res.counts.blocker > 0 ? 1 : 0);
}

function posix(name) {
  return String(name || 'project').replace(/[^a-zA-Z0-9._-]/g, '-');
}

main();
