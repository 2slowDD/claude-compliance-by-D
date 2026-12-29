// Test kit: a private folder per test, the fake model, and a way to run a hook as the program does.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const HOOKS = path.join(ROOT, 'hooks');
export const FAKE = path.join(ROOT, 'tests', 'rubric-gate', 'fake-claude.mjs');
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const CONFIG = { challenge: 'attach', live_classes: ['narrows', 'asks'], recheck_decide: 'on', sample_rest: 0, daily_usd: 20, check: 'send-back', card: 'on', scorecard: 'on' };
const FAST = { hold: 8000, report: 4000, check: 10000, judge: 4000, brief: 4000, challenge: 6000, compare: 4000, waiter: 12000, slotWait: 300, poll: 30, watch: 60, settle: 200, spent: 300 };

export function scratch(config = {}) {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'rg-test-'));
  const at = (...p) => path.join(base, ...p);
  for (const d of ['gate/state', 'gate/register', 'cards', 'home/.claude/sessions', 'fake', 'evidence']) fs.mkdirSync(at(d), { recursive: true });
  const cfg = (c) => fs.writeFileSync(at('gate/config.json'), JSON.stringify({ ...CONFIG, ...c }));
  cfg(config);
  fs.writeFileSync(at('cards/X1.md'), '<!-- match: ^X1\\b -->\n<!-- line: X1: every page works -->\nGoal 1: every page works.\nSafety bar: no page is damaged.\n');
  fs.writeFileSync(at('gate/index.json'), JSON.stringify({ X1: { docs: [at('evidence')], code: [] } }));
  fs.writeFileSync(at('gate/subagent-line.txt'), 'THE LINE');
  const env = (extra = {}) => {
    const e = { ...process.env };
    for (const k of Object.keys(e)) if (/^(CLAUDE|RUBRIC)/i.test(k)) delete e[k];
    return { ...e, USERPROFILE: at('home'), HOME: at('home'), RUBRIC_GATE_DIR: at('gate'), RUBRIC_GATE_CARDS: at('cards'), RUBRIC_GATE_T: JSON.stringify(FAST),
      CLAUDE_CODE_EXECPATH: FAKE, CLAUDE_CODE_ENTRYPOINT: 'claude-vscode', CLAUDE_PID: String(process.pid), FAKE_DIR: at('fake'), ...extra };
  };
  // What the fake model answers: say({judge: {decisions: [...]}, brief: '...', challenge: '...', compare: {adds: [...]}, ms: {challenge: 500}})
  const say = (o) => { for (const [k, v] of Object.entries(o)) fs.writeFileSync(at('fake', `${k}.json`), JSON.stringify(v)); };
  const asked = (what) => fs.readdirSync(at('fake')).filter((f) => f.startsWith(`call-${what}-`)).length;
  const log = () => { try { return fs.readFileSync(at('gate/log.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l)); } catch { return []; } };
  const register = () => fs.readdirSync(at('gate/register')).filter((f) => /^G-\w+\.json$/.test(f)).map((f) => JSON.parse(fs.readFileSync(at('gate/register', f), 'utf8')));
  const transcript = (lines, name = 't.jsonl') => { fs.writeFileSync(at(name), lines.map((l) => JSON.stringify(l)).join('\n') + '\n'); return at(name); };
  return { at, cfg, env, say, asked, log, register, transcript, end: () => fs.rmSync(base, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }) };
}

// Runs a script of hooks/ with JSON on stdin. Returns {code, out, err, ms, json}.
export function run(script, input, env, args = []) {
  return new Promise((res) => {
    const t = Date.now(); let out = '', err = '';
    const p = spawn(process.execPath, [path.join(HOOKS, script), ...args], { env, windowsHide: true });
    p.stdout.on('data', (d) => (out += d)); p.stderr.on('data', (d) => (err += d));
    p.on('close', (code) => { let json = null; try { json = JSON.parse(out); } catch { /* not JSON */ } res({ code, out, err, ms: Date.now() - t, json }); });
    p.stdin.end(typeof input === 'string' ? input : JSON.stringify(input ?? {}));
  });
}
export async function until(fn, ms = 9000) { const t = Date.now(); for (;;) { const v = await fn(); if (v) return v; if (Date.now() - t > ms) return v; await sleep(40); } }
