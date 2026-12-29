// One line a day that says whether the rubric gate works, so that nobody has to read anything else.
// The first session of the day shows it. When the gate is broken it says that instead, plainly.
//   node scorecard.mjs [YYYY-MM-DD]
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { config, clock, day, rows, claim, dir } from './common.mjs';

const s = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const only = (r, ev) => r.filter((x) => x.ev === ev);
const looked = (x) => ['ready', 'done'].includes(x.status);
export function scoreLine(r, { cfg, label }) {
  const checks = only(r, 'check'), last = new Map(checks.map((x) => [x.id ?? x, x])), dec = [...last.values()].filter((x) => x.decisions > 0), sum = (l) => l.reduce((a, x) => a + x.decisions, 0);
  const whole = sum(dec.filter((x) => !x.missing.length)), trial = cfg.challenge !== 'attach' && cfg.check !== 'send-back', ans = (k) => only(r, 'answer').filter((x) => x.kind === k && !x.other).length;
  const usd = `$${checks.reduce((a, x) => a + (x.usd || 0), 0).toFixed(2).replace(/\.00$/, '')} of ${cfg.daily_usd}`, seen = dec.filter(looked), again = seen.filter((x) => x.repeat), twice = again.length && `${again.length} of them a second time, ${again.filter((x) => x.points).length} with something new`;
  if (trial) return `Rubric, ${label} (trial, nothing is held back): ${s(sum(dec), 'decision')} · ${whole} complete at first · ${sum(dec) - whole} would have been sent back as incomplete · ${seen.length} looked at, ${seen.filter((x) => x.points).length} with something to say${twice ? ` (${twice})` : ''} · ${usd}`;
  const fixed = new Set(only(r, 'resent').filter((x) => !x.missing).map((x) => x.id)).size, min = Math.round(only(r, 'sentback').reduce((a, x) => a + (x.waited || 0), 0) / 60);
  return [`Rubric, ${label}: ${s(sum(dec), 'decision')}`, `${whole} complete at first`, `${fixed} fixed after a send-back`, `${sum(dec) - whole - fixed} went out incomplete`, `${seen.length} looked at: ${s(ans('adopted'), 'pick')} changed, ${ans('test first')} to be tested${twice ? ` (${twice})` : ''}`,
    ans('check wrong') && `${s(ans('check wrong'), 'check')} called wrong`, only(r, 'late').length && `${only(r, 'late').length} not checked in time`, usd, min && `held ${min} min`].filter(Boolean).join(' · ');
}
// `died`: checks of the day whose process is gone without a result. They could not log it themselves. One
// failure among several is no broken gate: switching the machine off ends whatever check is running.
export function warnings({ rowsOfDay: r, allRows, cfg, prompts, owed, died = [] }) {
  const out = [], checks = [...only(r, 'check'), ...died.map((x) => ({ at: x.at, status: 'error', how: 'the check died or never started' }))], bad = checks.filter((x) => x.status === 'error' && !['session closed', 'switched off'].includes(x.how)), since = (l) => (l.length ? ` since ${clock(Math.min(...l.map((x) => x.at)))}` : ''), dead = (why, from = '') => out.push(`Rubric gate NOT WORKING${from}: ${why}. Decisions go out unchecked.`);
  if (cfg.bad) dead(cfg.bad, since(only(r, 'config'))); else if (cfg.challenge === 'off' && cfg.check === 'off') return out;
  else if (bad.length > checks.length / 5 && (bad.length > 1 || checks.length === 1)) dead(`${bad.length} of ${checks.length} checks failed (${[...new Set(bad.map((x) => x.how))].slice(0, 2).join('; ')})`, since(bad));
  else if (!r.length && prompts > 20) dead('sessions ran and nothing was logged');
  if (only(r, 'hook error').length) out.push(`The gate's hook failed ${only(r, 'hook error').length} times: ${only(r, 'hook error')[0].why}.`);
  for (const q of only(r, 'quiet')) if (q.what === 'ignored') out.push(`A quiet window "${q.run || 'unnamed'}" was ignored: ${q.why}.`); else if (q.what === 'never closed') out.push(`The quiet window "${q.run}" was never closed.`);
  const h = only(r, 'quiet').filter((q) => q.to).reduce((a, q) => a + q.to - q.from, 0) / 3600000; if (h >= 0.1) out.push(`The gate was quiet for ${h.toFixed(1)} h.`);
  if (owed) out.push(`${s(owed, 'check')} still owed.`); if (only(r, 'lost').length) out.push(`${s(only(r, 'lost').length, 'owed check')} lost.`);
  const cut = checks.filter((x) => x.how === 'over the ceiling').length; if (cut) out.push(`${s(cut, 'decision')} left out by the ceiling.`);
  for (const x of only(r, 'class off')) out.push(`The kind "${x.cls}" was switched off: ${x.why}.`);
  for (const cls of cfg.live_classes || []) { // does the class still pay, by what authors took up of the last 20?
    const a = only(allRows, 'answer').filter((x) => x.cls === cls && !x.other).slice(-20); if (a.length === 20 && a.filter((x) => ['adopted', 'test first'].includes(x.kind)).length < 4) out.push(`Authors seldom take up the checks of kind "${cls}": run node ~/.claude/hooks/rubric-gate/sample.mjs ${cls}`);
  }
  return out;
}
const label = (d) => new Date(`${d}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
async function about(d) {
  const cfg = config(), all = rows(Date.now() - 45 * 86400000), r = all.filter((x) => day(x.at) === d); let prompts = 0; try { prompts = fs.statSync(dir('state', `prompts-${d}.txt`)).size; } catch { /* none that day */ }
  const { owed, died } = await import('./register.mjs').then((m) => { const l = m.all(); return { owed: l.filter((x) => x.status === 'owed').length, died: l.filter((x) => day(x.at) === d && ['new', 'judging', 'running'].includes(x.status) && !m.running(x)) }; });
  return [...warnings({ rowsOfDay: r, allRows: all, cfg, prompts, owed, died }), ...(cfg.bad || !r.length ? [] : [scoreLine(r, { cfg, label: label(d) })])];
}
export async function scorecardNote() {
  if (!claim(dir('state', 'day', day()))) return '';
  const last = rows(Date.now() - 10 * 86400000).map((x) => day(x.at)).filter((d) => d < day()).pop() || day(Date.now() - 86400000); // the last day with sessions
  const t = await about(last); return t.length ? `Show the operator this as the first line of your reply, word for word:\n${t.join('\n')}` : '';
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) console.log((await about(process.argv[2] || day())).join('\n') || 'nothing logged that day');
