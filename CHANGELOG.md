# Changelog

All notable changes to this repository are documented here.

Format based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).
This repo follows [Semantic Versioning](https://semver.org/spec/v2.0.0.html) — at the package-of-rules level, so:

- **MAJOR** — backwards-incompatible changes to an existing skill or rule (removal, renaming, semantic changes that break callers)
- **MINOR** — a new skill, a new rule, or a non-breaking capability added to an existing one
- **PATCH** — wording fixes, typos, install-instruction tweaks

Dates are YYYY-MM-DD. Pre-1.0 — breaking changes may still ship in MINOR releases; the bar goes up at 1.0.0.

---

## [Unreleased]

### Added — closing time: the operator names it once, every session ends the day by itself

- `skills/prime`: a "Closing time" step. Prime sends one closing order, gets one line back from each session, tells it `DAY END handover` or `DAY END resume line`, names a session stopped at a dialog to the operator at once, and names those that have not answered 25 minutes before closing. Whether the machine may stay on is not asked: the closing time has answered it.
- `skills/prime/scripts/day-end-check.mjs`: compares what resuming a session costs with what a handover costs, read from its transcript. A cached token is priced by model (measured where the script says so). A session that has never compacted is no longer taken to compact at once, which made resuming look too cheap.
- `skills/d-handover`: closing mode (`--closing`, or prime's order). No dialog and no question: open points become open lines, the ledger in use is passed on without a prompt, and the prompt block stands in the tab even when a handoff doc is written.
- `claude-rules/prime-orchestrator.md`: how a session ends the day joins the list of what prime directs.
- `tests/prime/`: tests of the script (`node --test`, no model call).

### Added — rubric gate: a second look at decisions, and goal cards

- `hooks/rubric-gate.mjs` with `hooks/rubric-gate/`: finds the decisions in messages, question dialogs, chat and subagent reports, and has those that narrow something or ask somebody looked at by a second model that reads the project's files. Starts in record-only mode. Limits: never twice in a row, one wake per prompt, four minutes for a held message, a stop when the gate's own calls were 10 % or more of a day's total use, every failure lets the text out. Its daily line speaks in percent of the week and in tokens. Its files are readable by their owner only.
- A look on request (`hooks/rubric-gate/look.mjs`): a draft is looked at before it goes out, and the findings stand inside the text instead of in an addendum. `skills/prime` asks for one per operator item, in the background; an item never waits for it when its session is stopped at a dialog or the item is a YES-gated action. The rule file and the installer's sentences name `look.mjs` beside `quiet.mjs` as the gate scripts prime may run.
- A closing text that asks the operator about a known matter is looked at again. A silent result from record mode no longer counts as a look once findings are handed over. A text that names its own draft look, of which nothing was handed over, gets no second one.
- What the gate finds is shown in the chat: its note asks the author for a block with each finding and what was done with it. Answers are counted finding by finding, and the daily line counts texts with a decision instead of the decisions in them. `skills/prime` shows the block in an operator item.
- `skills/prime`: an item for the operator that rests on a spec under review waits for that round's first verdict, at most 20 minutes, so that one decision is not asked twice.
- `hooks/goal-card.mjs`: every session and subagent starts with the end goals of its project; subagents also get one line about decisions.
- `hooks/rubric-gate/install.mjs`: installs both, prints every change first with `check`, and takes everything out again with `undo`, including what it replaced.
- `tests/rubric-gate/`: the first tests of this repo (`node --test`, no model call).
- `claude-rules/graded-decision-rubric.md`, `heavy-runs-quiet-machine.md`, `live-agent-coordination.md`, `prime-orchestrator.md` and `skills/prime`: what changes where the gate is installed.

### Changed — rubric gate: a look may take four minutes
- A held message, a question dialog and a draft wait up to 240 s for their look (180 s before). The longest look so far took 185 s and came too late. The time limit of the second model stays 200 s, that of a whole check 300 s.
- The wait stands in the settings entry (`rubric-gate.mjs --hold 240`, timeout 260), so a session that still runs with the older entry keeps 180 s and is never cut off. `look.mjs --hold <seconds>` gives a text nobody is waiting for more time.
- `skills/prime`: an item for the operator is shown once, when its review and its look are back. Nothing is announced ahead.

### Changed — Railway host speed

- `claude-rules/railway-host-speed.md` and `skills/d-railway-speed/scripts/config.example.json`: a gate run may redeploy the same build up to 8 times (was 5) before it stays on the last host.
- `skills/d-railway-speed/scripts/verdict.mjs`: a reading up to 2 % above the median counts as FAST. That is the noise of one host; before, a gate run went past such a host.

### Changed — hooks

- `hooks/prime-waiting-signal.mjs`: a question dialog signals when it really opens (`PermissionRequest`), no longer when it is attempted. Take the `PreToolUse` entry for `AskUserQuestion` out of `settings.json`, or a dialog signals twice.
- `hooks/check-skill-drift.mjs`: also compares subfolders of `hooks/`, and `.txt` and `.json` files.

### Changed — d-handover: every handover names the receiving session

- `skills/d-handover`: new Step 9.0. Every handover prints a `/rename <name>` line in its own block above the prompt, to be pasted into the new tab first. The name is `P<n> <task name>` for work that belongs to one of the operator's numbered projects and the task name alone otherwise; a handover that continues the same task keeps the session's name. The prompt's first line and the handoff doc's header carry the same name, and the audit footer gains a `session-name:` line.
- `README.md`: the d-handover section lists the rename line.

### Changed — graded-decision-rubric: the rubric travels to subagents

- `claude-rules/graded-decision-rubric.md`: new part "Subagents — the rule travels in the dispatch prompt", with a Dispatch Checklist row. A subagent asked to choose between approaches or to recommend now names the end goal first, says what each option delivers on it, treats safety as a gate and delivery as the score, shows the ladder before any keep or refusal, and ends its report with "Avenues not taken". The CLAUDE.md block gains a "Propagate" sentence.
- `claude-rules/dispatch-checklist.md`: the example table gains the matching `DECIDE` row.
- `README.md`: the Dispatch Checklist entry lists the decision rubric among the carried lines.

### Changed — prime: a small keep is decided by prime

- `skills/prime`: a narrowing of what the product delivers stays the operator's, with one exception. Prime answers a small keep itself: one that sits inside a design the operator already approved, shows the ladder's results, has a counted cost of zero pages and files on the stored scans, and is filed as a debt row (a condition of prime's `DECIDED`). A keep with a counted cost, an uncounted cost, a page class left out, a refusal or a narrower promise to customers still goes to the operator.
- `claude-rules/prime-orchestrator.md`: the reserved list names the same exception.
- `README.md`: "Where it stops" names it.

### Changed — prime: routine decisions are answered by prime, and only reserved ones reach the operator

- `skills/prime`: new part "Deciding for the operator". A session sends prime a decision it would stop for (`DECIDE?`); prime checks the evidence itself and, when it is positive of the answer, replies `DECIDED` (with or without conditions) or `COUNTER`, and works a disagreement out with the session. A reserved list stays the operator's, however sure prime is: every YES-gated action, anything live, a project's direction (any narrowing of what the product delivers included), sensitive matters, and a decision that replaces something the operator ruled explicitly. Each decision prime took is one line under "Decided for you" in its next message; the operator overrules one with `reopen D<n>`.
- `skills/prime`: an answer the operator types in prime's tab is passed on to the session for every decision except a YES-gated action; a paste-ready answer is written only for a session stopped at a dialog. A YES-gated action and a permission prompt get facts from prime, never a verdict.
- `skills/prime`: at a review loop's fourth red verdict prime may allow one more round itself when the last review has no Critical and fewer Major findings than the one before.
- `claude-rules/prime-orchestrator.md`: the sessions' half — `DECIDE?` with no question dialog, what `DECIDED`, `COUNTER` and `TO OPERATOR` mean, when to answer `DISAGREE`, and that a `DECIDED` on a reserved matter or on a question the session did not send is not acted on.
- `README.md`: the prime section describes the delegation and the reserved list.

### Added — d-make-intro skill: narrated explainer videos in one house style

- `skills/d-make-intro`: `/d-make-intro` makes a narrated video of about 15 to 18 seconds that explains a project or its architecture. Voice, speed, loudness, colours, fonts, camera feel and file format are fixed in the scripts, so videos made for different projects match. Everything runs on the user's machine; the script is not sent to a speech service.
- `scripts/intro.py`: `setup`, `voice`, `stills`, `render`. Times every spoken word, reports cut-off, overlapping or too-small labels and a ticket that leaves the frame, stops a scene that never finishes drawing, refuses to overwrite a video without `--replace`, and checks the finished file (length, format, loudness, speech).
- `scripts/kit.js`: the shared drawing kit. `example/`: the reference video's sources and contact sheet.
- `README.md`: new section 23 and table row.

### Added — d-make-intro: nothing private in a public video

- `skills/d-make-intro/SKILL.md`: new part "Every video is public". Names on screen and in the narration come from the project's public pages; a part without a public name is called by what it does. Before, the skill asked for each part's name in the code.
- `scripts/intro.py`: `stills` lists every text in the video and what is private or not cleared; `voice` and `render` refuse it. Checked are all frames, the narration, the subtitles, the title and the file name, against patterns (e-mail addresses, keys, local paths, internal addresses), the user's private GitHub repositories, this computer's user and name, and a private list kept outside every repository. New key `public` in `script.json` gives the reason for each name that looks like code or a host. Drawing a picture into the scene is refused, because text inside it cannot be read.
- Scenes made earlier need `public` entries before they render again. Adding them no longer asks for a new voice recording.
- `example/`: neutral title and closing line.

### Changed — graded-decision-rubric: safety is a gate, delivery is the score; reviews look both ways

- `claude-rules/graded-decision-rubric.md`: new part "Find the way that gets both". With safety ranked first, "do nothing" wins or ties every decision, and many defensible decisions add up to a product that does nothing. Now: safety and security are a gate (a stated bar, pass or fail, no credit above it) and delivery is the score among the options that pass; a safety measure costs the least usefulness that still closes the risk; both sides get a checked number before a choice; a five-rung ladder (measure, shrink the keep, more proof, ship guarded, split the cases) comes before any keep or refusal and is shown; a narrowing that survives it is a debt with its cost and exit test; the floor is the bare minimum, never a declared number, compared on the same inputs; every question holds one option that aims at every goal. Criterion 1 is graded in two steps (gate, then score); a new-problem con must be sized. Install block updated to match.
- `skills/d-review`: ninth dimension **Delivery** — a keep with no stated cost, a keep wider than the unit in doubt, a refusal chosen before a measurement or a narrower design was tried. Same weight as a safety gap; a risk finding names the narrowest cure; a fold that closed a risk by delivering less is a finding.
- `skills/prime`: on a heavy decision every verdict, a plain agree included, carries the end-goal lines and the grades; an option that delivers less goes to the operator only with the ladder's result or the design that would avoid the loss.
- `README.md`: the rule's section and the review skill's row describe the change.

### Changed — graded-decision-rubric: an end-goal block opens every recommendation

- `claude-rules/graded-decision-rubric.md`: the end-goal gate becomes an **end-goal block**. It names the project's end goals (usually more than one: deliver, and stay safe) and says, per option and per goal, whether the option delivers more, the same or less than today on a checked case. Delivering less on any input is 🔴 on the goal, never amber, also for the "safe" option; when every safe option is 🔴 the agent says the current design cannot meet the goal and names the next design to test; an unmeasured fit is ⚠️ with its measurement and gate. Criterion 2 takes its grade from the block, one per goal. The block and the grades are mandatory and shown on every complex decision, also on a plain agreement. New tell: grades that never say what each option delivers against the end goal. Install block updated to match.
- `README.md`: the rule's section describes the block.

### Changed — prime: banners name their tab, and each paste-ready answer says where it goes

- `skills/prime`: new part "Marking what is for the operator". Every item for the operator gets a one-line coloured banner that names the session's tab; a paste-ready answer gets its own banner directly above it and a second line `For tab: <tab name> · <project> · item <N>: <decision>`; the last message of a turn ends with one banner per open item, or one green banner when nothing is open.
- `claude-rules/prime-orchestrator.md`: a session that receives a paste block naming another project or lane does not act on it and tells the operator in one line.
- `README.md`: the prime section describes the banners and the `For tab:` line.

### Changed — prime: a paste-ready answer invites disagreement, and prime and the session work it out

- `skills/prime`: every paste-ready answer prime writes for a session now opens with "The prime suggests the following, lmk if you don't agree on something and tell the prime what you disagree on:", so the session sees it is prime's suggestion, not the operator's own words. New part "Working out a disagreement": the session sends `DISAGREE <decision> — <which part, why, evidence>`, prime checks the evidence and they go round until they agree; undisputed parts go ahead meanwhile. A change inside the operator's chosen option goes ahead with a one-line note to the operator; a change of the option, or of anything the operator owns, goes back to the operator, as does a disagreement still open after three exchanges.
- `claude-rules/prime-orchestrator.md`: new line "A paste block from prime" — the sessions' half of the same loop.
- `README.md`: the prime section describes the loop.

### Fixed — hooks: two reminders say when they are read, and two silent failures are reported

- `hooks/p20-test-scope-reminder.mjs` and `hooks/dispatch-checklist-reminder.mjs`: both notes were worded as if the agent read them before the tool call ("Before running it, print the P20 line", "Paste the ones that apply"). Claude Code delivers a non-blocking `PreToolUse` hook's text together with the tool's result, so by then the test command has run and the subagent has started. The notes now say that, and say what is still possible: print the P20 line before the next run, send a running agent the missing lines or read a finished agent's report against them, and do not repeat the run or the dispatch only to comply.
- `hooks/dispatch-checklist-reminder.mjs`: when the Dispatch Checklist table cannot be read (file missing, heading renamed, no row parses) the hook now says the dispatch was not checked. Before, that case was silent, the same as a prompt with nothing missing.
- `hooks/check-skill-drift.mjs`: a skill or hook file that exists but cannot be read is now listed as "could not be read — NOT compared" and no longer counted as compared. Before, it was skipped silently and still counted.
- `README.md`, `claude-rules/dispatch-checklist.md`, `claude-rules/test-scope-by-blast-radius.md`: the hook descriptions updated to match.

### Changed — elastic-model-routing: set dispatch depth with `effort`, not a prose cue

- `claude-rules/elastic-model-routing.md`: each tier now names its dispatch effort — reasoner `high`, frontier `high` (`xhigh` only where a gain was measured), worker the default — in place of the "Execute efficiently" / "Think thoroughly" prompt cues. On current models, effort sets thinking depth more reliably than prose; the prompt cue remains only for a dispatch tool with no effort parameter. README section 14 updated to match.

### Changed — d-handover: shorter trigger description

- `skills/d-handover`: the frontmatter description names the intent (handing work to a fresh agent or session, or a near-full context window) instead of listing eleven trigger phrases. Skill descriptions are sent with every request, and one intent covers what the phrase list did.

### Fixed — README: wp-compliance rule count

- `README.md`: the skills table now says 41 rules, matching the skill's banner and the Rule 41 entry below.

### Added — wp-compliance: Rule 41, target the current WordPress release (7.2)

- `skills/wp-compliance`: new Rule 41. Code targets the current WordPress release (7.2 as of 2026-12-08) and a test result counts only when the stack it ran on is on that release: read the core version and write it beside the result, check deprecations against the release itself, keep the `Requires at least` floor (Rule 39), and raise `Tested up to` only after the run passed. Added to the pre-code checklist, the subagent compliance block and the quick release checklist; banner and README now say 41 rules.

### Changed — prime: a light on every verdict, and a paste block for the session

- `skills/prime`: prime's verdict on a waiting session's recommendation now leads with a light — 🟢 agree, 🟡 agree with conditions, 🔴 disagree. Under every 🟡 and 🔴 prime adds one paste-ready block: the operator's answer to that session, with the chosen option, each condition or the reason, and the next step. It never carries a YES for a push or deploy. A 🟢 needs no block.

### Changed — prime: no five-minute watch check

- `skills/prime`: prime no longer schedules a recurring `ListAgents` check. Each run showed in prime's chat as a visible message and a "quiet" reply every five minutes. The signal hook still wakes prime the moment a session opens a question, permission or MCP input dialog; a question left as plain text reaches prime with that session's next message or on prime's next event.

### Changed — prime: one bold number per decision, and a fixed verdict form

- `skills/prime`: when sessions need the operator, each question, decision or input gets its own bold numbered heading. Prime's verdict on a session's recommendation is one of four bold forms — **I agree with the recommendation.** (no reasons), **I agree with the recommendation with conditions:** (numbered conditions), **I disagree with the recommendation.** (why, and its own pick), or **Not checked**. The check behind the verdict goes on the board. On a heavy decision (two or more defensible options, and a wrong pick is costly or hard to undo) prime grades the options with the graded decision rubric before its verdict — checking the session's own grades where it gave them — and shows the grades under a conditional agree or a disagree; a simple decision gets the verdict alone.

### Added — prime is woken the moment a session stops for the operator

- `hooks/prime-waiting-signal.mjs`: on a question dialog (`PreToolUse` for `AskUserQuestion`), a permission dialog (`PermissionRequest`) or an MCP input dialog (`Notification`, `elicitation_*`) it writes a small signal file under `~/.claude/prime/signals/`. It writes only where prime has run, prints nothing and never changes a session's decision.
- `skills/prime/scripts/wait-for-signal.mjs`: prime waits on those files in the background, at no cost, and is woken when one lands; a signal that arrives while prime is busy is kept for the next run. The five-minute watch check stays as the backstop. `board-rotate.mjs` deletes signals older than two days.

### Added — prime: picks up a session waiting on the operator, and keeps its board small

- `skills/prime` (new section "A session waiting on the operator"): a session stopped at a question dialog or permission prompt cannot message prime, and the skill only reacted to a `WAITING` line, so such a question went unnoticed. Prime now checks `ListAgents` on every event and on a five-minute watch check, reads the open question with the new `scripts/pending-question.mjs`, re-checks the session's recommendation, and tells the operator whether it agrees and why not. "Nothing needs you" only after a listing that shows no session waiting.
- `skills/prime/scripts/board-rotate.mjs`: backs the board up into `~/.claude/prime/archive/`, keeps 14 days / 30 files / 2 MB, and warns past 12 KB; the skill says what each board rewrite leaves out.
- `claude-rules/prime-orchestrator.md`: a session sends `WAITING` before it opens a question dialog, with its recommendation in the text before it.

### Fixed — prime: two loose ends, in exploration findings and in the review loop

- `skills/prime`: a finding prime sends a session as information now asks for one word back (`taken` / `not taken`); `not taken`, or no answer by that session's next `DONE`, means the ledger row is owed. Before, such a finding could end without a row.
- `skills/prime`: the review loop's stop counts reviews (the `-rN` of the review file), not Revs, and says what it stops: after a fourth red review prime starts no further review until the operator has answered; the author may go on folding. Reviews run before the loop came to prime count too, and a review already running at the stop runs to its end.

### Changed — prime: a finding from its own work gets its ledger row

- `skills/prime` (new section "A finding from your own work") and `claude-rules/prime-orchestrator.md`: a cross-project finding raised by a reviewer prime ran, or by prime's own exploration, no longer waits on prime's board alone. The session whose work it came from files the row (`yours to file`); prime writes that one row itself only when no such session is live. It is the only thing prime writes outside its own folder. An unfixed security gap gets a row only in a private or untracked ledger; the owning session and the operator are told at once either way.
- `skills/d-focus-tasks` ("Cross-project rows") and `claude-rules/cross-project-findings.md`: the row's origin may be `PRIME` for a finding from prime's own exploration; with no known place in the target project, the existing-row check searches for the basis file's name.

### Fixed — elastic-model-routing: a subagent's effort can be set on the dispatch

- `claude-rules/elastic-model-routing.md` and the README passage said no per-dispatch effort parameter exists. The Agent tool has one. The rule now says: set it when a rule, a skill or the operator names a level; otherwise leave it unset and steer depth with the prompt cue.

### Changed — doc-debt is closed automatically, before and after a push

- `claude-rules/github-push-warning.md` Step 2: Claude no longer proposes doc edits and waits for `apply`. It decides itself — important debt (a reader would be misled or would miss something) is written and committed on top of the work; already-documented or unimportant debt is skipped — and shows the edits in the push warning message, so the one YES covers them. `[doc-debt: skipped — …]` now means "could not close it".
- `claude-rules/post-significant-push-audit.md` Step 1: the "Ratify project docs/plans … (y/n)" question is gone. Claude checks skipped debt, what only becomes true after the push, and what the pre-push step did not cover, fixes what is important, and prints one `[post-push docs: …]` line.

### Added — prime orchestrator: one session directs the others

- `skills/prime` (`/prime`): makes one session the main orchestrator of the other live sessions — machine schedule for heavy runs, one-recipient message routing, cross-project reuse, the external spec review loop (one reviewer agent per spec, kept across its revisions; `d-review` unchanged), its own minor read-only exploration of avenues the sessions missed, a board file for recovery, and a plain graded format for anything it puts before the operator. It never gives or passes on a YES.
- `claude-rules/prime-orchestrator.md`: the CLAUDE.md block every other session follows while a session named exactly `prime` is live; sleeps otherwise.
- `hooks/prime-session-title.mjs`: optional `UserPromptSubmit` hook that names the session `prime` when the operator types `/prime`.
- `skills/prime`: the spec reviewer runs on the second-tier model (the tier below the frontier) at high effort. Every other agent prime starts does too by default; prime may step up to the frontier model, and to extra-high effort in extraordinary cases, and says so each time.

### Added — plan execution mode: choose, don't ask

- `claude-rules/plan-execution-mode.md`: after a plan is written the agent no longer asks "subagent-driven or native?" — it chooses from what the plan shows, prints a one-line `[exec mode — …]` stamp and starts. A plan from a spec that cleared external review starts at once; any other plan keeps the check-in. No gate is removed.
- `skills/d-handover`: the hold chain and the carried rules follow it.

### Changed — cross-project follow-up ids carry their subject; rules point at prime

- `claude-rules/cross-project-findings.md` + `skills/d-focus-tasks`: the row id is now `FU-FROM-<origin>-<n>-<subject>` (2–5 lowercase words naming the set), replacing `FU-POSSIBLE-IMPROVEMENTS-FROM-<origin>-<n>`. Existing rows keep their ids; `<n>` counts across both forms.
- `claude-rules/live-agent-coordination.md`, `claude-rules/heavy-runs-quiet-machine.md`, `claude-rules/cross-project-findings.md`: with a prime orchestrator live, the hello, the heavy-run notices and a finding's peer notice go to prime.
- `skills/d-handover`: the prime rule joins the always-carried rules; both templates name it.

### Changed — live-agent coordination: mute unrelated peer messages

- `claude-rules/live-agent-coordination.md`: a peer message that does not concern your own work is handled silently — act on it if it affects you, but do not relay it to the operator; surface it only when it touches your work or you see a problem in it. Adds the matching "noise that buries the signal" failure.

### Changed — dispatch-checklist triggers are whole-word phrases; session names

- `hooks/dispatch-checklist-reminder.mjs` + `claude-rules/dispatch-checklist.md`: trigger keywords now match whole words (a trailing `*` makes one a prefix), and the sample rows use specific phrases — single words over-matched ("spec" hit "specific", "plan" hit "planning", "flag" hit "flag it").
- `claude-rules/live-agent-coordination.md`: peers see the session name `ListAgents` shows, not the editor tab title; automatic names can change on restart, so re-list instead of reusing a remembered one.

### Added — Dispatch Checklist rule + hook, and the drift-check hook

- `claude-rules/dispatch-checklist.md` + `hooks/dispatch-checklist-reminder.mjs`: the lines subagent prompts must carry live in one CLAUDE.md table; a non-blocking Agent/Workflow hook reads it at dispatch time and lists only the missing lines. `hooks/check-skill-drift.mjs` is now published and also compares `hooks/`.

### Changed — `skills/d-handover`: un-numbered rules carried by heading; newest review round only

- Background Jobs and the Railway rules can be carried (matched by heading); P17 is carried when flag / config work is in flight; the "spec still in revision" check reads only the newest review round.

### Changed — `claude-rules/d-focus-tasks.md`: slimmed to the triggers; behaviour lives only in the skill

- The rule keeps WHEN (triggers, "material followup", invoke automatically, the no-ledger duty); HOW points to the skill. Fixes two drifted errors: "create new" is Option 3, not 2, and the prompt has four options, not three.

### Changed — `claude-rules/f-check-eff.md`: graded bundle/defer, cross-project gains routed, estimates tagged

- The in-scope detour asks with a graded recommendation; a gain for another project goes the cross-project-findings way; ≥ 20 % estimates are tagged ⚠️ unless measured; the install block now matches the live rule (process-gap paragraph added, exclusion worded generally).

### Changed — `claude-rules/d-assumption.md`: override in the install block, no 🟢 for hollow checks, memory state vs decisions, one tag set

- The install block now carries the propagation override (previously only in Notes, so installers got the loose bar alone); a hollow check earns no 🟢 even in chat; remembered state is ⚠️ until re-checked, remembered decisions are 🟢 with the note cited; the six shared tags are listed with their source rules.

### Changed — `claude-rules/cross-project-findings.md` + `skills/d-focus-tasks`: no duplicate rows, owner told, backups out of the ledger folder

- A cross-project finding is checked against the target's live ledger before a row is added, and the owning project's live session is told. Ledger backups go into `ledger-backups/` (20 newest kept, older ones deleted only with the operator's go, none younger than ~1 h touched); previously they sat beside the ledger, where searches counted them.

### Changed — `claude-rules/heavy-runs-quiet-machine.md`: pre-approved short solo slots, stale-window timeout, slot coordinator

- Solo slots under an operator-agreed limit need no ask (longer ones still wait); notice well ahead; heavy operator use makes timing runs wait; past ETA + ~25 % without DONE, ping the holder, then the operator; an optional slot coordinator schedules but never authorises; at most ~3 shared heavy runs machine-wide; install block re-synced.

### Added — `hooks/p20-test-scope-reminder.mjs`: a reminder before every test run, for every agent

- Non-blocking `PreToolUse` hook; matches Jest binaries, npm/pnpm/yarn test scripts, `node --test`, phpunit, pytest, vitest, mocha, playwright test, go/cargo test; silent for `--listTests` and for commands that only mention a runner.

### Changed — `claude-rules/test-scope-by-blast-radius.md`: every agent, every test run; empty selection is not a pass

- New rule 0 (one-line P20 stamp before any test run); rule 2b (0 tests for a code change ⇒ full tier + coverage follow-up); rule 4 aligned with the solo/shared heavy-run rule; the derived slow set reads A/B/C; the pre-amendment example is labelled; private memory names removed; install step for the hook.

### Changed — `claude-rules/verify-before-amplify.md`: a 🟢 needs a check that could have come out the other way

- New rule 6 lists the hollow checks (incomplete sweep, unequal comparison, wrong tree, never exercised, rival not ruled out); peer-session claims count as inherited; install block re-synced.

### Changed — `skills/d-security`: evidence per item, current OWASP password figures, CSRF and more

- Pass / fail / N/A / not-checked with evidence; wp-compliance first for WP code; Argon2id m=19 MiB t=2 p=1 (OWASP, checked 2026-11-30); new CSRF/cookie, webhook, open-redirect, header, log-hygiene and secret-scanning checks; OWASP categories named, not numbered (57 → 66 checks).

### Changed — `claude-rules/graded-decision-rubric.md`: end-goal gate, explicit security grade, one rubric per part

- An end-goal check comes before ranking; criterion 1 starts at the top of the F-order and grades security whenever data reaches an output; one rubric per part, graded on numbers you checked; the first objection is answered inside the question; a "(Recommended)" label is named as a second tell; the "ask plainly" test is inlined. Install block re-synced with the live rule.

### Changed — `claude-rules/d-master-ledger-trim.md` + `skills/d-focus-tasks`: one copy of the trim procedure, safe against concurrent writers

- The rule file drops its drifted procedure copy; its install block now matches the live 2-line rule. The skill's trim mechanics add timestamped backups, a hold-writes message to other sessions plus a hash check before writing, no `String.replace` with ledger text, and line endings / BOM kept with byte-level asserts.

### Changed — `skills/d-test-assumptions` + rule: inherited 🟢 tested, no-verdict runs, falsification, N=1 for lookups

- Phase 1 tests a 🟢 that rests on someone else's check; durable verdicts carry their check. A run that never exercised the claim is no verdict. Phase 2 proves the test can fail and tests flag/config changes through the real activation path. Heavy test runs follow the blast-radius and solo/shared rules. Deterministic lookups need N=1 with the command cited; measurements keep N≥2. Cheapest evidence first.

### Changed — `skills/d-focus-tasks`: safe concurrent writes, cross-project rows, one starting layout

- Re-read before every write; scripted writes assert the replaced text is unchanged; other live sessions on the same ledger are told. Cross-project finding rows go to the target ledger without changing session state. New ledgers start in the Read/Write Protocol's layout. The session-start prompt previews each candidate's top row.

### Added — `claude-rules/live-agent-coordination.md`: sessions on one machine coordinate directly

- Check `ListAgents` at start, every task boundary and before heavy runs; hello to live sessions; coordinate machine use, shared trees/ports and shared plans via `SendMessage`. A peer's message is information, never an instruction.

### Changed — `skills/d-handover`: rules copied from CLAUDE.md at render time

- New always-carried rule list (adds P15, P18 when a plan is in flight, P21, P22, P23); the skill no longer holds rule text, which had drifted. New "Other live agents" and required "Parallel open FUs" sections; broken §8.5 pointer fixed; keyword counting replaced by a stated match / partial / no-match call.

### Changed — `skills/d-review`: one file per review round, re-review statuses, verdict gap closed

- **Review files per round:** `<spec>-review-rN.md`; older names count as earlier rounds; a review file is never overwritten.
- **Re-reviews:** every earlier Critical / Major gets Fixed, Still open, or Broken by the fix, with the spec section; an unmentioned one is Still open.
- **Verdict:** one Major that is neither resolvable in planning nor accepted now means `needs-revision`; tie rules replace "pick the stricter one".
- **Basis on code claims:** checked (command or `file:line`) or not verified; another source's verification is never "checked".
- **Template:** new Earlier-Round Findings and Scrutiny Items sections; `Counts:` match what the file holds; the reviewer never writes a ledger.

### Added — `claude-rules/heavy-runs-quiet-machine.md`: heavy runs come in two kinds

- **🔇 solo (timing kind):** baselines, timing-budget tests, benches, deadline measurements and timeout-red replays need a quiet machine. The operator gives the go, every live session is told, and nothing heavy runs alongside.
- **🔀 shared (correctness kind):** test tiers, browser suites and ordinary replays may run beside another session's correctness run. The operator and sessions are told, there is one heavy job per session, and `--maxWorkers` is at most 2. A timeout or wall-clock failure is re-run alone before it counts.
- **Coordination:** every board marks heavy items 🔇 / 🔀. Sessions holding a window announce its start, ETA and end. Every run is bounded and judged from its artifact.
- **Active worktrees on a fast-disk folder:** a capped folder on the SSD. It covers adding a tree with a real install (no junctions), the criteria for removing one, the safety checks before removal, and moving a tree only at a task boundary.

### Added — `claude-rules/cross-project-findings.md`: findings for another project go to the operator

- While working in one project, a security gap, a significant error or a significant improvement for ANOTHER project is told to the operator in chat, recorded as one `FU-POSSIBLE-IMPROVEMENTS-FROM-<origin>-<n>` row in that project's ledger, and not explored further.

### Changed — `claude-rules/test-scope-by-blast-radius.md` (P20): every tier runs only the tests a change can reach

- **Fast tier:** the computed **related set** for classes A/B/C, not the full suite. It is the import graph of the changed modules (`jest --findRelatedTests`), plus tests that name a changed module, tests that start source code in a child process, the changed tests and the standing guards. **Full** only for class D (shared test or build setup), plus once per lane before the release commit.
- **Slow tiers:** class C moves from "full" to the derived set, which starts from the related set computed with the slow tier's config. Class D stays full.
- The ⚠️4 "full suite on shape / decision changes" lesson stays met: an exact-shape pin imports what it pins, so the graph selects it.
- Measured on the CU Scanner worker: a change to a hub module selected 494 of 840 suites (about 4 of 7 min); a change to one standalone module selected 10 of 840.
- Operator directive 2026-11-13: "Only run tests which are needed regarding the current changes/work. If everything is needed and it needs to run a full test so be it."

### Added — `claude-rules/test-scope-by-blast-radius.md` (new CLAUDE.md rule, P20, all projects)

Picks a test run's scope by **what the change can reach**, never by habit ("full") or by "the files I touched".

**The failure it prevents, both directions:** 2026-11-09 — three record-only telemetry ints on one row, and the executor started all 50 in-band Chromium integration suites (60–120 min, output buffered) when a grep showed 9 could observe the row (stopped at 35 min on the operator's question); and the standing ⚠️4 lesson — shape/decision changes verified on touched-file lists went red in suites nobody listed.

**The rule:** classify before the first run — **A** leaf/additive · **B** shape · **C** decision/behaviour · **D** shared infra. Fast tier (parallel unit): full for B/C/D, and for A when ≤ ~10 min. Slow tiers (in-band integration / browser / container): C/D full; A/B the grep-**derived set** (tests referencing the changed symbols / event or field names / paths; goldens holding the event — bare-token grep first — and their loaders; generic row sweeps), cited with commands and counts; an underivable set ⇒ full. Long runs: one heavy job at a time, log file, JSON artifact, chained on the artifact, ETA from measured per-suite times; container tiers mirror the scope.

Composes with (never loosens) the ⚠️4 "full suite on return-shape / decision changes" lesson, which governs the fast tier. Installed as **P20** in `~/.claude/CLAUDE.md`; carried into `/d-handover` prompts and subagent dispatches (default block + Full menu).

### Changed — renamed `skills/railway-speed` → `skills/d-railway-speed` and `skills/show-host` → `skills/d-show-host` (breaking: slash commands renamed)

- The two skills now carry the `d-` prefix used by this repo's other operator skills. Invoke them as `/d-railway-speed`, `/d-railway-speed gate` and `/d-show-host`; the old `/railway-speed` and `/show-host` names no longer resolve. Behaviour, scripts and config format are unchanged — the scripts find `config.json` beside themselves, so only the install folder moves.
- **Upgrading an existing install:** rename `~/.claude/skills/railway-speed` → `~/.claude/skills/d-railway-speed` and `~/.claude/skills/show-host` → `~/.claude/skills/d-show-host` (your `scripts/config.json` moves with the folder), replace both `SKILL.md` files, and update any `/railway-speed` mentions in your `~/.claude/CLAUDE.md` (see `claude-rules/railway-host-speed.md`).

### Changed — `skills/railway-speed` (instant SLOW verdict by CPU model)

- New `slow_cpu_models` config list (default `["Icelake"]`, case-insensitive substring), checked before the median rule: a matching CPU string is SLOW whatever the score, so the gate redeploys such a box at once instead of waiting for enough deployments to rank it. "Intel Xeon Processor (Icelake)" is the generic hypervisor string of rented cloud-burst capacity; measured 1.5× slower than the platform's own AMD EPYC hosts (1110–1201 vs 775–830 ms, even on a quiet box), and a public forum report saw ~2.5×. `[]` disables the rule. Verdict logic moved into `scripts/verdict.mjs` so it can be tested on its own.

### Added — `skills/railway-speed` (host-speed check + redeploy gate for a Railway worker)

- **`/railway-speed`:** benches the live container's host over `railway ssh` (3 × a fixed single-thread loop, min of 3; plus the box's 1-min load and CPU model), appends the sample to a machine record and a human log table, and replies with one fixed line + the verdict rule. Verdict is relative, not a fixed bar: FAST = at or below the median of per-deployment best scores once ≥ 4 deployments are sampled, CALIBRATING before. Cadence: after every real deployment, once every 24 h, on demand; a slow host seen in a normal scan read is flagged in the read's first line.
- **`/railway-speed gate`:** under the operator's explicit standing authorization only — waits while a job is in flight, benches, and while not FAST runs `railway redeploy -y` (same build; the build stamp is read back and a change aborts), up to `max_redeploys_per_run` (default 5) tries; prints an attempt table and which attempt satisfied; none ⇒ stays on the last host and prints the retry due time.
- Scripts read a local `scripts/config.json` (linked repo dir, service, record paths — `config.example.json` ships; the real file is git-ignored). Born from a day where a slow shared host (captures ×2, bisect starved at 0 rounds) looked like a failed bake; four same-build redeploys in four minutes landed four different boxes (1201 → 1110 → 830 → 815 ms).

### Added — `claude-rules/railway-host-speed.md`

- CLAUDE.md rule for the two skills: bench after every deployment and once every 24 h, flag a slow host in the first line of any scan read that shows one, pre-authorize same-build redeploys through the gate only (max 5 tries per run; a real deployment resets the daily clock), every other Railway write stays confirm-gated; the retry time is written into the record because session timers die with the session.

### Added — `skills/show-host` (`/show host`)

- Read-out companion of `railway-speed`: runs the same bench and replies with one table (deployment, build, CPU model + cores, 1-min load graded quiet / busy / crowded, CPU-loop speed, verdict) plus the last three samples for drift. No gate, no cadence, no redeploys.

### Added — `claude-rules/post-significant-push-audit.md` (Step 0: plain push summary)

- New Step 0, run after **every** remote push (not gated by significance) and before the doc-debt y/n: a plain-language summary of what was pushed (repo, branch, SHAs, one sentence per change), how it helps the project (tied to the ledger / stated goal, marked measured vs expected), and what to scan / test (post-deploy note when not yet live; scan URLs one bare URL per line in a pasteable block with scanner-added parameters stripped; never invented). The significance gate now governs Steps 1–2 only.
- Synced the UI / admin-page / observability / telemetry-channel carve-out from the installed copy into the rule and its install block: such pushes skip the Step 2 F-CHECK-EFF sweep (the F-* yardstick is scan-pipeline-scoped); Step 1 still fires.

### Changed — `skills/wp-compliance` (Rule 40: layout stability)

- New check: record each component's layout mode per width and fail on more than one switch as the window narrows; test both sides of every wp-admin width jump (admin menu fold at 960px, removal at 782px, plugin sidebars). Breakpoints go at the component's measured minimum; sidebars move by available width via a container query on the parent.

### Changed — `skills/wp-compliance` (Rule 40: text-collision check)

- New check: compare the drawn boxes of every text run and flag overlaps between different elements; box-level checks cannot see content moved by relative offsets, transforms or negative margins. Percentage alignment nudges (`position: relative; left: N%`) added to the known causes.

### Changed — `skills/wp-compliance` (Rule 40 tightened)

- Width ladder adds 1366/1200/1100 (the band where the wp-admin sidebar leaves cards narrowest); new checks for table-cell spill and for tooltips opened by keyboard focus (opens, stays in the viewport, not clipped, does not cover its trigger, measured at the viewport-level popover when one is used); `nowrap` headers with absolutely positioned help markers added to the known causes; narrow tables become compact labelled grid cards instead of one value per line.

### Added — `skills/wp-compliance` (Rule 40, from a responsive audit)

- **Rule 40 — no visual breakage and no horizontal scrollbar at any viewport width:** width ladder 1920→360 with realistic long data; four automated checks (page overflow, element past its container, inner horizontal scroll, clipped button labels) plus a look at the screenshots; unreachable states must fail the audit; known causes (fixed table `min-width`, `nowrap` + fixed-width buttons, desktop nudges on phones, two-column grids with more children, window breakpoints for sidebar-dependent components → container queries); wide tables become labelled rows with the label in a fixed gutter.
- Pre-code checklist, subagent compliance block and Quick Release Checklist gain the matching items; banner and README now say 40 rules.

### Added — `skills/wp-compliance` (Rules 37–39, from a WordPress.org review round)

- **Rule 37 — one distinct prefix on every global name,** listing everything reviewers count (namespace, constants, options, transients, cron and custom hooks, AJAX and nonce actions, REST namespace, handles, localized JS objects, page slugs); five characters or more; no `function_exists()` wrappers. Renaming the prefix of a shipped plugin is a data migration: one old↔new name list shared by the migration and uninstall, rename rows in place from an explicit list, re-schedule cron events, keep wire names, check regex-boundary misses and JS↔`wp_ajax_` action parity, point `PrefixAllGlobals` at the new prefix only.
- **Rule 38 — load the admin include before calling an admin-only function outside wp-admin** (`is_plugin_active()`, `get_plugins()`, `get_plugin_data()`, `WP_Filesystem()`, `download_url()`, `media_handle_upload()`, `dbDelta()`); newer core loads some of these everywhere, which hides the fatal, so test on the oldest supported version.
- **Rule 39 — clean-install WP_DEBUG pass on the oldest and current supported WordPress through every entry point,** with incomplete stored records, an empty plugin section in debug.log, stylesheet only on own screens, container-scoped CSS; test a copy of the build, since WordPress deactivates a plugin whose main file briefly disappears.
- Pre-code checklist, subagent compliance block and Quick Release Checklist gain the matching items; banner and README now say 39 rules.

### Added — `skills/wp-compliance` (Rules 35–36; Rule 32 tightened, from a WordPress.org review round)

- **Rule 35 — never hand-print `<style>`/`<script>`;** table of the enqueue function per case, including a file-less style handle and `wp_print_inline_script_tag()` for data blocks, with the whitespace core adds to that output.
- **Rule 36 — the admin menu title is an identifier:** page hook names derive from it, so a rename must change the title with the slug or the plugin's screens lose their assets silently.
- **Rule 32 tightened:** an explicit uninstall list must be diffed against the other component's real option names and guarded by a test; cached copies of another component's values go under your own key.
- Quick Release Checklist gains the two items; banner and README now say 36 rules.

### Added — `skills/wp-compliance` (Rules 30–34, from a WordPress.org submission audit)

- **Rule 30 — verify the declared minimum PHP version.** Syntax newer than `Requires PHP` (readonly properties, `true` types) is a fatal error on older PHP that only shows on the first request loading the class. Verify statically with PHPCompatibility 10.x (9.3.5 cannot see PHP 8.1+ features) and at runtime with tests on the minimum PHP in CI.
- **Rule 31 — no outbound request before the user opts in** (WordPress.org guideline 7), with the External services readme section checked against real payloads and a `->never()` test for the no-opt-in state.
- **Rule 32 — uninstall deletes what you own, never a prefix you share** with another component; closure-wrapped `uninstall.php`, `wp_unschedule_hook()`, secrets removed, falsifiable test.
- **Rule 33 — content hashes in tests must not depend on line endings** (extends Rule 28).
- **Rule 34 — readme.txt headers as the directory parses them:** major-only `Tested up to`, usernames in `Contributors`, section limits in words, license normalization.
- Pre-code checklist, subagent compliance block and Quick Release Checklist gain the matching items; banner and README now say 34 rules.

### Changed — `skills/d-handover`, `skills/d-focus-tasks`, `skills/d-review` (prompt-audit cleanup)

- **Dated `*(Added <date>: …)*` parentheticals removed across `d-handover`** — a prompt is read by an agent that never saw the prior version, so a changelog of the rule's own history implies alternatives that do not exist. Three were rewritten to the behaviour they encode; the Step 8.7.0 one keeps its mechanism (a stale checkout holding a 159-line/4-export copy of a module whose default-branch version has 356 lines and 8 exports; 40 worktrees across 38 HEADs making name-picking a 1-in-40 shot) and loses the incident framing.
- **`Step 7.0` → `Step 7.1`** — it was captioned "check this predicate FIRST" while numbered inside Step 7, so the caption and the numbering disagreed about execution order. The execution-sequence back-reference was updated to match.
- **⚠️ New required file: `skills/d-handover/references/docs-debt-prepass.md`.** Sub-sections 8.5.1–8.5.9 (~140 lines of docs-debt procedure) move there verbatim; Step 8.5 keeps its goal, its fire/skip predicate, the operator overrides, the operator-gated guarantee and the audit-footer shape. SKILL.md drops 624 → 500 lines, so detail needed only once the step fires now loads only then. **Existing installs must copy the new file** — the install block in README §5 has been updated.
- **`d-focus-tasks` "Trim / archive mechanics" absorbs the full D-Master-Ledger-Trim procedure** — fires threshold, what moves versus what the live file keeps, the backup-plus-conservation-asserts mechanism, and the Do-NOT list. The skill already owned the ledger; `claude-rules/d-master-ledger-trim.md` now defers to it instead of restating it.
- **`d-review` §5 no longer opens with a changelog of its own previous versions** — it named the exact output shape the section forbids, in the sentence introducing the prohibition. Same for the §5 colour-marker ruling; both now state the rule and its reason. The operative prohibition list is unchanged. Frontmatter `name:` `D-review` → `d-review`, matching the directory, CLAUDE.md P14 and the registered listing.

### Fixed — `skills/d-handover` (internal consistency + the handoff-doc render contract)

- **The skill violated its own machine-path invariant.** §2.0 forbids any hardcoded machine-absolute path; the Failure-Modes table named one machine's literal home, contradicting Step 1, which correctly uses `{CLAUDE_DIR}`. Now tokenised.
- **"No step is skippable" was false in its own document** — the pre-flight skips Steps 3, 4, 5, 5.5 and 10 on the no-ledger flag, and 8.5 skips on no closure signal or `--skip-docs-closure`. The line now names the six gates and holds the rule for everything else.
- **Dangling cross-reference** — the no-ledger pre-flight routed to a "Step 7.4" that does not exist; the target is intake Q4 inside Step 7.
- **Two acceptance criteria numbered 6**, so "AC 6" was ambiguous. Main list renumbered 1-7; conditional ACs namespaced C1-C6 so the two lists cannot collide again.
- **Anchor/citation mismatch** — the FU-ordering rule was defined as `5.6.` but cited twice as "Step 5.5.6"; it is now item 6 of Step 5.5.
- **Dated archaeology a single-form sweep had missed** — `caught <date>`, `(Changed <date>…)`, a trailing `— <date>.)` and `(Removed … PM per operator clarification)`, plus `(operator ruling <date>)` in `d-focus-tasks` ×2, a `Trip record <date>` opener in `d-review`, and two in `claude-rules/`. Swept with a widened pattern across all 157 skill/rule files: zero remaining.
- **New §9.3 documents the handoff-doc render contract.** `templates/handoff-doc.md` uses 17 placeholders; §9.1 named 5. Twelve slots of the load-bearing doc were filled by improvisation — including `{{HARD_CONSTRAINTS_DETAILED}}`, the render target for the Step 7.5 P12/P13/P16/P19 block, which nothing connected to its source.

### Added — `skills/wp-compliance` (Rule 29: hook callbacks take `mixed`)

- **A non-nullable `string`/`int`/`array` parameter on an `add_action`/`add_filter` callback is an uncaught `TypeError` waiting for a caller that passes null.** Core reads hook arguments out of arrays and objects other plugins wrote; an absent key arrives as null, and coercive mode does not rescue it into a user-defined function. Core itself usually degrades to a `WP_Error` where a typed callback throws, so the callback converts a skipped operation into a fatal — and on update/cron hooks that fatal lands between a maintenance flag being set and cleared, leaving the state stuck. Adds the mandatory falsification test: call the callback with null in each parameter position and assert it returns the first argument unmodified.

### Changed — `skills/d-handover` (Step 6: F-\* ladder freshness is a canon comparison, not a date check)

- **Step 6 now compares the F-\* ladder in the anchor memory against the canonical project doc** instead of flagging the memory `stale` once its edit date passes 14 days. A memory file holding the ladder is a *cache*; its edit date says nothing about whether it is right. Identical → `fresh (matches canon <path>:<line>)` and the prompt's F-priority line is rendered 🟢 with that check cited. Different → **MISMATCH, halt before emit**, both ladders shown, operator rules. Age is used only when no canon doc exists (`unverifiable-aged` → the line renders `⚠️ INHERITED`).
- **"Consistent with earlier handovers" is explicitly rejected as support** for a ladder: handovers copy their ladder from one another, so their agreement cannot discriminate a right ladder from a wrong one.
- Grounding: the old rule failed in both directions on a live project — the cache carried a superseded ladder for ten weeks while being edited mid-window (so a date check read "fresh" exactly when it was wrong), and afterwards fired every 14 days on a correct ladder whose canon had not moved. Replaying the mid-window date against the new rule yields MISMATCH; today it yields fresh.

### Changed — `skills/d-review` (chat-output contract, verdict markers, count discipline)

- **The inline chat block is now a fixed four-part shape:** title, review-file path, `VERDICT:`, `Counts:`, plus per-item scrutiny answers only when the invocation named specific items. §5 previously prescribed a "Top 3 Critical/Major" list and an inline findings summary; both are now explicitly forbidden in the block, because the block is relayed by copy/paste to the spec’s origin agent and everything already in the review file is manual cleanup for the relayer. The `Counts:` line is mandatory on every review, all five figures present.
- **The verdict carries a colour marker** — 🔴 `needs-revision`, 🟢 `ready-to-plan`, 🟡 `blocked-on-context` — in the chat block, the review file’s header, its §4 Verdict, and §6’s rubric. A marker rather than ANSI escapes or markdown emphasis, so it survives being pasted into another agent’s prompt. Grounding: operator rulings, 2026-09-18.
- **A finding that states a count must survive a form-complete sweep (new §2a).** Searching a punctuated term (`optName:`) matches one syntactic form and is blind to shorthand forwarding and parameter declarations, so a threaded value undercounts silently — and the wrong number reads as authoritative. §2a requires the bare identifier, the raw hit count, and a partition of every hit (origination / declaration / forwarding / use); an empty cell where the mechanism requires a member means the sweep is wrong, not the code. Grounding: a review that published "four edit points" for a surface with ten, 2026-09-18.

### Changed — `skills/wp-compliance` (Rule 21: exact guard shape)

- **The direct-access guard must be one of the two shapes Plugin Check recognises, with no extra condition.** A compound guard that lets the PHP command line through for tests (`! defined( 'ABSPATH' ) && 'cli' !== PHP_SAPI`) still blocks web requests, but Plugin Check reports it as `missing_direct_file_access_protection`. Rule 21 now says so, with a sanitized example of a test harness that defines `ABSPATH` itself and fails on an early stop. The dispatch, pre-code and release checklists carry the same wording. Grounding: a Plugin Check report, 2026-09-11.

### Changed — `skills/d-focus-tasks` + `claude-rules/d-focus-tasks.md` (spec-revision trigger narrowed)

- **"Approved plan / spec" now means the revision that CLEARS external d-review** (`ready-to-plan` / operator go). Intermediate fold rounds (rN `needs-revision` → Rev N+1 → re-review) no longer write the ledger — neither the folding agent nor the d-review agent. Grounding: the Inc-3 FU-C4-PER-SCRIPT chain (r1–r6, 2026-08-21 → 2026-08-26) accreted one multi-KB ledger paragraph per round onto a single row — exactly the top-row bloat the Read/Write Protocol forbids — while the same chain was fully recoverable from the spec header's chain line + the `…-review-rN.md` files. Operator ruling 2026-08-26.
- Update rules: one row per spec/plan, written once at the clearing revision. A mid-chain handover still records the current Rev once (handover trigger); a fold that surfaces a material followup files that followup's row, not the revision.

### Changed — `skills/d-handover` (nine structural anti-context-loss mechanisms) + machine-migration path remap

- **Step 7.1 delegated intake** — when the operator delegates content ("ensure the next agent has all the needed details"), intake fills from session state with ONE batched confirmation instead of six sequential questions; everything auto-filled stays printed.
- **Step 8.7 pre-emit gates** — 8.7.1: state facts (HEAD, commit count, push state, tree, test-gate cardinality) re-verified by command at emit time, P16 provenance on every fact (🟢 + check, or ⚠️ INHERITED — never bare); 8.7.2: live background-work halt (wait / close out / document as state-on-disk — agent handles are dangling pointers across sessions); 8.7.3: progressive-ledger corollary.
- **Step 8.7.0 tree identity is Fact 0** — WHICH tree is resolved *before* any fact ABOUT it, by content probe (a symbol that must exist, with the number seen), never by folder name or a "primary"/"main" convention; fires whenever `git worktree list` shows more than one tree. New REQUIRED `{{TREE_IDENTITY_VERIFIED}}` slot in both templates carrying path · branch · HEAD · divergence-vs-target · probe, plus the decoy trees named and why they are not it. Rationale: branch, HEAD, push state and a clean tree all return TRUE against the wrong checkout, so no 8.7.1 check can catch this class — only a content probe can. Grounding: a handover whose every tree fact was correct and first-hand verified still pointed at a checkout holding a 159-line, 4-export copy of the target module while the remote default branch had 356 lines and 8 exports.
- **REQUIRED template slots** — `{{ENV_PRECONDITIONS}}` (verify command + expected output + measured cost of forgetting) and `{{CLOSED_ITEMS_LIST}}` (rulings by name; accumulates across handovers — carry forward + append) in both templates; omission is a render failure, not a judgment call.
- **Cross-cutting placeholder rules** — pickup-moment tags on every deferred item; oversized-file access mechanics generalized to every must-read entry; quote-anchored line citations.
- **Step 5.5 → task-FU census** — six enumerated sources swept by grep, not recall (ledger register · spec FU sections · task/fix-round reports · in-code markers · predecessor handoffs · chat); carried list ordered by the receiving agent's consumption order (new Step 5.5.6, scheme named).
- **Docs-debt closure pre-pass** — completion phrasing (`Tasks N–M complete`) added to the signal table (now in `references/docs-debt-prepass.md`); the immediately-prior handoff doc always auto-candidates as HISTORICAL when writing a successor; mid-write candidates classify `AMBIGUOUS — mid-write` and defer past the live-work halt.
- **Audit footer** — new `state-verification` / `background-work` / `intake-mode` fields; `session-FU-sweep` now names sources + ordering scheme.
- Grounding: every mechanism closes a failure observed live in the 2026-07-27 VFM SDD session; verified by two application-scenario subagent runs (the FU-ordering fix has a natural RED→GREEN pair — the pre-census run produced discovery order, the post-census run consumption order).
- **Step 2 rebuilt on a probe-resolved machine profile** — `{HOME}`/`{AI_ROOT}`/`{CLAUDE_DIR}`/`{COMPLIANCE_REPO}` tokens resolved at runtime by Test-Path probing (mid-migration tie-break, ask-once fallback); no step, table, or prompt hardcodes a machine-absolute path anymore, and the in-file migration rule makes future machine changes a zero-edit event — closes the remap class the chore item below had to clean up.
- **chore:** the published copy's PC-era paths remapped (`C:\Users\dalib` → `C:\Users\Korisnik`, `D:\AI` → `C:\AI`, project slug `d--AI-ChatGPT` → `c--AI`) — the laptop is canonical post-migration; PC clone syncs back on pull.

### Changed — `claude-rules/d-assumption.md` + `skills/d-handover` (reconciled with the new P16 rule)

🔴 **A direct contradiction between two shipped rules, found by the post-push ratification gate.** `d-assumption.md`'s Notes **deliberately** set the looser CONFIRMED bar: *"Hard data surfaced via memory or a subagent still qualifies [for 🟢], as long as a source exists that could be checked."* **That clause is what made the incident behind P16 technically compliant** — the agent said *"code-verified"*, a checkable source existed, so a 🟢 was arguably permitted. Left alone, the package would ship two rules that contradict each other and let the next reader pick whichever they prefer.

**Reconciled by SCOPE, not repeal** — the looser bar is defensible for its stated purpose:

| rule | governs |
|---|---|
| **d-assumption (P12)** | how you **tag in conversation** — the looser bar stands here |
| **verify-before-amplify (P16)** | what may **enter the record** — the stricter bar, and it **wins at the propagation boundary** |

⇒ *Unverified may sit in chat; it may not sit in the record.* `d-assumption.md` gains a Notes clause naming the override; `verify-before-amplify.md` gains a reciprocal reconciliation section, so the precedence is explicit **from either entry point**. `skills/d-handover` now carries **P16 alongside P12/P13** in the constraint block it injects into every fresh-agent prompt — the handover doc being the exact artifact type the original claim was laundered into (*"the brief you are reading is a durable artifact, and so is the one you write"*).

### Added — `claude-rules/verify-before-amplify.md` (new rule — 15th tool)

A CLAUDE.md rule that closes the gap left open by `d-assumption` (§11). d-assumption already tells Claude to **tag** an unverified inherited claim as ⚠️ — but nothing stopped it from **republishing someone else's claim of verification as its own 🟢**, writing an unchecked assertion into a ledger, spec, or handover where the next agent reads it as established fact. The rule names that failure **provenance laundering** and forbids it: **a 🟢 CONFIRMED tag means *I ran the check* — nothing else earns it.** If the basis is *"source X says they verified it"*, the tag is **⚠️**, with X named — even when X claims a code-read, even when X is a d-review, even when X is an earlier session.

**The trigger is PROPAGATION, not disagreement.** Before a load-bearing claim enters a durable/shared artifact (ledger, spec, plan, handover, memory, or any message another agent will act on), it must be either 🟢 **with the check cited** (command / file:line / re-derivation) or explicitly marked **⚠️ INHERITED — from `<source>`, NOT independently verified**. Never silently in between: *unverified may sit in chat; it may not sit in the record.* Cheap-check-first (≤ 1 command → just run it). Bar scales with blast radius: chat → ⚠️ suffices; durable artifact → 🟢 + citation or an INHERITED marker; **gates a production action (flag flip, push, deploy, customer-facing output) → 🟢 only, no exceptions.** **Plausibility is a trigger to check, not a licence to skip** — a claim that sounds wrong gets checked automatically, so it is the one that *sounds right* that slips through.

Explicitly **not** "distrust reviewers" and **not** "re-verify everything" — it is agnostic to whether you end up agreeing, and fires only on load-bearing claims crossing into the record. Carries a deliberately-named **sibling discipline** (state the *unit* of every statistic next to it, and re-state it at the point of use) so the deference failure is not conflated with own-work denominator errors, which a rule against over-agreeing would not catch.

**Why:** distilled from a live incident (2026-07-12, CU Scanner). A root-cause agent reported *"six hardening defects, code-verified"*; those six were written into the project's improvements-ledger **and** a fresh-agent handover as *"code-verified"*, and used as the entire justification for a work slice. **Four of the six were false.** None was ever checked — each was a single `git grep` away. Operator-driven. README tool count Fourteen → Fifteen; §15 section + tool-table row added; rule block installed to the global CLAUDE.md as **P16**.

### Added — `claude-rules/elastic-model-routing.md` (new rule — 14th tool)

A CLAUDE.md rule that routes each unit of work to the minimum-sufficient Claude model. Tiers are **roles** (`frontier` / `reasoner` / `worker`), resolved **live each session** by ranking the Claude models actually available (Agent tool `model` options + the `claude-api` skill) — so a rename (`fable`→`mythos`) or a brand-new model needs zero edits, and the printed name table self-heals on drift. `frontier` handles one-way doors (data model, API contracts, core abstractions), planning, and fleet-governing artifacts (eval suites, rubrics, subagent prompts); `reasoner` handles judgment work (complex debugging, algorithm/architecture, non-trivial impl, reviews); `worker` handles mechanical / clear-spec work (coding from a plan, boilerplate, tests, formatting, migrations).

**Scope:** a rule can set a subagent's model per dispatch (Agent tool `model` param) but cannot change the main session's model/effort — only `/model` and `/effort` can, and there is no per-dispatch effort parameter. So subagents auto-size per dispatch (effort steered by a prompt cue), and the main session gets a one-line nudge when a task's tier exceeds the model in use. A one-line message fires on every model/effort switch. Never the smallest / Haiku-class model; Claude-only (GPT / Codex out of scope). README tool count Thirteen → Fourteen; §14 section + tool-table row added; rule block installed to the global CLAUDE.md. Operator-driven 2026-07-02 via a `/superpowers:brainstorming` session (design spec external to this repo).

### Added — `skills/wp-compliance` Rule 28 (`Internal.LineEndings.Mixed`)

New Rule 28 treats Plugin Check `Internal.LineEndings.Mixed` as release-blocking hygiene, not a false positive. The WP Compliance mandatory checklist, pre-code checklist, and quick release checklist now require consistent line endings after touching plugin PHP/readme/assets, because syntax checks can pass while Plugin Check still warns. README wp-compliance rule-count references updated from 27 to 28. Operator-flagged 2026-06-29.

### Changed — `skills/d-handover` (Step 5.5 session-FU sweep + ledger-access mechanics for the fresh agent)

**New Step 5.5 — Session-discovered follow-up sweep.** Between the Step 5 `d-focus-tasks` pre-flight and Step 6, the outgoing agent now sweeps every follow-up it spawned this session (FUs filed in specs/plans, deferred items, "fix before X" notes, chat-only mentions) into the ledger **register body** — deduped against existing rows, and explicitly **NOT** the `> TOP ACTIVE ROW` / `Last updated` opening prose (that bloats the opening per `d-master-ledger-trim` and buries the FUs). If the project has no register section, a dedicated `### Session-discovered follow-ups` sub-section is created. The same list is carried inline into the handover as a "Parallel open FUs" block so the fresh agent sees them without reading the full ledger. Skipped under `-no-ledger` (list still carried inline). Runs through `d-focus-tasks` (preserve history, never delete).

**Ledger-access mechanics on the fresh agent's read-first item #1.** Mature ledgers exceed the Read token cap (a full-file Read fails). The Step 9.1 ledger row now appends, after measuring the live ledger, the literal guidance: `ledger is <size>; if a full Read truncates, use Grep or offset/limit Read. Your task's rows: <section> ~L<a>-<b>; open follow-up register ~L<c>-<d>. Read those ranges.` (or a "reads whole" variant for small ledgers). The fresh agent goes straight to the relevant lines instead of bouncing off the truncation. Omitted under `-no-ledger`.

**Three operator-side reinforcements (zero fresh-agent prompt tax):** (1) a `session-FU-sweep: swept <N> (<ids>); <M> already present` line added to the Step 11 audit footer (grep-verifiable the sweep ran); (2) an explicit register-location do-NOT guard in Step 5.5; (3) Acceptance Criterion #6 — no spec-only/chat-only FU orphans left invisible to the register, verified via the audit-footer line.

**Why:** a live CU Scanner handover this session (2026-05-29) spawned `FU-2B-DEMOTE-LEGACY-ROUTE` that was filed only in a spec §9 and never reached the ledger register — invisible to the register-reader until an operator double-check caught it. Separately, the same session's ledger had grown past the Read token cap, so a fresh agent doing a plain Read would have truncated before reaching the open-FU register. Both are now closed in the procedure. RED→GREEN tested: a cold subagent given only the new procedure text + a realistic scenario correctly swept the orphaned FUs into the register (not the opening) and rendered the access-mechanics line with real line numbers. Operator-driven 2026-05-29.

### Changed — `skills/d-focus-tasks` (new "Ledger Read/Write Protocol" section)

Added a `## Ledger Read/Write Protocol (keeping the ledger useful long-term)` section to the skill, after the Handover Rule. It codifies how to keep a `master-tasks.md` ledger useful over a long-running project: a **read order** for fresh agents (top active row → structured register → work queue/decisions → plan-spec register → superseded-row history) and **write rules** — keep the TOP ACTIVE ROW to ~2-4 lines (pointers, not a changelog); hold live state in a structured register (not top-row prose); answer "what's next" from a register row, not memory; **verify facts against real tool output, never backfill numbers a parse didn't return**; mark stale-but-kept entries in place; and the back up + abort-before-write conservation-assert mechanics for trimming a non-git-tracked ledger. Instructs agents to mirror a `## How To Use This Ledger` block into each ledger they maintain.

**Why:** distilled from a live CU Scanner session where the `master-tasks.md` TOP ACTIVE ROW had bloated to a ~2.8 KB single-paragraph blob and live follow-up state was buried in that prose instead of a register — so "what is the next follow-up?" repeatedly could not be answered from the ledger (and several "open" follow-ups turned out already-shipped because status was read from memory, not verified). Complements `d-master-ledger-trim` (the periodic opening-hygiene rule) with the per-write discipline that prevents the bloat in the first place. Operator-driven 2026-05-29.

### Added — `claude-rules/d-master-ledger-trim.md` (new rule — 13th tool)

New CLAUDE.md rule that keeps a project's master task-ledger (`master-tasks.md`, maintained by `d-focus-tasks`) lean at the top as it accretes history. Moves aged/superseded **opening** blocks — chained `Last updated` history (newest entry kept live), stacked `Previous top active row` entries, the `Archived milestone progression` section — into a companion `master-tasks-archive.md`, newest-first and verbatim. Reorganize, never delete; the working body stays in the live file.

**Mechanism (the load-bearing part):** bloated entries are often single physical lines too large to load for Edit/Write (a `Last updated` line grown to tens of thousands of chars). The rule mandates a **verified scripted transform** done safely — operator OK first (it may override a no-script-write policy + mutates a load-bearing file), a `.bak` backup as the first write, and **abort-before-write conservation asserts** (index-coverage so no line is dropped; exact split-concat for any intra-line split; each moved block verbatim-in-archive + absent-from-live, guarding the empty-string `includes('')` trap; body preserved verbatim) — then a before/after size report. Fires on operator request or proactively when the live ledger materially bloats (≈ >50 KB / >1000 lines / accreted `Last updated` paragraph / >5 superseded top-active-rows). Composes with `d-focus-tasks` (append + status-mark in place) as the periodic hygiene pass.

**Why:** distilled from a live trim of a `master-tasks.md` that had grown to ~315 KB / ~95 K tokens (a single 75 K-char `Last updated` line); the verified split reduced the live file ~43 % with zero content loss. Operator-driven 2026-05-28. Tool count: Twelve → Thirteen; README tools table + §13 section + install added; rule block added to global CLAUDE.md.

### Fixed — `skills/wp-compliance` + README stale rule-count strings (19/25 → 27)

The wp-compliance skill has **27** distinct security rules (1-27, contiguous — Rule 26 `wp_delete_file` + Rule 27 structured POST/REST-map sanitization were added but the count strings were never updated). Three stale references corrected to 27: `skills/wp-compliance/SKILL.md` status-line template (`[WP Code Compliance applied — 25 rules active]` → 27), README tools-table row ("25 WordPress security rules" → 27), and README §1 confirmation-line example (`19 rules active` → 27). Verified by enumerating the `**N. Title**` rule definitions (the 35 raw matches included a separate 1-8 list inside the PHPCS-suppression playbook; the true security-rule set is 27 distinct, contiguous). Runtime `~/.claude/skills/wp-compliance/SKILL.md` updated in lockstep. Operator-flagged 2026-05-28.

### Changed — `skills/d-handover` (carry P12/P13 assumption discipline + d-focus-tasks session pre-direction)

**P12 d-assumption + P13 d-test-assumptions added to the Step 7.5 hard-constraint defaults** for the `CU`, `wpservice-saas`, and `AI-Assets-Scanner` profiles (P13 also for `claude-skill-dev`), plus the full menu. A new note under the profile table spells out P13's two trigger points — **Phase 1** before locking a non-trivial approach (architectural weight / 3+ steps: inventory load-bearing claims, test the testables N≥2, emit 🟢 CONFIRMED / 🔴 REFUTED / 🟡 INCONCLUSIVE, reposition-once-then-checkpoint on a refuted load-bearing assumption) and **Phase 2** after an easily-verifiable code segment (quick-test against spec; PAUSE + alert operator on mismatch, do not patch-and-continue) — and flags that a fresh agent inheriting an un-authored approach *is* the Phase-1 trigger condition. Authoritative reference is CLAUDE.md P12/P13 (P12 rule-only — source `claude-rules/d-assumption.md`; P13 also has the `d-test-assumptions` skill).

**d-focus-tasks session pre-direction** added to the Step 9.1 `{{READ_FIRST_NUMBERED_LIST}}` rendering: the ledger row (item #1) now carries an explicit instruction for the fresh agent to select that ledger path (session-start Option 1) on its first `d-focus-tasks` trigger. Omitted on the `-no-ledger` path.

**Why:** handovers were dropping the assumption-testing discipline (the fresh agent had no reminder to run `d-test-assumptions` on inherited, un-authored approaches — exactly when Phase 1 should fire) and forcing a redundant ledger re-decision on first trigger. A fresh agent booted from a pasted prompt is a *new* `d-focus-tasks` session (`ledger_session_state = unset`); the parent's locked session state and the subagent `ledger=<path>` inheritance token do NOT flow into a copy-paste prompt, so without the pre-direction the fresh agent re-ran the 3-option session-start prompt blind. Operator-driven 2026-05-28.

### Changed — `claude-rules/github-push-warning.md` (Step 2 — pre-push doc-debt closure)

**Step 2 — pre-push doc-debt closure** added between the existing Step 1 (verify branch) and the YES warning (renumbered to Step 3). For significant pushes (same gate as the Post-Significant-Push Audit), Claude inspects what is about to ship via `git log <remote>/<branch>..HEAD --stat --no-merges`, identifies doc-debt files (`README.md` / `CHANGELOG.md` / plan / spec / ADR), proposes specific edits per a five-field stanza (file path / Section / Why / Before / After), applies on operator approval (`apply` / `revise` / `skip doc-debt: <reason>` or natural equivalents), and stages them so they ship in the same push as the work. Trivial pushes (per-push aggregate < 20 LOC, single-paragraph doc edits, version bumps, typo / copy edits, mechanical chores) skip with one line. A new audit-anchor convention `[doc-debt: <closed|skipped|none> — <reason>]` is emitted before the YES warning.

**Why:** the prior P9 left doc updates as trailing commits or post-push catch-ups, so the wire-state lagged the work. Operator framing (2026-05-18): *"whenever pushing remotely, close the debt (update) the appropriate sections in readme/changelog files."* Pre-push closure ships docs and code in the same push, eliminating the lag.

**Edge cases handled:** doc-IS-the-work (work commit *is* the README/CHANGELOG edit → emit `[doc-debt: none — work commit is the doc-debt closure]`, no separate Step 2 commit); mixed-work (code + pre-written CHANGELOG entry → inspect, accept-as-is or revise); no-doc-surface (repo without README/CHANGELOG/plan/spec → emit `[doc-debt: none — repo has no documentation surface]`); first-ever push to brand-new branch (no remote ref even after fetch → fall back to `git log HEAD --stat --no-merges`).

**Surfaced by** operator request 2026-05-18 via a `/superpowers:brainstorming` session. Design spec at `docs/superpowers/specs/2026-05-18-p9-doc-debt-closure-design.md` (rev 2, d-review verdict `ready-to-plan`). Plan at `docs/superpowers/plans/2026-05-18-p9-doc-debt-closure.md`.

### Changed — `claude-rules/post-significant-push-audit.md` (Skipped-debt sweep lead sentence)

**Step 1 gains a "Skipped-debt sweep first." lead sentence** at the top of the y/n gate, before the existing `> The push is on the wire.` quote block. Before asking the y/n question, Claude scans the current session transcript for any line matching `[doc-debt: skipped — <reason>]` emitted by a P9 Step 2 invocation; if found, y/n is forced to `y` with the named skipped debt as the close-now set. Mirrored in the install block. A new Notes-section paragraph cross-references P9 Step 2 as the pre-push closure path. **Implementation assumption documented**: for context-managed agents where prior turns may be summarized away, the absence of a confirmed skipped-debt line degrades to the existing y/n behavior — no regression vs. pre-amend.

**Why:** the new P9 Step 2 (above) introduces a `skip doc-debt: <reason>` operator override; without the backward-link sweep here, skipped debt would rely on operator memory + chat anchor only — a wishful mitigation flagged Critical by d-review rev 1. The lead sentence makes the mitigation enforced.

**Composition note:** P9 Step 2 + rule 9 Step 1 sweep are temporally complementary. Pre-push closure for `2slowDD/*`-style remotes; post-push backstop everywhere else. The composition table in README §9 + §10 (L290-302) gains a new "P9 ↔ Rule 9 doc-debt composition" row documenting this.

### Changed — `claude-rules/github-push-warning.md`

The rule now has a **Step 1 — verify the remote default branch first** requirement. Before composing the push command, writing the warning, or hardcoding any `HEAD:<branch>` refspec, Claude must run `git ls-remote --heads <remote>` to confirm which branch this repo actually publishes to (`main` vs `master` vs a feature branch). The warning template gained a `Branch :` line that displays the verified branch from Step 1.

**Why:** LLMs can confidently hardcode the wrong branch from training-data muscle memory or a stale memory entry. A real misroute happened 2026-05-16 on `cu-scanner-railway` (default branch `master`) where the agent assumed `main` and pushed to a non-existent ref. The two-second `git ls-remote` check is cheaper than fixing a misrouted push.

The install block now also recommends listing the known `repo → default-branch` mapping as a sanity-check anchor (still without skipping the live check).

**Surfaced by** operator request 2026-05-16.

### Added — `claude-rules/f-check-eff.md`

A new CLAUDE.md instruction rule that applies to **every project**. When Claude is executing a **bigger change** — new phases, sub-specs, multi-file refactors / subsystem rewrites, planned tasks, or reviews of those — it must surface any alternative approach that could improve a project failure metric (efficiency / cost / throughput / miss-rate / security / gap-fill) by an estimated **≥ 20 %**. Silently shipping the original without flagging the alternative is the failure — regardless of whether the alternative is bundled or deferred.

**Two shapes:**

- **In-scope detour** (≥ 20 % gain on the *current task's primary* failure metric) — pause, surface the alternative, ask whether to bundle into this task.
- **Out-of-scope flag** (≥ 20 % gain on a *different* failure metric) — append to the current plan's "Follow-ups discovered during this task" section, or defer to a future spec. If uncertain which fits, ask.

**Does NOT fire** on single-line fixes, typo / copy edits, version bumps, single-file isolated patches that don't touch architectural surface, single-paragraph doc edits, or mechanical chores. **Borderline → run anyway.** Over-flagging beats silent passing.

**Threshold:** ≥ 20 % is a discipline floor, not a measured gate — estimate from project signals (proxy rates, wall-clock budgets, error rates, throughput, cost). When uncertain, surface anyway: one extra operator decision is cheaper than an unflagged improvement nobody re-discovers.

**Operational signal:** every plan carries a "Follow-ups discovered during this task" section, populated as work proceeds (not backfilled). Absent on a multi-step task is itself the trip — same review-time enforcement model as F-SECURITY.

**Why this is global, not per-project:** originated as a CU-local metric inside `success-failure-metrics.md` §2.9 at a ≥ 5 % floor. Threshold raised to ≥ 20 % so the rule surfaces only material wins and reduces operator noise on small estimates. Promoted to a global rule so the same discipline applies to every project, not just CU. The CU-local §2.9 stays in place as the project-specific scope/operational-signal detail and is threshold-synced to ≥ 20 % to match this global rule. Global rule wording is tightened relative to §2.9 (~25 lines + install block vs ~50): scope bullets compressed, motivation paragraph dropped (belongs in commits, not the rule), ownership paragraph dropped (the CLAUDE.md install *is* the ownership), un-wired-metrics-table cross-reference dropped (irrelevant once global).

**Surfaced by** operator request 2026-05-16 via a `/superpowers:brainstorming` session.

### Changed — `claude-rules/post-significant-push-audit.md`

- Improvement-opportunity sweep threshold updated **≥ 10 % → ≥ 20 %** (3 occurrences: rule body, install block, and Notes cross-reference) so the post-push sweep and the new global `f-check-eff` rule share one threshold for the same metric.
- Stale cross-reference from "the `F-CHECK-EFF` discipline floor in `success-failure-metrics.md`" replaced with a pointer at `claude-rules/f-check-eff.md` — F-CHECK-EFF no longer lives in any CU-local spec.

### Changed — `README.md` (f-check-eff)

- Intro count updated `Eleven tools` → `Twelve tools`.
- Tool index table gains a new row for `claude-rules/f-check-eff.md` after the `post-significant-push-audit.md` row.
- New "## 10 — F-CHECK-EFF — Improvement Opportunity Surfacing" section inserted after §9. Existing §10 (d-assumption) renumbered to §11; existing §11 (d-test-assumptions) renumbered to §12. Two cross-references in the renumbered sections updated (one in the §12 body header, one in the §12 verify-step note).
- §9 description: threshold `≥ 10 %` → `≥ 20 %`; "Composes with rule 4 (pre-push warning)" → "Composes with rule 6 (pre-push warning)" (pre-existing wrong cross-reference fixed); composes-with line now also notes the shared threshold with new rule 10.

### Added — `skills/d-test-assumptions` + `claude-rules/d-test-assumptions.md`

A new Claude Code skill + CLAUDE.md rule pairing — the **active counterpart** to the `d-assumption` rule. Where `d-assumption` *labels* claims ⚠️ Assumption / 🟢 CONFIRMED, `d-test-assumptions` *acts* on the ⚠️ labels: it drives assumption-based reasoning to a tested verdict instead of letting it ride as a guess.

**Two phases:**

- **Phase 1 — pre-lock-in assumption audit.** Before any non-trivial approach (architectural weight, or 3+ steps — mirrors P1) is presented as "the plan": inventory the load-bearing claims, quantify the assumption load ("N of M claims are assumptions"), triage each ⚠️ Assumption (`testable-locally` / `testable-with-operator` / `untestable-but-load-bearing` / `not-worth-testing`), test the testables, and emit a per-claim 🟢 CONFIRMED / 🔴 REFUTED / 🟡 INCONCLUSIVE verdict. A refuted load-bearing assumption repositions to the next-best approach — **reposition once, then checkpoint** with the operator rather than walking the ranked list autonomously.
- **Phase 2 — post-implementation verification reflex.** After implementing an easily-verifiable code segment: quick-test it against spec locally. In line → proceed. Not in line → **PAUSE**, do not patch-and-continue, alert the operator with the mismatch and whether it warrants an architectural rethink.

**Test-design rules:** N≥2 minimum (never N=1); N≥3 when the first two runs diverge; F-OVERFIT — a single-case pass is "confirmed for `<case>`", never bare "confirmed"; the usual F-* metrics (F-COST$, F-THRU, F-SEC, F-MISS, F-DEG) constrain the test itself; local-first, operator-second with the exact command handed over on escalation.

**Session-level off switch:** `/d-test-assumptions off` (also `no`, `-off`, `--off`) suppresses both phases for the session; `/d-test-assumptions on` re-enables. CLI-arg-only flag matching and chat-visible anchor lines (`[d-test-assumptions — off for session]` / `[d-test-assumptions — on]`) mirror the `d-focus-tasks` override-command model. A permanent disable means removing the rule block from CLAUDE.md.

Output is **inline only** — no register file (operator decision: keep it cheap; "organize it only if not a large detour").

**Why:** plans routinely lock in on reasoning that is mostly inference. `d-assumption` made the inference *visible*; this skill makes it *testable* — closing the loop so an ⚠️ Assumption either becomes a 🟢 CONFIRMED via a real N≥2 test, or is consciously carried as a named risk.

**Surfaced by** operator request 2026-05-14 via a `/superpowers:brainstorming` session, immediately after shipping the `d-assumption` rule. Design spec co-located at `skills/d-test-assumptions/specs/2026-05-14-d-test-assumptions-design.md`.

### Added — `skills/d-test-assumptions/specs/`

Co-located design artifact: `2026-05-14-d-test-assumptions-design.md` (brainstormed design, approved + amended with the session-level off switch during the spec-review gate).

### Changed — `README.md` (d-test-assumptions)

- Intro count updated `Ten tools` → `Eleven tools`.
- Tool table gains two rows: `skills/d-test-assumptions` (after `skills/d-handover`) and `claude-rules/d-test-assumptions.md` (after `claude-rules/d-assumption.md`).
- New "## 11 — Assumption Testing & Verification Discipline" section inserted after section 10, with skill-copy + rule-block install steps mirroring the existing skill+rule sections (4, 5).

### Added — `claude-rules/d-assumption.md`

A new CLAUDE.md instruction rule that forces Claude to tag every item in a plan, recommendation, proposal, design spec, or multi-item answer by the strength of its basis:

- **⚠️ Assumption** — the item rests on inference, guesswork, an unverified subagent summary, or information not directly backed by verifiable data.
- **🟢 CONFIRMED** — the item is backed by verifiable hard data: a command output, a file read, a test result, or a documented source (including from memory or a subagent, as long as a real source exists).

Each tag carries a **required short basis note** (why it's an assumption / what the confirming source is) so tags are auditable, not decorative. Tags are applied **inline per item** — no separate summary block or table. The rule does not fire on casual conversation or simple single-fact answers.

The CONFIRMED bar is deliberately the looser of the two candidate bars — "verifiable hard data with a real source" rather than "personally re-verified this session" — with the basis note doing the work of keeping it honest. Information from another agent is an ⚠️ Assumption by default, since a subagent summary describes intent, not verified outcome.

**Why:** plans and recommendations routinely mix solid, data-backed items with inferred or agent-relayed items, and the operator has no fast way to tell them apart. Surfacing the split inline lets the operator target verification effort at exactly the items that need it.

**Surfaced by** operator request 2026-05-14 via a `/superpowers:brainstorming` session.

### Changed — `README.md`

- Intro count updated `Nine tools` → `Ten tools`.
- Tool table gains a new row for `claude-rules/d-assumption.md` after the `post-significant-push-audit.md` row.
- New "## 10 — Assumption / Confirmation Tagging Rule" section inserted after section 9 (Post-Significant-Push Audit Rule), with Quick install steps mirroring the existing rule sections.

### Added — `skills/d-handover/SKILL.md` Step 8.5 (Docs-debt closure pre-pass)

New step between Step 8 (complexity classification) and Step 9 (render templates). On every d-handover invocation, **detect closure signals** in intake Q2 (state summary); if found, **scan candidate docs** related to the just-closed-or-superseded work-track (touched files this session + walk to siblings: specs, d-reviews, memory files, evidence memos, task plans). **Classify each candidate** as `STALE` / `NEEDS-CROSS-REF` / `HISTORICAL` / `UP-TO-DATE`. **Operator-review gate**: present numbered list with proposed annotation summaries; operator picks `all` / numeric subset / `none` / per-item edit. **Apply** approved annotations preserving historical content. **Verify + audit-footer** with new `docs-closure: <annotated>/<total>` field.

**Why this exists**: closure events (work-track parking, supersession, rollback, ratification, refutation) leave a trail of related artifacts that need annotation: a spec marked "shipped" when it was just rolled back; a parking memo that still says "parked" when the work has unparked; a kickoff handoff that doesn't yet point at the closure spec. Without this pass, every closure-handover requires manual operator follow-up to fix the doc graph.

**Surfaced by** operator request 2026-05-13 PM during Bail-Aware Phase 2 handover prep, AFTER the operator and agent had together manually closed docs debt across 5 product-docs + 1 memory + 1 evidence-memo for the just-closed Adaptive Visual-Diff Wrapper redesign work-track. Operator's exact words: "I'd like the handover skill also triggers the proper doc debt closure (as I asked you to do now). First check if docs are already up to date, if not - thoroughly update them like you did now. So, I don't have to do this again when doing handovers."

Operator overrides via CLI-style args: `--skip-docs-closure` (skip regardless of detection); `--force-docs-closure` (run even when no signals match). Parsed per the same no-ledger flag grammar pattern (invocation arg string only).

Execution-sequence overview at the top of the skill updates to include `8.5. Docs-debt closure pre-pass`. Step 11 audit footer adds new `docs-closure:` field.

### Fixed — `skills/d-handover/SKILL.md`

Step 7.5 project-aware hard-constraint defaults: removed `no-new-env-vars` from the CU profile's default-checked constraints AND from the Full-menu list. Operator-clarified 2026-05-13 PM that `no-new-env-vars` is a **preference** (justification required per CLAUDE.md), NOT a hard rule. New env vars ARE allowed if justified; surfacing them as a hard constraint in handover prompts misrepresented the operator's actual policy.

**Fix:** removed from CU defaults row (line 200) and from the Full-menu list (line 208). Added a "Preferences" footnote clarifying the new framing: env-var additions require justification but are not banned; surface as free-text intake Q6 if relevant to a specific handover.

**Surfaced by** operator behaviour-trace 2026-05-13 PM during a Bail-Aware Phase 2 handover intake: "no-new-env-vars is not a hard constraint, it's merely a preferred option, if new env-var would benefit the project I'm not against it. Fix it where necessary."

### Fixed — `skills/d-focus-tasks/SKILL.md`

Clarify the session-start prompt's Option 1 as **"Accept default"** (was previously ambiguous — labelled "Select a different ledger file" while the anchor-lines table + operator-response interpretation BOTH treated Option 1 as "accept default" → two intents collapsed into one option with no documented path for the common case of "use the displayed default").

**Bug:** the prompt's Option 1 read "Select a different ledger file" → naive operator read: typing `1` picks a DIFFERENT path. But the anchor-lines table mapped "Operator picks Option 1 / accepts the default" → the active-with-default anchor, and the operator-response interpretation said free-text paths are "treated as Option 1 with that path." Two distinct intents (accept-default vs specify-different-path) had been collapsed into one numbered option without disambiguation in the UI text. Operators picking `1` thinking they were accepting would land at the same code path as operators wanting to pick a different file.

**Fix:** restructured to 4 options where Option 1 is **explicitly** "Accept default":

```
Options:
1. Accept default
2. Select a different ledger file
3. Create a new ledger file
4. Do NOT use ledger file in this session
```

7 cross-references updated to stay consistent:
- Operator-response interpretation (the line below the prompt): bare Enter / `1` → Option 1; free-text path → Option 2; `4` or bare no-ledger phrase → Option 4
- "Option 2 follow-up" header → "Option 3 follow-up (new-ledger creation)"
- "default proposal is Option 2 (create new)" → "Option 3 (create new)"
- "interpreted as Option 3" (no-ledger free-text section) → "Option 4"
- Anchor-lines table: 3 option rows → 4 rows with explicit accept-default row + free-text path row
- "via Option 2 of the session-start prompt" (Locate or Create section) → "via Option 3"

**Surfaced by** an operator behaviour-trace 2026-05-13 PM during mid-execution d-handover invocation, when the agent told the operator "type `1` to accept the default" and the operator caught the inconsistency: "you are saying to accept by typing 1, and on the Options menu 1. stands for select a different ledger file. 1. should be Accept the ledger file?"

---

## [0.12.0] — 2026-09-18

### Added — `claude-rules/graded-decision-rubric.md` (new CLAUDE.md rule)

Bans the open *"how should I proceed?"*. When Claude faces a complex choice it must rank the approaches itself and lead with a graded recommendation, rather than handing the operator an undecided question.

**The failure it prevents:** outsourcing prioritisation the agent was better placed to do. Claude measures something, sees two or three ways forward, and converts that into an open offer (*"want me to look into X?"*, *"say the word and I'll check Y"*). Each is individually polite and collectively a tax — the operator ends up ranking several threads from a position with less information than the agent had. Real instance recorded in the rule: three such offers in a single CU Scanner evidence session, each made *after* the agent had already measured the numbers that would decide it.

**Trigger — both conditions together:** ≥ 2 defensible approaches exist, AND picking wrong costs rework / touches shipped behaviour / is awkward to reverse. One obvious way, a trivially reversible pick, or a naming/formatting choice → just act. This keeps graded tables off trivia.

**The rubric — five criteria, strictly ranked** (each decides only when everything above it is level): 1. F-\* impact, resolved by the project's F-priority order · 2. goal alignment against the ledger's active row (no ledger → the project's stated goal, named) · 3. new problems introduced · 4. reuse of existing code without breaking its other callers · 5. simplicity, as a tiebreak only.

**Output:** 🟢 / 🔴 / 🟡 per criterion with a one-line basis, plus the criterion that decided it named explicitly — so the operator can overrule the recommendation on its actual load-bearing point.

⚠️ **Scope boundary — this does NOT relax the ask-plainly discipline.** The rule governs *what the question looks like*, never *whether it is asked*. Operator-owned decisions (customer-visible output, billing/credit accounting, policy, irreversible actions, anything moving F-DEG) are still asked explicitly with a plain-language explanation first. *"The rubric was unambiguous, so I proceeded"* is the abuse the clause blocks: a rubric result is an argument, not an authorisation.

**Composes with §15 (verify-before-amplify):** the grades are load-bearing claims, so a 🟢 on *reuse* requires the grep to have been run and a 🟢 on *goal alignment* requires the ledger row to have been read. Unchecked reasoning is ⚠️, never 🟢.

Installed as **P19** in `~/.claude/CLAUDE.md`; carried into `/d-handover` prompts so fresh agents inherit it.

## [0.11.1] — 2026-05-13

### Fixed — `skills/d-handover/SKILL.md`

Broaden the v0.11.0 pre-flight no-ledger clause from "gates Steps 5 + 10" to "gates Steps 3, 4, 5, 10 + omits Step 7.4 ledger-row auto-pre-fill + adjusts Step 11 audit footer `ledger path` field".

**Bug:** the v0.11.0 clause skipped only the `d-focus-tasks` pre-flight call (Step 5) and the post-emit ledger touch (Step 10), but left Step 3 (locate ledger) and Step 4 (ledger ↔ session topic mismatch) running. On the canonical use case of `-no ledger` — a handover for work unrelated to the active project ledger — Step 4's keyword-overlap mismatch check would **halt the skill** and ask "is this current work a sub-thread of the active row, or does the ledger need updating?" — even though the operator had already explicitly said no-ledger via the flag. The flag is precisely meant to bypass that question. Additionally, Step 7.4's auto-pre-fill of the ledger top row in the must-read list would surface a ledger that is unrelated to the handover's content, misleading the fresh agent.

**Fix:** when `no_ledger=true`, the entire ledger interaction is now out of scope. Steps 3, 4, 5, 10 all skip; Step 7.4's auto-pre-fill of the ledger top row in the must-read list is omitted (operator supplies all entries manually via intake Q4); the Step 9.1 `{{READ_FIRST_NUMBERED_LIST}}` placeholder rendering also omits the ledger-row prefix; Step 11 audit footer reads `skipped (no-ledger flag)` for `ledger pre-flight P11 line`, `ledger post-emit P11 line`, AND `ledger path` fields.

**Surfaced by** an operator behaviour-trace 2026-05-13 immediately after the v0.11.0 push: "In that `-no ledger` case why is `locate ledger (cwd/keyword/recency heuristics) → check for ledger ↔ session topic mismatch` still working?"

### Changed — `README.md`

§5 (D-handover Skill) gains an explicit subsection "Suppressing the ledger for one handover — `-no-ledger` flag" with example invocation, the full list of what the flag suppresses (4 step skips + 2 placeholder/render omissions + 3 audit-footer field overrides), the canonical use case (handover unrelated to any project ledger), and the safety note that the flag is matched against the d-handover invocation arg string only (CLI-arg-only — no false positives on file paths like `tests/no-ledger-helpers.test.js`).

### Commits
- `fix(d-handover): broaden -no-ledger pre-flight skip to Steps 3, 4 + Step 7.4 + Step 11 ledger-path field`
- `docs(readme): mention -no-ledger flag in §5 d-handover section`
- `chore: release v0.11.1`

---

## [0.11.0] — 2026-05-13

### Changed — `skills/d-focus-tasks/SKILL.md`

Full rewrite around a session-state model (`unset` / `active(<path>)` / `off`). Replaces the prior model where the skill wrote to a hardcoded ledger path on every trigger.

**New behaviour:**
- **Session-start prompt** on first qualifying trigger: operator picks one of 3 options — select a different ledger / create a new one / no ledger for this session. Choice is anchored in chat via `[focus-tasks-session — ledger active: <path>]` or `[focus-tasks-session — ledger off]` so it survives compaction.
- **Override commands**: `/d-focus-tasks -no-ledger` (deactivate), `/d-focus-tasks` (re-prompt), `/d-focus-tasks <path>` (switch). Free-text overrides honoured only when intent is unambiguous in context.
- **No-ledger flag grammar**: CLI-arg-only matching (`(?:^|\s)--?no[-\s]ledger(?:$|\s)` against the invocation arg string, never broader text). Prevents false positives on file paths (`tests/no-ledger-helpers.test.js`), doc content, commit messages, or the spec text itself.
- **Subagent inheritance tokens**: `ledger=<path>` (equals sign — avoids Windows `D:\…` colon collision) and dashed no-ledger flags. If both tokens present, no-ledger wins (safer default).
- **State-recovery contract**: anchor lines are the load-bearing source of truth; the in-context variable is a cache. Anchor-wins-by-absence on conflict — if the anchor is lost in compaction but the variable persists, re-prompt rather than write to a stale ledger.
- **Candidate discovery**: walks up from touched paths + cwd to find existing `master-tasks.md` files. No hardcoded project table inside the skill.
- **History preservation rule preserved**: never delete completed milestones from a ledger on edit.

**Why:** the prior model wrote to `docs/product-docs/master-tasks.md` relative to project root on every trigger, which polluted unrelated project ledgers when the agent worked across multiple project trees in one session (e.g., a CU Scanner work-track + a global skill design work-track using the project docs folder as a writing surface). The workaround was per-session operator directives like "do NOT invoke d-focus-tasks for this skill design work" — tedious, error-prone, and easy to forget. The session-gating model makes the choice explicit and durable across the session.

**Surfaced by** the `d-handover` skill authoring session on 2026-05-13, where the operator had to manually suppress d-focus-tasks invocations to keep skill-design rows out of the CU Scanner ledger. The fix generalizes the suppression into the skill itself with operator-consent semantics.

### Added — `skills/d-focus-tasks/specs/`

Co-located design artifacts for the v0.11.0 rewrite:
- `2026-05-13-session-gating-design.md` (R1 — d-review verdict: ready-to-plan).
- `2026-05-13-session-gating-design-review.md` (d-review R0 verdict `needs-revision` + R1 verdict `ready-to-plan` with 5 nits suppressed).
- `2026-05-13-session-gating-plan.md` (8-task implementation plan).

### Changed — `skills/d-handover/SKILL.md`

Added a `## Pre-flight: no-ledger flag check (gates Steps 5 + 10)` section between the Triggers and Execution Sequence sections. The section inspects the `d-handover` invocation arg string for any of `-no-ledger` / `-no ledger` / `--no-ledger` / `--no ledger` (case-insensitive, CLI-arg-only matching per the d-focus-tasks grammar). When matched, both Step 5 (d-focus-tasks pre-flight ledger update) and Step 10 (final ledger touch) are skipped entirely; Step 11 audit-footer fields `ledger pre-flight P11 line` and `ledger post-emit P11 line` read `skipped (no-ledger flag)`. The flag suppresses one invocation only and does not change d-focus-tasks session state.

Implements the §12 ledger-interaction clause from the d-focus-tasks v0.11.0 design spec.

### Changed — `claude-rules/d-focus-tasks.md`

Rule Block rewritten to match the new session-gating model. Triggers list now includes "material followup" with an explicit definition (introduces a new spec/plan, materially shifts task graph, or changes risk profile — routine cleanup is NOT material). Rule Block describes the 3-option prompt, anchor-line contract, override commands, and the no-ledger flag grammar that participating skills must honour. Preserve-history and visible-confirmation behaviours retained but reframed under the new model — anchor lines (`[focus-tasks-session — …]`) are now the durable session-state record across compaction. Notes section documents the session-gating motivation and the no-ledger flag false-positive guard.

### Changed — `README.md`

§4 (Focus Tasks Ledger Skill) gains a one-paragraph session-gating summary pointing at the new 3-option prompt, override commands, participating-skill flag suppression, and the CLI-arg-only matching rule that protects against false positives on file paths.

### Commits
- `feat(d-focus-tasks): session-gated ledger tracking with operator consent`
- `feat(d-handover): no-ledger flag pre-flight clause`
- `feat(claude-rules/d-focus-tasks): rewrite rule block for session gating`
- `chore: release v0.11.0`

---

## [0.10.0] — 2026-05-13

### Added — `skills/d-handover`

A new Claude Code skill that packages saturated-context work into a copy/paste-ready handover prompt for a fresh agent. The skill walks an 11-step execution sequence: verify global CLAUDE.md → resolve `project_root` + `profile_key` (CU / wpservice-saas / AI-Assets-Scanner / claude-skill-dev / other) → locate the ledger (multi-ledger disambiguation by cwd-ancestor + keyword-overlap + recency) → detect ledger/session topic mismatch → invoke `d-focus-tasks` for the P11 pre-flight ledger update → auto-detect F-* priority (memory → project CLAUDE.md → recent specs; 14-day staleness flag) → structured intake (topic slug + state summary + first action enum + must-read sequence + project-aware constraint defaults + do-NOT list) → single-pass complexity classifier (6 flags; ≥2 = load-bearing) → render templates → final ledger touch (if load-bearing) → print 11-field audit footer.

**What it produces:**
- An inline copy/paste prompt in a single fenced code block, structured per `templates/inline-prompt.md`.
- For load-bearing handovers, a `<date>-<slug>-handoff.md` document under `docs/product-docs/04-development/` matching `templates/handoff-doc.md`.
- A P11 confirmation strip (`[focus-tasks-ledger updated — handover prep — <path>]`, plus a second `… — handover doc written — …` line for load-bearing) that lets the operator verify the ledger update fired from chat alone.

**Why:** when a session's context window saturates mid-project, the operator needs to boot a fresh agent into the same work without losing F-* framing, hard constraints, read-first sequence, or the specific next action. Today this is a manual ritual with inconsistent quality and high risk of forgetting one of: ledger update (P11), F-* priority, P9 push gate, the "what NOT to do" list, or the specific next-skill invocation. The skill turns the ritual into a structured artifact-builder with built-in P11 compliance.

**Surfaced by** repeated context-saturation handovers across the CU scanner project (mobile-determinism instrumentation 2026-05-11, Adaptive Visual-Diff Wrapper 2026-05-13) where each handover required ~30 minutes of hand-crafting a load-bearing doc plus a kickoff prompt — and each had small inconsistencies (forgotten F-* priority line, wrong hard-constraint set, ambiguous next-skill invocation) that the receiving fresh agent had to surface and clarify before starting real work.

### Added — `skills/d-handover/templates/`

Two skeleton files used by the skill at render time:

- `templates/inline-prompt.md` — the single fenced copy/paste block with 10 placeholders (`{{LEAD_PARAGRAPH}}`, `{{NEXT_SKILL}}`, `{{FIRST_ACTION_VERB}}`, `{{READ_FIRST_NUMBERED_LIST}}`, `{{CARRY_OVER_FRAMING_OR_EMPTY}}`, `{{HARD_CONSTRAINTS_BULLETS}}`, `{{F_STAR_PRIORITY_INLINE}}`, `{{HANDOFF_DOC_REF_PARENTHETICAL_OR_EMPTY}}`, `{{DO_NOT_LIST}}`, `{{KICKOFF_INSTRUCTION}}`).
- `templates/handoff-doc.md` — the load-bearing document skeleton with 6 numbered sections (§0 read-first, §1 picking-up paragraph, §2 first action, §3 framing, §4 hard constraints, §5 do-NOT list, §6 start).

Templates are externalised (not inlined in `SKILL.md`) so the output format can be tuned without touching skill behaviour.

### Changed — `README.md`

- Intro count updated `Eight tools` → `Nine tools`.
- Tool table gains a new row for `skills/d-handover` immediately after `skills/d-focus-tasks`.
- New "## 5 — D-handover Skill" section inserted between section 4 (Focus Tasks Ledger Skill) and the rule sections, with Install + Verify steps mirroring the existing skill sections.
- Rule sections renumbered: 5 → 6 (GitHub Push Warning), 6 → 7 (Deploy Reminder), 7 → 8 (Local-Only Default), 8 → 9 (Post-Significant-Push Audit). Mirrors the v0.9.0 renumbering precedent when `d-focus-tasks` was inserted at section 4.

### Commits
- `feat(d-handover): scaffold skill — frontmatter + triggers`
- `feat(d-handover): execution sequence + CLAUDE.md verify + root/profile resolution`
- `feat(d-handover): ledger location + keyword-overlap + mismatch detection`
- `feat(d-handover): d-focus-tasks invocation + F-* auto-detection`
- `feat(d-handover): structured intake + constraint defaults + classifier`
- `feat(d-handover): render rules + inline-prompt + handoff-doc templates`
- `feat(d-handover): final ledger touch + audit footer`
- `feat(d-handover): failure modes + NOT-list + ACs self-check`
- `docs(readme): add d-handover skill section + tool table row; renumber rules 5-8 -> 6-9`
- `chore: release v0.10.0`

---

## [0.9.1] — 2026-05-12

### Changed — `claude-rules/d-focus-tasks.md`

Added a **visible-confirmation clause** to the Rule Block + a matching Notes paragraph. Every ledger update must now print a one-line status to chat:

```
[focus-tasks-ledger updated — <trigger> — <ledger path>]
```

Where `<trigger>` is one of: `commit <short-sha>`, `plan approved`, `spec approved`, `architectural change`, `handover prep`, or `material followup`.

**Why:** a rule that fires silently is operationally indistinguishable from a rule that never fired. Without a visible confirmation, operators can't verify the rule is active from the chat transcript alone — they'd have to grep diffs or open the ledger file to confirm anything happened. Format mirrors the existing `[WP Code Compliance applied — N rules active]` precedent.

**Surfaced by** a live-session operator question after v0.9.0 install: "how would I know it has updated the ledger?" The implicit answer ("you'd see the diff in master-tasks.md") wasn't sufficient — operators monitoring a long-running session need an in-flow signal.

### Commits
- `feat(d-focus-tasks): add visible-confirmation clause`
- `chore: release v0.9.1`

---

## [0.9.0] — 2026-05-12

### Added
- **`skills/d-focus-tasks`** — portable Codex / Claude Code skill for maintaining `docs/product-docs/master-tasks.md` as a lightweight project ledger across commits, remote-only reconciliation, handovers, approved plans/specs/architecture changes, and followups. Includes large-project scope calibration for multi-repo, multi-phase, sub-spec-heavy projects.
- **`claude-rules/d-focus-tasks.md`** — project/global instruction block that makes focus-ledger updates mandatory without waiting for manual skill invocation. **Preserve-history clause** added during runtime install: split or update rows in place; never delete completed milestones; the Edit tool's red/green diff visualization on a row update is not content loss. Surfaced after a real-session incident where a row-split during ledger update produced alarming-looking red/green diffs that the operator initially read as deletions.

### Changed
- **`README.md`** — adds d-focus-tasks to the tool table and install docs; renumbers later rule sections.

### Commits
- `Add d-focus-tasks ledger skill` (`abe762a`)
- `docs: add d-focus install section` (`83a4d68`)
- `feat(d-focus-tasks): add preserve-history clause` (this release)
- `chore: release v0.9.0` (this release)

---

## [0.8.0] — 2026-05-09

### Added — `claude-rules/post-significant-push-audit.md`

A new CLAUDE.md instruction rule that fires **immediately after** a significant remote push. Composes with rule 4 (`github-push-warning.md`, the pre-push P9 gate): pre-push gates the push itself; post-push gates the next step.

**Significance gate fires if any of:** (a) multi-file refactor / subsystem rewrite / architectural change; (b) the push closed out a written plan (`tasks/todo.md`, `04-development/*-implementation-plan.md`, design or brainstorm spec); (c) push ships a kill-switch flip, default-on flip, or bake closure; (d) push adds or substantively changes a skill, rule, or shipped feature. **Does not fire** on single-file < 20 LOC hotfixes, typo / copy edits, version bumps, single-paragraph doc edits, or mechanical chores. Borderline → run anyway.

When the gate triggers, Claude runs both steps in the same response that confirms the push:

- **Step 1 — Doc-debt y/n gate.** Claude asks verbatim whether to ratify project docs/plans against what was just shipped. `y` → propose specific files + sections, wait for confirmation. `n` → proceed to Step 2 — declining Step 1 does **not** skip Step 2.
- **Step 2 — Improvement-opportunity sweep (F-CHECK-EFF style).** Claude reviews the just-pushed change set and surfaces alternatives that could improve any project failure metric (efficiency / cost / throughput / miss-rate / security / gap-fill) by an estimated ≥ 10 %. One-line-per-item template: `- [one-liner] — F-METRIC, ~N% gain — bundle | defer (reason)`. Found items → offer as **next todo**. None → say so explicitly in one line. **Silence is itself the failure.**

Modeled on the user's `F-CHECK-EFF` discipline floor in `success-failure-metrics.md`: silently passing on a ≥ 10 % gain is the failure, not the bundle-vs-defer judgement call.

### Commits
- `feat: post-significant-push-audit rule`
- `chore: release v0.8.0`

---

## [0.7.0] — 2026-04-24

### Added — `wp-compliance` Rule 26 + Rule 20 false-positive additions

Driven by a real-world Plugin Check audit of a WordPress plugin that exports scan history as a ZIP download. The primary-path code uses `fopen('php://memory')` + `fputcsv` + `ZipArchive::addFromString` + `readfile($tmp)` + `@unlink($tmp)` — all semantically correct and necessary, but each flagged by Plugin Check against `WordPress.WP.AlternativeFunctions.*`. Triage surfaced two distinct patterns:

- **New Rule 26** — `Prefer wp_delete_file() over bare or @-suppressed unlink() for file cleanup.` `wp_delete_file()` is a core WP wrapper around `@unlink()` that runs the value through the `wp_delete_file` filter; it's a drop-in replacement that passes the `unlink_unlink` sniff without any suppression. Includes a caveat for the rare case where you need `@unlink()`'s return value for debug-only error_log on cleanup failure.
- **Rule 20 additions** — two new false-positive entries for `file_system_operations_*` sniffs when the target is a PHP stream wrapper (`php://memory`, `php://output`, `php://temp`, `php://input`) or when `readfile()` streams a server-generated temp file directly to the HTTP response body as binary pass-through. `WP_Filesystem` has no equivalent for either pattern; loading via `file_get_contents()` would blow memory on large archives.

### Commits
- `b5dcc0a` — `feat(wp-compliance): Rule 26 wp_delete_file + Rule 20 stream-wrapper false positives`

---

## [0.6.1] — 2026-04-24

### Changed — `wp-compliance` Rule 20 SUPPRESSION PLAYBOOK

- Documented the stacked-`phpcs:ignore` footgun: two consecutive `phpcs:ignore` lines above the same statement don't chain — the second consumes the first's one-line scope before the target statement, so only the second annotation's sniffs are suppressed. Surfaced during a real Plugin Check audit where the bug passed `php -l` + visual review but still failed the next Plugin Check run (first annotation's sniffs fired on the query line despite the visible directive). Fix: combine all sniffs into a comma-separated list on one annotation, or use `phpcs:disable`/`enable` brackets when you want independent justifications per sniff cluster.
- Placement: inserted between SUPPRESSION PLAYBOOK items 2 (Critical scope rule) and 3 (Name every sniff) as a bolded sub-block with wrong/right examples. No renumbering — future citations of items 3–8 continue to resolve.

### Commits
- `8deb7a5` — `feat(wp-compliance): document stacked phpcs:ignore footgun`

---

## [0.6.0] — 2026-04-23

### Added — `wp-compliance` v2

Driven by a real-world Plugin Check audit + 3-iteration `phpcs:ignore` iteration cycle.

- **Rules 21–25:**
  - **21** — ABSPATH guard required on every plugin PHP file (`defined( 'ABSPATH' ) || exit;`)
  - **22** — LIKE wildcards parameterized via `$wpdb->esc_like() . '%'` as `%s`; never hardcode `LIKE 'prefix.%'` in prepared SQL
  - **23** — `$_SERVER` (HTTP_*/REDIRECT_*/REMOTE_*) treated as untrusted input alongside `$_GET`/`$_POST`
  - **24** — Sanitizer placement must be recognizable to the static sniff — flat + outermost a recognized WP function (no bare `(int)` casts, no nested `trim()`/`wp_unslash` wrappers outside the sanitizer)
  - **25** — JSON input: `wp_unslash` → `json_decode` → sanitize per-value; do NOT `sanitize_text_field` before decode
- **"When Reviewing a Plugin Check / PHPCS Report" workflow section** — 7-step process: triage → fix → meta-check against skill → bullet-list status → never-auto-apply → local-commit-default → sanitize-examples-before-publishing
- **Rule 20 expansion: PHPCS suppression playbook** — placement mechanics learned the hard way:
  - Fix-first principle (suppression is last resort)
  - Directive-to-statement-shape table (`phpcs:ignore` vs `phpcs:disable`/`enable` vs collapse-to-single-line)
  - Critical scope rule: `phpcs:ignore` covers the FIRST line of the next statement only — multi-line SQL strings with interpolated table names need `phpcs:disable`/`enable` blocks
  - Common sniff-cluster reference (custom-table ops, DDL, spread-args, nonce variants)
  - No-blank-line rule, 3+-sniffs-signal-refactor rule, verify-per-batch requirement

### Added
- `LICENSE` — MIT license file at repo root (previously only the "MIT" line in README). *(carried from prior Unreleased)*
- `.gitignore` — baseline entries for secrets (`.env*`, `*.pem`, `*.key`, `id_rsa*`, `secrets.*`, `credentials.*`), OS cruft (`.DS_Store`, `Thumbs.db`), editor folders (`.idea/`, `.vscode/`), and local `tasks/`. Self-consistent with the `d-security` rule that says `.env` must not enter git history.

### Release tracking
- First tagged release. Annotated git tags backfilled for all historical versions (`v0.1.0`…`v0.5.0`) based on CHANGELOG commit references; `v0.6.0` tagged at this commit.

---

## [0.5.0] — 2026-04-21

### Added
- **`skills/d-security`** — generic web-app security checklist skill (authentication, API, database, infrastructure, code hygiene) with OWASP Top 10 coverage for IDOR, XSS, deserialization / supply chain, SSRF, and file upload (~55 checks total).
- **`CHANGELOG.md`** — this file. History before 0.5.0 back-filled from commit log.

### Changed
- **`README.md`** — added `d-security` to the tools table and a new section 3 with install instructions; renumbered downstream sections (GitHub Push Warning → 4, Deploy Reminder → 5, Local-Only Default → 6); corrected the tool count (Four → Six).

---

## [0.4.0] — 2026-04-21

### Added
- **`skills/d-review`** — staff-engineer spec-review skill. Reviews specs that are part of a larger project, flags gaps, inconsistencies, ambiguity, errors, improvements, testability issues, risks, and missing acceptance criteria, and ends with a `ready-to-plan | needs-revision | blocked-on-context` verdict. Writes a severity-grouped review file next to the spec and prints a compact inline summary.

### Changed
- **`README.md`** — added `d-review` to the tools table and a new section 2 with install instructions.

Commit: `2c72931`

---

## [0.3.0] — 2026-04-16

### Added
- **`claude-rules/local-only-default.md`** — makes local-only work the default; requires explicit user authorization in the current session before any remote write.

### Changed
- **`claude-rules/deploy-reminder.md`** — clarified behavior for local-only artifacts: the deploy section is omitted entirely when a change has no server target (no more `n/a` / `none` placeholders).

Commits: `f2e5928`, `c799e3f`

---

## [0.2.0] — 2026-04-10

### Added
- **`claude-rules/deploy-reminder.md`** — forces Claude to list every file requiring manual server deployment at the end of any response that changes deployable code.
- **`skills/wp-compliance`** rule 19 — additional WordPress security rule.

Commit: `9eb4902`

---

## [0.1.0] — 2026-04-10

Initial public release.

### Added
- **`skills/wp-compliance`** — rigid WordPress-plugin security skill (initial 18 rules across input validation / output escaping, capability + nonce pairing, safe SQL via `$wpdb->prepare()`, file upload, SSRF, remote requests, secrets, debug exposure, uninstall cleanup, Plugin Check / PHPCS expectations). Auto-invokes before any WordPress PHP is written, edited, or reviewed.
- **`claude-rules/github-push-warning.md`** — forces explicit `YES` confirmation before any `git push`, force-push, or `gh pr create` that writes to a private backup repo.
- **`README.md`** — tool index, install instructions, update workflow, license.

Commit: `5baa4f9`
