---
name: skill-map
description: Your skill map. Use when the user asks what skills they have, which skill to use for a job, "do I have a skill for X", "show my skill map", "update my skill map", or right after any skill or plugin is installed or removed. Rebuilds the searchable map and answers from it.
---

# Skill map

The map lives in a data folder:
- installed as a plugin: `skill-map/` inside the Claude config folder (`$CLAUDE_CONFIG_DIR` if set, otherwise `~/.claude`)
- copied into `~/.claude/skills/`: this skill's own folder

## Show or refresh the map
Run `node "<this skill's folder>/build-map.mjs"`. Its last line prints where it wrote `skill-map.html`. Open that file in the user's browser and tell them the path. The first run reads all session logs and can take several minutes; later runs take seconds. Refresh after every skill or plugin install or uninstall, and whenever the user asks.

## Answer "which skill for X?"
1. Read `out/skills.json` in the data folder (build it first if it is missing). Each skill has `invoke`, `pack`, `job`, `desc` and `uses` (how many times it was actually used). `picks` are the everyday picks.
2. Give the top 1-3 matches as `/invoke` with one plain line each. Prefer a skill the user already uses, then an everyday pick, then the most specific pack. Point out a good one they haven't tried yet.
3. If nothing fits, say so and offer to search for one to install. Ask before installing anything.

## Settings
Optional `config.json` in the data folder (start from `config.example.json` in this skill's folder): your own everyday picks, and `notePath` to also write the map as a Markdown note, for example into an Obsidian vault. Optional `try-this-week.json` in the data folder puts one suggested skill at the top of the page.

Never suggest deleting skills because they are unused. Unused means "not tried yet".
