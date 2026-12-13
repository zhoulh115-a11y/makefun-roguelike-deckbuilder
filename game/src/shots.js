// Staged scenes for the maker's screenshots: ?shot=battle|map|reward|boss
// (with &seed=N) builds a real mid-run state with the game's own engine and
// renders it, so a screenshot shows the game exactly as it plays — nothing is
// drawn for the camera that the game cannot draw for a player.

import { buildStarterDeck, makeCard } from './cards.js';
import { spawnEnemy } from './enemies.js';
import { createRun } from './run.js';

function fakePile(ids) {
  return ids.map((id) => makeCard(id));
}

function stagedBattle(run, { enemies, hand, drawIds, discardIds, energy, block, turn, log }) {
  run.battle = {
    kind: run.depth >= 8 ? 'boss' : 'battle',
    enemies,
    drawPile: fakePile(drawIds),
    hand: fakePile(hand),
    discardPile: fakePile(discardIds),
    exhaustPile: [],
    energy,
    block,
    turn,
    playerFrail: 0,
    powers: { waxSeal: 0, extraWick: 0 },
    selectedUid: null,
    log,
    over: false,
  };
  run.screen = 'battle';
}

function stageBattleShot(run) {
  run.hp = 54;
  run.gold = 86;
  run.depth = 2;
  run.deck = [...buildStarterDeck(), makeCard('twin_sparks'), makeCard('iron_wick'), makeCard('smokescreen')];
  run.startedAt = Date.now() - 245000;
  const squire = spawnEnemy(run.rng, 'hollow_squire');
  squire.hp = 31;
  squire.intent = { kind: 'attack', value: 8, times: 1, weight: 1 };
  const imp = spawnEnemy(run.rng, 'mire_imp');
  imp.hp = 19;
  imp.exposed = 1;
  imp.intent = { kind: 'attack', value: 4, times: 2, weight: 1 };
  const first = run.map.rows[0][0];
  first.done = true;
  run.currentNodeId = first.id;
  stagedBattle(run, {
    enemies: [squire, imp],
    hand: ['lantern_jab', 'twin_sparks', 'ember_guard', 'iron_wick', 'flare'],
    drawIds: ['ember_guard', 'lantern_jab', 'second_wind', 'lantern_jab', 'ember_guard'],
    discardIds: ['lantern_jab', 'ember_guard', 'second_wind'],
    energy: 2, block: 8, turn: 3,
    log: ['The Hollow Squire lowers its rusted visor.', 'Mire Imp is Exposed — it takes extra damage.', 'You play Ember Guard. +8 Block.'],
  });
}

function stageMapShot(run) {
  run.hp = 66;
  run.gold = 74;
  run.depth = 0;
  run.startedAt = Date.now() - 132000;
  const first = run.map.rows[0][0];
  first.done = true;
  run.currentNodeId = first.id;
  run.stats.floorsCleared = 1;
  run.screen = 'map';
}

function stageRewardShot(run) {
  run.hp = 47;
  run.gold = 97;
  run.depth = 3;
  run.deck = [...buildStarterDeck(), makeCard('twin_sparks'), makeCard('chisel_point')];
  run.startedAt = Date.now() - 388000;
  run.reward = {
    gold: 23,
    choices: [makeCard('vault_breaker'), makeCard('cinder_storm'), makeCard('wax_seal')],
  };
  run.screen = 'reward';
}

function stageBossShot(run) {
  run.hp = 58;
  run.gold = 122;
  run.depth = 8;
  run.deck = [...buildStarterDeck(), makeCard('twin_sparks'), makeCard('iron_wick'), makeCard('final_bell'), makeCard('lantern_wall'), makeCard('oil_flask'), makeCard('vault_breaker', true)];
  run.startedAt = Date.now() - 754000;
  const mother = spawnEnemy(run.rng, 'mother_of_tides');
  mother.hp = 104;
  mother.intent = { kind: 'attack', value: 9, times: 2, weight: 1 };
  stagedBattle(run, {
    enemies: [mother],
    hand: ['final_bell', 'lantern_wall', 'twin_sparks', 'ember_guard', 'oil_flask'],
    drawIds: ['lantern_jab', 'bright_surge', 'ember_guard', 'flare', 'lantern_jab', 'second_wind'],
    discardIds: ['iron_wick', 'lantern_jab', 'ember_guard', 'smokescreen'],
    energy: 3, block: 5, turn: 2,
    log: ['The Mother of Tides rises from the black water.', 'You play Iron Wick. +8 Block, draw 1.'],
  });
  run.battle.kind = 'boss';
}

export function stageShot(name, seed) {
  const run = createRun(seed);
  switch (name) {
    case 'battle': stageBattleShot(run); break;
    case 'map': stageMapShot(run); break;
    case 'reward': stageRewardShot(run); break;
    case 'boss': stageBossShot(run); break;
    default: return null;
  }
  return run;
}
