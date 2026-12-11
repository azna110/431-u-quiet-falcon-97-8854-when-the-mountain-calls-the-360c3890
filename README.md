# When the Mountain Calls — an ASCII Roguelike

[![make.fun](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/competitions/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/azna110/431-u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/rank.svg)](https://make.fun/competitions/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/azna110/431-u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/reward.svg)](https://make.fun/competitions/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

An original desktop browser roguelike drawn in ASCII, built for the
[When the Mountain Calls](https://make.fun/competitions/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
bounty on make.fun. One `@` adventurer crosses a seeded mountain pass of
nine connected regions, one keyboard turn at a time.

## The climb

Each seed sets exactly one quest — recover the Sun Relic, break the Summit
Curse, or drive out the Mountain Beast — and one true clue that points the
way. The gear you find gates the danger: a **torch** turns wolves, a
**rope** crosses the chasm, **crampons** hold the ice, and the **climbing
axe** bites the beast. An ordinary encounter is a real choice: when a grey
wolf bars the trail, attack, brandish the torch, feed it a ration, or give
ground — each ending differently.

Finish the quest and the pass changes behind you: rockfall seals the old
trail and a goat trail opens to the west. Death ends the run, and the run
reports its outcome.

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

Move with arrows, WASD or HJKL. `.` waits a turn, `E` eats a ration,
`R` starts a new mountain. `?seed=42` picks a mountain;
`?shot=start|play|return|end&seed=42` shows a pictured moment of a run.

## Layout

- `game/index.html` — the page; `game/src/` holds the game, one job per file:
  `world.js` builds the seeded mountain, `game.js` runs the turns,
  `render.js` draws the ASCII, `input.js` reads the keyboard,
  `random.js` is the seeded chance, `shots.js` sets up the screenshots.
- `screenshots/` — four real renders of the game's own code.
- `main.ts` — the entrypoint: copies `game/` + `screenshots/` to `/output`
  and writes `dossier.json` with the kit's library.
- `serve.ts` — a tiny static server for local play.

Art is original ASCII, drawn in code. No external assets, no network.
