// match.js — one job: the match engine. Kickoff, passing (ground and
// through balls), shooting, pressing, tackling, stamina, substitutions,
// injuries, offsides, corners, throw-ins, goal kicks, fouls, extra time
// and penalties, a 90-minute clock, a scoreboard state and a match-events
// log. Pure logic: no canvas, no DOM, so it can be stepped headlessly.

import { FORMATIONS, GOAL_MOUTH, MINUTES_PER_SECOND, PITCH } from './config.js';
import { formationByName, formationPositions } from './teams.js';
import { makeRng, clamp, randInt } from './random.js';
import { playerOverall, starters, substitutes } from './players.js';

const DT = 1 / 60;
const CROSSBAR_Z = 55; // ball height (px) the crossbar sits at
const HALF_MINUTES = 45;
const FULL_MINUTES = 90;

/** Build a fresh match. userTeam: 0 = home, 1 = away, null = watch both AI. */
export function createMatch(opts) {
  const rng = makeRng(opts.seed ?? 7);
  const homeFormation = formationByName(opts.homeFormation ?? '4-4-2');
  const awayFormation = formationByName(opts.awayFormation ?? '4-3-3');
  const match = {
    seed: opts.seed ?? 7,
    rng,
    home: opts.homeSquad,
    away: opts.awaySquad,
    cup: !!opts.cup,
    userTeam: opts.userTeam ?? null,
    minute: 0,
    stoppage: 2 + Math.floor(rng() * 3),
    half: 1,
    score: [0, 0],
    phase: 'play', // play | celebrate | restart | halftime | extratime | penalties | done
    phaseTimer: 0,
    events: [],
    crowd: 0.4,
    ball: { x: PITCH.x + PITCH.w / 2, y: PITCH.y + PITCH.h / 2, z: 0, vx: 0, vy: 0, vz: 0, owner: null, lastTouch: 0 },
    teams: [],
    controlled: [null, null],
    stats: { shots: [0, 0], passes: [0, 0], passesDone: [0, 0], fouls: [0, 0], possession: [0, 0] },
    winner: null,
    penaltyScore: null,
    scorers: [[], []],
    cards: [[], []],
    subsUsed: [0, 0],
    restart: null,
    decideTimer: 0,
    tackleCooldown: new Map(),
  };
  for (let t = 0; t < 2; t++) {
    const squad = t === 0 ? opts.homeSquad : opts.awaySquad;
    const formation = t === 0 ? homeFormation : awayFormation;
    const attackingRight = t === 0;
    const spots = formationPositions(formation, attackingRight);
    const eleven = starters(squad);
    const players = eleven.map((p, i) => ({
      player: p, team: t, index: i,
      x: spots[i].x, y: spots[i].y, homeX: spots[i].x, homeY: spots[i].y,
      role: spots[i].role, stamina: 100, speed: 0, faceX: attackingRight ? 1 : -1,
      injured: false, decided: 0, target: null,
    }));
    match.teams.push({
      squad, formation, players,
      bench: substitutes(squad).map((p) => ({ player: p, team: t, index: -1, x: 0, y: 0, homeX: 0, homeY: 0, role: p.role, stamina: 100, speed: 0, faceX: 1, injured: false, decided: 0, target: null })),
    });
  }
  resetKickoff(match, 0);
  logEvent(match, 0, `Kick-off: ${match.home.club.short} vs ${match.away.club.short}`);
  return match;
}

/** Put both teams on their formation spots and give the ball to a team. */
export function resetKickoff(match, teamWithBall) {
  for (let t = 0; t < 2; t++) {
    const attackingRight = t === 0;
    const spots = formationPositions(match.teams[t].formation, attackingRight);
    match.teams[t].players.forEach((mp, i) => {
      mp.x = spots[i].x;
      mp.y = spots[i].y;
      mp.homeX = spots[i].x;
      mp.homeY = spots[i].y;
      mp.stamina = Math.min(100, mp.stamina + 4);
    });
  }
  const b = match.ball;
  b.x = PITCH.x + PITCH.w / 2;
  b.y = PITCH.y + PITCH.h / 2;
  b.z = 0; b.vx = 0; b.vy = 0; b.vz = 0;
  const kickTaker = match.teams[teamWithBall].players[9];
  b.owner = kickTaker;
  b.lastTouch = teamWithBall;
  match.controlled[teamWithBall] = kickTaker;
  match.restart = null;
}

