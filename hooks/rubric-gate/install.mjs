// Installs the rubric gate into ~/.claude, and takes it out again with one command.
//
//   node install.mjs check   --private <dir> --line A|B        prints every change, writes nothing
//   node install.mjs install --private <dir> --line A|B [--live narrows,asks] [--recheck on|off]
//   node install.mjs undo
//
// --no-rules leaves CLAUDE.md and the prime skill alone: for a machine without the rules of this repo.
// The way back does not restore an old copy: by then others have changed the same files. It takes out the
// gate's own hook entries, swaps each sentence it put in for the old wording, puts back the entry and the
// scripts it replaced, and names whatever it could not find. The private folder (log, register) stays.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { wrongKeys } from './common.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), HOOKS = path.dirname(HERE);
const VALUES = ['home', 'private', 'line', 'live', 'recheck'];
const GATE = /[\\/]hooks[\\/](?:rubric-gate|goal-card)\.mjs/;
const rd = (f) => fs.readFileSync(f, 'utf8'), wr = (f, t) => { let mode = 0o600; try { mode = fs.statSync(f).mode & 0o777; } catch { /* a new file is for its owner */ }
  fs.mkdirSync(path.dirname(f), { recursive: true, mode: 0o700 }); const tmp = `${f}.new`; fs.rmSync(tmp, { force: true }); fs.writeFileSync(tmp, t, { mode });
  for (let i = 0; ; i++) try { fs.renameSync(tmp, f); return; } catch (e) { if (i > 40) { fs.rmSync(tmp, { force: true }); throw e; } Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 25); } }; // Windows refuses while somebody reads the file

// `half`: the way back out of an install that stopped in the middle; the old wording may still stand there.
export function applyEdits(text, edits, back = false, half = false) {
  const crlf = text.includes('\r\n'), done = [], missing = []; text = text.replaceAll('\r\n', '\n');
  for (const e of edits) { const [from, to] = back ? [e.put, e.find] : [e.find, e.put]; if (half && text.split(to).length === 2 && (e.find.includes(e.put) || !text.includes(e.put))) done.push(e.id); else if (text.split(from).length === 2) { text = text.replace(from, () => to); done.push(e.id); } else missing.push(e.id); }
  return { text: crlf ? text.replaceAll('\n', '\r\n') : text, done, missing };
}
export function addEntries(settings, node, home) {
  const s = structuredClone(settings), h = (s.hooks ??= {}), cmd = (f) => { const [file, ...args] = f.split(' '); return [`"${node.replaceAll('\\', '/')}" "${home.replaceAll('\\', '/')}/.claude/hooks/${file}"`, ...args].join(' '); }, removed = [], had = Object.keys(h);
  h.PreToolUse = (h.PreToolUse || []).filter((g, i) => { const own = g.matcher === 'AskUserQuestion' && g.hooks.every((x) => /prime-waiting-signal\.mjs/.test(x.command)); if (own) removed.push({ event: 'PreToolUse', index: i, group: g }); return !own; });
  const add = (ev, f, timeout, matcher, more = {}) => (h[ev] ??= []).push({ ...(matcher ? { matcher } : {}), hooks: [{ type: 'command', command: cmd(f), timeout, ...more }] });
  add('PreToolUse', 'rubric-gate.mjs --hold 240', 260, 'SendMessage|AskUserQuestion'); add('PreToolUse', 'rubric-gate.mjs', 60, 'SubagentHandback'); add('SubagentStop', 'rubric-gate.mjs', 60);
  add('PostToolBatch', 'rubric-gate.mjs', 960, '', { asyncRewake: true }); add('Stop', 'rubric-gate.mjs', 960, '', { asyncRewake: true }); add('UserPromptSubmit', 'rubric-gate.mjs', 5);
  add('UserPromptSubmit', 'goal-card.mjs', 5); add('SubagentStart', 'goal-card.mjs', 5); add('SessionStart', 'goal-card.mjs', 5);
  return { settings: s, removed, created: Object.keys(h).filter((e) => !had.includes(e)) };
}
export function removeEntries(settings, removed = [], created = []) {
  const s = structuredClone(settings);
  for (const [ev, groups] of Object.entries(s.hooks || {})) { s.hooks[ev] = groups.map((g) => ({ ...g, hooks: g.hooks.filter((x) => !GATE.test(x.command || '')) })).filter((g) => g.hooks.length); if (!s.hooks[ev].length && created.includes(ev)) delete s.hooks[ev]; }
  for (const r of removed) { const l = (s.hooks[r.event] ??= []); if (!l.some((g) => JSON.stringify(g) === JSON.stringify(r.group))) l.splice(Math.min(r.index, l.length), 0, r.group); }
  return s;
}
const files = (d, at = '') => fs.readdirSync(path.join(d, at), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(d, path.join(at, e.name)) : [path.join(at, e.name)]));

