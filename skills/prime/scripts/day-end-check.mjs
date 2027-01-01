#!/usr/bin/env node
// day-end-check.mjs — prime's check at a tab's last task of the day:
// for each live session, is it cheaper to RESUME it next time or to have it write a HANDOVER and start fresh?
//
// Usage: node day-end-check.mjs "<session name>[:N[:R]]" ["<session name>[:N[:R]]" ...]
//   a session with an automatic name: give the path of its transcript instead of the name
//   N = turns of work the session still has ahead (default 60)
//   R = tokens a fresh agent must read to take over, beyond its start context (default 40000)
// Read-only: it reads the sessions' transcripts under ~/.claude/projects and prints one block per session.
//
// What it measures, from the transcript (main chain only, subagent turns left out):
//   C     context now          = input + cache-read + cache-write tokens of the last assistant turn
//   B     start context        = the same sum at the session's first assistant turn (system prompt, rules, memory)
//   W     compaction point     = the largest context seen before a compaction; none seen => 367k, where the tabs measured so far compacted, marked "assumed"
//   g     growth per turn      = since the last compaction (or the start)
// The cost model, in units of one uncached input token (WRITE = 2: first load after the cache expired; READ: a cached token, by model; OUT_RATIO = 5):
//   extra = what resuming costs MORE than a fresh start = (C - B - R) * (WRITE + READ * Neff) + one compaction (READ*W + 5*8k) if it comes within N turns
//           Neff = min(N, turns until the resumed session compacts); after a compaction both are about the same size
//   H     = what the handover costs today = HO_TURNS*READ*C + WRITE*HO_SKILL + OUT_RATIO*HO_OUT
// The rule:
//   1 small rest (N <= 15 turns)                 => RESUME (a handover does not earn itself back)
//   2 extra <= H + 100k                          => RESUME (a tie goes to resuming: no paste for the operator)
//   3 otherwise                                  => HANDOVER
// Prime overrules the figure with the session's own answer where the session needs the context it holds
// (work that is not at a task boundary and not written down): the skill, "Closing time".

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// What a cached token costs against a fresh one. Measured where it says so (21 priced calls, 0.00 % error); a model that is
// not in the list gets the list price. DAYEND_READ=<number> overrides both.
const MEASURED = { 'claude-opus-5-6': 0.05 };
const LIST_PRICE = 0.1;
const priceOf = (model) => {
  if (Number(process.env.DAYEND_READ) > 0) return { READ: Number(process.env.DAYEND_READ), from: 'DAYEND_READ' };
  const hit = Object.keys(MEASURED).find((m) => String(model).startsWith(m));
  return hit ? { READ: MEASURED[hit], from: `measured for ${hit}` } : { READ: LIST_PRICE, from: 'list price, not measured for this model' };
};
const USUAL_COMPACTION = 367000; // 6 tabs, 2026-12-31; another context window compacts elsewhere
const WRITE = 2, OUT_RATIO = 5, HO_TURNS = 6, HO_SKILL = 22000, HO_OUT = 4000;
const root = path.join(os.homedir(), '.claude', 'projects');
const args = process.argv.slice(2);
if (!args.length) { console.log('usage: node day-end-check.mjs "<session name>[:N[:R]]" ...'); process.exit(1); }

const files = [];
for (const dir of fs.existsSync(root) ? fs.readdirSync(root) : []) {
  const full = path.join(root, dir);
  let entries; try { entries = fs.readdirSync(full); } catch { continue; }
  for (const f of entries) {
    if (!f.endsWith('.jsonl')) continue;
    const p = path.join(full, f);
    let st; try { st = fs.statSync(p); } catch { continue; }
    if (Date.now() - st.mtimeMs < 36 * 3600 * 1000) files.push({ p, mtime: st.mtimeMs, size: st.size });
  }
}
files.sort((a, b) => b.mtime - a.mtime);

function titleOf(text) {
  let custom = null;
  for (const m of text.matchAll(/"customTitle":"((?:[^"\\]|\\.)*)"/g)) { try { custom = JSON.parse(`"${m[1]}"`); } catch { /* skip */ } }
  return custom;
}
const k = n => (n == null ? 'n/a' : (n / 1000).toFixed(0) + 'k');

