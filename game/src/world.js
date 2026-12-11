// world.js — builds the seeded mountain: nine connected regions, one quest,
// one true clue, and the gear the pass hides. The same seed always builds the
// same mountain, so a run can be talked about by its seed alone.
//
// Map legend (every glyph is plain ASCII):
//   # rock wall    . trail/ground   , scree        T pine (blocks)
//   ~ ice          ^ crag (blocks)  ' ' chasm void  = rope bridge
//   H shrine       % old bones      O boulder (blocks the goat trail)

import { int, makeRng, pick, shuffled } from './random.js';

export const MAP_W = 56;
export const MAP_H = 34;

export const QUESTS = [
  {
    id: 'relic',
    name: 'Recover the Sun Relic',
    short: 'RELIC',
    goal: 'Carry the Sun Relic back to Base Camp.',
    clue: 'CLUE: "The relic sleeps where the white peak kisses cloud — past the chasm, beyond the ice."',
    objective: 'Sun Relic',
    objectiveGlyph: '*',
    doneLine: 'The Sun Relic is yours. Now get down the mountain alive.',
  },
  {
    id: 'curse',
    name: 'Break the Summit Curse',
    short: 'CURSE',
    goal: 'Ring the Cursed Bell at the summit, then return.',
    clue: 'CLUE: "The bell that cursed the pass hangs where the white peak kisses cloud — past the chasm, beyond the ice."',
    objective: 'Cursed Bell',
    objectiveGlyph: 'B',
    doneLine: 'The bell rings once — the curse breaks. Now get down alive.',
  },
  {
    id: 'beast',
    name: 'Drive Out the Mountain Beast',
    short: 'BEAST',
    goal: 'Drive the beast from the summit, then return.',
    clue: 'CLUE: "The beast dens where the white peak kisses cloud — past the chasm, beyond the ice. Bring the axe."',
    objective: 'Mountain Beast',
    objectiveGlyph: 'B',
    doneLine: 'The beast is driven out. Now get down the mountain alive.',
  },
];

// The nine regions, row by row up the mountain. Each is a zone of the map.
export const REGIONS = [
  { id: 1, name: 'Base Camp', floor: '.', flavor: 'tents and a cold fire' },
  { id: 2, name: 'Pinewood', floor: '.', flavor: 'tall pines, torch country' },
  { id: 3, name: 'Scree Slope', floor: ',', flavor: 'loose stone underfoot' },
  { id: 4, name: 'Wolf Den', floor: '.', flavor: 'bones, and eyes in the dark' },
  { id: 5, name: 'Old Shrine', floor: '.', flavor: 'a weathered shrine' },
  { id: 6, name: 'Ice Falls', floor: '~', flavor: 'frozen water, slick as glass' },
  { id: 7, name: 'Chasm Crossing', floor: '.', flavor: 'a deep cut in the mountain' },
  { id: 8, name: 'High Crags', floor: '.', flavor: 'wind-scoured rock' },
  { id: 9, name: 'Summit Shrine', floor: '.', flavor: 'the white peak' },
];

// Region zones on the map: 3 columns x 3 rows. Column x starts at 0, 19, 38;
// row y starts at 0, 11, 22. Each zone is 18 wide and 11 tall.
function zoneOf(regionId) {
  const i = regionId - 1;
  const col = i % 3;
  const row = Math.floor(i / 3);
  return { x0: col * 19, y0: row * 11, x1: col * 19 + 17, y1: row * 11 + 10 };
}

function centerOf(regionId) {
  const z = zoneOf(regionId);
  return { x: Math.floor((z.x0 + z.x1) / 2), y: Math.floor((z.y0 + z.y1) / 2) };
}

/** A blank mountain: solid rock everywhere, carved open by the builder. */
function blankMap() {
  const tiles = [];
  for (let y = 0; y < MAP_H; y++) tiles.push(new Array(MAP_W).fill('#'));
  return tiles;
}

