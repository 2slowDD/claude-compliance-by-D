import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { scratch, run, HOOKS, CONFIG } from './kit.mjs';

const s = scratch(); test.after(() => s.end()); Object.assign(process.env, s.env());
const load = (f) => import(pathToFileURL(path.join(HOOKS, `rubric-gate/${f}.mjs`))); const m = await load('scorecard'), p = await load('sample'), c = await load('common');
const k = (o) => ({ ev: 'check', id: 'G-1', status: 'done', how: 'complete', cls: 'narrows', decisions: 1, missing: [], points: 0, usd: 1, ...o });
const DAYROWS = [k({ id: 'G-1' }), k({ id: 'G-2', status: 'ready', points: 3, missing: ['ladder'] }), k({ id: 'G-3', status: 'ready', points: 2, missing: ['end_goal'], decisions: 2 }), k({ id: 'G-4', status: 'passed', how: 'not a live class', cls: 'rest' }), k({ id: 'G-5', status: 'none', how: 'no decision', decisions: 0, usd: 0.03 }), k({ id: 'G-6', status: 'known', decisions: 0, usd: 0.03 }),
  { ev: 'sentback', id: 'G-2', channel: 'message', missing: ['ladder'], waited: 120 }, { ev: 'sentback', id: 'G-3', channel: 'message', missing: ['end_goal'], waited: 60 }, { ev: 'resent', id: 'G-2', missing: 0 }, { ev: 'answer', id: 'G-2', kind: 'adopted' }, { ev: 'answer', id: 'G-3', kind: 'test first' }, { ev: 'answer', id: 'G-9', kind: 'check wrong' }, { ev: 'late', id: 'G-3' }];

