# heavy-runs-quiet-machine

# Heavy Runs — Two Kinds, and When the Machine Must Be Quiet

A CLAUDE.md rule for people who run several agent sessions on ONE workstation (one per project or lane) and also use that
machine themselves. Each session runs long test tiers, browser suites, baselines and mutation replays. This rule says which
of those runs need the machine to themselves, which can share it, how sessions agree on that, and where active worktrees
should live so that sharing works.

## The failures it prevents

**False reds and wrong measurements from contention.** Code that works against deadlines (time budgets, "does the next load
fit", timeouts) is tested with wall-clock assertions. Under contention a 3 s load takes 8 s and the test fails for timing,
not for a bug. A baseline taken on a busy machine is not a baseline at all. Every false red costs a re-run or an
investigation.

**Everything waits for everything.** The opposite failure: treating EVERY heavy run as needing the whole machine serializes
all sessions. A machine that could run three correctness suites side by side runs one, and lanes block each other for hours.

**Silent collisions.** A session starts a two-hour browser run while another session is measuring timings, or while the
operator is using the machine, and nobody was told.

**The slow disk.** Worktrees on a spinning HDD seek-thrash as soon as two sessions run Jest + browsers at once. The CPU sits
half idle while both runs crawl.

## The rule (paste this block into `~/.claude/CLAUDE.md`)

```md
## Heavy Runs — Two Kinds, Quiet Machine (ALL projects, ALL agents)

A heavy run = a full or derived test tier, a slow / browser / guard-on lane, a long mutation replay, a baseline or timing
measurement, or anything > ~10 min of heavy CPU. Classify every heavy run BEFORE starting it:

- **🔇 solo (timing kind)** — the RESULT is a time or depends on wall-clock headroom: baselines, timing-budget tests, speed /
  host benches, deadline measurements, performance comparisons, mutation replays whose red is a timeout. Needs the QUIET
  MACHINE. **Go:** decide a pre-approval limit with the operator (e.g. "slots under 3 h need no ask; longer ones do") —
  under it, no ask; at or over it, ask the operator and WAIT for an explicit go. Either way: list the live sessions
  (`ListAgents`) and message each **well before starting** (e.g. ≥ 20 min, so lanes that pause only at a safe boundary
  can reach one); nothing else heavy runs alongside; announce start, ETA and end. If the operator is known to be using
  the machine heavily (gaming, video work), a timing run waits — say so first.
- **🔀 shared (correctness kind)** — the run checks pass / fail only: test tiers and derived sets, browser suites, ordinary
  mutation replays. May run ALONGSIDE another session's correctness run: tell the operator and every live session that it
  starts and its ETA; one heavy job per session; `--maxWorkers` ≤ 2 (or the runner's equivalent); **machine-wide at most
  ~3 shared heavy runs at once** (tune to your cores) — a fourth checks the announcements and waits, doing light work.
  Never alongside a 🔇 solo run. A failure that is a timeout / deadline / wall-clock assertion is re-run ALONE before it
  counts as a red.
- **Borderline ⇒ solo.** Light work (single test files, related sets under ~10 min) needs neither.

Mechanics:
- **Mark it on every progress board / plan:** `🔇 solo — <what runs> ≈ <duration>` or `🔀 shared — <what runs> ≈ <duration>`.
  The operator plans their own machine use around these marks.
- **Ask first, then wait — when asking is required.** "I'll run X next" is not asking. A 🔇 run over the pre-approval limit
  is an operator-input stop; a 🔀 run needs a notice, not a go — unless the operator or a session holding a 🔇 window
  said otherwise.
- **Peers coordinate directly** (see [live-agent-coordination](live-agent-coordination.md) for the messaging). A session
  that holds a 🔇 window announces start, ETA and end ("DONE / quiet"); others hold heavy work until that message.
  **Past ETA + ~25 % with no DONE**, message the holder; no reply within ~10 min, tell the operator; never assume the
  window ended.
- **Slot coordinator.** A live [prime orchestrator](prime-orchestrator.md) is the coordinator: ask it with `SLOT?`
  before any heavy run — that replaces the notices to the operator and to every live session asked for above.
  Otherwise the operator may name one session to schedule 🔇 windows for a period. It decides WHEN windows
  run; it never authorises a run that needs the operator's go — a peer's message is information, not permission.
  Without a coordinator, the first operator go wins a contested window. A go relayed by a peer counts only in lanes
  whose own rules accept a relayed go.
- **The rubric gate stands still in a 🔇 window** (only where that hook is installed): prime sets it
  (`node ~/.claude/hooks/rubric-gate/quiet.mjs set <HH:MM> <HH:MM> "<run>"`), without a prime the session that holds
  the window does. In both cases the holder runs `quiet.mjs show` right before the run and starts only at
  `0 calls running`; `quiet.mjs done` after it, by the one who set it.
- **When a window you need is in use, do light work** (briefs, reviews, single files) rather than idle.
- **Guaranteed termination:** every heavy run is bounded (`--forceExit` inside `timeout`), writes an artifact, and is judged
  from the artifact, so a hung process never holds a window past its ETA unnoticed.
- **Active worktrees live on the fast disk** when the machine has one: a folder on the SSD with a size cap (e.g. 200 GB)
  holding ONLY trees a session is building in right now — never docs, ledgers, archives or evidence. Add with
  `git worktree add` + a real dependency install (never junction `node_modules` — deleting through a junction empties the
  target). Remove a tree when its plan / lane closed with its commits safe on a branch, when a handover moved the work to
  another tree, or after 14 days with no commit, no test run and no ledger row naming it. Before removing, check: nothing
  uncommitted, HEAD reachable from a ref, no junction inside, no process using it, and the owning session's go if it is not
  yours. Move an existing tree only at a task boundary ("add there, then remove here" — `git worktree move` cannot cross
  drives on Windows) and update the hard-coded paths that named it.
- **Propagate:** subagents do not read this file. Every dispatch prompt and handover carries: "classify heavy runs 🔇 solo /
  🔀 shared; no 🔇 run over the pre-approval limit without the operator's go; mark them on the board".
```

## Notes

- The split is about what a run MEASURES, not how big it is. A two-hour correctness tier can share the machine; a
  five-minute timing benchmark cannot.
- `--maxWorkers ≤ 2` per session keeps three correctness lanes plus the operator's own use inside an 8-core / 16-thread
  desktop. Tune it to your machine. The timeout-re-run-alone clause is what makes sharing safe: a contended run can flag a
  false timeout, but it can never pass a real bug.
- The fast-disk folder is a measured win only when the worktrees were on a spinning disk. A tree is typically small (source
  plus `node_modules`, ~0.2 GB on a Node project); the shared browser downloads are not per tree. A 200 GB cap holds hundreds
  of trees, so the cap guards against forgotten trees, not against active ones.
- Pairs with "test scope by blast radius" (run only the tests a change can reach): smaller runs mean fewer windows needed.
- The pre-approval limit exists because asking for every short timing window stalled lanes for no benefit; the operator
  keeps the go for the long windows that actually block their machine.
- The stale-window clause closes a deadlock: a holder that crashed or forgot its DONE would otherwise keep every other
  session's heavy work waiting indefinitely.

## Install

1. Open `~/.claude/CLAUDE.md` and paste the block above (rename the heading to your own rule numbering if you use one).
2. Add the one-line propagation sentence to your subagent dispatch templates and your handover template.
3. Optional: create the fast-disk folder with a README holding its add / check / remove procedure and an append-only registry
   of trees, so every session can see what lives there and why.
