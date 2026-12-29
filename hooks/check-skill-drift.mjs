// check-skill-drift.mjs — SessionStart drift detector.
//
// WHY THIS EXISTS (2026-07-13):
// `claude-compliance-by-D` is the CANONICAL SOURCE for rules and skills; `~/.claude/` is what
// actually GOVERNS behaviour. Nothing kept them in sync, and nothing detected when they diverged.
// Two live drifts were found by hand, both one-directional (repo ahead, installed stale):
//
//   * skills/d-focus-tasks  — installed copy was missing the entire "Ledger Read/Write Protocol"
//     section (in the repo since 2026-05-29, ~6 weeks). That section contains "Verify before
//     writing a fact ... never write a number you have not seen in actual tool output" and
//     "keep the TOP ACTIVE ROW to ~2-4 lines". Neither ever fired. The CU improvements-ledger
//     duly grew a 17 KB single row and a 4 KB accreted header — exactly what it forbids.
//   * skills/wp-compliance  — installed copy was missing WP security rule #28 (Plugin Check
//     `Internal.LineEndings.Mixed`, added 2026-06-29). The live skill announced "27 rules
//     active" while the source had 28. P10 routes ALL WordPress work through this skill.
//
// A rule that lives in the repo but not in ~/.claude/ has a 100% miss rate. This hook makes that
// state visible at session start instead of discoverable by accident.
//
// Compares CONTENT only (CRLF/LF differences are ignored — the repo and Windows checkouts
// legitimately differ on line endings, and treating that as drift would make the hook cry wolf).
// Read-only: reports, never writes. Exits 0 always — a broken hook must never block a session.

import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const REPO = path.join(os.homedir(), 'claude-compliance-by-D', 'skills');
const LIVE = path.join(os.homedir(), '.claude', 'skills');

const norm = s => s.replace(/\r\n/g, '\n').trimEnd();

function main() {
  if (!fs.existsSync(REPO)) return;            // repo not present on this machine — nothing to check

  const drift = [];
  let checked = 0;

  for (const name of fs.readdirSync(REPO)) {
    const src = path.join(REPO, name, 'SKILL.md');
    const dst = path.join(LIVE, name, 'SKILL.md');
    if (!fs.existsSync(src)) continue;

    if (!fs.existsSync(dst)) { drift.push({ name, state: 'NOT INSTALLED' }); continue; }

    let a, b;
    try { a = norm(fs.readFileSync(src, 'utf8')); b = norm(fs.readFileSync(dst, 'utf8')); }
    catch { drift.push({ name, state: 'could not be read — NOT compared' }); continue; }
    checked++;

    if (a === b) continue;

    // Which way does it drift? Line count is a crude but honest signal — label it as such
    // rather than asserting a direction we have not actually established.
    const d = a.split('\n').length - b.split('\n').length;
    const dir = d > 0 ? `repo ahead by ~${d} lines (installed likely STALE)`
      : d < 0 ? `installed ahead by ~${-d} lines (repo likely stale)`
        : 'same line count, content differs';
    drift.push({ name, state: dir });
  }

  // Hooks: every script the repo publishes under hooks/, with its prompts and lists in subfolders, must
  // match the installed ~/.claude/hooks copy.
  const REPO_HOOKS = path.join(os.homedir(), 'claude-compliance-by-D', 'hooks');
  const LIVE_HOOKS = path.join(os.homedir(), '.claude', 'hooks');
  if (fs.existsSync(REPO_HOOKS)) {
    for (const file of fs.readdirSync(REPO_HOOKS, { recursive: true }).map(f => f.replace(/\\/g, '/')).sort()) {
      if (!/\.(mjs|js|cjs|txt|json)$/.test(file)) continue;
      const src = path.join(REPO_HOOKS, file), dst = path.join(LIVE_HOOKS, file);
      if (!fs.existsSync(dst)) { drift.push({ name: `hooks/${file}`, state: 'NOT INSTALLED' }); continue; }
      let a, b;
      try { a = norm(fs.readFileSync(src, 'utf8')); b = norm(fs.readFileSync(dst, 'utf8')); }
      catch { drift.push({ name: `hooks/${file}`, state: 'could not be read — NOT compared' }); continue; }
      checked++;
      if (a !== b) drift.push({ name: `hooks/${file}`, state: 'content differs (repo vs installed)' });
    }
  }

  if (!drift.length) return;                   // silent when clean — no noise on a good session

  const lines = [
    '⚠️  SKILL DRIFT — canonical repo vs installed ~/.claude/skills',
    '   A skill that differs from its source may not be enforcing what you think it is.',
    ...drift.map(x => `   • ${x.name}: ${x.state}`),
    `   (${checked} skills + hooks compared; content-only, line endings ignored)`,
    '   Reconcile before trusting the affected skill or hook. Source: claude-compliance-by-D/skills/ and hooks/',
  ];

  // SessionStart hooks surface `additionalContext` to the agent.
  process.stdout.write(JSON.stringify({
    hookSpecificOutput: {
      hookEventName: 'SessionStart',
      additionalContext: lines.join('\n'),
    },
  }));
}

try { main(); } catch { /* a broken hook must never block a session */ }
process.exit(0);
