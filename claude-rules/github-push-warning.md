# GitHub Push Warning Rule

A CLAUDE.md rule that forces Claude to **first verify the remote default branch**, then stop and ask for explicit confirmation, before pushing, force-pushing, or creating a PR to any of your private GitHub repositories.

## What it does

Before executing any `git push`, `git push --force`, `git push --force-with-lease`, or `gh pr create` targeting the configured remote, Claude must:

1. **Verify the remote default branch first.** Run `git ls-remote --heads <remote>` to confirm which branch the repo actually publishes to (`main` vs `master` vs a feature branch) — never assume from the repo name or muscle memory. Misrouting a push to a non-existent or wrong branch silently creates a stale ref or overwrites the wrong line of history.

2. **Close doc-debt PRE-push — without asking.** For significant pushes, Claude inspects what is about to ship against project docs (`README.md` / `CHANGELOG.md` / plan / spec / ADR) and decides itself: important debt (a reader would be misled or would miss something) is written and committed so it lands in the same push as the work; debt that is already documented or unimportant is skipped. The edits are shown in the push warning message, so the one YES covers them. Trivial pushes (per-push aggregate < 20 LOC, version bumps, typo / copy edits, mechanical chores) skip with one line. Emit `[doc-debt: <closed|none|skipped> — <reason>]` as the audit anchor before Step 3; `skipped` is only for debt Claude could not close, and it is closed after the push.

3. **Stop and display a warning** that includes the verified branch on its own line:

```
⚠️  PUSHING TO [REPO] GITHUB  ⚠️
Repository : github.com/yourname/repo
Branch     : <verified branch from step 1>
Command    : git push origin main
────────────────────────────────────
This will make changes to your online repo.
Confirm? (type YES to proceed)
```

Claude will not execute the push until you explicitly confirm with "YES".

## How to install

