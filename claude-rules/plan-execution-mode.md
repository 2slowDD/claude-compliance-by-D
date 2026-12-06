# plan-execution-mode

# Plan Execution Mode — Choose, Don't Ask

A CLAUDE.md rule for people who use a plan-writing skill that ends with a question: *"Plan complete. Which execution approach would you prefer — subagent-driven or native?"* The agent already knows which one fits the plan; it even says so in the same message. Stopping there costs the operator a round trip to type the answer the agent recommended.

This rule makes the agent take its own recommendation and start.

## The failure it prevents

**A finished plan sits idle.** The spec was reviewed, the plan is written, and the session waits for a one-word reply. With several sessions running, each of those stops is a tab the operator has to find and answer.

**The opposite failure: every plan is run the expensive way, or the cheap way, by habit.** The rule ties the choice to three things the plan itself shows, so the pick can be checked.

## The rule (paste this block into `~/.claude/CLAUDE.md`)

```markdown
## Plan Execution Mode: Choose, Don't Ask (ALL projects)

When an implementation plan is written and self-reviewed, never ask the operator which execution mode to
use. Choose it, say it in one line, and start.

- **Subagent-driven** (a fresh implementer and a fresh reviewer per task) when the tasks are mostly
  independent AND either a shipped mistake would be costly (shipped behaviour, customer-visible output,
  billing, security) or the plan has 4 or more tasks.
- **Native** (you implement every task in this session, one fresh review of the whole branch at the end)
  when the tasks are tightly coupled — each builds on what the previous one left in your context — or the
  plan is small (3 tasks or fewer) and low-stakes (tests, docs, tooling, record-only changes), or no
  subagent can be dispatched.
- **Borderline ⇒ subagent-driven.** Correct beats cheap.
- Print `[exec mode — <subagent-driven | native> — <one sentence from the plan: how the tasks depend on each
  other, how many there are, what a mistake would cost>]`, then the progress board at `0 / N`, then begin.
- If the mode stops fitting part-way (native work that keeps breaking, subagents that cannot be dispatched),
  switch, and say so in one line.

**Whether you may start at once:** a plan written from a spec that cleared its external review needs no
further stop — start. Any other plan keeps the usual check-in before implementing; that check-in states the
mode you chose instead of asking for it.

This removes one question. It removes no gate: a push, a deploy, a heavy run and every operator-owned
decision are asked exactly as before.
```

## Notes

- **Why the reviewed spec is the line.** A plan is a translation of its spec into tasks. When the spec has been reviewed by someone other than its author, the plan's goal has already been agreed, and the per-task reviews (or the final branch review) catch a bad translation. A plan with no reviewed spec behind it has had no second reader at all — the check-in stays.
- **Why borderline goes to subagent-driven.** It is the mode with a review per task. The extra cost is tokens; the cost of the other mistake is rework on something shipped.
- **The one-line stamp is the audit trail.** The operator sees which mode ran and why without being asked, and a wrong pick can be corrected in one message.

## Install

1. Open `~/.claude/CLAUDE.md` and paste the block above (rename the heading to your own rule numbering).
2. If your handover template names a hold between "plan written" and "execute", change it to match.