export function logEvent(match, minute, text) {
  match.events.push({ minute: Math.floor(minute), text });
  if (match.events.length > 48) match.events.shift();
}

function goalCenterY() {
  return PITCH.y + PITCH.h / 2;
}

function goalX(team) {
  // The goal team `team` attacks: team 0 attacks right, team 1 attacks left.
  return team === 0 ? PITCH.x + PITCH.w : PITCH.x;
}

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function traitHas(mp, trait) {
  return mp.player.traits.includes(trait);
}

function speedOf(mp, sprinting) {
  const pace = mp.player.pace * (traitHas(mp, 'Speedster') ? 1.08 : 1);
  let s = 132 * (pace / 72);
  if (mp.stamina < 30) s *= 0.78;
  else if (mp.stamina < 55) s *= 0.9;
  if (sprinting) s *= 1.32;
  if (mp.injured) s *= 0.6;
  if (mp.role === 'GK') s *= 0.9;
  return s;
}

function moveToward(mp, tx, ty, dt, sprinting) {
  const dx = tx - mp.x;
  const dy = ty - mp.y;
  const d = Math.hypot(dx, dy);
  if (d < 2) { mp.speed = 0; return; }
  const s = speedOf(mp, sprinting);
  const step = Math.min(d, s * dt);
  mp.x += (dx / d) * step;
  mp.y += (dy / d) * step;
  mp.speed = s;
  if (Math.abs(dx) > 4) mp.faceX = dx > 0 ? 1 : -1;
  drainStamina(mp, dt, sprinting, step > 0);
}

function drainStamina(mp, dt, sprinting, moving) {
  const rate = traitHas(mp, 'Engine') || traitHas(mp, 'Iron Lungs') ? 0.55 : 1;
  if (sprinting && moving) mp.stamina -= 5.2 * rate * dt;
  else if (moving) mp.stamina -= 0.9 * rate * dt;
  else mp.stamina += 1.6 * dt;
  mp.stamina = clamp(mp.stamina, 0, 100);
}

/** The closest outfield player of a team to a point. */
function nearestPlayer(match, team, x, y, outfieldOnly = true) {
  let best = null;
  let bestD = Infinity;
  for (const mp of match.teams[team].players) {
    if (outfieldOnly && mp.role === 'GK') continue;
    const d = dist(mp.x, mp.y, x, y);
    if (d < bestD) { bestD = d; best = mp; }
  }
  return best;
}

/** Second-last defender's x (for the offside line) of the defending team. */
function offsideLineX(match, attackingTeam) {
  const def = match.teams[1 - attackingTeam].players;
  const xs = def.map((p) => p.x).sort((a, b) => (attackingTeam === 0 ? a - b : b - a));
  return xs[1] ?? (attackingTeam === 0 ? PITCH.x : PITCH.x + PITCH.w);
}

/** Is a pass to `target` offside right now? Simple rule: receiver clearly
 * beyond the second-last defender and ahead of the ball. */
function passIsOffside(match, passer, target) {
  const line = offsideLineX(match, passer.team);
  const ballX = match.ball.x;
  if (passer.team === 0) {
    return target.x > line + 22 && target.x > ballX + 10;
  }
  return target.x < line - 22 && target.x < ballX - 10;
}

/** Choose a pass target for the carrier: the most open teammate making
 * forward progress, never an offside one. */
function choosePassTarget(match, carrier) {
  const mates = match.teams[carrier.team].players.filter((p) => p !== carrier && p.role !== 'GK');
  let best = null;
  let bestScore = -Infinity;
  for (const m of mates) {
    if (passIsOffside(match, carrier, m)) continue;
    const fwd = carrier.team === 0 ? m.x - carrier.x : carrier.x - m.x;
    let openness = Infinity;
    for (const opp of match.teams[1 - carrier.team].players) {
      openness = Math.min(openness, dist(m.x, m.y, opp.x, opp.y));
    }
    const score = fwd * 1.4 + openness * 1.1 + (m.role === 'FW' ? 30 : 0) + match.rng() * 30;
    if (score > bestScore) { bestScore = score; best = m; }
  }
  return best;
}

