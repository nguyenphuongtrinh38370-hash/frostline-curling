// Frostline Curling — the AZURE opponent: draws, guards and takeouts.
import { AI, FRICTION, HACK, HOUSE, MAX_POWER, MIN_POWER } from './config.js';
import { distToButton, inHouse } from './physics.js';

function gauss() {
  let u = 0;
  let v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

// Pick a throw for `team`. Returns { angleDeg, power, turn }.
export function chooseThrow(stones, team) {
  const opp = team === 'RUBY' ? 'AZURE' : 'RUBY';
  const live = stones.filter((s) => !s.removed);
  const oppInHouse = live.filter((s) => s.team === opp && inHouse(s));
  const myInHouse = live.filter((s) => s.team === team && inHouse(s));
  const oppBest = oppInHouse.length ? Math.min(...oppInHouse.map(distToButton)) : Infinity;
  const myBest = myInHouse.length ? Math.min(...myInHouse.map(distToButton)) : Infinity;

  let tx = HOUSE.x;
  let ty = HOUSE.y;
  let arrive = 0; // speed to still have on arrival (takeouts only)
  if (oppInHouse.length && oppBest < myBest && Math.random() < AI.takeoutChance) {
    // Takeout: aim at the opponent's closest stone, arrive with pace.
    const t = oppInHouse.reduce((a, b) => (distToButton(a) < distToButton(b) ? a : b));
    tx = t.x;
    ty = t.y;
    arrive = 120;
  } else if (myBest < Infinity && myBest < 25 && Math.random() < 0.3) {
    // Guard: park in front of the house while ahead.
    tx = HOUSE.x + (Math.random() * 80 - 40);
    ty = HOUSE.y + 150;
    arrive = 0;
  } else {
    // Draw to the button, with human-like error.
    tx = HOUSE.x + gauss() * AI.aimSigma;
    ty = HOUSE.y + gauss() * AI.aimSigma * 0.7;
    arrive = 0;
  }

  const dx = tx - HACK.x;
  const dy = HACK.y - ty;
  let angleDeg = (Math.atan2(dx, dy) * 180) / Math.PI;
  angleDeg = Math.max(-14, Math.min(14, angleDeg));
  const d = Math.hypot(dx, dy);
  let power = Math.sqrt(2 * FRICTION * d + arrive * arrive);
  power *= 1 + gauss() * AI.powerSigma;
  power = Math.max(MIN_POWER, Math.min(MAX_POWER, power));
  const turn = angleDeg < -2 ? -1 : angleDeg > 2 ? 1 : 0;
  return { angleDeg, power, turn };
}
