// What the independent review of the branch found: each order of events that went wrong, once.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { scratch, run, until, sleep, HOOKS } from './kit.mjs';

const s = scratch(); test.after(() => s.end()); Object.assign(process.env, s.env());
const load = (f) => import(pathToFileURL(path.join(HOOKS, f)));
const r = await load('rubric-gate/register.mjs'), c = await load('rubric-gate/common.mjs'), m = await load('rubric-gate/model.mjs'), sc = await load('rubric-gate/scorecard.mjs');
const D = (o) => ({ subject: 'cache groups', known: null, narrowing: false, to_operator: false, about: 'product', missing: [], ...o });
const P = { adds: [{ what: 'POINT-1 repeat the pass', kind: 'design', changes: 'pick' }] }, TEXT = 'I recommend option A, the other approach is slower.';
let n = 0; const sid = () => `rev${++n}-0000`;
const reset = (cfg = {}, say = {}) => { for (const d of ['gate/register', 'fake', 'gate/state']) { fs.rmSync(s.at(d), { recursive: true, force: true, maxRetries: 9, retryDelay: 60 }); fs.mkdirSync(s.at(d)); } fs.rmSync(s.at('gate/log.jsonl'), { force: true }); s.cfg({ scorecard: 'off', ...cfg }); s.transcript([{ type: 'user', promptId: 'p1', message: { content: 'hi' } }]); s.say({ judge: { decisions: [D()] }, compare: P, ms: {}, ...say }); };
const hook = (o, env) => run('rubric-gate.mjs', { transcript_path: s.at('t.jsonl'), cwd: s.at('home'), permission_mode: 'auto', prompt_id: 'p1', ...o }, s.env(env));
const send = (session_id, message, env) => hook({ session_id, hook_event_name: 'PreToolUse', tool_name: 'SendMessage', tool_input: { to: 'prime', message }, tool_use_id: 'u1' }, env), round = (session_id) => hook({ session_id, hook_event_name: 'PostToolBatch', tool_calls: [] });
const say = (...t) => s.transcript([{ type: 'user', promptId: 'p1', message: { content: 'hi' } }, ...t.map((x, i) => ({ type: 'assistant', message: { id: `m${i}`, content: [{ type: 'text', text: x }] } }))]);
const why = (x) => x.json?.hookSpecificOutput?.permissionDecisionReason || '', calm = () => until(() => !r.all().some((x) => ['new', 'judging', 'running'].includes(x.status)), 14000);
const window = (ms = 600000) => fs.writeFileSync(s.at('gate/state/quiet.json'), JSON.stringify({ windows: [{ start: Date.now() - 1000, end: Date.now() + ms, setAt: Date.now(), run: 'lane', who: 'x' }] }));
const done = () => run('rubric-gate/quiet.mjs', '', s.env(), ['done']), make = (o, x = {}) => { const id = r.create({ session: 's1', name: '', project: '', pid: process.pid, channel: 'message', head: 'DECIDE?', text: 'DECIDE? A or B', ...o }); if (Object.keys(x).length) r.update(id, x); return id; };

