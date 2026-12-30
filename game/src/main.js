// Frostline Curling — game loop, input, HUD, match flow, screenshot scenes.
// A complete 4-end curling match: you are RUBY against an AZURE AI.
import {
  BACK_LINE_Y, ENDS, HACK, HOG_LINE_Y, HOUSE, MAX_AIM_DEG, MAX_POWER,
  MIN_POWER, SHEET, STONES_PER_TEAM_PER_END, TEAMS, W, H,
} from './config.js';
import { checkOutOfPlay, collide, distToButton, inHouse, makeStone, scoreEnd, stepStone } from './physics.js';
import { chooseThrow } from './ai.js';
import { drawAim, drawSheet, drawStones, drawSweepers, drawTrails } from './render.js';
import * as audio from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const $ = (id) => document.getElementById(id);
const statusEl = $('status');

const state = {
  phase: 'title', // title | aim | sliding | endScore | final
  end: 1,
  scores: { RUBY: 0, AZURE: 0 },
  hammer: 'RUBY',
  order: [],
  throwIndex: 0,
  stones: [],
  stonesLeft: { RUBY: STONES_PER_TEAM_PER_END, AZURE: STONES_PER_TEAM_PER_END },
  current: null,
  currentTeam: 'RUBY',
  aim: { angleDeg: 0, power: 320, turn: 0 },
  dragging: false,
  sweepHeld: false,
  sweeping: false,
  paused: false,
  aiStage: null, // 'think' | 'show' | null
  aiTimer: 0,
  aiAim: null,
  stats: { throws: 0, inHouse: 0, takeouts: 0, swept: 0, bestShot: null },
  endResults: [],
  lastEndResult: null,
  nextId: 1,
};

let toastTimer = null;

// ---------- match flow ----------

function newMatch() {
  state.scores = { RUBY: 0, AZURE: 0 };
  state.end = 1;
  state.hammer = 'RUBY';
  state.stats = { throws: 0, inHouse: 0, takeouts: 0, swept: 0, bestShot: null };
  state.endResults = [];
  startEnd();
}

function startEnd() {
  state.stones = [];
  state.throwIndex = 0;
  state.stonesLeft = { RUBY: STONES_PER_TEAM_PER_END, AZURE: STONES_PER_TEAM_PER_END };
  const nonHammer = state.hammer === 'RUBY' ? 'AZURE' : 'RUBY';
  state.order = [];
  for (let i = 0; i < STONES_PER_TEAM_PER_END * 2; i++) {
    state.order.push(i % 2 === 0 ? nonHammer : state.hammer);
  }
  hideOverlay();
  beginThrow();
}

function beginThrow() {
  if (state.throwIndex >= state.order.length) {
    finishEnd();
    return;
  }
  const team = state.order[state.throwIndex];
  state.currentTeam = team;
  state.stonesLeft[team] -= 1;
  const stone = makeStone(state.nextId++, team, HACK.x, HACK.y);
  state.stones.push(stone);
  state.current = stone;
  state.aim = { angleDeg: 0, power: 320, turn: 0 };
  state.phase = 'aim';
  state.aiStage = null;
  if (team === 'AZURE') {
    state.aiStage = 'think';
    state.aiTimer = 1.1;
  }
  updateHud();
  announce(`${team} to throw — end ${state.end} of ${ENDS}`);
}

function throwCurrent() {
  if (state.phase !== 'aim' || !state.current) return;
  const rad = (state.aim.angleDeg * Math.PI) / 180;
  state.current.vx = Math.sin(rad) * state.aim.power;
  state.current.vy = -Math.cos(rad) * state.aim.power;
  state.current.turn = state.aim.turn;
  state.current.moving = true;
  state.phase = 'sliding';
  state.stats.throws += 1;
  audio.playThrow();
  updateHud();
}

function anyMoving() {
  return state.stones.some((s) => s.moving && !s.removed);
}

