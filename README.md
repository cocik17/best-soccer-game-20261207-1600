[![Golden Boot Cup](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![Rank](https://make.fun/badge/best-soccer-game-20261207-1600/cocik17/best-soccer-game-20261207-1600/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![Reward](https://make.fun/badge/best-soccer-game-20261207-1600/cocik17/best-soccer-game-20261207-1600/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

# GOLDEN BOOT CUP — the complete soccer game

A complete, original 2D soccer game that runs offline in a desktop browser
from static files. No network requests, no external assets, no build step:
open `game/index.html` and play.

## What is in the game

- **24 fictional clubs** in two divisions — 16 in the Golden Boot League,
  8 in Division 2 — with **384 players** (176 starters + 208 substitutes),
  each rated for pace, passing, shooting, defending and stamina, and
  carrying one or two of **24 traits** (Speedster, Finisher, Playmaker,
  Wall, Clutch, and 19 more).
- **4 modes on one menu:** Quick Match, League Season (16 clubs, 30 rounds,
  240 matches a season), Cup Tournament (knockout, extra time and
  penalties), and Career (5 seasons with promotion/relegation and transfers
  between seasons).
- **A full match engine:** kickoff, ground passes and through balls,
  shooting with power and placement, pressing, tackling, stamina drain and
  substitutions, injuries, offsides, corners, throw-ins, goal kicks, fouls
  and cards, a 90-minute clock with stoppage time, extra time and a
  penalty shootout, a scoreboard, and a match-events log.
- **8 formations** (4-4-2, 4-3-3, 3-5-2, 4-2-3-1, 5-3-2, 3-4-3, 4-1-4-1,
  5-4-1) with pressing, tempo and mentality sliders on the tactics screen.
- **League table, top scorers and season stats**, and a cup-final win
  screen with the trophy and a full results breakdown.
- **Feel:** a pass that travels, a shot that rises, a keeper that dives,
  and a crowd that jumps and cheers when the ball crosses the line.
- **240+ match events** across a season: goals, cards, substitutions,
  injuries, corners, saves and penalties.

## How to play

Serve `game/` and open it, or just run the included server:

```sh
node serve.ts
# then open http://localhost:8080
```

- **Move:** Arrow keys or WASD. **Sprint:** Shift (drains stamina).
- **Pass:** X (ground pass) or C (through ball). **Shoot:** Z or Space.
- **Mouse:** click a teammate to pass to them, click inside the goal
  mouth to shoot at that spot.
- **Menu:** 1 Quick Match, 2 League, 3 Cup, 4 Career, T Tactics,
  L League table. On the tactics screen, keys 1–8 pick a formation
  and the arrow keys move the sliders.

## Staged screenshots

The four screenshots are deterministic renders of the game's own code,
each playing the real rules forward from a fixed seed:

| Shot | Scene |
| --- | --- |
| `1-play.jpg` | `?shot=play` — live match at the goal moment |
| `2-tactics.jpg` | `?shot=tactics` — formation and tactics board |
| `3-table.jpg` | `?shot=table` — league table and top scorers |
| `4-win.jpg` | `?shot=win` — cup-final win screen with the trophy |

## Handing the entry in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` to the output directory and
writes `dossier.json` with the vendored make.fun library
(`vendor/makefun-game.ts`). Running it twice writes identical bytes.

## Layout

```
game/
  index.html            the page that loads the game
  src/
    main.js             state machine, frame loop, mouse on the pitch
    config.js           clubs, formations, traits, name pools
    teams.js            formations on the pitch, simulated results
    players.js          squads: ratings, traits, starters and subs
    match.js            the match engine
    tactics.js          formations, pressing, tempo, mentality
    season.js           league, cup, career, table, top scorers
    render.js           pitch, players, ball, HUD and every screen
    input.js            keyboard and mouse
    shots.js            the four staged screenshot scenes
    audio.js            WebAudio whistle, kick and crowd cheer
    random.js           the seeded RNG
```

All clubs, players and names are invented for this game. Nothing is
copied from any real club, league, player or commercial game.