test('files and values that hold a password are closed', () => {
  for (const f of ['redis-vars.json', 'cw.env', 'wp-config.php', '.npmrc', 'auth.json', 'x.p12', 'x.ppk', 'db-password.txt']) assert.ok(m.DENY.some((d) => new RegExp(`^${d.replace(/^Read\(\/\/\*\*\/|\)$/g, '').replace(/[.]/g, '\\.').replaceAll('*', '.*')}$`, 'i').test(f)), f);
  const v = 'pQ7xKd2mZr9TfLw4BvYc8NhGs3JtEa6U'; for (const t of [`REDIS_PASSWORD=${v}`, `"REDISPASSWORD": "${v.toLowerCase()}"`, `redis://default:${v}@host.example:6379`, `the value is ${v}, as stored`]) assert.notEqual(m.clean(t), t);
  for (const t of ['the password field: required on 2 forms', 'https://example.com/a:b/c@2x.png', 'dropSelfInflictedLoadErrorsForDelay2ndPass', 'src/analysis/verifier-runner-sweep-2026-12-29.test.js', '86e19e98a1b2c3d4e5f60718293a4b5c6d7e8f90', 'NOTE_2_ABOUT_THE_REDIS_password_in_logs']) assert.equal(m.clean(t), t);
});
test('an owed check that starts again meets the switches', async () => {
  reset({ challenge: 'off' }); const x = { status: 'owed', runs: 1, decisions: [D()], news: [0], missing: [], cls: 'asks' }; const a = make({}, x), b = make({}, x); window(); await done(); await until(() => r.read(a).status !== 'owed' && r.read(b).status !== 'owed'); await calm(); assert.equal(s.asked('challenge'), 0); assert.equal(r.read(a).how, 'challenge off');
  reset({ challenge: 'off', check: 'off' }); make({ status: 'owed' }); make({}, x); window(); await done(); await sleep(900); for (const w of ['judge', 'brief', 'challenge']) assert.equal(s.asked(w), 0, w);
  reset({ challenge: 'record' }); const k = make({}, { ...x, cls: 'rest', sample: true }); r.start(k); await until(() => ['ready', 'done'].includes(r.read(k).status)); assert.equal(s.asked('challenge'), 1);
});
test('a challenge that is paid for is kept when the comparison is cut off', async () => {
  reset({}, { ms: { compare: 3000 } }); const id = make({}); r.start(id); await until(() => s.asked('compare')); window(); await until(() => r.read(id).status === 'owed'); assert.ok(r.read(id).challenge); s.say({ ms: {} }); await done(); await until(() => r.read(id).status === 'ready'); assert.equal(s.asked('challenge'), 1);
});
test('a call that is ended is booked by its time', async () => {
  reset({}, { ms: { challenge: 9000 } }); const id = make({}), env = { RUBRIC_GATE_T: JSON.stringify({ ...JSON.parse(s.env().RUBRIC_GATE_T), challenge: 1500 }) }; const before = c.spent(); await run('rubric-gate/check.mjs', '', s.env(env), [id]); assert.match(r.read(id).how, /timeout/); assert.ok(r.read(id).usd.challenge >= 0.015, JSON.stringify(r.read(id).usd)); assert.ok(c.spent() - before > 0.21, String(c.spent() - before));
});
test('one decision in chat and then in a message is challenged once, also in record', async () => {
  for (const cfg of [{ challenge: 'record', check: 'record' }, {}]) {
    reset(cfg, { judge: { rules: [['<known>\nnone', { decisions: [D({ narrowing: true })] }]], else: { decisions: [D({ narrowing: true })] } }, ms: { judge: 700 } }); const a = sid(); say(TEXT);
    const x = send(a, `DECIDE? ${TEXT}`); await (cfg.check ? x : until(() => r.all().length)); const first = r.all()[0].id; s.say({ judge: { rules: [['DECIDE?', { decisions: [D({ narrowing: true })] }]], else: { decisions: [D({ narrowing: true, known: first })] } } });
    await round(a); await x; await calm(); assert.equal(s.asked('challenge'), 1, JSON.stringify(cfg)); }
});
test('points are handed over when a window began while the message was held for its form', async () => {
  reset({}, { judge: { decisions: [D({ missing: ['end_goal'] })] }, ms: { challenge: 2500 } }); const a = sid(), x = send(a, 'DECIDE? A'); await until(() => s.asked('challenge')); window(); const y = await x; assert.match(why(y), /end goal/); assert.ok(!why(y).includes('POINT-1')); s.say({ ms: {} }); await done(); await until(() => r.all()[0].status === 'ready'); const z = await round(a); assert.equal(z.code, 2); assert.match(z.err, /POINT-1/); assert.ok(!/Missing/.test(z.err)); assert.equal((await round(a)).code, 0);
});
test('results of the trial are not poured out when a switch is turned on', async () => {
  reset({ challenge: 'record', check: 'record' }, { judge: { decisions: [D({ missing: ['end_goal'] })] }, compare: { adds: [] } }); const a = sid(); await send(a, 'DECIDE? A'); await calm(); s.say({ compare: P, judge: { decisions: [D({ subject: 'b', missing: ['end_goal'] })] } }); await send(a, 'DECIDE? B'); await calm();
  for (const cfg of [{ challenge: 'record' }, { check: 'record' }, {}]) { s.cfg({ scorecard: 'off', ...cfg }); assert.equal((await round(a)).code, 0, JSON.stringify(cfg)); }
});
test('send-back alone: a chat decision gets its form note, with points or without', async () => {
  for (const compare of [P, { adds: [] }]) { reset({ challenge: 'record' }, { judge: { decisions: [D({ narrowing: true, missing: ['end_goal'] })] }, compare }); const a = sid(); say(TEXT); await round(a); await calm(); const x = await round(a); assert.equal(x.code, 2); assert.match(x.err, /end goal/); assert.ok(!x.err.includes('POINT-1')); }
});
test('a check that cannot start or dies holds nobody for the whole time, and the scorecard says it', async () => {
  reset({}, { ms: { judge: 3500 } }); const x = send(sid(), 'DECIDE? A'); await until(() => r.all()[0]?.checkPid); process.kill(r.all()[0].checkPid); const y = await x; assert.equal(y.out, ''); assert.ok(y.ms < 4500, String(y.ms));
  const out = await run('rubric-gate/scorecard.mjs', '', s.env(), [c.day()]); assert.match(out.out, /NOT WORKING since \d\d:\d\d: 1 of 1 checks failed/);
});
test('the answer of another session gets the points and leaves the author theirs', async () => {
  reset({}, { ms: { challenge: 2500 } }); s.transcript([{ type: 'custom-title', customTitle: 'X1 lane' }, { type: 'user', promptId: 'p1', message: { content: 'hi' } }]); const a = sid(), b = sid(), short = { RUBRIC_GATE_T: JSON.stringify({ ...JSON.parse(s.env().RUBRIC_GATE_T), hold: 900 }) }; assert.equal((await send(a, 'DECIDE? A', short)).out, ''); const id = r.all()[0].id; s.say({ judge: { decisions: [D({ known: id })] } });
  const x = await send(b, 'DECIDED A'); assert.match(why(x), /POINT-1/); assert.ok(!/on your decision/.test(why(x))); assert.equal((await send(b, 'DECIDED A, seen')).out, ''); assert.equal((await send(b, 'DECIDED A, third')).out, ''); const y = await round(a); assert.equal(y.code, 2); assert.match(y.err, /your decision[\s\S]*POINT-1/);
});
test('one word switches every model call off', async () => { reset({ gate: 'off' }); assert.equal((await send(sid(), 'DECIDE? A')).out, ''); await sleep(200); assert.equal(r.all().length, 0); });
test('a process number that Windows gave away again heals by age', () => {
  reset(); const old = Date.now() - 20 * 3600000; fs.mkdirSync(s.at('gate/state/calls'), { recursive: true }); fs.writeFileSync(s.at('gate/state/calls/1.json'), JSON.stringify({ pid: process.pid, child: process.pid, at: old })); assert.equal(c.calls().length, 0);
  const id = make({ at: old }, { status: 'running', checkPid: process.pid, started: old }); assert.equal(r.stateOf(r.read(id), 'attach'), 'failed'); const young = make({ at: old }, { status: 'running', checkPid: process.pid, started: Date.now() }); assert.equal(r.stateOf(r.read(young), 'attach'), 'running');
});
test('a card with a broken pattern harms only itself', async () => {
  reset(); fs.writeFileSync(s.at('cards/A0.md'), '<!-- match: ^(broken -->\nx\n'); try { assert.equal(c.projectOf('X1 lane').key, 'X1'); fs.writeFileSync(s.at('t.jsonl'), JSON.stringify({ type: 'custom-title', customTitle: 'X1 lane' }) + '\n'); const x = await run('goal-card.mjs', { session_id: 'k', hook_event_name: 'SubagentStart', transcript_path: s.at('t.jsonl') }, s.env()); assert.match(x.out, /every page works[\s\S]*THE LINE/); } finally { fs.rmSync(s.at('cards/A0.md')); }
});
test('a place in the sample is taken only by a check that runs', async () => { reset({ sample_rest: 2, challenge: 'off' }); const id = make({ channel: 'mid', head: '' }); r.start(id); await until(() => r.read(id).status === 'passed'); assert.equal(r.read(id).how, 'challenge off'); assert.equal(fs.existsSync(s.at('gate/state/sample-rest/1')), false); });
test('the scorecard counts a check that was owed and ran later once, with both costs', () => { const row = (o) => ({ at: 1, ev: 'check', id: 'G-1', decisions: 1, missing: [], points: 0, usd: 1, ...o }); assert.match(sc.scoreLine([row({ status: 'owed' }), row({ status: 'done', at: 2 })], { cfg: { challenge: 'attach', check: 'record', week_percent_usd: 10 }, label: 'x' }), /: 1 text with a decision · 1 complete.* 1 looked at.*0\.2 % of the weekly limit/); });
test('housekeeping of a full register holds no hook up', async () => { reset(); const old = Date.now() - 2 * 86400000; for (let i = 0; i < 1500; i++) { const f = r.file(`G-${(4096 + i).toString(16)}`); fs.writeFileSync(f, JSON.stringify({ id: `G-${(4096 + i).toString(16)}`, at: old, status: 'none', session: 'x' })); fs.writeFileSync(f.replace('.json', '.over'), ''); } const x = await hook({ session_id: sid(), hook_event_name: 'UserPromptSubmit', prompt: 'go' }); assert.ok(x.ms < 2500, String(x.ms)); await until(() => fs.readdirSync(s.at('gate/register')).length === 0, 30000); assert.equal(r.all(0, true).length, 0); });
test('a text without a decision costs later events nothing', async () => { reset({}, { judge: { decisions: [] } }); const id = make({}); r.start(id); await until(() => fs.existsSync(r.file(id, 'over'))); assert.equal(r.all().length, 0); assert.equal(r.all(0, true)[0].status, 'none'); });

