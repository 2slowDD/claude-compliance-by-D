# cross-project-findings

# Cross-Project Findings — Flag to the Operator

A CLAUDE.md rule for people who run several related projects with a separate agent in each. While an agent works in one project it regularly comes across something that matters to another one: a security gap in shared code, a bug that also exists upstream, or a mechanism it has just built that would make the sibling project faster, cheaper or more robust. This rule says: **tell the operator, in chat, with the same weight for an improvement as for a defect — and do not go and study it yourself.**

## The failure it prevents

**The finding stays in one tree.** Forks and sibling projects share most of their code. An agent that fixes a shared problem locally, or notes it in its own project's report, has helped one project and silently left the other with the gap — or with the missed gain. The operator, who owns the priorities of every project, never hears about it.

**The opposite failure: the agent wanders off.** An agent that starts to investigate the other project's code, measure the gain, or draft a fix there burns its own task's time on work another agent is better placed to do, and risks writing into a tree it does not own.

## The rule (paste this block into `~/.claude/CLAUDE.md`)

```md
## Cross-Project Findings: Flag to the Operator (ALL projects, ALL agents)

While working in ANY project, when you come across something that matters to ANOTHER of the operator's
projects, **tell the operator in chat** — on its own lines, never buried in a report, never silently fixed
in one tree. This covers, with the same weight:

- a **security gap**,
- a **significant error**, and
- a **significant improvement possibility** (a likely ≥ 20 % gain on one of that project's failure
  metrics, or a clear robustness / simplification win).

Per finding: which project it is for, what, where (`file › symbol`), and the basis — say plainly whether
you ran a check or are reading from memory or someone else's report.

- **Do not go out of your way to explore it** — a separate agent in the owning project does that.
  One cheap check (≤ 1 command) is fine; a study is not.
- **Record it in the ledger of the project it is FOR:** one row per SET of findings, id
  `FU-FROM-<origin>-<n>-<subject>` — `<origin>` is the project the finding comes from (`PRIME` for a finding from the prime orchestrator's
  own exploration), `<n>` counts that
  origin's sets in that ledger from 1 (grep the target ledger for the highest `<n>` first), `<subject>` is
  2–5 lowercase words joined by hyphens that say what the set is about (`FU-FROM-P4-20-font-preload-miss`).
  A scripted, additive write only: a backup first, one new row, every assert before the write, re-read the
  file just before writing (another session may be editing it), nothing else in that ledger touched. Each
  item carries its basis and says "not explored". The row does not replace the notice in chat.
- **Check for an existing row first.** Grep the target ledger — the live file, not its backups — for the finding's
  `file › symbol`. Already filed → cite that row's id in chat instead of adding a new one; two sessions that find the
  same thing must not file it twice.
- **Tell the owning project's live session too.** If that project has a session running (see
  [live-agent-coordination](live-agent-coordination.md)), send it the finding in one line — what, where, basis, the
  row id. A peer notice never replaces the notice to the operator. With a
  [prime orchestrator](prime-orchestrator.md) live, send the finding to prime instead; it routes it.
- Beyond that one row, never write the other project's code, ledger or folders without the operator's go.
- An unfixed security gap is never described in a public repo, CHANGELOG or issue — it goes in the row
  only when that ledger is private; otherwise chat only.
- **Propagate:** subagents do not read this file. Every dispatch prompt carries one line ("report anything
  relevant to another project — a defect, a security gap or a significant improvement possibility — under
  a heading 'For <project>', one line each, no exploration"), the controller harvests those sections from
  every report and relays them, and every handover prompt carries this rule.
```

## Notes

- "Significant" is a floor against noise, not a measured gate: if you would want to know about it as the owner of the other project, flag it.
- The notice is short on purpose. Its job is to put the finding in front of the person who decides; the owning project's agent does the measuring.
- The rule pairs with a per-project triage (fix what changes this project's results now, file the rest): "it belongs to another project" is its own bucket, and its destination is the operator, not a local fix.

## Install

1. Open `~/.claude/CLAUDE.md` and paste the block above (rename the heading to your own rule numbering if you use one).
2. Add the one-line "For <project>" request to your subagent dispatch templates and to your handover template.
