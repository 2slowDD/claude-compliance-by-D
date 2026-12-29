// Finds what a challenger may read about a project: its document folders and its current code. The code
// tree is looked up at every check. A fixed path goes stale without a sign: in the study it still pointed
// at a tree that was seven weeks old.
import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { dir, readJson } from './common.mjs';

const git = (tree, ...a) => new Promise((r) => execFile('git', ['-C', tree, ...a], { windowsHide: true, timeout: 8000 }, (e, out) => r(e ? '' : out.trim())));
function expand(pattern) { // `*` inside a path segment
  let at = ['']; const seg = pattern.replaceAll('\\', '/').split('/');
  for (const [i, x] of seg.entries()) {
    if (!x.includes('*')) { at = at.map((d) => (i ? `${d}/${x}` : x)); continue; }
    const r = new RegExp(`^${x.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replaceAll('*', '.*')}$`, 'i');
    at = at.flatMap((d) => { try { return fs.readdirSync(`${d}/`).filter((n) => r.test(n)).map((n) => `${d}/${n}`); } catch { return []; } });
  }
  return at;
}
export async function evidence(project, text) {
  const ix = readJson(dir('index.json'))?.[project]; if (!ix) return { folders: [], trees: [], named: [] };
  const plain = String(text).replaceAll('\\', '/').toLowerCase(); const folders = (ix.docs || []).filter((d) => fs.existsSync(d)), trees = [];
  for (const c of ix.code || []) {
    const can = [...new Set(c.trees.flatMap(expand))].filter((t) => fs.existsSync(`${t}/.git`));
    const seen = (await Promise.all(can.map(async (t) => {
      const [url, last] = await Promise.all([git(t, 'config', '--get', 'remote.origin.url'), git(t, 'log', '-1', '--format=%ct %h')]);
      return { tree: t, right: url.replace(/\.git$/, '').split(/[/:]/).pop() === c.repo, at: Number(last.split(' ')[0]) || 0, commit: last.split(' ')[1] };
    }))).filter((t) => t.right && t.commit).sort((a, b) => b.at - a.at);
    const named = seen.slice(1).filter((t) => { const p = t.tree.toLowerCase().split('/'); return plain.includes(p.slice(-2).join('/')); });
    for (const t of [...seen.slice(0, 1), ...named].slice(0, 3)) { const f = c.sub ? `${t.tree}/${c.sub}` : t.tree; if (fs.existsSync(f)) { folders.push(f); trees.push({ tree: t.tree, commit: t.commit }); } }
  }
  return { folders, trees, named: [...new Set(String(text).match(/[\w./\\:-]+\.(?:md|mjs|cjs|js|json|jsonl|php|txt|py|css|toml)\b/g) || [])].slice(0, 40) };
}
