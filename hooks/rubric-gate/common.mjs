// Shared by the parts of the rubric gate: where its private files lie, its switches, its log, and the
// exclusive files that keep its many short processes from doing one thing twice. Nothing here is kept in
// memory between two events: every hook call is a new process, so a file is the only place to remember.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';

const home = () => path.join(os.homedir(), '.claude');
export const dir = (...p) => path.join(process.env.RUBRIC_GATE_DIR || path.join(home(), 'rubric-gate'), ...p);
export const cards = (...p) => path.join(process.env.RUBRIC_GATE_CARDS || path.join(home(), 'goal-cards'), ...p);

// Milliseconds. RUBRIC_GATE_T (JSON) shortens them in tests; nothing else sets it.
const short = () => { try { return JSON.parse(process.env.RUBRIC_GATE_T || '{}'); } catch { return {}; } };
export const T = { hold: 180000, report: 45000, check: 300000, judge: 30000, brief: 40000, challenge: 200000, compare: 30000,
  waiter: 900000, slotWait: 20000, start: 10000, poll: 250, watch: 2000, settle: 1500, spent: 3000, ...short() };

const oneOf = (...v) => (x) => v.includes(x);
const KEYS = {
  challenge: oneOf('off', 'record', 'attach'), check: oneOf('off', 'record', 'send-back'), recheck_decide: oneOf('off', 'on'),
  card: oneOf('off', 'on'), scorecard: oneOf('off', 'on'), sample_rest: (x) => Number.isInteger(x) && x >= 0, daily_usd: (x) => typeof x === 'number' && x >= 0,
  gate: (x) => x === undefined || ['off', 'on'].includes(x), live_classes: (x) => Array.isArray(x) && x.every(oneOf('narrows', 'asks', 'rest')),
};
export const wrongKeys = (c) => Object.keys(KEYS).filter((k) => !KEYS[k](c[k]));
export function config() {
  try {
    const c = JSON.parse(fs.readFileSync(dir('config.json'), 'utf8').replace(/^\uFEFF/, '')), bad = wrongKeys(c);
    if (bad.length) return { bad: `config.json: wrong or missing ${bad.join(', ')}` };
    return c.gate === 'off' ? { ...c, challenge: 'off', check: 'off' } : c; // one word stops every model call
  } catch (e) { return { bad: `config.json: ${e.code || 'not valid JSON'}` }; }
}

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const pause = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
export const readJson = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8').replace(/^\uFEFF/, '')); } catch { return null; } };
export function writeJson(f, v) {
  fs.mkdirSync(path.dirname(f), { recursive: true });
  const tmp = `${f}.${process.pid}.tmp`; fs.writeFileSync(tmp, JSON.stringify(v));
  for (let i = 0; ; i++) { // Windows refuses the rename for a moment while somebody reads the old file
    try { fs.renameSync(tmp, f); return; } catch (e) { if (i > 40) { fs.rmSync(tmp, { force: true }); throw e; } pause(10); }
  }
}
export function claim(f, text = '') {
  fs.mkdirSync(path.dirname(f), { recursive: true });
  try { fs.writeFileSync(f, String(text), { flag: 'wx' }); return true; } catch (e) { if (['EEXIST', 'EPERM', 'EBUSY'].includes(e.code)) return false; throw e; }
}
export const drop = (f) => { try { fs.unlinkSync(f); return true; } catch { return false; } };
export const alive = (pid) => { if (!pid) return false; try { process.kill(Number(pid), 0); return true; } catch (e) { return e.code === 'EPERM'; } };
export const day = (t = Date.now()) => new Date(t).toLocaleDateString('sv-SE');
export const clock = (t) => new Date(t).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
export const hash = (s) => crypto.createHash('sha1').update(String(s).replace(/\s+/g, ' ').trim()).digest('hex').slice(0, 12);

