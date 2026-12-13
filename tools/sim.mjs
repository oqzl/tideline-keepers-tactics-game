// sim.mjs — balance check: both sides play planUnitAction against each other
// for N seeded games and report the keeper win rate and game length. Run with
//   node tools/sim.mjs [games]
import { createGame, activeUnit, advanceTurn, checkWinner, applyMove, applyAttack, applyHeal, applyWait } from '../game/src/engine.js';
import { planUnitAction } from '../game/src/ai.js';

const games = Number(process.argv[2] ?? 300);
let keeperWins = 0, stormWins = 0, totalRounds = 0, stalemates = 0;

for (let g = 0; g < games; g++) {
  const state = createGame(1000 + g);
  let guard = 0;
  while (!checkWinner(state) && guard++ < 600) {
    const unit = activeUnit(state);
    if (!unit || !unit.alive) { advanceTurn(state); continue; }
    const plan = planUnitAction(state, unit);
    if (plan.moveTo) applyMove(state, unit, plan.moveTo.x, plan.moveTo.y);
    if (plan.healId) {
      const t = state.units.find((u) => u.id === plan.healId);
      if (t) applyHeal(state, unit, t);
    } else if (plan.targetId) {
      const t = state.units.find((u) => u.id === plan.targetId);
      if (t && t.alive) applyAttack(state, unit, t);
    } else applyWait(state, unit);
    if (!checkWinner(state)) advanceTurn(state);
  }
  totalRounds += state.round;
  if (state.winner === 'keepers') keeperWins++;
  else if (state.winner === 'storm') stormWins++;
  else stalemates++;
}
console.log(`games=${games} keeperWins=${keeperWins} (${(100 * keeperWins / games).toFixed(1)}%) stormWins=${stormWins} stalemates=${stalemates} avgRounds=${(totalRounds / games).toFixed(1)}`);
