import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { ROOT, HOOKS } from './kit.mjs';

const home = fs.mkdtempSync(path.join(os.tmpdir(), 'rg-home-')), at = (...p) => path.join(home, '.claude', ...p); test.after(() => fs.rmSync(home, { recursive: true, force: true, maxRetries: 9 }));
const edits = JSON.parse(fs.readFileSync(path.join(HOOKS, 'rubric-gate/install-edits.json'), 'utf8'));
const w = (f, t) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, t); }, rd = (f) => fs.readFileSync(f, 'utf8');
const RULES = `# Rules\n${edits.filter((e) => e.file === 'CLAUDE.md').map((e) => `para before\n${e.find}\npara after`).join('\n')}\nend\n`, SKILL = `---\nname: prime\n---\n${edits.filter((e) => e.file !== 'CLAUDE.md').map((e) => e.find).join('\n\n')}\n`;
const N = (f) => ({ type: 'command', command: `"node" "C:/x/.claude/hooks/${f}"`, timeout: 5 });
const SETTINGS = { model: 'x', hooks: { PreCompact: [], PreToolUse: [{ matcher: 'Bash', hooks: [N('p20-test-scope-reminder.mjs')] }, { matcher: 'AskUserQuestion', hooks: [N('prime-waiting-signal.mjs')] }], PermissionRequest: [{ hooks: [N('prime-waiting-signal.mjs')] }], UserPromptSubmit: [{ hooks: [N('prime-session-title.mjs')] }] } };
const OLD = 'old signal script\n', priv = path.join(home, 'priv');
w(at('CLAUDE.md'), RULES); w(at('skills/prime/SKILL.md'), SKILL); w(at('settings.json'), JSON.stringify(SETTINGS, null, 2)); w(at('hooks/prime-waiting-signal.mjs'), OLD); w(at('hooks/check-skill-drift.mjs'), 'old drift\n');
w(path.join(priv, 'config.json'), JSON.stringify({ challenge: 'record', check: 'record', live_classes: ['narrows', 'asks'], recheck_decide: 'on', sample_rest: 15, daily_usd: 20, card: 'on', scorecard: 'on' })); w(path.join(priv, 'index.json'), '{}'); w(path.join(priv, 'subagent-line-A.txt'), 'A'); w(path.join(priv, 'subagent-line-B.txt'), 'B'); w(path.join(priv, 'goal-cards/X1.md'), 'c');
const run = (...a) => spawnSync(process.execPath, [path.join(HOOKS, 'rubric-gate/install.mjs'), ...a, '--home', home], { encoding: 'utf8' });
const cmds = (s) => Object.entries(s.hooks).flatMap(([ev, g]) => g.flatMap((x) => x.hooks.map((h) => `${ev}|${x.matcher || ''}|${path.basename(h.command.replaceAll('"', ''))}|${h.asyncRewake ? 'wake' : ''}|${h.timeout}`)));

