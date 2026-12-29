// One call of the installed Claude program for the rubric gate. A call loads no user settings, so no hook
// runs inside it; it saves no session and works in an empty folder. A reader may only read, and only in
// the folders it is given: there is no allow rule, and files that hold keys are refused by absolute
// patterns, also inside those folders. The program is ended by its own handle, never by process tree:
// Windows reuses process numbers, and a tree can reach unrelated programs.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { T, takeSlot, freeSlot, writeJson, spend, sleep, log, config, saveLimit } from './common.mjs';
import { quiet } from './quiet.mjs';

export const MODEL = 'claude-opus-5-6';
export const DENY = ['*licen[cs]e-data*', '*.pem', '*.key', '*.pfx', '*.p12', '*.ppk', '.env*', '*.env', '*-vars.json', '.npmrc', 'auth.json', 'wp-config*', '*env*vars*.png', '*env*vars*.jp*g','*password*', '*credential*', '*secret*', 'id_rsa*'].map((n) => `Read(//**/${n})`).concat('Read(~/.claude/**)', 'Read(~/.ssh/**)');
export const prompt = (name) => fs.readFileSync(new URL(`./prompts/${name}.txt`, import.meta.url), 'utf8').replace(/\r/g, '');

export function binary() {
  const own = process.env.CLAUDE_CODE_EXECPATH; if (own && fs.existsSync(own)) return own;
  const exe = process.platform === 'win32' ? 'claude.exe' : 'claude';
  const ext = path.join(os.homedir(), '.vscode', 'extensions');
  try {
    const found = fs.readdirSync(ext).filter((d) => d.startsWith('anthropic.claude-code-')).map((d) => path.join(ext, d, 'resources', 'native-binary', exe)).filter((f) => fs.existsSync(f));
    if (found.length) return found.sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs)[0];
  } catch { /* no extension folder */ }
  return (process.env.PATH || '').split(path.delimiter).filter(Boolean).map((d) => path.join(d, exe)).find((f) => fs.existsSync(f)) || null;
}

export async function call({ what, id, effort, sys, input, roots, limit, stop = () => null }) {
  const bin = binary(); if (!bin) return { err: 'no binary' };
  let place = null;
  for (const t = Date.now(); !(place = takeSlot({ what, id })); await sleep(T.poll)) { const w = stop(); if (w) return { stopped: w }; if (Date.now() - t > T.slotWait) return { owed: 'no free place' }; }
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'rubric-gate-'));
  try {
    if (quiet()) return { owed: 'quiet window' }; // asked after the place is taken: `quiet.mjs set` stores first and counts places second
    const off = stop() || (config().stopped ? 'switched off' : null); if (off) return { stopped: off };
    const env = { ...process.env, RUBRIC_GATE_CHILD: '1' };
    for (const k of Object.keys(env)) if (/^CLAUDE/i.test(k) && !/TOKEN|OAUTH|CONFIG_DIR|GIT_BASH/i.test(k)) delete env[k];
    delete env.CLAUDE_CODE_MESSAGING_TOKEN; env.CLAUDE_CODE_DISABLE_CLAUDE_MDS = '1'; env.CLAUDE_CODE_DISABLE_AUTO_MEMORY = '1';
    const args = ['-p', '--name', 'rubric-gate-call', '--model', MODEL, '--effort', effort, '--output-format', 'stream-json', '--verbose', '--setting-sources', '', '--strict-mcp-config', '--no-session-persistence', '--no-chrome', '--system-prompt', sys,
      ...(roots ? ['--tools', 'Read,Grep,Glob', '--permission-mode', 'default', '--disallowedTools', DENY.join(','), ...(roots.length ? ['--add-dir', ...roots] : [])] : ['--tools', ''])];
    const t = Date.now(); const [cmd, pre] = /\.[cm]?js$/.test(bin) ? [process.execPath, [bin]] : [bin, []]; // an npm install is a script, not a program
    const p = spawn(cmd, [...pre, ...args], { cwd, env, windowsHide: true });
    writeJson(place, { pid: process.pid, child: p.pid, at: t, what, id });
    // Line by line, because a reader's stream holds every file it read. Two lines count: the usage limit and the answer.
    let rest = '', err = '', why = '', j = null; p.stdout.setEncoding('utf8'); p.stderr.setEncoding('utf8'); p.stderr.on('data', (d) => (err += d));
    const line = (l) => { if (!/"type":"(result|rate_limit_event)"/.test(l)) return; let o; try { o = JSON.parse(l); } catch { return; } if (o.type === 'result') j = o; else if (o.type === 'rate_limit_event') saveLimit(o.rate_limit_info); };
    p.stdout.on('data', (d) => { const l = (rest + d).split('\n'); rest = l.pop(); l.forEach(line); }); p.stdin.on('error', () => {});
    const watch = setInterval(() => { const w = stop(); if (w && !why) { why = w; p.kill(); } }, T.watch), end = setTimeout(() => { why ||= 'timeout'; p.kill(); }, limit);
    const code = await new Promise((r) => { p.on('error', (x) => r(String(x.code || x))); p.on('close', r); p.stdin.end(input); });
    clearInterval(watch); clearTimeout(end); line(rest);
    const tokens = Object.values(j?.modelUsage || {}).reduce((a, m) => a + (m.inputTokens || 0) + (m.outputTokens || 0) + (m.cacheReadInputTokens || 0) + (m.cacheCreationInputTokens || 0), 0);
    const usd = Number(j?.total_cost_usd) || (why ? (Date.now() - t) / 100000 : 0); // a call that is ended names no cost: one cent a second, as measured for the challenger
    spend(usd);
    const ms = Date.now() - t; let keys = 0; const tidy = (x) => clean(x, () => keys++); // before anything is stored, shown or passed on
    if (why === 'timeout') return { err: 'timeout', ms, usd, tokens }; if (why) return { stopped: why, ms, usd, tokens };
    if (!j || j.is_error || typeof j.result !== 'string') return { err: `no answer (${code}): ${tidy(String(j?.result || err || rest || 'no result line')).slice(0, 160)}`, ms, usd, tokens };
    const text = tidy(j.result); if (keys) log({ ev: 'removed', id, what, pieces: keys });
    return { text, ms, usd, tokens };
  } finally { freeSlot(place); try { fs.rmSync(cwd, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); } catch { /* the temp folder is cleaned by the system */ } }
}

