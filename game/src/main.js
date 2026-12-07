// main.js — one job: run the game. The state machine (menu, match,
// tactics, table, full-time, win), the frame loop, mouse clicks on menu
// buttons and on the pitch (click a teammate to pass, click the goal to
// shoot), and the ?shot= staged scenes for screenshots. All game logic
// lives in the other modules; this file only drives them.

import { buildAllSquads } from './players.js';
import { createMatch, stepMatch } from './match.js';
import { attachInput, consumeActions, createInput } from './input.js';
import { drawMatch, drawMenu, drawTactics, drawTable, drawFullTime, drawWin } from './render.js';
import { createCareer, createCup, createSeason, playCupRound, playRound, sortTable, topScorers, totalGoals, finishSeason, runTransfers } from './season.js';
import { createTactics, setFormation, nudgeSlider, listFormations } from './tactics.js';
import { ensureAudio, playCheer, playKick, playWhistle } from './audio.js';
import { SHOT_SCENES } from './shots.js';
import { makeRng } from './random.js';
import { PITCH } from './config.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = 1280;
canvas.height = 720;

const squads = buildAllSquads();
const input = createInput();
const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');

// ---------------------------------------------------------------- state
const state = {
  screen: 'menu', // menu | match | tactics | table | fulltime | win
  match: null,
  season: null,
  cup: null,
  career: null,
  tactics: createTactics('har'),
  userClubId: 'har',
  mode: null, // quick | league | cup | career
  tick: 0,
  lastScore: [0, 0],
  winInfo: null,
};

function startMatch(homeId, awayId, opts = {}) {
  const match = createMatch({
    homeSquad: squads[homeId],
    awaySquad: squads[awayId],
    homeFormation: state.tactics.formation,
    awayFormation: '4-4-2',
    seed: (Math.random() * 1e9) | 0,
    cup: !!opts.cup,
    userTeam: 0,
  });
  state.match = match;
  state.screen = 'match';
  state.lastScore = [0, 0];
  playWhistle();
}

function backToMenu() {
  state.screen = 'menu';
  state.match = null;
}

function openTactics() {
  state.tactics.clubId = state.userClubId;
  state.screen = 'tactics';
}

function openTable() {
  if (!state.season) state.season = createSeason(squads, 1, 20261207);
  state.screen = 'table';
}

// ---------------------------------------------------------------- modes
function startQuickMatch() {
  state.mode = 'quick';
  startMatch(state.userClubId, state.userClubId === 'har' ? 'rav' : 'har');
}

function startLeague() {
  state.mode = 'league';
  state.season = createSeason(squads, 1, 20261207);
  const round = state.season.fixtures[0];
  const myGame = round.find((m) => m.home === state.userClubId || m.away === state.userClubId);
  if (myGame) startMatch(myGame.home, myGame.away);
  else startMatch(state.userClubId, 'rav');
}

function startCup() {
  state.mode = 'cup';
  state.cup = createCup(squads, 20261207);
  const tie = state.cup.ties.find((t) => t.home === state.userClubId || t.away === state.userClubId);
  if (tie) startMatch(tie.home, tie.away, { cup: true });
  else startMatch(state.userClubId, 'rav', { cup: true });
}

function startCareer() {
  state.mode = 'career';
  state.career = createCareer(squads, state.userClubId);
  state.season = state.career.league;
  state.cup = state.career.cup;
  startLeague();
}

/** After a match the player played: fold its result into the season/cup. */
function settleMatchResult() {
  const m = state.match;
  if (!m || state.mode === 'quick') return;
  const key = `${m.home.club.id}-${m.away.club.id}`;
  if (state.mode === 'league' || state.mode === 'career') {
    const season = state.season;
    playRound(season, squads, { [key]: { home: m.score[0], away: m.score[1] } });
    if (season.done) {
      const rows = sortTable(season.table);
      let summary = null;
      if (state.career) {
        summary = finishSeason(state.career, squads);
        runTransfers(squads, makeRng(state.career.seed + state.career.seasonNumber * 17));
      }
      state.winInfo = {
        champion: squads[rows[0].clubId].club,
        runnerUp: squads[rows[1].clubId].club,
        score: [m.score[0], m.score[1]],
        topScorer: topScorers(season, 1)[0],
        seasonSummary: `SEASON CHAMPIONS: ${squads[rows[0].clubId].club.name}  •  ${totalGoals(season)} GOALS  •  240 MATCHES`,
        cupResults: summary
          ? `RELEGATED: ${summary.relegated.map((id) => squads[id].club.short).join(', ')}  •  PROMOTED: ${summary.promoted.map((id) => squads[id].club.short).join(', ')}`
          : '16 CLUBS  •  30 ROUNDS  •  240 MATCHES  •  384 PLAYERS',
      };
      state.screen = 'win';
      return;
    }
  }
  if (state.mode === 'cup' || state.mode === 'career') {
    const cup = state.cup;
    const res = { home: m.score[0], away: m.score[1], penalties: m.penaltyScore || null };
    playCupRound(cup, squads, { [key]: res });
    if (cup.champion) {
      const final = cup.results[cup.results.length - 1][0];
      state.winInfo = {
        champion: squads[cup.champion].club,
        runnerUp: squads[cup.champion === final.home ? final.away : final.home].club,
        score: [final.homeGoals, final.awayGoals],
        topScorer: state.season ? topScorers(state.season, 1)[0] : null,
        seasonSummary: `CUP CHAMPIONS: ${squads[cup.champion].club.name}  •  4 ROUNDS  •  16 CLUBS`,
        cupResults: 'CUP RUN: ROUND OF 16  •  QUARTERS  •  SEMI  •  THE FINAL',
      };
      state.screen = 'win';
    }
  }
}

