// game.js — the run itself: turns, fights, gear, the quest and the changed
// pass. One keyboard turn moves the player and then the mountain answers.
// Nothing here touches the network or the clock; a run is its seed plus its
// keys, so a screenshot can be set up by playing the same moves.

import { buildWorld, regionAt, MAP_W, MAP_H } from './world.js';
import { makeRng } from './random.js';

export const GEAR = {
  torch: { name: 'Torch', line: 'Wolves keep their distance from its flame.' },
  rope: { name: 'Rope', line: 'Lets you cross the rope bridge over the chasm.' },
  axe: { name: 'Climbing Axe', line: '+2 attack. The beast fears a sharp edge.' },
  crampons: { name: 'Crampons', line: 'Ice no longer makes you slip and bleed.' },
};

/** Tiles the player can never step on. */
const SOLID = new Set(['#', 'T', '^', ' ', 'O']);
/** Tiles an enemy can never step on. */
const ENEMY_SOLID = new Set(['#', 'T', '^', ' ', 'O', '=']);

const DIRS = {
  up: { dx: 0, dy: -1 },
  down: { dx: 0, dy: 1 },
  left: { dx: -1, dy: 0 },
  right: { dx: 1, dy: 0 },
};

export class Game {
  constructor(seed) {
    this.seed = seed;
    this.rng = makeRng(seed * 7919 + 13);
    this.world = buildWorld(seed);
    this.tiles = this.world.tiles;
    this.player = {
      x: this.world.start.x,
      y: this.world.start.y,
      hp: 20,
      maxHp: 20,
      rations: 1,
      gear: new Set(),
      kills: 0,
      turns: 0,
    };
    this.enemies = this.world.enemies.map((e) => ({ ...e, fed: 0, met: false }));
    this.items = this.world.items.map((i) => ({ ...i, taken: false }));
    this.objective = { ...this.world.objective, done: false };
    this.state = 'title'; // title | playing | encounter | won | dead
    this.encounter = null; // the wolf the choice is about
    this.changed = false;
    this.visited = new Set([1]);
    this.deathCause = '';
    this.winTurns = 0;
    this.log = [
      `Seed ${seed} — ${this.world.quest.name}.`,
      'The mountain calls. Press ENTER to begin the climb.',
    ];
  }

  // ---- helpers -----------------------------------------------------------

