import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { scratch, run, until, sleep, HOOKS } from './kit.mjs';

const s = scratch(); test.after(() => s.end()); Object.assign(process.env, s.env());
const r = await import(pathToFileURL(path.join(HOOKS, 'rubric-gate/register.mjs')));
const D = (o) => ({ subject: 'cache groups', known: null, narrowing: false, to_operator: false, about: 'product', missing: [], ...o });
const P = { adds: [{ what: 'POINT-1 repeat the pass', kind: 'design', changes: 'pick' }] };
const TEXT = 'I recommend option A, the other approach is slower.';
let n = 0; const sid = () => `sess${++n}-0000`;
const reset = (cfg = {}, say = {}) => { for (const d of ['gate/register', 'fake', 'gate/state']) { fs.rmSync(s.at(d), { recursive: true, force: true, maxRetries: 9, retryDelay: 60 }); fs.mkdirSync(s.at(d)); } fs.rmSync(s.at('gate/log.jsonl'), { force: true }); s.cfg({ scorecard: 'off', ...cfg }); s.say({ judge: { decisions: [D({ missing: ['end_goal'] })] }, compare: P, ...say }); };
const hook = (o, env) => run('rubric-gate.mjs', { transcript_path: s.at('t.jsonl'), cwd: s.at('home'), permission_mode: 'auto', prompt_id: 'p1', ...o }, s.env(env));
const send = (session_id, message, o = {}, env) => hook({ session_id, hook_event_name: 'PreToolUse', tool_name: 'SendMessage', tool_input: { to: 'prime', message }, tool_use_id: 'u1', ...o }, env);
const prompt = (session_id, prompt_id, text = 'go on') => hook({ session_id, hook_event_name: 'UserPromptSubmit', prompt: text, prompt_id });
const stop = (session_id, last, o = {}, env) => hook({ session_id, hook_event_name: 'Stop', last_assistant_message: last, stop_hook_active: false, ...o }, env);
const round = (session_id, o = {}) => hook({ session_id, hook_event_name: 'PostToolBatch', tool_calls: [], ...o });
const say = (...t) => s.transcript([{ type: 'user', promptId: 'p1', message: { content: 'hi' } }, ...t.map((x, i) => ({ type: 'assistant', message: { id: `m${i}`, content: [{ type: 'text', text: x }] } }))]);
const why = (x) => x.json?.hookSpecificOutput?.permissionDecisionReason || '';
const quiet = () => until(() => !r.all().some((x) => ['new', 'judging', 'running'].includes(x.status)));

