// Generates docs/rules.md from the rule table, so the reference cannot drift
// from the code. Run: node scripts/rules-doc.js
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { RULES } from '../src/rules.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));

const ORDER = ['blocker', 'high', 'medium', 'low'];
const LABEL = { blocker: 'Blocker', high: 'High', medium: 'Medium', low: 'Low' };
const NOTE = {
  blocker:
    'The API has no QNX equivalent, or the model it assumes does not exist. The code has to be redesigned, not patched.',
  high: 'An equivalent exists, but the semantics differ enough that a mechanical substitution is a bug.',
  medium: 'A shim or a small rewrite gets you there. Usually contained in one file.',
  low: 'Worth knowing about; rarely blocks a build.',
};

const counts = RULES.reduce((acc, r) => ((acc[r.severity] = (acc[r.severity] || 0) + 1), acc), {});

const out = [];
out.push('# Rule reference');
out.push('');
out.push(
  `${RULES.length} rules: ${ORDER.map((s) => `${counts[s] || 0} ${s}`).join(', ')}. ` +
    'Each one carries the QNX equivalent, the reason the Linux API cannot simply be shimmed, ' +
    'and the documentation to read. The scanner also classifies every hit as **shared code** or ' +
    '**platform backend**; only shared hits move the score.'
);
out.push('');
out.push('Generated from `src/rules.js` by `node scripts/rules-doc.js`.');
out.push('');

for (const sev of ORDER) {
  const rules = RULES.filter((r) => r.severity === sev);
  if (!rules.length) continue;
  out.push(`## ${LABEL[sev]} (${rules.length})`);
  out.push('');
  out.push(`_${NOTE[sev]}_`);
  out.push('');
  for (const r of rules) {
    out.push(`### \`${r.id}\` — ${r.title}`);
    out.push('');
    out.push(`- **Severity** ${LABEL[sev]} · **confidence** ${r.confidence}`);
    out.push(`- **Replace with** ${r.qnx}`);
    out.push(`- **Why** ${r.why}`);
    out.push(`- **Read** ${r.docs}`);
    if (r.match && r.match.source) {
      out.push(`- **Matches** \`${r.match.source.replace(/\|/g, '\\|')}\``);
    }
    out.push('');
  }
}

const target = path.join(HERE, '..', 'docs', 'rules.md');
fs.writeFileSync(target, out.join('\n'), 'utf8');
console.log(`wrote ${path.relative(process.cwd(), target)} (${RULES.length} rules)`);
