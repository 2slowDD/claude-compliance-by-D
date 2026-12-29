import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { scratch, run, HOOKS } from './kit.mjs';

const s = scratch(); test.after(() => s.end()); Object.assign(process.env, s.env());
const r = await import(pathToFileURL(path.join(HOOKS, 'rubric-gate/register.mjs')));
const base = { session: 's1', name: 'X1 lane', project: 'X1', channel: 'message', head: 'DECIDE?', text: 't', pid: process.pid };
const D = (o) => ({ subject: 'cache groups', known: null, narrowing: false, to_operator: false, about: 'product', missing: [], ...o });
const make = (o, x = {}) => { const id = r.create({ ...base, ...o }); r.update(id, { status: 'done', decisions: [D()], news: [0], checkPid: process.pid, ...x }); return id; };
const B = { challenge: 'attach', check: 'record', recheck_decide: 'on' }, A = { ...B, recheck_decide: 'off' };

test('the table of known ids', () => { // spec 4.3; columns: state, message or dialog, chat or report
  for (const [state, msg, chat] of [['handed', 'pass', 'pass'], ['ready', 'hold', 'pass'], ['running', 'wait', 'pass'], ['owed', 'pass', 'pass'], ['none', 'new', 'new'], ['failed', 'new', 'new']])
    for (const [channel, want] of [['message', msg], ['dialog', msg], ['mid', chat], ['closing', chat], ['report', chat]]) assert.equal(r.verdict({ known: 'G-1', answered: [], channel, head: 'WAITING' }, state, B), want, `${state} ${channel}`);
});
test('rule B looks again at a DECIDE? without the line; rule A, the line, a resend and a DECIDED pass', () => {
  const v = (o, cfg = B) => r.verdict({ known: 'G-1', answered: [], channel: 'message', head: 'DECIDE?', ...o }, 'handed', cfg);
  assert.equal(v({}), 'new'); assert.equal(v({}, A), 'pass'); assert.equal(v({ answered: ['G-1'] }), 'pass'); assert.equal(v({ answered: ['G-2'] }), 'new'); assert.equal(v({ resend: true }), 'pass'); assert.equal(v({ head: 'DECIDED' }), 'pass');
  assert.equal(r.verdict({ known: null, answered: [], channel: 'mid' }, 'none', B), 'new');
});
test('classes: narrows first, asks by form, the judge only for closing texts', () => {
  const k = (d, channel, head) => r.classOf(D(d), { channel, head });
  assert.equal(k({ narrowing: true }, 'mid'), 'narrows'); assert.equal(k({ narrowing: true }, 'report'), 'narrows'); assert.equal(k({}, 'message', 'DECIDE?'), 'asks'); assert.equal(k({}, 'message', 'WAITING'), 'asks'); assert.equal(k({ to_operator: true }, 'message', 'DECIDED'), 'rest');
  assert.equal(k({}, 'dialog'), 'asks'); assert.equal(k({ to_operator: true }, 'closing'), 'asks'); assert.equal(k({}, 'closing'), 'rest'); assert.equal(k({ to_operator: true }, 'mid'), 'rest'); assert.equal(k({ to_operator: true }, 'report'), 'rest');
});
test('the ceiling: two thirds, then all', () => {
  const on = (o, spent) => r.allowed({ channel: 'mid', asks: false, ...o }, spent, 20);
  assert.equal(on({}, 13), true); assert.equal(on({}, 14), false); assert.equal(on({ channel: 'message' }, 14), true); assert.equal(on({ channel: 'closing', asks: true }, 14), true); assert.equal(on({ channel: 'message' }, 20), false);
});
test('states, also of a check whose process is gone and of results from the time of record', () => {
  const st = (x, o = {}, mode = 'attach') => r.stateOf(r.read(make(o, x)), mode);
  assert.equal(st({}), 'handed'); assert.equal(st({ status: 'passed' }), 'none'); assert.equal(st({ sample: true }), 'none'); assert.equal(st({ status: 'error' }), 'failed'); assert.equal(st({ status: 'owed' }), 'owed');
  assert.equal(st({ status: 'running' }), 'running'); assert.equal(st({ status: 'running', checkPid: 999999 }), 'failed');
  const id = make({}, { status: 'ready' }); assert.equal(r.stateOf(r.read(id), 'attach'), 'ready'); assert.equal(r.stateOf(r.read(id), 'record'), 'handed'); assert.equal(r.hand(id, 'note'), true); assert.equal(r.hand(id, 'note'), false); assert.equal(r.stateOf(r.read(id), 'attach'), 'handed');
});
test('known decisions: same project, sent to this session, named in the text, three days', () => {
  const mine = make({ session: 's5' }), here = make({ project: 'X3' }), other = make({ project: 'X2', session: 's9' }), sent = make({ project: 'X2', to: 'X1 lane' }), old = make({ at: Date.now() - 4 * 86400000 }); fs.utimesSync(r.file(old), new Date(0), new Date(0));
  const ids = r.known({ ...base, id: 'G-none', text: `see ${other} and G-ffff` }).map((k) => k.id); for (const i of [mine, here, sent, other]) assert.ok(ids.includes(i)); assert.ok(!ids.includes(old) && !ids.includes('G-ffff'));
  assert.ok(!r.known({ ...base, id: 'x', text: '' }).some((k) => k.id === other));
});
test('unknown ids: an answer line for a check that does not exist breaks nothing', () => {
  const t = 'text\nChallenge G-1a2b: not taken, because src/a.js L4 shows it\n> Challenge G-3c4d: adopted\nno Challenge G-5e6f: adopted'; assert.deepEqual(r.answers(t).map((a) => [a.id, a.kind]), [['G-1a2b', 'not taken'], ['G-3c4d', 'adopted']]);
  r.recordAnswers(t, 's1'); const id = make({}); r.recordAnswers(`Challenge ${id}: test first: count it`, r.read(id).session); assert.equal(r.read(id).answer.kind, 'test first'); assert.ok(s.log().some((l) => l.ev === 'answer' && l.id === id));
});
test('the note: missing parts, points, id, how to go on; nothing to say is no note', () => {
  const x = { status: 'ready', missing: ['end_goal', 'ladder'], points: [{ what: 'P1', kind: 'design', changes: 'pick' }, { what: 'P2', kind: 'fact', changes: 'nothing' }], evidence: { trees: [{ tree: 'T', commit: 'abc' }] } };
  const id = make({}, x), n = r.note(r.read(id), { challenge: 'attach', check: 'send-back' }); for (const w of [id, 'end goal', 'ladder', 'P1', 'abc', `Challenge ${id}:`, 'Send it again']) assert.ok(n.text.includes(w), w); assert.ok(!n.text.includes('P2'));
  assert.ok(!r.note(r.read(id), { challenge: 'record', check: 'send-back' }).text.includes('P1')); assert.equal(r.note(r.read(id), { challenge: 'record', check: 'record' }), null);
  assert.match(r.note(r.read(make({ channel: 'closing' }, x)), { challenge: 'attach', check: 'record' }).text, /addendum only/); assert.equal(r.note(r.read(make({}, { missing: [], points: [] })), { challenge: 'attach', check: 'send-back' }), null);
});
test('ready and open results belong to their session; samples and results of record are not offered', () => {
  const cfg = { challenge: 'attach', check: 'record' }, p = [{ what: 'P', kind: 'fact', changes: 'test' }], id = make({ session: 's7', channel: 'mid' }, { status: 'ready', points: p, was: cfg }); make({ session: 's7' }, { status: 'ready', points: p, was: cfg, sample: true }); make({ session: 's7' }, { status: 'ready', points: p, was: { challenge: 'record', check: 'record' } });
  assert.deepEqual(r.readyFor('s7', cfg).map((x) => x.id), [id]); assert.equal(r.readyFor('s8', cfg).length, 0); r.hand(id, 'note'); assert.equal(r.readyFor('s7', cfg).length, 0);
  make({ session: 's7' }, { status: 'running' }); make({ session: 's7' }, { status: 'owed' }); assert.equal(r.openFor('s7').length, 1);
});
test('show names the checks of a session', async () => { const id = make({ session: 'abcd-1' }); assert.match((await run('rubric-gate/register.mjs', '', s.env(), ['show', 'abcd'])).out, new RegExp(id)); });