/** Play a pass: ground pass, or a through ball with a lead when the target
 * is running into space. */
export function passBall(match, carrier, target, through = false) {
  if (!target || match.ball.owner !== carrier) return false;
  const b = match.ball;
  const lead = through ? 1.9 : 1.1;
  const tx = target.x + (target.x - carrier.x) * 0.12 * lead;
  const ty = target.y + (target.y - carrier.y) * 0.12 * lead;
  const d = Math.max(30, dist(carrier.x, carrier.y, tx, ty));
  const speed = through ? 560 : clamp(d * 2.6, 300, 520);
  b.vx = ((tx - b.x) / d) * speed;
  b.vy = ((ty - b.y) / d) * speed;
  b.vz = through ? 60 : 0;
  b.owner = null;
  b.lastTouch = carrier.team;
  match.stats.passes[carrier.team]++;
  match.passTarget = target;
  return true;
}

/** Shoot at goal. Placement picks a corner; power and rise come from the
 * shooter's ratings and traits. */
export function shootBall(match, shooter, aimY) {
  if (match.ball.owner !== shooter) return false;
  const b = match.ball;
  const gx = goalX(shooter.team);
  const gy = aimY ?? goalCenterY() + (match.rng() < 0.5 ? -1 : 1) * (GOAL_MOUTH / 2 - 14) * (0.4 + match.rng() * 0.6);
  const d = Math.max(60, dist(shooter.x, shooter.y, gx, gy));
  const power = 640 + shooter.player.shooting * 2.2 + (traitHas(shooter, 'Finisher') || traitHas(shooter, 'Rocket Shot') ? 70 : 0);
  b.vx = ((gx - b.x) / d) * power;
  b.vy = ((gy - b.y) / d) * power;
  // A shot rises: the closer the shooter, the flatter it stays.
  b.vz = clamp(320 - d * 0.55, 60, 300) + (traitHas(shooter, 'Sniper') ? 40 : 0);
  b.owner = null;
  b.lastTouch = shooter.team;
  match.stats.shots[shooter.team]++;
  match.shotOnTarget = true;
  return true;
}

/** A goal has been scored: banner, crowd, log, scorers, then kickoff. */
function awardGoal(match, team) {
  match.score[team]++;
  match.phase = 'celebrate';
  match.phaseTimer = 2.6;
  match.crowd = 1;
  const scorer = match.ball.lastTouch === team ? match.teams[team].players.find((p) => p === match.lastShooter) : null;
  const name = scorer ? playerShortNameOf(scorer) : 'Team effort';
  const minute = Math.floor(match.minute);
  match.scorers[team].push({ minute, name });
  logEvent(match, minute, `GOAL! ${match[team === 0 ? 'home' : 'away'].club.short} ${match.score[0]}-${match.score[1]} — ${name}`);
  match.lastShooter = null;
}

/** Swap a tired or injured starter for a bench player of a similar role. */
function makeSubstitution(match, team, reason) {
  if (match.subsUsed[team] >= 3) return false;
  const bench = match.teams[team].bench;
  if (bench.length === 0) return false;
  const onField = match.teams[team].players;
  // Pick the most tired outfield starter, preferring the stated reason.
  let worst = null;
  let worstScore = Infinity;
  for (const mp of onField) {
    if (mp.role === 'GK') continue;
    const score = mp.stamina + (mp.injured ? -60 : 0);
    if (score < worstScore) { worstScore = score; worst = mp; }
  }
  if (!worst) return false;
  const sub = bench.shift();
  const role = worst.role;
  const idx = onField.indexOf(worst);
  const replacement = {
    player: sub.player, team, index: idx,
    x: worst.x, y: worst.y, homeX: worst.homeX, homeY: worst.homeY,
    role, stamina: 100, speed: 0, faceX: worst.faceX,
    injured: false, decided: 0, target: null,
  };
  onField[idx] = replacement;
  if (match.ball.owner === worst) match.ball.owner = replacement;
  if (match.controlled[team] === worst) match.controlled[team] = replacement;
  match.subsUsed[team]++;
  logEvent(match, match.minute, `Substitution (${match[team === 0 ? 'home' : 'away'].club.short}): ${playerShortNameOf(replacement)} on for ${playerShortNameOf(worst)} — ${reason}`);
  return true;
}

