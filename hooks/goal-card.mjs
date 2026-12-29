#!/usr/bin/env node
// Hands every session and every subagent the end goals of its project, and every subagent one line about
// decisions.
//
// Why: a recommendation is only as good as the goal it is held against, and subagents of some kinds start
// without the global rules. A reminder on the dispatch arrives after the subagent has started; context
// given at SubagentStart is there from its first word.
//
// The cards are private files (~/.claude/goal-cards/<project>.md), one per project, confirmed by the
// operator. The line lies in ~/.claude/rubric-gate/subagent-line.txt; when it cannot be read, the wording
// of the Dispatch Checklist below goes out, so that no failure leaves a subagent with less than before.
import fs from 'node:fs';
import { config, dir, drop, hash, readJson, writeJson, sessionName, projectOf, allCards } from './rubric-gate/common.mjs';

const LINE = 'If you choose between approaches or recommend one: name the end goal(s) first; per option say what it delivers on each goal, on a case you counted; safety and security are a gate (pass or fail), delivery is the score; before any keep, refusal or exclusion show the five ladder rungs with their results; if no option meets every goal, say so and name the next design to test; end your report with \'Avenues not taken\' and why.';
const NONE = 'This session\'s project has no goal card. Before you recommend or decide something, name the project\'s end goal and where you read it.';

try {
  if (!process.env.RUBRIC_GATE_CHILD) {
    const input = JSON.parse(fs.readFileSync(0, 'utf8')), ev = input.hook_event_name, off = config().card === 'off';
    let p = null; try { p = projectOf(sessionName(input)); } catch { /* the line below goes out all the same */ }
    const card = off ? '' : p ? `Goal card of this project (confirmed by the operator):\n${p.card}${p.key === 'prime' ? `\n${allCards().map((c) => c.line).filter(Boolean).join('\n')}` : ''}` : '';
    const say = (t) => t && process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: ev, additionalContext: t } }));
    if (ev === 'SubagentStart') {
      let line = LINE; try { line = fs.readFileSync(dir('subagent-line.txt'), 'utf8').trim() || LINE; } catch { /* the built-in one */ }
      say([card, line].filter(Boolean).join('\n\n'));
    } else if (!off && (ev === 'UserPromptSubmit' || (ev === 'SessionStart' && ['compact', 'clear'].includes(input.source)))) {
      const seen = dir('state', 'card', String(input.session_id)), text = card || NONE;
      if (ev === 'SessionStart') drop(seen);
      const wake = /^\s*<task-notification>/.test(String(input.prompt || ''));
      if (!wake && readJson(seen)?.hash !== hash(text)) { say(text); writeJson(seen, { hash: hash(text) }); }
    }
  }
} catch { /* a card is a help; never fail the session */ }
process.exitCode = 0;
