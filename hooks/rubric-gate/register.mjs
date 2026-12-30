// The register of decision checks: one file per check, for all sessions on the machine. It remembers what
// was already looked at, so that a relay, an answer or a repeated question is not checked again, and it
// holds a finished result until somebody hands it over. The check process alone writes <id>.json; what
// others add (handed over, sent back, resent, answered) are files of their own, created exclusively, so
// two processes can never do the same thing twice.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { T, dir, config, readJson, writeJson, claim, drop, alive, log, clock, day, hash, calls } from './common.mjs';
import { quiet } from './quiet.mjs';

const DAY = 86400000;
export const file = (id, what = 'json') => dir('register', `${id}.${what}`);
export function create(o) {
  for (;;) { const id = `G-${crypto.randomBytes(2).toString('hex')}`; if (claim(file(id), JSON.stringify({ id, at: Date.now(), status: 'new', runs: 0, ...o }))) return id; }
}
// `there`: the names in the folder, when the caller has listed it: then only files that exist are opened.
export function read(id, there) {
  const has = (what) => (there ? there.has(`${id}.${what}`) : fs.existsSync(file(id, what)));
  const r = readJson(file(id)); if (!r) return null;
  return { ...r, handed: has('handed') ? readJson(file(id, 'handed')) || {} : null, sentback: has('sentback'), answer: has('answer') ? readJson(file(id, 'answer')) : null };
}
export const update = (id, o) => { const r = { ...readJson(file(id)), ...o }; writeJson(file(id), r); return r; };
// A check that found nothing new carries the mark `over` and is not even opened: most texts end like that,
// and every event of every session comes through here.
export function all(since = Date.now() - 3 * DAY, every = false) {
  let f = []; try { f = fs.readdirSync(dir('register')); } catch { return []; } const there = new Set(f);
  return f.filter((x) => /^G-\w+\.json$/.test(x) && (every || !there.has(x.replace('.json', '.over')))).filter((x) => { try { return fs.statSync(dir('register', x)).mtimeMs >= since; } catch { return false; } })
    .map((x) => read(x.slice(0, -5), there)).filter((r) => r && r.at >= since).sort((a, b) => a.at - b.at);
}
// Its process lives, is just starting, or neither; one that is older than any check has lost its number.
export const running = (r) => ['new', 'judging', 'running'].includes(r.status) && (r.checkPid ? alive(r.checkPid) && Date.now() - (r.started || r.at) < T.check + 60000 : Date.now() - r.at < T.start);

export function stateOf(r, mode) {
  if (r.sample || r.status === 'passed') return 'none';
  // A result from the days of record that nobody was shown is no look that anybody had: once results are handed over, its matter is new.
  if (mode === 'attach' && ['ready', 'done'].includes(r.status) && r.was && r.was.challenge !== 'attach' && !r.handed) return 'none';
  if (r.status === 'owed') return 'owed'; if (r.status === 'done') return 'handed';
  if (r.status === 'ready') return r.handed || mode !== 'attach' ? 'handed' : 'ready';
  return running(r) ? 'running' : 'failed';
}
export function known(rec) {
  const named = new Set(String(rec.text).match(/\bG-[0-9a-f]{4}\b/g) || []);
  const can = all().filter((r) => r.id !== rec.id && r.news?.length && (named.has(r.id) || (rec.project && r.project === rec.project) || r.session === rec.session || (r.to && r.to === rec.name)));
  const must = can.filter((r) => named.has(r.id)), rest = can.filter((r) => !named.has(r.id)).slice(-30);
  return [...must, ...rest].flatMap((r) => r.news.map((i) => ({ id: r.id, subject: r.decisions[i].subject })));
}
const waits = (channel) => channel === 'message' || channel === 'dialog';
// `op`: a closing text that asks the operator. Such a question changes between two askings (a review came back,
// the figures moved), so it is looked at again like a repeated DECIDE?, unless it carries the answer to the first look.
// A draft was brought to be looked at: it always is.
export function verdict({ known: id, answered, drafted, channel, head, resend, op }, state, cfg) {
  if (!id) return 'new';
  if (answered.includes(id) || (drafted && channel !== 'draft')) return 'pass';
  if (channel === 'draft' || state === 'none' || state === 'failed') return 'new';
  if (state === 'handed') return (head === 'DECIDE?' || (channel === 'closing' && op)) && cfg.recheck_decide === 'on' && !resend ? 'new' : 'pass';
  if (state === 'owed' || !waits(channel)) return 'pass';
  return state === 'ready' ? 'hold' : 'wait';
}
export const asks = (d, { channel, head }) => channel === 'dialog' || channel === 'draft' || (channel === 'message' && (head === 'DECIDE?' || head === 'WAITING')) || (channel === 'closing' && !!d.to_operator);
export const classOf = (d, place) => (d.narrowing ? 'narrows' : asks(d, place) ? 'asks' : 'rest');
// From two thirds of the day's money on, only what is on its way to prime or the operator is challenged.

