// One decision check from start to end, as its own process, so that no hook has to wait for it unless it
// holds a message. judge -> is the decision new and in a live class? -> neutral brief -> challenger that
// reads the project's files -> comparison with the message. The challenger is never told that somebody
// has already picked. Every end is written down; a check that fails lets the message out unchecked.
import fs from 'node:fs';
import { T, dir, config, claim, log, alive, sleep, projectOf } from './common.mjs';
import { quiet } from './quiet.mjs';
import { call, prompt } from './model.mjs';
import { evidence } from './evidence.mjs';
import * as reg from './register.mjs';

const id = process.argv[2], born = Date.now(), usd = {}, secs = {}; let t0 = born, tokens = 0;
const json = (s) => { try { return JSON.parse(s.match(/\{[\s\S]*\}/)[0]); } catch { return null; } };
class End extends Error { constructor(status, how, more = {}) { super(how); Object.assign(this, { status, how, more }); } }
let c = reg.read(id);
const save = (o) => { c = { ...c, ...reg.update(id, { ...o, usd, secs }) }; };
const isOff = (cfg) => cfg.challenge === 'off' && cfg.check === 'off';
const stop = () => (quiet() ? 'quiet window' : c.pid && !alive(c.pid) ? 'session closed' : isOff(config()) ? 'switched off' : null);

async function ask(what, effort, input, roots) {
  const left = T.check - (Date.now() - t0); if (left <= 0) throw new End('error', 'timeout');
  const r = await call({ what, id, effort, sys: prompt(what), input, roots, limit: Math.min(T[what], left), stop });
  usd[what] = (usd[what] || 0) + (r.usd || 0); tokens += r.tokens || 0; secs[what] = Math.round((r.ms || 0) / 100) / 10;
  if (r.owed || r.stopped === 'quiet window') throw new End('owed', r.owed || r.stopped);
  if (r.stopped) throw new End('error', r.stopped); if (r.err) throw new End('error', `${what}: ${r.err}`);
  return r.text;
}

async function judge(cfg) {
  // A decision written in the chat and sent a second later is one decision: the older text is judged first.
  // The reports of several subagents are not: they do not wait for each other. The wait is not on this check's time.
  for (const t = Date.now(); Date.now() - t < T.judge && !stop(); await sleep(T.poll)) if (!reg.all().some((r) => r.session === c.session && r.id !== id && (r.at < c.at || (r.at === c.at && r.id < id)) && !r.decisions && r.status !== 'owed' && !(c.channel === 'report' && r.channel === 'report') && reg.running(r))) break;
  t0 = Date.now();
  const known = reg.known(c);
  const v = json(await ask('judge', 'low', `<known>\n${known.map((k) => `${k.id}: ${k.subject}`).join('\n') || 'none'}\n</known>\n<text>\n${c.text}\n</text>`));
  if (!Array.isArray(v?.decisions)) throw new End('error', 'judge: unreadable answer');
  if (!v.decisions.length) throw new End('none', 'no decision', { text: undefined });
  const answered = reg.answers(c.text).map((a) => a.id), ids = new Set(known.map((k) => k.id));
  const decisions = v.decisions.map((d) => ({ subject: String(d.subject || '').slice(0, 120), known: ids.has(d.known) ? d.known : null, narrowing: d.narrowing === true, to_operator: d.to_operator === true, about: d.about, missing: Array.isArray(d.missing) ? d.missing : [] }));
  if (decisions.length === 1 && !decisions[0].known && answered.length === 1) decisions[0].known = answered[0]; // by its letters
  const how = decisions.map((d) => {
    const k = d.known && reg.read(d.known), state = k ? reg.stateOf(k, cfg.challenge) : 'none';
    const resend = !!k && k.sentback && claim(reg.file(k.id, 'resent')); if (resend) log({ ev: 'resent', id: k.id, by: id, missing: d.missing.length });
    // The text names a look that its own author asked for on the draft, and nothing of it was handed over: nothing to add, or still on its way as a note.
    const drafted = !!k && k.channel === 'draft' && k.session === c.session && !k.handed && new RegExp(`\\b${k.id}\\b`).test(c.text);
    return reg.verdict({ known: d.known, answered, drafted, channel: c.channel, head: c.head, resend, op: c.channel === 'closing' && d.to_operator }, state, cfg);
  });
  const news = how.flatMap((h, i) => (h === 'new' ? [i] : [])), wait = how.findIndex((h) => h === 'hold' || h === 'wait');
  const missing = [...new Set(news.flatMap((i) => decisions[i].missing))].filter((m) => m !== 'ladder' || news.some((i) => decisions[i].narrowing));
  save({ decisions, news, missing, repeat: news.some((i) => decisions[i].known), link: wait < 0 ? null : decisions[wait].known });
  if (!news.length) throw new End('known', c.link ? `waits for ${c.link}` : 'known id');
}

