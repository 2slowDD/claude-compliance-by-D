#!/usr/bin/env node
// Rubric gate: has a decision looked at by a second model before it goes out, or right after.
//
// Why: the graded decision rubric was loaded in every session and still not applied; better designs came
// up only when the operator asked. This hook asks instead. It never thinks itself: it picks the text,
// starts hooks/rubric-gate/check.mjs as a process of its own, and hands over what comes back.
//
//   message or question dialog   held until the check is done (at most --hold seconds), sent back at most once
//   chat text                    never held: a note in the running turn, or one wake after it
//   subagent report              its form is checked before it leaves; its decision goes to the controller
//
// It can only deny, block, add a note or say nothing, so it never widens a permission. Every failure
// lets the text out. Switches: ~/.claude/rubric-gate/config.json, read at every event.
import fs from 'node:fs';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { T, holdOf, dir, config, claim, drop, sleep, alive, hash, log, readJson, writeJson, clock, day, sessionName, projectOf, OWN, OWNDIR } from './rubric-gate/common.mjs';
import { quiet, sweep, overdueNote } from './rubric-gate/quiet.mjs';
import * as reg from './rubric-gate/register.mjs';

const REC = /\brecommend|\bI(?:'d| would) (?:go with|pick|choose|take|suggest)|\bmy pick\b|\bI suggest\b|\bbest option\b/i;
const OPT = /\boptions?\b|\balternativ|\bapproach(es)?\b|\b[ABC]\)|\*\*[ABC]\b|\beither\b/i;
const WAKE = /^\s*<task-notification>[\s\S]{0,300}hook feedback/i;

// The wait comes from the settings entry, beside the timeout it has to stay under.
const HOLD = holdOf(process.argv, T.hold);
const answer = (o) => process.stdout.write(JSON.stringify(o));
const say = (ev, o) => answer({ hookSpecificOutput: { hookEventName: ev, ...o } });
const deny = (reason) => say('PreToolUse', { permissionDecision: 'deny', permissionDecisionReason: reason });
const mark = (what, key, v) => writeJson(dir('state', what, key), v ?? { at: Date.now() });

let input, cfg, name = null;
const who = () => (name ??= sessionName(input));
const record = (o) => { const p = projectOf(who()); return { session: input.session_id, name: who(), project: p?.key || '', pid: Number(process.env.CLAUDE_PID) || 0, entry: process.env.CLAUDE_CODE_ENTRYPOINT || '', ...o }; };

// The rows of the running turn, from the end of the transcript.
function turnRows() {
  try {
    const f = input.transcript_path, size = fs.statSync(f).size, from = Math.max(0, size - 4194304), fd = fs.openSync(f, 'r'), b = Buffer.alloc(size - from);
    try { fs.readSync(fd, b, 0, b.length, from); } finally { fs.closeSync(fd); }
    const all = b.toString('utf8').split('\n').flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } });
    const typed = (r) => r.type === 'user' && !r.isSidechain && (typeof r.message?.content === 'string' || r.message?.content?.some?.((x) => x.type === 'text'));
    let i = all.findIndex((r) => r.type === 'user' && r.promptId === input.prompt_id); if (i < 0) i = all.findLastIndex(typed);
    return all.slice(Math.max(0, i)).filter((r) => r.type === 'assistant' && !r.isSidechain);
  } catch { return []; }
}
const texts = (rows) => rows.flatMap((r) => (r.message?.content || []).filter((x) => x.type === 'text' && x.text?.trim()).map((x) => x.text));
const first = (t) => claim(dir('state', 'claims', `${input.session_id.slice(0, 8)}-${hash(t)}`)); // each text once

// After a denial the next message, dialog or report always goes out. One token per denial.
const passKey = () => (input.agent_id ? `${input.session_id}-${input.agent_id}` : input.session_id);
function freePass() { const d = dir('state', 'pass', passKey()); try { for (const f of fs.readdirSync(d)) if (drop(`${d}/${f}`)) return true; } catch { /* none */ } return false; }
const sendBack = (id, own = true) => { if (own) claim(reg.file(id, 'sentback')); claim(dir('state', 'pass', passKey(), id)); };

