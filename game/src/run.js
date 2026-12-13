// The run engine of Gloamvault: the state of one descent and every rule that
// moves it — walking the map, fighting a battle turn by turn, and everything
// that happens between fights (rewards, the peddler's stall, the alcove).
// Rendering lives in render.js; this file never touches the page.

import { CARD_DEFS, REWARD_POOL, buildStarterDeck, cardStats, makeCard } from './cards.js';
import { pickEncounter, rollIntent, spawnEnemy } from './enemies.js';
import { FLOOR_COUNT, generateMap } from './mapgen.js';
import { createRandom } from './random.js';

export const PLAYER_MAX_HP = 72;
export const BASE_ENERGY = 3;
export const HAND_SIZE = 5;

export function createRun(seed) {
  const rng = createRandom(seed);
  return {
    seed,
    rng,
    screen: 'title',
    hp: PLAYER_MAX_HP,
    maxHp: PLAYER_MAX_HP,
    gold: 40,
    deck: buildStarterDeck(),
    map: generateMap(rng),
    currentNodeId: null,
    depth: 0,
    battle: null,
    reward: null,
    shop: null,
    deckView: null, // null | { purpose: 'look' | 'remove' | 'upgrade' }
    fx: [],
    startedAt: Date.now(),
    stats: { battlesWon: 0, kills: 0, goldEarned: 0, cardsGained: 0, floorsCleared: 0 },
  };
}

export function elapsedText(run) {
  const seconds = Math.max(0, Math.floor((Date.now() - run.startedAt) / 1000));
  const m = Math.floor(seconds / 60);
  const s = String(seconds % 60).padStart(2, '0');
  return `${m}:${s}`;
}

/* ---------------- walking the map ---------------- */

export function enterNode(run, node) {
  run.currentNodeId = node.id;
  run.depth = node.row;
  node.done = true;
  run.stats.floorsCleared = Math.max(run.stats.floorsCleared, node.row + 1);
  if (node.kind === 'battle' || node.kind === 'elite' || node.kind === 'boss') {
    startBattle(run, node.kind);
  } else if (node.kind === 'shop') {
    openShop(run);
  } else if (node.kind === 'rest') {
    run.screen = 'rest';
  }
}

/* ---------------- battles ---------------- */

function startBattle(run, kind) {
  const rng = run.rng;
  const defIds = pickEncounter(rng, kind, run.depth);
  const battle = {
    kind,
    enemies: defIds.map((id) => spawnEnemy(rng, id)),
    drawPile: rng.shuffle(run.deck.map((c) => ({ ...c }))),
    hand: [],
    discardPile: [],
    exhaustPile: [],
    energy: BASE_ENERGY,
    block: 0,
    turn: 0,
    playerFrail: 0,
    powers: { waxSeal: 0, extraWick: 0 },
    selectedUid: null,
    log: [],
    over: false,
  };
  run.battle = battle;
  run.screen = 'battle';
  logLine(run, kind === 'boss' ? 'The Mother of Tides rises from the black water.' : 'Something stirs in the gloom…');
  beginPlayerTurn(run);
}

function logLine(run, text) {
  if (!run.battle) return;
  run.battle.log.push(text);
  if (run.battle.log.length > 5) run.battle.log.shift();
}

function drawCards(run, count) {
  const b = run.battle;
  for (let i = 0; i < count; i++) {
    if (b.drawPile.length === 0) {
      if (b.discardPile.length === 0) return;
      b.drawPile = run.rng.shuffle(b.discardPile);
      b.discardPile = [];
      logLine(run, 'The discard pile is shuffled back in.');
    }
    b.hand.push(b.drawPile.pop());
  }
}

function beginPlayerTurn(run) {
  const b = run.battle;
  b.turn += 1;
  b.energy = BASE_ENERGY;
  if (b.turn > 1) b.block = 0; // Block lasts one round, then the ward fades.
  if (b.powers.waxSeal > 0) {
    b.block += b.powers.waxSeal;
    logLine(run, `Wax Seal kindles: +${b.powers.waxSeal} Block.`);
  }
  drawCards(run, HAND_SIZE + (b.powers.extraWick > 0 ? b.powers.extraWick : 0));
}

export function canPlay(run, card) {
  const b = run.battle;
  return b && !b.over && cardStats(card).cost <= b.energy;
}

