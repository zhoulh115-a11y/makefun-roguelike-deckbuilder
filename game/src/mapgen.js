// The descent map: nine floors of branching rooms. Floor 0 is where the
// Lanternkeeper steps in, floor 7 is the Resting Alcove row, floor 8 is the
// Mother of Tides. Every node links to one or two nodes on the floor below,
// and every node below is reachable, so no road is a dead end on paper.

export const NODE_KINDS = {
  battle: { glyph: '⚔️', label: 'Battle' },
  elite: { glyph: '👹', label: 'Elite' },
  shop: { glyph: '🧺', label: "Peddler's Stall" },
  rest: { glyph: '🔥', label: 'Resting Alcove' },
  boss: { glyph: '🦑', label: 'Mother of Tides' },
};

const ROW_COUNTS = [2, 3, 2, 3, 2, 3, 2, 2, 1];
export const FLOOR_COUNT = ROW_COUNTS.length;

function kindFor(rng, row, col) {
  if (row === FLOOR_COUNT - 1) return 'boss';
  if (row === FLOOR_COUNT - 2) return 'rest';
  if (row === 0) return 'battle';
  const roll = rng.nextFloat();
  if (row >= 3 && roll < 0.18) return 'elite';
  if (roll < 0.36) return 'shop';
  return 'battle';
}

export function generateMap(rng) {
  const rows = [];
  let id = 0;
  for (let r = 0; r < FLOOR_COUNT; r++) {
    const count = ROW_COUNTS[r];
    const row = [];
    for (let c = 0; c < count; c++) {
      row.push({
        id: id++, row: r, col: c,
        kind: kindFor(rng, r, c),
        x: (c + 1) / (count + 1),
        y: r / (FLOOR_COUNT - 1),
        edges: [], done: false,
      });
    }
    rows.push(row);
  }
  // Link each node to the nearest node(s) below; then repair any node below
  // that nobody points at, so every room can be entered.
  for (let r = 0; r < FLOOR_COUNT - 1; r++) {
    const below = rows[r + 1];
    for (const node of rows[r]) {
      const byDistance = [...below].sort((a, b) => Math.abs(a.x - node.x) - Math.abs(b.x - node.x));
      node.edges.push(byDistance[0].id);
      if (below.length > 1 && rng.nextFloat() < 0.45 && byDistance[1]) node.edges.push(byDistance[1].id);
    }
    for (const target of below) {
      const hasIncoming = rows[r].some((n) => n.edges.includes(target.id));
      if (!hasIncoming) {
        const nearest = [...rows[r]].sort((a, b) => Math.abs(a.x - target.x) - Math.abs(b.x - target.x))[0];
        nearest.edges.push(target.id);
      }
    }
  }
  // Guarantee the interesting rooms exist: if chance dealt no peddler and no
  // elite, promote a plain battle room in the middle floors to each.
  const midBattles = rows.slice(2, 7).flat().filter((n) => n.kind === 'battle');
  const all = rows.flat();
  if (!all.some((n) => n.kind === 'shop') && midBattles.length > 0) {
    rng.pick(midBattles).kind = 'shop';
  }
  const elitePool = rows.slice(3, 7).flat().filter((n) => n.kind === 'battle');
  if (!all.some((n) => n.kind === 'elite') && elitePool.length > 0) {
    rng.pick(elitePool).kind = 'elite';
  }
  const byId = new Map();
  for (const row of rows) for (const node of row) byId.set(node.id, node);
  return { rows, byId };
}

// The nodes the player may enter next: the first floor at the start, else the
// rooms the current room's roads lead to.
export function reachableNodes(map, currentNodeId) {
  if (currentNodeId === null || currentNodeId === undefined) return map.rows[0];
  const current = map.byId.get(currentNodeId);
  return current.edges.map((id) => map.byId.get(id));
}
