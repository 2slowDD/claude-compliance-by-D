#!/usr/bin/env node
// prime-session-title — UserPromptSubmit hook.
//
// When the operator's prompt is the `/prime` command, name the session `prime`, so other
// sessions find it under that name in ListAgents (rule: claude-rules/prime-orchestrator.md).
// A model cannot rename its own session; a hook can (hookSpecificOutput.sessionTitle has the
// effect of /rename). Any other prompt: print nothing, change nothing. Never blocks.

import fs from 'node:fs';

function main() {
  let input;
  try {
    input = JSON.parse(fs.readFileSync(0, 'utf8'));
  } catch {
    return; // no or unreadable input: stay silent
  }
  const prompt = typeof input.prompt === 'string' ? input.prompt : '';
  if (!/^\s*\/prime(\s|$)/.test(prompt)) return;
  process.stdout.write(
    JSON.stringify({
      hookSpecificOutput: { hookEventName: 'UserPromptSubmit', sessionTitle: 'prime' },
    }),
  );
}

main();