async function held() {
  let text, head = '', channel = 'message';
  if (input.tool_name === 'SendMessage') { text = String(input.tool_input?.message ?? ''); head = (text.match(/^\s*(DECIDE\?|DECIDED|COUNTER|WAITING)/) || [])[1]; if (!head) return; } else {
    channel = 'dialog'; let rows = [];
    for (const t = Date.now(); Date.now() - t < T.settle; await sleep(50)) { rows = turnRows(); if (rows.some((r) => r.message?.content?.some?.((x) => x.id === input.tool_use_id))) break; }
    const before = texts(rows).slice(-6); before.forEach(first);
    text = [...before, ...(input.tool_input?.questions || []).map((q) => `${q.question}\n${(q.options || []).map((o) => `- ${o.label}: ${o.description || ''}`).join('\n')}`)].join('\n\n');
  }
  reg.recordAnswers(text, input.session_id);
  const free = freePass(), q = quiet(), waits = cfg.challenge === 'attach' || cfg.check === 'send-back';
  const id = reg.create(record({ channel, head, text, to: input.tool_input?.to || '', ...(q ? { status: 'owed', how: 'quiet window' } : {}) }));
  if (q) { log({ ev: 'owed', id }); if (waits && head !== 'DECIDED' && head !== 'COUNTER') say('PreToolUse', { additionalContext: `Decision check ${id}: not challenged yet: quiet window until ${clock(q.until)}. The result comes later as a note.` }); return; }
  reg.start(id); if (!waits) return;
  if (free) { log({ ev: 'limit', id }); return; }
  for (const t = Date.now(); Date.now() - t < HOLD; await sleep(T.poll)) {
    const c = reg.read(id); if (!c) return; if (['new', 'judging'].includes(c.status)) { if (reg.running(c)) continue; return; } // it never started, or it died: nobody waits for it
    const of = c.link ? reg.read(c.link) : c; if (!of) return; const own = of.session === input.session_id;
    if (cfg.challenge === 'attach' && reg.running(of)) continue;
    if (of.status === 'owed' && c === of && cfg.challenge === 'attach' && !c.decisions) return;
    const n = reg.note({ ...of, channel }, cfg, false, own ? '' : of.name || 'another session'); if (!n) return;
    // Another process gave it to the session just now. An answer from another session gets the points too,
    // on a mark of its own: the author's copy stays the author's.
    if (n.points && !(own ? reg.hand(of.id, 'held') : claim(reg.file(of.id, `told-${hash(input.session_id)}`)))) return;
    sendBack(of.id, own); log({ ev: 'sentback', id: of.id, channel, missing: c.missing || [], points: n.points, waited: Math.round((Date.now() - t) / 1000) });
    return deny(n.text);
  }
  log({ ev: 'late', id, waited: Math.round(HOLD / 1000) });
}

async function report() {
  const back = input.hook_event_name === 'PreToolUse', key = `${input.session_id}-${input.agent_id}`;
  if (!back && (input.stop_hook_active || fs.existsSync(dir('state', 'report', key)))) return;
  claim(dir('state', 'report', key));
  const text = String((back ? input.tool_input?.message : input.last_assistant_message) ?? ''); if (!REC.test(text) || !OPT.test(text)) return;
  const free = freePass(), q = quiet(), id = reg.create(record({ channel: 'report', agent: input.agent_type || '', text, ...(q ? { status: 'owed', how: 'quiet window' } : {}) }));
  if (q) { log({ ev: 'owed', id }); return; }
  reg.start(id); if (free || cfg.check !== 'send-back') return;
  for (const t = Date.now(); Date.now() - t < T.report; await sleep(T.poll)) {
    const c = reg.read(id); if (!c) return; if (['new', 'judging'].includes(c.status)) { if (reg.running(c)) continue; return; }
    if (!c.missing?.length) return;
    const n = reg.note({ ...c, channel: 'message', sub: true }, { ...cfg, challenge: 'record' }); sendBack(id); log({ ev: 'sentback', id, channel: 'report', missing: c.missing, points: 0, waited: Math.round((Date.now() - t) / 1000) });
    return back ? deny(n.text) : answer({ decision: 'block', reason: n.text });
  }
  log({ ev: 'late', id, waited: Math.round(T.report / 1000) });
}