function settleThrow() {
  audio.setSlide(0);
  audio.setSweep(false);
  state.sweeping = false;
  // Out-of-play rulings on the thrown stone (and anything knocked off).
  for (const s of state.stones) {
    if (s.removed) continue;
    const reason = checkOutOfPlay(s) || (s.y > SHEET.y1 ? 'side' : '');
    if (reason === 'hog') {
      s.removed = true;
      showToast('Hog-line violation — stone removed!');
    } else if (reason === 'back' || reason === 'side') {
      s.removed = true;
      showToast(`Stone ${reason === 'back' ? 'past the back line' : 'out the side'} — removed`);
    }
  }
  // Takeout credit: the thrown stone knocked an opponent stone out.
  state.stones = state.stones.filter((s) => !s.removed);
  state.throwIndex += 1;
  if (state.throwIndex >= state.order.length) {
    finishEnd();
  } else {
    beginThrow();
  }
}

function finishEnd() {
  const result = scoreEnd(state.stones);
  state.lastEndResult = result;
  state.endResults.push({ end: state.end, ...result });
  if (result.winner) {
    state.scores[result.winner] += result.points;
    if (result.winner === 'RUBY') audio.playScore();
  }
  // Hammer goes to the team that did not score; a blank end keeps it.
  if (result.winner) state.hammer = result.winner === 'RUBY' ? 'AZURE' : 'RUBY';
  state.phase = 'endScore';
  const inHouseNow = state.stones.filter((s) => inHouse(s)).length;
  state.stats.inHouse += inHouseNow;
  const rubyCount = state.stones.filter((s) => s.team === 'RUBY' && inHouse(s)).length;
  const azureCount = state.stones.filter((s) => s.team === 'AZURE' && inHouse(s)).length;
  const body = result.winner
    ? `<p class="big">${result.winner === 'RUBY' ? '🔴' : '🔵'} ${result.winner} scores ${result.points}</p>
       <p>End ${state.end}: ${rubyCount} RUBY stone${rubyCount === 1 ? '' : 's'} in the house, ${azureCount} AZURE.<br>
       Total — RUBY ${state.scores.RUBY} · AZURE ${state.scores.AZURE}. Hammer for the next end: ${state.hammer}.</p>`
    : `<p class="big">Blank end — no score</p>
       <p>End ${state.end}: nobody counted. Total — RUBY ${state.scores.RUBY} · AZURE ${state.scores.AZURE}.<br>
       Hammer stays with ${state.hammer}.</p>`;
  showOverlay(`END ${state.end} OF ${ENDS}`, 'House settled', body, state.end < ENDS ? 'Next end' : 'See final results', advanceFromEndScore);
  updateHud();
}

function advanceFromEndScore() {
  if (state.phase !== 'endScore') return;
  if (state.end < ENDS) {
    state.end += 1;
    startEnd();
  } else {
    showFinal();
  }
}

function showFinal() {
  state.phase = 'final';
  const { RUBY, AZURE } = state.scores;
  const winner = RUBY > AZURE ? 'RUBY' : AZURE > RUBY ? 'AZURE' : null;
  if (winner === 'RUBY') audio.playWin();
  else if (winner === 'AZURE') audio.playLose();
  const body = winner
    ? `<p class="big">${winner === 'RUBY' ? '🔴 RUBY WINS!' : '🔵 AZURE WINS!'}</p>
       <p>Final score — RUBY ${RUBY} · AZURE ${AZURE} over ${ENDS} ends.</p>
       <p>Your match: ${state.stats.throws} stones thrown, ${state.stats.inHouse} stones finished in the house, ${state.stats.swept} sweeps.</p>`
    : `<p class="big">A draw — ${RUBY} all!</p>
       <p>Final score — RUBY ${RUBY} · AZURE ${AZURE} over ${ENDS} ends. Dead even after ${state.stats.throws} stones.</p>`;
  showOverlay('FULL TIME', 'Frostline Curling', body, 'Play again', () => newMatch());
  updateHud();
}

// ---------- aiming ----------

function updateAimFromPointer(e) {
  const rect = canvas.getBoundingClientRect();
  const px = ((e.clientX - rect.left) / rect.width) * W;
  const py = ((e.clientY - rect.top) / rect.height) * H;
  const dx = px - HACK.x;
  const dy = HACK.y - py;
  let angleDeg = (Math.atan2(dx, Math.max(1, dy)) * 180) / Math.PI;
  angleDeg = Math.max(-MAX_AIM_DEG, Math.min(MAX_AIM_DEG, angleDeg));
  const dist = Math.hypot(dx, dy);
  const power = Math.max(MIN_POWER, Math.min(MAX_POWER, 150 + dist * 0.9));
  state.aim = { angleDeg, power, turn: angleDeg < -2 ? -1 : angleDeg > 2 ? 1 : 0 };
  updateHud();
}