for (const arg of args) {
  const [, name, nRaw, rRaw] = /^(.*?)(?::(\d+))?(?::(\d+))?$/.exec(arg); // a path holds a colon of its own
  const N = Number(nRaw) > 0 ? Number(nRaw) : 60;
  const R = Number(rRaw) > 0 ? Number(rRaw) : 40000;
  let hit = null;
  if (/\.jsonl$/i.test(name) && fs.existsSync(name)) { const st = fs.statSync(name); hit = { p: name, size: st.size, text: fs.readFileSync(name, 'utf8') }; }
  else for (const f of files) {
    let text; try { text = fs.readFileSync(f.p, 'utf8'); } catch { continue; }
    if (titleOf(text) === name) { hit = { ...f, text }; break; }
  }
  if (!hit) { console.log(`\n== ${name}: NOT FOUND among transcripts of the last 36 h`); continue; }

  let first = null, last = null, peak = 0, compactions = 0, lastPre = null, turns = 0, turnsSince = 0, afterCompact = null, model = null, seen = new Set();
  for (const line of hit.text.split('\n')) {
    if (!line) continue;
    let o; try { o = JSON.parse(line); } catch { continue; }
    if (o.isSidechain) continue;
    const isBoundary = (o.type === 'system' && o.subtype === 'compact_boundary') || o.isCompactSummary === true;
    if (isBoundary) {
      if (o.type === 'system' || !compactions || turnsSince > 0) { compactions++; lastPre = o.compactMetadata?.preTokens ?? peakSince(); turnsSince = 0; afterCompact = null; }
      continue;
    }
    if (o.type !== 'assistant' || !o.message?.usage) continue;
    const id = o.message.id; if (id && seen.has(id)) continue; if (id) seen.add(id);
    const u = o.message.usage;
    const ctx = (u.input_tokens || 0) + (u.cache_read_input_tokens || 0) + (u.cache_creation_input_tokens || 0);
    if (!ctx) continue;
    if (o.message.model && !/synthetic/.test(o.message.model)) model = o.message.model;
    if (first == null) first = ctx;
    if (afterCompact == null) afterCompact = ctx;
    last = ctx; turns++; turnsSince++;
    if (ctx > peak) peak = ctx;
    hit.curPeak = Math.max(hit.curPeak || 0, ctx);
  }
  function peakSince() { return hit.curPeak || null; }

  if (last == null) { console.log(`\n== ${name}: NO TURN in its transcript yet, nothing to measure`); continue; }
  const { READ, from } = priceOf(model);
  const C = last, B = first;
  const W = Math.max(peak, lastPre || 0, compactions ? 0 : USUAL_COMPACTION);
  const g = turnsSince > 1 ? Math.max(0, (C - afterCompact) / (turnsSince - 1)) : 0;
  const toCompact = g > 0 ? Math.max(0, (W - C) / g) : Infinity;
  const Neff = Math.min(N, toCompact);
  const compactSoon = toCompact < N;
  const H = HO_TURNS * READ * C + WRITE * HO_SKILL + OUT_RATIO * HO_OUT;
  const extra = (C - B - R) * (WRITE + READ * Neff) + (compactSoon ? READ * W + OUT_RATIO * 8000 : 0);
  const TIE = 100000;
  let verdict, why;
  if (N <= 15) { verdict = 'RESUME'; why = `small rest (${N} turns): a handover would not earn itself back`; }
  else if (extra <= H + TIE) { verdict = 'RESUME'; why = extra <= H ? `cheaper by ${k(H - extra)}` : `handover cheaper by only ${k(extra - H)} (inside the ${k(TIE)} margin: resuming costs the operator no paste)`; }
  else { verdict = 'HANDOVER'; why = `cheaper by ${k(extra - H)}${compactSoon ? `; resumed, it would compact after about ${Math.round(toCompact)} turns` : ''}`; }

  console.log(`\n== ${name}`);
  console.log(`transcript : ${hit.p} (${(hit.size / 1e6).toFixed(1)} MB), model ${model || 'n/a'}`);
  console.log(`turns      : ${turns} main-chain, ${turnsSince} since the last compaction; compactions ${compactions}`);
  console.log(`C now ${k(C)} · B start ${k(B)} · W ${k(W)}${lastPre ? '' : ' (no compaction seen: assumed)'} · g ${k(g)}/turn · N ${N} · R ${k(R)}`);
  console.log(`cost       : resuming costs ${k(extra)} more than a fresh start over ${Math.round(Neff)} turns · writing the handover costs ${k(H)} · cached read ${READ} (${from})`);
  console.log(`VERDICT    : ${verdict} — ${why}`);
}