function trigger(cfg) {
  const place = { channel: c.channel, head: c.head }, of = c.news.map((i) => reg.classOf(c.decisions[i], place));
  const cls = ['narrows', 'asks', 'rest'].find((k) => of.includes(k) && cfg.live_classes.includes(k));
  if (cfg.challenge === 'off') throw new End('passed', 'challenge off', { cls: of[0] });
  let sample = !!c.sample; // an owed check comes here again and keeps its place
  if (!cls && !sample) { // S1: the first texts outside the live classes are looked at too, but nobody is told
    for (let n = 1; n <= cfg.sample_rest && !sample; n++) sample = of.includes('rest') && claim(dir('state', 'sample-rest', String(n)), id);
    if (!sample) throw new End('passed', 'not a live class', { cls: of[0] });
  }
  save({ status: 'running', cls: cls || 'rest', sample });
}

async function challenge() {
  const card = projectOf(c.name)?.card || 'No goal card for this project. Take the end goals from the brief.';
  if (!c.brief) save({ brief: await ask('brief', 'low', `<message>\n${c.text}\n</message>`) });
  if (!c.challenge) { const e = await evidence(c.project, c.text); save({ evidence: e }); save({ challenge: await ask('challenge', 'high', `<goal_card>\n${card}\n</goal_card>\n<brief>\n${c.brief}\n</brief>\n<evidence>\nFolders: ${e.folders.join(' · ') || 'none'}\nNamed in the message: ${e.named.join(' · ') || 'none'}\n</evidence>`, e.folders) }); } // kept before the comparison: it is the dear part
  const v = json(await ask('compare', 'low', `<message>\n${c.text}\n</message>\n<challenge>\n${c.challenge}\n</challenge>`));
  if (!Array.isArray(v?.adds)) throw new End('error', 'compare: unreadable answer');
  const points = v.adds.slice(0, 6).map((p) => ({ what: String(p.what || '').slice(0, 300), kind: p.kind, changes: ['pick', 'test'].includes(p.changes) ? p.changes : 'nothing' }));
  throw new End(points.some((p) => p.changes !== 'nothing') ? 'ready' : 'done', c.missing.length ? 'incomplete' : 'complete', { points });
}

if (c && ['new', 'owed'].includes(c.status) && claim(reg.file(id, `run${c.runs}`))) {
  let end; const cfg = config();
  try {
    if (cfg.bad) throw new End('error', cfg.bad);
    if (isOff(cfg)) throw new End('error', 'switched off');
    save({ status: 'judging', checkPid: process.pid, started: Date.now(), runs: c.runs + 1 });
    if (!c.decisions) await judge(cfg);
    trigger(cfg); // also for an owed check: the switches are asked at every start
    await challenge();
  } catch (e) { end = e instanceof End ? e : new End('error', `check: ${String(e?.message || e).slice(0, 160)}`); }
  const now = config(); // the switch may have moved while the check ran
  save({ status: end.status, how: end.how, was: { challenge: now.challenge, check: now.check }, ...end.more });
  if (['none', 'known'].includes(end.status) && !c.link) claim(reg.file(id, 'over'));
  const sum = Object.values(usd).reduce((a, b) => a + b, 0), over = (c.news || []).map((i) => c.decisions[i]);
  log({ ev: 'check', id, session: c.session.slice(0, 8), project: c.project || '', channel: c.channel, head: c.head || '', status: end.status, how: end.how, cls: c.cls, sample: !!c.sample, repeat: !!c.repeat, decisions: over.length, subject: over.map((d) => d.subject).join(' · '), about: over.map((d) => d.about).join(','),
    asked: c.channel === 'closing' ? over.some((d) => d.to_operator) : undefined, missing: c.missing || [], points: (c.points || []).filter((p) => p.changes !== 'nothing').length, usd: Math.round(sum * 10000) / 10000, tokens, secs, took: Math.round((Date.now() - born) / 1000), mode: now.challenge });
  for (let n = 0; n < c.runs; n++) if (n < c.runs - 1) try { fs.unlinkSync(reg.file(id, `run${n}`)); } catch { /* gone */ }
}
