import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { scratch, HOOKS } from './kit.mjs';
import { pathToFileURL } from 'node:url';

const s = scratch(); test.after(() => s.end());
const e = s.env(); for (const k of ['USERPROFILE', 'HOME', 'RUBRIC_GATE_DIR', 'RUBRIC_GATE_CARDS', 'RUBRIC_GATE_T', 'CLAUDE_PID']) process.env[k] = e[k];
delete process.env.CLAUDE_CONFIG_DIR;
const c = await import(pathToFileURL(path.join(HOOKS, 'rubric-gate/common.mjs')));

test('without an override the private folders are under the home folder', () => {
  const d = process.env.RUBRIC_GATE_DIR, k = process.env.RUBRIC_GATE_CARDS; delete process.env.RUBRIC_GATE_DIR; delete process.env.RUBRIC_GATE_CARDS;
  assert.equal(c.dir('config.json'), path.join(os.homedir(), '.claude', 'rubric-gate', 'config.json'));
  assert.equal(c.cards(), path.join(os.homedir(), '.claude', 'goal-cards'));
  process.env.RUBRIC_GATE_DIR = d; process.env.RUBRIC_GATE_CARDS = k;
});
test('config: good, missing, broken, one wrong value, a byte order mark', () => {
  assert.equal(c.config().challenge, 'attach');
  fs.writeFileSync(c.dir('config.json'), '\uFEFF' + JSON.stringify({ ...c.config() })); assert.equal(c.config().bad, undefined);
  s.cfg({ challenge: 'yes' }); assert.match(c.config().bad, /challenge/);
  s.cfg({ live_classes: ['narrow'] }); assert.match(c.config().bad, /live_classes/);
  fs.writeFileSync(c.dir('config.json'), '{'); assert.match(c.config().bad, /not valid JSON/);
  fs.unlinkSync(c.dir('config.json')); assert.match(c.config().bad, /ENOENT/);
  s.cfg({});
});
test('claim is given once', () => { const f = c.dir('state', 'x', 'one'); assert.equal(c.claim(f, 'a'), true); assert.equal(c.claim(f, 'b'), false); });
test('local day: spend is booked on the local day', () => {
  const t = new Date(2026, 0, 5, 23, 59).getTime(); assert.equal(c.day(t), '2026-01-05'); assert.equal(c.day(t + 120000), '2026-01-06');
  c.spend(0.5); c.spend(0.25); assert.equal(c.spent(), 0.75); assert.equal(c.spent(t), 0);
});
test('at most four call places; one of a dead process is taken over', () => {
  const f = [1, 2, 3, 4].map(() => c.takeSlot({ what: 'judge' })); assert.ok(f.every(Boolean)); assert.equal(c.takeSlot({}), null); assert.equal(c.calls().length, 4);
  c.writeJson(f[0], { pid: 999999, at: Date.now() }); assert.equal(c.calls().length, 3); assert.ok(c.takeSlot({})); f.forEach(c.freeSlot); assert.equal(c.calls().length, 0);
});
test('session name: from the session file, else the last title in the transcript; broken inputs give an empty name', () => {
  const sid = 'aaaa1111-0000'; fs.writeFileSync(s.at('home/.claude/sessions', `${process.pid}.json`), JSON.stringify({ sessionId: sid, name: 'X1 lane' }));
  assert.equal(c.sessionName({ session_id: sid }), 'X1 lane');
  const t = s.transcript([{ type: 'custom-title', customTitle: 'old' }, { type: 'user' }, { type: 'custom-title', customTitle: 'X1 other' }, { type: 'user' }]);
  assert.equal(c.sessionName({ session_id: 'bbbb', transcript_path: t }), 'X1 other');
  assert.equal(c.sessionName({ session_id: 'cccc', transcript_path: s.at('none.jsonl') }), '');
  fs.writeFileSync(s.at('half.jsonl'), '{"type":"custom-title","customTi'); assert.equal(c.sessionName({ session_id: 'dddd', transcript_path: s.at('half.jsonl') }), '');
});
test('project: by the match line of a card; no card, no project', () => {
  const p = c.projectOf('X1 lane'); assert.equal(p.key, 'X1'); assert.match(p.card, /^Goal 1/); assert.equal(p.line, 'X1: every page works'); assert.equal(c.projectOf('chat-12'), null);
});
