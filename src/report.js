const SEV_LABEL = {
  blocker: 'BLOCKER',
  high: 'HIGH',
  medium: 'MEDIUM',
  low: 'LOW',
};

export function toMarkdown(res) {
  const L = [];
  L.push(`# QNX 8.0 portability report — ${res.project}`);
  L.push('');
  L.push(`Generated ${res.generatedAt} by qnxport.`);
  L.push('');
  L.push('| Metric | Value |');
  L.push('| --- | --- |');
  L.push(`| Readiness score | **${res.score}/100** |`);
  L.push(`| Estimated effort | ~${res.effortHours} h |`);
  L.push(`| Source files | ${res.files} |`);
  L.push(`| Lines of code | ${res.loc} |`);
  L.push(`| Build system | ${res.buildSystems.length ? res.buildSystems.join(', ') : 'none detected'} |`);
  L.push(`| Findings in shared code | ${res.scopes.shared} |`);
  L.push(`| Findings isolated in a platform backend | ${res.scopes.backend} |`);
  L.push(`| Blockers | ${res.counts.blocker} |`);
  L.push(`| High | ${res.counts.high} |`);
  L.push(`| Medium | ${res.counts.medium} |`);
  L.push(`| Low | ${res.counts.low} |`);
  L.push('');

  if (res.arch.length) {
    L.push('## Architecture');
    L.push('');
    for (const a of res.arch) {
      L.push(`### ${a.title}`);
      L.push('');
      L.push(a.detail);
      L.push('');
      L.push(`Triggered by: ${a.matched.map((m) => `\`${m}\``).join(', ')}`);
      L.push('');
    }
  }

  if (!res.rules.length) {
    L.push('No Linux-specific APIs found. This project looks portable to QNX 8.0 as-is.');
    L.push('');
    return L.join('\n');
  }

  L.push('## Findings');
  L.push('');
  for (const r of res.rules) {
    L.push(`### ${SEV_LABEL[r.severity]} — ${r.title}`);
    L.push('');
    const where = r.shared === r.count ? 'shared code' : r.backend === r.count ? 'platform backend only' : `${r.shared} in shared code, ${r.backend} in a platform backend`;
    L.push(`- **Hits:** ${r.count} (${where})`);
    L.push(`- **Locations:** ${(r.sharedLocations.length ? r.sharedLocations : r.locations).join(', ')}`);
    L.push(`- **Symbol:** \`${r.symbol}\``);
    L.push(`- **QNX 8.0 equivalent:** ${r.qnx}`);
    L.push(`- **Why:** ${r.why}`);
    L.push(`- **Reference:** ${r.docs}`);
    L.push(`- **Confidence:** ${r.confidence}`);
    L.push('');
  }

  L.push('## What to do first');
  L.push('');
  const order = res.rules
    .filter((r) => (r.severity === 'blocker' || r.severity === 'high') && r.shared > 0)
    .slice(0, 8);
  if (!order.length) {
    L.push('Nothing blocking in shared code. Work through the medium findings when you touch those subsystems.');
  } else {
    order.forEach((r, i) => {
      L.push(`${i + 1}. **${r.title}** — ${r.qnx}`);
    });
  }
  L.push('');
  L.push(
    'Scoring: 100 × e^(−(severity-weighted shared-code findings per 1k LOC)/40), smoothed by 2k LOC. Findings that only exist inside a platform-specific backend are reported but not scored — a QNX build replaces that backend rather than compiling it.'
  );
  L.push('');
  return L.join('\n');
}
