#!/usr/bin/env node
// Waits until a session stops for the operator, then prints one line per new signal and exits.
// Run it from prime with Bash run_in_background: its exit wakes prime; prime handles the signal and runs it again.
//
//   node wait-for-signal.mjs [--max-hours 6]
//
// Signals are written by hooks/prime-waiting-signal.mjs into ~/.claude/prime/signals/. The last signal
// handed out is remembered in signals/.seen, so a signal that lands while prime is busy is printed by the
// next run. Signals from the session titled "prime" are skipped. After --max-hours with no signal it prints
// "WATCH EXPIRED — run it again" and exits, so it always ends on its own.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const DIR = path.join(process.env.PRIME_DIR || path.join(os.homedir(), '.claude', 'prime'), 'signals');
const SEEN = path.join(DIR, '.seen');
const i = process.argv.indexOf('--max-hours');
const maxMs = (i > 0 ? Number(process.argv[i + 1]) : 6) * 3600 * 1000;
const start = Date.now();
fs.mkdirSync(DIR, { recursive: true });
if (!fs.existsSync(SEEN)) fs.writeFileSync(SEEN, String(start));

function titleOf(p) {
  try {
    const text = fs.readFileSync(p, 'utf8');
    let t = null;
    for (const m of text.matchAll(/"customTitle":"((?:[^"\\]|\\.)*)"/g)) t = JSON.parse(`"${m[1]}"`);
    if (t) return t;
    for (const m of text.matchAll(/"aiTitle":"((?:[^"\\]|\\.)*)"/g)) t = JSON.parse(`"${m[1]}"`);
    return t;
  } catch { return null; }
}

function check() {
  const seen = Number(fs.readFileSync(SEEN, 'utf8')) || 0;
  const fresh = fs.readdirSync(DIR)
    .map(f => ({ f, at: Number(f.split('-')[0]) }))
    .filter(x => x.f.endsWith('.json') && x.at > seen)
    .sort((a, b) => a.at - b.at);
  if (!fresh.length) return false;
  fs.writeFileSync(SEEN, String(fresh.at(-1).at));
  let printed = 0;
  for (const x of fresh) {
    let s;
    try { s = JSON.parse(fs.readFileSync(path.join(DIR, x.f), 'utf8')); } catch { continue; }
    const title = s.transcript_path ? titleOf(s.transcript_path) : null;
    if (title === 'prime') continue;
    console.log(`SIGNAL ${new Date(s.at).toLocaleTimeString()} · ${title || '(untitled session)'} · ${s.kind} · transcript ${s.transcript_path}`);
    printed++;
  }
  return printed > 0;
}

(function loop() {
  if (check()) process.exit(0);
  if (Date.now() - start > maxMs) { console.log('WATCH EXPIRED — run it again'); process.exit(0); }
  setTimeout(loop, 2000);
})();
