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
// hold: an entry in settings.json that names no wait (an open session keeps the entry it started with).
export const T = { hold: 180000, look: 240000, report: 45000, check: 300000, judge: 30000, brief: 40000, challenge: 200000, compare: 30000,
  waiter: 900000, slotWait: 20000, start: 10000, poll: 250, watch: 2000, settle: 1500, spent: 3000, ...short() };

const oneOf = (...v) => (x) => v.includes(x);
const KEYS = {
  challenge: oneOf('off', 'record', 'attach'), check: oneOf('off', 'record', 'send-back'), recheck_decide: oneOf('off', 'on'),
  card: oneOf('off', 'on'), scorecard: oneOf('off', 'on'), sample_rest: (x) => Number.isInteger(x) && x >= 0,
  gate: (x) => x === undefined || ['off', 'on'].includes(x), stop_share: (x) => x === undefined || (typeof x === 'number' && x > 0 && x <= 100), week_percent_usd: (x) => x === undefined || (typeof x === 'number' && x > 0), live_classes: (x) => Array.isArray(x) && x.every(oneOf('narrows', 'asks', 'rest')),
};
export const wrongKeys = (c) => Object.keys(KEYS).filter((k) => !KEYS[k](c[k]));
export function config() {
  try {
    const c = JSON.parse(fs.readFileSync(dir('config.json'), 'utf8').replace(/^\uFEFF/, '')), bad = wrongKeys(c);
    if (bad.length) return { bad: `config.json: wrong or missing ${bad.join(', ')}` };
    const no = { challenge: 'off', check: 'off' }, s = stopped();
    return c.gate === 'off' ? { ...c, ...no } : s ? { ...c, ...no, stopped: s, set: c } : c; // one word stops every model call, and so does the gate's own rule
  } catch (e) { return { bad: `config.json: ${e.code || 'not valid JSON'}` }; }
}

// The one rule that stops the gate for what it uses, as the operator set it: a day that is over (`share.mjs`)
// and of whose use the gate's own calls, the readings of the sample included, were `stop_share` percent or more.
// Then it makes no further call, tells the operator, and stays off until they have looked at it and say go
// on (`scorecard.mjs go-on`); no session decides that. A day they have looked at does not stop it a second time.
const STOPPED = () => dir('state', 'stopped.json'), LOOKED = (d) => dir('state', 'looked', d);
export const stopped = () => (fs.existsSync(STOPPED()) ? readJson(STOPPED()) || {} : null);
export const shareOf = (d) => readJson(dir('state', `share-${d}.json`));
export const goOn = () => { const s = stopped(); if (s?.day) claim(LOOKED(s.day)); return drop(STOPPED()); };
export function stopFor(d, share, c) {
  const mark = c.stop_share ?? 10; if (share < mark || fs.existsSync(LOOKED(d))) return;
  const row = { day: d, share, mark }; if (claim(STOPPED(), JSON.stringify({ at: Date.now(), ...row }))) log({ ev: 'stopped', ...row });
}
export const stopText = (s) => `The rubric gate stopped itself: on ${new Date(`${s.day}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })} its own checks were ${s.share} % of the day's total use (the mark is ${s.mark} %). It stays off until you have looked at it.`;

// What the last model call read of the subscription's usage limits. Only shown, it stops nothing.
const windows = () => (readJson(dir('state', 'limit.json'))?.windows || []).filter((w) => w.resets > Date.now());
export const week = () => windows().find((w) => w.name === 'seven_day')?.used;
export function saveLimit(info) {
  const all = Object.entries(info?.unifiedWindows || { [info?.rateLimitType]: info }).map(([name, w]) => ({ name, used: Math.round(w?.utilization * 1000) / 10, resets: w?.resetsAt * 1000 })).filter((w) => w.used >= 0 && w.resets > 0);
  if (all.length) writeJson(dir('state', 'limit.json'), { at: Date.now(), windows: all });
}

// The wait a caller names with --hold <seconds>; none or a broken one gives the built-in wait.
export const holdOf = (args, ms) => { const i = args.indexOf('--hold'); return (i < 0 ? 0 : Number(args[i + 1]) * 1000) || ms; };
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const pause = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
export const readJson = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8').replace(/^\uFEFF/, '')); } catch { return null; } };
// The notes hold what sessions wrote and what the second model read: for their owner only, where the system knows such rights.
export const OWN = { mode: 0o600 }, OWNDIR = { recursive: true, mode: 0o700 };
export function writeJson(f, v) {
  fs.mkdirSync(path.dirname(f), OWNDIR);
  const tmp = `${f}.${process.pid}.tmp`; fs.writeFileSync(tmp, JSON.stringify(v), OWN);
  for (let i = 0; ; i++) { // Windows refuses the rename for a moment while somebody reads the old file
    try { fs.renameSync(tmp, f); return; } catch (e) { if (i > 40) { fs.rmSync(tmp, { force: true }); throw e; } pause(10); }
  }
}
export function claim(f, text = '') {
  fs.mkdirSync(path.dirname(f), OWNDIR);
  try { fs.writeFileSync(f, String(text), { flag: 'wx', ...OWN }); return true; } catch (e) { if (['EEXIST', 'EPERM', 'EBUSY'].includes(e.code)) return false; throw e; }
}
export const drop = (f) => { try { fs.unlinkSync(f); return true; } catch { return false; } };
export const alive = (pid) => { if (!pid) return false; try { process.kill(Number(pid), 0); return true; } catch (e) { return e.code === 'EPERM'; } };
export const day = (t = Date.now()) => new Date(t).toLocaleDateString('sv-SE');
export const clock = (t) => new Date(t).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
export const hash = (s) => crypto.createHash('sha1').update(String(s).replace(/\s+/g, ' ').trim()).digest('hex').slice(0, 12);

export function log(row) { try { fs.mkdirSync(dir(), OWNDIR); fs.appendFileSync(dir('log.jsonl'), JSON.stringify({ at: Date.now(), ...row }) + '\n', OWN); } catch { /* the log never stops a session */ } }
export function rows(since = 0) {
  let t = ''; try { t = fs.readFileSync(dir('log.jsonl'), 'utf8'); } catch { return []; }
  return t.split('\n').flatMap((l) => { try { const r = JSON.parse(l); return r.at >= since ? [r] : []; } catch { return []; } });
}
const purse = (t) => dir('state', `spend-${day(t)}.txt`);
export function spend(usd) { if (usd > 0) { fs.mkdirSync(dir('state'), OWNDIR); fs.appendFileSync(purse(), `${usd}\n`, OWN); } }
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