function playerShortNameOf(mp) {
  return `${mp.player.first[0]}. ${mp.player.last}`;
}

/** Set up a restart: throw-in, corner, goal kick or free kick. */
function setRestart(match, type, team, x, y) {
  match.phase = 'restart';
  match.phaseTimer = type === 'free-kick' ? 1.4 : 1.0;
  const b = match.ball;
  b.x = clamp(x, PITCH.x + 6, PITCH.x + PITCH.w - 6);
  b.y = clamp(y, PITCH.y + 6, PITCH.y + PITCH.h - 6);
  b.z = 0; b.vx = 0; b.vy = 0; b.vz = 0;
  const taker = nearestPlayer(match, team, b.x, b.y, false);
  b.owner = taker;
  b.lastTouch = team;
  match.restart = { type, team, taker };
  if (type === 'corner') logEvent(match, match.minute, `Corner for ${match[team === 0 ? 'home' : 'away'].club.short}`);
  if (type === 'throw-in') logEvent(match, match.minute, `Throw-in for ${match[team === 0 ? 'home' : 'away'].club.short}`);
  if (type === 'goal-kick') logEvent(match, match.minute, `Goal kick for ${match[team === 0 ? 'home' : 'away'].club.short}`);
}

/** Resolve a foul: free kick to the fouled team, maybe a card, maybe injury. */
function commitFoul(match, offender, victim) {
  const team = victim.team;
  match.stats.fouls[offender.team]++;
  const cardRoll = match.rng();
  let card = '';
  if (cardRoll < 0.22) {
    card = ' — yellow card';
    match.cards[offender.team].push({ minute: Math.floor(match.minute), name: playerShortNameOf(offender) });
  } else if (cardRoll < 0.28) {
    card = ' — red card! Sent off';
    match.cards[offender.team].push({ minute: Math.floor(match.minute), name: `${playerShortNameOf(offender)} (red)` });
  }
  logEvent(match, match.minute, `Foul by ${playerShortNameOf(offender)} on ${playerShortNameOf(victim)}${card}`);
  if (match.rng() < 0.10) {
    victim.injured = true;
    logEvent(match, match.minute, `Injury: ${playerShortNameOf(victim)} is hurt`);
    makeSubstitution(match, victim.team, 'injury');
  }
  setRestart(match, 'free-kick', team, match.ball.x, match.ball.y);
}

/** The carrier's AI brain: shoot, pass, or dribble up the pitch. */
function carrierBrain(match, carrier, dt) {
  carrier.decided -= dt;
  if (carrier.decided > 0) return;
  carrier.decided = 0.35 + match.rng() * 0.25;
  const gx = goalX(carrier.team);
  const dGoal = dist(carrier.x, carrier.y, gx, goalCenterY());
  const pressured = match.teams[1 - carrier.team].players.some((p) => dist(p.x, p.y, carrier.x, carrier.y) < 26);
  const shootSkill = carrier.player.shooting + (traitHas(carrier, 'Clutch') && match.minute > 75 ? 8 : 0);
  if (dGoal < 250 && match.rng() < 0.30 + shootSkill / 400) {
    match.lastShooter = carrier;
    shootBall(match, carrier);
    return;
  }
  if (pressured || match.rng() < 0.55) {
    const target = choosePassTarget(match, carrier);
    if (target) {
      const through = match.rng() < 0.3 && (carrier.team === 0 ? target.x > carrier.x + 60 : target.x < carrier.x - 60);
      passBall(match, carrier, target, through);
      return;
    }
  }
  // Dribble: head for goal with a little lateral drift.
  const drift = (match.rng() - 0.5) * 160;
  carrier.target = { x: gx, y: clamp(carrier.y + drift, PITCH.y + 40, PITCH.y + PITCH.h - 40) };
}

