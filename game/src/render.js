// Every screen of Gloamvault, drawn as plain DOM. renderApp() repaints the
// whole app from the run state after each action — the game is turn-based, so
// a full repaint is instant and there is never a stale pixel to chase.
// Clicks are reported back through the actions object main.js hands in.

import { CARD_DEFS, cardDisplayName, cardStats } from './cards.js';
import { NODE_KINDS, reachableNodes } from './mapgen.js';
import { intentClass, intentText } from './enemies.js';
import { BASE_ENERGY, elapsedText, runSummary } from './run.js';

function el(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
}

function hpBar(hp, maxHp, small = false) {
  const wrap = el('div', `hpbar${small ? ' small' : ''}`);
  const fill = el('div');
  fill.style.width = `${Math.max(0, (hp / maxHp) * 100)}%`;
  wrap.append(fill);
  return wrap;
}

export function cardElement(card, opts = {}) {
  const st = cardStats(card);
  const node = el('div', `card ${st.type}${opts.cls ? ` ${opts.cls}` : ''}`);
  node.dataset.uid = String(card.uid);
  node.append(el('div', 'cost', String(st.cost)));
  node.append(el('div', 'cname', cardDisplayName(card)));
  node.append(el('div', 'ctype', st.type));
  node.append(el('div', 'cglyph', st.glyph));
  node.append(el('div', 'ctext', st.text));
  if (card.upgraded) node.append(el('div', 'up', 'TEMPERED'));
  if (opts.price !== undefined) node.append(el('div', 'price', `${opts.price} gold`));
  if (opts.onClick) node.addEventListener('click', opts.onClick);
  return node;
}

function topbar(run, actions) {
  const bar = el('div', 'topbar');
  bar.append(el('span', 'brand', '🏮 GLOAMVAULT'));
  const hp = el('span', 'pill hp', `❤️ ${run.hp} / ${run.maxHp}`);
  bar.append(hp);
  bar.append(el('span', 'pill gold', `🪙 ${run.gold} gold`));
  bar.append(el('span', 'pill', `🗺️ Floor ${Math.min(run.depth + 1, 9)} of 9`));
  bar.append(el('span', 'pill', `⏱️ ${elapsedText(run)}`));
  const spacer = el('span', 'spacer');
  bar.append(spacer);
  const deckBtn = el('button', 'deckbtn', `🎴 Deck (${run.deck.length})`);
  deckBtn.addEventListener('click', () => actions.openDeck());
  bar.append(deckBtn);
  return bar;
}

/* ---------------- title ---------------- */

function titleScreen(run, actions) {
  const wrap = el('div', 'title-screen');
  wrap.append(el('div', '', '🏮'));
  wrap.lastChild.style.fontSize = '72px';
  wrap.append(el('h1', '', 'GLOAMVAULT'));
  wrap.append(el('p', 'sub', 'Descent of the Lanternkeeper — a roguelike deckbuilder'));
  const how = el('div', 'howto',
    'The vault below the drowned city is rich and it is hungry. Walk the branching deep ' +
    'through nine floors: fight what nests there, build your deck from what you win, ' +
    'buy and temper at the peddler and the alcove — and at the bottom, ring the drowned ' +
    'bell by facing the Mother of Tides. Each turn you have 3 Energy. Enemies announce ' +
    'their intent before they strike: read it, block it, or end them first.');
  wrap.append(how);
  const start = el('button', 'bigbtn', 'Begin the Descent');
  start.addEventListener('click', () => actions.startRun());
  wrap.append(start);
  wrap.append(el('p', 'sub', 'Mouse or keys 1–5 to play a card · E ends the turn'));
  return wrap;
}

/* ---------------- map ---------------- */

