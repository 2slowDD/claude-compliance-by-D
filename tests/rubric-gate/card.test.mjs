import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { scratch, run } from './kit.mjs';

const s = scratch(); test.after(() => s.end());
const named = (n) => s.transcript([{ type: 'custom-title', customTitle: n }], `${n.replace(/\W/g, '')}.jsonl`);
const hook = (o) => run('goal-card.mjs', { session_id: 's1', prompt_id: 'p', ...o }, s.env()).then((x) => { assert.equal(x.code, 0); return x.json?.hookSpecificOutput?.additionalContext || ''; });
const start = (n, o = {}) => hook({ hook_event_name: 'SubagentStart', agent_id: 'a', agent_type: 'Explore', transcript_path: named(n), ...o });
const prompt = (n, o = {}) => hook({ hook_event_name: 'UserPromptSubmit', prompt: 'hi', transcript_path: named(n), ...o });

test('a subagent gets the card and the line; without a card the line', async () => { const t = await start('X1 lane'); assert.match(t, /Goal 1: every page works[\s\S]*THE LINE/); assert.ok(!t.includes('<!--')); assert.match(await start('chat-1'), /^THE LINE$/); });
test('card off keeps the line; a broken config keeps both; without the text file the built-in line goes out', async () => {
  s.cfg({ card: 'off' }); assert.match(await start('X1 lane'), /^THE LINE$/); fs.writeFileSync(s.at('gate/config.json'), '{'); assert.match(await start('X1 lane'), /Goal 1[\s\S]*THE LINE/);
  s.cfg({}); fs.renameSync(s.at('gate/subagent-line.txt'), s.at('gate/x')); assert.match(await start('X1 lane'), /If you choose between approaches or recommend one: name the end goal\(s\) first/); fs.renameSync(s.at('gate/x'), s.at('gate/subagent-line.txt'));
});
test('a session gets its card once, again when it changed or after a compaction, never on a wake', async () => {
  assert.equal(await prompt('X1 lane', { session_id: 's2', prompt: '<task-notification>\n<summary>Stop hook feedback</summary>' }), ''); assert.match(await prompt('X1 lane', { session_id: 's2' }), /Goal 1/); assert.equal(await prompt('X1 lane', { session_id: 's2' }), '');
  assert.match(await hook({ session_id: 's2', hook_event_name: 'SessionStart', source: 'compact', transcript_path: named('X1 lane') }), /Goal 1/); assert.equal(await prompt('X1 lane', { session_id: 's2' }), ''); assert.equal(await hook({ session_id: 's2', hook_event_name: 'SessionStart', source: 'startup', transcript_path: named('X1 lane') }), '');
  fs.appendFileSync(s.at('cards/X1.md'), 'Limit: new.\n'); assert.match(await prompt('X1 lane', { session_id: 's2' }), /Limit: new/);
});
test('no card: told once to name the goal and where it was read; prime gets one line per project', async () => {
  assert.match(await prompt('chat-1', { session_id: 's3' }), /name the project's end goal and where you read it/); assert.equal(await prompt('chat-1', { session_id: 's3' }), ''); fs.writeFileSync(s.at('cards/prime.md'), '<!-- match: ^prime$ -->\n<!-- line: -->\nYou route decisions.\n');
  assert.match(await prompt('prime', { session_id: 's4' }), /You route decisions\.[\s\S]*X1: every page works/);
});
test('broken inputs say nothing', async () => { for (const i of ['', '{', { hook_event_name: 'SubagentStart' }]) { const x = await run('goal-card.mjs', i, s.env()); assert.equal(x.code, 0); } });
