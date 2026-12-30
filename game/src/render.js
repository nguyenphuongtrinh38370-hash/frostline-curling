// Frostline Curling — canvas rendering: sheet, house, stones, aim, sweepers.
import { BACK_LINE_Y, HACK, HOG_LINE_Y, HOUSE, SHEET, STONE_R, TEE_LINE_Y, TEAMS, W, H } from './config.js';

// Seeded pebble dots so the ice looks the same every load.
const pebbles = [];
{
  let seed = 20261230;
  const rnd = () => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    return seed / 0x7fffffff;
  };
  for (let i = 0; i < 260; i++) {
    pebbles.push({ x: SHEET.x0 + 8 + rnd() * (SHEET.x1 - SHEET.x0 - 16), y: SHEET.y0 + 8 + rnd() * (SHEET.y1 - SHEET.y0 - 16), r: 0.8 + rnd() * 1.4 });
  }
}

export function drawSheet(ctx) {
  // Surroundings.
  ctx.fillStyle = '#0b1c2c';
  ctx.fillRect(0, 0, W, H);
  // Ice.
  const g = ctx.createLinearGradient(0, SHEET.y0, 0, SHEET.y1);
  g.addColorStop(0, '#e8f4fa');
  g.addColorStop(0.5, '#d5e9f4');
  g.addColorStop(1, '#c4dcee');
  ctx.fillStyle = g;
  ctx.fillRect(SHEET.x0, SHEET.y0, SHEET.x1 - SHEET.x0, SHEET.y1 - SHEET.y0);
  // Pebble texture.
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  for (const p of pebbles) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Sheet border.
  ctx.strokeStyle = '#16456b';
  ctx.lineWidth = 3;
  ctx.strokeRect(SHEET.x0, SHEET.y0, SHEET.x1 - SHEET.x0, SHEET.y1 - SHEET.y0);
  // Centre line.
  ctx.strokeStyle = 'rgba(200,60,60,0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(HOUSE.x, SHEET.y0);
  ctx.lineTo(HOUSE.x, SHEET.y1);
  ctx.stroke();
  // Tee line through the house.
  ctx.beginPath();
  ctx.moveTo(SHEET.x0, TEE_LINE_Y);
  ctx.lineTo(SHEET.x1, TEE_LINE_Y);
  ctx.stroke();
  // Hog line.
  ctx.strokeStyle = '#c23c3c';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(SHEET.x0, HOG_LINE_Y);
  ctx.lineTo(SHEET.x1, HOG_LINE_Y);
  ctx.stroke();
  ctx.fillStyle = '#c23c3c';
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('HOG LINE', SHEET.x0 + 8, HOG_LINE_Y - 8);
  // Back line.
  ctx.strokeStyle = '#16456b';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(SHEET.x0, BACK_LINE_Y);
  ctx.lineTo(SHEET.x1, BACK_LINE_Y);
  ctx.stroke();
  // House rings: 12ft red, 8ft white, 4ft blue, button white.
  const rings = [
    { r: HOUSE.r12, c: '#d23c3c' },
    { r: HOUSE.r8, c: '#f4f8fb' },
    { r: HOUSE.r4, c: '#2f6fb2' },
    { r: HOUSE.button, c: '#f4f8fb' },
  ];
  for (const ring of rings) {
    ctx.beginPath();
    ctx.arc(HOUSE.x, HOUSE.y, ring.r, 0, Math.PI * 2);
    ctx.fillStyle = ring.c;
    ctx.fill();
    ctx.strokeStyle = 'rgba(20,60,90,0.25)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  // Hack footholds.
  ctx.fillStyle = '#22303c';
  for (const dx of [-26, 26]) {
    ctx.beginPath();
    ctx.roundRect(HACK.x + dx - 9, HACK.y - 7, 18, 14, 4);
    ctx.fill();
  }
  // Sheet labels.
  ctx.fillStyle = 'rgba(22,69,107,0.75)';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('FROSTLINE  ·  SHEET 1', HOUSE.x, SHEET.y1 - 14);
}

export function drawTrails(ctx, stones) {
  for (const s of stones) {
    if (!s.trail || s.trail.length < 2) continue;
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(s.trail[0].x, s.trail[0].y);
    for (const p of s.trail) ctx.lineTo(p.x, p.y);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,209,102,0.5)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(s.trail[0].x, s.trail[0].y);
    for (const p of s.trail) ctx.lineTo(p.x, p.y);
    ctx.stroke();
  }
}