function mapScreen(run, actions) {
  const wrap = el('div', 'map-wrap');
  wrap.append(el('h2', '', run.currentNodeId === null ? 'Choose where the descent begins' : 'The road below'));
  wrap.append(el('p', 'hint', 'Lit rooms are open to you. Every road ends at the Mother of Tides.'));
  const stage = el('div', 'map-stage');
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const open = new Set(reachableNodes(run.map, run.currentNodeId).map((n) => n.id));
  const pos = (n) => ({ x: n.x * 100, y: (1 - n.y) * 83 + 5 });
  for (const row of run.map.rows) {
    for (const node of row) {
      for (const targetId of node.edges) {
        const target = run.map.byId.get(targetId);
        const a = pos(node);
        const b = pos(target);
        const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
        line.setAttribute('x1', `${a.x}%`);
        line.setAttribute('y1', `${a.y}%`);
        line.setAttribute('x2', `${b.x}%`);
        line.setAttribute('y2', `${b.y}%`);
        line.setAttribute('stroke', node.done && target.done ? '#f4a950' : '#2a6b74');
        line.setAttribute('stroke-width', '2.5');
        svg.append(line);
      }
    }
  }
  stage.append(svg);
  for (const row of run.map.rows) {
    for (const node of row) {
      const info = NODE_KINDS[node.kind];
      const isOpen = open.has(node.id) && !node.done;
      const cls = ['map-node', node.kind,
        node.done ? 'done' : '',
        run.currentNodeId === node.id ? 'here' : '',
        isOpen ? 'open' : 'locked'].join(' ');
      const btn = el('button', cls);
      const p = pos(node);
      btn.style.left = `${p.x}%`;
      btn.style.top = `${p.y}%`;
      btn.append(el('span', 'glyph', info.glyph));
      btn.append(document.createTextNode(info.label));
      if (isOpen) btn.addEventListener('click', () => actions.enterNode(node.id));
      stage.append(btn);
    }
  }
  const legend = el('div', 'map-legend',
    '⚔️ Battle — win cards & gold · 👹 Elite — richer, meaner · 🧺 Peddler — spend gold · 🔥 Alcove — mend or temper · 🦑 The Mother');
  stage.append(legend);
  wrap.append(stage);
  return wrap;
}

/* ---------------- battle ---------------- */

function enemyElement(run, enemy, actions) {
  const b = run.battle;
  const node = el('div', `enemy${enemy.isBoss ? ' boss' : ''}${enemy.hp <= 0 ? ' dead' : ''}`);
  node.dataset.fxAnchor = `enemy-${enemy.uid}`;
  const needsTarget = b.selectedUid !== null && enemy.hp > 0;
  if (needsTarget) {
    node.classList.add('targetable');
    node.addEventListener('click', () => actions.playSelected(enemy.uid));
  }
  node.append(el('div', 'glyph', enemy.glyph));
  node.append(el('div', 'ename', enemy.name));
  const intent = el('div', `intent ${intentClass(enemy)}`, enemy.hp > 0 ? intentText(enemy) : 'Snuffed out');
  node.append(intent);
  node.append(hpBar(enemy.hp, enemy.maxHp, true));
  const foot = el('div', 'efoot');
  foot.append(el('span', '', `HP ${enemy.hp}/${enemy.maxHp}`));
  if (enemy.block > 0) foot.append(el('span', 'blocktag', `🛡️ ${enemy.block}`));
  const status = [];
  if (enemy.exposed > 0) status.push(`Exposed ${enemy.exposed}`);
  if (enemy.frail > 0) status.push(`Frail ${enemy.frail}`);
  if (enemy.fury > 0) status.push(`Fury +${enemy.fury}`);
  if (status.length) foot.append(el('span', 'status', status.join(' · ')));
  node.append(foot);
  return node;
}

