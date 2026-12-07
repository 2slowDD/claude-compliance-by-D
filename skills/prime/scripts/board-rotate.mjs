#!/usr/bin/env node
// Keeps prime's board and its backups small.
//
//   node board-rotate.mjs          back the board up into archive/, then prune old backups
//   node board-rotate.mjs --check  only report the board's size against the cap
//
// Backups: ~/.claude/prime/archive/board-<YYYY-MM-DD-HHMM>.md. A backup identical to the newest one is not
// written again. Kept: the last 14 days, at most 30 files and 2 MB in all; older ones are deleted.
// The board itself is not edited here: prime prunes it when it rewrites it (the skill says what goes).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const DIR = process.env.PRIME_DIR || path.join(os.homedir(), '.claude', 'prime');
const BOARD = path.join(DIR, 'board.md');
const ARCH = path.join(DIR, 'archive');
const CAP = 12 * 1024, KEEP_DAYS = 14, KEEP_FILES = 30, KEEP_BYTES = 2 * 1024 * 1024;

const size = fs.existsSync(BOARD) ? fs.statSync(BOARD).size : 0;
const state = size > CAP ? `OVER CAP — prune it now (cap ${CAP} B)` : `ok (cap ${CAP} B)`;
console.log(`board      : ${size} B — ${state}`);
if (process.argv.includes('--check')) process.exit(0);

fs.mkdirSync(ARCH, { recursive: true });
const list = () => fs.readdirSync(ARCH).filter(f => /^board-\d{4}-\d{2}-\d{2}-\d{4}\.md$/.test(f)).sort();

const board = size ? fs.readFileSync(BOARD) : null;
const before = list();
const newest = before.at(-1);
if (!board) {
  console.log('backup     : no board yet');
} else if (newest && Buffer.compare(fs.readFileSync(path.join(ARCH, newest)), board) === 0) {
  console.log(`backup     : unchanged since ${newest} — not written again`);
} else {
  const d = new Date(), p = n => String(n).padStart(2, '0');
  const name = `board-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}.md`;
  fs.writeFileSync(path.join(ARCH, name), board);
  console.log(`backup     : ${name}`);
}

const cutoff = Date.now() - KEEP_DAYS * 24 * 3600 * 1000;
let files = list().map(f => ({ f, st: fs.statSync(path.join(ARCH, f)) }));
const removed = [];
const drop = x => { fs.unlinkSync(path.join(ARCH, x.f)); removed.push(x.f); };
for (const x of files.filter(x => x.st.mtimeMs < cutoff)) drop(x);
files = files.filter(x => !removed.includes(x.f));
while (files.length > KEEP_FILES) drop(files.shift());
let total = files.reduce((s, x) => s + x.st.size, 0);
while (files.length > 1 && total > KEEP_BYTES) { const x = files.shift(); total -= x.st.size; drop(x); }

console.log(`archive    : ${files.length} file(s), ${total} B; removed ${removed.length}${removed.length ? ' (' + removed.join(', ') + ')' : ''}`);

// Signals from the waiting-signal hook: handed out once by wait-for-signal.mjs; keep 2 days.
const SIG = path.join(DIR, 'signals');
if (fs.existsSync(SIG)) {
  const old = Date.now() - 2 * 24 * 3600 * 1000;
  const gone = fs.readdirSync(SIG).filter(f => f.endsWith('.json') && Number(f.split('-')[0]) < old);
  for (const f of gone) fs.unlinkSync(path.join(SIG, f));
  console.log(`signals    : removed ${gone.length} older than 2 days`);
}
