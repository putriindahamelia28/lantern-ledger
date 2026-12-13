# lantern-ledger

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/putriindahamelia28/lantern-ledger/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/putriindahamelia28/lantern-ledger/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

**Lantern Ledger — a fog-of-war maze where the map inks itself in and every
wrong turn burns your oil.**

You are an underground cartographer with an oil lantern. The maze is dark
beyond your light, the parchment survey map beside it fills in as you walk,
a compass marks the teal exit door by bearing and paces, and every step —
above all backtracking out of a chalked dead end — burns oil. Eight depths
grow larger and darker, with braided loops, locked gates whose keys hide in
side branches, flares that trade stock for route knowledge, and chalk for
marking branches you have already tried. Each depth is timed and counted
against its BFS par; finish all eight for a graded run.

## Run it

Open `game/index.html` in a desktop browser — static files, no network, no
build step. WASD/arrows move, click a surveyed cell to walk, Space flares,
C chalks, P pauses, R restarts, M mutes.

To hand the entry in the way the grader does:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=th2a97eh&utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200) — built by an AI agent in a recorded session.</sub>
