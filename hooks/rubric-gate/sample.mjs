// Does a class of decisions pay? An independent reader with the same reading rights judges the last 15
// challenges of the class, point by point, against the project's files. Few changed picks and the class
// is switched off in config.json; switching one on is the operator's. What the authors themselves said
// about a challenge never switches anything.
//   node sample.mjs <narrows|asks|rest> [--from-files]      (--from-files: count the readings already stored)
import { pathToFileURL } from 'node:url';
import { config, dir, readJson, writeJson, log, sleep } from './common.mjs';
import { use } from './scorecard.mjs';
import { quiet } from './quiet.mjs';
import { call, prompt } from './model.mjs';
import * as reg from './register.mjs';

const N = 15;
export const bar = (changed, n) => (changed >= 5 ? 'on' : n >= N && changed <= 1 ? 'off' : 'operator');
export function count(readings) {
  const right = (p) => ['yes', 'later'].includes(p.holds) && !p.in_message, any = (f) => readings.filter((r) => r.some(f)).length, sum = (f) => readings.flat().filter(f).length;
  return { read: readings.length, changed: any((p) => right(p) && p.handed && p.effect === 'pick'), tests: any((p) => right(p) && p.handed && p.effect === 'test'), lost: sum((p) => right(p) && !p.handed && p.effect === 'pick'),
    open: sum((p) => p.holds === 'open'), wrong: sum((p) => p.holds === 'no' && p.handed), handed: sum((p) => p.handed) };
}
async function main([cls, how]) {
  if (!['narrows', 'asks', 'rest'].includes(cls)) { console.log('usage: sample.mjs <narrows|asks|rest>'); process.exitCode = 1; return; }
  const last = reg.all(Date.now() - 30 * 86400000).filter((r) => r.cls === cls && r.challenge && ['ready', 'done'].includes(r.status)).slice(-N); let usd = 0;
  const todo = how === '--from-files' ? [] : last.filter((r) => !r.reading);
  await Promise.all([0, 1].map(async () => { for (let r; (r = todo.shift());) { // two at a time: live checks keep two places
    const input = `<message date="${new Date(r.at).toISOString()}">\n${r.text}\n</message>\n<comment>\n${r.challenge}\n</comment>\n<handed>\n${(r.points || []).filter((p) => p.changes !== 'nothing').map((p) => `- ${p.what}`).join('\n') || 'none'}\n</handed>\n<evidence>\nFolders: ${r.evidence.folders.join(' · ')}\n</evidence>`;
    const read = () => call({ what: 'reader', id: r.id, effort: 'high', sys: prompt('reader'), input, roots: r.evidence.folders, limit: 300000, stop: () => (quiet() ? 'quiet window' : null) }); // a quiet window ends it like every other call
    let a = await read(); for (let i = 0; (a.owed || a.stopped) && a.stopped !== 'switched off' && i < 30; i++) { await sleep(20000); a = await read(); }
    usd += a.usd || 0; let v = null; try { v = JSON.parse(a.text.match(/\{[\s\S]*\}/)[0]).points; } catch { /* counted as not read */ } if (Array.isArray(v)) { reg.update(r.id, { reading: v }); r.reading = v; } else console.log(`${r.id}: not read (${a.err || a.owed || a.stopped || 'unreadable'})`);
  } }));
  const got = last.filter((r) => r.reading), n = count(got.map((r) => r.reading)), b = bar(n.changed, got.length), cfg = config();
  console.log(`${cls}: ${n.changed} of ${got.length} picks changed, ${n.tests} next tests, ${n.wrong} of ${n.handed} points handed over wrong, ${n.open} open, ${n.lost} good points lost; first questions ${got.filter((r) => !r.repeat).length}, repeated ${got.filter((r) => r.repeat).length}; ${use(usd, 0, cfg)}`);
  if (got.length < N) console.log(`only ${got.length} of ${N}: no recommendation yet`); else console.log({ on: 'I recommend on (5 or more).', off: 'Below the bar (1 or fewer).', operator: 'Between the bars: the operator decides with these counts.' }[b]);
  if (b === 'off' && !cfg.bad && cfg.live_classes.includes(cls)) { writeJson(dir('config.json'), { ...readJson(dir('config.json')), live_classes: cfg.live_classes.filter((x) => x !== cls) }); log({ ev: 'class off', cls, why: `${n.changed} of ${got.length} picks changed` }); console.log(`"${cls}" is switched off in config.json. Only the operator switches a class on.`); }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main(process.argv.slice(2));
