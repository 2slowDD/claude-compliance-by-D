// PreToolUse hook — P20 test-scope reminder (never blocks).
// When a shell command looks like a test run, inject a reminder into the agent's
// context: classify the change and print the P20 line before running tests.
// Fires for every agent whose tool calls pass through this hook (main session and subagents).
// Any error → silent exit 0: a reminder must never break a command.
let raw = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (c) => { raw += c; });
process.stdin.on('end', () => {
  try {
    const input = JSON.parse(raw || '{}');
    const ti = input.tool_input || {};
    const cmd = String(ti.command || ti.code || '');
    if (!cmd) return;

    // Test runners (word-bounded). The selector itself (--listTests) is not a run.
    const RUNNER = /(^|[\s;&|(`"'\/\\])(npx\s+|pnpm\s+(exec\s+)?|yarn\s+)?(jest|vitest|mocha|pytest|phpunit|playwright\s+test)(?=[\s\/;&|)"'`]|$)|\b(npm|pnpm|yarn)\s+(run\s+)?test(:[\w-]+)?\b|\bcomposer\s+(run\s+)?test\b|\bgo\s+test\b|\bcargo\s+test\b|\bnode\s+--test\b/i;
    if (!RUNNER.test(cmd)) return;
    if (/--listTests\b/.test(cmd)) return;
    // Commands that only mention a runner name (searching, reading, git) are not runs.
    if (/^\s*(grep|rg|git|cat|ls|find|echo|printf|sed|awk|head|tail|wc|type|which|code)\b/i.test(cmd)) return;

    // PreToolUse additionalContext reaches the model with the command's result: after this test
    // command has run. The text says so, so it is not read as "print the line, then run it again".
    const msg =
      'P20 note (hook): this command looks like a test run and has already run — the note arrives with its result. ' +
      'P20 (CLAUDE.md) asks for one line before a task\'s first test run: ' +
      '[P20 — class <A|B|C|D> · fast: <related N of M | full | —> · slow: <derived N of M | full | —> · selector: <command>], ' +
      'the run sized by what the change can reach (0 tests selected for a code change is not a pass). ' +
      'Printed already, or a TDD inner-loop re-run: nothing to do. ' +
      'Otherwise it belongs before the next run; a re-run only to print it repeats the run. ' +
      'Runs over ~10 min are classified 🔇 solo / 🔀 shared first (P22).';

    process.stdout.write(JSON.stringify({
      hookSpecificOutput: { hookEventName: 'PreToolUse', additionalContext: msg },
    }));
  } catch {
    // never block, never fail loudly
  }
});