const INST = path.join(HOOKS, 'rubric-gate/install.mjs');
function place() { const home = fs.mkdtempSync(path.join(os.tmpdir(), 'rg-inst-')), at = (...p) => path.join(home, '.claude', ...p), priv = path.join(home, 'priv'); fs.mkdirSync(at('hooks'), { recursive: true }); fs.mkdirSync(path.join(priv, 'goal-cards'), { recursive: true }); fs.writeFileSync(at('settings.json'), JSON.stringify({ hooks: {} })); fs.writeFileSync(at('hooks/prime-waiting-signal.mjs'), '// old signal\n'); fs.writeFileSync(at('hooks/check-skill-drift.mjs'), '// old drift\n');
  fs.writeFileSync(path.join(priv, 'config.json'), fs.readFileSync(s.at('gate/config.json'))); fs.writeFileSync(path.join(priv, 'index.json'), '{}'); fs.writeFileSync(path.join(priv, 'subagent-line-B.txt'), 'x'); fs.writeFileSync(path.join(priv, 'goal-cards/X1.md'), 'x'); return { home, at, priv, go: (cmd, ...a) => spawnSync(process.execPath, [INST, cmd, '--home', home, '--private', priv, '--line', 'B', '--no-rules', ...a], { encoding: 'utf8' }), end: () => fs.rmSync(home, { recursive: true, force: true }) }; }
