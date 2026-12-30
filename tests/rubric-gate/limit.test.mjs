// What the gate uses: its one stop rule (a tenth of a day's total use, asked when the day is over), its words for it (shares and
// tokens, never money), and the reading of the weekly limit. And: its files are its owner's.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { scratch, run, until, HOOKS } from './kit.mjs';
import { scoreLine, warnings } from '../../hooks/rubric-gate/scorecard.mjs';

const DEC = 'DECIDE? Keep the slow page out of the scan. I recommend to keep it out.';
const yes = { judge: { decisions: [{ subject: 'Keep the slow page out', narrowing: true, to_operator: false, missing: [] }] }, compare: { adds: [{ what: 'A POINT', kind: 'option', changes: 'pick' }] } };
const send = (s, text = DEC) => run('rubric-gate.mjs', { hook_event_name: 'PreToolUse', tool_name: 'SendMessage', session_id: 's1', tool_use_id: `t${text.length}`, tool_input: { to: 'prime', message: text }, cwd: s.at('evidence') }, s.env());
const week = (used, hours = 5) => ({ seven_day: { utilization: used, resetsAt: Math.round(Date.now() / 1000 + hours * 3600) } });
const calls = (s) => ['judge', 'brief', 'challenge', 'compare'].reduce((a, w) => a + s.asked(w), 0);

test('a call keeps the reading of the weekly limit, its tokens go into the log', async () => {
  const s = scratch(); try {
    s.say({ ...yes, limit: week(0.43) }); await send(s); await until(() => s.log().some((r) => r.ev === 'check'));
    const l = JSON.parse(fs.readFileSync(s.at('gate/state/limit.json'), 'utf8')); assert.equal(l.windows[0].used, 43); assert.ok(l.windows[0].resets > Date.now());
    const c = s.log().find((r) => r.ev === 'check'); assert.equal(calls(s), 4); assert.equal(c.tokens, 4 * 1500);
  } finally { s.end(); }
});

const dayOf = (n) => new Date(Date.now() - n * 86400000).toLocaleDateString('sv-SE'), today = () => dayOf(0);
const spentOn = (s, n, usd) => fs.writeFileSync(s.at('gate/state', `spend-${dayOf(n)}.txt`), `${usd}\n`);
const answer = (id, n, u) => JSON.stringify({ type: 'assistant', timestamp: new Date(`${dayOf(n)}T12:00:00`).toISOString(), message: { id, model: 'm', usage: u } }), written = (millions) => ({ output_tokens: millions * 1000000 }); // a million written weighs 20
const sessions = (s, name, lines) => { fs.mkdirSync(s.at('home/.claude/projects/p/sub'), { recursive: true }); fs.writeFileSync(s.at('home/.claude/projects/p', name), lines.join('\n')); };
const close = (s, ...args) => run('rubric-gate/share.mjs', '', s.env(), args), share = (s, n) => { try { return JSON.parse(fs.readFileSync(s.at('gate/state', `share-${dayOf(n)}.json`), 'utf8')); } catch { return null; } };
const ask = (s, id = 's9') => run('rubric-gate.mjs', { hook_event_name: 'UserPromptSubmit', session_id: id, prompt_id: 'p1', prompt: 'hello', cwd: s.at('evidence') }, s.env());
const off = (s) => fs.existsSync(s.at('gate/state/stopped.json'));

test('never in the middle of a day: half of a day\'s use so far, and a week nearly used up, stop nothing', async () => {
  const s = scratch(); try {
    s.say({ ...yes, limit: week(0.97) }); spentOn(s, 0, 20); sessions(s, 'a.jsonl', [answer('m1', 0, written(1))]); await send(s); await until(() => s.log().some((r) => r.ev === 'check'));
    assert.equal(calls(s), 4); await close(s); assert.equal(share(s, 0), null, 'today is not closed'); assert.equal(off(s), false);
  } finally { s.end(); }
});

