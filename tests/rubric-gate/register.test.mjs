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
test('a closing text that asks the operator is looked at again, like a DECIDE?; a draft always, unless it carries the answer', () => {
  const v = (o, cfg = B, state = 'handed') => r.verdict({ known: 'G-1', answered: [], channel: 'closing', head: '', op: true, ...o }, state, cfg);
  assert.equal(v({}), 'new'); assert.equal(v({}, A), 'pass'); assert.equal(v({ answered: ['G-1'] }), 'pass'); assert.equal(v({ op: false }), 'pass'); assert.equal(v({ channel: 'mid' }), 'pass'); assert.equal(v({ channel: 'dialog' }), 'pass');
  assert.equal(v({}, B, 'ready'), 'pass'); assert.equal(v({}, B, 'running'), 'pass'); // its own result is on the way: no second look beside it
  for (const state of ['handed', 'ready', 'running', 'owed', 'none']) { assert.equal(v({ channel: 'draft', op: false }, A, state), 'new', state); assert.equal(v({ channel: 'draft', answered: ['G-1'] }, B, state), 'pass', state); }
});
test('a result from the silent days that nobody was shown does not count as looked at', () => {
  const silent = { was: { challenge: 'record', check: 'record' } }, st = (x, mode = 'attach') => r.stateOf(r.read(make({}, x)), mode);
  assert.equal(st({ status: 'ready', ...silent }), 'none'); assert.equal(st({ status: 'done', ...silent }), 'none'); assert.equal(st({ status: 'ready', ...silent }, 'record'), 'handed');
  assert.equal(st({ status: 'done', was: { challenge: 'attach' } }), 'handed'); const id = make({}, { status: 'ready', ...silent }); r.hand(id, 'held'); assert.equal(r.stateOf(r.read(id), 'attach'), 'handed');
});
test('classes: narrows first, asks by form, the judge only for closing texts', () => {
  const k = (d, channel, head) => r.classOf(D(d), { channel, head });
  assert.equal(k({ narrowing: true }, 'mid'), 'narrows'); assert.equal(k({ narrowing: true }, 'report'), 'narrows'); assert.equal(k({}, 'message', 'DECIDE?'), 'asks'); assert.equal(k({}, 'message', 'WAITING'), 'asks'); assert.equal(k({ to_operator: true }, 'message', 'DECIDED'), 'rest');
  assert.equal(k({}, 'dialog'), 'asks'); assert.equal(k({}, 'draft'), 'asks'); assert.equal(k({ narrowing: true }, 'draft'), 'narrows'); assert.equal(k({ to_operator: true }, 'closing'), 'asks'); assert.equal(k({}, 'closing'), 'rest'); assert.equal(k({ to_operator: true }, 'mid'), 'rest'); assert.equal(k({ to_operator: true }, 'report'), 'rest');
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
test('an answer line is counted finding by finding (three lines as sessions wrote them on the first live day)', () => {
  const each = (x) => { const a = r.answers(`Challenge G-1a2b: ${x}`)[0]; return [a.kind, a.each.join()]; };
  assert.deepEqual(each('1 test first: follow-up row, stored rows first | 2 adopted, my "lucky load" is withdrawn | 3 adopted, E4 hands it on | 4 adopted, wording below'), ['adopted', 'test first,adopted,adopted,adopted']);
  assert.deepEqual(each('adopted | test first: a recount | not taken, because it is in the design'), ['adopted', 'adopted,test first,not taken']);
  assert.deepEqual(each('adopted — notes 1, 2 and 5 checked by me'), ['adopted', 'adopted']); assert.deepEqual(each('1, 2 and 5 adopted | 3: check wrong, because L4'), ['adopted', 'adopted,adopted,adopted,check wrong']);
  assert.deepEqual(each('see below'), ['other', '']);
});
test('the note: missing parts, points, id, how to go on; nothing to say is no note', () => {
  const x = { status: 'ready', missing: ['end_goal', 'ladder'], points: [{ what: 'P1', kind: 'design', changes: 'pick' }, { what: 'P2', kind: 'fact', changes: 'nothing' }], evidence: { trees: [{ tree: 'T', commit: 'abc' }] } };
  const id = make({}, x), n = r.note(r.read(id), { challenge: 'attach', check: 'send-back' }); for (const w of [id, 'end goal', 'ladder', 'P1', 'abc', `Challenge ${id}:`, 'Send it again']) assert.ok(n.text.includes(w), w); assert.ok(!n.text.includes('P2'));
  assert.ok(!r.note(r.read(id), { challenge: 'record', check: 'send-back' }).text.includes('P1')); assert.equal(r.note(r.read(id), { challenge: 'record', check: 'record' }), null);
  assert.match(r.note(r.read(make({ channel: 'closing' }, x)), { challenge: 'attach', check: 'record' }).text, /addendum only/); assert.equal(r.note(r.read(make({}, { missing: [], points: [] })), { challenge: 'attach', check: 'send-back' }), null);
});
test('the note asks for a block in the chat, because the operator never sees the note itself', () => {
  const x = { status: 'ready', missing: ['end_goal'], points: [{ what: 'P1', kind: 'design', changes: 'pick' }] }, on = { challenge: 'attach', check: 'send-back' }, block = (id) => `**Rubric gate ${id}:`;
  for (const o of [{}, { channel: 'dialog' }, { channel: 'closing' }, { channel: 'report', agent: 'x' }]) { const id = make(o, x), t = r.note(r.read(id), on).text; for (const w of [block(id), '| What it found | What I did with it |', '**Result:**']) assert.ok(t.includes(w), `${o.channel}: ${w}`); }
  const late = make({}, { ...x, was: on }); assert.ok(r.note(r.read(late), on, true).text.includes(block(late))); // a result that came after the message had left
  const id = make({}, { ...x, points: [] }); assert.ok(r.note(r.read(id), on).text.includes(block(id))); // missing parts alone are shown too
  const sub = r.note({ ...r.read(id), sub: true }, on).text; assert.ok(sub.includes('end goal') && !sub.includes('Rubric gate')); // a subagent has no chat with the operator
});
test('ready and open results belong to their session; samples and results of record are not offered', () => {
  const cfg = { challenge: 'attach', check: 'record' }, p = [{ what: 'P', kind: 'fact', changes: 'test' }], id = make({ session: 's7', channel: 'mid' }, { status: 'ready', points: p, was: cfg }); make({ session: 's7' }, { status: 'ready', points: p, was: cfg, sample: true }); make({ session: 's7' }, { status: 'ready', points: p, was: { challenge: 'record', check: 'record' } });
  assert.deepEqual(r.readyFor('s7', cfg).map((x) => x.id), [id]); assert.equal(r.readyFor('s8', cfg).length, 0); r.hand(id, 'note'); assert.equal(r.readyFor('s7', cfg).length, 0);
  make({ session: 's7' }, { status: 'running' }); make({ session: 's7' }, { status: 'owed' }); assert.equal(r.openFor('s7').length, 1);
});
test('show names the checks of a session', async () => { const id = make({ session: 'abcd-1' }); assert.match((await run('rubric-gate/register.mjs', '', s.env(), ['show', 'abcd'])).out, new RegExp(id)); });
