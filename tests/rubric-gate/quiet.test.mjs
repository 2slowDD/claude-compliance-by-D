import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { scratch, run, HOOKS } from './kit.mjs';

const s = scratch(); test.after(() => s.end());
Object.assign(process.env, { RUBRIC_GATE_DIR: s.at('gate'), RUBRIC_GATE_CARDS: s.at('cards') });
const q = await import(pathToFileURL(path.join(HOOKS, 'rubric-gate/quiet.mjs')));
const M = 60000, H = 60 * M, now = Date.now();
const put = (...w) => fs.writeFileSync(s.at('gate/state/quiet.json'), JSON.stringify({ windows: w.map((x) => ({ setAt: now, run: 'lane', who: 'prime', ...x })) }));
const cli = (...a) => run('rubric-gate/quiet.mjs', '', s.env(), a);
const hm = (t) => { const d = new Date(t); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };

test('before the start, inside, overdue at a quarter more, gone at the hard cap', () => {
  put({ start: now, end: now + 2 * H });
  assert.equal(q.quiet(now - M), null); assert.equal(q.quiet(now + H).state, 'quiet'); assert.equal(q.quiet(now + 2.2 * H).state, 'quiet');
  assert.equal(q.quiet(now + 2.6 * H).state, 'overdue'); assert.equal(q.quiet(now + 4 * H + M), null);
});
test('the hard cap is at least one hour past the end', () => { put({ start: now, end: now + 10 * M }); assert.equal(q.quiet(now + 60 * M).state, 'overdue'); assert.equal(q.quiet(now + 71 * M), null); });
test('two windows: quiet until both are closed', () => { put({ start: now, end: now + H }, { start: now + H, end: now + 2 * H }); assert.equal(q.quiet(now + 90 * M).w.start, now); });
test('wrong files do not silence the gate and are named once', () => {
  put({ start: now + 30 * H, end: now + 31 * H }); assert.equal(q.quiet(now + 30.5 * H), null);
  put({ start: now, end: now + 4 * H }); assert.equal(q.quiet(now + H), null);
  put({ start: now, end: now + 4 * H, go: '10:15' }); assert.equal(q.quiet(now + H).state, 'quiet');
  fs.writeFileSync(s.at('gate/state/quiet.json'), '{broken'); assert.equal(q.quiet(now), null); q.sweep(now); q.sweep(now);
  assert.equal(s.log().filter((r) => r.ev === 'quiet' && r.what === 'ignored').length, 1);
});
test('a window nobody closed is named by the sweep', () => { put({ start: now - 5 * H, end: now - 4 * H }); q.sweep(now); assert.ok(s.log().some((r) => r.what === 'never closed' && r.run === 'lane')); assert.equal(q.quiet(now), null); });
test('the overdue note goes to prime once, or without prime to the session that set the window', () => {
  put({ start: now - 90 * M, end: now - 30 * M, session: 'sss' });
  assert.equal(q.overdueNote('zzz', 'X1 lane'), ''); assert.match(q.overdueNote('ppp', 'prime'), /extend.*done/s); assert.equal(q.overdueNote('ppp', 'prime'), '');
  put({ start: now - 90 * M, end: now - 31 * M, session: 'sss' }); assert.match(q.overdueNote('sss', 'X1 lane'), /past its end/);
});
test('command line: set, show, second kept, third refused, extend, done, refusals', async () => {
  fs.rmSync(s.at('gate/state/quiet.json'), { force: true });
  const base = new Date(); if (base.getHours() > 20) return; // the times below must lie on today's date
  const r = await cli('set', hm(now), hm(now + H), 'lane A'); assert.match(r.out, /lane A/); assert.match(r.out, /0 calls running/); assert.equal(r.code, 0);
  assert.equal((await cli('set', hm(now + H), hm(now + 2 * H), 'lane B')).code, 0);
  const third = await cli('set', hm(now + 2 * H), hm(now + 3 * H), 'lane C'); assert.equal(third.code, 1); assert.match(third.out, /lane A[\s\S]*lane B/);
  assert.match((await cli('extend', hm(now + 1.5 * H))).out, /runs into .*lane B/); assert.match((await cli('show')).out, /lane A[\s\S]*lane B/);
  assert.match((await cli('done')).out, /lane A/); await cli('done'); assert.match((await cli('show')).out, /no quiet window/);
  assert.equal((await cli('set', hm(now + H), hm(now), 'x')).code, 1); assert.equal((await cli('set', '25:00', '26:00', 'x')).code, 1); assert.equal((await cli('done')).code, 1);
});
test('longer than three hours needs the operator go, also through extend', async () => {
  if (new Date().getHours() > 18) return;
  assert.equal((await cli('set', hm(now), hm(now + 4 * H), 'long')).code, 1);
  assert.equal((await cli('set', hm(now), hm(now + 2 * H), 'long')).code, 0); assert.equal((await cli('extend', hm(now + 4 * H))).code, 1);
  assert.equal((await cli('extend', hm(now + 4 * H), '--operator-go', '10:15')).code, 0); await cli('done');
});
