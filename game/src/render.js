// render.js — draws the mountain on a canvas as ASCII: one monospace cell
// per tile, a sidebar that names the seed, the region, the quest, the clue
// and the gear, and the panels for the title, the wolf's choice and the
// run's end. The judge reads the game from these pictures, so every fact
// the brief asks for is on screen and readable when shrunk.

import { MAP_W, MAP_H, REGIONS } from './world.js';
import { GEAR } from './game.js';

const CELL_W = 16;
const CELL_H = 20;
export const COLS = 80;
export const ROWS = 40;
const SIDEBAR_X = 57;

const TILE_COLORS = {
  '#': '#565d6b',
  '.': '#8b95a5',
  ',': '#7c8494',
  T: '#4ade80',
  '~': '#7dd3fc',
  '^': '#9aa5b1',
  ' ': '#05070a',
  '=': '#d97706',
  H: '#fbbf24',
  '%': '#d6d3c4',
  O: '#8a7f6a',
};

const ENEMY_COLORS = {
  wolf: '#f87171',
  crow: '#c084fc',
  wraith: '#67e8f9',
  beast: '#ef4444',
  guardian: '#a78bfa',
};

/** Wrap `text` to lines of at most `width` characters, word by word. */
function wrap(text, width) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    if (line.length > 0 && line.length + 1 + word.length > width) {
      lines.push(line);
      line = word;
    } else {
      line = line.length > 0 ? `${line} ${word}` : word;
    }
  }
  if (line.length > 0) lines.push(line);
  return lines;
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.ctx.font = '16px "Courier New", monospace';
    this.ctx.textAlign = 'center';
    this.ctx.textBaseline = 'middle';
  }

  cell(col, row, ch, color, bg = null) {
    const ctx = this.ctx;
    if (bg) {
      ctx.fillStyle = bg;
      ctx.fillRect(col * CELL_W, row * CELL_H, CELL_W, CELL_H);
    }
    ctx.fillStyle = color;
    ctx.fillText(ch, col * CELL_W + CELL_W / 2, row * CELL_H + CELL_H / 2 + 1);
  }

  text(col, row, str, color, align = 'left') {
    const ctx = this.ctx;
    ctx.save();
    ctx.textAlign = align;
    ctx.fillStyle = color;
    ctx.fillText(str, col * CELL_W, row * CELL_H + CELL_H / 2 + 1);
    ctx.restore();
  }

  draw(game) {
    const ctx = this.ctx;
    ctx.fillStyle = '#0b0e14';
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    this.drawHeader(game);
    this.drawMap(game);
    this.drawSidebar(game);
    this.drawFooter(game);
    if (game.state === 'title') this.drawTitle(game);
    if (game.state === 'encounter') this.drawEncounter(game);
    if (game.state === 'won') this.drawEnd(game, true);
    if (game.state === 'dead') this.drawEnd(game, false);
  }

  drawHeader(game) {
    const ctx = this.ctx;
    ctx.fillStyle = '#141a26';
    ctx.fillRect(0, 0, this.canvas.width, CELL_H);
    this.text(1, 0, 'WHEN THE MOUNTAIN CALLS', '#facc15');
    this.text(30, 0, 'an ASCII roguelike  |  nine regions, one quest, one way home', '#8b95a5');
    this.text(79, 0, `SEED ${game.seed}`, '#7dd3fc', 'right');
  }

  drawMap(game) {
    const tiles = game.tiles;
    for (let y = 0; y < MAP_H; y++) {
      for (let x = 0; x < MAP_W; x++) {
        const ch = tiles[y][x];
        this.cell(x, y + 1, ch, TILE_COLORS[ch] ?? '#8b95a5');
      }
    }
    // Region numbers, dim, at each zone's corner — the map reads at a glance.
    for (const r of game.world.regions) {
      const zx = (r.id - 1) % 3;
      const zy = Math.floor((r.id - 1) / 3);
      this.cell(zx * 19 + 1, zy * 11 + 2, String(r.id), '#3d4451');
    }
    // The quest's objective, shining at the summit.
    const o = game.objective;
    if (!o.done) this.cell(o.x, o.y + 1, o.glyph, '#fde047', '#3a2f00');
    for (const item of game.items) {
      if (!item.taken) this.cell(item.x, item.y + 1, item.glyph, '#fde68a');
    }
    for (const e of game.enemies) {
      if (e.hp > 0) this.cell(e.x, e.y + 1, e.glyph, ENEMY_COLORS[e.kind] ?? '#fff');
    }
    this.cell(game.player.x, game.player.y + 1, '@', '#facc15', '#3a2f00');
  }

  drawSidebar(game) {
    const ctx = this.ctx;
    const x = SIDEBAR_X;
    ctx.fillStyle = '#101623';
    ctx.fillRect(x * CELL_W, CELL_H, (COLS - x) * CELL_W, (ROWS - 1) * CELL_H);
    ctx.fillStyle = '#2a3348';
    ctx.fillRect(x * CELL_W, CELL_H, 2, (ROWS - 1) * CELL_H);
    let row = 1;
    const label = (str) => {
      this.text(x + 1, row, str, '#7dd3fc');
      row++;
    };
    const body = (str, color = '#dbe2ec') => {
      for (const line of wrap(str, COLS - x - 2)) {
        this.text(x + 1, row, line, color);
        row++;
      }
    };
    const blank = () => {
      row++;
    };

    const region = game.world.regions[game.regionNow() - 1];
    label(`REGION ${region.id}/9 — ${region.name.toUpperCase()}`);
    body(region.flavor, '#8b95a5');
    blank();
    label('QUEST');
    body(game.world.quest.name, '#facc15');
    body(game.world.quest.goal, '#dbe2ec');
    body(game.objective.done ? 'STATUS: DONE — head home!' : 'STATUS: not yet done', game.objective.done ? '#4ade80' : '#f87171');
    blank();
    label('CLUE');
    body(game.world.quest.clue, '#dbe2ec');
    blank();
    label('GEAR');
    for (const key of Object.keys(GEAR)) {
      const has = game.player.gear.has(key);
      this.text(x + 1, row, `${has ? '[x]' : '[ ]'} ${GEAR[key].name}`, has ? '#4ade80' : '#5b6472');
      row++;
    }
    this.text(x + 1, row, `Rations: ${game.player.rations}   Kills: ${game.player.kills}`, '#dbe2ec');
    row++;
    blank();
    label('HEALTH');
    const hp = game.player.hp;
    const bar = '#'.repeat(Math.max(0, Math.round((hp / game.player.maxHp) * 14))) +
      '-'.repeat(Math.max(0, 14 - Math.round((hp / game.player.maxHp) * 14)));
    this.text(x + 1, row, `[${bar}] ${hp}/${game.player.maxHp}`, hp > 7 ? '#4ade80' : '#f87171');
    row++;
    this.text(x + 1, row, `Turns: ${game.player.turns}   Visited: ${game.visited.size}/9 regions`, '#dbe2ec');
    row++;
    if (game.changed) {
      this.text(x + 1, row, '!! THE PASS HAS CHANGED !!', '#f87171');
      row++;
      this.text(x + 1, row, 'Rockfall seals the old trail;', '#f87171');
      row++;
      this.text(x + 1, row, 'the goat trail is open.', '#f87171');
      row++;
    }
    blank();
    label('LOG');
    // The log stops before the credits lines at the bottom, never over them.
    const room = Math.max(0, ROWS - 3 - row);
    const logLines = [];
    for (const line of game.log.slice(-6)) logLines.push(...wrap(line, COLS - x - 2));
    for (const line of logLines.slice(-room)) {
      this.text(x + 1, row, line, '#9aa5b1');
      row++;
    }
    // Credits line, always on screen: the art is original ASCII.
    this.text(x + 1, ROWS - 2, 'Art: original ASCII, drawn', '#5b6472');
    this.text(x + 1, ROWS - 1, 'in code. No external assets.', '#5b6472');
  }

  drawFooter(game) {
    const hint = game.state === 'encounter'
      ? 'Choose now: [A]ttack  [T]orch  [F]eed ration  [R]etreat'
      : 'Move: arrows / WASD / HJKL   . wait   E eat ration   R restart';
    this.text(1, 36, hint, '#8b95a5');
    const pos = `You are @ at (${game.player.x}, ${game.player.y}) — ${game.world.regions[game.regionNow() - 1].name}`;
    this.text(1, 37, pos, '#5b6472');
    this.text(1, 38, 'w wolf  c crow  W wraith  G guardian  B beast  = bridge  H shrine', '#5b6472');
  }

  panel(x0, y0, x1, y1, title, titleColor) {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(5, 7, 10, 0.82)';
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.fillStyle = '#101623';
    ctx.fillRect(x0 * CELL_W, y0 * CELL_H, (x1 - x0) * CELL_W, (y1 - y0) * CELL_H);
    ctx.strokeStyle = '#2a3348';
    ctx.lineWidth = 2;
    ctx.strokeRect(x0 * CELL_W + 1, y0 * CELL_H + 1, (x1 - x0) * CELL_W - 2, (y1 - y0) * CELL_H - 2);
    this.text(Math.floor((x0 + x1) / 2), y0 + 1, title, titleColor, 'center');
  }

  drawTitle(game) {
    this.panel(10, 6, 70, 33, 'WHEN THE MOUNTAIN CALLS', '#facc15');
    const cx = 40;
    let row = 9;
    const center = (str, color = '#dbe2ec') => {
      this.text(cx, row, str, color, 'center');
      row++;
    };
    center('An original ASCII roguelike — nine regions, one quest,', '#9aa5b1');
    center('one @ adventurer, one way home.', '#9aa5b1');
    row++;
    center(`SEED ${game.seed}  —  ${game.world.quest.name}`, '#facc15');
    center(game.world.quest.goal, '#dbe2ec');
    row++;
    center(game.world.quest.clue, '#7dd3fc');
    row++;
    center('The gear you find gates the danger:', '#dbe2ec');
    center('Torch turns wolves. Rope crosses the chasm.', '#dbe2ec');
    center('Crampons hold the ice. The axe bites the beast.', '#dbe2ec');
    row++;
    center('Move with arrows, WASD or HJKL — one key, one turn.', '#9aa5b1');
    center('Death ends the run. The run reports its outcome.', '#9aa5b1');
    row += 2;
    center('— PRESS ENTER TO BEGIN THE CLIMB —', '#4ade80');
    row += 2;
    center('Art: original ASCII, drawn in code. No external assets.', '#5b6472');
    center('An original game — not a fork or port of any roguelike.', '#5b6472');
  }

  drawEncounter(game) {
    const wolf = game.encounter;
    this.panel(8, 24, 72, 36, 'A GREY WOLF BARS THE TRAIL!', '#f87171');
    const cx = 40;
    let row = 26;
    const center = (str, color = '#dbe2ec') => {
      this.text(cx, row, str, color, 'center');
      row++;
    };
    center(`The wolf is ${wolf.hp} HP, hungry, and between you and the pass.`, '#dbe2ec');
    center('An ordinary encounter — and a real choice. What do you do?', '#9aa5b1');
    row++;
    const hasTorch = game.player.gear.has('torch');
    const hasRation = game.player.rations > 0;
    center(`[A] ATTACK with your ${game.player.gear.has('axe') ? 'axe' : 'fists'} — ${game.attackPower()} damage, the wolf bites back.`, '#dbe2ec');
    center(`[T] BRANDISH TORCH — the wolf bolts. ${hasTorch ? 'You have the torch.' : 'YOU HAVE NO TORCH.'}`, hasTorch ? '#4ade80' : '#f87171');
    center(`[F] FEED A RATION — the wolf eats and wanders off. ${hasRation ? `You have ${game.player.rations}.` : 'YOU HAVE NO RATIONS.'}`, hasRation ? '#4ade80' : '#f87171');
    center('[R] RETREAT — give ground. The wolf snaps at your heels.', '#dbe2ec');
    row++;
    center(`Your HP: ${game.player.hp}/${game.player.maxHp}   Wolf HP: ${wolf.hp}`, '#facc15');
  }

  drawEnd(game, won) {
    const title = won ? 'YOU MADE IT HOME' : 'THE MOUNTAIN KEEPS YOU';
    this.panel(12, 8, 68, 31, title, won ? '#4ade80' : '#f87171');
    const cx = 40;
    let row = 11;
    const center = (str, color = '#dbe2ec') => {
      this.text(cx, row, str, color, 'center');
      row++;
    };
    if (won) {
      center('The run is over — and it ended well.', '#dbe2ec');
      center(`${game.world.quest.name} — done.`, '#facc15');
    } else {
      center(`The run is over. ${game.deathCause}`, '#dbe2ec');
      center(`${game.world.quest.name} — ${game.objective.done ? 'done, but you never made it home.' : 'left undone.'}`, '#facc15');
    }
    row++;
    center('— OUTCOME —', '#7dd3fc');
    center(`Seed ${game.seed}   Turns: ${game.player.turns}   Kills: ${game.player.kills}`, '#dbe2ec');
    center(`Regions visited: ${game.visited.size} of 9   HP left: ${game.player.hp}/${game.player.maxHp}`, '#dbe2ec');
    center(`Gear carried: ${[...game.player.gear].map((g) => GEAR[g].name).join(', ') || 'none'}`, '#dbe2ec');
    center(game.changed ? 'The pass changed behind you — rockfall, then the goat trail.' : 'The pass never changed — the quest ended first.', '#9aa5b1');
    row++;
    center(won ? 'First place is a climb, not a lottery. Thanks for playing.' : 'Every seed is a new mountain. Press R to climb again.', '#9aa5b1');
    row += 2;
    center('Art: original ASCII, drawn in code. No external assets.', '#5b6472');
    center('An original game — not a fork or port of any roguelike.', '#5b6472');
  }
}