export function log(row) { try { fs.mkdirSync(dir(), { recursive: true }); fs.appendFileSync(dir('log.jsonl'), JSON.stringify({ at: Date.now(), ...row }) + '\n'); } catch { /* the log never stops a session */ } }
export function rows(since = 0) {
  let t = ''; try { t = fs.readFileSync(dir('log.jsonl'), 'utf8'); } catch { return []; }
  return t.split('\n').flatMap((l) => { try { const r = JSON.parse(l); return r.at >= since ? [r] : []; } catch { return []; } });
}
const purse = (t) => dir('state', `spend-${day(t)}.txt`);
export function spend(usd) { if (usd > 0) { fs.mkdirSync(dir('state'), { recursive: true }); fs.appendFileSync(purse(), `${usd}\n`); } }
export function spent(t) { try { return fs.readFileSync(purse(t), 'utf8').split('\n').reduce((a, x) => a + (Number(x) || 0), 0); } catch { return 0; } }

// Four places for model calls on the whole machine. A place whose processes are gone is taken over, and
// so is one older than any call can be: Windows gives process numbers away again.
const place = (i) => dir('state', 'calls', `${i}.json`);
const held = (c, f) => { if (c) return Date.now() - c.at < 360000 && (alive(c.pid) || alive(c.child)); try { return Date.now() - fs.statSync(f).mtimeMs < 5000; } catch { return false; } };
export function takeSlot(info) {
  const text = JSON.stringify({ pid: process.pid, at: Date.now(), ...info });
  for (let i = 1; i <= 4; i++) {
    const f = place(i); if (claim(f, text)) return f;
    if (!held(readJson(f), f) && drop(f) && claim(f, text)) return f;
  }
  return null;
}
export const freeSlot = (f) => drop(f);
export const calls = () => [1, 2, 3, 4].map(place).filter((f) => fs.existsSync(f)).map((f) => [readJson(f), f]).filter(([c, f]) => held(c, f)).map(([c]) => c || {});

// The session's name: its live file first (one small read), else the last title in its transcript.
export function sessionName(input) {
  const live = readJson(path.join(process.env.CLAUDE_CONFIG_DIR || home(), 'sessions', `${process.env.CLAUDE_PID}.json`));
  if (live && live.sessionId === input.session_id && live.name && live.nameSource !== 'auto') return live.name;
  let name = '';
  try {
    const f = input.transcript_path, size = fs.statSync(f).size, fd = fs.openSync(f, 'r');
    try {
      for (let end = size, tail = ''; end > 0 && !name;) { // backwards in 4 MB steps
        const from = Math.max(0, end - 4194304), b = Buffer.alloc(end - from); fs.readSync(fd, b, 0, b.length, from);
        const lines = (b.toString('utf8') + tail).split('\n'); tail = from ? lines.shift() : ''; end = from;
        for (const l of lines.reverse()) if (l.includes('"custom-title"')) { try { const r = JSON.parse(l); if (r.type === 'custom-title' && r.customTitle) { name = r.customTitle; break; } } catch { /* half a line */ } }
      }
    } finally { fs.closeSync(fd); }
  } catch { /* no transcript yet */ }
  return name || (live && live.sessionId === input.session_id && live.name) || '';
}
// A card file starts with <!-- match: <regex on the session name> --> and <!-- line: <one line for prime> -->.
export function allCards() {
  let f = []; try { f = fs.readdirSync(cards()).filter((x) => x.endsWith('.md')); } catch { /* no cards */ }
  return f.map((x) => { const t = fs.readFileSync(cards(x), 'utf8').replace(/\r/g, ''); const h = (k) => (t.match(new RegExp(`<!-- ${k}: (.*?) -->`)) || [])[1] || '';
    return { key: x.slice(0, -3), match: h('match'), line: h('line'), card: t.replace(/<!--[\s\S]*?-->\n?/g, '').trim() }; });
}
export const projectOf = (name) => (name && allCards().find((c) => { try { return c.match && new RegExp(c.match, 'i').test(name); } catch { return false; } })) || null;
