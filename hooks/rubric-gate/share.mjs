// What share of a day's use was the gate's own? Counted when the day is over: with the first prompt of the next
// working day, and once before that with the first prompt after 19:00. Never in the middle of a day: right after
// a start one check can be half of very little. A day at `stop_share` percent or more stops the gate.
// Runs in the background and reads only the usage fields of the transcripts, every answer once.
//   node share.mjs            closes every day before today that is still open
//   node share.mjs evening    today as well, for the time being
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';
import { config, day, dir, readJson, writeJson, spent, stopFor, sleep } from './common.mjs';

// List price per million tokens of the gate's own model, as the program's cost lines show it. Other models are
// counted at the same price: with a dearer one the day looks smaller, and the gate stops earlier, not later.
const PRICE = { fresh: 4, written: 20, again: 0.2, hour: 8, minutes: 5 };
const price = (u) => {
  const c = u.cache_creation || {}, kept = u.cache_creation_input_tokens || 0, minutes = c.ephemeral_5m_input_tokens || 0;
  return ((u.input_tokens || 0) * PRICE.fresh + (u.output_tokens || 0) * PRICE.written + (u.cache_read_input_tokens || 0) * PRICE.again + (kept - minutes) * PRICE.hour + minutes * PRICE.minutes) / 1e6;
};
function* files(d) {
  let l = []; try { l = fs.readdirSync(d, { withFileTypes: true }); } catch { return; }
  for (const e of l) { const f = path.join(d, e.name); if (e.isDirectory()) yield* files(f); else if (e.name.endsWith('.jsonl')) yield f; }
}

try { os.setPriority(os.constants.priority.PRIORITY_BELOW_NORMAL); } catch { /* it only runs at normal speed then */ }
const today = day(), at = (d) => new Date(`${d}T12:00:00`).getTime(), file = (d) => dir('state', `share-${d}.json`);
const open = fs.readdirSync(dir('state')).map((f) => /^spend-(\d{4}-\d\d-\d\d)\.txt$/.exec(f)?.[1]).filter((d) => d && (d < today ? !readJson(file(d))?.closed : d === today && process.argv[2] === 'evening')).sort().slice(-7);
if (open.length) {
  const from = new Date(at(open[0])); from.setHours(0, 0, 0, 0); const seen = new Map(), want = new Set(open);
  for (const f of files(path.join(os.homedir(), '.claude', 'projects'))) {
    try {
      if (fs.statSync(f).mtimeMs < from.getTime()) continue;
      for await (const l of readline.createInterface({ input: fs.createReadStream(f, 'utf8'), crlfDelay: Infinity })) {
        if (!l.includes('"usage"') || !l.includes('"assistant"')) continue;
        let r; try { r = JSON.parse(l); } catch { continue; }
        const x = r.message?.usage, d = r.type === 'assistant' && x && r.timestamp ? day(Date.parse(r.timestamp)) : ''; if (!want.has(d)) continue;
        const old = seen.get(r.message.id); if (!old || old.out < (x.output_tokens || 0)) seen.set(r.message.id, { d, out: x.output_tokens || 0, usd: price(x) }); // an answer is written several times while it grows
      }
    } catch { /* a transcript that is gone or closed to us */ }
    await sleep(0);
  }
  for (const d of open) { // the gate's own calls save no transcript, so they are added
    const own = spent(at(d)), rest = [...seen.values()].reduce((a, x) => a + (x.d === d ? x.usd : 0), 0), share = own + rest > 0 ? Math.round((1000 * own) / (own + rest)) / 10 : 0;
    writeJson(file(d), { share, own, rest, closed: d < today }); stopFor(d, share, config());
  }
}
