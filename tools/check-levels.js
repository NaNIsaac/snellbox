// Proves every level can be solved from its stored solution and is not already solved at the start,
// including with positions snapped to the 12.5 mm hole grid the game uses while dragging.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
vm.runInThisContext(
  ['engine.js', 'levels.js'].map(f => fs.readFileSync(path.join(root, f), 'utf8')).join('\n') +
    ';globalThis.Engine = Engine; globalThis.LEVELS = LEVELS;',
);

const GRID = 12.5;
const snap = v => Math.round(v / GRID) * GRID;
const pose = (L, at) => L.pieces.map(p => (at === 'sol' ? { ...p, ...p.sol } : { ...p, off: !!p.tray }));
const snapped = L => L.pieces.map(p => ({ ...p, ...p.sol, ...(p.move ? { x: snap(p.sol.x), y: snap(p.sol.y) } : {}) }));

const ids = new Set();
let failed = 0;
for (const L of LEVELS) {
  const problems = [];
  if (ids.has(L.id)) problems.push(`duplicate id ${L.id}`);
  ids.add(L.id);
  if (!Engine.trace(L, pose(L, 'sol')).solved) problems.push('solution does not solve');
  if (!Engine.trace(L, snapped(L)).solved) problems.push('grid-snapped solution does not solve');
  if (Engine.trace(L, pose(L, 'start')).solved) problems.push('already solved at start');
  if (problems.length) failed++;
  console.log(`${L.code.padEnd(4)} ${problems.length ? 'FAIL' : 'ok  '} ${L.name}${problems.length ? ': ' + problems.join(', ') : ''}`);
}
console.log(`${LEVELS.length - failed}/${LEVELS.length} levels pass`);
process.exit(failed ? 1 : 0);