// Quick no-collision simulation for the predicted stop marker.
function predictStop() {
  const probe = makeStone(-1, state.currentTeam, HACK.x, HACK.y);
  const rad = (state.aim.angleDeg * Math.PI) / 180;
  probe.vx = Math.sin(rad) * state.aim.power;
  probe.vy = -Math.cos(rad) * state.aim.power;
  probe.turn = state.aim.turn;
  probe.moving = true;
  for (let i = 0; i < 900; i++) {
    if (stepStone(probe, 1 / 60, false) === 'stop') break;
    if (probe.y < BACK_LINE_Y) break;
  }
  return { x: probe.x, y: probe.y };
}

// ---------- HUD / overlay / toast ----------

function updateHud() {
  $('hud-end').textContent = `${state.end} / ${ENDS}`;
  $('hud-hammer').textContent = `🔨 ${state.hammer}`;
  $('score-ruby').textContent = state.scores.RUBY;
  $('score-azure').textContent = state.scores.AZURE;
  $('hud-stones').textContent = `🔴 ${Math.max(0, state.stonesLeft.RUBY)} · 🔵 ${Math.max(0, state.stonesLeft.AZURE)}`;
  const turnEl = $('hud-turn');
  const hintEl = $('hud-hint');
  if (state.phase === 'aim') {
    turnEl.textContent = state.currentTeam === 'RUBY' ? 'RUBY to throw' : 'AZURE to throw';
    hintEl.textContent = state.currentTeam === 'RUBY'
      ? 'Drag from the stone to aim · release to throw · hold SPACE while sliding to sweep'
      : 'AZURE is thinking…';
  } else if (state.phase === 'sliding') {
    turnEl.textContent = 'Stone sliding…';
    hintEl.textContent = 'Hold SPACE or the mouse button to sweep!';
  } else if (state.phase === 'endScore') {
    turnEl.textContent = `End ${state.end} scored`;
    hintEl.textContent = '';
  } else if (state.phase === 'final') {
    turnEl.textContent = 'Match over';
    hintEl.textContent = '';
  } else {
    turnEl.textContent = 'Frostline Curling';
    hintEl.textContent = 'Drag from the stone to aim · release to throw';
  }
  const powerPct = state.phase === 'aim'
    ? ((state.aim.power - MIN_POWER) / (MAX_POWER - MIN_POWER)) * 100
    : 0;
  $('power-fill').style.width = `${powerPct}%`;
  $('power-num').textContent = state.phase === 'aim' ? Math.round(state.aim.power) : '—';
}

function showToast(text, ms = 2200) {
  const el = $('toast');
  el.textContent = text;
  el.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add('hidden'), ms);
}

function showOverlay(title, sub, bodyHtml, btnText, onBtn) {
  $('overlay-title').textContent = title;
  $('overlay-sub').textContent = sub;
  $('overlay-body').innerHTML = bodyHtml;
  const btn = $('overlay-btn');
  btn.textContent = btnText;
  btn.onclick = () => { audio.unlockAudio(); onBtn(); };
  $('overlay').classList.remove('hidden');
}

function hideOverlay() {
  $('overlay').classList.add('hidden');
}

function announce(text) {
  statusEl.textContent = text;
}

// ---------- update loop ----------

let lastT = 0;
function frame(t) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (t - lastT) / 1000 || 0.016);
  lastT = t;
  if (!state.paused) update(dt);
  render();
}

