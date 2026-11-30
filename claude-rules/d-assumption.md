# d-assumption

# Assumption / Confirmation Tagging Rule

A CLAUDE.md instruction that forces Claude to label every item in a plan, recommendation, or multi-item answer by the strength of its basis: **⚠️ Assumption** for anything resting on inference or unverified information, **🟢 CONFIRMED** for anything backed by verifiable hard data. The goal is that an operator scanning a plan can see at a glance which parts are solid and which still need verification.

## What it does

Whenever Claude produces a plan, recommendation, proposal, design spec, or any multi-item answer where some items rest on assumptions, it tags each item inline:

- **⚠️ Assumption** — the item rests on inference, guesswork, an unverified subagent summary, or information not directly backed by verifiable data. Format: `⚠️ **Assumption** — <short basis note>`.
- **🟢 CONFIRMED** — the item is backed by verifiable hard data: a command output, a file read, a test result, or a documented source (including from memory or a subagent, as long as a real source exists). Format: `🟢 **CONFIRMED** — <short basis note / source>`.

Each tag carries a **short basis note** — why it is an assumption, or what the confirming source is — so the tag is auditable rather than decorative. Tags are applied **inline per item**; there is no separate summary block or table. Claude tags liberally so the assumption/confirmation split is dense and visible, not sparse.

The rule does **not** fire on casual conversation or simple single-fact answers.

## How to install

Add the following block to your global `~/.claude/CLAUDE.md` (create the file if it doesn't exist). If your CLAUDE.md uses numbered rules, give it a number that fits your scheme (e.g. `## P12 — Assumption / Confirmation Tagging (d-assumption)`).

```markdown
## Assumption / Confirmation Tagging (d-assumption)
In plans, recommendations, proposals, design specs, and any multi-item answer, tag each item by the strength of its basis:

- **⚠️ Assumption** — anything resting on inference, guesswork, an unverified subagent summary, or information not directly backed by verifiable data. Format: `⚠️ **Assumption** — <short basis note>`.
- **🟢 CONFIRMED** — anything backed by verifiable hard data: a command output, a file read, a test result, or a documented source (including from memory or a subagent, as long as a real source exists). Format: `🟢 **CONFIRMED** — <short basis note / source>`.

- ⚠️ **The looser bar above (a subagent's / memory's hard data can earn 🟢) applies to CONVERSATIONAL tagging ONLY — it is OVERRIDDEN at the propagation boundary by verify-before-amplify.** Once a load-bearing claim enters a **durable/shared artifact** (ledger, spec, plan, handover, memory — anything another agent will act on) or **gates a production action**, **🟢 requires a check *you* ran, with the check cited.** A source's own claim of verification — even "code-verified", even from a d-review, even from an earlier session of yours — is **⚠️ INHERITED**, never 🟢. **Unverified may sit in chat; it may not sit in the record.**
- **A hollow check earns no 🟢 — in chat as in the record.** The looser bar is about WHO ran the check, never about whether it was a real one: a 🟢 resting on a capped/punctuated grep, an unequal comparison, the wrong tree, a run that never exercised the claim, or a check that cannot separate the rival explanation (verify-before-amplify rule 6) is ⚠️.
- **Memory: state vs decisions.** A memory / handover fact about CURRENT STATE (code, `file:line`, flags, counts, deploy state) is ⚠️ until re-checked — memories are point-in-time. A memory recording an operator DECISION or standing permission is 🟢 with the note cited.
- **The full tag set** (one vocabulary across the rules): 🟢 **CONFIRMED** — basis checked (in the record: by you, cited — verify-before-amplify) · ⚠️ **Assumption** — inference / unverified · ⚠️ **INHERITED — from `<source>`** — someone else's check, not re-run (verify-before-amplify) · 🔴 **REFUTED** — test ran, exercised the claim, failed (assumption testing) · 🟡 **INCONCLUSIVE** — test ran but did not decide (assumption testing) · **no verdict** — the run never exercised the claim; fix and re-run (assumption testing).
- Tag liberally — populate plans and recommendations densely so the operator sees at a glance what is solid vs what needs verification.
- Each tag MUST carry a short basis note explaining why it's an assumption or what the confirming source is.
- Inline tags only — no separate summary block or table.
- Skip for: casual conversation and simple single-fact answers.
```

## Notes

- This is a CLAUDE.md instruction rule, not a Claude Code skill — it lives in your global config, not in `~/.claude/skills/`. There is no `/d-assumption` invocation; the behaviour is always-on.
- Applies in every project directory where the global CLAUDE.md is loaded.
- **Information from another agent is an ⚠️ Assumption by default.** A subagent's summary describes what it intended to do, not necessarily what it did. It only earns 🟢 CONFIRMED when it points at a real, checkable source.
- **The CONFIRMED bar is "verifiable hard data with a real source"** — not "personally re-verified this session". Hard data surfaced via memory or a subagent still qualifies, as long as a source exists that could be checked. This is deliberately the looser of the two possible bars; the basis note is what keeps it honest.
- ⚠️ **That looser bar applies to CONVERSATIONAL tagging ONLY. It is overridden at the propagation boundary by [`verify-before-amplify`](verify-before-amplify.md) (P16):** once a load-bearing claim enters a **durable/shared artifact** (ledger, spec, plan, handover, memory — anything another agent will act on) or **gates a production action**, **🟢 requires a check *you* ran, with the check cited** (command / file:line / re-derivation). A source's *own* claim of verification — even "code-verified", even from a d-review, even from an earlier session of yours — is **⚠️ INHERITED**, never 🟢. **Unverified may sit in chat; it may not sit in the record.** *(This clause was added after the looser bar was found to license exactly the failure P16 exists to stop: an agent's "six code-verified defects" were republished into a ledger and a handover under a 🟢; four of the six were false and none had been checked.)*
- **Hollow checks and stale memory** (added 2026-11-30): the looser conversational bar is about *who* ran a check, never about whether it was real — a hollow check earns no 🟢 anywhere. And a memory note is a snapshot: a remembered fact about current state is ⚠️ until re-checked, while a remembered operator decision is 🟢 with the note cited.
- The basis note is the load-bearing part. A bare `🟢 **CONFIRMED**` with no source is worse than an honest `⚠️ **Assumption**` — the rule exists to make the basis visible, not to let everything be relabelled as confirmed.
- Composes with planning rules (`tasks/todo.md` plans): the tags belong inside the plan items, so a written plan carries its own assumption/confirmation map.
