// Quiet windows. While a timing run needs a quiet machine the gate starts no model call and ends the
// running ones; their checks are owed, not lost. The end of a window is `done`, not the clock: an early
// resume can spoil a run of hours, a late one only delays a check. A window nobody closes ends at a hard
// cap, and a file with wrong times is ignored, so neither can silence the gate for good.
//
//   node quiet.mjs set 14:00 15:30 "<run>" [--operator-go "<time>"] | extend 16:10 | done | show
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { dir, readJson, writeJson, log, calls, clock, claim, sleep, hash } from './common.mjs';

const MIN = 60000, HOUR = 60 * MIN;
const file = () => dir('state', 'quiet.json');
export const cap = (w) => w.end + Math.max(w.end - w.start, HOUR);
const wrong = (w) => !(w && Number.isFinite(w.start) && Number.isFinite(w.end)) ? 'no valid times'
  : w.end <= w.start ? 'its end is before its start' : w.start - (w.setAt || 0) > 24 * HOUR ? 'its start is more than 24 h ahead'
    : w.end - w.start > 3 * HOUR && !w.go ? 'longer than 3 h without the operator\'s go' : '';
function stored() {
  if (!fs.existsSync(file())) return { good: [], bad: [] };
  const j = readJson(file()); if (!j || !Array.isArray(j.windows)) return { good: [], bad: [{ why: 'the file cannot be read' }] };
  return { good: j.windows.filter((w) => !wrong(w)).sort((a, b) => a.start - b.start), bad: j.windows.filter(wrong).map((w) => ({ run: w?.run, why: wrong(w) })) };
}
export function quiet(now = Date.now()) {
  const w = stored().good.find((x) => now >= x.start && now < cap(x)); if (!w) return null;
  return { state: now > w.end + 0.25 * (w.end - w.start) ? 'overdue' : 'quiet', w, until: w.end };
}
export function sweep(now = Date.now()) {
  const { good, bad } = stored(); const over = good.filter((w) => now >= cap(w)); if (!bad.length && !over.length) return;
  for (const w of over) log({ ev: 'quiet', what: 'never closed', run: w.run, from: w.start, to: cap(w) });
  for (const b of bad) log({ ev: 'quiet', what: 'ignored', run: b.run, why: b.why });
  writeJson(file(), { windows: good.filter((w) => now < cap(w)) });
}
export function overdueNote(session, name, now = Date.now()) {
  const q = quiet(now); if (!q || q.state !== 'overdue' || (name !== 'prime' && q.w.session !== session)) return '';
  if (!claim(dir('state', 'overdue', `${hash(`${q.w.start}-${q.w.end}`)}-${name === 'prime' ? 'prime' : 'owner'}`))) return '';
  return `Quiet window "${q.w.run}" is past its end (${clock(q.w.end)}): ask the holder, then run quiet.mjs extend <HH:MM> or done. The decision check stands still until then.`;
}

const show = (w, now) => `${w.run}: ${clock(w.start)} to ${clock(w.end)}, set by ${w.who}${w.go ? `, operator go ${w.go}` : ''}${now >= w.start ? (quiet(now)?.w.start === w.start && quiet(now).state === 'overdue' ? ' (overdue)' : ' (running)') : ''}`;
async function main(argv) {
  const now = Date.now(); const say = (t) => console.log(t); const no = (t) => { say(`refused: ${t}`); process.exitCode = 1; };
  const at = argv.indexOf('--operator-go'); const go = at < 0 ? '' : argv.splice(at, 2)[1] || '';
  const time = (x) => { const m = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(x || ''); if (!m) return NaN; const d = new Date(now); d.setHours(+m[1], +m[2], 0, 0); return d.getTime(); };
  const [cmd, a, b, run] = argv; if (cmd !== 'show') sweep(now);
  const { good } = stored(); const save = (w) => writeJson(file(), { windows: w });
  const running = async () => { for (const t = Date.now(); calls().length && Date.now() - t < 10000;) await sleep(200); say(`${calls().length} calls running`); if (calls().length) process.exitCode = 1; };
  if (cmd === 'show') { good.forEach((w) => say(show(w, now))); if (!good.length) say('no quiet window'); say(`${calls().length} calls running`); return; }
  if (cmd === 'set') {
    const w = { start: time(a), end: time(b), run: run || '', who: process.env.CLAUDE_CODE_SESSION_ID ? `session ${process.env.CLAUDE_CODE_SESSION_ID.slice(0, 8)}` : 'by hand', session: process.env.CLAUDE_CODE_SESSION_ID || '', go, setAt: now };
    if (Number.isNaN(w.start) || Number.isNaN(w.end) || !run) return no('usage: set HH:MM HH:MM "<run>"');
    if (wrong(w)) return no(wrong(w)); if (w.end <= now) return no('its end has passed');
    if (good.length > 1) { no('two windows are stored already:'); good.forEach((x) => say(show(x, now))); return; }
    if (good.length && w.start < good[0].end) return no(`it begins before the end of ${show(good[0], now)}`);
    save([...good, w]); say(`stored: ${show(w, now)}`); if (w.start <= now + MIN) await running(); else say('run `show` right before the run and start it only at "0 calls running"'); return;
  }
  const w = good.find((x) => now >= x.start) || good[0]; if (!w) return no('no quiet window is stored');
  if (cmd === 'extend') {
    const n = { ...w, end: time(a), go: go || w.go, setAt: w.setAt }; if (Number.isNaN(n.end)) return no('usage: extend HH:MM'); if (wrong(n)) return no(wrong(n));
    save(good.map((x) => (x === w ? n : x))); say(`stored: ${show(n, now)}`);
    const next = good.find((x) => x !== w); if (next && n.end > next.start) say(`it runs into ${show(next, now)}: the gate stays quiet until both are closed`); return;
  }
  if (cmd === 'done') {
    save(good.filter((x) => x !== w)); log({ ev: 'quiet', what: 'done', run: w.run, from: w.start, to: now }); say(`closed: ${w.run}`);
    if (!quiet()) { const n = await import('./register.mjs').then((r) => r.startOwed(true), () => 0); say(`${n} owed checks started`); } return;
  }
  no('usage: set | extend | done | show');
}
// No `await` here: `done` loads register.mjs, which loads this file again, and the two would wait for each other.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main(process.argv.slice(2));
