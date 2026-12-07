#!/usr/bin/env node
// Prints what a Claude Code session is waiting on: the question dialog or permission prompt it has open,
// and the text it wrote just before. Read-only.
//
// Usage: node pending-question.mjs "<session name as ListAgents shows it>"
//        node pending-question.mjs <path to the session's .jsonl transcript>
//
// A session stopped at a prompt cannot send messages, so its transcript is the only place the question is.
// The transcript is found by the session's name (its custom title, else its automatic title) among the
// transcripts written in the last 7 days; the newest one wins.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const name = process.argv.slice(2).join(' ').trim();
if (!name) {
  console.error('usage: node pending-question.mjs "<session name>"');
  process.exit(2);
}

const root = path.join(os.homedir(), '.claude', 'projects');
const since = Date.now() - 7 * 24 * 3600 * 1000;
const files = [];
for (const dir of fs.existsSync(root) ? fs.readdirSync(root) : []) {
  const full = path.join(root, dir);
  let entries;
  try { entries = fs.readdirSync(full); } catch { continue; }
  for (const f of entries) {
    if (!f.endsWith('.jsonl')) continue;
    const p = path.join(full, f);
    const st = fs.statSync(p);
    if (st.mtimeMs >= since) files.push({ p, mtime: st.mtimeMs });
  }
}
files.sort((a, b) => b.mtime - a.mtime);

function titleOf(text) {
  let custom = null, ai = null;
  for (const m of text.matchAll(/"customTitle":"((?:[^"\\]|\\.)*)"/g)) custom = JSON.parse(`"${m[1]}"`);
  if (custom) return custom;
  for (const m of text.matchAll(/"aiTitle":"((?:[^"\\]|\\.)*)"/g)) ai = JSON.parse(`"${m[1]}"`);
  return ai;
}

let hit = null;
if (name.endsWith('.jsonl') && fs.existsSync(name)) {
  hit = { p: name, mtime: fs.statSync(name).mtimeMs, text: fs.readFileSync(name, 'utf8') };
}
for (const f of hit ? [] : files) {
  const text = fs.readFileSync(f.p, 'utf8');
  if (titleOf(text) === name) { hit = { ...f, text }; break; }
}
if (!hit) {
  console.log(`NOT FOUND: no transcript of the last 7 days is titled "${name}". Check the exact name in ListAgents.`);
  console.log('Transcripts written in the last 30 minutes (pass the path instead of the name):');
  for (const f of files.filter(f => f.mtime > Date.now() - 30 * 60 * 1000).slice(0, 8)) {
    console.log(`  ${new Date(f.mtime).toLocaleTimeString()}  ${titleOf(fs.readFileSync(f.p, 'utf8')) || '(untitled)'}  ${f.p}`);
  }
  process.exit(1);
}

const rows = [];
for (const line of hit.text.split('\n')) {
  if (!line.trim()) continue;
  try { rows.push(JSON.parse(line)); } catch { /* partial last line while the session writes */ }
}

const answered = new Set();
for (const r of rows) {
  const c = r?.message?.content;
  if (r.type === 'user' && Array.isArray(c)) for (const b of c) if (b.type === 'tool_result') answered.add(b.tool_use_id);
}

let pending = null, pendingIdx = -1;
for (let i = rows.length - 1; i >= 0 && !pending; i--) {
  const r = rows[i];
  const c = r?.message?.content;
  if (r.type !== 'assistant' || !Array.isArray(c)) continue;
  for (const b of c) if (b.type === 'tool_use' && !answered.has(b.id)) { pending = { ...b, at: r.timestamp }; pendingIdx = i; }
}

// The assistant text since the last real operator message, up to the pending call (or the end).
// Not an operator message: tool results, meta rows (hooks, reminders) and tagged rows such as
// <cross-session-message> or <task-notification>.
const stop = pendingIdx >= 0 ? pendingIdx : rows.length - 1;
const texts = [];
for (let i = stop; i >= 0; i--) {
  const r = rows[i];
  const c = r?.message?.content;
  if (r.type === 'user' && !r.isMeta) {
    const t = typeof c === 'string' ? c : Array.isArray(c) ? (c.find(b => b.type === 'text') || {}).text || '' : '';
    if (t && !t.trimStart().startsWith('<')) break;
  }
  if (r.type === 'assistant' && Array.isArray(c)) {
    const t = c.filter(b => b.type === 'text').map(b => b.text).join('\n').trim();
    if (t) texts.unshift(t);
  }
}
const before = texts.join('\n\n');
const cut = (s, n) => (s.length > n ? '…' + s.slice(-n) : s);

console.log(`session    : ${name}`);
console.log(`transcript : ${hit.p}`);
console.log(`last write : ${new Date(hit.mtime).toLocaleString()}`);
if (!pending) {
  console.log('pending    : none — no open tool call (the session ended its turn; any question is in its last text)');
} else if (pending.name === 'AskUserQuestion') {
  console.log(`pending    : question dialog, opened ${pending.at ? new Date(pending.at).toLocaleString() : '?'}`);
  for (const q of pending.input?.questions || []) {
    console.log(`\nQ: ${q.question}`);
    for (const o of q.options || []) console.log(`   - ${o.label}${o.description ? ' — ' + o.description : ''}`);
  }
} else {
  console.log(`pending    : ${pending.name} call awaiting permission, opened ${pending.at ? new Date(pending.at).toLocaleString() : '?'}`);
  console.log(cut(JSON.stringify(pending.input, null, 1), 2000));
}
console.log('\n--- text just before ---');
console.log(before ? cut(before, 4000) : '(none)');
