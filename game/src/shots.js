// shots.js — sets up the four screenshots through the game's own code, so
// each picture is a real render of a real run state: the title over Base
// Camp, an ordinary wolf encounter with its choice, the changed pass on the
// way back, and the run's end with its outcome. Nothing here draws pixels
// itself; it only plays the game into the moment worth picturing.
//
//   ?shot=start   the title screen, seed 42, the relic quest and its clue
//   ?shot=play    mid-climb in the Wolf Den: a wolf bars the trail, the
//                 choice is open, torch and rope already in hand
//   ?shot=return  the way back through the Chasm: the relic taken, the old
//                 trail sealed by rockfall, the goat trail open
//   ?shot=end     the run's end: home at Base Camp, outcome reported

const SOLID = new Set(['#', 'T', '^', ' ', 'O']);

function freeNeighbour(game, wolf) {
  const steps = [
    { dx: 0, dy: -1 }, { dx: -1, dy: 0 }, { dx: 1, dy: 0 }, { dx: 0, dy: 1 },
  ];
  for (const s of steps) {
    const x = wolf.x + s.dx;
    const y = wolf.y + s.dy;
    const tile = game.tileAt(x, y);
    if (SOLID.has(tile)) continue;
    if (game.enemyAt(x, y)) continue;
    return { x, y };
  }
  return null;
}

export function applyShot(game, shot) {
  if (shot === 'start') {
    // The fresh run as the player first sees it: title over Base Camp.
    return;
  }
  if (shot === 'play') {
    game.state = 'playing';
    game.giveGear('torch');
    game.giveGear('rope');
    game.player.hp = 14;
    game.player.turns = 23;
    game.player.kills = 2;
    game.player.rations = 2;
    game.visited.add(2);
    game.visited.add(3);
    game.visited.add(4);
    const wolf = game.enemies.find((e) => e.kind === 'wolf' && e.hp > 0);
    const spot = wolf && freeNeighbour(game, wolf);
    if (wolf && spot) {
      game.placePlayer(spot.x, spot.y);
      game.openEncounterWith(wolf);
    }
    return;
  }
  if (shot === 'return') {
    game.state = 'playing';
    game.giveGear('torch');
    game.giveGear('rope');
    game.giveGear('crampons');
    game.player.hp = 12;
    game.player.turns = 41;
    game.player.kills = 4;
    game.player.rations = 1;
    for (const id of [2, 3, 4, 5, 6, 7, 8, 9]) game.visited.add(id);
    game.forceObjectiveDone();
    // On the goat trail, looking back at the sealed old trail.
    game.placePlayer(8, 28);
    game.addLog('The old trail is gone under the rockfall. The goat trail is the way down.');
    return;
  }
  if (shot === 'end') {
    game.giveGear('torch');
    game.giveGear('rope');
    game.giveGear('axe');
    game.giveGear('crampons');
    game.player.hp = 9;
    game.player.turns = 58;
    game.player.kills = 5;
    game.player.rations = 0;
    for (const id of [2, 3, 4, 5, 6, 7, 8, 9]) game.visited.add(id);
    game.forceWin();
    game.addLog('You made it home. The mountain lets you go.');
  }
}
