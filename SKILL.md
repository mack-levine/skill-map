---
name: skill-map
description: Your skill map. Use when the user asks what skills they have, which skill to use for a job, "do I have a skill for X", "update my skill map", or right after any skill or plugin is installed or removed. Rebuilds the searchable map and answers from it.
---

# Skill map

## Answer "which skill for X?"
1. Read `out/skills.json` in this skill's folder. Each skill has `invoke`, `pack`, `job`, `desc` and `uses` (how many times it was actually used). `picks` are the everyday picks.
2. Give the top 1-3 matches as `/invoke` with one plain line each. Prefer a skill the user already uses, then an everyday pick, then the most specific pack. Point out a good one they haven't tried yet.
3. If nothing fits, say so and offer to search for one to install. Ask before installing anything.

## Refresh the map
Run `node build-map.mjs` in this skill's folder. It rewrites `out/skill-map.html` (open it in a browser), `out/skills.json`, `out/skill-map.md` and `out/texts/`. Refresh after every skill or plugin install or uninstall, and whenever the user asks.

## Settings
Optional `config.json` beside the script (see `config.example.json`): your own everyday picks, and `notePath` to also write the map as a Markdown note (for example into an Obsidian vault). Optional `try-this-week.json` puts one suggested skill at the top of the page.

Never suggest deleting skills because they are unused. Unused means "not tried yet".