Add the following block to your global `~/.claude/CLAUDE.md` (create the file if it doesn't exist).

Adjust the repo owner name (`2slowDD` in the example below) and remote name (`private`) to match your setup. If you maintain multiple repos under the same owner, list the known `repo → default-branch` mapping so Claude has a sanity-check anchor — but still require the live `git ls-remote` check on every push.

```markdown
## GitHub Push Warning

Before executing ANY push, force-push, or PR to `YOURNAME/*` (your private backup repo at `github.com/YOURNAME`):

- **Step 1 — Verify the remote default branch FIRST.** Before composing the push command, before writing the warning, before hardcoding any `HEAD:<branch>` refspec, run:

\```
git ls-remote --heads <remote-name>
\```

  to confirm which branch(es) exist on the remote and which one this repo pushes to (`main` vs `master` vs a feature branch). Known mapping for this setup: `<repo-A>` = `master`; `<repo-B>` + `<repo-C>` = `main`. **Never assume** — check every time. Misrouting a push to a non-existent or wrong branch silently creates a stale ref or overwrites the wrong line of history.

- **Step 2 — Close doc-debt PRE-push.** Inspect the changes about to be pushed against project documentation, then close the debt yourself before the YES warning fires — the operator is not asked to approve doc edits.

  **2a — Inspection.** Run `git log <remote>/<branch>..HEAD --stat --no-merges` to enumerate the commits + touched files about to ship. If `<remote>/<branch>` does not exist locally (fresh tracking), `git fetch <remote> <branch>` first. If the branch has never been pushed to the remote at all (first-ever push to a brand-new branch), `<remote>/<branch>` also does not exist after fetch — fall back to `git log HEAD --stat --no-merges` (enumerate all local commits on this branch) and note the first-push context in any CHANGELOG proposal.

  **2b — Significance gate** (reused verbatim from the Post-Significant-Push Audit). Fires if **any** of: multi-file refactor / subsystem rewrite / architectural change; closes a written plan (`tasks/todo.md`, `04-development/*-implementation-plan.md`, design or brainstorm spec); ships a kill-switch flip, default-on flip, or bake closure; adds or substantively changes a skill, rule, or shipped feature. **Does NOT fire** on aggregate-trivial pushes: total < 20 LOC across all commits about to ship, single-paragraph doc edits, version bumps, typo / copy edits, or mechanical chores. The 20-LOC threshold is **per-push aggregate**, not per commit or per file. **Borderline → close anyway.**

  **2c — Doc-debt files.**
  - **Primary:** `README.md` and `CHANGELOG.md` if present at the repo root.
  - **Secondary:** `tasks/todo.md`, `04-development/*-implementation-plan.md`, design docs, ADRs that the push closes out or supersedes.
  - **Doc-IS-the-work edge case:** when the push's work commit *itself* is the README/CHANGELOG/spec edit, the work *is* the doc-debt closure; no separate Step 2 commit is needed. Emit `[doc-debt: none — work commit is the doc-debt closure]` and proceed to Step 3.
  - **Mixed-work edge case** (code change + an already-written README/CHANGELOG entry from a prior typing session): inspect the existing entry against the work being shipped. If it accurately describes the work → proceed as a `[doc-debt: none — already documented in work commit]`. If it is stale, incomplete, or describes a different scope → it is debt: close it per 2d–2e.
  - **No doc surface case:** if the repo has none of the above, emit `[doc-debt: none — repo has no documentation surface]` and proceed.

  **2d — Decide yourself; do not ask**. The operator is not asked to approve doc edits. For each file in 2c:
  - **Important ⇒ close it now.** Debt is important when a reader of that doc would be misled, or would miss something they need: the README describes behaviour, usage, install steps, options or a list of contents that this push changes or adds to; the CHANGELOG has no entry for a change a user or another agent can see; a plan, todo, spec or ADR that the push finishes or supersedes still reads as open or current.
  - **Already documented, or unimportant ⇒ skip it.** The existing text already says it accurately; or no reader of that doc can see the change (the same behaviour after an internal refactor, tests only, comments, tooling).
  - **Borderline ⇒ close it.** A short accurate entry costs less than a doc that misleads.

  **2e — Write it.** Edit the docs yourself, in fixed order `README.md` → `CHANGELOG.md` → secondary docs in repo-walk order, in the style of the entries already in each file (tense, heading form, level of detail). Say what the change does, not how it is coded. Write each line from the diff you are shipping (2a), never from memory of the work. On a public repo the docs text passes the same checks as the code: no secrets, no customer identifiers, no internal hostnames or paths, no unfixed vulnerability.

  **2f — Commit shape.** Default: doc-debt edits land as a *new commit on top of* the work commit (one push, two commits — `docs: close debt for <one-line work description>`). The operator may instead request `--amend` to fold the docs into the work commit; this is a per-push choice, never the default, and only safe when the work commit has not yet been pushed elsewhere.

  **2g — Show it in the Step 3 message, above the warning.** One stanza per file closed: a marker line `── <relative/file/path> ──`, then `Section: <heading or anchor>`, then `Why: <one line tying the edit to the push>`, then the added or changed lines in a fenced code block (≤ 6 lines; longer ⇒ the first 6 and the total line count). Customer-facing text — a store-listing readme, user documentation, site copy — is shown in full. The operator's YES to the push covers the docs commit. `revise <change>` instead of YES ⇒ redo 2e for that file and show it again; `skip doc-debt: <reason>` ⇒ drop the docs commit and record the skip (2h).

  **2h — Audit anchor.** Output exactly one line before Step 3. Format: `[doc-debt: <state> — <reason>]` where `<state>` ∈ {`closed`, `none`, `skipped`}:
  - `[doc-debt: closed — <comma-separated file list>]` — you wrote and committed the doc edits.
  - `[doc-debt: none — <one-of: trivial push / work commit is the doc-debt closure / already documented in work commit / nothing a reader would miss / repo has no documentation surface>]` — the significance gate did not fire, or 2d found nothing important.
  - `[doc-debt: skipped — <reason>]` — only when you could not close it (2i) or the operator told you to skip. Skipped debt is closed at the post-push Step 1.

  **2i — Failure paths.** The docs edit or its commit cannot complete cleanly (a dirty tree from changes that are not yours, a conflict, a pre-commit hook failure): fix it when the cause is in your own docs edit; otherwise PAUSE — do not push — and surface the offending file + hook output. Never go to Step 3 with a dirty tree. You cannot tell what the doc should say (the shipped behaviour is unclear to you, or the doc belongs to another project) ⇒ do not guess: emit `[doc-debt: skipped — <why>]` and say so in the Step 3 message.

- **Step 3 — Stop and display this warning in the chat** (include the verified branch on its own line):

\```
⚠️  PUSHING TO YOURNAME GITHUB  ⚠️
Repository : github.com/YOURNAME/...
Branch     : <verified branch from Step 1>
Command    : <exact git command>
────────────────────────────────────
This will make changes to your online backup repo.
Confirm? (type YES to proceed)
\```

- Do NOT execute the push until the user explicitly confirms with "YES" or equivalent.
- This applies to: `git push`, `git push --force`, `git push --force-with-lease`, `gh pr create`, and any other command that writes to these remotes.
- If the remote is named `private` and points to `YOURNAME`, treat it the same way.
```

Replace `YOURNAME` with your GitHub username throughout, and replace the `<repo-A>` / `<repo-B>` placeholders with your actual repo → branch mapping (or delete that sentence if you only have one repo).

## Notes

- This is a CLAUDE.md instruction rule, not a Claude Code skill — it lives in your global config, not in `~/.claude/skills/`.
- The rule applies in every project directory where the global CLAUDE.md is loaded.
- One-time authorizations ("push this now") do not grant standing permission for future pushes.
- The Step 1 branch check exists because LLMs can confidently hardcode the wrong branch (`main` vs `master`) from training-data muscle memory or a stale memory entry. A two-second `git ls-remote` is cheaper than a misrouted push.
- **Composition with the Post-Significant-Push Audit (`post-significant-push-audit.md`).** Step 2 above closes doc-debt **before** the push, automatically. The audit's Step 1 (post-push) is automatic too: it first closes any `[doc-debt: skipped — ...]` debt Step 2 left in this session, then records what only becomes true after the push, and emits one `[post-push docs: …]` line. Where this rule does not apply (other remotes), the audit's Step 1 is the only doc-debt closure path. The *doc-IS-the-work edge case* (the work commit itself edits README/CHANGELOG) emits `[doc-debt: none — work commit is the doc-debt closure]` and goes to Step 3 without a separate docs commit.
