import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { scratch, HOOKS, FAKE } from './kit.mjs';

const s = scratch(); test.after(() => s.end());
const e = s.env(); for (const k of Object.keys(process.env)) if (/^CLAUDE/.test(k)) delete process.env[k]; Object.assign(process.env, e, { CLAUDE_SECRET_THING: 'x' });
const m = await import(pathToFileURL(path.join(HOOKS, 'rubric-gate/model.mjs')));
const c = await import(pathToFileURL(path.join(HOOKS, 'rubric-gate/common.mjs')));
const ask = (o) => m.call({ what: 'judge', id: 'G-0001', effort: 'low', sys: m.prompt('judge'), input: 'hello', limit: 4000, ...o });
const last = (what) => JSON.parse(fs.readFileSync(s.at('fake', fs.readdirSync(s.at('fake')).filter((f) => f.startsWith(`call-${what}-`)).map((f) => [fs.statSync(s.at('fake', f)).mtimeMs, f]).sort((a, b) => b[0] - a[0])[0][1]), 'utf8'));

test('a plain call: no tools, no settings, no session, no CLAUDE variables, marked as a child', async () => {
  const r = await ask({}); assert.equal(r.text, '{"decisions":[]}'); assert.equal(r.usd, 0.1); assert.equal(c.spent(), 0.1);
  const k = last('judge'); assert.equal(k.args[k.args.indexOf('--tools') + 1], ''); assert.equal(k.args[k.args.indexOf('--setting-sources') + 1], ''); assert.ok(k.args.includes('--no-session-persistence'));
  assert.equal(k.args[k.args.indexOf('--name') + 1], 'rubric-gate-call'); assert.equal(k.child, '1'); assert.ok(!k.claude.includes('CLAUDE_SECRET_THING') && !k.claude.includes('CLAUDE_PID')); assert.equal(c.calls().length, 0);
});
test('a reader: three tools, its folders, every deny pattern absolute, no allow rule', async () => {
  await m.call({ what: 'challenge', id: 'G-0002', effort: 'high', sys: m.prompt('challenge'), input: 'x', roots: [s.at('evidence')], limit: 4000 });
  const a = last('challenge').args; assert.equal(a[a.indexOf('--tools') + 1], 'Read,Grep,Glob'); assert.equal(a[a.indexOf('--add-dir') + 1], s.at('evidence')); assert.ok(!a.includes('--allowedTools')); assert.equal(a[a.indexOf('--permission-mode') + 1], 'default');
  const deny = a[a.indexOf('--disallowedTools') + 1].split(','); for (const p of ['*.pem', '*.key', '*.pfx', '.env*', '*credential*', '*secret*', 'id_rsa*', '*licen[cs]e-data*']) assert.ok(deny.includes(`Read(//**/${p})`), p); assert.ok(deny.includes('Read(~/.claude/**)') && deny.includes('Read(~/.ssh/**)'));
});
test('a reading of the sample is not booked under the ceiling', async () => { const b = c.spent(); await m.call({ what: 'reader', id: 'G-1', effort: 'high', sys: m.prompt('reader'), input: 'x', roots: [], limit: 4000 }); assert.equal(c.spent(), b); });
test('failures: no binary, crash, garbled, error answer, time limit', async () => {
  process.env.CLAUDE_CODE_EXECPATH = s.at('none.exe'); const p = process.env.PATH; process.env.PATH = ''; assert.equal((await ask({})).err, 'no binary'); process.env.PATH = p; process.env.CLAUDE_CODE_EXECPATH = FAKE;
  for (const x of ['CRASH', 'GARBLED', 'ERROR']) { s.say({ judge: x }); assert.ok((await ask({})).err, x); }
  s.say({ judge: { decisions: [] }, ms: { judge: 3000 } }); assert.equal((await ask({ limit: 300 })).err, 'timeout'); s.say({ ms: {} }); assert.equal(c.calls().length, 0);
});
test('no free place, a quiet window and a stop reason', async () => {
  const f = [1, 2, 3, 4].map(() => c.takeSlot({})); assert.equal((await ask({})).owed, 'no free place'); f.forEach(c.freeSlot);
  s.say({ ms: { judge: 3000 } }); let why = null; setTimeout(() => (why = 'session closed'), 300); const t = Date.now(); assert.equal((await ask({ stop: () => why })).stopped, 'session closed'); assert.ok(Date.now() - t < 2000);
  fs.writeFileSync(s.at('gate/state/quiet.json'), JSON.stringify({ windows: [{ start: Date.now() - 1000, end: Date.now() + 60000, setAt: Date.now(), run: 'x' }] })); assert.match((await ask({})).owed, /quiet/);
});
test('things that look like a key', () => {
  for (const t of ['-----BEGIN RSA PRIVATE KEY-----', 'ghp_' + 'a1B2'.repeat(9), 'sk-ant-' + 'x9Y'.repeat(9), 'AKIA' + 'ABCD1234EFGH5678', 'api_key: "9f8e7d6c5b4a"', 'consumer_key = ab12cd34ef56', 'Zx9'.repeat(18)]) assert.notEqual(m.clean(t), t);
  for (const t of ['e2bb1ee7 src/queue/worker.js L1528', '2026-12-29-rubric-gate-design-rev5-frozen-review-r5.md L20', 'the licence key check at key.php:40', '78568e9c32da78568e9c32da78568e9c32da7856']) assert.equal(m.clean(t), t);
});
