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

Needs Node 18 or newer.

```
git clone [repo link] ~/.claude/skills/skill-map
cd ~/.claude/skills/skill-map
node build-map.mjs
```

Then open `out/skill-map.html` in your browser. Because the folder is also a skill, you can ask Claude "which skill should I use for X?" or "update my skill map" and it will use the map.

Run `node build-map.mjs` again after you install or remove skills.

## What it reads

Everything stays on your computer. It reads:

- `~/.claude/plugins/installed_plugins.json` and each plugin's folder, for plugin skills and commands
- `~/.claude/plugins/synced` and `~/.claude/skills`, for synced and personal skills
- `~/.claude/projects/**/*.jsonl`, your session logs, to count use

It writes only inside its own `out/` folder, plus the optional note path you set. The script makes no network calls. The page it builds loads two fonts from Google Fonts; nothing about your skills is sent.

## How use is counted

Each time Claude uses a skill, the session log records the call with an ID. The script counts each ID once (logs repeat the same call). A `/command` you typed at the start of a message counts once per session, because the logs repeat typed commands too. Logs can be many gigabytes, so it reads them in chunks and caches the result per file. On my machine the first run read about 15 GB in a minute or two. Later runs took about 2 seconds.

Known gaps: Claude Code's built-in skills aren't files on disk, so they aren't listed. A skill Claude reads without calling it by name isn't counted.

## Settings

Copy `config.example.json` to `config.json` to:

- set your own everyday picks (`"picks": [["When you want to...", "skill-name"], ...]`)
- also write the map as a Markdown note, for example into an Obsidian vault (`"notePath"`)

For a weekly suggestion, write `try-this-week.json`:

```json
{ "invoke": "claude-seo:seo-audit", "why": "One plain sentence on why it helps right now.", "say": "Run a full SEO audit of example.com" }
```

## License

MIT