test('the line equals the count by hand', () => {
  assert.equal(m.scoreLine(DAYROWS, { cfg: { ...CONFIG, week_percent_usd: 40 }, label: '28 Dec', share: 2.4 }), 'Rubric, 28 Dec: 4 texts with a decision · 2 complete at first · 1 fixed after a send-back · 1 went out incomplete · 3 looked at: 1 finding adopted, 1 to be tested, 0 not taken · 1 finding called wrong · 1 not checked in time · used 2.4 % of the day\'s total use (it stops at 10 %), 0.1 % of the weekly limit · held 3 min');
  assert.equal(m.scoreLine(DAYROWS.filter((r) => r.ev === 'check'), { cfg: { ...CONFIG, challenge: 'record', check: 'record' }, label: '28 Dec', share: 2.4 }), 'Rubric, 28 Dec (trial, nothing is held back): 4 texts with a decision · 2 complete at first · 2 would have been sent back as incomplete · 3 looked at, 2 with something to say · used 2.4 % of the day\'s total use (it stops at 10 %)');
});
test('the line counts findings, not answers', () => {
  const l = m.scoreLine([...DAYROWS.filter((r) => r.ev !== 'answer'), { ev: 'answer', id: 'G-2', kind: 'adopted', each: ['test first', 'adopted', 'adopted', 'not taken'] }], { cfg: CONFIG, label: 'x' });
  assert.match(l, /: 2 findings adopted, 1 to be tested, 1 not taken/); assert.ok(!l.includes('called wrong'));
});
test('a complete text that came back for findings alone is not counted as repaired', () => {
  const l = m.scoreLine([k({ id: 'G-1', points: 5, status: 'ready' }), { ev: 'sentback', id: 'G-1', channel: 'message', missing: [], waited: 157 }, { ev: 'resent', id: 'G-1', missing: 0 }], { cfg: CONFIG, label: 'x' });
  assert.match(l, /1 text with a decision · 1 complete at first · 0 fixed after a send-back · 0 went out incomplete/);
});
test('every warning of the scorecard', () => {
  const w = (rowsOfDay, o = {}) => m.warnings({ rowsOfDay, allRows: rowsOfDay, cfg: CONFIG, prompts: 50, owed: 0, ...o }).join('\n');
  assert.equal(w(DAYROWS), ''); assert.match(w([k({ status: 'error', how: 'timeout' }), k({ status: 'error', how: 'timeout' }), k({})]), /NOT WORKING[\s\S]*timeout[\s\S]*Decisions go out unchecked/); assert.match(w([]), /NOT WORKING[\s\S]*nothing was logged/); assert.equal(w([], { prompts: 0 }), '');
  assert.match(w([], { cfg: { bad: 'config.json: ENOENT' } }), /NOT WORKING[\s\S]*ENOENT/); assert.match(w([...DAYROWS, { ev: 'quiet', what: 'ignored', run: 'r', why: 'its end is before its start' }]), /NOT WORKING|quiet window "r" was ignored/); assert.match(w([...DAYROWS, { ev: 'quiet', what: 'never closed', run: 'lane' }]), /quiet window "lane" was never closed/);
  assert.match(w([...DAYROWS, { ev: 'quiet', what: 'done', run: 'lane', from: 0, to: 5400000 }]), /quiet for 1\.5 h/); assert.match(w(DAYROWS, { owed: 2 }), /2 checks still owed/); assert.match(w([...DAYROWS, { ev: 'lost', id: 'G-7' }]), /1 owed check lost/); assert.match(w([...DAYROWS, { ev: 'class off', cls: 'asks', why: '1 of 15' }]), /asks.*switched off/);
});
test('a class that authors seldom take up asks for the sample; one that pays does not', () => {
  const many = (yes) => Array.from({ length: 20 }, (_, i) => [k({ id: `G-${i}`, status: 'ready', points: 1 }), { ev: 'answer', id: `G-${i}`, cls: 'narrows', kind: i < yes ? 'adopted' : 'not taken' }]).flat();
  const w = (r) => m.warnings({ rowsOfDay: DAYROWS, allRows: r, cfg: CONFIG, prompts: 9, owed: 0 }).join('\n'); assert.match(w(many(3)), /sample\.mjs narrows/); assert.equal(w(many(4)), '');
});
test('the note comes once a day and names the day before', async () => { const y = Date.now() - 86400000; fs.writeFileSync(s.at('gate/log.jsonl'), DAYROWS.map((r) => JSON.stringify({ at: y, ...r })).join('\n') + '\n'); const n = await m.scorecardNote(); assert.match(n, /first line of your reply[\s\S]*4 texts with a decision/); assert.equal(await m.scorecardNote(), ''); });
test('the bars: five on, one off, between them the operator', () => { assert.deepEqual([0, 1, 2, 4, 5, 9].map((n) => p.bar(n, 15)), ['off', 'off', 'operator', 'operator', 'on', 'on']); });
test('the count takes only points that hold, are new and were handed over', () => {
  const pt = (o) => ({ what: 'x', holds: 'yes', in_message: false, effect: 'pick', handed: true, ...o });
  assert.deepEqual(p.count([[pt({})], [pt({ handed: false })], [pt({ in_message: true })], [pt({ holds: 'no' })], [pt({ holds: 'open' })], [pt({ effect: 'test' })]]), { read: 6, changed: 1, tests: 1, lost: 1, open: 1, wrong: 1, handed: 5 });
});
test('one changed pick in fifteen switches the class off in the real config file, two do not', async () => {
  const r = await load('register'); for (let i = 0; i < 15; i++) { const id = r.create({ session: 's', name: 'X1', project: 'X1', channel: 'message', head: 'DECIDE?', text: 't', pid: 0 }); r.update(id, { status: 'ready', cls: 'asks', decisions: [{ subject: 'q' }], news: [0], challenge: 'C', points: [{ what: 'P', changes: 'pick' }], evidence: { folders: [] }, reading: [{ what: 'P', holds: 'yes', in_message: false, effect: i < 2 ? 'pick' : 'nothing', handed: true }] }); }
  assert.match((await run('rubric-gate/sample.mjs', '', s.env(), ['asks', '--from-files'])).out, /2 of 15/); assert.deepEqual(c.config().live_classes, ['narrows', 'asks']); const one = r.all().find((x) => x.reading?.[0].effect === 'pick'); r.update(one.id, { reading: [{ ...one.reading[0], effect: 'nothing' }] });
  assert.match((await run('rubric-gate/sample.mjs', '', s.env(), ['asks', '--from-files'])).out, /1 of 15[\s\S]*switched off/); assert.deepEqual(c.config().live_classes, ['narrows']);
});
