import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { scratch, HOOKS } from './kit.mjs';

const s = scratch(); test.after(() => s.end()); process.env.RUBRIC_GATE_DIR = s.at('gate');
const { evidence } = await import(pathToFileURL(path.join(HOOKS, 'rubric-gate/evidence.mjs')));
const tree = (name, date, repo = 'worker') => { const d = s.at('trees', name); fs.mkdirSync(path.join(d, 'src'), { recursive: true }); fs.writeFileSync(path.join(d, 'src/a.js'), name);
  const g = (...a) => execFileSync('git', ['-C', d, '-c', 'user.name=t', '-c', 'user.email=t@example.com', ...a], { env: { ...process.env, GIT_AUTHOR_DATE: date, GIT_COMMITTER_DATE: date }, stdio: 'pipe' });
  g('init', '-q'); g('remote', 'add', 'origin', `https://example.com/x/${repo}.git`); g('add', '.'); g('commit', '-qm', 'x'); };
tree('old', '2026-01-01T10:00:00Z'); tree('new', '2026-03-01T10:00:00Z'); tree('lane-7', '2026-02-01T10:00:00Z'); tree('foreign', '2026-06-01T10:00:00Z', 'worker-two'); fs.mkdirSync(s.at('trees/plain'));
fs.writeFileSync(s.at('gate/index.json'), JSON.stringify({ X1: { docs: [s.at('evidence'), s.at('gone')], code: [{ repo: 'worker', sub: 'src', trees: [s.at('trees/*').replaceAll('\\', '/')] }] } }));
const names = (e) => e.trees.map((t) => path.basename(t.tree));

test('the newest tree of the right repository, existing folders only', async () => {
  const e = await evidence('X1', 'nothing named'); assert.deepEqual(names(e), ['new']); assert.match(e.trees[0].commit, /^[0-9a-f]{7,}$/); assert.equal(e.folders.length, 2); assert.ok(e.folders.some((f) => f.replaceAll('\\', '/').endsWith('trees/new/src')) && !e.folders.some((f) => f.includes('gone')));
});
test('a tree named in the message comes along; file names are listed', async () => { const e = await evidence('X1', 'in trees\\lane-7 see src/a.js L3 and notes.md'); assert.deepEqual(names(e), ['new', 'lane-7']); assert.deepEqual(e.named, ['src/a.js', 'notes.md']); });
test('unknown project or no index: nothing to read', async () => { assert.deepEqual(await evidence('X9', 'x'), { folders: [], trees: [], named: [] }); });
