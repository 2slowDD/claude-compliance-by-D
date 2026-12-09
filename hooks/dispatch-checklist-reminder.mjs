// PreToolUse hook — Dispatch Checklist reminder (never blocks).
// Before an Agent / Workflow dispatch, read the "Dispatch Checklist" table from ~/.claude/CLAUDE.md
// (the single source of the lines subagent prompts must carry) and remind the controller of every
// row whose trigger matches the prompt but whose line is not in it yet.
// Table row shape: | id | applies when the prompt mentions | present if the prompt contains | line to carry |
// Any error → silent exit 0: a reminder must never break a dispatch.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function loadRows() {
  const md = fs.readFileSync(path.join(os.homedir(), '.claude', 'CLAUDE.md'), 'utf8');
  const start = md.search(/^## Dispatch Checklist/m);
  if (start < 0) return [];
  const rest = md.slice(start);
  const next = rest.slice(3).search(/^## /m);
  const section = next < 0 ? rest : rest.slice(0, next + 3);
  const rows = [];
  for (const line of section.split(/\r?\n/)) {
    if (!line.startsWith('|')) continue;
    const cells = line.split('|').slice(1, -1).map((c) => c.trim());
    if (cells.length !== 4 || cells[0] === 'id' || /^-+$/.test(cells[0])) continue;
    const [id, when, present, text] = cells;
    rows.push({ id, when, present, text });
  }
  return rows;
}

// A keyword matches a whole word or phrase; a trailing * makes it a prefix ("bench*" → bench, benches, benchmark).
function applies(row, prompt) {
  if (/^\(always\)$/i.test(row.when)) return true;
  return row.when.split(',').map((k) => k.trim()).filter(Boolean).some((k) => {
    const prefix = k.endsWith('*');
    const body = esc(prefix ? k.slice(0, -1) : k);
    return new RegExp('(^|[^A-Za-z0-9])' + body + (prefix ? '' : '(?=$|[^A-Za-z0-9])'), 'i').test(prompt);
  });
}

let raw = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (c) => { raw += c; });
process.stdin.on('end', () => {
  try {
    const input = JSON.parse(raw || '{}');
    const ti = input.tool_input || {};
    const prompt = String(ti.prompt || ti.script || '');
    if (!prompt) return;
    const say = (text) => process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', additionalContext: text } }));
    // An unreadable file, a renamed heading or a table with no rows used to look the same as "nothing missing".
    let rows = [];
    try { rows = loadRows(); } catch { /* reported just below */ }
    if (!rows.length) {
      say('Dispatch Checklist (hook): the "Dispatch Checklist" table in ~/.claude/CLAUDE.md could not be read or has no rows, so this dispatch was not checked against it.');
      return;
    }
    const missing = rows.filter((r) => applies(r, prompt) && !prompt.toLowerCase().includes(r.present.toLowerCase()));
    if (!missing.length) return;
    // PreToolUse additionalContext reaches the model with the tool result: after this dispatch has
    // started (a foreground one: after it has finished). The text says so and names what is still possible.
    const msg = 'Dispatch Checklist (hook): this dispatch went out without ' + missing.length +
      ' line(s) of the CLAUDE.md "Dispatch Checklist" whose trigger words appear in its prompt. ' +
      'This note arrives with the dispatch\'s result, so the prompt can no longer be changed: ' +
      'a running agent can be sent the lines that apply (SendMessage), a finished agent\'s report can be read against them, ' +
      'and a second dispatch only to add them repeats the work. ' +
      'Lines not found (skip any whose trigger matched by accident):\n' +
      missing.map((r) => `- [${r.id}] ${r.text}`).join('\n');
    say(msg);
  } catch {
    // never block, never fail loudly
  }
});