function update(dt) {
  // AI turn.
  if (state.phase === 'aim' && state.currentTeam === 'AZURE' && state.aiStage) {
    state.aiTimer -= dt;
    if (state.aiStage === 'think' && state.aiTimer <= 0) {
      state.aiAim = chooseThrow(state.stones, 'AZURE');
      state.aim = { ...state.aiAim };
      state.aiStage = 'show';
      state.aiTimer = 0.55;
      updateHud();
    } else if (state.aiStage === 'show' && state.aiTimer <= 0) {
      state.aiStage = null;
      throwCurrent();
    }
    return;
  }
  if (state.phase !== 'sliding') return;
  // Sweeping: mouse held or SPACE held while a stone slides.
  state.sweeping = state.sweepHeld && anyMoving();
  if (state.sweeping) state.stats.swept += 1;
  let maxSpeed = 0;
  for (const s of state.stones) {
    if (!s.moving || s.removed) continue;
    const before = Math.hypot(s.vx, s.vy);
    stepStone(s, dt, state.sweeping);
    maxSpeed = Math.max(maxSpeed, Math.hypot(s.vx, s.vy));
    // Out while flying: back line, sides, or off the bottom.
    if (!s.removed && (s.y < BACK_LINE_Y || s.x < SHEET.x0 + 13 || s.x > SHEET.x1 - 13 || s.y > SHEET.y1)) {
      s.out = true;
    }
    if (before > 60 && s.moving) audio.setSlide(Math.max(maxSpeed, before));
  }
  // Collisions between every pair.
  for (let i = 0; i < state.stones.length; i++) {
    for (let j = i + 1; j < state.stones.length; j++) {
      const a = state.stones[i];
      const b = state.stones[j];
      if (a.removed || b.removed) continue;
      collide(a, b, (impact) => {
        audio.playClick(Math.min(1, impact / 300));
        if (a === state.current || b === state.current) {
          const opp = a.team !== state.currentTeam ? a : b;
          if (opp && opp.team !== state.currentTeam && inHouse(opp)) state.stats.takeouts += 1;
        }
      });
    }
  }
  audio.setSlide(maxSpeed);
  $('sweep-badge').classList.toggle('hidden', !state.sweeping);
  audio.setSweep(state.sweeping);
  if (!anyMoving()) settleThrow();
}

function render() {
  drawSheet(ctx);
  drawTrails(ctx, state.stones);
  drawStones(ctx, state.stones, state.phase === 'aim' ? state.current?.id : null);
  if (state.phase === 'aim' && state.current && !state.paused) {
    drawAim(ctx, state.current.x, state.current.y, state.aim.angleDeg, state.aim.power, predictStop());
  }
  if (state.phase === 'sliding' && state.sweeping && state.current) {
    drawSweepers(ctx, state.current);
  }
}

// ---------- input ----------

canvas.addEventListener('pointerdown', (e) => {
  audio.unlockAudio();
  if (state.paused) return;
  if (state.phase === 'aim' && state.currentTeam === 'RUBY') {
    state.dragging = true;
    updateAimFromPointer(e);
  } else if (state.phase === 'sliding') {
    state.sweepHeld = true;
  }
});
canvas.addEventListener('pointermove', (e) => {
  if (state.dragging && state.phase === 'aim') updateAimFromPointer(e);
});
window.addEventListener('pointerup', () => {
  if (state.dragging) {
    state.dragging = false;
    if (state.phase === 'aim' && state.currentTeam === 'RUBY') throwCurrent();
  }
  state.sweepHeld = false;
});
window.addEventListener('keydown', (e) => {
  if (e.key === ' ' || e.key === 'Enter') {
    e.preventDefault();
    audio.unlockAudio();
    if (state.phase === 'title') { newMatch(); return; }
    if (state.phase === 'aim' && state.currentTeam === 'RUBY') throwCurrent();
    else if (state.phase === 'sliding') state.sweepHeld = true;
    else if (state.phase === 'endScore') advanceFromEndScore();
    else if (state.phase === 'final') newMatch();
  } else if (e.key === 'ArrowLeft' && state.phase === 'aim') {
    state.aim.angleDeg = Math.max(-MAX_AIM_DEG, state.aim.angleDeg - 1.5);
    state.aim.turn = state.aim.angleDeg < -2 ? -1 : state.aim.angleDeg > 2 ? 1 : 0;
    updateHud();
  } else if (e.key === 'ArrowRight' && state.phase === 'aim') {
    state.aim.angleDeg = Math.min(MAX_AIM_DEG, state.aim.angleDeg + 1.5);
    state.aim.turn = state.aim.angleDeg < -2 ? -1 : state.aim.angleDeg > 2 ? 1 : 0;
    updateHud();
  } else if (e.key === 'ArrowUp' && state.phase === 'aim') {
    state.aim.power = Math.min(MAX_POWER, state.aim.power + 12);
    updateHud();
  } else if (e.key === 'ArrowDown' && state.phase === 'aim') {
    state.aim.power = Math.max(MIN_POWER, state.aim.power - 12);
    updateHud();
  } else if (e.key === 'p' || e.key === 'P') {
    state.paused = !state.paused;
    showToast(state.paused ? 'Paused — press P to resume' : 'Resumed');
  } else if (e.key === 'm' || e.key === 'M') {
    audio.setMuted(!audio.isMuted());
    showToast(audio.isMuted() ? 'Muted' : 'Sound on');
  } else if (e.key === 'r' || e.key === 'R') {
    newMatch();
  }
});
window.addEventListener('keyup', (e) => {
  if (e.key === ' ') state.sweepHeld = false;
});