test('an incomplete DECIDE? is held once with parts, points and id; the second version goes out', async () => {
  reset(); say(); const a = sid(), x = await send(a, 'DECIDE? A or B'); assert.equal(x.json.hookSpecificOutput.permissionDecision, 'deny'); for (const w of ['end goal', 'POINT-1', 'Challenge G-', 'Send it again', '**Rubric gate G-', 'at the end of the message too']) assert.ok(why(x).includes(w), w);
  const id = why(x).match(/G-\w{4}/)[0]; s.say({ judge: { decisions: [D({ known: id })] } }); const y = await send(a, `DECIDE? A, goal g\nChallenge ${id}: adopted`); assert.equal(y.out, ''); assert.equal(y.code, 0); await quiet(); assert.equal(s.asked('challenge'), 1); assert.equal(r.read(id).answer.kind, 'adopted');
});
test('complete and nothing to add: out untouched; record: out at once, counted', async () => {
  reset({}, { judge: { decisions: [D()] }, compare: { adds: [] } }); const x = await send(sid(), 'DECIDE? A'); assert.equal(x.out, '');
  reset({ challenge: 'record', check: 'record' }, { ms: { judge: 1500 } }); const y = await send(sid(), 'DECIDE? A'); assert.equal(y.out, ''); assert.ok(y.ms < 1200, String(y.ms)); await until(() => s.log().some((l) => l.ev === 'check')); assert.equal(s.log().find((l) => l.ev === 'check').status, 'ready');
});
test('send-back alone waits for the judge only and names no points', async () => { reset({ challenge: 'record' }, { ms: { challenge: 2500 } }); const x = await send(sid(), 'DECIDE? A'); assert.match(why(x), /end goal/); assert.ok(!why(x).includes('POINT-1')); assert.ok(x.ms < 2400, String(x.ms)); });
test('messages without the first word, from a subagent, or in a model call of the gate are not looked at', async () => { reset(); await send(sid(), 'hello, I recommend option A'); await send(sid(), 'DECIDE? A', { agent_id: 'ag' }); await send(sid(), 'DECIDE? A', {}, { RUBRIC_GATE_CHILD: '1' }); await sleep(150); assert.equal(r.all().length, 0); });
test('never held twice in a row: an author who fixes nothing, across channels, and the new decision still gets its result', async () => {
  reset(); const a = sid(); say(); assert.ok(why(await send(a, 'DECIDE? one'))); s.say({ judge: { decisions: [D({ subject: 'two', missing: ['end_goal'] })] } });
  const y = await hook({ session_id: a, hook_event_name: 'PreToolUse', tool_name: 'AskUserQuestion', tool_use_id: 'u2', tool_input: { questions: [{ question: 'Which?', options: [{ label: 'A', description: 'a' }] }] } }); assert.equal(y.out, '');
  await quiet(); const z = await round(a); assert.equal(z.code, 2); assert.match(z.err, /POINT-1/); assert.match(z.err, /addendum only/);
});
test('two denials, two free passes', async () => { reset(); const a = sid(); const x = await Promise.all([send(a, 'DECIDE? one'), send(a, 'DECIDE? two', { tool_use_id: 'u2' })]); assert.ok(x.every((y) => why(y))); const y = [await send(a, 'DECIDE? one b'), await send(a, 'DECIDE? two b')]; assert.ok(y.every((z) => z.out === '')); });
test('a dialog is judged with the text before it', async () => {
  reset(); const a = sid(); s.transcript([{ type: 'user', promptId: 'p1', message: { content: 'hi' } }, { type: 'assistant', message: { content: [{ type: 'text', text: 'BEFORE the dialog' }, { type: 'tool_use', id: 'u9', name: 'AskUserQuestion', input: {} }] } }]);
  const x = await hook({ session_id: a, hook_event_name: 'PreToolUse', tool_name: 'AskUserQuestion', tool_use_id: 'u9', tool_input: { questions: [{ question: 'Which way?', options: [{ label: 'A', description: 'first' }, { label: 'B', description: 'second' }] }] } }); assert.ok(why(x));
  const k = fs.readdirSync(s.at('fake')).find((f) => f.startsWith('call-judge')), t = JSON.parse(fs.readFileSync(s.at('fake', k), 'utf8')).input; for (const w of ['BEFORE the dialog', 'Which way?', 'A: first', 'B: second']) assert.ok(t.includes(w), w);
});
test('a held message waits for the running check of the same decision, and a ready result holds it once', async () => {
  reset({}, { judge: { decisions: [D({ narrowing: true })] }, ms: { challenge: 1200 } }); const a = sid(); say(TEXT); await round(a); await until(() => r.all().some((x) => x.status === 'running')); const id = r.all()[0].id;
  s.say({ judge: { rules: [['WAITING', { decisions: [D({ known: id })] }]], else: { decisions: [] } } }); const x = await send(a, 'WAITING the same'); assert.match(why(x), new RegExp(`${id}[\\s\\S]*POINT-1`)); assert.equal(s.asked('challenge'), 1); assert.equal((await round(a)).code, 0);
});
test('the wait has an end: the message goes out, the result comes as a note', async () => { reset({}, { ms: { challenge: 2000 } }); const a = sid(), x = await run('rubric-gate.mjs', { session_id: a, prompt_id: 'p1', transcript_path: s.at('t.jsonl'), hook_event_name: 'PreToolUse', tool_name: 'SendMessage', tool_use_id: 'u', tool_input: { to: 'prime', message: 'DECIDE? A' } }, { ...s.env(), RUBRIC_GATE_T: JSON.stringify({ ...JSON.parse(s.env().RUBRIC_GATE_T), hold: 900 }) }); assert.equal(x.out, ''); assert.ok(s.log().some((l) => l.ev === 'late')); await quiet(); assert.match((await round(a)).err, /POINT-1/); });
test('the wait travels with the hook entry: with --hold a slow look is waited for, without it or with a broken value the built-in wait ends first', async () => {
  const go = async (args) => { reset({}, { ms: { challenge: 2000 } }); const t = JSON.parse(s.env().RUBRIC_GATE_T); const x = await run('rubric-gate.mjs', { session_id: sid(), prompt_id: 'p1', transcript_path: s.at('t.jsonl'), hook_event_name: 'PreToolUse', tool_name: 'SendMessage', tool_use_id: 'u', tool_input: { to: 'prime', message: 'DECIDE? A' } }, { ...s.env(), RUBRIC_GATE_T: JSON.stringify({ ...t, hold: 900 }) }, args); await quiet(); return [x.out.includes('POINT-1'), s.log().some((l) => l.ev === 'late')]; };
  assert.deepEqual(await go(['--hold', '8']), [true, false]); assert.deepEqual(await go([]), [false, true]); assert.deepEqual(await go(['--hold', 'x']), [false, true]);
});
test('the real times: a draft waits 4 minutes, an entry without --hold 3, and the second model keeps its 200 s', async () => {
  const e = { ...process.env }; delete e.RUBRIC_GATE_T; const o = spawnSync(process.execPath, ['--input-type=module', '-e', `import { T } from ${JSON.stringify(pathToFileURL(path.join(HOOKS, 'rubric-gate/common.mjs')).href)}; console.log(JSON.stringify([T.look, T.hold, T.challenge, T.check]))`], { env: e, encoding: 'utf8' });
  assert.deepEqual(JSON.parse(o.stdout), [240000, 180000, 200000, 300000]);
});
test('mid-turn: the round never waits, a later round gives the note once; without filter words nothing starts', async () => {
  reset({}, { judge: { decisions: [D({ narrowing: true })] }, ms: { challenge: 700 } }); const a = sid(); say(TEXT, 'just a report'); const x = await round(a); assert.equal(x.code, 0); assert.ok(x.ms < 1500); assert.equal(r.all().length, 1); await round(a); assert.equal(r.all().length, 1); await quiet();
  const y = await round(a); assert.equal(y.code, 2); assert.match(y.err, /POINT-1/); assert.equal((await round(a)).code, 0); assert.equal((await round(a, { agent_id: 'ag' })).code, 0);
});
test('end of a turn: woken once with everything, not again in the woken turn', async () => {
  reset({}, { judge: { decisions: [D({ narrowing: true })] }, ms: { challenge: 600 } }); const a = sid(); say(); await prompt(a, 'p1'); const x = await stop(a, TEXT); assert.equal(x.code, 2); assert.match(x.err, /POINT-1/);
  await prompt(a, 'p1w', '<task-notification>\n<summary>Stop hook feedback</summary>\n</task-notification>'); const y = await stop(a, `${TEXT} again`, { prompt_id: 'p1w', stop_hook_active: true }); assert.equal(y.code, 0); await quiet(); assert.equal((await round(a, { prompt_id: 'p1w' })).code, 0);
  assert.match((await prompt(a, 'p2')).json.hookSpecificOutput.additionalContext, /POINT-1/);
});
test('woken turn: each of the two marks alone is enough to stay silent', async () => {
  for (const [text, flag] of [['<task-notification>\n<summary>Stop hook feedback</summary>\n</task-notification>', false], ['another wording of the wake', true]]) {
    reset({}, { judge: { decisions: [D({ narrowing: true })] } }); const a = sid(); say(); await prompt(a, 'p1w', text); assert.equal((await stop(a, TEXT, { prompt_id: 'p1w', stop_hook_active: flag })).code, 0, String(flag)); await quiet(); }
});
test('one wake per turn: a result that comes after the wake waits for the next prompt', async () => {
  reset({}, { judge: { decisions: [D({ narrowing: true })] } }); const a = sid(); say(); await prompt(a, 'p1'); assert.equal((await stop(a, TEXT)).code, 2); say(`${TEXT} second`); await round(a); await quiet(); assert.equal((await round(a)).code, 0); assert.match((await prompt(a, 'p2')).json.hookSpecificOutput.additionalContext, /POINT-1/);
});
test('a note given just before the end counts as the wake', async () => {
  reset({}, { judge: { decisions: [D({ narrowing: true })] } }); const a = sid(), slow = { RUBRIC_GATE_T: JSON.stringify({ ...JSON.parse(s.env().RUBRIC_GATE_T), spent: 6000 }) }; say(TEXT); await prompt(a, 'p1'); await round(a); await quiet(); assert.equal((await round(a)).code, 2); assert.equal((await stop(a, `${TEXT} more`, {}, slow)).code, 0); await quiet(); assert.equal((await round(a)).code, 0);
});
test('a tool round that ends in the same second takes the wake with it', async () => { reset({}, { judge: { decisions: [D({ narrowing: true })] } }); const a = sid(); say(TEXT); await prompt(a, 'p1'); await round(a); await quiet(); const got = await Promise.all([stop(a, 'done'), round(a)]); await sleep(50); assert.equal(got.filter((x) => x.code === 2).length, 1); });
test('a new prompt ends the waiting process, and what it waited for goes to the new turn', async () => {
  reset({}, { judge: { decisions: [D({ narrowing: true })] }, ms: { challenge: 1500 } }); const a = sid(); say(); await prompt(a, 'p1'); const w = stop(a, TEXT); await until(() => r.all().some((x) => x.status === 'running')); await prompt(a, 'p2'); const x = await w; assert.equal(x.code, 0); assert.equal(x.err, '');
  const y = await stop(a, 'nothing here', { prompt_id: 'p2' }); assert.equal(y.code, 2); assert.match(y.err, /POINT-1/);
});
test('no waiting process in record, in a script run, or when the program is gone', async () => {
  reset({ challenge: 'record', check: 'record' }, { judge: { decisions: [D({ narrowing: true })] }, ms: { challenge: 2000 } }); assert.ok((await stop(sid(), TEXT)).ms < 1500); reset({}, { judge: { decisions: [D({ narrowing: true })] }, ms: { challenge: 2000 } }); assert.ok((await stop(sid(), TEXT, {}, { CLAUDE_CODE_ENTRYPOINT: 'sdk-cli' })).ms < 1500);
  const p = spawn(process.execPath, ['-e', 'setTimeout(()=>{},900)'], { windowsHide: true }); reset({}, { judge: { decisions: [D({ narrowing: true })] }, ms: { challenge: 6000 } }); const x = await stop(sid(), TEXT, {}, { CLAUDE_PID: String(p.pid) }); assert.equal(x.code, 0); assert.ok(x.ms < 3000, String(x.ms)); await quiet(); assert.equal(r.all()[0].how, 'session closed');
  reset(); const b = sid(), id = r.create({ session: b, name: '', project: '', channel: 'mid', text: 't' }); r.update(id, { status: 'running', checkPid: process.pid }); const y = await stop(b, 'done', {}, { CLAUDE_PID: '999999' }); assert.equal(y.code, 0); assert.ok(y.ms < 3000, String(y.ms));
});
test('a report: sent back once at the hand-back, not again at SubagentStop; without the hand-back at SubagentStop; the controller gets the points', async () => {
  reset({}, { judge: { decisions: [D({ narrowing: true, missing: ['per_option'] })] } }); const a = sid(), back = (m) => hook({ session_id: a, agent_id: 'ag1', agent_type: 'general-purpose', hook_event_name: 'PreToolUse', tool_name: 'SubagentHandback', tool_input: { message: m }, tool_use_id: 'h' }), end = (o) => hook({ session_id: a, agent_id: 'ag1', agent_type: 'general-purpose', hook_event_name: 'SubagentStop', last_assistant_message: TEXT, stop_hook_active: false, ...o });
  const x = await back(TEXT); assert.match(why(x), /each option delivers/); assert.ok(!why(x).includes('POINT-1') && !why(x).includes('Rubric gate G-')); assert.equal((await back(`${TEXT} better`)).out, ''); assert.equal((await end({})).out, ''); await quiet(); assert.match((await round(a)).err, /subagent's report[\s\S]*POINT-1[\s\S]*Rubric gate G-/);
  reset({}, { judge: { decisions: [D({ narrowing: true, missing: ['per_option'] })] } }); const y = await end({ agent_id: 'ag2' }); assert.equal(y.json.decision, 'block'); assert.equal((await end({ agent_id: 'ag2', stop_hook_active: true })).out, '');
});
test('quiet window: the message goes out at once with a note, the check is owed', async () => {
  reset(); const now = Date.now(); fs.writeFileSync(s.at('gate/state/quiet.json'), JSON.stringify({ windows: [{ start: now - 1000, end: now + 600000, setAt: now, run: 'lane', who: 'x' }] })); const x = await send(sid(), 'DECIDE? A'); assert.match(x.json.hookSpecificOutput.additionalContext, /not challenged yet: quiet window until \d\d:\d\d/); assert.equal(x.json.hookSpecificOutput.permissionDecision, undefined); assert.equal(r.all()[0].status, 'owed'); assert.equal(s.asked('judge'), 0);
  fs.rmSync(s.at('gate/state/quiet.json')); await round(sid()); await until(() => r.all()[0].status === 'ready'); assert.equal(r.all()[0].status, 'ready');
});
test('switches: off and a broken file stop every model call at the next event', async () => { reset({ challenge: 'off', check: 'off' }); await send(sid(), 'DECIDE? A'); fs.writeFileSync(s.at('gate/config.json'), '{'); const x = await send(sid(), 'DECIDE? A'); assert.equal(x.out, ''); assert.equal(x.code, 0); await sleep(150); assert.equal(r.all().length, 0); assert.ok(s.log().some((l) => l.ev === 'config')); });
test('broken inputs: nothing on stdin, no transcript, half a line, an unknown event', async () => {
  reset(); for (const i of ['', '{', { hook_event_name: 'Stop', session_id: 'x' }, { hook_event_name: 'PostToolBatch', session_id: 'x', transcript_path: s.at('gone.jsonl') }, { hook_event_name: 'Other' }]) { const x = await run('rubric-gate.mjs', i, s.env()); assert.equal(x.code, 0); assert.equal(x.out, ''); }
  fs.writeFileSync(s.at('t.jsonl'), '{"type":"assistant","message":{"content":[{"type":"te'); assert.equal((await round(sid())).code, 0);
});
test('every failure lets the message out', async () => { for (const [cfg, o, env] of [[{}, { judge: 'CRASH' }], [{}, { challenge: 'CRASH', judge: { decisions: [D()] } }], [{}, {}, { CLAUDE_CODE_EXECPATH: s.at('no.exe'), PATH: '' }]]) { reset(cfg, o); const x = await send(sid(), 'DECIDE? A', {}, env); assert.equal(x.out, '', JSON.stringify(o)); await quiet(); assert.ok(s.log().some((l) => l.ev === 'check' && /error|passed/.test(l.status))); } });
test('the source never answers allow', () => { for (const f of [path.join(HOOKS, 'rubric-gate.mjs'), path.join(HOOKS, 'rubric-gate/register.mjs')]) assert.ok(!/['"`]allow['"`]/.test(fs.readFileSync(f, 'utf8')), f); });