export function drawStones(ctx, stones, currentId) {
  for (const s of stones) {
    if (s.removed) continue;
    ctx.save();
    if (s.out) ctx.globalAlpha = 0.35;
    // Shadow.
    ctx.beginPath();
    ctx.arc(s.x + 2, s.y + 3, STONE_R, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(10,30,45,0.25)';
    ctx.fill();
    // Body.
    const team = TEAMS[s.team];
    const g = ctx.createRadialGradient(s.x - 4, s.y - 5, 2, s.x, s.y, STONE_R);
    g.addColorStop(0, '#fdfdfd');
    g.addColorStop(0.55, '#cfd8de');
    g.addColorStop(1, '#9fb0ba');
    ctx.beginPath();
    ctx.arc(s.x, s.y, STONE_R, 0, Math.PI * 2);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = team.color;
    ctx.stroke();
    // Handle: coloured band showing the team and the turn.
    ctx.beginPath();
    ctx.arc(s.x, s.y, 6.5, 0, Math.PI * 2);
    ctx.fillStyle = team.color;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(s.x, s.y, 2.5, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    // Current stone marker.
    if (s.id === currentId) {
      ctx.beginPath();
      ctx.arc(s.x, s.y, STONE_R + 5, 0, Math.PI * 2);
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([6, 4]);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();
  }
}

export function drawAim(ctx, x, y, angleDeg, power, predicted) {
  const rad = (angleDeg * Math.PI) / 180;
  const dx = Math.sin(rad);
  const dy = -Math.cos(rad);
  // Dotted aim line.
  ctx.save();
  ctx.strokeStyle = 'rgba(255,209,102,0.95)';
  ctx.lineWidth = 3;
  ctx.setLineDash([10, 8]);
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + dx * 170, y + dy * 170);
  ctx.stroke();
  ctx.setLineDash([]);
  // Arrowhead.
  const ax = x + dx * 170;
  const ay = y + dy * 170;
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.moveTo(ax + dx * 14, ay + dy * 14);
  ctx.lineTo(ax - dy * 8, ay + dx * 8);
  ctx.lineTo(ax + dy * 8, ay - dx * 8);
  ctx.closePath();
  ctx.fill();
  // Predicted stop point.
  if (predicted) {
    ctx.strokeStyle = 'rgba(255,209,102,0.9)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(predicted.x, predicted.y, 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(predicted.x - 14, predicted.y);
    ctx.lineTo(predicted.x + 14, predicted.y);
    ctx.moveTo(predicted.x, predicted.y - 14);
    ctx.lineTo(predicted.x, predicted.y + 14);
    ctx.stroke();
  }
  ctx.restore();
}

// Two sweepers with brooms just ahead of the sliding stone.
export function drawSweepers(ctx, stone) {
  if (!stone || !stone.moving) return;
  const dir = Math.atan2(stone.vy, stone.vx);
  const ahead = 26;
  const bx = stone.x + Math.cos(dir) * ahead;
  const by = stone.y + Math.sin(dir) * ahead;
  const perp = dir + Math.PI / 2;
  for (const side of [-1, 1]) {
    const px = bx + Math.cos(perp) * 20 * side;
    const py = by + Math.sin(perp) * 20 * side;
    // Broom handle.
    ctx.strokeStyle = '#7a4a21';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(px - Math.cos(dir) * 26, py - Math.sin(dir) * 26);
    ctx.lineTo(px + Math.cos(dir) * 10, py + Math.sin(dir) * 10);
    ctx.stroke();
    // Broom head.
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.arc(px + Math.cos(dir) * 12, py + Math.sin(dir) * 12, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#b98a1d';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    // Sweeper dot (head).
    ctx.beginPath();
    ctx.arc(px - Math.cos(dir) * 30, py - Math.sin(dir) * 30, 6, 0, Math.PI * 2);
    ctx.fillStyle = '#2f6fb2';
    ctx.fill();
  }
}