// ---------- screenshot scenes (?shot=) ----------

function setupShot(name) {
  hideOverlay();
  if (name === 'start') {
    newMatch();
    state.aim = { angleDeg: -6, power: 320, turn: -1 };
    updateHud();
  } else if (name === 'play') {
    newMatch();
    state.end = 2;
    state.scores = { RUBY: 1, AZURE: 0 };
    state.stonesLeft = { RUBY: 3, AZURE: 3 };
    state.stones = [];
    // A stone already in the house, one guard, then the live slider.
    const a = makeStone(state.nextId++, 'AZURE', 660, 192);
    const b = makeStone(state.nextId++, 'RUBY', 612, 232);
    const live = makeStone(state.nextId++, 'RUBY', 626, 430);
    live.vx = 8; live.vy = -235; live.turn = -1; live.moving = true;
    live.crossedHog = true;
    for (let i = 0; i < 26; i++) live.trail.push({ x: 640 + (626 - 640) * (i / 26), y: 690 - (690 - 430) * (i / 26) });
    state.stones = [a, b, live];
    state.current = live;
    state.phase = 'sliding';
    state.sweepHeld = true;
    state.throwIndex = 3;
    updateHud();
  } else if (name === 'end') {
    newMatch();
    state.end = 2;
    state.scores = { RUBY: 0, AZURE: 0 };
    state.stones = [
      makeStone(state.nextId++, 'RUBY', 640, 185),
      makeStone(state.nextId++, 'RUBY', 604, 222),
      makeStone(state.nextId++, 'AZURE', 700, 210),
      makeStone(state.nextId++, 'AZURE', 560, 262),
    ];
    state.throwIndex = 8;
    finishEnd();
  } else if (name === 'final') {
    newMatch();
    state.end = 4;
    state.scores = { RUBY: 5, AZURE: 3 };
    state.stats = { throws: 32, inHouse: 11, takeouts: 3, swept: 214, bestShot: null };
    showFinal();
  }
}

// ---------- test hooks (Playwright playtest + screenshots) ----------

window.__frostline = {
  version: '1.0.0',
  state: () => ({
    phase: state.phase,
    end: state.end,
    scores: { ...state.scores },
    hammer: state.hammer,
    throwIndex: state.throwIndex,
    stonesLeft: { ...state.stonesLeft },
    currentTeam: state.currentTeam,
    aim: { ...state.aim },
    sweeping: state.sweeping,
    stones: state.stones.map((s) => ({
      id: s.id, team: s.team, x: Math.round(s.x), y: Math.round(s.y),
      moving: s.moving, removed: s.removed, trail: s.trail.length,
    })),
  }),
  start: () => newMatch(),
  aim: (angleDeg, power, turn = 0) => {
    state.aim = { angleDeg, power, turn };
    updateHud();
  },
  throwStone: () => throwCurrent(),
  setSweep: (b) => { state.sweepHeld = !!b; },
  nextEnd: () => advanceFromEndScore(),
  scene: (name) => setupShot(name),
};

// ---------- boot ----------

showOverlay(
  'FROSTLINE CURLING',
  'Slide · Sweep · Score',
  `<p>Four ends, four stones a side, one house. You are <b class="ruby">RUBY</b>; the <b class="azure">AZURE</b> AI throws back.</p>
   <p>Drag from the stone to aim, release to throw. While your stone slides, hold <b>SPACE</b> or the mouse to sweep — sweeping carries it farther and straighter. Stones in the rings count; closest to the button takes the end. Hammer (last stone) goes to the team that did not score.</p>`,
  'Start game',
  () => newMatch(),
);
updateHud();
requestAnimationFrame(frame);

const params = new URLSearchParams(window.location.search);
if (params.get('shot')) setupShot(params.get('shot'));