test('a day that ended at the mark stops all calls; the operator hears it once, with the next prompt of any session', async () => {
  const s = scratch(); try {
    s.say(yes); spentOn(s, 1, 10); sessions(s, 'a.jsonl', [answer('m1', 1, written(4.5))]); const r = await close(s); assert.equal(r.code, 0, r.err); // 10 of 100
    assert.equal(share(s, 1).share, 10); assert.equal(share(s, 1).closed, true); assert.equal(off(s), true); assert.equal(s.log().filter((x) => x.ev === 'stopped').length, 1);
    const m = await send(s); assert.equal(m.out.trim(), ''); await new Promise((x) => setTimeout(x, 600)); assert.equal(calls(s), 0, 'no call'); assert.equal(s.register().length, 0, 'no check is even started');
    const a = await ask(s); assert.match(a.json.hookSpecificOutput.additionalContext, /The rubric gate stopped itself: on .* 10 % of the day's total use \(the mark is 10 %\)\. It stays off until you have looked at it\./); assert.match(a.out, /prime/); assert.doesNotMatch((await ask(s, 's10')).out, /stopped itself/);
    const w = warnings({ rowsOfDay: s.log(), allRows: s.log(), cfg: { live_classes: [] }, prompts: 0, owed: 0 }).join('\n'); assert.match(w, /stopped itself/); assert.doesNotMatch(w, /NOT WORKING/);
  } finally { s.end(); }
});

test('just under the mark it works on; the mark is the operator\'s number', async () => {
  const s = scratch(); try { spentOn(s, 1, 9.9); sessions(s, 'a.jsonl', [answer('m1', 1, written(4.51))]); await close(s); assert.equal(share(s, 1).share, 9.9); assert.equal(off(s), false); } finally { s.end(); }
  const q = scratch({ stop_share: 5 }); try { spentOn(q, 1, 6); sessions(q, 'a.jsonl', [answer('m1', 1, written(4.7))]); await close(q); assert.equal(off(q), true); } finally { q.end(); }
});

test('it stays off until somebody says go on; a day that was looked at does not stop it again, a later one does', async () => {
  const s = scratch(); try {
    s.say(yes); spentOn(s, 0, 50); sessions(s, 'a.jsonl', [answer('m1', 0, written(1)), answer('m2', 1, written(1))]); await close(s, 'evening'); assert.equal(share(s, 0).closed, false); assert.equal(off(s), true, 'the evening look at today');
    const g = await run('rubric-gate/scorecard.mjs', '', s.env(), ['go-on']); assert.match(g.out, /on again/); assert.equal(off(s), false); await close(s, 'evening'); assert.equal(off(s), false, 'looked at');
    await send(s); await until(() => s.log().some((r) => r.ev === 'check')); assert.equal(calls(s), 4); spentOn(s, 1, 50); await close(s); assert.equal(off(s), true, 'another day');
  } finally { s.end(); }
});

test('the count: every answer once, only its own day, the gate\'s own calls added, every kind of token by its weight', async () => {
  const s = scratch(); try {
    spentOn(s, 1, 1); spentOn(s, 3, 1); const kept = { input_tokens: 1000000, output_tokens: 0, cache_read_input_tokens: 10000000, cache_creation_input_tokens: 2000000, cache_creation: { ephemeral_1h_input_tokens: 1000000, ephemeral_5m_input_tokens: 1000000 } };
    sessions(s, 'a.jsonl', [answer('m1', 1, { output_tokens: 5 }), answer('m1', 1, written(1)), answer('m2', 0, written(1)), answer('m3', 2, written(1)), '{"broken', JSON.stringify({ type: 'user', message: { content: '"usage" "assistant"' } })]); sessions(s, 'sub/b.jsonl', [answer('m1', 1, written(1)), answer('m4', 3, kept)]);
    await close(s); assert.equal(share(s, 1).rest, 20); assert.equal(share(s, 1).share, 4.8); assert.equal(share(s, 3).rest, 4 + 2 + 8 + 5); assert.equal(share(s, 2), null, 'a day without calls of the gate needs no count'); assert.equal(share(s, 0), null);
  } finally { s.end(); }
});

test('the day before is closed by itself with the first prompt, and the daily line waits for its share', async () => {
  const s = scratch(); try {
    spentOn(s, 1, 1); sessions(s, 'a.jsonl', [answer('m1', 1, written(1))]); fs.writeFileSync(s.at('gate/log.jsonl'), JSON.stringify({ at: new Date(`${dayOf(1)}T12:00:00`).getTime(), ev: 'check', id: 'G-1', status: 'done', decisions: 1, missing: [], points: 0, usd: 1, tokens: 900000 }) + '\n');
    const a = await ask(s); assert.doesNotMatch(a.out, /1 decision/); assert.ok(await until(() => share(s, 1))); const b = await ask(s); assert.match(b.out, /1 text with a decision .* used 4\.8 % of the day's total use \(it stops at 10 %\), 0\.9 M tokens/); assert.doesNotMatch((await ask(s)).out, /1 decision/);
  } finally { s.end(); }
});

test('the readings of the sample count as the gate\'s own use', async () => {
  const s = scratch(); try {
    const m = `import('${pathToFileURL(path.join(HOOKS, 'rubric-gate/model.mjs'))}').then((m) => m.call({ what: 'reader', id: 'G-1', effort: 'high', sys: m.prompt('reader'), input: 'x', roots: [], limit: 9000 })).then((r) => console.log(JSON.stringify(r)))`;
    const r = spawnSync(process.execPath, ['--input-type=module', '-e', m], { env: s.env(), encoding: 'utf8' }); assert.match(r.stdout, /"tokens":1500/); assert.equal(fs.readFileSync(s.at('gate/state', `spend-${today()}.txt`), 'utf8').trim(), '0.1');
  } finally { s.end(); }
});

test('the daily line speaks in shares and tokens, never in money', () => {
  const r = [{ ev: 'check', id: 'G-1', status: 'done', decisions: 1, missing: [], usd: 7.4, tokens: 2400000 }, { ev: 'check', id: 'G-2', status: 'done', decisions: 1, missing: [], usd: 3.7, tokens: 1700000 }], cfg = { challenge: 'record', check: 'record', week_percent_usd: 37 };
  const a = scoreLine(r, { cfg, label: '29 Dec', share: 2.4, week: 43 }); assert.match(a, /used 2\.4 % of the day's total use \(it stops at 10 %\), 0\.3 % of the weekly limit, 4\.1 M tokens · week now at 43 %$/); assert.doesNotMatch(a, /\$/);
  const b = scoreLine(r, { cfg: { ...cfg, week_percent_usd: undefined }, label: '29 Dec' }); assert.match(b, /used 4\.1 M tokens$/); assert.doesNotMatch(b, /\$/);
});

test('files and folders of the gate are asked for as owner-only, and an installed file keeps its rights', async () => {
  const s = scratch(); try {
    const seen = []; const real = { m: fs.mkdirSync, w: fs.writeFileSync, a: fs.appendFileSync };
    const c = await import(`${pathToFileURL(path.join(HOOKS, 'rubric-gate/common.mjs'))}`); process.env.RUBRIC_GATE_DIR = s.at('own');
    fs.mkdirSync = (p, o) => { seen.push(['dir', o?.mode]); return real.m(p, o); }; fs.writeFileSync = (p, t, o) => { seen.push(['file', o?.mode]); return real.w(p, t, o); }; fs.appendFileSync = (p, t, o) => { seen.push(['file', o?.mode]); return real.a(p, t, o); };
    try { c.writeJson(s.at('own/a/b.json'), {}); c.claim(s.at('own/c/d'), 'x'); c.log({ ev: 'x' }); c.spend(1); } finally { Object.assign(fs, { mkdirSync: real.m, writeFileSync: real.w, appendFileSync: real.a }); delete process.env.RUBRIC_GATE_DIR; }
    assert.ok(seen.length >= 8); for (const [k, m] of seen) assert.equal(m, k === 'dir' ? 0o700 : 0o600);
  } finally { s.end(); }
});

test('on a system with file rights: nothing of the gate is readable for others', { skip: process.platform === 'win32' && 'Windows has no such rights' }, async () => {
  const s = scratch(); try {
    fs.rmSync(s.at('gate/state'), { recursive: true }); fs.rmSync(s.at('gate/register'), { recursive: true });
    s.say({ ...yes, limit: week(0.43) }); await send(s); await until(() => s.log().some((r) => r.ev === 'check'));
    const open = []; const walk = (d) => { for (const n of fs.readdirSync(d)) { const f = path.join(d, n), st = fs.statSync(f); if (st.mode & 0o077) open.push(`${n} ${(st.mode & 0o777).toString(8)}`); if (st.isDirectory()) walk(f); } }; walk(s.at('gate'));
    assert.deepEqual(open.filter((x) => !/^(config\.json|index\.json|subagent-line\.txt) /.test(x)), []); // those three are the test's own
    const h = s.at('home2'); fs.mkdirSync(path.join(h, '.claude/skills/prime'), { recursive: true }); const f = path.join(h, '.claude/settings.json'); fs.writeFileSync(f, '{"hooks":{}}', { mode: 0o600 });
    fs.mkdirSync(s.at('priv/goal-cards'), { recursive: true }); fs.writeFileSync(s.at('priv/config.json'), fs.readFileSync(s.at('gate/config.json'))); for (const n of ['index.json']) fs.writeFileSync(s.at('priv', n), '{}'); for (const l of 'AB') fs.writeFileSync(s.at(`priv/subagent-line-${l}.txt`), 'LINE');
    const p = spawnSync(process.execPath, [path.join(HOOKS, 'rubric-gate/install.mjs'), 'install', '--home', h, '--private', s.at('priv'), '--line', 'A', '--no-rules'], { encoding: 'utf8' }); assert.equal(p.status, 0, p.stdout + p.stderr);
    assert.equal(fs.statSync(f).mode & 0o777, 0o600);
  } finally { s.end(); }
});
