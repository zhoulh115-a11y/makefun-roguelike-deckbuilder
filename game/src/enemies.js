// The things that live in the Gloamvault. Each enemy definition carries its
// own move table; an intent is rolled from the table before it acts, so the
// player always sees the next blow coming and can plan a card around it.
//
// Move kinds: attack (value x times), defend (gains Block), buff (gains Fury),
// debuff (gives the player Frail). Intents are shown verbatim on the enemy.

export const ENEMY_DEFS = {
  mire_imp: {
    name: 'Mire Imp', glyph: '👺', hp: [26, 32],
    moves: [
      { kind: 'attack', value: 6, times: 1, weight: 5 },
      { kind: 'attack', value: 4, times: 2, weight: 2 },
      { kind: 'debuff', weight: 2 },
    ],
  },
  spore_husk: {
    name: 'Spore Husk', glyph: '🍄', hp: [22, 27],
    moves: [
      { kind: 'attack', value: 4, times: 1, weight: 4 },
      { kind: 'buff', weight: 3 },
      { kind: 'defend', value: 6, weight: 2 },
    ],
  },
  hollow_squire: {
    name: 'Hollow Squire', glyph: '💀', hp: [38, 44],
    moves: [
      { kind: 'attack', value: 8, times: 1, weight: 5 },
      { kind: 'defend', value: 9, weight: 3 },
      { kind: 'attack', value: 11, times: 1, weight: 2 },
    ],
  },
  drowned_bellringer: {
    name: 'Drowned Bellringer', glyph: '🔔', hp: [42, 48],
    moves: [
      { kind: 'attack', value: 5, times: 2, weight: 4 },
      { kind: 'attack', value: 9, times: 1, weight: 3 },
      { kind: 'debuff', weight: 2 },
    ],
  },
  gilt_warden: {
    name: 'Gilt Warden', glyph: '🗿', hp: [64, 72], elite: true,
    moves: [
      { kind: 'attack', value: 12, times: 1, weight: 4 },
      { kind: 'attack', value: 7, times: 2, weight: 3 },
      { kind: 'defend', value: 12, weight: 2 },
      { kind: 'buff', weight: 2 },
    ],
  },
  mother_of_tides: {
    name: 'Mother of Tides', glyph: '🦑', hp: [118, 118], boss: true,
    moves: [
      { kind: 'attack', value: 9, times: 2, weight: 4 },
      { kind: 'attack', value: 16, times: 1, weight: 3 },
      { kind: 'debuff', weight: 2 },
      { kind: 'buff', weight: 2 },
      { kind: 'defend', value: 10, weight: 1 },
    ],
  },
};

// Which enemies fill a room, by room kind and how deep the run has gone.
export function pickEncounter(rng, kind, depth) {
  if (kind === 'boss') return ['mother_of_tides'];
  if (kind === 'elite') {
    return rng.pick([['gilt_warden'], ['gilt_warden', 'spore_husk'], ['gilt_warden', 'mire_imp']]);
  }
  const tables = [
    ['mire_imp'],
    ['spore_husk'],
    ['mire_imp', 'spore_husk'],
    ['hollow_squire'],
    ['drowned_bellringer'],
    ['mire_imp', 'mire_imp'],
    ['hollow_squire', 'spore_husk'],
    ['drowned_bellringer', 'mire_imp'],
  ];
  const start = depth >= 2 ? 3 : 0;
  return rng.pick(tables.slice(start));
}

let nextEnemyUid = 1;

export function spawnEnemy(rng, defId) {
  const def = ENEMY_DEFS[defId];
  const hp = rng.nextInt(def.hp[0], def.hp[1]);
  const enemy = {
    uid: nextEnemyUid++, defId, name: def.name, glyph: def.glyph,
    hp, maxHp: hp, block: 0, fury: 0, exposed: 0, frail: 0,
    intent: null, lastMoveKind: null, isBoss: !!def.boss, isElite: !!def.elite,
  };
  rollIntent(rng, enemy);
  return enemy;
}

// Choose the enemy's next move, announced as its intent. Defend and buff do
// not repeat back to back, so an intent is always worth reading.
export function rollIntent(rng, enemy) {
  const def = ENEMY_DEFS[enemy.defId];
  const options = def.moves.filter((m) => {
    if ((m.kind === 'defend' || m.kind === 'buff') && enemy.lastMoveKind === m.kind) return false;
    return true;
  });
  const move = rng.weighted(options.map((m) => [m, m.weight]));
  enemy.intent = { ...move };
  return enemy.intent;
}

export function intentText(enemy) {
  const it = enemy.intent;
  if (!it) return '';
  const dmg = it.value !== undefined ? it.value + (enemy.fury || 0) : 0;
  switch (it.kind) {
    case 'attack': {
      const per = Math.max(1, Math.round(dmg * (enemy.frail > 0 ? 0.75 : 1)));
      return it.times > 1 ? `⚔️ Attacks ${per}×${it.times}` : `⚔️ Attacks ${per}`;
    }
    case 'defend': return `🛡️ Guards +${it.value} Block`;
    case 'buff': return '🔺 Grows Fury';
    case 'debuff': return '🌫️ Frails you';
    default: return '';
  }
}

export function intentClass(enemy) {
  if (!enemy.intent) return '';
  return enemy.intent.kind === 'attack' ? '' : enemy.intent.kind;
}