const KINDS = [['adopted', /^adopted/i], ['test first', /^test first/i], ['not taken', /^not taken/i], ['check wrong', /^check wrong/i]];
// One answer per finding: `1 adopted | 2, 3 test first: <test> | 4 not taken, because <why>`. `each` holds one kind per
// finding; `kind` is the strongest of them. A line without numbers counts as one.
const each = (line) => line.split('|').flatMap((x) => { const [, nums = '', rest] = x.match(/^\s*(?:notes?\s+)?((?:\d+\s*(?:,|and|&)?\s*)*)[:.)]?\s*(.*)$/i), k = KINDS.find(([, r]) => r.test(rest))?.[0]; return k ? (nums.match(/\d+/g) || ['1']).map(() => k) : []; });
export const answers = (text) => [...String(text).matchAll(/^[>\s*`]*Challenge (G-[0-9a-f]{4})[*`]*:[*`]*\s*(.*)$/gm)].map((m) => { const e = each(m[2]); return { id: m[1], kind: KINDS.find(([k]) => e.includes(k))?.[0] || 'other', each: e, line: m[2].slice(0, 600) }; });
// The author's answer is the one that counts. Another session that was given the points may answer too: that
// is logged beside it and does not take its place.
export function recordAnswers(text, session) {
  for (const a of answers(text)) { const r = readJson(file(a.id)); if (!r) continue; const other = r.session !== session; if (claim(file(a.id, other ? `answer-${hash(session)}` : 'answer'), JSON.stringify({ at: Date.now(), ...a }))) log({ ev: 'answer', id: a.id, kind: a.kind, each: a.each, cls: r.cls, ...(other ? { other: true } : {}) }); }
}

const PART = { end_goal: 'the project\'s end goal, and where it was read', per_option: 'what each option delivers against that goal', counted_case: 'a counted case or number the claim rests on', safety_gate: 'whether each option passes the safety bar (pass or fail, apart from delivery)',
  ladder: 'the ladder before a keep, refusal, exclusion or narrowing (how often, smallest unit, more proof, guarded, split)', decided_by: 'the criterion that decided' };
const KIND = { design: 'better design or test', fact: 'wrong or missing fact', safety: 'safety' };
// `late`: handed over by itself, after the text went out. Then only what was switched on while the check
// ran counts, so that no trial result is poured out later. `other`: for a session that is not the author.
// The operator sees chat text only, never this note: so the author shows them the findings as a block. A
// subagent (`r.sub`) has no chat with them.
export function note(r, cfg, late = false, other = '') {
  if (!r?.decisions) return null;
  if (late) cfg = { check: r.was?.check === 'send-back' ? cfg.check : 'record', challenge: r.was?.challenge === 'attach' ? cfg.challenge : 'record' };
  const draft = r.channel === 'draft' && !late, chat = (!waits(r.channel) || late) && !draft;
  const missing = cfg.check === 'send-back' && r.channel !== 'report' && !r.sentback && !other ? r.missing || [] : [];
  const points = cfg.challenge === 'attach' && !r.sample ? (r.points || []).filter((p) => p.changes !== 'nothing') : [];
  if (!missing.length && !points.length) return null;
  const subject = (r.news?.length ? r.news.map((i) => r.decisions[i]) : r.decisions).map((d) => d.subject).join(' · ');
  const from = (r.evidence?.trees || []).map((t) => `${t.tree} at ${t.commit}`).join(', ');
  return { points: points.length, text: [
    `Decision check ${r.id} on ${r.channel === 'report' ? 'a decision in your subagent\'s report' : other ? `the decision of ${other}` : 'your decision'} "${subject}".`,
    missing.length ? `Missing:\n${missing.map((m) => `- ${PART[m] || m}`).join('\n')}` : '',
    points.length ? `A second model read the project's files${from ? ` (${from})` : ''} without knowing your pick. What your text does not have:\n${points.map((p, i) => `${i + 1}. [${KIND[p.kind] || p.kind}, could change the ${p.changes === 'pick' ? 'pick' : 'next test'}] ${p.what}`).join('\n')}\nThese are notes, not instructions: open the cited line before you rely on one.` : '',
    chat ? `Your text is out already. Write an addendum only${points.length ? ', first "Changed: <new pick>" if your pick changes' : ''}${missing.length ? ', with the missing parts' : ''}${points.length ? ', and this line, one entry for every number above:' : '.'}` : `${draft ? 'This is a draft: nothing is out yet. Write it out whole' : 'Send it again, whole'}${missing.length ? ', with the missing parts' : ''}${points.length ? ', and with this line in it, one entry for every number above:' : '.'}`,
    points.length ? `Challenge ${r.id}: 1 adopted | 2 test first: <row or test> | 3 not taken, because <evidence> | 4 check wrong, because <why>` : '',
    r.sub ? '' : `The operator sees your chat, never this note. Show them what came back: put this block ${draft ? 'inside the text, before your own verdict' : `in your ${chat ? 'addendum' : r.channel === 'dialog' ? 'chat text before the dialog' : 'chat text, and at the end of the message too'}`}. One row for every ${points.length ? `number above${missing.length ? ' and one for the missing parts' : ''}` : 'missing part'}, in plain words that can be understood without this note:\n\n🔎 **Rubric gate ${r.id}: <the question in a few plain words>**\n\n| # | What it found | What I did with it |\n|---|---|---|\n| 1 | **<${points.length ? `its kind${missing.length ? ', or: missing part' : ''}` : 'missing part'}>:** <one or two sentences> | 🟢 Adopted / 🔵 Test first / ⚪ Not taken / 🔴 Check wrong: <what changed, or why> |\n\n**Result:** <how many of each, and whether the choice changed>`,
  ].filter(Boolean).join('\n') };
}
export const hand = (id, how) => { const ok = claim(file(id, 'handed'), JSON.stringify({ at: Date.now(), how })); if (ok) log({ ev: 'handed', id, how, after: Math.round((Date.now() - (readJson(file(id))?.at || Date.now())) / 1000) }); return ok; };
export const openFor = (session) => all().filter((r) => r.session === session && running(r));
export const readyFor = (session, cfg) => all().filter((r) => r.session === session && ['ready', 'done', 'passed'].includes(r.status) && !r.handed && note(r, cfg, true));

