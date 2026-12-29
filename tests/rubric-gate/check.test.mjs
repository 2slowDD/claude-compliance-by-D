import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { scratch, run, until, sleep, HOOKS } from './kit.mjs';

const s = scratch(); test.after(() => s.end()); Object.assign(process.env, s.env());
const r = await import(pathToFileURL(path.join(HOOKS, 'rubric-gate/register.mjs')));
const D = (o) => ({ subject: 'cache groups', known: null, narrowing: false, to_operator: false, about: 'product', missing: [], ...o });
const P = { adds: [{ what: 'repeat the pass, src/a.js L4', kind: 'design', changes: 'pick' }, { what: 'typo', kind: 'fact', changes: 'nothing' }] };
const make = (o) => r.create({ session: 's1', name: 'X1 lane', project: 'X1', pid: process.pid, channel: 'message', head: 'DECIDE?', text: 'DECIDE? A or B', ...o });
const go = async (o, env) => { const id = make(o); await run('rubric-gate/check.mjs', '', s.env(env), [id]); return r.read(id); };
const reset = (cfg = {}) => { for (const d of ['gate/register', 'fake']) { fs.rmSync(s.at(d), { recursive: true, force: true }); fs.mkdirSync(s.at(d)); } fs.rmSync(s.at('gate/state'), { recursive: true, force: true }); fs.mkdirSync(s.at('gate/state')); fs.rmSync(s.at('gate/log.jsonl'), { force: true }); s.cfg(cfg); };

