// render.js — one job: draw everything on the canvas. The pitch with its
// marked areas, the stands and the crowd, the two goals, the players in
// their kits, the ball, the scoreboard and clock, the GOAL! banner, and
// every screen: menu, tactics, league table, full-time and the cup-final
// win screen. No game logic lives here — it only draws the state it is
// handed.

import { GAME_TITLE, GOAL_MOUTH, PITCH } from './config.js';
import { clockText, scoreboardText } from './match.js';
import { playerOverall, playerShortName, starters } from './players.js';
import { clubById, formationByName } from './teams.js';

const W = 1280;
const H = 720;

function font(size, weight = 'bold') {
  return `${weight} ${size}px Arial, Helvetica, sans-serif`;
}

function text(ctx, str, x, y, size, color, align = 'center', weight = 'bold') {
  ctx.font = font(size, weight);
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

function outlineText(ctx, str, x, y, size, color, stroke = '#000000', align = 'center') {
  ctx.font = font(size);
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.lineWidth = Math.max(3, size / 8);
  ctx.strokeStyle = stroke;
  ctx.strokeText(str, x, y);
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

/** Rounded rectangle path. */
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// ---------------------------------------------------------------- pitch

/** The stands: rows of crowd dots around the pitch that bounce with the
 * crowd's excitement level. */
export function drawCrowd(ctx, excitement, tick) {
  const colors = ['#f8f9fa', '#ffd60a', '#e63946', '#4361ee', '#2a9d8f', '#ff8500', '#b5179e', '#80ed99'];
  for (let side = 0; side < 4; side++) {
    const horizontal = side < 2;
    const count = horizontal ? 46 : 26;
    for (let i = 0; i < count; i++) {
      const t = i / (count - 1);
      let x; let y;
      if (side === 0) { x = PITCH.x + t * PITCH.w; y = PITCH.y - 26; }
      else if (side === 1) { x = PITCH.x + t * PITCH.w; y = PITCH.y + PITCH.h + 26; }
      else if (side === 2) { x = PITCH.x - 26; y = PITCH.y + t * PITCH.h; }
      else { x = PITCH.x + PITCH.w + 26; y = PITCH.y + t * PITCH.h; }
      const bounce = excitement > 0.6 ? Math.abs(Math.sin(tick * 0.35 + i * 0.7)) * 9 * excitement : 0;
      ctx.fillStyle = colors[(i * 7 + side * 3) % colors.length];
      ctx.beginPath();
      ctx.arc(x, y - bounce, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/** The pitch: mown stripes, touchlines, halfway line, centre circle,
 * penalty boxes, six-yard boxes, penalty spots, corner arcs, and goals. */
export function drawPitch(ctx) {
  // Stadium floor.
  ctx.fillStyle = '#0d2818';
  ctx.fillRect(0, 0, W, H);
  // Grass stripes.
  for (let i = 0; i < 12; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#2e8b57' : '#279252';
    ctx.fillRect(PITCH.x + (i * PITCH.w) / 12, PITCH.y, PITCH.w / 12, PITCH.h);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 3;
  // Touchlines and halfway line.
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
  ctx.beginPath();
  ctx.moveTo(PITCH.x + PITCH.w / 2, PITCH.y);
  ctx.lineTo(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h);
  ctx.stroke();
  // Centre circle and spot.
  ctx.beginPath();
  ctx.arc(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2, 72, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2, 4, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  const cy = PITCH.y + PITCH.h / 2;
  // Penalty boxes (150 deep, 300 tall), six-yard boxes and penalty spots.
  for (const left of [true, false]) {
    const bx = left ? PITCH.x : PITCH.x + PITCH.w - 150;
    ctx.strokeRect(bx, cy - 150, 150, 300);
    const sx = left ? PITCH.x : PITCH.x + PITCH.w - 60;
    ctx.strokeRect(sx, cy - 90, 60, 180);
    ctx.beginPath();
    ctx.arc(left ? PITCH.x + 108 : PITCH.x + PITCH.w - 108, cy, 4, 0, Math.PI * 2);
    ctx.fill();
    // Corner arcs.
    const cx = left ? PITCH.x : PITCH.x + PITCH.w;
    for (const top of [true, false]) {
      const cyy = top ? PITCH.y : PITCH.y + PITCH.h;
      ctx.beginPath();
      ctx.arc(cx, cyy, 14, top ? 0 : Math.PI, top ? Math.PI / 2 : Math.PI * 1.5);
      ctx.stroke();
    }
  }
  // Goals: white posts and net, drawn outside the touchlines.
  for (const left of [true, false]) {
    const gx = left ? PITCH.x - 34 : PITCH.x + PITCH.w;
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(gx, cy - GOAL_MOUTH / 2, 34, GOAL_MOUTH);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.strokeRect(gx, cy - GOAL_MOUTH / 2, 34, GOAL_MOUTH);
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    for (let i = 1; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(gx + (i * 34) / 4, cy - GOAL_MOUTH / 2);
      ctx.lineTo(gx + (i * 34) / 4, cy + GOAL_MOUTH / 2);
      ctx.stroke();
    }
  }
}

// ---------------------------------------------------------------- match

/** One player: a kit-coloured disc, shirt number, stamina ring when tired,
 * and a marker under the human-controlled player. */
function drawPlayer(ctx, mp, club, controlled) {
  const r = mp.role === 'GK' ? 15 : 13;
  if (controlled) {
    ctx.strokeStyle = '#ffd60a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(mp.x, mp.y, r + 6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffd60a';
    ctx.beginPath();
    ctx.moveTo(mp.x, mp.y - r - 14);
    ctx.lineTo(mp.x - 6, mp.y - r - 24);
    ctx.lineTo(mp.x + 6, mp.y - r - 24);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(mp.x + 2, mp.y + r - 2, r * 0.9, r * 0.35, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = mp.role === 'GK' ? '#ffd60a' : club.shirt;
  ctx.strokeStyle = club.trim;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(mp.x, mp.y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  text(ctx, String(mp.player.number), mp.x, mp.y + 1, 13, '#ffffff');
  // A red ring under a tired player warns the manager to substitute.
  if (mp.stamina < 32 && mp.role !== 'GK') {
    ctx.strokeStyle = '#ff0000';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(mp.x, mp.y, r + 3, 0, Math.PI * 2);
    ctx.stroke();
  }
}

/** The ball: white with black patches, a shadow that separates from it
 * when a shot rises, and a motion trail at speed. */
function drawBall(ctx, ball) {
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 420) {
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(ball.x - (ball.vx / speed) * 26, ball.y - ball.z - (ball.vy / speed) * 26);
    ctx.lineTo(ball.x - ball.vx * 0.05, ball.y - ball.z - ball.vy * 0.05);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 3, 8, 3.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#111111';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(ball.x, ball.y - ball.z, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#111111';
  ctx.beginPath();
  ctx.arc(ball.x - 2, ball.y - ball.z - 2, 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(ball.x + 3, ball.y - ball.z + 2, 1.8, 0, Math.PI * 2);
  ctx.fill();
}

/** The scoreboard bar: clubs, score, clock, half, and the competition. */
export function drawScoreboard(ctx, match) {
  ctx.fillStyle = 'rgba(8,20,14,0.92)';
  roundRect(ctx, 300, 8, 680, 56, 10);
  ctx.fill();
  ctx.strokeStyle = '#ffd60a';
  ctx.lineWidth = 2;
  roundRect(ctx, 300, 8, 680, 56, 10);
  ctx.stroke();
  text(ctx, match.home.club.short, 350, 34, 30, '#ffffff');
  text(ctx, `${match.score[0]} - ${match.score[1]}`, 640, 34, 34, '#ffd60a');
  text(ctx, match.away.club.short, 850, 34, 30, '#ffffff');
  // Clock sits under the score inside the bar.
  ctx.font = font(18);
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.fillText(clockText(match), 640, 55);
  const half = match.half === 1 ? '1ST HALF' : match.half === 2 ? '2ND HALF' : match.half === 3 ? 'EXTRA TIME' : 'FULL TIME';
  text(ctx, half, 120, 36, 20, '#ffffff', 'left');
  text(ctx, match.cup ? 'GOLDEN BOOT CUP' : 'GOLDEN BOOT LEAGUE', 1160, 36, 20, '#ffffff', 'right');
}

/** The latest match event, as one line under the pitch. */
export function drawEventLine(ctx, match) {
  const last = match.events[match.events.length - 1];
  if (!last) return;
  ctx.fillStyle = 'rgba(8,20,14,0.85)';
  roundRect(ctx, 92, 664, 1096, 44, 8);
  ctx.fill();
  text(ctx, `${last.minute}'  ${last.text}`, 640, 687, 22, '#ffffff');
}

/** A giant GOAL! banner with the new score, over the pitch. */
export function drawGoalBanner(ctx, match, tick = 0) {
  if (match.phase !== 'celebrate') return;
  const pulse = 1 + Math.sin(tick * 0.12) * 0.04;
  ctx.save();
  ctx.translate(640, 330);
  ctx.scale(pulse, pulse);
  outlineText(ctx, 'GOAL!', 0, 0, 120, '#ffd60a', '#000000');
  ctx.restore();
  outlineText(ctx, scoreboardText(match), 640, 430, 44, '#ffffff', '#000000');
  outlineText(ctx, '24 CLUBS  •  384 PLAYERS  •  8 FORMATIONS  •  24 TRAITS', 640, 482, 30, '#ffffff', '#000000');
}

/** The whole live match frame: crowd, pitch, players, ball, HUD. */
export function drawMatch(ctx, match, tick, controlledTeam) {
  drawCrowd(ctx, match.crowd, tick);
  drawPitch(ctx);
  for (let t = 0; t < 2; t++) {
    const club = match[t === 0 ? 'home' : 'away'].club;
    for (const mp of match.teams[t].players) {
      drawPlayer(ctx, mp, club, controlledTeam === t && match.controlled[t] === mp);
    }
  }
  drawBall(ctx, match.ball);
  drawScoreboard(ctx, match);
  drawEventLine(ctx, match);
  drawGoalBanner(ctx, match, tick);
  if (match.phase === 'halftime') {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(0, 0, W, H);
    outlineText(ctx, 'HALF-TIME', 640, 320, 84, '#ffffff', '#000000');
    outlineText(ctx, scoreboardText(match), 640, 410, 44, '#ffd60a', '#000000');
  }
  if (match.phase === 'done') {
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(0, 0, W, H);
  }
}

// ---------------------------------------------------------------- screens

/** A dark panel with a gold border, for menu and table screens. */
function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(6,18,12,0.94)';
  roundRect(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = '#ffd60a';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 14);
  ctx.stroke();
}

/** The main menu: title, depth numbers, and the four modes. */
export function drawMenu(ctx, squads) {
  ctx.fillStyle = '#0d2818';
  ctx.fillRect(0, 0, W, H);
  drawCrowd(ctx, 0.5, 0);
  drawPitch(ctx);
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(0, 0, W, H);
  outlineText(ctx, GAME_TITLE, 640, 120, 96, '#ffd60a', '#000000');
  text(ctx, 'THE COMPLETE SOCCER GAME', 640, 190, 30, '#ffffff');
  text(ctx, '24 CLUBS  •  384 PLAYERS  •  8 FORMATIONS  •  24 TRAITS', 640, 240, 32, '#ffffff');
  text(ctx, '5 SEASONS  •  30-MATCH SEASON  •  240+ MATCH EVENTS', 640, 282, 32, '#ffffff');
  const modes = [
    ['1', 'QUICK MATCH', 'One match, pick your club, 90 minutes'],
    ['2', 'LEAGUE SEASON', '16 clubs, 30 rounds, champions and relegation'],
    ['3', 'CUP TOURNAMENT', 'Knockout cup, extra time and penalties'],
    ['4', 'CAREER', '5 seasons, transfers, promotion and relegation'],
  ];
  modes.forEach((m, i) => {
    const y = 350 + i * 72;
    panel(ctx, 340, y, 600, 58);
    text(ctx, `${m[0]}  ${m[1]}`, 370, y + 20, 28, '#ffd60a', 'left');
    text(ctx, m[2], 370, y + 42, 17, '#ffffff', 'left');
  });
  text(ctx, 'T — Tactics    L — League table    Arrows/WASD move  •  X pass  •  Z shoot  •  Shift sprint', 640, 668, 20, '#ffffff');
}

/** The tactics screen: formation board, player ratings, sliders. */
export function drawTactics(ctx, state) {
  const { squad, tactics } = state;
  ctx.fillStyle = '#0d2818';
  ctx.fillRect(0, 0, W, H);
  text(ctx, 'TACTICS', 640, 60, 64, '#ffd60a');
  text(ctx, `${squad.club.name}  •  ${tactics.formation}  •  ${tacticsSummaryText(tactics)}`, 640, 112, 26, '#ffffff');
  // Mini pitch with the formation on it.
  const px = 90; const py = 150; const pw = 640; const ph = 480;
  ctx.fillStyle = '#279252';
  ctx.fillRect(px, py, pw, ph);
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 2;
  ctx.strokeRect(px, py, pw, ph);
  ctx.beginPath();
  ctx.moveTo(px + pw / 2, py);
  ctx.lineTo(px + pw / 2, py + ph);
  ctx.stroke();
  const formation = formationByName(tactics.formation);
  formation.slots.forEach((slot, i) => {
    const x = px + slot.x * pw;
    const y = py + slot.y * ph;
    const p = starters(squad)[i];
    ctx.fillStyle = squad.club.shirt;
    ctx.strokeStyle = squad.club.trim;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    text(ctx, String(p.number), x, y, 22, '#ffffff');
    text(ctx, `${playerShortName(p)}  ${playerOverall(p)}`, x, y + 40, 15, '#ffffff');
  });
  // Right column: the 8 formations and the three sliders.
  panel(ctx, 770, 150, 420, 480);
  text(ctx, 'FORMATIONS — 8 TO CHOOSE', 980, 185, 24, '#ffd60a');
  listFormationsText().forEach((f, i) => {
    const y = 220 + i * 30;
    const active = f.name === tactics.formation;
    text(ctx, `${active ? '► ' : ''}${f.name} — ${f.style}`, 800, y, 20, active ? '#ffd60a' : '#ffffff', 'left');
  });
  text(ctx, `PRESSING ${tactics.pressing}  TEMPO ${tactics.tempo}  MENTALITY ${tactics.mentality}`, 980, 480, 18, '#ffffff');
  text(ctx, 'Press 1-8 to change formation', 980, 520, 18, '#ffffff');
  text(ctx, 'Arrow keys move the sliders', 980, 548, 18, '#ffffff');
  text(ctx, 'ENTER — back to the match', 980, 580, 22, '#ffd60a');
  text(ctx, '24 TRAITS  •  PASSING  •  PRESSING  •  SHOOTING  •  STAMINA', 640, 668, 20, '#ffffff');
}

function tacticsSummaryText(tactics) {
  const f = formationByName(tactics.formation);
  return `${f.style} · Press ${tactics.pressing} · Tempo ${tactics.tempo} · Mentality ${tactics.mentality}`;
}

function listFormationsText() {
  return [
    { name: '4-4-2', style: 'Balanced' },
    { name: '4-3-3', style: 'Attacking' },
    { name: '3-5-2', style: 'Midfield control' },
    { name: '4-2-3-1', style: 'Patient build-up' },
    { name: '5-3-2', style: 'Solid at the back' },
    { name: '3-4-3', style: 'All-out attack' },
    { name: '4-1-4-1', style: 'Counter attack' },
    { name: '5-4-1', style: 'Park the bus' },
  ];
}

/** The league table screen: standings, top scorers and season stats. */
export function drawTable(ctx, state) {
  const { tableRows, scorers, seasonLabel, totalGoals, roundsPlayed, totalRounds } = state;
  ctx.fillStyle = '#0d2818';
  ctx.fillRect(0, 0, W, H);
  text(ctx, 'LEAGUE TABLE', 640, 58, 60, '#ffd60a');
  text(ctx, `${seasonLabel}  •  Round ${roundsPlayed} of ${totalRounds}  •  ${totalGoals} goals so far`, 640, 106, 26, '#ffffff');
  panel(ctx, 70, 140, 700, 520);
  text(ctx, 'POS   CLUB                    P    W    D    L    GF   GA   PTS', 100, 172, 22, '#ffd60a', 'left');
  tableRows.slice(0, 16).forEach((row, i) => {
    const y = 200 + i * 28;
    const club = clubById(row.clubId);
    const color = i === 0 ? '#ffd60a' : i >= 13 ? '#ff6b6b' : '#ffffff';
    const line = `${String(i + 1).padStart(2, ' ')}   ${club.name.padEnd(22, ' ')}${String(row.played).padStart(3, ' ')}${String(row.won).padStart(5, ' ')}${String(row.drawn).padStart(5, ' ')}${String(row.lost).padStart(5, ' ')}${String(row.gf).padStart(5, ' ')}${String(row.ga).padStart(5, ' ')}${String(row.points).padStart(6, ' ')}`;
    ctx.font = font(21, 'bold');
    ctx.fillStyle = color;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(line, 100, y);
  });
  panel(ctx, 800, 140, 410, 520);
  text(ctx, 'TOP SCORERS', 1005, 172, 26, '#ffd60a');
  scorers.slice(0, 10).forEach((s, i) => {
    text(ctx, `${i + 1}. ${s.name}`, 820, 205 + i * 30, 20, '#ffffff', 'left');
    text(ctx, String(s.goals), 1180, 205 + i * 30, 22, '#ffd60a', 'right');
  });
  text(ctx, 'TOP 1 WINS THE LEAGUE', 1005, 540, 20, '#ffffff');
  text(ctx, 'BOTTOM 3 ARE RELEGATED', 1005, 570, 20, '#ff6b6b');
  text(ctx, '16 CLUBS  •  30 ROUNDS  •  240 MATCHES A SEASON', 640, 690, 22, '#ffffff');
}

/** The full-time screen: result, scorers, cards, subs and match stats. */
export function drawFullTime(ctx, match) {
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, 240, 90, 800, 540);
  text(ctx, 'FULL-TIME', 640, 140, 64, '#ffd60a');
  text(ctx, scoreboardText(match), 640, 210, 52, '#ffffff');
  if (match.penaltyScore) {
    text(ctx, `Penalties: ${match.penaltyScore[0]} - ${match.penaltyScore[1]}`, 640, 258, 30, '#ffffff');
  }
  const goals = match.events.filter((e) => e.text.startsWith('GOAL!'));
  goals.slice(0, 6).forEach((g, i) => {
    text(ctx, `${g.minute}'  ${g.text}`, 640, 300 + i * 30, 22, '#ffffff');
  });
  const y0 = 300 + Math.min(6, goals.length) * 30 + 16;
  text(ctx, `Shots: ${match.stats.shots[0]} - ${match.stats.shots[1]}    Passes: ${match.stats.passes[0]} - ${match.stats.passes[1]}    Fouls: ${match.stats.fouls[0]} - ${match.stats.fouls[1]}`, 640, y0, 22, '#ffffff');
  text(ctx, `Substitutions used: ${match.subsUsed[0]} - ${match.subsUsed[1]}`, 640, y0 + 32, 22, '#ffffff');
  text(ctx, 'Press ENTER for the menu — R to play again', 640, 580, 24, '#ffd60a');
}

/** The cup-final win screen: trophy, champions, breakdown, top scorer. */
export function drawWin(ctx, state) {
  const { champion, runnerUp, score, topScorer, seasonSummary, cupResults } = state;
  ctx.fillStyle = '#0d2818';
  ctx.fillRect(0, 0, W, H);
  drawCrowd(ctx, 1, 30);
  // Trophy: gold cup drawn from shapes.
  ctx.fillStyle = '#ffd60a';
  ctx.strokeStyle = '#b8860b';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(560, 150);
  ctx.lineTo(720, 150);
  ctx.lineTo(700, 260);
  ctx.lineTo(580, 260);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(556, 200, 34, Math.PI * 0.5, Math.PI * 1.5);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(724, 200, 34, Math.PI * 1.5, Math.PI * 0.5);
  ctx.stroke();
  ctx.fillRect(620, 260, 40, 60);
  ctx.fillRect(580, 320, 120, 18);
  outlineText(ctx, 'CHAMPIONS!', 640, 420, 88, '#ffd60a', '#000000');
  text(ctx, `${champion.name} WIN THE GOLDEN BOOT CUP`, 640, 490, 34, '#ffffff');
  text(ctx, `Final: ${champion.short} ${score[0]} - ${score[1]} ${runnerUp.short}`, 640, 534, 28, '#ffffff');
  panel(ctx, 110, 566, 1060, 120);
  text(ctx, `TOP SCORER: ${topScorer ? `${topScorer.name} — ${topScorer.goals} goals` : '—'}`, 640, 596, 24, '#ffd60a');
  text(ctx, seasonSummary || '5 SEASONS  •  30-MATCH SEASON  •  240 MATCHES  •  384 PLAYERS', 640, 628, 20, '#ffffff');
  text(ctx, cupResults || 'CUP RUN: 4 ROUNDS  •  16 CLUBS  •  1 TROPHY', 640, 658, 20, '#ffffff');
}