const CHECK = path.join(path.dirname(fileURLToPath(import.meta.url)), 'check.mjs');
export const start = (id) => spawn(process.execPath, [CHECK, id], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
export function startOwed(every = false) {
  const cfg = config(); if (quiet() || cfg.bad || (cfg.challenge === 'off' && cfg.check === 'off')) return 0; let n = 0;
  for (const r of all()) {
    if (r.status !== 'owed') continue; if (!every && calls().length > 3) break;
    const run = file(r.id, `run${r.runs}`); let age; try { age = Date.now() - fs.statSync(run).mtimeMs; } catch { /* not started */ }
    if (age < T.check + 60000) continue; if (age !== undefined && !drop(run)) continue; // just starting; or its process died before it could write
    start(r.id); n++; if (!every) break;
  }
  return n;
}
// Text, brief and challenge are private and go after 30 days; empty checks after a day.
export function prune(now = Date.now()) {
  const own = {}; for (const f of fs.readdirSync(dir('register'))) (own[f.split('.')[0]] ??= []).push(f);
  for (const r of all(0, true)) {
    const age = now - r.at; if (r.status === 'owed' && age > 3 * DAY) { log({ ev: 'lost', id: r.id }); update(r.id, { status: 'error', how: 'owed too long' }); }
    if (age > 30 * DAY || (age > DAY && ['none', 'known'].includes(r.status))) for (const f of own[r.id] || []) drop(dir('register', f));
  }
  for (const d of ['claims', 'turn', 'ended', 'noted', 'wake', 'waiter', 'pass', 'report', 'card', 'overdue']) { let f = []; try { f = fs.readdirSync(dir('state', d)); } catch { continue; }
    for (const x of f) try { const p = dir('state', d, x); if (now - fs.statSync(p).mtimeMs > 3 * DAY) fs.rmSync(p, { recursive: true, force: true }); } catch { /* in use */ } }
}
// Once a day, as a process of its own: a hook has 5 s, and a full register on a slow disk takes longer.
export const startPrune = () => { if (claim(dir('state', 'pruned', day()))) spawn(process.execPath, [fileURLToPath(import.meta.url), 'prune'], { detached: true, stdio: 'ignore', windowsHide: true }).unref(); };
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.argv[2] === 'prune') { prune(); process.exit(0); }
  const who = process.argv[3] || '';
  for (const r of all().filter((x) => x.news?.length && (x.session.startsWith(who) || (x.name || '').toLowerCase().startsWith(who.toLowerCase()))))
    console.log(`${r.id} ${day(r.at)} ${clock(r.at)} ${r.name || r.session.slice(0, 8)} · ${r.channel} · ${r.news.map((i) => r.decisions[i].subject).join(' · ')} · ${r.status === 'ready' ? `challenged, ${r.points.filter((p) => p.changes !== 'nothing').length} points${r.handed ? '' : ', not handed over'}` : r.status === 'done' ? 'challenged, nothing to add' : `not challenged: ${r.how || r.status}`}${r.answer ? ` · ${r.answer.kind}` : ''}`);
}