test('check changes nothing', () => { const r = run('check', '--private', priv, '--line', 'B'); assert.equal(r.status, 0, r.stdout + r.stderr); assert.equal(rd(at('CLAUDE.md')), RULES); assert.ok(!fs.existsSync(at('rubric-gate'))); });
test('install: entries, files, switches, line and sentences; a copy of settings.json beside it', () => {
  const r = run('install', '--private', priv, '--line', 'B', '--live', 'narrows', '--recheck', 'off', '--usd', '12'); assert.equal(r.status, 0, r.stdout + r.stderr); const s = JSON.parse(rd(at('settings.json'))), c = cmds(s);
  for (const x of ['PreToolUse|SendMessage|AskUserQuestion|rubric-gate.mjs||200', 'PreToolUse|SubagentHandback|rubric-gate.mjs||60', 'SubagentStop||rubric-gate.mjs||60', 'PostToolBatch||rubric-gate.mjs|wake|960', 'Stop||rubric-gate.mjs|wake|960', 'UserPromptSubmit||rubric-gate.mjs||5', 'UserPromptSubmit||goal-card.mjs||5', 'SubagentStart||goal-card.mjs||5', 'SessionStart||goal-card.mjs||5']) assert.ok(c.includes(x), `${x}\n${c.join('\n')}`);
  assert.ok(!c.includes('PreToolUse|AskUserQuestion|prime-waiting-signal.mjs||5')); assert.ok(c.includes('PreToolUse|Bash|p20-test-scope-reminder.mjs||5')); assert.equal(s.model, 'x'); assert.ok(fs.readdirSync(at()).some((f) => /^settings\.json\.bak-rubric-gate-/.test(f)));
  const cfg = JSON.parse(rd(at('rubric-gate/config.json'))); assert.deepEqual([cfg.live_classes, cfg.recheck_decide, cfg.daily_usd, cfg.challenge], [['narrows'], 'off', 12, 'record']); assert.equal(rd(at('rubric-gate/subagent-line.txt')), 'B'); assert.ok(fs.existsSync(at('hooks/rubric-gate/prompts/judge.txt')) && fs.existsSync(at('goal-cards/X1.md')));
  assert.match(rd(at('CLAUDE.md')), /only the six-line rule applies/); assert.match(rd(at('CLAUDE.md')), /\| P19 \| \(by hook\) \|/); assert.equal(rd(at('hooks/prime-waiting-signal.mjs')), rd(path.join(HOOKS, 'prime-waiting-signal.mjs'))); assert.equal(run('install', '--private', priv, '--line', 'B').status, 1);
});
test('the way back: later changes of others stay, everything of the gate goes, what it removed is back', () => {
  const s = JSON.parse(rd(at('settings.json'))); s.hooks.PreToolUse.push({ matcher: 'Later', hooks: [N('later.mjs')] }); s.later = 1; w(at('settings.json'), JSON.stringify(s, null, 2)); w(at('CLAUDE.md'), rd(at('CLAUDE.md')).replace('end\n', 'a later sentence\nend\n'));
  const r = run('undo'); assert.equal(r.status, 0, r.stdout + r.stderr); const b = JSON.parse(rd(at('settings.json'))), c = cmds(b); assert.ok(!c.some((x) => /rubric-gate|goal-card/.test(x))); assert.ok(c.includes('PreToolUse|AskUserQuestion|prime-waiting-signal.mjs||5') && c.includes('PreToolUse|Later|later.mjs||5')); assert.equal(b.later, 1); assert.deepEqual(b.hooks.PreCompact, []); assert.ok(!('PostToolBatch' in b.hooks) && !('Stop' in b.hooks));
  assert.equal(rd(at('CLAUDE.md')), RULES.replace('end\n', 'a later sentence\nend\n')); assert.equal(rd(at('skills/prime/SKILL.md')), SKILL); assert.equal(rd(at('hooks/prime-waiting-signal.mjs')), OLD);
});
test('--no-rules leaves the rules alone and works without the other hooks', () => {
  const h = fs.mkdtempSync(path.join(os.tmpdir(), 'rg-plain-')); w(path.join(h, '.claude/settings.json'), '{}'); const go = (...a) => spawnSync(process.execPath, [path.join(HOOKS, 'rubric-gate/install.mjs'), ...a, '--home', h], { encoding: 'utf8' });
  assert.equal(go('install', '--private', priv, '--line', 'A').status === 0, false); assert.equal(go('install', '--private', priv, '--line', 'A', '--no-rules').status, 0); assert.ok(!fs.existsSync(path.join(h, '.claude/hooks/prime-waiting-signal.mjs'))); assert.equal(go('undo').status, 0); assert.deepEqual(JSON.parse(rd(path.join(h, '.claude/settings.json'))), { hooks: {} }); fs.rmSync(h, { recursive: true, force: true });
});
test('a file with Windows line ends keeps them', async () => { const { applyEdits } = await import('../../hooks/rubric-gate/install.mjs'); const e = [{ id: 'x', find: '\nb\n', put: '\nc\nb\n' }], r = applyEdits('a\r\nb\r\nd', e); assert.equal(r.text, 'a\r\nc\r\nb\r\nd'); assert.equal(applyEdits(r.text, e, true).text, 'a\r\nb\r\nd'); });
test('a sentence that somebody changed since is named and left alone', () => { run('install', '--private', priv, '--line', 'A'); assert.ok(!/six-line/.test(rd(at('CLAUDE.md')))); w(at('CLAUDE.md'), rd(at('CLAUDE.md')).replace('take no messages', 'accept no messages')); const r = run('undo'); assert.equal(r.status, 1); assert.match(r.stdout, /not found: P23/); assert.match(rd(at('CLAUDE.md')), /accept no messages/); });
test('a dialog signals prime when it opens, once the gate is installed', () => {
  const p = path.join(home, '.claude/prime'); fs.mkdirSync(p, { recursive: true }); const go = (o) => spawnSync(process.execPath, [path.join(HOOKS, 'prime-waiting-signal.mjs')], { input: JSON.stringify({ session_id: 'sssssssss', ...o }), env: { ...process.env, USERPROFILE: home, HOME: home } }), n = () => { try { return fs.readdirSync(path.join(p, 'signals')).length; } catch { return 0; } };
  go({ hook_event_name: 'PermissionRequest', tool_name: 'AskUserQuestion' }); assert.equal(n(), 1); assert.match(rd(path.join(p, 'signals', fs.readdirSync(path.join(p, 'signals'))[0])), /question dialog/); go({ hook_event_name: 'PermissionRequest', tool_name: 'Bash' }); assert.equal(n(), 2);
});
test('drift: a changed or missing file of the gate is named', () => {
  const h = fs.mkdtempSync(path.join(os.tmpdir(), 'rg-drift-')), go = () => spawnSync(process.execPath, [path.join(HOOKS, 'check-skill-drift.mjs')], { encoding: 'utf8', env: { ...process.env, USERPROFILE: h, HOME: h } }).stdout; for (const d of ['claude-compliance-by-D/hooks', '.claude/hooks']) fs.cpSync(HOOKS, path.join(h, d), { recursive: true }); fs.mkdirSync(path.join(h, 'claude-compliance-by-D/skills')); assert.equal(go(), '');
  fs.appendFileSync(path.join(h, '.claude/hooks/rubric-gate/prompts/judge.txt'), 'x'); fs.unlinkSync(path.join(h, '.claude/hooks/rubric-gate/quiet.mjs')); assert.match(go(), /rubric-gate\/prompts\/judge\.txt/); assert.match(go(), /rubric-gate\/quiet\.mjs: NOT INSTALLED/); fs.rmSync(h, { recursive: true, force: true });
});
test('the skill in the repo is the old one with the edits in it', () => { const t = rd(path.join(ROOT, 'skills/prime/SKILL.md')).replaceAll('\r\n', '\n'); for (const e of edits.filter((x) => x.file !== 'CLAUDE.md')) assert.equal(t.split(e.put).length, 2, e.id); });
test('an install that stopped half-way between the rules and the skill is taken back whole', () => {
  w(at('CLAUDE.md'), RULES); w(at('skills/prime/SKILL.md'), SKILL); const before = rd(at('settings.json')); assert.equal(run('install', '--private', priv, '--line', 'B').status, 0); const f = at('rubric-gate/undo.json'), u = JSON.parse(rd(f)); assert.equal(u.whole, true); delete u.whole; w(f, JSON.stringify(u)); w(at('skills/prime/SKILL.md'), SKILL); w(at('settings.json'), before);
  const r = run('undo'); assert.equal(r.status, 0, r.stdout + r.stderr); assert.equal(rd(at('CLAUDE.md')), RULES); assert.equal(rd(at('skills/prime/SKILL.md')), SKILL); assert.deepEqual(JSON.parse(rd(at('settings.json'))), JSON.parse(before));
});
