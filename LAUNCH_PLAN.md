# Zork-Style MMORPG — Launch Announcement Plan

## Overview
This document outlines the pre-launch, launch-day, and post-launch announcement strategy for the game. Goal: maximize player awareness and initial sign-up numbers through coordinated cross-platform messaging.

---

## Phase 1: Pre-Launch (4 Weeks Before Launch)

### Week 4 — Teaser Campaign
- [ ] Post "Something is coming…" teaser image/text on Twitter/X (@zorkmmorpg)
- [ ] Create a Reddit post in r/zorkmmorpg introducing the project concept
- [ ] Open Discord server (discord.gg/zorkmmorpg) and share invite link across channels
- [ ] Publish a short blog post: "What is Zork-Style MMORPG?"
  - Cover: text-based gameplay, medieval fantasy world, races/classes, multiplayer

### Week 3 — Feature Reveals
- [ ] Post feature spotlight #1: Character Creation (races, classes, stat system)
- [ ] Post feature spotlight #2: Combat System (turn-based, skills, spells)
- [ ] Share screenshots/ASCII art of key game locations
- [ ] Begin collecting emails via feedback form (public/feedback.html) for launch notification list

### Week 2 — Community Engagement
- [ ] Post feature spotlight #3: Crafting & Economy (recipes, shops, auction house)
- [ ] Post feature spotlight #4: Quests & NPCs (dialogue trees, quest types)
- [ ] Open beta sign-up thread on Reddit and Discord
- [ ] Pin FAQ link (public/faq.html) to Discord #welcome channel
- [ ] Engage with replies, answer questions, gather early feedback

### Week 1 — Countdown
- [ ] Daily countdown posts on Twitter/X and Discord (7 days to launch)
- [ ] Release a short gameplay demo video or GIF of core loop (movement, combat, loot)
- [ ] Send launch notification email to everyone who signed up via feedback form
- [ ] Post privacy policy (public/privacy.html) and terms of service (public/terms.html) links
- [ ] Final server stress test with internal testers

---

## Phase 2: Launch Day

### Morning (Pre-Launch — 2 Hours Before)
- [ ] Post "Going live in 2 hours!" on all channels
- [ ] Verify server health endpoints (/health) and monitoring dashboards
- [ ] Confirm database backups are current
- [ ] Confirm PM2 processes are running in production mode

### Launch
- [ ] Flip maintenance mode OFF in admin panel
- [ ] Post launch announcement on Twitter/X:
  > "🏰 Zork-Style MMORPG is LIVE! A text-based medieval fantasy MMORPG with real-time multiplayer, turn-based combat, crafting, and quests. Play free now at [URL]. #MMORPG #TextGame #IndieGame"
- [ ] Post launch thread on Reddit (r/zorkmmorpg + r/gamedev + r/MMORPG):
  > Title: "I built a text-based MMORPG — 350+ features, 100+ locations, free to play. Launch thread!"
  > Body: overview, screenshots, link to game, call to sign up
- [ ] Announce in Discord #announcements with @everyone mention
- [ ] Pin launch post and link to register page

### Launch Day Monitoring
- [ ] Monitor server stats (CPU, memory, player count) every 30 minutes
- [ ] Monitor Discord and Reddit for bug reports — log to bug report system
- [ ] Respond to questions in all channels within 1 hour
- [ ] Post hourly player count updates to Discord (first 6 hours)

---

## Phase 3: Post-Launch (First 2 Weeks)

### Days 1–3
- [ ] Post "Day 1 recap" with player count stats and highlights
- [ ] Address top 3 bugs reported on launch day
- [ ] Thank early players publicly on all channels

### Week 1
- [ ] Post patch notes for any hotfixes deployed
- [ ] Share player screenshots/stories if any shared publicly
- [ ] Post "tips for new players" guide linking to faq.html
- [ ] Run Discord event: first player to reach level 10 gets a special in-game title

### Week 2
- [ ] Post v1.1 roadmap: what's coming next based on player feedback
- [ ] Summarize first-week stats (signups, active players, popular races/classes)
- [ ] Ask for reviews and feedback via feedback form
- [ ] Begin planning first content update (new quests, items, or dungeon)

---

## Channels & Accounts

| Platform    | Handle / URL                          | Primary Use                        |
|-------------|---------------------------------------|------------------------------------|
| Twitter/X   | @zorkmmorpg                           | Short announcements, countdowns    |
| Reddit      | r/zorkmmorpg                          | Community threads, dev updates     |
| Discord     | discord.gg/zorkmmorpg                 | Real-time community, bug reports   |
| In-game     | Admin announce command                | Server-wide messages               |

---

## Key Links to Include in All Announcements

- Game URL: (set before launch)
- Register: /register.html
- FAQ: /faq.html
- Privacy Policy: /privacy.html
- Terms of Service: /terms.html
- Bug Reports: /feedback.html
- Discord: discord.gg/zorkmmorpg

---

## Success Criteria for Launch

- 100+ registered accounts in first 24 hours
- 10+ concurrent players at peak
- Zero P0 (critical) bugs causing server downtime
- Discord server reaches 50+ members in first week
- At least one Reddit post reaches front page of r/MMORPG or r/gamedev

---

## Contingency Plans

| Issue                        | Response                                                          |
|------------------------------|-------------------------------------------------------------------|
| Server overload              | Enable maintenance mode, scale up, post status to Discord        |
| Critical bug on launch       | Enable maintenance mode, hotfix, post ETA, re-launch             |
| Low player count             | Post in r/gamedev and r/MUD for additional reach                  |
| Negative feedback spike      | Acknowledge publicly, post fix timeline, thank reporters          |
| Database outage              | Restore from daily backup, post update every 15 minutes          |