export function playCard(run, uid, targetUid = null) {
  const b = run.battle;
  if (!b || b.over) return;
  const index = b.hand.findIndex((c) => c.uid === uid);
  if (index < 0) return;
  const card = b.hand[index];
  const st = cardStats(card);
  if (st.cost > b.energy) return;

  // Attacks on one enemy need a target; with a single foe alive it is chosen.
  const alive = b.enemies.filter((e) => e.hp > 0);
  let target = null;
  if (st.target === 'enemy') {
    target = alive.find((e) => e.uid === targetUid) ?? (alive.length === 1 ? alive[0] : null);
    if (!target) {
      b.selectedUid = uid;
      return;
    }
  }

  b.energy -= st.cost;
  b.hand.splice(index, 1);
  b.selectedUid = null;
  const name = st.name ?? '';

  if (st.block) {
    b.block += st.block;
    run.fx.push({ text: `+${st.block} Block`, kind: 'block', at: 'player' });
  }
  if (st.power) {
    b.powers[st.power] += st.powerAmount ?? 1;
    logLine(run, `${name} is lit for the rest of the fight.`);
  }
  if (st.energy) b.energy += st.energy;
  if (st.heal) {
    run.hp = Math.min(run.maxHp, run.hp + st.heal);
    run.fx.push({ text: `+${st.heal} HP`, kind: 'heal', at: 'player' });
  }
  if (st.frailTarget && target) {
    target.frail += st.frailTarget;
    logLine(run, `${target.name} is Frailed — its blows soften.`);
  }
  if (st.expose && target) target.exposed += st.expose;

  if (st.damage || st.damageFromBlock) {
    const base = st.damageFromBlock ? b.block : st.damage;
    const targets = st.target === 'all' ? alive : [target];
    for (const foe of targets) {
      let amount = base;
      if (st.bonusVsIntent && foe.intent && foe.intent.kind === 'attack') amount += st.bonusVsIntent;
      const hits = st.hits ?? 1;
      for (let h = 0; h < hits && foe.hp > 0; h++) hitEnemy(run, foe, amount);
    }
  }
  if (st.draw) drawCards(run, st.draw);

  if (st.type === 'power') {
    // Powers are spent into the air: they leave the fight entirely.
  } else if (st.exhaust) {
    b.exhaustPile.push(card);
  } else {
    b.discardPile.push(card);
  }
  checkBattleEnd(run);
}

function hitEnemy(run, enemy, rawAmount) {
  const b = run.battle;
  let amount = rawAmount;
  if (run.battle.playerFrail > 0) amount = Math.floor(amount * 0.75);
  if (enemy.exposed > 0) amount = Math.floor(amount * 1.5);
  amount = Math.max(0, amount);
  const blocked = Math.min(enemy.block, amount);
  enemy.block -= blocked;
  const dealt = amount - blocked;
  enemy.hp -= dealt;
  run.fx.push({ text: dealt > 0 ? `-${dealt}` : 'Blocked', kind: dealt > 0 ? 'hurt' : 'block', at: `enemy-${enemy.uid}` });
  if (enemy.hp <= 0) {
    enemy.hp = 0;
    run.stats.kills += 1;
    logLine(run, `${enemy.name} is snuffed out.`);
  }
}

export function endTurn(run) {
  const b = run.battle;
  if (!b || b.over) return;
  b.selectedUid = null;
  // The hand is spent: everything left goes to the discard pile.
  b.discardPile.push(...b.hand);
  b.hand = [];
  for (const enemy of b.enemies) {
    if (enemy.hp <= 0) continue;
    enemyAct(run, enemy);
    if (run.hp <= 0) return finishRun(run, false);
  }
  for (const enemy of b.enemies) {
    if (enemy.hp <= 0) continue;
    if (enemy.exposed > 0) enemy.exposed -= 1;
    if (enemy.frail > 0) enemy.frail -= 1;
    rollIntent(run.rng, enemy);
  }
  if (b.playerFrail > 0) b.playerFrail -= 1;
  beginPlayerTurn(run);
}

function enemyAct(run, enemy) {
  const b = run.battle;
  const it = enemy.intent;
  if (!it) return;
  enemy.lastMoveKind = it.kind;
  if (it.kind === 'attack') {
    let per = it.value + enemy.fury;
    if (enemy.frail > 0) per = Math.floor(per * 0.75);
    for (let i = 0; i < (it.times ?? 1); i++) hurtPlayer(run, Math.max(1, per));
  } else if (it.kind === 'defend') {
    enemy.block += it.value;
    logLine(run, `${enemy.name} guards itself (+${it.value} Block).`);
  } else if (it.kind === 'buff') {
    enemy.fury += 2;
    logLine(run, `${enemy.name} gathers Fury (+2 damage).`);
  } else if (it.kind === 'debuff') {
    b.playerFrail += 1;
    logLine(run, `${enemy.name} dims your lantern — you are Frailed.`);
  }
}

