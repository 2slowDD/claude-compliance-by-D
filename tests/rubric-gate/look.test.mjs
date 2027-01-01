import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { scratch, run, until, HOOKS } from './kit.mjs';

const s = scratch(); test.after(() => s.end()); Object.assign(process.env, s.env());
const r = await import(pathToFileURL(path.join(HOOKS, 'rubric-gate/register.mjs')));
const D = (o) => ({ subject: 'cache groups', known: null, narrowing: false, to_operator: true, about: 'product', missing: [], ...o });
const P = { adds: [{ what: 'POINT-1 repeat the pass', kind: 'design', changes: 'pick' }] };
const SID = 'look-0001', DRAFT = 'Item 5. Options: A leaves the slow pages out, B keeps them. The session recommends A.';
const reset = (cfg = {}, say = {}) => { for (const d of ['gate/register', 'fake', 'gate/state']) { fs.rmSync(s.at(d), { recursive: true, force: true, maxRetries: 9, retryDelay: 60 }); fs.mkdirSync(s.at(d)); } fs.rmSync(s.at('gate/log.jsonl'), { force: true }); s.cfg({ scorecard: 'off', ...cfg }); s.say({ judge: { decisions: [D()] }, compare: P, ...say });
  fs.writeFileSync(s.at('home/.claude/sessions', `${process.pid}.json`), JSON.stringify({ sessionId: SID, name: 'prime', nameSource: 'user' })); fs.writeFileSync(s.at('draft.md'), DRAFT); };
const look = (args = [s.at('draft.md'), '--for', 'X1 lane'], env) => run('rubric-gate/look.mjs', '', s.env(env), args);
const hook = (o) => run('rubric-gate.mjs', { transcript_path: s.at('t.jsonl'), cwd: s.at('home'), permission_mode: 'auto', prompt_id: 'p1', session_id: SID, ...o }, s.env());
const round = () => hook({ hook_event_name: 'PostToolBatch', tool_calls: [] }), stop = (last) => hook({ hook_event_name: 'Stop', last_assistant_message: last, stop_hook_active: false });
const calm = () => until(() => !r.all().some((x) => ['new', 'judging', 'running'].includes(x.status)));