function carveRoom(tiles, zone, floor) {
  for (let y = zone.y0 + 1; y <= zone.y1 - 1; y++) {
    for (let x = zone.x0 + 1; x <= zone.x1 - 1; x++) tiles[y][x] = floor;
  }
}

function carveCorridor(tiles, ax, ay, bx, by) {
  let x = ax;
  let y = ay;
  while (x !== bx) {
    tiles[y][x] = '.';
    x += Math.sign(bx - x);
  }
  while (y !== by) {
    tiles[y][x] = '.';
    y += Math.sign(by - y);
  }
  tiles[by][bx] = '.';
}

function randomFloorTile(rng, tiles, regionId, avoid) {
  const z = zoneOf(regionId);
  for (let tries = 0; tries < 200; tries++) {
    const x = int(rng, z.x0 + 2, z.x1 - 2);
    const y = int(rng, z.y0 + 2, z.y1 - 2);
    const ch = tiles[y][x];
    if ((ch === '.' || ch === ',' || ch === '~') && !avoid.some((p) => p.x === x && p.y === y)) {
      return { x, y };
    }
  }
  const c = centerOf(regionId);
  return { x: c.x, y: c.y };
}

/**
 * Build the mountain for `seed`. Returns the tiles, the regions with their
 * centres, the items and enemies placed on it, the quest and its objective,
 * and the player's start. Deterministic: the same seed, the same mountain.
 */
