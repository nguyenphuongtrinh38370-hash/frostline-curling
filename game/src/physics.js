// Frostline Curling — stone physics: friction, curl, collisions, scoring.
import {
  BACK_LINE_Y, CURL_ACCEL, FRICTION, HOG_LINE_Y, HOUSE, RESTITUTION,
  SHEET, STONE_R, STOP_SPEED, SWEEP_FRICTION,
} from './config.js';

export function makeStone(id, team, x, y) {
  return {
    id, team, x, y, vx: 0, vy: 0,
    moving: false, turn: 0, // -1 curls left, +1 curls right, 0 straight
    trail: [], // swept-ice marks [{x, y}] while sweeping
    removed: false, removeReason: '',
    crossedHog: false,
  };
}

export function distToButton(s) {
  return Math.hypot(s.x - HOUSE.x, s.y - HOUSE.y);
}

export function inHouse(s) {
  return distToButton(s) <= HOUSE.r12;
}

// One integration step for a moving stone. `sweeping` halves friction.
// Returns 'slide' while moving, 'stop' when it comes to rest.
export function stepStone(s, dt, sweeping) {
  const speed = Math.hypot(s.vx, s.vy);
  if (speed < STOP_SPEED) {
    s.vx = 0; s.vy = 0; s.moving = false;
    return 'stop';
  }
  // Curl: sideways accel, perpendicular to travel, direction by handle turn.
  if (s.turn !== 0) {
    const px = -s.vy / speed; // perpendicular unit vector
    const py = s.vx / speed;
    s.vx += px * CURL_ACCEL * s.turn * dt;
    s.vy += py * CURL_ACCEL * s.turn * dt;
  }
  // Friction along the direction of travel.
  const fric = FRICTION * (sweeping ? SWEEP_FRICTION : 1);
  const decel = fric * dt;
  const ns = Math.max(0, speed - decel);
  s.vx = (s.vx / speed) * ns;
  s.vy = (s.vy / speed) * ns;
  s.x += s.vx * dt;
  s.y += s.vy * dt;
  if (sweeping) s.trail.push({ x: s.x, y: s.y });
  if (s.y < HOG_LINE_Y) s.crossedHog = true;
  if (Math.hypot(s.vx, s.vy) < STOP_SPEED) {
    s.vx = 0; s.vy = 0; s.moving = false;
    return 'stop';
  }
  return 'slide';
}

// Equal-mass elastic collision between two stones. Returns true on a hit.
export function collide(a, b, onHit) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.hypot(dx, dy);
  const min = STONE_R * 2;
  if (d >= min || d === 0) return false;
  const nx = dx / d;
  const ny = dy / d;
  // Separate overlap so they do not stick.
  const overlap = (min - d) / 2;
  a.x -= nx * overlap; a.y -= ny * overlap;
  b.x += nx * overlap; b.y += ny * overlap;
  // Exchange the velocity component along the normal.
  const rvx = b.vx - a.vx;
  const rvy = b.vy - a.vy;
  const velAlong = rvx * nx + rvy * ny;
  if (velAlong > 0) return false; // already separating
  const j = -(1 + RESTITUTION) * velAlong / 2;
  const ix = j * nx;
  const iy = j * ny;
  const aWasMoving = a.moving || Math.hypot(a.vx, a.vy) > 0;
  const bWasMoving = b.moving || Math.hypot(b.vx, b.vy) > 0;
  a.vx -= ix; a.vy -= iy;
  b.vx += ix; b.vy += iy;
  if (Math.hypot(a.vx, a.vy) > STOP_SPEED) a.moving = true;
  if (Math.hypot(b.vx, b.vy) > STOP_SPEED) b.moving = true;
  if (onHit) onHit(Math.abs(velAlong), aWasMoving, bWasMoving);
  return true;
}

// Out-of-play rules: past the back line, off the side, or a hog-line violation
// (stopped before the hog line). Marks the stone removed; returns a reason or ''.
export function checkOutOfPlay(s) {
  if (s.removed) return '';
  if (s.y < BACK_LINE_Y) { s.removed = true; s.removeReason = 'past the back line'; return 'back'; }
  if (s.x < SHEET.x0 + STONE_R || s.x > SHEET.x1 - STONE_R) {
    s.removed = true; s.removeReason = 'out the side'; return 'side';
  }
  if (!s.moving && !s.crossedHog) {
    s.removed = true; s.removeReason = 'hog-line violation'; return 'hog';
  }
  return '';
}

// Score an end: stones in the house, closest to the button wins the count.
// Returns { winner: 'RUBY'|'AZURE'|null, points, ruby: n, azure: n }.
export function scoreEnd(stones) {
  const live = stones.filter((s) => !s.removed && inHouse(s));
  const byTeam = { RUBY: [], AZURE: [] };
  for (const s of live) byTeam[s.team].push(distToButton(s));
  byTeam.RUBY.sort((a, b) => a - b);
  byTeam.AZURE.sort((a, b) => a - b);
  if (byTeam.RUBY.length === 0 && byTeam.AZURE.length === 0) {
    return { winner: null, points: 0, ruby: 0, azure: 0 };
  }
  if (byTeam.RUBY.length === 0) return { winner: 'AZURE', points: byTeam.AZURE.length, ruby: 0, azure: byTeam.AZURE.length };
  if (byTeam.AZURE.length === 0) return { winner: 'RUBY', points: byTeam.RUBY.length, ruby: byTeam.RUBY.length, azure: 0 };
  const bestR = byTeam.RUBY[0];
  const bestA = byTeam.AZURE[0];
  if (bestR < bestA) {
    const points = byTeam.RUBY.filter((d) => d < bestA).length;
    return { winner: 'RUBY', points, ruby: byTeam.RUBY.length, azure: byTeam.AZURE.length };
  }
  const points = byTeam.AZURE.filter((d) => d < bestR).length;
  return { winner: 'AZURE', points, ruby: byTeam.RUBY.length, azure: byTeam.AZURE.length };
}
