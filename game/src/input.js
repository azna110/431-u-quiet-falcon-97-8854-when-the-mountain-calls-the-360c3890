// input.js — one key, one turn. Arrows, WASD and HJKL all move; Enter
// begins the climb; E eats a ration; R starts a new mountain. While a wolf
// bars the trail, A / T / F / R answer the choice instead of moving.

const MOVE_KEYS = {
  ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
  w: 'up', s: 'down', a: 'left', d: 'right',
  W: 'up', S: 'down', A: 'left', D: 'right',
  k: 'up', j: 'down', h: 'left', l: 'right',
  K: 'up', J: 'down', H: 'left', L: 'right',
};

/**
 * Wire the keyboard to `game`, re-drawing with `render` after every key
 * that does anything. Returns a detach function.
 */
export function attachInput(game, render) {
  const onKey = (event) => {
    const key = event.key;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(key)) {
      event.preventDefault();
    }
    if (key === 'Enter' && game.state === 'title') {
      game.state = 'playing';
      game.addLog('You shoulder your pack and step onto the trail.');
      render();
      return;
    }
    if ((key === 'r' || key === 'R') && (game.state === 'won' || game.state === 'dead')) {
      window.location.reload();
      return;
    }
    if (game.state === 'encounter') {
      const choice = { a: 'attack', A: 'attack', t: 'torch', T: 'torch', f: 'feed', F: 'feed', r: 'retreat', R: 'retreat' }[key];
      if (choice) {
        game.resolveEncounter(choice);
        render();
      }
      return;
    }
    if (game.state !== 'playing') return;
    if (key === 'e' || key === 'E' || key === '.') {
      if (key === '.') {
        game.player.turns++;
        game.enemyTurn();
      } else {
        game.eat();
      }
      render();
      return;
    }
    const dir = MOVE_KEYS[key];
    if (dir) {
      game.step(dir);
      render();
    }
  };
  window.addEventListener('keydown', onKey);
  return () => window.removeEventListener('keydown', onKey);
}
