import test from 'node:test';
import assert from 'node:assert/strict';
import { RULES, ARCH_PATTERNS } from '../src/rules.js';
import { makefile, buildFile, readme, slug } from '../src/gen.js';

test('every rule has the fields the report needs', () => {
  for (const r of RULES) {
    assert.ok(r.id, 'id');
    assert.ok(r.match instanceof RegExp, `${r.id}: match must be a RegExp`);
    assert.ok(r.match.flags.includes('g'), `${r.id}: match must be global`);
    assert.ok(['blocker', 'high', 'medium', 'low'].includes(r.severity), `${r.id}: severity`);
    assert.ok(['high', 'medium'].includes(r.confidence), `${r.id}: confidence`);
    assert.ok(r.title.length > 10, `${r.id}: title`);
    assert.ok(r.qnx.length > 5, `${r.id}: qnx equivalent`);
    assert.ok(r.why.length > 30, `${r.id}: explanation`);
  }
});

test('rule ids are unique', () => {
  const ids = RULES.map((r) => r.id);
  assert.equal(new Set(ids).size, ids.length);
});

test('a global rule can be reused without leaking lastIndex', () => {
  const rule = RULES.find((r) => r.id === 'epoll');
  const text = 'epoll_wait(0,0,0,0); epoll_wait(0,0,0,0);';
  for (let i = 0; i < 3; i++) {
    rule.match.lastIndex = 0;
    const hits = [...text.matchAll(rule.match)];
    assert.equal(hits.length, 2);
  }
});

test('architecture patterns reference rules that exist', () => {
  const ids = new Set(RULES.map((r) => r.id));
  for (const p of ARCH_PATTERNS) {
    for (const need of p.needs) assert.ok(ids.has(need), `${p.id} references unknown rule ${need}`);
    assert.ok(p.threshold >= 1);
  }
});

test('slug strips unsafe characters', () => {
  assert.equal(slug('My Project!!'), 'my-project');
  assert.equal(slug('../../etc/passwd'), 'etc-passwd');
  assert.equal(slug(''), 'project');
});

test('makefile uses qcc and the requested arch', () => {
  const mk = makefile({ name: 'sensord', sources: ['main.c', 'net.c'], arch: 'aarch64le' });
  assert.match(mk, /qcc -Vgcc_nto\$\(QNX_ARCH\)/);
  assert.match(mk, /SRCS\s+:= main\.c net\.c/);
  assert.match(mk, /QNX_ARCH\s+\?= aarch64le/);
  // Found by the first real qcc link: sockets are not in libc on QNX.
  assert.match(mk, /LDLIBS\s+\?= -lsocket/);
});

test('build file is a valid-looking image fragment', () => {
  const b = buildFile({ name: 'sensord' });
  assert.match(b, /\[virtual=aarch64le,elf\]/);
  assert.match(b, /procnto-v8\.0/);
  assert.match(b, /\[type=link\]/);
});

test('the build file names the startup binary for the requested arch', () => {
  // A fragment with the wrong startup binary boots to a blank screen, which is
  // a miserable thing to debug, so the mapping is checked per architecture.
  assert.match(buildFile({ name: 'sensord', arch: 'aarch64le' }), /startup-aarch64 -v/);
  assert.match(buildFile({ name: 'sensord', arch: 'x86_64' }), /\[virtual=x86_64,elf\]/);
  assert.match(buildFile({ name: 'sensord', arch: 'x86_64' }), /startup-x86 -v/);
  assert.match(buildFile({ name: 'sensord', arch: 'armle-v7' }), /startup-arm -v/);
  // The generated fragment must not claim mkifs alone can make a bootable x86 image.
  assert.match(buildFile({ name: 'sensord', arch: 'x86_64' }), /mkqnximage/);
});

test('readme lists the first findings', () => {
  const md = readme({
    name: 'sensord',
    plan: [{ title: 'epoll is not available on QNX', qnx: 'ionotify()' }],
  });
  assert.match(md, /Porting sensord to QNX 8\.0/);
  assert.match(md, /epoll is not available/);
  assert.match(md, /qnxsdp-env\.sh/);
});
