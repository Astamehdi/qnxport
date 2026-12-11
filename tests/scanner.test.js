import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { scanProject } from '../src/scanner.js';
import { scopeOf } from '../src/rules.js';

function project(files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'qnxport-test-'));
  for (const [rel, body] of Object.entries(files)) {
    const abs = path.join(dir, rel);
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, body);
  }
  return dir;
}

test('portable POSIX code scores 100 with no findings', () => {
  const dir = project({
    'src/main.c': '#include <stdio.h>\nint main(void){ printf("hi\\n"); return 0; }\n',
  });
  const res = scanProject(dir);
  assert.equal(res.score, 100);
  assert.equal(res.rules.length, 0);
  assert.equal(res.counts.blocker, 0);
});

test('epoll in shared code is a blocker', () => {
  const dir = project({
    'src/loop.c': '#include <sys/epoll.h>\nint f(void){ return epoll_create1(0); }\n',
  });
  const res = scanProject(dir);
  assert.equal(res.counts.blocker, 2); // epoll call + kernel header
  assert.ok(res.rules.every((r) => r.severity === 'blocker'));
  assert.ok(res.score < 50);
});

test('epoll in a linux backend is reported but not scored as shared', () => {
  const shared = project({ 'src/loop.c': 'int f(void){ return epoll_wait(0,0,0,0); }\n' });
  const backend = project({ 'src/unix/linux.c': 'int f(void){ return epoll_wait(0,0,0,0); }\n' });
  const a = scanProject(shared);
  const b = scanProject(backend);
  assert.equal(a.scopes.shared, 1);
  assert.equal(a.scopes.backend, 0);
  assert.equal(b.scopes.shared, 0);
  assert.equal(b.scopes.backend, 1);
  assert.ok(b.score > a.score, 'backend-only findings must score higher than shared ones');
});

test('odd-numbered hits are counted per occurrence, not per rule', () => {
  const dir = project({
    'a.c': 'epoll_ctl(1,2,3,0); epoll_ctl(1,2,3,0); epoll_ctl(1,2,3,0);\n',
  });
  const res = scanProject(dir);
  assert.equal(res.rules.length, 1);
  assert.equal(res.rules[0].count, 3);
});

test('architecture patterns need the documented threshold', () => {
  const one = project({ 'a.c': 'epoll_wait(0,0,0,0);\n' });
  assert.equal(scanProject(one).arch.length, 0);
  const two = project({ 'a.c': 'epoll_wait(0,0,0,0); signalfd(-1,0,0);\n' });
  const res = scanProject(two);
  assert.equal(res.arch.length, 1);
  assert.equal(res.arch[0].id, 'linux-event-loop');
});

test('systemd alone raises the service lifecycle note', () => {
  const dir = project({ 'a.c': 'sd_notify(0, "READY=1");\n' });
  const res = scanProject(dir);
  assert.ok(res.arch.some((a) => a.id === 'service-supervision'));
});

test('test directories are skipped unless requested', () => {
  const dir = project({
    'src/a.c': 'int main(void){return 0;}\n',
    'test/a.c': 'epoll_wait(0,0,0,0);\n',
    'tests/a.c': 'epoll_wait(0,0,0,0);\n',
  });
  assert.equal(scanProject(dir).files, 1);
  assert.equal(scanProject(dir, { includeTests: true }).files, 3);
});

test('.git, node_modules and build output are always skipped', () => {
  const dir = project({
    'src/a.c': 'int main(void){return 0;}\n',
    '.git/hooks/a.c': 'epoll_wait(0,0,0,0);\n',
    'node_modules/x/a.c': 'epoll_wait(0,0,0,0);\n',
    'build/a.c': 'epoll_wait(0,0,0,0);\n',
  });
  assert.equal(scanProject(dir).files, 1);
});

test('score stays within 1..100 for pathological input', () => {
  const dir = project({
    'a.c': 'epoll_wait(0,0,0,0);'.repeat(500) + '\n',
  });
  const res = scanProject(dir);
  assert.ok(res.score >= 1 && res.score <= 100);
});

test('loc counts non-blank lines only', () => {
  const dir = project({ 'a.c': 'int a;\n\n\nint b;\n' });
  assert.equal(scanProject(dir).loc, 2);
});

test('findings inside comments are ignored', () => {
  const dir = project({
    'a.c': '/* epoll_wait(0,0,0,0) */\n// signalfd(-1,0,0)\nint main(void){ return 0; }\n',
  });
  const res = scanProject(dir);
  assert.equal(res.rules.length, 0);
  assert.equal(res.score, 100);
});

test('a real call on the same line as a comment is still found', () => {
  const dir = project({ 'a.c': 'int f(void){ return epoll_wait(0,0,0,0); } // epoll is fine\n' });
  const res = scanProject(dir);
  assert.equal(res.rules.length, 1);
  assert.equal(res.rules[0].count, 1);
});

test('line numbers survive comment stripping', () => {
  const dir = project({
    'a.c': '/*\n multi\n line\n*/\nint f(void){ return epoll_wait(0,0,0,0); }\n',
  });
  const res = scanProject(dir);
  assert.equal(res.rules[0].locations[0], 'a.c:5');
});

test('scopeOf separates backends from shared code', () => {
  assert.equal(scopeOf('src/unix/linux.c'), 'backend');
  assert.equal(scopeOf('src/unix/kqueue.c'), 'backend');
  assert.equal(scopeOf('src/win/fs.c'), 'backend');
  assert.equal(scopeOf('src/unix/os390-syscalls.c'), 'backend');
  assert.equal(scopeOf('src/unix/core.c'), 'shared');
  assert.equal(scopeOf('src/uv-common.c'), 'shared');
  assert.equal(scopeOf('src/threadpool.c'), 'shared');
});