function battleScreen(run, actions) {
  const b = run.battle;
  const wrap = el('div', 'battle');
  const kindName = b.kind === 'boss' ? 'THE MOTHER OF TIDES' : b.kind === 'elite' ? 'Elite room' : 'Battle room';
  wrap.append(el('div', 'floorline', `Floor ${run.depth + 1} — ${kindName} · Turn ${b.turn}`));

  const enemies = el('div', 'enemies');
  for (const enemy of b.enemies) enemies.append(enemyElement(run, enemy, actions));
  wrap.append(enemies);

  const mid = el('div', 'battle-mid');
  const stand = el('div', 'player-stand');
  stand.dataset.fxAnchor = 'player';
  stand.append(el('div', 'glyph', '🏮'));
  stand.append(el('div', 'pname', 'The Lanternkeeper'));
  stand.append(hpBar(run.hp, run.maxHp, true));
  const pstats = el('div', 'pstats');
  pstats.append(document.createTextNode(`HP ${run.hp}/${run.maxHp}`));
  if (b.block > 0) {
    const blk = el('span', 'blocktag-big', ` · 🛡️ Block ${b.block}`);
    pstats.append(blk);
  }
  if (b.playerFrail > 0) pstats.append(document.createTextNode(' · Frail'));
  if (b.powers.waxSeal > 0) pstats.append(document.createTextNode(` · 🕯️ Seal ${b.powers.waxSeal}`));
  if (b.powers.extraWick > 0) pstats.append(document.createTextNode(' · 🧵 Wick lit'));
  stand.append(pstats);
  mid.append(stand);

  const log = el('div', 'logbox');
  b.log.forEach((line, i) => {
    log.append(el('div', i === b.log.length - 1 ? 'fresh' : '', line));
  });
  mid.append(log);

  const piles = el('div', 'piles');
  piles.append(el('div', '', `Draw pile: ${b.drawPile.length}`));
  const d1 = el('div'); d1.innerHTML = `Discard: <b>${b.discardPile.length}</b>`;
  piles.append(d1);
  const d2 = el('div'); d2.innerHTML = `Exhaust: <b>${b.exhaustPile.length}</b>`;
  piles.append(d2);
  mid.append(piles);
  wrap.append(mid);

  const handrow = el('div', 'handrow');
  const orb = el('div', 'energy-orb');
  orb.append(el('span', 'num', `${b.energy}/${BASE_ENERGY}`));
  orb.append(el('span', 'lbl', 'ENERGY'));
  handrow.append(orb);

  const hand = el('div', 'hand');
  for (const card of b.hand) {
    const st = cardStats(card);
    const playable = st.cost <= b.energy;
    const cardNode = cardElement(card, {
      cls: `${b.selectedUid === card.uid ? 'selected' : ''}${playable ? '' : ' unplayable'}`,
      onClick: () => actions.clickCard(card.uid),
    });
    hand.append(cardNode);
  }
  handrow.append(hand);

  const end = el('button', 'endturn', 'End Turn ⏎');
  end.addEventListener('click', () => actions.endTurn());
  handrow.append(end);
  wrap.append(handrow);
  return wrap;
}

/* ---------------- reward / shop / rest ---------------- */

function rewardScreen(run, actions) {
  const wrap = el('div', 'choice-screen');
  wrap.append(el('h2', '', 'The room is quiet. Spoils:'));
  wrap.append(el('p', 'sub', `You found ${run.reward.gold} gold. Take one card for your deck — or leave them all.`));
  const row = el('div', 'cardrow');
  for (const card of run.reward.choices) {
    row.append(cardElement(card, { cls: 'pickable', onClick: () => actions.takeReward(card.uid) }));
  }
  wrap.append(row);
  const actionsRow = el('div', 'choice-actions');
  const skip = el('button', 'choice-btn', 'Take nothing');
  skip.addEventListener('click', () => actions.skipReward());
  actionsRow.append(skip);
  wrap.append(actionsRow);
  return wrap;
}

function shopScreen(run, actions) {
  const wrap = el('div', 'choice-screen');
  wrap.append(el('h2', '', "🧺 The Peddler's Stall"));
  wrap.append(el('p', 'sub', `"Lantern oil, sharp chisels, second-hand miracles. ${run.gold} gold in your purse, keeper."`));
  const row = el('div', 'cardrow');
  for (const offer of run.shop.cards) {
    row.append(cardElement(offer.card, {
      cls: `${offer.sold ? 'sold' : 'pickable'}`,
      price: offer.sold ? undefined : offer.price,
      onClick: () => actions.buyCard(offer.card.uid),
    }));
    if (offer.sold) row.lastChild.querySelector('.price')?.remove();
  }
  wrap.append(row);
  const actionsRow = el('div', 'choice-actions');
  const remove = el('button', 'choice-btn', `🗑️ Strip a card — ${run.shop.removalPrice} gold`);
  const removeNote = el('small', '', run.shop.removalUsed ? 'Already done here' : 'Remove one card from your deck for good');
  remove.append(removeNote);
  remove.disabled = run.shop.removalUsed || run.gold < run.shop.removalPrice;
  remove.addEventListener('click', () => actions.buyRemoval());
  actionsRow.append(remove);
  const leave = el('button', 'choice-btn', '🚪 Walk on');
  const leaveNote = el('small', '', 'Back to the map');
  leave.append(leaveNote);
  leave.addEventListener('click', () => actions.leaveShop());
  actionsRow.append(leave);
  wrap.append(actionsRow);
  return wrap;
}