function chat(text, channel) {
  reg.recordAnswers(text, input.session_id); if (!REC.test(text) || !OPT.test(text) || !first(text)) return;
  const q = quiet(), id = reg.create(record({ channel, text, ...(q ? { status: 'owed', how: 'quiet window' } : {}) })); if (q) log({ ev: 'owed', id }); else reg.start(id);
}
const over = () => readJson(dir('state', 'ended', input.session_id))?.prompt === input.prompt_id; // the Stop event marks the end
const token = () => !readJson(dir('state', 'turn', input.session_id))?.woken && claim(dir('state', 'wake', `${input.session_id}-${input.prompt_id || 'none'}`));
// Everything that is ready, once. In a background event the text goes to stderr with exit code 2: the
// program shows it in the running turn, or wakes the session when the turn is over.
function deliver(how) {
  const ready = reg.readyFor(input.session_id, cfg); if (!ready.length) return false;
  if (over()) { if (!token()) return false; how = 'woken'; } else mark('noted', input.session_id);
  const got = ready.filter((r) => reg.hand(r.id, how)); if (!got.length) return false;
  process.stderr.write(got.map((r) => reg.note(r, cfg, true).text).join('\n\n')); process.exitCode = 2; return true;
}
function toolRound() {
  if (input.agent_id) return;
  for (const t of texts(turnRows())) chat(t, 'mid');
  const n = overdueNote(input.session_id, who()); if (n && !over()) { process.stderr.write(n); process.exitCode = 2; return; }
  if (cfg.challenge === 'attach' || cfg.check === 'send-back') deliver('note');
}
async function turnEnd() {
  if (input.agent_id) return;
  mark('ended', input.session_id, { prompt: input.prompt_id });
  const last = String(input.last_assistant_message ?? ''); chat(last, 'closing'); for (const t of texts(turnRows())) if (hash(t) !== hash(last)) chat(t, 'mid');
  if (input.stop_hook_active || (cfg.challenge !== 'attach' && cfg.check !== 'send-back') || process.env.CLAUDE_CODE_ENTRYPOINT === 'sdk-cli') return;
  // A note given in the last seconds may have reached the program after the turn: then it is the wake.
  if (Date.now() - (readJson(dir('state', 'noted', input.session_id))?.at || 0) < T.spent) { token(); return; }
  if (!claim(dir('state', 'waiter', `${input.session_id}-${input.prompt_id || 'none'}`), process.pid)) return;
  for (const t = Date.now(); Date.now() - t < T.waiter; await sleep(Math.min(500, T.poll * 2))) {
    const now = readJson(dir('state', 'turn', input.session_id)); if (now && now.prompt !== input.prompt_id) return;
    if (process.env.CLAUDE_PID && !alive(process.env.CLAUDE_PID)) return;
    if (reg.openFor(input.session_id).length) continue;
    deliver('woken'); return;
  }
}
async function newPrompt() {
  const woken = WAKE.test(String(input.prompt || '')); mark('turn', input.session_id, { prompt: input.prompt_id, woken, at: Date.now() }); if (woken) return;
  try { fs.mkdirSync(dir('state'), OWNDIR); fs.appendFileSync(dir('state', `prompts-${day()}.txt`), '.', OWN); sweep(); reg.startPrune(); const late = new Date().getHours() >= 19; if ([late && 'evening', 'morning'].filter((x) => x && claim(dir('state', 'counted', `${day()}-${x}`))).length) spawn(process.execPath, [fileURLToPath(new URL('./rubric-gate/share.mjs', import.meta.url)), late ? 'evening' : 'closed'], { detached: true, stdio: 'ignore', windowsHide: true }).unref(); } catch { /* housekeeping */ }
  const parts = [];
  if (!cfg.bad) { parts.push(overdueNote(input.session_id, who())); for (const r of reg.readyFor(input.session_id, cfg)) if (reg.hand(r.id, 'next prompt')) parts.push(reg.note(r, cfg, true).text); }
  if (cfg.stopped) parts.push(await import('./rubric-gate/scorecard.mjs').then((m) => m.stopNote(cfg), () => ''));
  if (cfg.bad || cfg.scorecard === 'on') parts.push(await import('./rubric-gate/scorecard.mjs').then((m) => m.scorecardNote(), () => ''));
  const t = parts.filter(Boolean).join('\n\n'); if (t) say('UserPromptSubmit', { additionalContext: t });
}

try {
  if (!process.env.RUBRIC_GATE_CHILD) {
    input = JSON.parse(fs.readFileSync(0, 'utf8')); cfg = config(); const ev = input.hook_event_name; input.session_id = String(input.session_id || 'unknown');
    if (cfg.bad && claim(dir('state', 'config-bad', `${day()}-${new Date().getHours()}`))) log({ ev: 'config', why: cfg.bad });
    if (ev === 'UserPromptSubmit') await newPrompt();
    else if (!cfg.bad && !(cfg.challenge === 'off' && cfg.check === 'off')) {
      if (ev === 'PreToolUse' && input.tool_name === 'SubagentHandback') await report();
      else if (ev === 'SubagentStop') await report();
      else if (ev === 'PreToolUse' && ['SendMessage', 'AskUserQuestion'].includes(input.tool_name)) { if (!input.agent_id) await held(); }
      else if (ev === 'PostToolBatch') toolRound();
      else if (ev === 'Stop') await turnEnd();
      if (['PostToolBatch', 'PreToolUse', 'SubagentStop'].includes(ev)) reg.startOwed();
    }
  }
} catch (e) { if (input) log({ ev: 'hook error', event: input.hook_event_name, why: String(e?.message || e).slice(0, 200) }); process.exitCode = 0; }
