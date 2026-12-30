// One line a day that says whether the rubric gate works, so that nobody has to read anything else.
// The first session of the day shows it. When the gate is broken it says that instead, plainly.
//   node scorecard.mjs [YYYY-MM-DD]     node scorecard.mjs go-on   (after the gate stopped itself)
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { config, clock, day, rows, claim, dir, week as weekNow, shareOf, stopText, goOn } from './common.mjs';

const s = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const only = (r, ev) => r.filter((x) => x.ev === ev);
const looked = (x) => ['ready', 'done'].includes(x.status);
// What a day's looks used: their share of the day, of the weekly limit, and tokens. `usd` is the program's own
// list price of a call. It only weighs calls against each other; on a subscription nobody pays it.
const part = (x) => (x > 0 && x < 0.1 ? 'under 0.1' : x.toFixed(1).replace(/\.0$/, ''));
export function use(usd, tokens, cfg, share, week) {
  const p = cfg.week_percent_usd, l = [share !== undefined && `${share} % of the day's total use (it stops at ${cfg.stop_share ?? 10} %)`, p && usd && `${part(usd / p)} % of the weekly limit`, tokens && `${(tokens / 1e6).toFixed(1)} M tokens`].filter(Boolean).join(', ');
  return [l && `used ${l}`, week !== undefined && `week now at ${week} %`].filter(Boolean).join(' · ');
}
export function scoreLine(r, { cfg, label, share, week }) {
  const checks = only(r, 'check'), last = new Map(checks.map((x) => [x.id ?? x, x])), dec = [...last.values()].filter((x) => x.decisions > 0), whole = dec.filter((x) => !x.missing.length).length; // texts, not the decisions in them: a text is what is sent back
  const trial = cfg.challenge !== 'attach' && cfg.check !== 'send-back', ans = (k) => only(r, 'answer').filter((x) => !x.other).flatMap((x) => (x.each?.length ? x.each : [x.kind])).filter((x) => x === k).length;
  const all = (k) => checks.reduce((a, x) => a + (x[k] || 0), 0), used = use(all('usd'), all('tokens'), cfg, share, week), seen = dec.filter(looked), again = seen.filter((x) => x.repeat), twice = again.length && `${again.length} of them a second time, ${again.filter((x) => x.points).length} with something new`;
  if (trial) return `Rubric, ${label} (trial, nothing is held back): ${s(dec.length, 'text')} with a decision · ${whole} complete at first · ${dec.length - whole} would have been sent back as incomplete · ${seen.length} looked at, ${seen.filter((x) => x.points).length} with something to say${twice ? ` (${twice})` : ''} · ${used}`;
  const fixed = new Set(only(r, 'resent').filter((x) => !x.missing && last.get(x.id)?.missing?.length).map((x) => x.id)).size, min = Math.round(only(r, 'sentback').reduce((a, x) => a + (x.waited || 0), 0) / 60);
  return [`Rubric, ${label}: ${s(dec.length, 'text')} with a decision`, `${whole} complete at first`, `${fixed} fixed after a send-back`, `${dec.length - whole - fixed} went out incomplete`, `${seen.length} looked at: ${s(ans('adopted'), 'finding')} adopted, ${ans('test first')} to be tested, ${ans('not taken')} not taken${twice ? ` (${twice})` : ''}`,
    ans('check wrong') && `${s(ans('check wrong'), 'finding')} called wrong`, only(r, 'late').length && `${only(r, 'late').length} not checked in time`, used, min && `held ${min} min`].filter(Boolean).join(' · ');
}
// `died`: checks of the day whose process is gone without a result. They could not log it themselves. One
// failure among several is no broken gate: switching the machine off ends whatever check is running.
export function warnings({ rowsOfDay: r, allRows, cfg, prompts, owed, died = [] }) {
  const out = [], checks = [...only(r, 'check'), ...died.map((x) => ({ at: x.at, status: 'error', how: 'the check died or never started' }))], bad = checks.filter((x) => x.status === 'error' && !['session closed', 'switched off'].includes(x.how)), since = (l) => (l.length ? ` since ${clock(Math.min(...l.map((x) => x.at)))}` : ''), dead = (why, from = '') => out.push(`Rubric gate NOT WORKING${from}: ${why}. Decisions go out unchecked.`);
  for (const x of cfg.stopped ? [cfg.stopped] : only(r, 'stopped')) out.push(stopText(x));
  if (cfg.bad) dead(cfg.bad, since(only(r, 'config'))); else if (cfg.challenge === 'off' && cfg.check === 'off') return out;
  else if (bad.length > checks.length / 5 && (bad.length > 1 || checks.length === 1)) dead(`${bad.length} of ${checks.length} checks failed (${[...new Set(bad.map((x) => x.how))].slice(0, 2).join('; ')})`, since(bad));
  else if (!r.length && prompts > 20) dead('sessions ran and nothing was logged');
  if (only(r, 'hook error').length) out.push(`The gate's hook failed ${only(r, 'hook error').length} times: ${only(r, 'hook error')[0].why}.`);
  for (const q of only(r, 'quiet')) if (q.what === 'ignored') out.push(`A quiet window "${q.run || 'unnamed'}" was ignored: ${q.why}.`); else if (q.what === 'never closed') out.push(`The quiet window "${q.run}" was never closed.`);
  const h = only(r, 'quiet').filter((q) => q.to).reduce((a, q) => a + q.to - q.from, 0) / 3600000; if (h >= 0.1) out.push(`The gate was quiet for ${h.toFixed(1)} h.`);
  if (owed) out.push(`${s(owed, 'check')} still owed.`); if (only(r, 'lost').length) out.push(`${s(only(r, 'lost').length, 'owed check')} lost.`);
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
  return [...warnings({ rowsOfDay: r, allRows: all, cfg, prompts, owed, died }), ...(cfg.bad || !r.length ? [] : [scoreLine(r, { cfg: cfg.set || cfg, label: label(d), share: shareOf(d)?.share, week: weekNow() })])];
}
const SHOW = 'Show the operator this as the first line of your reply, word for word:\n';
// The gate has stopped itself: the operator hears it with the next prompt in any session, once.
export const stopNote = (cfg) => (cfg.stopped && claim(dir('state', 'told', String(cfg.stopped.at))) ? `${SHOW}${stopText(cfg.stopped)} (Also send this line to a live session named prime. Only the operator switches it on again, no session does. When they say go on: node ~/.claude/hooks/rubric-gate/scorecard.mjs go-on)` : '');
export async function scorecardNote() {
  const last = rows(Date.now() - 10 * 86400000).map((x) => day(x.at)).filter((d) => d < day()).pop() || day(Date.now() - 86400000); // the last day with sessions
  // Its share is being counted since the first prompt of today: the line waits for it, but not longer than five minutes.
  if (fs.existsSync(dir('state', `spend-${last}.txt`)) && !shareOf(last)?.closed) { let age = 0; try { age = Date.now() - fs.statSync(dir('state', 'counted', `${day()}-morning`)).mtimeMs; } catch { /* not started */ } if (age < 300000) return ''; }
  if (!claim(dir('state', 'day', day()))) return '';
  const t = await about(last); return t.length ? `${SHOW}${t.join('\n')}` : '';
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) console.log(process.argv[2] === 'go-on' ? `${goOn() ? 'The rubric gate is on again' : 'The rubric gate had not stopped itself'}.` : (await about(process.argv[2] || day())).join('\n') || 'nothing logged that day');