function hurtPlayer(run, amount) {
  const b = run.battle;
  const blocked = Math.min(b.block, amount);
  b.block -= blocked;
  const dealt = amount - blocked;
  run.hp -= dealt;
  run.fx.push({ text: dealt > 0 ? `-${dealt}` : 'Blocked', kind: dealt > 0 ? 'hurt' : 'block', at: 'player' });
}

function checkBattleEnd(run) {
  const b = run.battle;
  if (!b || b.over) return;
  if (run.hp <= 0) return finishRun(run, false);
  if (b.enemies.every((e) => e.hp <= 0)) {
    b.over = true;
    run.stats.battlesWon += 1;
    if (b.kind === 'boss') return finishRun(run, true);
    const gold = b.kind === 'elite' ? run.rng.nextInt(38, 55) : run.rng.nextInt(14, 30);
    run.gold += gold;
    run.stats.goldEarned += gold;
    const choices = run.rng.shuffle([...REWARD_POOL]).slice(0, 3).map((id) => makeCard(id));
    run.reward = { gold, choices };
    run.screen = 'reward';
    run.battle = null;
  }
}

/* ---------------- rewards, shop, rest ---------------- */

export function takeRewardCard(run, uid) {
  if (!run.reward) return;
  const card = run.reward.choices.find((c) => c.uid === uid);
  if (card) {
    run.deck.push(card);
    run.stats.cardsGained += 1;
  }
  run.reward = null;
  run.screen = 'map';
}

export function skipReward(run) {
  run.reward = null;
  run.screen = 'map';
}

export function openShop(run) {
  const rng = run.rng;
  const cards = rng.shuffle([...REWARD_POOL]).slice(0, 3).map((id) => ({
    card: makeCard(id),
    price: rng.nextInt(42, 78),
    sold: false,
  }));
  run.shop = { cards, removalPrice: 75, removalUsed: false };
  run.screen = 'shop';
}

export function buyShopCard(run, uid) {
  const offer = run.shop?.cards.find((o) => o.card.uid === uid);
  if (!offer || offer.sold || run.gold < offer.price) return;
  run.gold -= offer.price;
  offer.sold = true;
  run.deck.push(offer.card);
  run.stats.cardsGained += 1;
}

export function buyRemoval(run) {
  if (!run.shop || run.shop.removalUsed || run.gold < run.shop.removalPrice) return;
  run.deckView = { purpose: 'remove' };
}

export function leaveShop(run) {
  run.shop = null;
  run.screen = 'map';
}

export function restHeal(run) {
  const amount = Math.floor(run.maxHp * 0.3);
  run.hp = Math.min(run.maxHp, run.hp + amount);
  run.screen = 'map';
}

export function restTemper(run) {
  run.deckView = { purpose: 'upgrade' };
}

/* ---------------- deck picking (remove / upgrade) ---------------- */

export function pickDeckCard(run, uid) {
  const purpose = run.deckView?.purpose;
  if (!purpose) return;
  if (purpose === 'remove') {
    run.deck = run.deck.filter((c) => c.uid !== uid);
    if (run.shop) {
      run.gold -= run.shop.removalPrice;
      run.shop.removalUsed = true;
    }
    run.deckView = null;
    run.screen = 'shop';
  } else if (purpose === 'upgrade') {
    const card = run.deck.find((c) => c.uid === uid);
    if (card && !card.upgraded) card.upgraded = true;
    run.deckView = null;
    run.screen = 'map';
  }
}

export function closeDeckView(run) {
  const purpose = run.deckView?.purpose;
  run.deckView = null;
  if (purpose === 'remove') run.screen = 'shop';
  else if (purpose === 'upgrade') run.screen = 'rest';
}

export function finishRun(run, won) {
  run.battle = null;
  run.reward = null;
  run.screen = won ? 'won' : 'lost';
}

export function runSummary(run) {
  return {
    floors: run.stats.floorsCleared,
    ofFloors: FLOOR_COUNT,
    time: elapsedText(run),
    deckSize: run.deck.length,
    kills: run.stats.kills,
    battlesWon: run.stats.battlesWon,
    goldEarned: run.stats.goldEarned,
    cardsGained: run.stats.cardsGained,
  };
}

export { CARD_DEFS };
