// Boot and wiring for Gloamvault: hold the run state, translate clicks and
// keys into engine calls (run.js), repaint (render.js), and float the combat
// numbers the engine queued. With ?shot=<scene>&seed=N it stages one scene
// for the maker's screenshots instead and flags window.__shotReady.

import {
  buyRemoval, buyShopCard, closeDeckView, createRun, endTurn, enterNode,
  leaveShop, pickDeckCard, playCard, restHeal, restTemper, skipReward, takeRewardCard,
} from './run.js';
import { renderApp } from './render.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const root = document.getElementById('app');
let run = shotName ? stageShot(shotName, seed) ?? createRun(seed) : createRun(seed);
if (!shotName) run.screen = 'title';

function showFx() {
  if (!run.fx.length) return;
  const layer = document.createElement('div');
  layer.className = 'fx-layer';
  run.fx.forEach((fx, i) => {
    const anchor = document.querySelector(`[data-fx-anchor="${fx.at}"]`);
    if (!anchor) return;
    const rect = anchor.getBoundingClientRect();
    const span = document.createElement('span');
    span.className = `fx ${fx.kind}`;
    span.textContent = fx.text;
    span.style.left = `${rect.left + rect.width / 2 - 24}px`;
    span.style.top = `${rect.top + 6 + i * 30}px`;
    layer.append(span);
  });
  document.body.append(layer);
  run.fx = [];
  setTimeout(() => layer.remove(), 1150);
}

function repaint() {
  renderApp(root, run, actions);
  showFx();
}

const actions = {
  startRun() {
    run.screen = 'map';
    repaint();
  },
  restart() {
    run = createRun(Math.floor(Math.random() * 4294967296));
    run.screen = 'map';
    repaint();
  },
  enterNode(nodeId) {
    const node = run.map.byId.get(nodeId);
    if (node) enterNode(run, node);
    repaint();
  },
  clickCard(uid) {
    const b = run.battle;
    if (!b) return;
    if (b.selectedUid === uid) b.selectedUid = null;
    else playCard(run, uid);
    repaint();
  },
  playSelected(enemyUid) {
    if (run.battle && run.battle.selectedUid !== null) playCard(run, run.battle.selectedUid, enemyUid);
    repaint();
  },
  endTurn() {
    endTurn(run);
    repaint();
  },
  takeReward(uid) { takeRewardCard(run, uid); repaint(); },
  skipReward() { skipReward(run); repaint(); },
  buyCard(uid) { buyShopCard(run, uid); repaint(); },
  buyRemoval() { buyRemoval(run); repaint(); },
  leaveShop() { leaveShop(run); repaint(); },
  restHeal() { restHeal(run); repaint(); },
  restTemper() { restTemper(run); repaint(); },
  openDeck() {
    if (!run.deckView) run.deckView = { purpose: 'look' };
    repaint();
  },
  pickDeckCard(uid) { pickDeckCard(run, uid); repaint(); },
  closeDeck() { closeDeckView(run); repaint(); },
};

window.addEventListener('keydown', (event) => {
  if (run.screen !== 'battle' || !run.battle) return;
  if (event.key === 'e' || event.key === 'E' || event.key === 'Enter') {
    actions.endTurn();
    return;
  }
  const n = Number.parseInt(event.key, 10);
  if (n >= 1 && n <= run.battle.hand.length) {
    actions.clickCard(run.battle.hand[n - 1].uid);
  }
});

repaint();

if (shotName) {
  requestAnimationFrame(() => requestAnimationFrame(() => {
    window.__shotReady = true;
  }));
}