function main(argv) {
  const [cmd] = argv, opt = (k, d) => { const i = argv.indexOf(`--${k}`); return i < 0 ? d : argv[i + 1]; };
  const home = path.resolve(opt('home', os.homedir())), at = (...p) => path.join(home, '.claude', ...p), undoFile = at('rubric-gate', 'undo.json'), say = (t) => console.log(t);
  const fail = (t) => { say(`stopped, nothing was changed: ${t}`); process.exitCode = 1; };
  for (let i = 1; i < argv.length; i++) { const k = argv[i].slice(2); if (argv[i] === '--no-rules') continue; if (!argv[i].startsWith('--') || !VALUES.includes(k)) return fail(`unknown option ${argv[i]}`); const v = argv[++i]; if (!v?.trim() || v.startsWith('--')) return fail(`--${k} has no value`); }
  if (cmd === 'undo') {
    if (!fs.existsSync(undoFile)) return fail('undo.json is not there: the gate is not installed'); const u = JSON.parse(rd(undoFile)), left = [];
    wr(undoFile, JSON.stringify({ ...u, whole: false }, null, 2)); // if this way back stops, the next one finds sentences that are back already
    const now = removeEntries(JSON.parse(rd(at('settings.json'))), u.removed, u.created); wr(at('settings.json'), JSON.stringify(now, null, 2) + '\n'); say('settings.json: the gate\'s entries are out, the dialog signal is back');
    for (const f of [...new Set(u.edits.map((e) => e.file))]) { if (!fs.existsSync(at(f))) { left.push(f); say(`not found: ${f}`); continue; } const r = applyEdits(rd(at(f)), u.edits.filter((e) => e.file === f).reverse(), true, !u.whole); wr(at(f), r.text); say(`${f}: ${r.done.length} sentences back`); r.missing.forEach((m) => { left.push(m); say(`not found: ${m} in ${f}; somebody changed it since, please look`); }); }
    for (const [f, old] of Object.entries(u.scripts)) if (!fs.existsSync(at('hooks', f)) || rd(at('hooks', f)) === old.installed) wr(at('hooks', f), old.before); else if (rd(at('hooks', f)) !== old.before) { left.push(f); say(`not restored: hooks/${f} was changed since`); }
    for (const f of u.copied) fs.rmSync(at('hooks', f), { force: true }); fs.renameSync(undoFile, `${undoFile}.done-${Date.now()}`); if (left.length) process.exitCode = 1; return;
  }
  if (cmd !== 'check' && cmd !== 'install') return fail('usage: check | install | undo'); if (fs.existsSync(undoFile)) return fail('the gate is installed already; run undo first');
  const priv = opt('private', ''), line = opt('line', ''); if (!['A', 'B'].includes(line)) return fail('--line A or B is needed'); if (!fs.existsSync(path.join(priv, 'config.json'))) return fail('--private <dir> with config.json is needed');
  const edits = (argv.includes('--no-rules') ? [] : JSON.parse(rd(path.join(HERE, 'install-edits.json')))).map((e) => ({ ...e, put: e.put.replace('{{LINE_B}}', line === 'B' ? ' In a subagent only the six-line rule applies.' : '') })), texts = {};
  for (const f of [...new Set(edits.map((e) => e.file))]) { const r = applyEdits(rd(at(f)), edits.filter((e) => e.file === f)); if (r.missing.length) return fail(`${f}: these sentences are not there exactly once: ${r.missing.join(', ')}`); texts[f] = r.text; }
  const before = JSON.parse(rd(at('settings.json'))), { settings, removed, created } = addEntries(before, process.execPath, home);
  if (JSON.stringify(removeEntries(settings, removed, created)) !== JSON.stringify({ ...before, hooks: before.hooks ?? {} })) return fail('settings.json: taking the entries out again does not give the old file');
  const cfg = JSON.parse(rd(path.join(priv, 'config.json'))); cfg.live_classes = opt('live', cfg.live_classes.join(',')).split(',').filter(Boolean); cfg.recheck_decide = opt('recheck', cfg.recheck_decide);
  const wrong = wrongKeys(cfg); if (wrong.length) return fail(`these switches have no valid value: ${wrong.join(', ')}`);
  // Everything is read before anything is written: a missing file stops the install, not half of it.
  const out = {}, scripts = {}, copied = ['rubric-gate.mjs', 'goal-card.mjs', ...files(HERE).map((f) => path.join('rubric-gate', f))];
  try {
    for (const f of copied) out[path.join('hooks', f)] = rd(path.join(HOOKS, f));
    for (const f of files(path.join(priv, 'goal-cards'))) out[path.join('goal-cards', f)] = rd(path.join(priv, 'goal-cards', f));
    out[path.join('rubric-gate', 'config.json')] = JSON.stringify(cfg, null, 2) + '\n'; out[path.join('rubric-gate', 'index.json')] = rd(path.join(priv, 'index.json')); out[path.join('rubric-gate', 'subagent-line.txt')] = rd(path.join(priv, `subagent-line-${line}.txt`));
    for (const f of ['prime-waiting-signal.mjs', 'check-skill-drift.mjs']) if (fs.existsSync(at('hooks', f))) { scripts[f] = { before: rd(at('hooks', f)), installed: rd(path.join(HOOKS, f)) }; out[path.join('hooks', f)] = scripts[f].installed; }
  } catch (e) { return fail(String(e.message)); }
  say(`hook entries added: 9, taken out: ${removed.length} · scripts replaced: ${Object.keys(scripts).join(', ')} · files copied: ${copied.length} · switches: ${JSON.stringify(cfg)} · subagent line ${line}`);
  if (cmd === 'check') { for (const e of edits) say(`\n${e.file} · ${e.id}\n  old: ${e.find}\n  new: ${e.put}`); return say('\nchecked, nothing was written'); }
  // The way back is written first, so that it also works when the install stops in the middle.
  const back = { removed, created, edits, scripts, copied, at: new Date().toISOString() }; wr(undoFile, JSON.stringify(back, null, 2));
  for (const [f, t] of Object.entries(out)) wr(at(f), t);
  // These are read again right before they are written: another session may have changed them since.
  for (const f of Object.keys(texts)) { const r = applyEdits(rd(at(f)), edits.filter((e) => e.file === f)); if (r.missing.length) { say(`stopped half-way, ${f} was changed just now (${r.missing.join(', ')}): run undo, then install again`); process.exitCode = 1; return; } wr(at(f), r.text); }
  const fresh = JSON.parse(rd(at('settings.json')));
  fs.copyFileSync(at('settings.json'), at(`settings.json.bak-rubric-gate-${new Date().toISOString().slice(0, 16).replace(':', '')}`)); wr(at('settings.json'), JSON.stringify(addEntries(fresh, process.execPath, home).settings, null, 2) + '\n'); wr(undoFile, JSON.stringify({ ...back, whole: true }, null, 2)); say('installed'); // the entries last: before them nothing of the gate runs
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main(process.argv.slice(2));
