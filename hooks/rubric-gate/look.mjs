// A look on request. Chat text can only be looked at after it is on screen, so what the second model finds
// about it arrives late. Whoever writes a question for somebody else brings the draft here first, and the
// findings stand inside the text when it goes out.
//   node look.mjs <file with the draft> [--for "<name of the session the matter belongs to>"]
// It prints one line, or the note with the findings, and always ends by itself: when the look takes longer
// than a held message may wait, the draft goes out marked and the result follows as a note.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { T, holdOf, config, readJson, log, sleep, clock, projectOf } from './common.mjs';
import { quiet } from './quiet.mjs';
import * as reg from './register.mjs';

export async function look(file, forName, wait = T.look) {
  let text = ''; try { text = fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '').trim(); } catch { /* said below */ }
  if (!text) return `Rubric gate: not checked, the draft ${file} cannot be read or is empty`;
  const cfg = config(); if (cfg.bad) return `Rubric gate: not checked, ${cfg.bad}`;
  if (cfg.challenge !== 'attach') return `Rubric gate: not checked, ${cfg.stopped ? 'the gate has stopped itself' : cfg.gate === 'off' ? 'the gate is switched off' : 'findings are not handed over at present'}`;
  const q = quiet(); if (q) return `Rubric gate: not checked, quiet window until ${clock(q.until)}`;
  // The session that asks is the author: its answer line counts, and a late result finds it. The matter may belong to another session's project.
  const me = readJson(path.join(process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude'), 'sessions', `${process.env.CLAUDE_PID}.json`)) || {}, name = forName || me.name || '';
  const id = reg.create({ channel: 'draft', head: '', text, session: String(me.sessionId || process.env.CLAUDE_CODE_SESSION_ID || 'unknown'), name, project: projectOf(name)?.key || '', pid: Number(process.env.CLAUDE_PID) || 0, entry: process.env.CLAUDE_CODE_ENTRYPOINT || '' });
  reg.start(id); const t = Date.now();
  for (; Date.now() - t < wait; await sleep(T.poll)) {
    const c = reg.read(id); if (!c) return `Rubric gate ${id}: not checked, its record is gone`;
    if (['new', 'judging', 'running'].includes(c.status)) { if (reg.running(c)) continue; return `Rubric gate ${id}: not checked, the check did not start or died`; }
    if (c.status === 'none') return 'Rubric gate: no decision found in this draft';
    if (c.status === 'known') return `Rubric gate: already looked at and answered (${[...new Set(c.decisions.map((d) => d.known).filter(Boolean))].join(', ')})`;
    if (c.status === 'passed') return `Rubric gate: not looked at, ${c.how}`;
    if (c.status === 'owed') return `Rubric gate ${id}: not checked yet, ${c.how}; the result follows as a note`;
    if (c.status === 'error') return `Rubric gate ${id}: not checked, ${c.how}`;
    const n = reg.note(c, cfg); if (!n) return `Rubric gate ${id}: nothing to add`;
    reg.hand(id, 'asked'); return n.text;
  }
  const waited = Math.round((Date.now() - t) / 1000); log({ ev: 'late', id, waited });
  return `Rubric gate ${id}: the look is still running after ${waited} s. Let the text out now with the line "Rubric gate ${id}: look still running"; the result follows as a note.`;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const a = process.argv.slice(2), wait = holdOf(a, T.look), take = (k) => { const i = a.indexOf(k); return i < 0 ? '' : a.splice(i, 2)[1] || ''; }, who = take('--for'); take('--hold');
  console.log(a[0] ? await look(a[0], who, wait) : 'usage: look.mjs <file with the draft> [--for "<session name>"] [--hold <seconds>]');
}
