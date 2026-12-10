// Skill map: every installed Claude Code skill and command, grouped by job, with how often you use each.
// Run: node build-map.mjs   -> writes out/skill-map.html (open it), out/skills.json, out/skill-map.md and out/texts/.
// Reads only local files: ~/.claude plugins, skills and session logs. Nothing is uploaded.
import { readFileSync, writeFileSync, readdirSync, existsSync, mkdirSync, statSync, createReadStream, rmSync, renameSync } from 'fs';
import { join, dirname } from 'path';
import { homedir } from 'os';
import { fileURLToPath } from 'url';

const HERE = dirname(fileURLToPath(import.meta.url));
const CLAUDE = process.env.CLAUDE_CONFIG_DIR || join(homedir(), '.claude'); // honors a non-default Claude profile
// Installed as a plugin, this folder is replaced on every update, so settings and output live in ~/.claude/skill-map instead.
const DATA = /[\\/]plugins[\\/]cache[\\/]/.test(HERE) ? join(CLAUDE, 'skill-map') : HERE;
const OUT = join(DATA, 'out');

const readJson = p => { try { return JSON.parse(readFileSync(p, 'utf8')); } catch { return null; } };
const isDir = p => { try { return statSync(p).isDirectory(); } catch { return false; } };

// Optional personal settings (config.json in the data folder: beside this script, or ~/.claude/skill-map for a plugin install):
// { "picks": [["When you want to...", "skill-invoke-name"], ...], "notePath": "C:/path/to/Skill Map.md", "titleColor": "light-dark(#0047ab, #5b8def)", "theme": "sandlot" }
const CONFIG = readJson(join(DATA, 'config.json')) || {};
// Optional weekly suggestion (try-this-week.json): { "invoke": "...", "why": "...", "say": "..." }
const TRY = readJson(join(DATA, 'try-this-week.json'));