export function buildWorld(seed) {
  const rng = makeRng(seed);
  const quest = QUESTS[seed % QUESTS.length];
  const tiles = blankMap();
  const taken = [];

  // Carve the nine regions, then join them with a winding trail.
  for (const region of REGIONS) carveRoom(tiles, zoneOf(region.id), region.floor);
  const trail = [1, 2, 3, 6, 5, 4, 7, 8, 9];
  for (let i = 0; i < trail.length - 1; i++) {
    const a = centerOf(trail[i]);
    const b = centerOf(trail[i + 1]);
    carveCorridor(tiles, a.x, a.y, b.x, b.y);
  }
  // Two extra links, so the pass has more than one way through.
  const extra = [[2, 5], [5, 8]];
  for (const [a, b] of extra) {
    const pa = centerOf(a);
    const pb = centerOf(b);
    carveCorridor(tiles, pa.x, pa.y, pb.x, pb.y);
  }

  // Pinewood trees, scree stones and crags: flavour that blocks or marks.
  for (const region of REGIONS) {
    const z = zoneOf(region.id);
    const scatter = region.id === 2 ? 'T' : region.id === 8 ? '^' : region.id === 3 ? ',' : null;
    if (!scatter) continue;
    const count = region.id === 2 ? 14 : region.id === 8 ? 10 : 8;
    for (let i = 0; i < count; i++) {
      const x = int(rng, z.x0 + 2, z.x1 - 2);
      const y = int(rng, z.y0 + 2, z.y1 - 2);
      if (tiles[y][x] === region.floor) tiles[y][x] = scatter;
    }
  }

  // The chasm: a void cut across region 7, crossed only by one rope bridge.
  const z7 = zoneOf(7);
  const chasmX = z7.x0 + 9;
  for (let y = z7.y0 + 1; y <= z7.y1 - 1; y++) tiles[y][chasmX] = ' ';
  const bridgeY = centerOf(7).y;
  for (let y = z7.y0 + 1; y <= z7.y1 - 1; y++) {
    if (Math.abs(y - bridgeY) <= 1) tiles[y][chasmX] = '=';
  }

  // The goat trail: a shortcut from Wolf Den to the Chasm, blocked by boulders
  // until the mountain changes on the way back. It runs down the west edge
  // (x=4), clear of the main trail and the chasm, then east to the summit side.
  const goatTrail = [];
  const goatPath = [];
  for (let y = 20; y <= 28; y++) goatPath.push({ x: 4, y });
  for (let x = 5; x <= 8; x++) goatPath.push({ x, y: 28 });
  // The trail ends beside the Chasm's centre, never on it: the centre tile
  // is the mouth of the trail east, and must stay open from the start.
  for (const p of goatPath) {
    tiles[p.y][p.x] = 'O';
    goatTrail.push(p);
  }

  // Shrines: one old shrine in region 5, one at the summit.
  const shrine5 = centerOf(5);
  tiles[shrine5.y][shrine5.x] = 'H';
  const summit = centerOf(9);
  tiles[summit.y][summit.x] = 'H';

  // Wolf Den bones.
  for (let i = 0; i < 5; i++) {
    const p = randomFloorTile(rng, tiles, 4, taken);
    tiles[p.y][p.x] = '%';
  }

  // Gear, hidden where the clue's route takes you: torch in the Pinewood,
  // rope on the Scree, the climbing axe at the Old Shrine, crampons at the
  // Ice Falls. Rations are scattered for the hungry.
  const items = [];
  const placeItem = (regionId, kind, glyph) => {
    const p = randomFloorTile(rng, tiles, regionId, taken);
    taken.push(p);
    items.push({ x: p.x, y: p.y, kind, glyph });
    return p;
  };
  placeItem(2, 'torch', 'i');
  placeItem(3, 'rope', '=');
  placeItem(5, 'axe', '/');
  placeItem(6, 'crampons', 'n');
  placeItem(1, 'ration', 'o');
  placeItem(4, 'ration', 'o');
  placeItem(7, 'ration', 'o');

  // The quest's objective waits at the summit shrine.
  const objective = { x: summit.x, y: summit.y - 1, kind: quest.id, glyph: quest.objectiveGlyph };
  if (tiles[objective.y][objective.x] === '#') tiles[objective.y][objective.x] = '.';

  // Beasts of the pass: wolves in the den, crows over the shrine and crags,
  // ice wraiths on the high ice, and the summit's guardian.
  const enemies = [];
  const placeEnemy = (regionId, kind, hp, atk, glyph) => {
    const p = randomFloorTile(rng, tiles, regionId, taken);
    taken.push(p);
    enemies.push({ x: p.x, y: p.y, kind, hp, maxHp: hp, atk, glyph });
  };
  placeEnemy(4, 'wolf', 6, 2, 'w');
  placeEnemy(4, 'wolf', 6, 2, 'w');
  placeEnemy(4, 'wolf', 6, 2, 'w');
  placeEnemy(5, 'crow', 3, 1, 'c');
  placeEnemy(8, 'crow', 3, 1, 'c');
  placeEnemy(6, 'wraith', 8, 3, 'W');
  placeEnemy(8, 'wraith', 8, 3, 'W');
  if (quest.id === 'beast') {
    enemies.push({ x: summit.x, y: summit.y + 1, kind: 'beast', hp: 14, maxHp: 14, atk: 4, glyph: 'B' });
  } else {
    enemies.push({ x: summit.x, y: summit.y + 1, kind: 'guardian', hp: 10, maxHp: 10, atk: 3, glyph: 'G' });
  }

  const start = centerOf(1);
  const regions = REGIONS.map((r) => ({ ...r, ...centerOf(r.id) }));
  return {
    seed,
    quest,
    tiles,
    regions,
    items,
    enemies,
    objective,
    goatTrail,
    start,
    bridgeX: chasmX,
    flavor: pick(rng, ['cold wind', 'thin air', 'distant thunder']),
  };
}

/** Which region (1-9) a map position stands in, by its zone. */
export function regionAt(x, y) {
  const col = Math.min(2, Math.floor(x / 19));
  const row = Math.min(2, Math.floor(y / 11));
  return row * 3 + col + 1;
}

/** The nine region names shuffled for the title screen's flavour line. */
export function regionNames(rng) {
  return shuffled(rng, REGIONS.map((r) => r.name));
}