/** Where a player without the ball should be: home spot shifted with the
 * ball, plus pressing duties for the two nearest defenders. */
function shapeTarget(match, mp) {
  const b = match.ball;
  const shift = (b.x - (PITCH.x + PITCH.w / 2)) / (PITCH.w / 2); // -1..1
  const dir = mp.team === 0 ? 1 : -1;
  let tx = mp.homeX + shift * 150 * dir;
  let ty = mp.homeY + (b.y - (PITCH.y + PITCH.h / 2)) * 0.28;
  if (mp.role === 'GK') {
    const gx = mp.team === 0 ? PITCH.x + 14 : PITCH.x + PITCH.w - 14;
    tx = gx;
    ty = clamp(goalCenterY() + (b.y - goalCenterY()) * 0.35, goalCenterY() - 60, goalCenterY() + 60);
    if (b.owner && b.owner.team !== mp.team) {
      const dGoal = dist(b.x, b.y, gx, goalCenterY());
      if (dGoal < 300) {
        // Rush out a little toward a close shot.
        tx = gx + (mp.team === 0 ? 26 : -26);
      }
    }
  }
  return { x: clamp(tx, PITCH.x + 8, PITCH.x + PITCH.w - 8), y: clamp(ty, PITCH.y + 8, PITCH.y + PITCH.h - 8) };
}

/** One fixed step of the match. `input` is the human input for the user's
 * team (or null); both teams are autopiloted when there is no human. */
