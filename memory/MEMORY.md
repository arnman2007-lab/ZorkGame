# ZorkStyleGame Project Memory

## Project Overview
- Text-based Zork-style game with Node.js backend
- Ralph is an autonomous coding agent that runs via `ralph.sh` / `ralph-auto-retry.sh`
- Ralph reads `PRD.md` for tasks, writes to `progress.txt` and `AGENTS.md`

## Key Files
- `ralph.sh` - main Ralph agent loop (prompt lives here)
- `ralph-auto-retry.sh` - wrapper that auto-restarts Ralph after rate limits (5hr sleep)
- `PRD.md` - task list Ralph works from
- `progress.txt` - general iteration log Ralph writes to
- `AGENTS.md` - reusable patterns Ralph discovers

## User Preferences
- Prefers concise responses, no emojis unless asked

## Related Feedback Files
- [feedback_progress_logging.md](feedback_progress_logging.md) — Always append to progress.txt automatically after completing work
- [feedback_bundle_rebuild.md](feedback_bundle_rebuild.md) — After editing public/js/ source files, run `node build.js` + bump SW cache version
- [feedback_migrations.md](feedback_migrations.md) — Always use `npm run migrate`, never raw mysql CLI commands

## Related Memory Files
- [feedback_cell_color_bug.md](feedback_cell_color_bug.md) — Admin grid cell color not rendering visually (deferred bug)
- [project_ui_redesign_2026.md](project_ui_redesign_2026.md) — Major play screen redesign (3-column layout, character window, paperdoll, player context menu) — active work as of 2026-03-29
- [project_mobs_system.md](project_mobs_system.md) — Full mobs system: DB schema, movement service, minimap markers, con system, inspect panel — completed 2026-04-02
- [project_image_upload_pattern.md](project_image_upload_pattern.md) — Reusable multer upload pattern (mob portraits); applicable to NPCs, items, races, guilds, locations
- [project_stat_system.md](project_stat_system.md) — Stat point system, combat stat wiring, charisma shop discount — completed 2026-04-05
- [project_fow_achievements_journal.md](project_fow_achievements_journal.md) — FOW square reveal fix, full achievement system (admin CRUD, game hooks, WS data flow, level gating), character window Journal/Quests tabs, tracker sidebar — completed 2026-04-17