function restScreen(run, actions) {
  const wrap = el('div', 'choice-screen');
  wrap.append(el('h2', '', '🔥 A Resting Alcove'));
  wrap.append(el('p', 'sub', 'A dry shelf above the waterline, and a fire that remembers being warm. Choose one.'));
  const actionsRow = el('div', 'choice-actions');
  const healAmount = Math.floor(run.maxHp * 0.3);
  const mend = el('button', 'choice-btn', `🛏️ Mend — heal ${healAmount} HP`);
  mend.append(el('small', '', `You are at ${run.hp}/${run.maxHp} HP`));
  mend.addEventListener('click', () => actions.restHeal());
  actionsRow.append(mend);
  const temper = el('button', 'choice-btn', '⚒️ Temper — upgrade a card');
  temper.append(el('small', '', 'Improve one card in your deck, permanently'));
  temper.addEventListener('click', () => actions.restTemper());
  actionsRow.append(temper);
  wrap.append(actionsRow);
  return wrap;
}

/* ---------------- end screens ---------------- */

function endScreen(run, won, actions) {
  const wrap = el('div', 'end-screen');
  wrap.append(el('h1', won ? 'won' : 'lost', won ? '☀️ THE BELL RINGS CLEAR' : '🕯️ THE LANTERN GOES OUT'));
  wrap.append(el('p', 'sub', won
    ? 'The Mother of Tides sinks back to her dreaming, and dawn finds the vault stairs dry.'
    : `The deep keeps another keeper, on floor ${run.depth + 1}. The next lantern is already lit.`));
  const s = runSummary(run);
  const grid = el('dl', 'statgrid');
  const rows = [
    ['Floors cleared', `${s.floors} of ${s.ofFloors}`],
    ['Time in the deep', s.time],
    ['Cards in deck', String(s.deckSize)],
    ['Battles won', String(s.battlesWon)],
    ['Foes snuffed', String(s.kills)],
    ['Gold gathered', String(s.goldEarned)],
  ];
  for (const [k, v] of rows) {
    grid.append(el('dt', '', k));
    grid.append(el('dd', '', v));
  }
  wrap.append(grid);
  const again = el('button', 'bigbtn', 'Light a New Lantern');
  again.addEventListener('click', () => actions.restart());
  wrap.append(again);
  return wrap;
}

/* ---------------- deck overlay ---------------- */

function deckOverlay(run, actions) {
  const view = run.deckView;
  const overlay = el('div', 'overlay');
  const titles = {
    look: ['🎴 Your Deck', `${run.deck.length} cards — click anywhere outside a card, or Close, to return`],
    remove: ['🗑️ Strip a Card', 'Choose the card to remove from your deck for good'],
    upgrade: ['⚒️ Temper a Card', 'Choose the card to upgrade'],
  };
  const [title, sub] = titles[view.purpose];
  overlay.append(el('h2', '', title));
  overlay.append(el('p', 'sub', sub));
  const row = el('div', 'cardrow');
  const sorted = [...run.deck].sort((a, b) => CARD_DEFS[a.id].cost - CARD_DEFS[b.id].cost);
  for (const card of sorted) {
    const pickable = view.purpose !== 'look' && !(view.purpose === 'upgrade' && card.upgraded);
    row.append(cardElement(card, {
      cls: pickable ? 'pickable' : '',
      onClick: pickable ? () => actions.pickDeckCard(card.uid) : undefined,
    }));
  }
  overlay.append(row);
  const close = el('button', 'choice-btn', 'Close');
  close.style.marginTop = '18px';
  close.addEventListener('click', () => actions.closeDeck());
  overlay.append(close);
  return overlay;
}

/* ---------------- root ---------------- */

export function renderApp(root, run, actions) {
  root.replaceChildren();
  if (run.screen !== 'title') root.append(topbar(run, actions));
  let screen;
  switch (run.screen) {
    case 'title': screen = titleScreen(run, actions); break;
    case 'map': screen = mapScreen(run, actions); break;
    case 'battle': screen = battleScreen(run, actions); break;
    case 'reward': screen = rewardScreen(run, actions); break;
    case 'shop': screen = shopScreen(run, actions); break;
    case 'rest': screen = restScreen(run, actions); break;
    case 'won': screen = endScreen(run, true, actions); break;
    case 'lost': screen = endScreen(run, false, actions); break;
    default: screen = titleScreen(run, actions);
  }
  root.append(screen);
  if (run.deckView) root.append(deckOverlay(run, actions));
  const status = document.getElementById('status');
  if (status) status.textContent = `Gloamvault, screen ${run.screen}, HP ${run.hp} of ${run.maxHp}.`;
}
