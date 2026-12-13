// The card library of Gloamvault. Every card is an original design for the
// Lanternkeeper: attacks spend the lantern's light, skills raise wards and
// draw breath, powers stay lit for the rest of the fight.
//
// A definition says what a card does in numbers; `upgrade` overrides those
// numbers for the tempered (upgraded) copy. Card instances in a deck are
// { uid, id, upgraded } and cardStats() resolves an instance to its numbers.

export const CARD_DEFS = {
  lantern_jab: {
    name: 'Lantern Jab', cost: 1, type: 'attack', glyph: '🗡️', target: 'enemy',
    damage: 6, text: 'Deal 6 damage.',
    upgrade: { damage: 9, text: 'Deal 9 damage.' },
  },
  ember_guard: {
    name: 'Ember Guard', cost: 1, type: 'skill', glyph: '🛡️', target: 'self',
    block: 5, text: 'Gain 5 Block.',
    upgrade: { block: 8, text: 'Gain 8 Block.' },
  },
  second_wind: {
    name: 'Second Wind', cost: 1, type: 'skill', glyph: '🌬️', target: 'self',
    draw: 2, text: 'Draw 2 cards.',
    upgrade: { draw: 3, text: 'Draw 3 cards.' },
  },
  flare: {
    name: 'Flare Burst', cost: 2, type: 'attack', glyph: '✨', target: 'enemy',
    damage: 11, text: 'Deal 11 damage.',
    upgrade: { damage: 15, text: 'Deal 15 damage.' },
  },
  twin_sparks: {
    name: 'Twin Sparks', cost: 1, type: 'attack', glyph: '🎇', target: 'enemy',
    damage: 4, hits: 2, text: 'Deal 4 damage twice.',
    upgrade: { damage: 6, text: 'Deal 6 damage twice.' },
  },
  vault_breaker: {
    name: 'Vault Breaker', cost: 2, type: 'attack', glyph: '🔨', target: 'enemy',
    damage: 13, expose: 1, text: 'Deal 13 damage. Apply 1 Exposed.',
    upgrade: { damage: 17, text: 'Deal 17 damage. Apply 1 Exposed.' },
  },
  iron_wick: {
    name: 'Iron Wick', cost: 1, type: 'skill', glyph: '🧱', target: 'self',
    block: 8, draw: 1, text: 'Gain 8 Block. Draw 1 card.',
    upgrade: { block: 11, text: 'Gain 11 Block. Draw 1 card.' },
  },
  oil_flask: {
    name: 'Oil Flask', cost: 0, type: 'skill', glyph: '🫙', target: 'self',
    energy: 1, exhaust: true, text: 'Gain 1 Energy. Exhaust.',
    upgrade: { energy: 2, text: 'Gain 2 Energy. Exhaust.' },
  },
  backdraft: {
    name: 'Backdraft', cost: 1, type: 'attack', glyph: '🔥', target: 'enemy',
    damageFromBlock: true, text: 'Deal damage equal to your Block.',
    upgrade: { cost: 0, text: 'Deal damage equal to your Block.' },
  },
  cinder_storm: {
    name: 'Cinder Storm', cost: 2, type: 'attack', glyph: '🌋', target: 'all',
    damage: 7, text: 'Deal 7 damage to ALL enemies.',
    upgrade: { damage: 10, text: 'Deal 10 damage to ALL enemies.' },
  },
  lantern_wall: {
    name: 'Lantern Wall', cost: 2, type: 'skill', glyph: '🏮', target: 'self',
    block: 13, text: 'Gain 13 Block.',
    upgrade: { block: 18, text: 'Gain 18 Block.' },
  },
  chisel_point: {
    name: 'Chisel Point', cost: 1, type: 'attack', glyph: '⛏️', target: 'enemy',
    damage: 8, bonusVsIntent: 5, text: 'Deal 8 damage. Deals 5 more if the enemy intends to attack.',
    upgrade: { damage: 10, bonusVsIntent: 7, text: 'Deal 10 damage. Deals 7 more if the enemy intends to attack.' },
  },
  smokescreen: {
    name: 'Smokescreen', cost: 1, type: 'skill', glyph: '🌫️', target: 'enemy',
    block: 6, frailTarget: 1, text: 'Gain 6 Block. Apply 1 Frail to an enemy.',
    upgrade: { block: 9, text: 'Gain 9 Block. Apply 1 Frail to an enemy.' },
  },
  bright_surge: {
    name: 'Bright Surge', cost: 2, type: 'attack', glyph: '💡', target: 'enemy',
    damage: 9, draw: 2, text: 'Deal 9 damage. Draw 2 cards.',
    upgrade: { damage: 12, text: 'Deal 12 damage. Draw 2 cards.' },
  },
  ember_siphon: {
    name: 'Ember Siphon', cost: 1, type: 'attack', glyph: '🩸', target: 'enemy',
    damage: 7, heal: 2, text: 'Deal 7 damage. Heal 2 HP.',
    upgrade: { damage: 10, heal: 3, text: 'Deal 10 damage. Heal 3 HP.' },
  },
  wax_seal: {
    name: 'Wax Seal', cost: 1, type: 'power', glyph: '🕯️', target: 'self',
    power: 'waxSeal', powerAmount: 2, text: 'Power: gain 2 Block at the start of each turn.',
    upgrade: { powerAmount: 3, text: 'Power: gain 3 Block at the start of each turn.' },
  },
  extra_wick: {
    name: 'Extra Wick', cost: 1, type: 'power', glyph: '🧵', target: 'self',
    power: 'extraWick', powerAmount: 1, text: 'Power: draw 1 extra card each turn.',
    upgrade: { cost: 0, text: 'Power: draw 1 extra card each turn.' },
  },
  final_bell: {
    name: 'Final Bell', cost: 3, type: 'attack', glyph: '🔔', target: 'enemy',
    damage: 26, text: 'Deal 26 damage.',
    upgrade: { damage: 34, text: 'Deal 34 damage.' },
  },
  quick_hands: {
    name: 'Quick Hands', cost: 0, type: 'skill', glyph: '🤲', target: 'self',
    draw: 1, block: 3, text: 'Draw 1 card. Gain 3 Block.',
    upgrade: { draw: 2, text: 'Draw 2 cards. Gain 3 Block.' },
  },
};

// The pool offered after battles and stocked in the shop.
export const REWARD_POOL = [
  'twin_sparks', 'vault_breaker', 'iron_wick', 'oil_flask', 'backdraft',
  'cinder_storm', 'lantern_wall', 'chisel_point', 'smokescreen', 'bright_surge',
  'ember_siphon', 'wax_seal', 'extra_wick', 'final_bell', 'quick_hands', 'flare',
];

let nextUid = 1;

export function makeCard(id, upgraded = false) {
  return { uid: nextUid++, id, upgraded };
}

// The deck every run begins with: ten cards the Lanternkeeper trusts.
export function buildStarterDeck() {
  const ids = [
    'lantern_jab', 'lantern_jab', 'lantern_jab', 'lantern_jab',
    'ember_guard', 'ember_guard', 'ember_guard', 'ember_guard',
    'second_wind', 'flare',
  ];
  return ids.map((id) => makeCard(id));
}

// Resolve an instance to the definition numbers it plays with right now.
export function cardStats(card) {
  const def = CARD_DEFS[card.id];
  if (!card.upgraded || !def.upgrade) return def;
  return { ...def, ...def.upgrade };
}

export function cardDisplayName(card) {
  const def = CARD_DEFS[card.id];
  return card.upgraded ? `${def.name}+` : def.name;
}