export function stepMatch(match, dt, input) {
  const b = match.ball;

  // --- clock (only while the ball is live) ---
  if (match.phase === 'play') {
    match.minute += dt * MINUTES_PER_SECOND;
    match.stats.possession[b.lastTouch] += dt;
    if (match.minute >= HALF_MINUTES && match.half === 1) {
      match.half = 2;
      match.phase = 'halftime';
      match.phaseTimer = 2.0;
      logEvent(match, HALF_MINUTES, 'Half-time');
      return;
    }
    const endMinute = match.half === 2 ? FULL_MINUTES + match.stoppage : HALF_MINUTES;
    if (match.half === 2 && match.minute >= endMinute) {
      endMatch(match);
      return;
    }
    if (match.half === 3 && match.minute >= 120) {
      endMatch(match);
      return;
    }
  }

  // --- phase timers ---
  if (match.phase === 'celebrate' || match.phase === 'halftime') {
    match.phaseTimer -= dt;
    match.crowd = Math.max(0.4, match.crowd - dt * 0.1);
    if (match.phaseTimer <= 0) {
      if (match.phase === 'celebrate') {
        match.phase = 'play';
        // Conceding team kicks off: the team that did not score.
        resetKickoff(match, 1 - match.lastScorerTeam);
      } else {
        match.phase = 'play';
        resetKickoff(match, 1);
      }
    }
    return;
  }
  if (match.phase === 'restart') {
    match.phaseTimer -= dt;
    if (match.phaseTimer <= 0 && match.restart) {
      const { type, team, taker } = match.restart;
      match.phase = 'play';
      if (type === 'corner') {
        // Whip it into the box: a high pass toward the penalty spot.
        const gx = goalX(team);
        const tx = gx + (team === 0 ? -150 : 150);
        const ty = goalCenterY() + (match.rng() - 0.5) * 120;
        const d = Math.max(40, dist(taker.x, taker.y, tx, ty));
        b.vx = ((tx - b.x) / d) * 520;
        b.vy = ((ty - b.y) / d) * 520;
        b.vz = 200;
        b.owner = null;
        b.lastTouch = team;
      }
      match.restart = null;
    }
    return;
  }
  if (match.phase !== 'play') return;

  // --- ball physics when loose ---
  if (!b.owner) {
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.z += b.vz * dt;
    const drag = Math.pow(0.55, dt);
    b.vx *= drag;
    b.vy *= drag;
    if (b.z > 0 || b.vz > 0) {
      b.vz -= 900 * dt;
      if (b.z <= 0) {
        b.z = 0;
        b.vz = Math.abs(b.vz) > 120 ? -b.vz * 0.45 : 0;
        if (b.vz === 0) { b.vx *= 0.7; b.vy *= 0.7; }
      }
    }
    const speed = Math.hypot(b.vx, b.vy);
    // A player traps a slow ball, or cuts out a fast one with a good read.
    for (let t = 0; t < 2; t++) {
      for (const mp of match.teams[t].players) {
        if (dist(mp.x, mp.y, b.x, b.y) < 16 && b.z < 30) {
          const trapChance = speed < 300 ? 0.9 : (mp.player.defending / 100) * 0.35 + (traitHas(mp, 'Interceptor') ? 0.25 : 0);
          if (match.rng() < trapChance) {
            b.owner = mp;
            b.vx = 0; b.vy = 0; b.vz = 0; b.z = 0;
            b.lastTouch = t;
            match.stats.passesDone[t]++;
            match.controlled[t] = mp;
            break;
          }
        }
      }
      if (b.owner) break;
    }
  } else {
    // The ball rides with its carrier, a touch ahead of their run.
    const c = b.owner;
    b.x = c.x + c.faceX * 10;
    b.y = c.y;
    b.z = 0;
  }

  // --- goals, saves and out of bounds (loose ball only) ---
  if (!b.owner) {
    const cy = goalCenterY();
    const inMouth = Math.abs(b.y - cy) < GOAL_MOUTH / 2;
    if ((b.x <= PITCH.x && b.vx < 0) || (b.x >= PITCH.x + PITCH.w && b.vx > 0)) {
      const attackingTeam = b.x <= PITCH.x ? 1 : 0;
      if (inMouth && b.z < CROSSBAR_Z) {
        // The keeper gets a say: close to the ball's line and a good read.
        const gk = match.teams[1 - attackingTeam].players[0];
        const saveChance = 0.18 + (gk.player.defending - 60) / 250 + (Math.abs(gk.y - b.y) < 34 ? 0.30 : 0);
        if (match.rng() < saveChance) {
          b.vx = -b.vx * 0.35;
          b.vy = (match.rng() - 0.5) * 420;
          b.vz = 120;
          b.x = clamp(b.x, PITCH.x + 4, PITCH.x + PITCH.w - 4);
          logEvent(match, match.minute, `Saved! ${playerShortNameOf(gk)} keeps it out`);
          match.crowd = Math.min(1, match.crowd + 0.25);
        } else {
          match.lastScorerTeam = attackingTeam;
          awardGoal(match, attackingTeam);
          return;
        }
      } else if (b.z >= CROSSBAR_Z && inMouth) {
        logEvent(match, match.minute, 'Over the bar!');
        setRestart(match, 'goal-kick', 1 - b.lastTouch, goalX(1 - b.lastTouch), cy);
        return;
      } else {
        // Past the post: goal kick if the attack touched it last, else corner.
        if (b.lastTouch === attackingTeam) {
          setRestart(match, 'goal-kick', 1 - attackingTeam, goalX(1 - attackingTeam), cy);
        } else {
          const cornerY = b.y < cy ? PITCH.y + 6 : PITCH.y + PITCH.h - 6;
          const cornerX = b.x <= PITCH.x ? PITCH.x + 6 : PITCH.x + PITCH.w - 6;
          setRestart(match, 'corner', attackingTeam, cornerX, cornerY);
        }
        return;
      }
    }
    if (b.y <= PITCH.y || b.y >= PITCH.y + PITCH.h) {
      const side = b.y <= PITCH.y ? PITCH.y + 8 : PITCH.y + PITCH.h - 8;
      setRestart(match, 'throw-in', 1 - b.lastTouch, b.x, side);
      return;
    }
    if (b.x < PITCH.x - 60 || b.x > PITCH.x + PITCH.w + 60 || b.y < PITCH.y - 60 || b.y > PITCH.y + PITCH.h + 60) {
      setRestart(match, 'goal-kick', 1 - b.lastTouch, goalX(1 - b.lastTouch), goalCenterY());
      return;
    }
  }

  // --- human control ---
  const humanTeam = match.userTeam;
  if (humanTeam !== null && input) {
    const ctrl = match.controlled[humanTeam];
    if (ctrl && match.ball.owner !== ctrl) {
      // No ball: run to the ball's nearest teammate is AI; the human chases.
      const target = match.ball.owner && match.ball.owner.team === humanTeam
        ? match.ball.owner : nearestPlayer(match, humanTeam, b.x, b.y);
      if (target && target !== ctrl) match.controlled[humanTeam] = target;
    }
    const me = match.controlled[humanTeam];
    if (me) {
      if (input.moveX !== 0 || input.moveY !== 0) {
        const len = Math.hypot(input.moveX, input.moveY) || 1;
        const s = speedOf(me, input.sprint) * DT;
        me.x = clamp(me.x + (input.moveX / len) * s, PITCH.x + 6, PITCH.x + PITCH.w - 6);
        me.y = clamp(me.y + (input.moveY / len) * s, PITCH.y + 6, PITCH.y + PITCH.h - 6);
        me.speed = speedOf(me, input.sprint);
        if (Math.abs(input.moveX) > 0.2) me.faceX = input.moveX > 0 ? 1 : -1;
        drainStamina(me, DT, input.sprint, true);
      }
      if (input.pass && b.owner === me) {
        const target = input.passTarget || choosePassTarget(match, me);
        passBall(match, me, target, !!input.through);
        input.pass = false;
      }
      if (input.shoot && b.owner === me) {
        match.lastShooter = me;
        shootBall(match, me, input.shootY);
        input.shoot = false;
      }
    }
  }

  // --- every player's movement ---
  for (let t = 0; t < 2; t++) {
    const teamPlayers = match.teams[t].players;
    const carrier = b.owner && b.owner.team === t ? b.owner : null;
    // Pressing: the two nearest outfielders chase the carrier.
    let pressers = [];
    if (b.owner && b.owner.team !== t) {
      pressers = teamPlayers
        .filter((p) => p.role !== 'GK')
        .map((p) => ({ p, d: dist(p.x, p.y, b.x, b.y) }))
        .sort((a, b2) => a.d - b2.d)
        .slice(0, 2)
        .map((o) => o.p);
    }
    for (const mp of teamPlayers) {
      if (humanTeam === t && mp === match.controlled[t]) continue; // human moves this one
      if (carrier === mp) {
        if (humanTeam === t) continue;
        carrierBrain(match, mp, dt);
        if (b.owner === mp && mp.target) {
          moveToward(mp, mp.target.x, mp.target.y, dt, false);
        } else if (b.owner === mp) {
          moveToward(mp, goalX(t), goalCenterY() + (mp.y - goalCenterY()) * 0.5, dt, false);
        }
        continue;
      }
      if (pressers.includes(mp)) {
        moveToward(mp, b.x, b.y, dt, true);
        continue;
      }
      if (mp.role === 'GK' && b.owner && b.owner.team !== t) {
        // Keeper tracks the ball along his line.
        const tgt = shapeTarget(match, mp);
        moveToward(mp, tgt.x, tgt.y, dt, false);
        continue;
      }
      const tgt = shapeTarget(match, mp);
      moveToward(mp, tgt.x, tgt.y, dt, false);
    }
  }

  // --- tackles: a pressing defender close to the carrier tries to win it ---
  if (b.owner) {
    const carrier = b.owner;
    for (const opp of match.teams[1 - carrier.team].players) {
      if (opp.role === 'GK') continue;
      if (dist(opp.x, opp.y, carrier.x, carrier.y) < 17) {
        const key = `${opp.team}-${opp.index}`;
        const cd = match.tackleCooldown.get(key) || 0;
        if (cd > 0) { match.tackleCooldown.set(key, cd - dt); continue; }
        match.tackleCooldown.set(key, 0.7);
        const winChance = 0.30 + (opp.player.defending - 65) / 350 - (carrier.player.pace - 70) / 500 + (traitHas(opp, 'Tackler') || traitHas(opp, 'Wall') ? 0.10 : 0);
        const roll = match.rng();
        if (roll < winChance) {
          b.owner = opp;
          b.lastTouch = opp.team;
          match.controlled[opp.team] = opp;
          match.stats.passesDone[opp.team]++;
        } else if (roll < winChance + 0.07) {
          commitFoul(match, opp, carrier);
          return;
        }
      }
    }
  }

  // --- stamina substitutions from the 60th minute ---
  if (match.minute >= 60) {
    for (let t = 0; t < 2; t++) {
      const tired = match.teams[t].players.some((p) => p.role !== 'GK' && p.stamina < 32);
      if (tired && match.subsUsed[t] < 3 && match.rng() < 0.02) {
        makeSubstitution(match, t, 'tired legs');
      }
    }
  }

  match.crowd = Math.max(0.25, match.crowd - dt * 0.02);
}