test('the installer reads everything first, checks its options, and can be undone from half-way', () => {
  reset(); let p = place(); fs.rmSync(path.join(p.priv, 'index.json')); for (const cmd of ['check', 'install']) assert.match(p.go(cmd).stdout, /nothing was changed.*index\.json/, cmd); assert.equal(fs.readFileSync(p.at('hooks/prime-waiting-signal.mjs'), 'utf8'), '// old signal\n'); p.end();
  p = place(); for (const o of [['--live', 'narrow'], ['--recheck', 'maybe']]) assert.match(p.go('install', ...o).stdout, /nothing was changed/, o.join(' ')); p.end();
  p = place(); fs.mkdirSync(p.at('hooks/rubric-gate/check.mjs.new'), { recursive: true }); const x = p.go('install'); assert.notEqual(x.status, 0); assert.ok(fs.existsSync(p.at('rubric-gate/undo.json'))); fs.rmSync(p.at('hooks/rubric-gate/check.mjs.new'), { recursive: true }); const u = p.go('undo'); assert.equal(u.status, 0, u.stdout + u.stderr); assert.equal(fs.readFileSync(p.at('hooks/prime-waiting-signal.mjs'), 'utf8'), '// old signal\n'); assert.equal(fs.existsSync(p.at('hooks/rubric-gate.mjs')), false); assert.equal(p.go('install').status, 0); p.end();
});