test('a new decision in a live class: judge, brief, challenger, comparison; ready with points and evidence', async () => {
  reset(); s.say({ judge: { decisions: [D({ narrowing: true, missing: ['ladder'] })] }, compare: P }); const c = await go({});
  assert.equal(c.status, 'ready'); assert.equal(c.cls, 'narrows'); assert.deepEqual(c.missing, ['ladder']); assert.equal(c.points.length, 2); for (const w of ['judge', 'brief', 'challenge', 'compare']) assert.equal(s.asked(w), 1, w);
  const l = s.log().find((x) => x.ev === 'check'); assert.equal(l.id, c.id); assert.equal(l.points, 1); assert.ok(l.usd > 0.39); assert.ok(!JSON.stringify(l).includes('A or B'));
  const k = JSON.parse(fs.readFileSync(s.at('fake', fs.readdirSync(s.at('fake')).find((f) => f.startsWith('call-challenge'))), 'utf8')); assert.match(k.input, /<goal_card>\nGoal 1[\s\S]*<brief>\nBRIEF[\s\S]*Folders: .*evidence/); assert.ok(!k.input.includes('A or B'));
});
test('no decision: only the judge, and the text is not kept', async () => { reset(); const c = await go({}); assert.equal(c.status, 'none'); assert.equal(c.text, undefined); assert.equal(s.asked('brief'), 0); assert.equal(s.log().at(-1).how, 'no decision'); });
test('nothing to add ends as done', async () => { reset(); s.say({ judge: { decisions: [D()] } }); assert.equal((await go({})).status, 'done'); });
test('the four that start and the two that do not (rule B)', async () => {
  for (const [o, d, want] of [[{ channel: 'mid', head: '' }, { narrowing: true }, 1], [{}, {}, 1], [{}, { narrowing: true }, 1], [{ channel: 'closing', head: '' }, { to_operator: true }, 1], [{ channel: 'mid', head: '' }, { to_operator: true }, 0], [{ channel: 'closing', head: '' }, {}, 0]]) {
    reset(); s.say({ judge: { decisions: [D(d)] } }); const c = await go(o); assert.equal(s.asked('challenge'), want, JSON.stringify([o, d])); assert.equal(c.status, want ? 'done' : 'passed'); }
});
test('the class list is read from the file', async () => { reset({ live_classes: ['narrows'] }); s.say({ judge: { decisions: [D()] } }); assert.equal((await go({})).how, 'not a live class'); s.cfg({ live_classes: ['narrows', 'asks'] }); assert.equal((await go({})).status, 'done'); });
test('known: a checked decision passes, a second new one in the same text is checked, rule B looks again, the line passes', async () => {
  reset(); s.say({ judge: { decisions: [D()] } }); const a = await go({}); const link = D({ known: a.id });
  s.say({ judge: { decisions: [link] } }); assert.equal((await go({ head: 'DECIDED', text: 'DECIDED x' })).status, 'known');
  s.say({ judge: { decisions: [link, D({ subject: 'other', narrowing: true })] } }); const b = await go({ head: 'DECIDED', text: 'DECIDED y' }); assert.equal(b.status, 'done'); assert.deepEqual(b.news, [1]);
  s.say({ judge: { decisions: [link] } }); const c = await go({ text: 'DECIDE? again' }); assert.equal(c.status, 'done'); assert.equal(c.repeat, true);
  assert.equal((await go({ text: `DECIDE? again\nChallenge ${a.id}: adopted` })).status, 'known'); s.cfg({ recheck_decide: 'off' }); assert.equal((await go({ text: 'DECIDE? again' })).status, 'known');
});
test('one decision with an answer line belongs to that id, also when the judge does not link it', async () => { reset(); s.say({ judge: { decisions: [D()] } }); const a = await go({}); assert.equal((await go({ text: `DECIDE? A\nChallenge ${a.id}: not taken, because x` })).status, 'known'); });
test('known but never checked, and a check that ended without a result, count as new', async () => {
  reset({ live_classes: ['asks'] }); s.say({ judge: { decisions: [D({ narrowing: true })] } }); const a = await go({ channel: 'mid', head: '' }); assert.equal(a.status, 'passed');
  s.cfg({}); s.say({ judge: { decisions: [D({ known: a.id, narrowing: true })] } }); assert.equal((await go({ head: 'WAITING' })).status, 'done');
  r.update(a.id, { status: 'error' }); assert.equal((await go({ head: 'WAITING', text: 'again' })).status, 'done');
});
test('a message on a decision whose check still runs gets a link to it; a resend starts nothing', async () => {
  reset(); s.say({ judge: { decisions: [D()] } }); const a = await go({}); r.update(a.id, { status: 'running', checkPid: process.pid }); s.say({ judge: { decisions: [D({ known: a.id })] } }); assert.equal((await go({ head: 'WAITING' })).link, a.id);
  r.update(a.id, { status: 'ready', points: P.adds }); r.hand(a.id, 'held', true); fs.writeFileSync(r.file(a.id, 'sentback'), ''); assert.equal((await go({ text: 'DECIDE? fixed' })).status, 'known'); assert.equal((await go({ text: 'DECIDE? third' })).status, 'done');
});
test('record: the result counts as handed over; a sample is challenged but never known', async () => {
  reset({ challenge: 'record', sample_rest: 1 }); s.say({ judge: { decisions: [D()] }, compare: P }); const a = await go({}); assert.equal(a.status, 'ready'); assert.ok(!a.handed); assert.deepEqual(a.was, { challenge: 'record', check: r.read(a.id).was.check }); assert.equal(r.stateOf(a, 'record'), 'handed'); assert.equal(r.stateOf(a, 'attach'), 'ready');
  const b = await go({ channel: 'mid', head: '' }); assert.equal(b.sample, true); assert.equal(b.status, 'ready'); assert.equal((await go({ channel: 'mid', head: '', text: 'x' })).status, 'passed'); assert.equal(r.stateOf(b, 'record'), 'none');
});
test('the ceiling: the judge still runs, the challenger does not', async () => { reset({ daily_usd: 0.05 }); s.say({ judge: { decisions: [D()] } }); await go({}); const c = await go({}); assert.equal(c.how, 'over the ceiling'); assert.equal(s.asked('challenge'), 0); assert.equal(s.asked('judge'), 2); });
test('failures end as error with the reason', async () => {
  for (const [say, why] of [[{ judge: 'GARBLED' }, /no answer/], [{ judge: 'no json' }, /unreadable/], [{ judge: { decisions: [D()] }, challenge: 'CRASH' }, /no answer/]]) { reset(); s.say(say); const c = await go({}); assert.equal(c.status, 'error'); assert.match(c.how, why); }
  reset(); s.say({ judge: { decisions: [D()] }, ms: { challenge: 9000 } }); assert.match((await go({})).how, /timeout/);
});
test('a quiet window ends a running check, it is owed, and `done` starts it again', async () => {
  reset(); s.say({ judge: { decisions: [D()] }, ms: { challenge: 3000 } }); const id = make({}); const p = run('rubric-gate/check.mjs', '', s.env(), [id]); await until(() => s.asked('challenge'));
  const h = (t) => new Date(t).toTimeString().slice(0, 5), now = Date.now(); fs.writeFileSync(s.at('gate/state/quiet.json'), JSON.stringify({ windows: [{ start: now - 1000, end: now + 1800000, setAt: now, run: 'lane', who: 'x' }] })); await p; assert.equal(r.read(id).status, 'owed', h(now)); assert.ok(Date.now() - now < 2000, 'the running call is stopped, not only the next one');
  s.say({ ms: {} }); assert.match((await run('rubric-gate/quiet.mjs', '', s.env(), ['done'])).out, /1 owed/); assert.equal(await until(() => r.read(id).status === 'done'), true);
});
test('the session is gone: the check ends', async () => { reset(); s.say({ judge: { decisions: [D()] }, ms: { challenge: 3000 } }); const t = Date.now(); const c = await go({ pid: 999999 }); assert.equal(c.how, 'session closed'); assert.ok(Date.now() - t < 3000); });
test('two starts of one owed check run it once', async () => { reset(); s.say({ judge: { decisions: [D()] }, ms: { judge: 300 } }); const id = make({}); await Promise.all([1, 2].map(() => run('rubric-gate/check.mjs', '', s.env(), [id]))); await sleep(50); assert.equal(s.asked('judge'), 1); });