test('a draft is looked at before it goes out: the findings come back at once, and never a second time', async () => {
  reset(); const x = await look(); const id = x.out.match(/G-\w{4}/)?.[0]; assert.equal(x.code, 0); assert.ok(id, x.out + x.err);
  for (const w of ['POINT-1', `Challenge ${id}:`, `**Rubric gate ${id}:`, 'nothing is out yet', 'before your own verdict']) assert.ok(x.out.includes(w), w); assert.ok(!/addendum|Send it again/.test(x.out));
  const c = r.read(id); assert.equal(c.channel, 'draft'); assert.equal(c.session, SID); assert.equal(c.project, 'X1'); assert.equal(c.cls, 'asks'); assert.equal(c.handed.how, 'asked');
  assert.equal((await round()).code, 0); // not handed over again by the hook
  s.say({ judge: { decisions: [D({ known: id })] } }); s.transcript([{ type: 'user', promptId: 'p1', message: { content: 'hi' } }]);
  await stop(`${DRAFT} I recommend option A.\nChallenge ${id}: 1 adopted`); await calm(); assert.equal(s.asked('challenge'), 1); assert.equal(r.read(id).answer.kind, 'adopted'); // the item itself, with its line: no second look, and the answer is the author's
});
test('an item that goes out with the line of a look that had nothing to add gets no second look; one that drops the answer line does', async () => {
  reset({}, { compare: { adds: [] } }); const x = await look(); const id = x.out.match(/G-\w{4}/)[0]; assert.match(x.out, /nothing to add/);
  s.say({ judge: { decisions: [D({ known: id })] }, compare: P }); s.transcript([{ type: 'user', promptId: 'p1', message: { content: 'hi' } }]);
  await stop(`${DRAFT} I recommend option A.\nRubric gate ${id}: nothing to add`); await calm(); assert.equal(s.asked('challenge'), 1);
  reset(); const b = (await look()).out.match(/G-\w{4}/)[0]; s.say({ judge: { decisions: [D({ known: b })] }, compare: P }); s.transcript([{ type: 'user', promptId: 'p1', message: { content: 'hi' } }]);
  await stop(`${DRAFT} I recommend option A.\nRubric gate ${b}: nothing to add`); await calm(); assert.equal(s.asked('challenge'), 2); // findings were handed over and the item hides them: looked at again
});
test('a matter that was looked at before is looked at again when its draft is brought', async () => {
  reset(); const a = (await look()).out.match(/G-\w{4}/)[0]; s.say({ judge: { decisions: [D({ known: a })] }, compare: P }); fs.writeFileSync(s.at('draft.md'), `${DRAFT} New figures: 41 files.`);
  const y = await look(); const b = y.out.match(/G-\w{4}/)[0]; assert.notEqual(a, b); assert.ok(y.out.includes('POINT-1')); assert.equal(s.asked('challenge'), 2);
});
test('a closing text that asks the operator about a known matter gets its own look', async () => {
  reset(); const a = (await look()).out.match(/G-\w{4}/)[0]; s.say({ judge: { decisions: [D({ known: a })] }, compare: P }); s.transcript([{ type: 'user', promptId: 'p1', message: { content: 'hi' } }]);
  await stop('Shall I take option A or the other approach? I recommend A.'); await calm(); assert.equal(s.asked('challenge'), 2);
  s.cfg({ scorecard: 'off', recheck_decide: 'off' }); await stop('Shall I take option A or the other approach, again? I recommend A.'); await calm(); assert.equal(s.asked('challenge'), 2);
});
test('nothing to look at, and every way of not looking, says so in one line and ends', async () => {
  reset({}, { judge: { decisions: [] } }); assert.match((await look()).out, /^Rubric gate: no decision found/);
  reset({}, { compare: { adds: [] } }); assert.match((await look()).out, /^Rubric gate G-\w{4}: nothing to add/);
  reset({ challenge: 'record' }); assert.match((await look()).out, /^Rubric gate: not checked, /); assert.equal(s.asked('judge'), 0);
  reset({ gate: 'off' }); assert.match((await look()).out, /^Rubric gate: not checked, /);
  reset({ live_classes: [] }); assert.match((await look()).out, /^Rubric gate: not looked at, not a live class/);
  reset(); const now = Date.now(); fs.writeFileSync(s.at('gate/state/quiet.json'), JSON.stringify({ windows: [{ start: now - 1000, end: now + 600000, setAt: now, run: 'lane', who: 'x' }] })); assert.match((await look()).out, /^Rubric gate: not checked, quiet window until \d\d:\d\d/); assert.equal(r.all().length, 0);
  reset(); assert.match((await look([s.at('none.md')])).out, /^Rubric gate: not checked, the draft .* cannot be read/); assert.match((await look([])).out, /^usage: /);
  reset(); fs.writeFileSync(s.at('fake/judge.json'), '"rubbish"'); const x = await look(); assert.equal(x.code, 0); assert.match(x.out, /^Rubric gate G-\w{4}: not checked, /);
});
test('a text nobody waits for can name a longer wait, before or after --for', async () => {
  for (const args of [[s.at('draft.md'), '--hold', '8', '--for', 'X1 lane'], ['--for', 'X1 lane', s.at('draft.md'), '--hold', '8']]) { reset({}, { ms: { challenge: 2000 } }); const t = JSON.parse(s.env().RUBRIC_GATE_T), x = await look(args, { RUBRIC_GATE_T: JSON.stringify({ ...t, look: 700 }) }); assert.match(x.out, /POINT-1/); assert.ok(!s.log().some((l) => l.ev === 'late')); }
});
test('a look that takes too long lets the draft out marked, and its result follows once as a note', async () => {
  reset({}, { ms: { challenge: 2500 } }); const t = JSON.parse(s.env().RUBRIC_GATE_T), x = await look(undefined, { RUBRIC_GATE_T: JSON.stringify({ ...t, look: 700 }) });
  assert.match(x.out, /^Rubric gate (G-\w{4}): the look is still running after \d+ s/); assert.ok(x.ms < 4000, String(x.ms)); const id = x.out.match(/G-\w{4}/)[0]; assert.ok(s.log().some((l) => l.ev === 'late' && l.id === id));
  await until(() => r.read(id).status === 'ready'); const z = await round(); assert.equal(z.code, 2); assert.match(z.err, /POINT-1[\s\S]*addendum only/); assert.equal((await round()).code, 0);
});
