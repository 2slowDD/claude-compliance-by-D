#!/usr/bin/env node
// Leaves a signal for prime when a session stops for the operator: a question dialog (PreToolUse on
// AskUserQuestion), a permission dialog (PermissionRequest) or an MCP input dialog (Notification,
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
  if (event === 'PreToolUse' && input.tool_name === 'AskUserQuestion') kind = 'question dialog';
  // A question dialog also arrives as a PermissionRequest for AskUserQuestion; PreToolUse already signalled it.
  else if (event === 'PermissionRequest' && input.tool_name !== 'AskUserQuestion') kind = `permission: ${input.tool_name || 'tool'}`;
  else if (event === 'Notification' && /^elicitation_(url_)?dialog$/.test(input.notification_type || '')) kind = 'input dialog';
  if (!kind) process.exit(0);
  const sig = path.join(dir, 'signals');
  fs.mkdirSync(sig, { recursive: true });
  const at = Date.now();
  const sid = String(input.session_id || 'unknown');
  fs.writeFileSync(path.join(sig, `${at}-${sid.slice(0, 8)}.json`), JSON.stringify({
    at, kind, session_id: sid, transcript_path: input.transcript_path || null, cwd: input.cwd || null,
  }));
} catch { /* a signal is a hint; never fail the session */ }
process.exit(0);
