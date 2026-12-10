# Skill Map

One page that shows every Claude Code skill and command you have installed, grouped by the job it does, with how many times you've actually used each one.

I built it after installing a pile of skill packs and realizing I had 1,128 skills and commands and had used 32 of them. The rest weren't bad. I'd just forgotten they existed. This puts them in front of me without deleting anything.

![Skill Map screenshot](docs/screenshot.jpg)

## What's on the page

- **Search and jobs.** Type a word or tap a job (Design & websites, Marketing, ads & SEO, Video, images & motion, and so on) to narrow the list.
- **Your regulars.** The skills you use most, with a count for each.
- **Not tried yet.** Every skill you've never used gets a tag, so you can spot good ones. Nothing is ever marked for deletion.
- **Read any skill.** Click a name to open its full text. You can edit the copy, then copy it or download it as a `.md` file to send to someone. Your real skill file doesn't change.
- **Stars and notes.** Star the ones you like and add a line like "use for client emails." These are saved in your browser.
- **Try this week.** Optional. Put one suggested skill at the top with a sentence you can paste to Claude.

## Install

Needs Node 18 or newer. In Claude Code, run:

```
/plugin install skill-map --marketplace mack-levine/skill-map
```

That one-step form needs Claude Code 2.1.275 or later. On an older version, use two steps:

```
/plugin marketplace add mack-levine/skill-map
/plugin install skill-map@skill-map
```

Then ask Claude to "show my skill map." It builds the page and opens it. The first build reads all your session logs, so it can take several minutes. After that, ask "update my skill map" whenever you install or remove skills, or "which skill should I use for X?" and Claude answers from the map.

Without the plugin system, clone the repo anywhere and run the script yourself:

```
git clone https://github.com/mack-levine/skill-map
node skill-map/skills/skill-map/build-map.mjs
```

The last line it prints is the path to the page.

## What it reads

Everything stays on your computer. It reads:

- `~/.claude/plugins/installed_plugins.json` and each plugin's folder, for plugin skills and commands
- `~/.claude/plugins/synced` and `~/.claude/skills`, for synced and personal skills
- `~/.claude/projects/**/*.jsonl`, your session logs, to count use

It writes only to its data folder (`~/.claude/skill-map/` when installed as a plugin, or `skill-map/` inside `$CLAUDE_CONFIG_DIR` if you set one, otherwise the script's own folder), plus the optional note path you set. Neither the script nor the page makes any network calls.

## How use is counted

Each time Claude uses a skill, the session log records the call with an ID. The script counts each ID once (logs repeat the same call). A `/command` you typed at the start of a message counts once per session, because the logs repeat typed commands too. Logs can be many gigabytes, so it reads them in chunks and caches the result per file. On my machine the first run read about 15 GB in a few minutes. Later runs took about 2 seconds.

Known gaps: Claude Code's built-in skills aren't files on disk, so they aren't listed. A skill Claude reads without calling it by name isn't counted.

## Settings

Copy `skills/skill-map/config.example.json` to `config.json` in the data folder to:

- set your own everyday picks (`"picks": [["When you want to...", "skill-name"], ...]`)
- also write the map as a Markdown note, for example into an Obsidian vault (`"notePath"`)
- color the page title (`"titleColor"`): any CSS color, or `light-dark(#0047ab, #5b8def)` for one color per theme
- switch to a 90s backyard ballgame look (`"theme": "sandlot"`): sky and infield dirt, grass bars, scoreboard counts, chunky buttons

For a weekly suggestion, write `try-this-week.json` in the same folder:

```json
{ "invoke": "claude-seo:seo-audit", "why": "One plain sentence on why it helps right now.", "say": "Run a full SEO audit of example.com" }
```

## License

MIT