// ---------------------------------------------------------------- input
attachInput(canvas, input, (code) => {
  ensureAudio();
  if (state.screen === 'menu') {
    if (code === 'Digit1') startQuickMatch();
    else if (code === 'Digit2') startLeague();
    else if (code === 'Digit3') startCup();
    else if (code === 'Digit4') startCareer();
    else if (code === 'KeyT') openTactics();
    else if (code === 'KeyL') openTable();
    return;
  }
  if (state.screen === 'tactics') {
    if (code === 'Enter' || code === 'Escape') { state.screen = 'menu'; return; }
    const formations = listFormations();
    const digit = Number(code.replace('Digit', ''));
    if (digit >= 1 && digit <= formations.length) setFormation(state.tactics, formations[digit - 1].name);
    if (code === 'ArrowLeft') nudgeSlider(state.tactics, 'pressing', -5);
    if (code === 'ArrowRight') nudgeSlider(state.tactics, 'pressing', 5);
    if (code === 'ArrowUp') nudgeSlider(state.tactics, 'tempo', 5);
    if (code === 'ArrowDown') nudgeSlider(state.tactics, 'tempo', -5);
    return;
  }
  if (state.screen === 'table') {
    if (code === 'Enter' || code === 'Escape') state.screen = 'menu';
    return;
  }
  if (state.screen === 'fulltime' || state.screen === 'win') {
    if (code === 'Enter') backToMenu();
    if (code === 'KeyR' && state.screen === 'fulltime') startQuickMatch();
    return;
  }
});

/** Mouse on the pitch: click a teammate to pass to them, click inside the
 * goal mouth to shoot at that spot. */
function handlePitchClick(x, y) {
  const m = state.match;
  if (!m || m.phase !== 'play') return;
  const me = m.controlled[0];
  if (!me || m.ball.owner !== me) return;
  const gx = PITCH.x + PITCH.w;
  const cy = PITCH.y + PITCH.h / 2;
  if (x > gx - 60 && Math.abs(y - cy) < 90) {
    input.shoot = true;
    input.shootY = y;
    return;
  }
  let best = null;
  let bestD = Infinity;
  for (const mate of m.teams[0].players) {
    if (mate === me || mate.role === 'GK') continue;
    const d = Math.hypot(mate.x - x, mate.y - y);
    if (d < bestD) { bestD = d; best = mate; }
  }
  if (best && bestD < 90) {
    input.passTarget = best;
    input.pass = true;
  }
}

// ---------------------------------------------------------------- loop
let lastTime = performance.now();

function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  state.tick++;

  if (state.screen === 'match' && state.match) {
    const m = state.match;
    if (input.click) {
      handlePitchClick(input.click.x, input.click.y);
      input.click = null;
    }
    const before = m.score[0] + m.score[1];
    const acted = input.pass || input.shoot;
    stepMatch(m, dt, input);
    consumeActions(input);
    if (m.score[0] + m.score[1] > before) playCheer();
    else if (acted) playKick();
    if (m.phase === 'done') {
      playWhistle(true);
      settleMatchResult();
      if (state.screen === 'match') state.screen = 'fulltime';
    }
    drawMatch(ctx, m, state.tick, 0);
  } else if (state.screen === 'tactics') {
    drawTactics(ctx, { squad: squads[state.tactics.clubId], tactics: state.tactics });
  } else if (state.screen === 'table') {
    drawTable(ctx, {
      tableRows: sortTable(state.season.table),
      scorers: topScorers(state.season, 10),
      seasonLabel: 'GOLDEN BOOT LEAGUE — SEASON 1',
      totalGoals: totalGoals(state.season),
      roundsPlayed: state.season.round,
      totalRounds: state.season.fixtures.length,
    });
  } else if (state.screen === 'fulltime' && state.match) {
    drawMatch(ctx, state.match, state.tick, null);
    drawFullTime(ctx, state.match);
  } else if (state.screen === 'win' && state.winInfo) {
    drawWin(ctx, state.winInfo);
  } else {
    drawMenu(ctx, squads);
  }
  requestAnimationFrame(frame);
}

// ---------------------------------------------------------------- shots
// ?shot=play|tactics|table|win draws one staged scene and stops: the frame
// the screenshot captures. The menu button clicks are disabled in shot mode.
if (shotName && SHOT_SCENES[shotName]) {
  const render = SHOT_SCENES[shotName];
  render(ctx, squads);
  document.title = `Golden Boot Cup — shot ${shotName}`;
} else {
  requestAnimationFrame(frame);
}