/** End of 90 minutes (or extra time): decide the match or go to penalties. */
function endMatch(match) {
  if (match.cup && match.score[0] === match.score[1] && match.half === 2 && !match.extraTimePlayed) {
    match.extraTimePlayed = true;
    match.half = 3;
    match.minute = 90;
    match.phase = 'play';
    logEvent(match, 90, 'Extra time — 30 more minutes');
    return;
  }
  if (match.cup && match.score[0] === match.score[1] && match.extraTimePlayed) {
    resolvePenalties(match);
    return;
  }
  match.phase = 'done';
  match.winner = match.score[0] > match.score[1] ? 0 : match.score[0] < match.score[1] ? 1 : null;
  logEvent(match, match.minute, `Full-time: ${match.home.club.short} ${match.score[0]}-${match.score[1]} ${match.away.club.short}`);
}

/** A penalty shootout: five kicks each, then sudden death. */
function resolvePenalties(match) {
  match.phase = 'penalties';
  const rng = match.rng;
  const kicks = [0, 0];
  const takers = [0, 0];
  const order = [0, 1, 0, 1, 0, 1, 0, 1, 0, 1];
  let suddenDeath = false;
  for (let round = 0; round < 10 || (suddenDeath && kicks[0] === kicks[1]); round++) {
    const team = order[round % 10] ?? (round % 2);
    const shooters = match.teams[team].players.filter((p) => p.role !== 'GK');
    const shooter = shooters[takers[team] % shooters.length];
    takers[team]++;
    const gk = match.teams[1 - team].players[0];
    const chance = 0.74 + (shooter.player.shooting - 70) / 400 - (gk.player.defending - 70) / 500;
    const scored = rng() < chance;
    if (scored) kicks[team]++;
    logEvent(match, 120, `Penalty ${playerShortNameOf(shooter)} (${match[team === 0 ? 'home' : 'away'].club.short}): ${scored ? 'SCORED' : 'SAVED'} — ${kicks[0]}-${kicks[1]}`);
    if (round === 9 && kicks[0] !== kicks[1]) break;
    if (round >= 9) suddenDeath = true;
    if (round > 24) break; // safety net
  }
  match.penaltyScore = kicks;
  match.winner = kicks[0] > kicks[1] ? 0 : 1;
  match.phase = 'done';
  logEvent(match, 120, `Penalties: ${match.home.club.short} ${kicks[0]}-${kicks[1]} ${match.away.club.short}`);
}

/** Scoreboard text: "HAR 2 - 1 RAV". */
export function scoreboardText(match) {
  return `${match.home.club.short} ${match.score[0]} - ${match.score[1]} ${match.away.club.short}`;
}

/** Clock text: "67:23" style — game minutes, plus stoppage shown as 90+2'. */
export function clockText(match) {
  const m = Math.floor(match.minute);
  if (match.half === 3) return `${90 + Math.min(30, m - 90)}' ET`;
  if (m >= 90) return `90+${Math.min(9, m - 90)}'`;
  return `${m}'`;
}

/** Step the match forward fast (used by staged shots and season sims). */
export function fastForward(match, seconds, input = null) {
  const steps = Math.floor(seconds / DT);
  for (let i = 0; i < steps; i++) {
    if (match.phase === 'done') break;
    stepMatch(match, DT, input);
  }
  return match;
}