// Minimal frontmatter reader: name + description (plain, quoted, or > / | blocks).
function frontmatter(file) {
  const text = readFileSync(file, 'utf8').replace(/\r/g, '');
  const m = text.match(/^---\n([\s\S]*?)\n---/);
  if (!m) return {};
  const lines = m[1].split('\n'), out = {};
  for (let i = 0; i < lines.length; i++) {
    const kv = lines[i].match(/^(name|description):\s*(.*)$/);
    if (!kv) continue;
    let val = kv[2].trim();
    const block = /^[>|][-+]?$/.test(val);
    const buf = block ? [] : [val];
    // Indented lines after the key continue the value (block scalars and wrapped plain/quoted text).
    while (i + 1 < lines.length && (/^\s+\S/.test(lines[i + 1]) || (block && lines[i + 1] === ''))) buf.push(lines[++i].trim());
    val = buf.join(' ').trim();
    out[kv[1]] = val.replace(/^(['"])([\s\S]*)\1$/, '$2').replace(/\s+/g, ' ');
  }
  return out;
}

function skillDirs(root) {
  if (!isDir(root)) return [];
  return readdirSync(root).map(d => join(root, d)).filter(d => existsSync(join(d, 'SKILL.md')));
}

const skills = [];
const add = (dir, pack, prefix) => {
  const fm = frontmatter(join(dir, 'SKILL.md'));
  const name = fm.name || dir.split(/[\\/]/).pop();
  skills.push({ invoke: prefix ? `${prefix}:${name}` : name, name, pack, desc: fm.description || '', file: join(dir, 'SKILL.md') });
};

// Manifest paths may be a string, an array, or an object map of { name: path | { source } }.
const asPaths = v => v == null ? [] : typeof v === 'object' && !Array.isArray(v)
  ? Object.values(v).map(x => (typeof x === 'string' ? x : x?.source)).filter(Boolean)
  : [].concat(v).filter(x => typeof x === 'string');

// A plugin's skills: a root SKILL.md, plus the default skills/ folder and any paths its plugin.json
// lists (Claude Code loads both). When only the marketplace entry lists skills, it loads just those
// (seen with anthropics' example-skills: 12 listed of 19 in the repo).
function pluginSkillDirs(base, pjSkills, mktSkills) {
  const paths = pjSkills != null ? ['./skills/', ...asPaths(pjSkills)]
    : mktSkills != null ? asPaths(mktSkills) : ['./skills/'];
  return ['./', ...paths].flatMap(p => {
    const d = join(base, p);
    if (existsSync(join(d, 'SKILL.md'))) return [d];
    return p === './' ? [] : skillDirs(d);
  });
}

// A plugin's slash commands. A declared `commands` replaces the default commands/ folder.
// Object maps name each command by its key; folders and .md files name it by file.
function addCommands(base, listed, plugin) {
  const push = (name, desc, file) => skills.push({ invoke: `${plugin}:${name}`, name, pack: plugin, desc: desc || '', file });
  if (listed && typeof listed === 'object' && !Array.isArray(listed)) {
    for (const [name, v] of Object.entries(listed)) {
      const src = typeof v === 'string' ? v : v?.source;
      const f = src ? join(base, src) : null;
      push(name, v?.description || (f && existsSync(f) ? frontmatter(f).description : ''), f && existsSync(f) ? f : undefined);
    }
    return;
  }
  const files = (listed == null ? ['./commands/'] : asPaths(listed)).flatMap(p => {
    const d = join(base, p);
    if (p.endsWith('.md')) return existsSync(d) ? [d] : [];
    return isDir(d) ? readdirSync(d).filter(f => f.endsWith('.md')).map(f => join(d, f)) : [];
  });
  for (const f of files) push(f.split(/[\\/]/).pop().slice(0, -3), frontmatter(f).description, f);
}

// 1. Plugins installed from marketplaces. A registry that exists but won't parse stops the build,
// so a bad read never overwrites the last good map with a short one.
const regPath = join(CLAUDE, 'plugins', 'installed_plugins.json');
const installed = existsSync(regPath) ? readJson(regPath) : {};
if (!installed) throw new Error(`Could not read ${regPath}; skill map left unchanged.`);
for (const [key, val] of Object.entries(installed.plugins || installed)) {
  const [plugin, mkt] = key.split('@');
  const mf = readJson(join(CLAUDE, 'plugins', 'marketplaces', mkt, '.claude-plugin', 'marketplace.json'));
  const me = mf?.plugins?.find(p => p.name === plugin) || {};
  for (const entry of [].concat(val)) {
    if (!entry?.installPath) continue;
    const pj = readJson(join(entry.installPath, '.claude-plugin', 'plugin.json')) || {};
    pluginSkillDirs(entry.installPath, pj.skills, me.skills).forEach(d => add(d, plugin, plugin));
    addCommands(entry.installPath, pj.commands ?? me.commands, plugin);
  }
}

// 2. Plugins synced from claude.ai.
const syncedRoot = join(CLAUDE, 'plugins', 'synced');
if (isDir(syncedRoot)) for (const org of readdirSync(syncedRoot)) {
  if (!isDir(join(syncedRoot, org))) continue;
  for (const p of readdirSync(join(syncedRoot, org))) {
    const base = join(syncedRoot, org, p);
    const pj = readJson(join(base, '.claude-plugin', 'plugin.json'));
    if (!pj?.name) continue;
    pluginSkillDirs(base, pj.skills).forEach(d => add(d, pj.name, pj.name));
    addCommands(base, pj.commands, pj.name);
  }
}

// 3. Personal skills folder (includes gstack-* and Remotion).
for (const d of skillDirs(join(CLAUDE, 'skills'))) {
  const folder = d.split(/[\\/]/).pop();
  const pack = folder.startsWith('gstack') ? 'gstack' : folder.startsWith('remotion') ? 'remotion'
    : folder.startsWith('hyperframes') ? 'hyperframes' : 'your own skills';
  add(d, pack, null);
}

// 3b. Personal slash commands (~/.claude/commands/**/*.md). A file in a subfolder is invoked as /folder:name.
const addCmdDir = (dir, prefix) => {
  if (!isDir(dir)) return;
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (isDir(p)) addCmdDir(p, prefix + f + ':');
    else if (f.endsWith('.md')) skills.push({ invoke: prefix + f.slice(0, -3), name: f.slice(0, -3), pack: 'your own commands', desc: frontmatter(p).description || '', file: p });
  }
};
addCmdDir(join(CLAUDE, 'commands'), '');

// 4. Skills synced from claude.ai (anthropic-skills:chrome-browser, :docs, :xlsx ...).
const syncedSkills = join(CLAUDE, 'skills', 'synced');
if (isDir(syncedSkills)) for (const d of readdirSync(syncedSkills)) skillDirs(join(syncedSkills, d)).forEach(x => add(x, 'anthropic-skills', 'anthropic-skills'));

// De-duplicate by invoke name.
const seen = new Set();
const all = skills.filter(s => !seen.has(s.invoke) && seen.add(s.invoke)).sort((a, b) => a.invoke.localeCompare(b.invoke));

// Group by job. Pack rules first, then keywords for mixed packs.
const JOBS = ['Build & fix apps', 'Plan & think it through', 'Design & websites', 'Marketing, ads & SEO', 'Writing & email',
  'Video, images & motion', 'Security checks', 'Research & data', 'Docs, PDFs & slides', 'Sales, finance, HR & legal',
  'Browser & web pages', 'Notes, memory & Claude setup', 'Other'];
const PACK_JOB = {
  superpowers: 1, 'mattpocock-skills': 0, ponytail: 0, codex: 0, typesafe: 0, 'planning-with-files': 1,
  'context-engineering': 11, 'ui-ux-pro-max': 2, 'taste-skill': 2, 'marketing-skills': 3, 'claude-seo': 3, openaeo: 3,
  marketing: 3, 'aeo-agent': 3, humanizer: 4, obsidian: 11, 'agent-browser': 10, remotion: 5, hyperframes: 5,
  'insecure-defaults': 6, 'differential-review': 6, 'supply-chain-risk-auditor': 6, 'sharp-edges': 6, 'static-analysis': 6,
  supabase: 0, 'postgres-best-practices': 0, sales: 9, finance: 9, legal: 9, 'human-resources': 9, 'bigdata-com': 7,
  'sp-global': 7, data: 7, 'bio-research': 7, 'enterprise-search': 7, figma: 2, 'brand-voice': 4, 'pdf-viewer': 8,
  'product-management': 1, operations: 9, superme: 1,
};
const KEYWORDS = [
  [6, /secur|vulnerab|owasp|secret|audit-?log|pentest|hipaa|phi\b/i],
  [5, /video|remotion|hyperframe|animat|motion|gsap|image|logo|gif|three\.?js|webgl|visual|render/i],
  [8, /\b(pdf|docx|word doc|pptx|powerpoint|xlsx|excel|spreadsheet|slides?)\b/i],
  [3, /\bseo\b|marketing|\bads?\b|campaign|funnel|landing|conversion|\bcro\b|social post|aeo|geo\b|brand/i],
  [4, /email|writ|copy|voice|slop|prose|newsletter|outreach/i],
  [2, /design|\bui\b|\bux\b|css|tailwind|layout|font|color|website|frontend|page style|grid/i],
  [10, /browser|scrape|crawl|chrome|playwright/i],
  [7, /research|data|analy|market|stock|earnings|sql|dashboard|chart|metric/i],
  [9, /sales|invoice|payroll|tax|finance|legal|contract|hiring|crm|deal|customer/i],
  [1, /plan|spec|brainstorm|decide|strategy|review plan|grill|prd/i],
  [11, /memory|session|context|skill|hook|claude|agent|config|notion|obsidian/i],
  [0, /code|test|bug|debug|build|deploy|ship|refactor|review|git|api|react|python|rust|go\b|kotlin|swift|database/i],
];
for (const s of all) {
  let j = PACK_JOB[s.pack];
  if (j === undefined) j = (KEYWORDS.find(([, re]) => re.test(`${s.name} ${s.desc}`)) || [12])[0];
  s.job = JOBS[j];
}

// Everyday picks: plain-English "when you want to..." for the most useful ones (shown only if installed).
// config.json "picks" replaces this list.
const DEFAULT_PICKS = [
  ['Plan a new feature or app before building', 'superpowers:brainstorming'],
  ['Get your plan grilled for holes', 'mattpocock-skills:grilling'],
  ['Get a CEO-style review of a plan', 'gstack-plan-ceo-review'],
  ['Review code before it ships', 'gstack-review'],
  ['Test a site and fix the bugs', 'gstack-qa'],
  ['Fix a stubborn bug', 'superpowers:systematic-debugging'],
  ['Make a page look great', 'ui-ux-pro-max:ui-ux-pro-max'],
  ['Full SEO audit of a site', 'claude-seo:seo-audit'],
  ['Write or fix page copy', 'marketing-skills:copywriting'],
  ['Make writing sound less robotic', 'humanizer:humanizer'],
  ['What happened on a topic lately', 'last30days'],
  ['Make a video in code', 'remotion-best-practices'],
  ['Check an app for security holes', 'insecure-defaults:audit'],
  ['Find a skill for something new', 'find-skills'],
];
const byInvoke = new Map(all.map(s => [s.invoke, s]));
const picks = (CONFIG.picks || DEFAULT_PICKS).filter(([, inv]) => byInvoke.has(inv)).map(([when, inv]) => ({ when, invoke: inv }));

// Real use: Skill calls Claude made (main sessions and helper agents) and /commands you typed, read from session logs.
// The logs are huge (12 GB in Dec 2026), so each file's results are cached by size+mtime and only changed files are re-read.
mkdirSync(OUT, { recursive: true });
const CACHE = join(OUT, 'usage-cache.v2.json');
const oldCache = readJson(CACHE) || {}, cache = {};
// Skill calls carry a unique call id, so copies of the same call (logs repeat them) count once.
// A typed /command opens its message ("content":"<command-name>...); quoted copies sit mid-text with escaped quotes and are skipped.
// shortcut: assumes "args" holds no braces when it comes before "skill"; fine for real logs, widen [^{}] if counts look low.
const USE_RE = /"id":"(toolu_[\w-]{1,80})","name":"Skill","input":\{[^{}]{0,400}?"skill":"([^"]{1,200})"|"(?:content|text)":"<command-name>\/?([^<]{1,200})<\/command-name>/g;
const logs = [];
const walk = d => { for (const e of readdirSync(d, { withFileTypes: true })) {
  const p = join(d, e.name);
  if (e.isDirectory()) walk(p); else if (e.name.endsWith('.jsonl')) logs.push(p);
} };
if (isDir(join(CLAUDE, 'projects'))) walk(join(CLAUDE, 'projects'));
for (const p of logs) {
  try {
    const st = statSync(p), key = `${st.size}:${st.mtimeMs}`;
    if (oldCache[p]?.key === key) { cache[p] = oldCache[p]; continue; }
    // Read in chunks, not lines: one log line can be hundreds of MB. A short tail catches matches split
    // across chunks; a match counts only when it ends past the tail, so it is never seen twice.
    const calls = {}, cmds = {};
    let tail = '';
    for await (const chunk of createReadStream(p, { encoding: 'utf8', highWaterMark: 1 << 20 })) {
      const buf = tail + chunk;
      for (const m of buf.matchAll(USE_RE)) {
        if (m.index + m[0].length <= tail.length) continue;
        if (m[1]) calls[m[1]] = m[2]; else cmds[m[3]] = 1; // typed commands get re-quoted in later records, so count sessions, not mentions
      }
      tail = buf.slice(-1000);
    }
    cache[p] = { key, calls, cmds };
  } catch { if (oldCache[p]) cache[p] = oldCache[p]; } // unreadable log: keep its last result
}
writeFileSync(CACHE, JSON.stringify(cache));
const uses = {}, seenCalls = new Set();
for (const { calls, cmds } of Object.values(cache)) {
  for (const [id, n] of Object.entries(calls)) if (!seenCalls.has(id) && seenCalls.add(id)) uses[n] = (uses[n] || 0) + 1;
  for (const n of Object.keys(cmds)) uses[n] = (uses[n] || 0) + 1;
}
// A bare name counts only when exactly one skill has it, so "deep-research" never lands on the wrong pack.
const byName = new Map();
for (const s of all) byName.set(s.name, byName.has(s.name) ? null : s);
for (const [n, c] of Object.entries(uses)) {
  // Old logs may use a pack name that has since changed (anthropic-skills:software-factory), so fall back to the bare name.
  const s = byInvoke.get(n) || byName.get(n.split(':').pop());
  if (s) s.uses = (s.uses || 0) + c;
}
for (const s of all) s.uses ||= 0;
const regulars = all.filter(s => s.uses).sort((a, b) => b.uses - a.uses || a.invoke.localeCompare(b.invoke));
for (const p of picks) p.uses = byInvoke.get(p.invoke).uses;
const tryThis = TRY?.invoke && byInvoke.has(TRY.invoke) ? { why: TRY.why || '', say: TRY.say || '', invoke: TRY.invoke } : null;

// Full skill text (11 MB in Dec 2026) goes in ~400 KB script bundles that the page loads only when a skill is opened.
// Script files, not JSON, because a page opened from disk can load <script src> but not fetch().
// Written to texts-new and swapped in only after the page is written, so a build that stops midway leaves the old pair working.
const TEXTS = join(OUT, 'texts'), TEXTS_NEW = join(OUT, `texts-new-${process.pid}`); // per run, so two refreshes at once can't delete each other's bundles
rmSync(TEXTS_NEW, { recursive: true, force: true });
mkdirSync(TEXTS_NEW, { recursive: true });
let bundle = {}, bundleSize = 0, bundleNo = 0;
const flush = () => {
  if (!Object.keys(bundle).length) return;
  writeFileSync(join(TEXTS_NEW, `${bundleNo++}.js`), `window.__skillText(${JSON.stringify(bundle).replace(/</g, '\\u003c')});`);
  bundle = {}; bundleSize = 0;
};
for (const s of all) {
  let text;
  try { text = readFileSync(s.file, 'utf8'); } catch { continue; } // no file on disk: the viewer says so
  if (bundleSize + text.length > 400_000) flush();
  bundle[s.invoke] = text; bundleSize += text.length; s.t = bundleNo;
  if (s.file.endsWith('SKILL.md')) s.extra = readdirSync(dirname(s.file)).length - 1;
}
flush();

const now = new Date();
const stamp = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
const data = { updated: stamp, build: now.getTime(), home: homedir(), titleColor: CONFIG.titleColor || null, theme: CONFIG.theme || null, total: all.length, packs: new Set(all.map(s => s.pack)).size, picks, tryThis, tried: regulars.length, jobs: JOBS, skills: all };

writeFileSync(join(OUT, 'skills.json'), JSON.stringify(data, null, 1));

const tpl = readFileSync(join(HERE, 'template.html'), 'utf8');
// The page carries the list inline; full texts load from texts/*.js beside it.
writeFileSync(join(OUT, 'skill-map.html'), tpl.replace('/*__DATA__*/null', () => JSON.stringify(data).replace(/</g, '\\u003c')));
rmSync(TEXTS, { recursive: true, force: true });
renameSync(TEXTS_NEW, TEXTS);

// Markdown copy (out/skill-map.md, plus config "notePath", e.g. an Obsidian note): regulars, picks, every skill by job.
const md = [
  '---', 'type: reference', 'workstream: All', 'status: active', `updated: ${stamp}`,
  `sources:\n  - ${join(HERE, 'build-map.mjs')}`, '---',
  '# Skill Map', '',
  `${all.length} skills from ${data.packs} packs (as of ${stamp}). Generated by build-map.mjs; edits here get overwritten.`, '',
  ...(tryThis ? ['## Try this week', '', `\`/${tryThis.invoke}\`: ${tryThis.why} Say: "${tryThis.say}"`, ''] : []),
  'Say what you want in plain words and Claude picks the skill. With this many, Claude only keeps the descriptions of skills you use often, so for anything rare ask "which skill for ...?" and it searches this whole map. Type `/name` to force one.', '',
  `## Your regulars (${regulars.length} tried so far)`, '', '| Skill | Times used |', '|---|---|',
  ...regulars.slice(0, 15).map(s => `| \`/${s.invoke}\` | ${s.uses} |`), '',
  '## Daily drivers', '', '| When you want to... | Type | Tried? |', '|---|---|---|',
  ...picks.map(p => `| ${p.when} | \`/${p.invoke}\` | ${p.uses ? `yes (${p.uses})` : 'not yet'} |`), '',
];
for (const job of JOBS) {
  const list = all.filter(s => s.job === job);
  if (!list.length) continue;
  md.push(`## ${job} (${list.length})`, '');
  for (const s of list) md.push(`- \`/${s.invoke}\` (${s.pack}${s.uses ? `, used ${s.uses}x` : ', not tried yet'}): ${s.desc.slice(0, 160).replace(/\|/g, '/')}${s.desc.length > 160 ? '...' : ''}`);
  md.push('');
}
if (CONFIG.notePath) {
  if (existsSync(dirname(CONFIG.notePath))) writeFileSync(CONFIG.notePath, md.join('\n'));
  else console.warn(`notePath folder not found, note not written: ${CONFIG.notePath}`);
}
writeFileSync(join(OUT, 'skill-map.md'), md.join('\n'));

console.log(`skills=${all.length} packs=${data.packs} picks=${picks.length} tried=${regulars.length}`);
console.log(JOBS.map(j => `${j}: ${all.filter(s => s.job === j).length}`).join('\n'));
console.log(`map: ${join(OUT, 'skill-map.html')}`);
