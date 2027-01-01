// node --test tests/prime/   (no model call: the script runs as prime runs it, on transcripts in a scratch home)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const SCRIPT = fileURLToPath(new URL('../../skills/prime/scripts/day-end-check.mjs', import.meta.url));
const home = fs.mkdtempSync(path.join(os.tmpdir(), 'day-end-'));
const dir = path.join(home, '.claude', 'projects', 'p');
fs.mkdirSync(dir, { recursive: true });
test.after(() => fs.rmSync(home, { recursive: true, force: true }));

let id = 0;
const turn = (tokens, model = 'claude-opus-5-6') => ({ type: 'assistant', message: { id: `m${++id}`, model, usage: { input_tokens: 2, cache_read_input_tokens: tokens - 2, cache_creation_input_tokens: 0 } } });
const compaction = (preTokens) => ({ type: 'system', subtype: 'compact_boundary', compactMetadata: { preTokens } });
function transcript(name, rows) {
  const file = path.join(dir, `${++id}.jsonl`);
  fs.writeFileSync(file, [...(name ? [{ type: 'custom-title', customTitle: name }] : []), ...rows].map((r) => JSON.stringify(r)).join('\n') + '\n');
  return file;
}
function check(arg, env = {}) {
  const base = { ...process.env, HOME: home, USERPROFILE: home }; delete base.DAYEND_READ;
  const r = spawnSync(process.execPath, [SCRIPT, arg], { env: { ...base, ...env }, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  return { out: r.stdout, verdict: /VERDICT\s*: (\w+)/.exec(r.stdout)?.[1] };
}

test('a large tab with a long rest hands over', () => {
  transcript('large', [turn(100000), turn(300000)]);
  assert.equal(check('large:60:40000').verdict, 'HANDOVER');
});
test('a small rest resumes, however large the tab is', () => {
  transcript('small rest', [turn(100000), turn(300000)]);
  assert.equal(check('small rest:15').verdict, 'RESUME');
});
test('a tab near its start size resumes', () => {
  transcript('fresh', [turn(100000), turn(120000)]);
  assert.equal(check('fresh:60:40000').verdict, 'RESUME');
});
// 180k now, growing 1k a round, 60 rounds left: resuming costs 200k at 0.05 (handover 118k + margin 100k) and 320k at 0.1 (172k + 100k)
const middle = (model) => [turn(100000, model), compaction(367000), turn(179000, model), turn(180000, model)];
test('Opus 5.6 is priced with its measured cached read of 0.05, other models with 0.1', () => {
  transcript('opus', middle());
  transcript('other', middle('claude-fable-5-2'));
  const opus = check('opus:60:40000'), other = check('other:60:40000');
  assert.match(opus.out, /cached read 0\.05 \(measured/);
  assert.match(other.out, /cached read 0\.1 \(list price, not measured/);
  assert.deepEqual([opus.verdict, other.verdict], ['RESUME', 'HANDOVER']);
});
test('DAYEND_READ overrides the price of every model', () => {
  transcript('override', middle());
  assert.equal(check('override:60:40000', { DAYEND_READ: '0.1' }).verdict, 'HANDOVER');
});
test('a tab with an automatic name is found by its transcript path', () => {
  const file = transcript(null, [turn(100000), turn(300000)]);
  const r = check(`${file}:60:40000`);
  assert.equal(r.verdict, 'HANDOVER');
  assert.match(r.out, /N 60 · R 40k/);
});
test('after a compaction the context counts from there, and subagent turns never count', () => {
  transcript('compacted', [turn(100000), turn(360000), compaction(367000), turn(125000), { ...turn(900000), isSidechain: true }]);
  const r = check('compacted:60:40000');
  assert.match(r.out, /C now 125k · B start 100k · W 367k/);
  assert.equal(r.verdict, 'RESUME');
});
// 144k now, 6k a round: resuming costs 288k (handover 107k + margin 100k); "compacts at once" would leave out the 40 rounds and say RESUME
test('a tab that never compacted is not taken to compact at once', () => {
  transcript('never compacted', [turn(60000), ...Array.from({ length: 14 }, (_, i) => turn(66000 + i * 6000))]);
  const r = check('never compacted:30:12000');
  assert.match(r.out, /W 367k \(no compaction seen: assumed\)/);
  assert.equal(r.verdict, 'HANDOVER');
});
test('a name nobody has is reported, not guessed', () => {
  const r = check('nobody');
  assert.match(r.out, /nobody: NOT FOUND/);
  assert.equal(r.verdict, undefined);
});