// What looks like a key is cut out of an answer and the rest is kept: a false alarm costs one word, so the
// patterns may be wide. A placeholder, a folder and a file name after "password:" are no values.
const Q = String.raw`["'\x60*\\]*`, OPEN = String.raw`(?!\$\{?[A-Z_]+\}?(?!\w)|<[\w -]+>|[a-z]:[\\/]|[\w./-]+\.(?:[cm]?js|ts|php|md|json|css|html?|py|txt|ya?ml)\b)`;
const named = (names, value) => new RegExp(String.raw`((?:${names})\w*${Q}\s*(?:[:=|]|is\b)\s*${Q})${OPEN}${value}`, 'gi');
const KEYS = [/-----BEGIN [A-Z ]*PRIVATE KEY[\s\S]*?(?:-----END [A-Z ]*PRIVATE KEY-----|$)/g, /\bsk-[\w-]{20,}/g, /\b(?:gh[pousr]|github_pat)_\w{30,}/g, /\bAKIA[0-9A-Z]{16}\b/g, /\bxox[abprs]-[\w-]+/g, /\beyJ[\w-]{20,}\.[\w.-]{10,}/g,
  /(\b[a-z][a-z0-9+.-]*:\/\/[^\s:@/]*:)(?!\$\{?[A-Z_]+\}?@|<[\w -]+>@)[^\s:@/"'\\]{6,}(?=@)/gi,
  named('(?:licen[cs]e|api|consumer|secret|access|private)[_ -]?(?:key|token)', String.raw`(?=[\w-]*\d)[\w-]{10,}[\w+/=.~-]*`), named('secret|token', String.raw`(?=[\w-]*\d)[\w-]{16,}[\w+/=.~-]*`),
  named('password|passwd|passphrase|pwd', String.raw`(?=[^\s"'\x60,;\\]*\d)(?=[^\s"'\x60,;\\]*[a-z])[^\s"'\x60,;\\]{8,}`)];
// A bare value has no name beside it: long, with capitals and digits, and switching between them all the
// time. Check sums of files and the names of font files look the same and are left.
const turns = (w) => [...w].filter((c, i) => i && kind(c) !== kind(w[i - 1])).length, kind = (c) => (/\d/.test(c) ? 0 : /[A-Z]/.test(c) ? 1 : 2);
const random = (w) => /[a-z]/.test(w) && /[A-Z]/.test(w) && (w.match(/\d/g) || []).length > 1 && ((w.length >= 44 && !w.includes('_')) || turns(w) / w.length > 0.45);
const plain = (w, at, all) => /\bsha\d{3}-[\w+/]*$/.test(all.slice(Math.max(0, at - 120), at)) || /^\.(?:woff2?|[ot]tf|eot|css|[cm]?js|png|jpe?g|webp|svg|md|json)\b/.test(all.slice(at + w.length, at + w.length + 8));
export function clean(text, found = () => {}) {
  const gone = (_, name) => { found(); return `${typeof name === 'string' ? name : ''}[removed]`; };
  return KEYS.reduce((t, r) => t.replace(r, gone), String(text)).replace(/\b\w{24,}\b/g, (w, at, all) => (random(w) && !plain(w, at, all) ? gone() : w));
}
