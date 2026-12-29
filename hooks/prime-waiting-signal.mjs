#!/usr/bin/env node
// Leaves a signal for prime when a session stops for the operator: a question dialog or a permission
// dialog (PermissionRequest; it fires when the dialog really opens) or an MCP input dialog (Notification,
// elicitation_*). Prime waits on these files (skills/prime/scripts/wait-for-signal.mjs) instead of polling.
//
// Writes ~/.claude/prime/signals/<epoch ms>-<session id 8>.json, only when ~/.claude/prime/ exists (prime
// has run on this machine). Prints nothing and always exits 0, so it never changes what the session does.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

try {
  const dir = path.join(os.homedir(), '.claude', 'prime');
  if (!fs.existsSync(dir)) process.exit(0);
  const input = JSON.parse(fs.readFileSync(0, 'utf8'));
  const event = input.hook_event_name || '';
  let kind = null;
  // PreToolUse fires when a dialog is only attempted, also when another hook sends it back (rubric-gate.mjs).
  // It is no longer wired for dialogs; the line stays for a settings file that still has the older entry.
  if (event === 'PreToolUse' && input.tool_name === 'AskUserQuestion') kind = 'question dialog';
  else if (event === 'PermissionRequest') kind = input.tool_name === 'AskUserQuestion' ? 'question dialog' : `permission: ${input.tool_name || 'tool'}`;
  else if (event === 'Notification' && /^elicitation_(url_)?dialog$/.test(input.notification_type || '')) kind = 'input dialog';
  if (!kind) process.exit(0);
  const sig = path.join(dir, 'signals');
  fs.mkdirSync(sig, { recursive: true, mode: 0o700 });
  const at = Date.now();
  const sid = String(input.session_id || 'unknown');
  fs.writeFileSync(path.join(sig, `${at}-${sid.slice(0, 8)}.json`), JSON.stringify({
    at, kind, session_id: sid, transcript_path: input.transcript_path || null, cwd: input.cwd || null,
  }), { mode: 0o600 });
} catch { /* a signal is a hint; never fail the session */ }
process.exit(0);