// What the second look at those fixes found.
const V = 'pQ7xKd2mZr9TfLw4BvYc8NhGs3JtEa6U', LOW = V.toLowerCase();
test('a key in an answer is cut out and the rest of the answer stays', async () => {
  for (const t of [`REDIS_PASSWORD=${V}`, `"REDISPASSWORD": "${LOW}"`, `| REDIS_PASSWORD | ${LOW} |`, `the redis password is ${LOW}`, `redis://default:${V}@host.example:6379`, `CLIENT_SECRET=${LOW}`, `DEPLOY_TOKEN: ${LOW}`, `the value is ${V}, as stored`, `-----BEGIN RSA PRIVATE KEY-----\n${V}\n${LOW}\n-----END RSA PRIVATE KEY-----`]) {
    const x = m.clean(`before L12 ${t} after L40`); assert.ok(!x.includes(V) && !x.includes(LOW), x); assert.match(x, /^before L12 [\s\S]*\[removed\][\s\S]* after L40$/, x);
  }
  for (const t of ['KFOlCnqEu92Fr1MmEU9fBBc4AMP6lQ.woff2', 'integrity="sha384-oqVuAfXRKap7fdgcCY5uykM6B2R9GqQ8K7uxy9rx7HNQlGYl1kPzQho1wx4JwY8wC"', 'redis://default:${REDIS_PASSWORD}@host', 'pwd: D:/work/shop2-worker', 'REDIS_PASSWORD=<redacted-32-chars>', 'feedback_S2_server_ENV_var_file_current_state_2026_12.md', 'the password field: required on 2 forms', 'maxTokens: 2026']) assert.equal(m.clean(t), t);
  assert.equal(JSON.parse(m.clean(JSON.stringify({ what: `password=${V} in L3` }))).what, 'password=[removed] in L3');
  reset({}, { challenge: `POINT the file says REDIS_PASSWORD=${V} in L3` }); const id = make({}); r.start(id); await until(() => ['ready', 'done', 'error'].includes(r.read(id).status)); const x = r.read(id); assert.equal(x.status, 'ready', x.how);
  assert.match(x.challenge, /POINT the file says REDIS_PASSWORD=\[removed\] in L3/); assert.ok(s.log().some((l) => l.ev === 'removed' && l.id === id)); assert.ok(!fs.readFileSync(s.at('gate/log.jsonl'), 'utf8').includes(V));
});
test('pictures of settings and copies of wp-config are closed', () => {
  const closed = (f) => m.DENY.filter((d) => d.startsWith('Read(//**/')).some((d) => new RegExp(`^${d.replace(/^Read\(\/\/\*\*\/|\)$/g, '').replace(/[.]/g, '\\.').replaceAll('*', '.*')}$`, 'i').test(f));
  for (const f of ['debug env vars on the server.png', 'wp-config.php.bak', 'wp-config-local.php']) assert.ok(closed(f), f); assert.ok(!closed('08-env-vars.md'));
});
test('the scorecard counts second looks at the same decision apart', () => {
  const row = (o) => ({ at: 1, ev: 'check', id: 'G-1', status: 'done', decisions: 1, missing: [], points: 0, usd: 1, ...o }), l = [row({}), row({ id: 'G-2', repeat: true }), row({ id: 'G-3', repeat: true, status: 'ready', points: 2 })];
  for (const mode of ['record', 'attach']) assert.match(sc.scoreLine(l, { cfg: { challenge: mode, check: 'record' }, label: 'x' }), /3 looked at.*2 of them a second time, 1 with something new/, mode);
});
test('the answer of another session does not take the place of the author\'s', () => {
  reset(); const id = make({ session: 'author-1' }, { status: 'ready', cls: 'asks' }); r.recordAnswers(`Challenge ${id}: not taken, because x`, 'other-1'); r.recordAnswers(`Challenge ${id}: adopted`, 'author-1'); r.recordAnswers(`Challenge ${id}: adopted`, 'author-1');
  assert.equal(r.read(id).answer.kind, 'adopted'); const a = s.log().filter((x) => x.ev === 'answer'); assert.deepEqual(a.map((x) => [x.kind, !!x.other]), [['not taken', true], ['adopted', false]]);
  assert.match(sc.scoreLine([...a, { ...a[0], kind: 'adopted' }], { cfg: { challenge: 'attach', check: 'send-back' }, label: 'x' }), /: 1 finding adopted/);
});
test('one check that died among several is no broken gate; one of one, or two, is', () => {
  const ok = (k) => Array.from({ length: k }, (_, i) => ({ at: 1, ev: 'check', id: i, status: 'done', decisions: 1, missing: [], points: 0, usd: 0 }));
  const w = (k, died) => sc.warnings({ rowsOfDay: ok(k), allRows: [], cfg: { challenge: 'record', check: 'record', live_classes: [] }, prompts: 1, owed: 0, died: Array.from({ length: died }, () => ({ at: 1 })) }).join('\n');
  assert.equal(w(3, 1), ''); assert.match(w(0, 1), /NOT WORKING/); assert.match(w(3, 2), /NOT WORKING/);
});
test('switching the gate off ends a check that is running, in a call and before the next one', async () => {
  reset({}, { ms: { brief: 1500 } }); const id = make({}); r.start(id); await until(() => s.asked('brief')); s.cfg({ gate: 'off' }); await until(() => r.read(id).status === 'error'); assert.equal(r.read(id).how, 'switched off'); assert.equal(s.asked('challenge'), 0);
  assert.deepEqual(await m.call({ what: 'judge', id: 'x', effort: 'low', sys: 'You check one text', input: '', limit: 4000, stop: () => 'switched off' }), { stopped: 'switched off' }); // no time in it: the program was not even started
});
test('a postponed check whose process died at the start does not block the others and starts again', async () => {
  reset(); const x = { status: 'owed', runs: 1, decisions: [D()], news: [0], missing: [], cls: 'asks' }, a = make({}, x); await sleep(20); const b = make({}, x); fs.writeFileSync(r.file(a, 'run1'), '');
  const soon = new Date(Date.now() + 500); fs.utimesSync(r.file(a, 'run1'), soon, soon); // a new file's time can lie a moment ahead of the clock
  r.startOwed(); await until(() => r.read(b).status === 'ready'); assert.equal(r.read(b).status, 'ready', JSON.stringify([r.read(b), s.log().slice(-4)])); assert.equal(r.read(a).status, 'owed');
  const old = new Date(Date.now() - 3600000); fs.utimesSync(r.file(a, 'run1'), old, old); r.startOwed(); await until(() => r.read(a).status === 'ready'); assert.equal(r.read(a).status, 'ready');
});
test('waiting for an older check does not shorten the own one, and reports do not queue behind each other', async () => {
  const env = s.env({ RUBRIC_GATE_T: JSON.stringify({ ...JSON.parse(s.env().RUBRIC_GATE_T), check: 2600, judge: 2300 }) }), busy = { status: 'judging', checkPid: process.pid, started: Date.now() + 5000 };
  reset(); make({}, busy); let id = make({ at: Date.now() + 5 }); await run('rubric-gate/check.mjs', '', env, [id]); assert.equal(r.read(id).status, 'ready', r.read(id).how);
  reset(); make({ channel: 'report', head: '' }, busy); id = make({ channel: 'report', head: '', at: Date.now() + 5 }); const t = Date.now(); r.start(id); await until(() => s.asked('judge')); assert.ok(Date.now() - t < 1500, String(Date.now() - t));
});
test('the installer refuses an option it does not know or an empty value', () => {
  reset(); const p = place(); for (const o of [['--live', ''], ['--live=asks'], ['--live'], ['--lives', 'asks'], ['--usd', '5'], ['--live', '--recheck', 'on']]) assert.match(p.go('install', ...o).stdout, /nothing was changed/, o.join(' ')); assert.equal(p.go('check', '--recheck', 'on').status, 0); p.end();
});
test('the way back works when a script is gone', () => {
  reset(); const p = place(); assert.equal(p.go('install').status, 0); fs.renameSync(p.at('hooks/check-skill-drift.mjs'), p.at('moved.mjs')); const u = p.go('undo'); assert.equal(u.status, 0, u.stdout + u.stderr);
  assert.equal(fs.readFileSync(p.at('hooks/check-skill-drift.mjs'), 'utf8'), '// old drift\n'); assert.equal(fs.existsSync(p.at('hooks/rubric-gate.mjs')), false); p.end();
});
test('a sentence that another session writes during the install stays, and the way back can be run again after it stopped', () => {
  reset(); const p = place(), e = JSON.parse(fs.readFileSync(path.join(HOOKS, 'rubric-gate/install-edits.json'), 'utf8')), late = path.join(p.home, 'late.cjs');
  for (const f of new Set(e.map((x) => x.file))) { fs.mkdirSync(path.dirname(p.at(f)), { recursive: true }); fs.writeFileSync(p.at(f), e.filter((x) => x.file === f).map((x) => x.find).join('\n\n')); } const rules = fs.readFileSync(p.at('CLAUDE.md'), 'utf8');
  fs.writeFileSync(late, `const fs = require('fs'), o = fs.renameSync; fs.renameSync = (a, b) => { if (/goal-card\\.mjs$/.test(b)) fs.appendFileSync(${JSON.stringify(p.at('CLAUDE.md'))}, '\\nwritten by another session\\n'); return o(a, b); }; require('module').syncBuiltinESMExports();`);
  const go = (cmd, env = {}) => spawnSync(process.execPath, [INST, cmd, '--home', p.home, '--private', p.priv, '--line', 'B'], { encoding: 'utf8', env: { ...process.env, ...env } });
  const i = go('install', { NODE_OPTIONS: `--require "${late.replaceAll('\\', '/')}"` }); assert.equal(i.status, 0, i.stdout + i.stderr); assert.match(fs.readFileSync(p.at('CLAUDE.md'), 'utf8'), /written by another session/);
  const block = p.at('hooks/check-skill-drift.mjs.new'); fs.mkdirSync(block); assert.notEqual(go('undo').status, 0); fs.renameSync(block, p.at('moved')); const u = go('undo'); assert.equal(u.status, 0, u.stdout + u.stderr); assert.ok(!/not found/.test(u.stdout), u.stdout);
  assert.equal(fs.readFileSync(p.at('CLAUDE.md'), 'utf8'), `${rules}\nwritten by another session\n`); assert.equal(fs.existsSync(p.at('rubric-gate/undo.json')), false); p.end();
});