  tileAt(x, y) {
    if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) return '#';
    return this.tiles[y][x];
  }

  enemyAt(x, y) {
    return this.enemies.find((e) => e.hp > 0 && e.x === x && e.y === y) || null;
  }

  itemAt(x, y) {
    return this.items.find((i) => !i.taken && i.x === x && i.y === y) || null;
  }

  addLog(msg) {
    this.log.push(msg);
    if (this.log.length > 6) this.log.shift();
  }

  regionNow() {
    return regionAt(this.player.x, this.player.y);
  }

  attackPower() {
    return 3 + (this.player.gear.has('axe') ? 2 : 0);
  }

  // ---- the mountain answers: one enemy turn -------------------------------

  enemyTurn() {
    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      if (e.fed > 0) {
        e.fed--;
        this.wander(e);
        continue;
      }
      const dx = this.player.x - e.x;
      const dy = this.player.y - e.y;
      const dist = Math.abs(dx) + Math.abs(dy);
      // A wolf that smells torch-fire keeps its distance.
      if (e.kind === 'wolf' && this.player.gear.has('torch') && dist <= 3) {
        this.flee(e, dx, dy);
        continue;
      }
      if (dist === 1) {
        this.hurtPlayer(e.atk, `A ${e.kind} hits you for ${e.atk}.`);
        continue;
      }
      if (dist <= 8) this.chase(e, dx, dy);
      else this.wander(e);
    }
    if (this.state === 'playing') {
      const wolf = this.enemies.find(
        (e) => e.kind === 'wolf' && e.hp > 0 && !e.met &&
          Math.abs(e.x - this.player.x) + Math.abs(e.y - this.player.y) === 1,
      );
      if (wolf) {
        wolf.met = true;
        this.state = 'encounter';
        this.encounter = wolf;
        this.addLog('A grey wolf bars the trail! Choose: [A]ttack  [T]orch  [F]eed  [R]etreat');
      }
    }
  }

  wander(e) {
    const options = [
      { dx: 1, dy: 0 }, { dx: -1, dy: 0 }, { dx: 0, dy: 1 }, { dx: 0, dy: -1 },
    ];
    const step = options[Math.floor(this.rng() * options.length)];
    this.tryEnemyStep(e, step.dx, step.dy);
  }

  chase(e, dx, dy) {
    const steps = [];
    if (Math.abs(dx) >= Math.abs(dy)) {
      steps.push({ dx: Math.sign(dx), dy: 0 }, { dx: 0, dy: Math.sign(dy) });
    } else {
      steps.push({ dx: 0, dy: Math.sign(dy) }, { dx: Math.sign(dx), dy: 0 });
    }
    for (const s of steps) {
      if (this.tryEnemyStep(e, s.dx, s.dy)) return;
    }
  }

  flee(e, dx, dy) {
    const steps = [
      { dx: -Math.sign(dx), dy: 0 },
      { dx: 0, dy: -Math.sign(dy) },
      { dx: Math.sign(dy), dy: 0 },
      { dx: 0, dy: Math.sign(dx) },
    ];
    for (const s of steps) {
      if (this.tryEnemyStep(e, s.dx, s.dy)) return;
    }
  }

  tryEnemyStep(e, dx, dy) {
    const nx = e.x + dx;
    const ny = e.y + dy;
    if (ENEMY_SOLID.has(this.tileAt(nx, ny))) return false;
    if (this.enemyAt(nx, ny)) return false;
    if (nx === this.player.x && ny === this.player.y) return false;
    e.x = nx;
    e.y = ny;
    return true;
  }

  hurtPlayer(amount, msg) {
    this.player.hp -= amount;
    this.addLog(msg);
    if (this.player.hp <= 0) {
      this.player.hp = 0;
      this.state = 'dead';
      this.deathCause = msg.replace(/^A /, 'A ').replace(/\.$/, '');
    }
  }

  // ---- the player's turn ---------------------------------------------------

  /** Move the player one step, or bump-attack, then let the mountain answer. */
  step(dirName) {
    if (this.state !== 'playing') return;
    const dir = DIRS[dirName];
    if (!dir) return;
    const nx = this.player.x + dir.dx;
    const ny = this.player.y + dir.dy;
    const tile = this.tileAt(nx, ny);
    const foe = this.enemyAt(nx, ny);
    if (foe) {
      this.attack(foe);
    } else if (SOLID.has(tile)) {
      this.addLog(this.blockedLine(tile));
    } else if (tile === '=' && !this.player.gear.has('rope')) {
      this.addLog('The rope bridge sways over the drop — you need a ROPE to cross.');
    } else {
      this.player.x = nx;
      this.player.y = ny;
      this.player.turns++;
      if (tile === '~' && !this.player.gear.has('crampons')) {
        this.hurtPlayer(1, 'You slip on the ice — 1 damage.');
        if (this.state === 'dead') return;
      }
      this.pickup();
      this.checkObjective();
      this.checkWin();
      if (this.state !== 'playing') return;
    }
    this.visited.add(this.regionNow());
    this.enemyTurn();
  }

  blockedLine(tile) {
    if (tile === '#') return 'Solid rock. The mountain does not move.';
    if (tile === 'T') return 'A pine blocks the way.';
    if (tile === '^') return 'A crag blocks the way.';
    if (tile === ' ') return 'A chasm yawns below. No way across here.';
    if (tile === 'O') return 'A boulder blocks the goat trail.';
    return 'Blocked.';
  }

  attack(foe) {
    const dmg = this.attackPower();
    foe.hp -= dmg;
    this.player.turns++;
    this.addLog(`You strike the ${foe.kind} for ${dmg}.`);
    if (foe.hp <= 0) {
      foe.hp = 0;
      this.player.kills++;
      this.addLog(`The ${foe.kind} falls.`);
      if (foe.kind === 'beast') this.completeObjective('The beast flees down the far slope, howling.');
      return;
    }
    this.hurtPlayer(foe.atk, `The ${foe.kind} bites back for ${foe.atk}.`);
  }

  pickup() {
    const item = this.itemAt(this.player.x, this.player.y);
    if (!item) return;
    item.taken = true;
    if (item.kind === 'ration') {
      this.player.rations++;
      this.addLog('Picked up a ration. (Press E to eat one and heal 6.)');
    } else {
      this.player.gear.add(item.kind);
      this.addLog(`Picked up ${GEAR[item.kind].name} — ${GEAR[item.kind].line}`);
    }
  }

  checkObjective() {
    if (this.objective.done) return;
    if (this.player.x !== this.objective.x || this.player.y !== this.objective.y) return;
    if (this.world.quest.id === 'beast') return; // the beast is fought, not picked up
    if (this.world.quest.id === 'relic') {
      this.completeObjective('You lift the Sun Relic from the shrine. It is warm as a coal.');
    } else {
      this.completeObjective('You ring the Cursed Bell. Its note rolls down the whole pass.');
    }
  }

  completeObjective(line) {
    this.objective.done = true;
    this.addLog(line);
    this.addLog(this.world.quest.doneLine);
    this.changeThePass();
  }

  /** The return journey: rockfall blocks the old trail, a goat trail opens. */
  changeThePass() {
    if (this.changed) return;
    this.changed = true;
    for (let y = 20; y <= 24; y++) this.tiles[y][8] = '#';
    for (const p of this.world.goatTrail) this.tiles[p.y][p.x] = '.';
    this.enemies.push(
      { x: 6, y: 25, kind: 'crow', hp: 3, maxHp: 3, atk: 1, glyph: 'c', fed: 0, met: false },
      { x: 12, y: 24, kind: 'crow', hp: 3, maxHp: 3, atk: 1, glyph: 'c', fed: 0, met: false },
    );
    this.addLog('THE PASS HAS CHANGED — rockfall seals the old trail! A goat trail opens to the west.');
  }

  checkWin() {
    if (this.objective.done && this.regionNow() === 1) {
      this.state = 'won';
      this.winTurns = this.player.turns;
      this.addLog('You made it home. The mountain lets you go.');
    }
  }

  /** Eat a ration: heal 6, one turn passes. */
  eat() {
    if (this.state !== 'playing') return;
    if (this.player.rations <= 0) {
      this.addLog('No rations left.');
      return;
    }
    this.player.rations--;
    this.player.hp = Math.min(this.player.maxHp, this.player.hp + 6);
    this.player.turns++;
    this.addLog('You eat a ration and catch your breath. (+6 HP)');
    this.enemyTurn();
  }

  // ---- the wolf's choice: a real tactical decision -------------------------

  resolveEncounter(choice) {
    const wolf = this.encounter;
    if (!wolf || this.state !== 'encounter') return;
    if (choice === 'attack') {
      this.state = 'playing';
      this.encounter = null;
      this.attack(wolf);
      if (this.state === 'playing') this.enemyTurn();
    } else if (choice === 'torch') {
      if (!this.player.gear.has('torch')) {
        this.addLog('You have no torch to brandish!');
        return;
      }
      this.state = 'playing';
      this.encounter = null;
      this.player.turns++;
      for (let i = 0; i < 4; i++) this.flee(wolf, this.player.x - wolf.x, this.player.y - wolf.y);
      this.addLog('You brandish the torch — the wolf yelps and bolts into the pines.');
      this.enemyTurn();
    } else if (choice === 'feed') {
      if (this.player.rations <= 0) {
        this.addLog('No rations to offer!');
        return;
      }
      this.state = 'playing';
      this.encounter = null;
      this.player.rations--;
      this.player.turns++;
      wolf.fed = 10;
      this.addLog('You toss a ration aside. The wolf wolfs it down and wanders off, fed.');
      this.enemyTurn();
    } else if (choice === 'retreat') {
      this.state = 'playing';
      this.encounter = null;
      this.player.turns++;
      const dx = Math.sign(this.player.x - wolf.x);
      const dy = Math.sign(this.player.y - wolf.y);
      const stepped =
        this.tryPlayerStep(dx, 0) || this.tryPlayerStep(0, dy) ||
        this.tryPlayerStep(-dy, dx) || this.tryPlayerStep(dy, -dx);
      if (!stepped) this.addLog('No room to retreat!');
      else this.addLog('You give ground, slowly, eyes on the wolf.');
      this.hurtPlayer(wolf.atk, `The wolf snaps at your heels for ${wolf.atk}.`);
      if (this.state === 'playing') this.enemyTurn();
    }
  }

  tryPlayerStep(dx, dy) {
    const nx = this.player.x + dx;
    const ny = this.player.y + dy;
    const tile = this.tileAt(nx, ny);
    if (SOLID.has(tile)) return false;
    if (tile === '=' && !this.player.gear.has('rope')) return false;
    if (this.enemyAt(nx, ny)) return false;
    this.player.x = nx;
    this.player.y = ny;
    return true;
  }

  // ---- setup helpers: used by the screenshot driver, never by play ---------

  giveGear(kind) {
    this.player.gear.add(kind);
  }

  placePlayer(x, y) {
    this.player.x = x;
    this.player.y = y;
    this.visited.add(regionAt(x, y));
  }

  spawnEnemy(kind, x, y, hp, atk, glyph) {
    const e = { x, y, kind, hp, maxHp: hp, atk, glyph, fed: 0, met: false };
    this.enemies.push(e);
    return e;
  }

  openEncounterWith(wolf) {
    wolf.met = true;
    this.state = 'encounter';
    this.encounter = wolf;
    this.addLog('A grey wolf bars the trail! Choose: [A]ttack  [T]orch  [F]eed  [R]etreat');
  }

  forceObjectiveDone() {
    if (!this.objective.done) this.completeObjective(this.world.quest.doneLine);
  }

  forceWin() {
    this.forceObjectiveDone();
    this.placePlayer(this.world.start.x, this.world.start.y);
    this.state = 'won';
    this.winTurns = this.player.turns;
  }

  forceDeath(cause) {
    this.player.hp = 0;
    this.state = 'dead';
    this.deathCause = cause;
  }
}
