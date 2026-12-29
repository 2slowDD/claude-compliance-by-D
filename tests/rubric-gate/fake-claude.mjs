// Stands in for the model program in unit tests. It answers from files in FAKE_DIR and writes down how it was called.
import fs from 'node:fs';
import path from 'node:path';
const args = process.argv.slice(2), sys = args[args.indexOf('--system-prompt') + 1] || '';
const what = [['judge', /^You check one text/], ['brief', /^You prepare a decision/], ['challenge', /^You are the challenger/], ['compare', /^You compare a decision/], ['reader', /^You check a comment/]].find(([, r]) => r.test(sys))?.[0] || 'other';
const input = fs.readFileSync(0, 'utf8'), at = (f) => path.join(process.env.FAKE_DIR, f);
const get = (f) => { try { return JSON.parse(fs.readFileSync(at(f), 'utf8')); } catch { return undefined; } };
fs.writeFileSync(at(`call-${what}-${process.pid}.json`), JSON.stringify({ args, input, child: process.env.RUBRIC_GATE_CHILD, claude: Object.keys(process.env).filter((k) => /^CLAUDE/.test(k)) }));
await new Promise((r) => setTimeout(r, get('ms.json')?.[what] || 0));
let a = get(`${what}.json`);
if (a?.rules) a = (a.rules.find(([s]) => input.split('<text>').pop().includes(s)) || [0, a.else])[1]; // the judge answers by the text it is shown
a ??= { judge: { decisions: [] }, brief: 'BRIEF', challenge: 'CHALLENGE', compare: { adds: [] }, reader: { points: [] } }[what];
if (a === 'CRASH') process.exit(3);
if (a === 'GARBLED') { process.stdout.write('{"result": "not'); process.exit(0); }
const line = (o) => process.stdout.write(JSON.stringify(o) + '\n'), limit = get('limit.json'); line({ type: 'system', subtype: 'init' }); if (limit) line({ type: 'rate_limit_event', rate_limit_info: { rateLimitType: 'seven_day', unifiedWindows: limit } });
process.stdout.write(JSON.stringify({ type: 'result', is_error: a === 'ERROR', result: typeof a === 'string' ? a : JSON.stringify(a), total_cost_usd: 0.1, modelUsage: { one: { inputTokens: 100, outputTokens: 200, cacheReadInputTokens: 1000, cacheCreationInputTokens: 200 } } }));
